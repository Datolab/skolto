// Parse Reddit's web markup (shreddit custom elements) into plain post/comment objects.
// Pure string parsing (no DOMParser) so it runs in the MV3 service worker and in Node tests.

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

export function decodeEntities(s = '') {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === '#') {
      const code = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : m;
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

/** Parse attributes of an opening tag body: `a="1" b c='x'` → {a:'1', b:'', c:'x'} */
export function parseAttrs(src) {
  const attrs = {};
  const re = /([^\s=/>"']+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
  let m;
  while ((m = re.exec(src))) {
    attrs[m[1].toLowerCase()] = decodeEntities(m[2] ?? m[3] ?? m[4] ?? '');
  }
  return attrs;
}

function stripTags(html) {
  return decodeEntities(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
}

const has = (a, k) => Object.prototype.hasOwnProperty.call(a, k);
const num = v => { const n = parseInt(String(v ?? '').replace(/[^\d-]/g, ''), 10); return Number.isFinite(n) ? n : 0; };

const POST_PATH = /^\/(?:r\/[\w-]+\/)?comments\/\w+/;

/** Each `<shreddit-post …>…</shreddit-post>` → post object shaped like the old JSON fields. */
export function parsePosts(html) {
  const posts = [];
  const re = /<shreddit-post(?=[\s>])([^>]*)>([\s\S]*?)<\/shreddit-post>/g;
  let m;
  while ((m = re.exec(html))) {
    const a = parseAttrs(m[1]);
    const inner = m[2];
    const rawId = a.id || a['post-id'] || a.thingid || '';
    const id = rawId.replace(/^t3_/, '');
    if (!id || !a['post-title'] || !a['created-timestamp']) continue; // skip carousels/placeholders
    if (a.permalink && !POST_PATH.test(a.permalink)) continue; // never build a link from anything else
    const created = Date.parse(a['created-timestamp'] || a.created || '');
    const bodyMatch = inner.match(/<div[^>]*slot="text-body"[^>]*>([\s\S]*?)<\/div>\s*(?:<\/div>|<)/);
    const flairMatch = inner.match(/<shreddit-post-flair[\s\S]*?<\/shreddit-post-flair>/);
    posts.push({
      id,
      title: a['post-title'] || '',
      author: a.author || '',
      subreddit: a['subreddit-name'] || (a['subreddit-prefixed-name'] || '').replace(/^r\//, ''),
      permalink: a.permalink || `/comments/${id}/`,
      created_utc: Number.isFinite(created) ? created / 1000 : 0,
      num_comments: num(a['comment-count']),
      score: num(a.score),
      selftext: bodyMatch ? stripTags(bodyMatch[1]) : '',
      link_flair_text: flairMatch ? stripTags(flairMatch[0]) : '',
      stickied: has(a, 'stickied') || has(a, 'pinned') || a['is-stickied'] === 'true',
      locked: has(a, 'locked') || a['is-locked'] === 'true',
      over_18: has(a, 'nsfw') || a['is-nsfw'] === 'true',
      removed_by_category: has(a, 'removed') || a['is-removed'] === 'true' ? 'removed' : null,
      promoted: has(a, 'promoted') || a['post-type'] === 'promoted'
    });
  }
  return posts.filter(p => !p.promoted);
}

/** Path of the "load more posts" partial, if the markup includes one anywhere. */
export function findMorePostsPath(html) {
  const all = [...html.matchAll(/(\/svc\/shreddit\/community-more-posts\/[^"'\s<>]+)/g)].map(m => decodeEntities(m[1]));
  // Only a link carrying a cursor advances the feed; the bare ?name=… one restarts it.
  return all.find(u => /[?&]after=/.test(u)) || null;
}

/** Reddit's feed cursor is base64("t3_<id>"). */
export function afterCursor(postId) {
  return btoa(`t3_${postId}`);
}

/** Build the infinite-scroll URL ourselves when the page doesn't embed it. */
export function buildMorePostsPath(sub, lastPostId, feedLength) {
  const q = new URLSearchParams({ after: afterCursor(lastPostId), t: 'ALL', name: sub, feedLength: String(feedLength) });
  return `/svc/shreddit/community-more-posts/new/?${q}`;
}

/** Lazy comment-tree loader referenced by a post page, if any. */
export function findCommentLoaderPath(html) {
  const m = html.match(/(\/svc\/shreddit\/comments\/[^"'\s<>]+)/);
  return m ? decodeEntities(m[1]) : null;
}

export function buildCommentsPath(sub, postId) {
  return `/svc/shreddit/comments/r/${encodeURIComponent(sub)}/t3_${postId}?render-mode=partial&sort=new`;
}

/** Each `<shreddit-comment …>` → {author, depth, removed, stickied, distinguished} */
export function parseComments(html) {
  const out = [];
  const re = /<shreddit-comment(?=[\s>])([^>]*)>/g;
  let m;
  while ((m = re.exec(html))) {
    const a = parseAttrs(m[1]);
    out.push({
      author: a.author || '',
      depth: num(a.depth),
      removed: has(a, 'is-removed') || a.author === '[deleted]' || a.author === '',
      stickied: has(a, 'stickied') || has(a, 'is-stickied'),
      distinguished: a.distinguished || a['author-distinguished'] || ''
    });
  }
  return out;
}

/** Detect Reddit's block / interstitial pages so we stop instead of hammering. */
export function detectBlockPage(html) {
  // A page with real posts or comments isn't a block page, whatever a post title says.
  if (/<shreddit-(?:post|comment)[\s>]/.test(html)) return null;
  const head = html.slice(0, 20000).toLowerCase();
  if (head.includes('blocked by network security')) return 'Reddit blocked the request ("network security"). Pausing — try again later or raise the request delay.';
  // Reddit's browser check: a 200 page whose script fills in a hidden form. A background fetch runs no
  // script, so it never gets past it, and the page holds no posts.
  if (head.includes('name="js_challenge"') || head.includes('name="jsc_token"')) return 'Reddit asked for a browser check instead of showing posts. Open a reddit.com tab, let it load, and scan again.';
  if (head.includes('whoa there, pardner') || head.includes('too many requests')) return 'Reddit rate-limited the request. Raise the request delay in settings.';
  return null;
}
