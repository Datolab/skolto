import { basicMatch, countRealReplies, normalizeSub } from './lib/filters.js';
import { setActivityHook, fetchNew, fetchComments, fetchHTML, setMinDelay } from './lib/reddit.js';
import { parsePosts, parseComments, findMorePostsPath, buildMorePostsPath, findCommentLoaderPath, buildCommentsPath } from './lib/html.js';
import { getState, ensureDefaults } from './lib/storage.js';
import { badgeFor, unseenVersionAfter } from './lib/whats-new.js';
import { newCount, migrateSeen, keepMarks } from './lib/post-state.js';
import { logFound, pruneActivity } from './lib/activity.js';

const ALARM = 'skolto-scan';
const LEGACY_ALARMS = ['threadscout-scan'];
let scanning = null;

async function scheduleAlarm() {
  const { settings } = await getState();
  await chrome.alarms.clear(ALARM);
  for (const a of LEGACY_ALARMS) await chrome.alarms.clear(a);
  chrome.alarms.create(ALARM, { periodInMinutes: Math.max(5, settings.intervalMin), delayInMinutes: 1 });
}

async function updateBadge(results) {
  const { unseenVersion } = await getState();
  const { text, color } = badgeFor({ unseenResults: newCount(results), unseenVersion });
  await chrome.action.setBadgeBackgroundColor({ color });
  await chrome.action.setBadgeText({ text });
}

function toResult(post, wl, realReplies, existing) {
  return {
    id: post.id,
    title: post.title,
    subreddit: post.subreddit,
    author: post.author,
    permalink: `https://www.reddit.com${post.permalink}`,
    created_utc: post.created_utc,
    score: post.score,
    num_comments: post.num_comments,
    realReplies,
    flair: post.link_flair_text || '',
    snippet: (post.selftext || '').slice(0, 280),
    watchlists: Array.from(new Set([...(existing?.watchlists || []), wl.id])),
    foundAt: existing?.foundAt || Date.now(),
    openedAt: existing?.openedAt,
    answeredAt: existing?.answeredAt
  };
}

async function scanAll() {
  const state = await getState();
  const { settings, watchlists, dismissed } = state;
  let results = { ...state.results };
  setMinDelay(settings.minDelayMs);

  const nowSec = Date.now() / 1000;
  const errors = [];
  let checked = 0;
  const startedAt = Date.now();
  // Chrome stops an idle service worker after about 30 s, so a long scan keeps calling the storage API:
  // before every request (the heartbeat the popup judges it by) and after every subreddit (so a scan that
  // dies keeps what it found).
  const running = () => ({ ...state.status, running: true, startedAt, heartbeatAt: Date.now() });
  await chrome.storage.local.set({ status: running() });
  // The popup can mark or dismiss posts while a scan runs, so each save starts from what is stored now.
  const save = async status => {
    const saved = await getState();
    results = keepMarks(results, saved);
    const activity = pruneActivity(logFound(saved.activity, results), Date.now());
    await chrome.storage.local.set({ results, activity, status });
  };
  setActivityHook(() => chrome.storage.local.set({ status: running() }));

  try {
    scan: for (const wl of watchlists.filter(w => w.enabled)) {
      for (const rawSub of wl.subreddits) {
        const sub = normalizeSub(rawSub);
        if (!sub) continue;
        let posts;
        try {
          posts = await fetchNew(sub, wl.windowHours, nowSec);
        } catch (e) {
          errors.push(`r/${sub}: ${e.message}`);
          if (e.fatal) break scan;
          continue;
        }
        for (const post of posts) {
          checked++;
          if (dismissed[post.id]) continue;
          const existing = results[post.id];

          if (!basicMatch(post, wl, nowSec)) {
            // Previously matched but now answered/changed for this watchlist → drop it.
            if (existing?.watchlists.includes(wl.id)) {
              existing.watchlists = existing.watchlists.filter(id => id !== wl.id);
              if (!existing.watchlists.length) delete results[post.id];
            }
            continue;
          }

          let replies = post.num_comments;
          if (wl.deepCheck && post.num_comments > 0) {
            try {
              const comments = await fetchComments(post);
              // null = comment tree not loadable; fall back to the raw count (conservative).
              replies = comments ? countRealReplies(comments, post.author) : post.num_comments;
            } catch (e) {
              errors.push(`comments ${post.id}: ${e.message}`);
              if (e.fatal) break scan;
              continue;
            }
          }

          if (replies <= wl.maxReplies) {
            results[post.id] = toResult(post, wl, replies, existing);
          } else if (existing) {
            existing.watchlists = existing.watchlists.filter(id => id !== wl.id);
            if (!existing.watchlists.length) delete results[post.id];
          }
        }
        await save(running());
      }
    }
  } finally {
    setActivityHook(null);
  }

  // Prune old results, and old dismissals once the results are saved.
  const cutoff = nowSec - settings.retentionHours * 3600;
  for (const [id, r] of Object.entries(results)) if (r.created_utc < cutoff) delete results[id];

  const status = {
    running: false,
    lastScanAt: Date.now(),
    durationMs: Date.now() - startedAt,
    checked,
    errors: errors.slice(0, 10)
  };
  await save(status);
  const dismissedPruned = Object.fromEntries(
    Object.entries((await getState()).dismissed).filter(([, ts]) => ts > Date.now() - 7 * 864e5)
  );
  await chrome.storage.local.set({ dismissed: dismissedPruned });
  await updateBadge(results);
  return status;
}

function runScan() {
  if (!scanning) {
    scanning = scanAll()
      .catch(async e => {
        await chrome.storage.local.set({ status: { running: false, lastScanAt: Date.now(), errors: [String(e)] } });
        throw e;
      })
      .finally(() => { scanning = null; });
  }
  return scanning;
}

chrome.runtime.onInstalled.addListener(async details => {
  await ensureDefaults();
  await chrome.storage.local.set({ results: migrateSeen((await getState()).results) });
  await scheduleAlarm();
  const unseen = unseenVersionAfter(details, chrome.runtime.getManifest().version);
  if (unseen) await chrome.storage.local.set({ whatsNewUnseen: unseen });
});

// The toolbar badge doesn't survive a browser restart.
chrome.runtime.onStartup.addListener(async () => {
  await scheduleAlarm();
  await updateBadge((await getState()).results);
});

// A worker that was killed mid-scan leaves running:true in storage; no scan is in flight at load.
getState().then(({ status }) => {
  if (status.running && !scanning) chrome.storage.local.set({ status: { ...status, running: false } });
});

chrome.alarms.onAlarm.addListener(a => { if (a.name === ALARM) runScan(); });

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.settings) scheduleAlarm();
  if (area === 'local' && (changes.results || changes.whatsNewUnseen)) getState().then(({ results }) => updateBadge(results));
});

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type === 'scan') {
    runScan().then(s => sendResponse({ ok: true, status: s }), e => sendResponse({ ok: false, error: String(e) }));
    return true; // async response
  }
  if (msg?.type === 'diagnose') {
    (async () => {
      const sub = normalizeSub(msg.sub || 'techsupport');
      const tryFetch = async path => {
        try { const html = await fetchHTML(path); return { path, ok: true, bytes: html.length, html }; }
        catch (e) { return { path, ok: false, error: e.message }; }
      };
      const listingHtml = await fetchHTML(`/r/${sub}/new/`);
      const firstPage = parsePosts(listingHtml);
      const last = firstPage.filter(p => !p.stickied).at(-1);
      const embedded = findMorePostsPath(listingHtml);
      const more = last ? await tryFetch(embedded || buildMorePostsPath(sub, last.id, firstPage.length)) : null;
      const morePosts = more?.ok ? parsePosts(more.html) : [];

      const all = [...firstPage, ...morePosts];
      const target = all.find(p => p.num_comments > 0) || all[0];
      let comments = null, postHtml = '';
      if (target) {
        const page = await tryFetch(target.permalink);
        postHtml = page.html || '';
        const inPage = page.ok ? parseComments(page.html).length : 0;
        const loader = page.ok ? findCommentLoaderPath(page.html) : null;
        const partial = await tryFetch(loader || buildCommentsPath(target.subreddit, target.id));
        comments = {
          post: target.permalink, expected: target.num_comments, inPostPage: inPage,
          embeddedLoader: loader, partial: { path: partial.path, ok: partial.ok, error: partial.error,
            count: partial.ok ? parseComments(partial.html).length : 0,
            sampleAuthors: partial.ok ? parseComments(partial.html).slice(0, 5).map(c => c.author) : [] }
        };
      }
      const summary = (p) => ({ id: p.id, title: p.title.slice(0, 60), comments: p.num_comments, created: new Date(p.created_utc * 1000).toISOString() });
      return {
        ok: true, sub, listingHtml, postHtml, postUrl: target?.permalink || null,
        parsed: firstPage.slice(0, 5),
        checks: {
          firstPagePosts: firstPage.length,
          moreposts: more && { path: more.path, embedded: Boolean(embedded), ok: more.ok, error: more.error, posts: morePosts.length,
            oldest: morePosts.length ? summary(morePosts.at(-1)) : null },
          comments
        }
      };
    })().then(sendResponse, e => sendResponse({ ok: false, error: String(e.message || e) }));
    return true;
  }
});
