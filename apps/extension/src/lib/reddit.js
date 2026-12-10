// Reddit access through the user's own browser session, reading the normal web pages.
// As of 2026 Reddit blocks .json endpoints (even logged in, "blocked by network security"),
// so we fetch the same HTML the browser renders and parse <shreddit-post>/<shreddit-comment>.
// Requests go from the service worker with cookies; if refused, they're replayed
// inside an open reddit.com tab (true first-party context).

import { parsePosts, findMorePostsPath, buildMorePostsPath, parseComments, findCommentLoaderPath, buildCommentsPath, detectBlockPage } from './html.js';

let lastRequestAt = 0;
let minDelayMs = 2500;
const MAX_PAGES = 8;
let requestTimeoutMs = 30000;

export function setRequestTimeout(ms) { requestTimeoutMs = ms; }

// Called before every request. A scan uses it to report progress, which also counts as extension
// activity, so Chrome doesn't stop the service worker in the middle of a long scan.
let onActivity = null;
export function setActivityHook(fn) { onActivity = fn; }

export function setMinDelay(ms) { minDelayMs = Math.max(1000, ms | 0); }

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function throttle() {
  const jitter = Math.random() * 1000;
  const wait = lastRequestAt + minDelayMs + jitter - Date.now();
  if (wait > 0) await sleep(wait);
  lastRequestAt = Date.now();
}

export class RedditError extends Error {
  constructor(message, status, fatal = false) { super(message); this.status = status; this.fatal = fatal; }
}

async function fetchViaTab(url) {
  const tabs = await chrome.tabs.query({ url: 'https://www.reddit.com/*' });
  if (!tabs.length) {
    throw new RedditError('Reddit refused the request. Open a reddit.com tab and scan again.', 403);
  }
  // A frozen or discarded tab never answers executeScript, and nothing else would end the wait.
  let timer;
  const deadline = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new RedditError('Reddit refused the request. Open a reddit.com tab and scan again.', 403)), requestTimeoutMs + Math.min(5000, requestTimeoutMs));
  });
  const run = chrome.scripting.executeScript({
    target: { tabId: tabs[0].id },
    func: async (u, timeoutMs) => {
      try {
        const r = await fetch(u, { credentials: 'include', signal: AbortSignal.timeout(timeoutMs) });
        return { status: r.status, body: await r.text() };
      } catch (e) {
        return { status: 0, body: '', error: String(e) };
      }
    },
    args: [url, requestTimeoutMs]
  });
  try {
    const [{ result }] = await Promise.race([run, deadline]);
    return result;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchHTML(path, attempt = 0) {
  await throttle();
  await onActivity?.();
  const url = `https://www.reddit.com${path}`;

  let status = 0, body = '';
  try {
    const r = await fetch(url, { credentials: 'include', headers: { Accept: 'text/html' }, signal: AbortSignal.timeout(requestTimeoutMs) });
    status = r.status;
    body = await r.text();
  } catch { /* network/CORS/timeout → try tab */ }

  if (status === 0 || status === 401 || status === 403) {
    ({ status, body } = await fetchViaTab(url));
  }

  const blocked = detectBlockPage(body || '');
  if (blocked) throw new RedditError(blocked, status || 403, true);

  if (status === 429 && attempt < 3) {
    await sleep(4000 * 2 ** attempt + Math.random() * 2000);
    return fetchHTML(path, attempt + 1);
  }
  if (status === 404) throw new RedditError(`Not found: ${path}`, 404);
  if (status !== 200) throw new RedditError(`Reddit returned ${status} for ${path}`, status);
  return body;
}

/** Newest posts in a subreddit, following infinite-scroll pages until older than the window. */
export async function fetchNew(sub, windowHours, nowSec = Date.now() / 1000) {
  const cutoff = nowSec - windowHours * 3600;
  const byId = new Map();
  let path = `/r/${encodeURIComponent(sub)}/new/`;

  for (let page = 0; page < MAX_PAGES && path; page++) {
    let html;
    try {
      html = await fetchHTML(path);
    } catch (e) {
      if (page === 0 || e.fatal) throw e;
      break; // a "more posts" page failed: keep what we have
    }
    const posts = parsePosts(html);
    if (page === 0 && posts.length === 0 && /<protected-community-modal\b[^>]*subreddit-type="private"/.test(html)) {
      throw new RedditError(`Private community: r/${sub}. Skolto can only read public communities, so remove it from your watchlist.`, 200);
    }
    if (page === 0 && posts.length === 0 && !/no posts|any posts yet|be the first/i.test(html)) {
      throw new RedditError(`Couldn't find posts in r/${sub} page markup — Reddit may have changed its HTML.`, 200);
    }
    const before = byId.size;
    for (const p of posts) if (!byId.has(p.id)) byId.set(p.id, p);
    if (byId.size === before) break; // nothing new: end of feed

    const nonPinned = posts.filter(p => !p.stickied);
    const oldest = nonPinned.length ? Math.min(...nonPinned.map(p => p.created_utc)) : 0;
    if (!nonPinned.length || oldest < cutoff) break;

    const last = nonPinned.reduce((a, b) => (a.created_utc <= b.created_utc ? a : b));
    path = findMorePostsPath(html) || buildMorePostsPath(sub, last.id, byId.size);
  }
  return [...byId.values()].filter(p => p.created_utc >= cutoff);
}

/**
 * Flat list of comments on a post, or null if they couldn't be loaded
 * (caller then falls back to the listing's comment-count).
 */
export async function fetchComments(post) {
  const page = await fetchHTML(post.permalink.startsWith('/') ? post.permalink : `/comments/${post.id}/`);
  let best = parseComments(page);
  if (post.num_comments === 0 || best.length >= post.num_comments) return best;

  // Page didn't include the full tree: load the lazy comments partial, keep the fuller result.
  const candidates = [findCommentLoaderPath(page), buildCommentsPath(post.subreddit, post.id)].filter(Boolean);
  for (const path of [...new Set(candidates)]) {
    try {
      const c = parseComments(await fetchHTML(path));
      if (c.length > best.length) best = c;
      if (best.length) break;
    } catch (e) {
      if (e.fatal) throw e;
    }
  }
  return best.length ? best : null;
}
