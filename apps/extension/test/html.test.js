import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parsePosts, parseComments, findMorePostsPath, detectBlockPage, parseAttrs } from '../src/lib/html.js';

// Fixture modeled on Reddit's shreddit markup. Real attribute names may drift; see README.
const page = `
<shreddit-post id="t3_abc123" permalink="/r/webdev/comments/abc123/how_do_i/" post-title="How do I parse &quot;dates&quot; &amp; times?"
  author="newbie" subreddit-prefixed-name="r/webdev" comment-count="0" score="3"
  created-timestamp="2026-11-28T10:00:00.000000+0000" post-type="text">
  <shreddit-post-flair><span>Question</span></shreddit-post-flair>
  <div slot="text-body"><div class="md"><p>I tried Date.parse, why does it fail?</p></div></div>
</shreddit-post>
<shreddit-post id="t3_pin1" pinned post-title="Weekly thread" author="AutoModerator" subreddit-name="webdev"
  comment-count="40" score="5" created-timestamp="2026-11-20T00:00:00.000+0000" permalink="/r/webdev/comments/pin1/w/"></shreddit-post>
<shreddit-post-overflow-menu id="t3_zzz" post-title="x" created-timestamp="2026-11-28T10:00:00+0000"></shreddit-post-overflow-menu>
<shreddit-post id="t3_hl" class="carousel"></shreddit-post>
<shreddit-post id="t3_ad1" promoted post-title="Buy stuff" author="brand" comment-count="0" score="1"
  created-timestamp="2026-11-28T10:00:00+0000"></shreddit-post>
<faceplate-partial loading="lazy" src="/svc/shreddit/community-more-posts/new/?after=dDNfYWJj&amp;name=webdev"></faceplate-partial>`;

test('parsePosts', () => {
  const posts = parsePosts(page);
  assert.equal(posts.length, 2, 'promoted post dropped');
  const p = posts[0];
  assert.equal(p.id, 'abc123');
  assert.equal(p.title, 'How do I parse "dates" & times?');
  assert.equal(p.subreddit, 'webdev');
  assert.equal(p.num_comments, 0);
  assert.equal(p.score, 3);
  assert.equal(p.created_utc, Date.parse('2026-11-28T10:00:00Z') / 1000);
  assert.match(p.selftext, /why does it fail\?/);
  assert.equal(p.link_flair_text, 'Question');
  assert.ok(posts[1].stickied);
});

test('findMorePostsPath', () => {
  assert.equal(findMorePostsPath(page), '/svc/shreddit/community-more-posts/new/?after=dDNfYWJj&name=webdev');
  // Real r/techsupport page: bare link appears first, cursor link later.
  const real = `<x src="/svc/shreddit/community-more-posts/new/?name=techsupport"></x>
    <faceplate-partial src="/svc/shreddit/community-more-posts/new/?after=dDNfMXk3bmN5Ng%3D%3D&amp;t=DAY&amp;name=techsupport&amp;adDistance=2"></faceplate-partial>`;
  assert.equal(findMorePostsPath(real), '/svc/shreddit/community-more-posts/new/?after=dDNfMXk3bmN5Ng%3D%3D&t=DAY&name=techsupport&adDistance=2');
  assert.equal(findMorePostsPath('<x src="/svc/shreddit/community-more-posts/new/?name=a"></x>'), null);
  assert.equal(findMorePostsPath('<div></div>'), null);
});

test('parseComments', () => {
  const html = `<shreddit-comment author="AutoModerator" depth="0" thingid="t1_a"></shreddit-comment>
    <shreddit-comment author="helper" depth="0" thingid="t1_b">
      <shreddit-comment author="newbie" depth="1" thingid="t1_c"></shreddit-comment></shreddit-comment>`;
  const noisy = `<shreddit-comment-tree post-id="t3_a"><shreddit-comment-action-row></shreddit-comment-action-row>${html}
    <shreddit-comment-share-menu></shreddit-comment-share-menu></shreddit-comment-tree>`;
  const c = parseComments(noisy);
  assert.deepEqual(c.map(x => x.author), ['AutoModerator', 'helper', 'newbie']);
  assert.equal(c[2].depth, 1);
});

test('detectBlockPage / parseAttrs', () => {
  assert.ok(detectBlockPage("<h1>You've been blocked by network security.</h1>"));
  assert.equal(detectBlockPage('<shreddit-post></shreddit-post>'), null);
  assert.deepEqual(parseAttrs(` a="1" b c='x y' d=z`), { a: '1', b: '', c: 'x y', d: 'z' });
});

test('cursor and fallback paths', async () => {
  const { afterCursor, buildMorePostsPath, buildCommentsPath, findCommentLoaderPath } = await import('../src/lib/html.js');
  assert.equal(afterCursor('1y7nl1c'), Buffer.from('t3_1y7nl1c').toString('base64'));
  assert.match(buildMorePostsPath('techsupport', '1y7nl1c', 3), /^\/svc\/shreddit\/community-more-posts\/new\/\?after=dDNf.*name=techsupport&feedLength=3$/);
  assert.equal(buildCommentsPath('techsupport', 'abc'), '/svc/shreddit/comments/r/techsupport/t3_abc?render-mode=partial&sort=new');
  assert.equal(findCommentLoaderPath('<faceplate-partial src="/svc/shreddit/comments/r/x/t3_a?render-mode=partial&amp;top=1">'), '/svc/shreddit/comments/r/x/t3_a?render-mode=partial&top=1');
});

test('parsePosts on real attribute set (r/techsupport, 2026-11-28)', () => {
  const real = `<shreddit-post data-ks-item="" class="block relative" permalink="/r/techsupport/comments/1y7nl1c/can_someone_spy/"
    content-href="https://www.reddit.com/r/techsupport/comments/1y7nl1c/can_someone_spy/" view-context="SubredditFeed" comment-count="0"
    view-type="cardView" feedindex="0" award-count="0" user-id="t2_6jagy" hide-awards-button="" moderation-verdict="" is-crosspostable=""
    created-timestamp="2026-11-28T14:39:50.977000+0000" domain="self.techsupport" id="t3_1y7nl1c"
    post-title="Can Someone Spy on a second Phone Through a phone thats been hacked?" post-language="en" post-type="text" score="1"
    upvote-ratio="1" subreddit-id="t5_2qioo" subreddit-prefixed-name="r/techsupport" author-id="t2_2rxdinfons" author="THE-o-USER"
    subreddit-name="techsupport" is-subscribed="" mod-tools-host=""></shreddit-post>`;
  const [p] = parsePosts(real);
  assert.equal(p.id, '1y7nl1c');
  assert.equal(p.author, 'THE-o-USER');
  assert.equal(p.created_utc, Date.parse('2026-11-28T14:39:50.977Z') / 1000);
  assert.ok(!p.stickied && !p.locked && !p.removed_by_category && !p.promoted);
});

test('a post titled like a block message does not stop the scan', () => {
  const titled = `<shreddit-post id="t3_x1" permalink="/r/webdev/comments/x1/api/" post-title="Too many requests to my API, how do I fix it?"
    created-timestamp="2026-11-28T10:00:00+0000" comment-count="0"></shreddit-post>`;
  assert.equal(detectBlockPage(titled), null);
  assert.equal(detectBlockPage('<html><body>Whoa there, pardner! Too many requests</body></html>') !== null, true);
});

test('parsePosts drops a post whose permalink is not a Reddit post path', () => {
  const post = permalink => `<shreddit-post id="t3_p1" permalink="${permalink}" post-title="How?"
    created-timestamp="2026-11-28T10:00:00+0000" comment-count="0"></shreddit-post>`;
  for (const bad of ['@evil.example/x', '//evil.example/x', 'https://evil.example/r/a/comments/p1/', '.evil.example/']) {
    assert.equal(parsePosts(post(bad)).length, 0, bad);
  }
  assert.equal(parsePosts(post('/r/webdev/comments/p1/how/')).length, 1);
});

// Reddit's browser check: a 200 page with a hidden form that its script fills in and submits.
const challenge = `<!DOCTYPE html><html><head><title>Reddit</title></head><body><main></main>
  <form hidden method="GET" action="/r/techsupport/new/"><input type="hidden" name="solution" />
  <input type="hidden" name="js_challenge" value="1"/><input type="hidden" name="jsc_token" value="2824be10"/></form></body></html>`;

test('detectBlockPage recognises the browser check page, so it is not mistaken for new markup', () => {
  assert.match(detectBlockPage(challenge), /^Reddit asked for a browser check/);
  assert.equal(detectBlockPage(`${challenge}<shreddit-post id="t3_a"></shreddit-post>`), null);
});
