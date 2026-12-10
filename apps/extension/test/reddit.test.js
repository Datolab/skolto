import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fetchHTML, fetchNew, setActivityHook, setMinDelay, setRequestTimeout } from '../src/lib/reddit.js';

test('a request that never answers fails instead of hanging the scan', async () => {
  globalThis.chrome = { tabs: { query: async () => [] } };
  globalThis.fetch = (_url, { signal }) => new Promise((_, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason));
  });
  setRequestTimeout(50);
  await assert.rejects(fetchHTML('/r/test/new/'), /Reddit refused the request/);
});

test('a browser check page stops the scan with its own message, not "Reddit may have changed its HTML"', async () => {
  const challenge = '<html><form hidden><input name="js_challenge" value="1"/><input name="jsc_token" value="x"/></form></html>';
  globalThis.chrome = { tabs: { query: async () => [] } };
  globalThis.fetch = async () => ({ status: 200, text: async () => challenge });
  setRequestTimeout(5000);
  setMinDelay(1000);
  await assert.rejects(fetchNew('techsupport', 24), (e) => e.fatal === true && /browser check/.test(e.message));
});

test('a reddit.com tab that never answers fails the request instead of hanging the scan', async () => {
  globalThis.chrome = {
    tabs: { query: async () => [{ id: 7 }] },
    scripting: { executeScript: () => new Promise(() => {}) },
  };
  globalThis.fetch = async () => ({ status: 403, text: async () => '' });
  setRequestTimeout(50);
  setMinDelay(1000);
  await assert.rejects(fetchHTML('/r/test/new/'), /Reddit refused the request/);
});

test('every request reports activity first, so a long scan keeps its heartbeat and its worker awake', async () => {
  globalThis.chrome = { tabs: { query: async () => [] } };
  globalThis.fetch = async () => ({ status: 200, text: async () => '<shreddit-post></shreddit-post>' });
  setRequestTimeout(5000);
  setMinDelay(1000);
  let beats = 0;
  setActivityHook(() => { beats += 1; });
  try {
    await fetchHTML('/r/a/new/');
    await fetchHTML('/r/b/new/');
  } finally {
    setActivityHook(null);
  }
  assert.equal(beats, 2);
});

test('an empty subreddit is an empty result, not a "markup changed" error', async () => {
  const html = fs.readFileSync(new URL('./fixtures/pages/empty-subreddit.html', import.meta.url), 'utf8');
  globalThis.chrome = { tabs: { query: async () => [] } };
  globalThis.fetch = async () => ({ status: 200, text: async () => html });
  setRequestTimeout(5000);
  setMinDelay(1000);
  assert.deepEqual(await fetchNew('emptyhc', 24), []);
});

test('a private subreddit is named as private, not reported as changed markup', async () => {
  const html = fs.readFileSync(new URL('./fixtures/pages/private-subreddit.html', import.meta.url), 'utf8');
  globalThis.chrome = { tabs: { query: async () => [] } };
  globalThis.fetch = async () => ({ status: 200, text: async () => html });
  setRequestTimeout(5000);
  setMinDelay(1000);
  await assert.rejects(fetchNew('asas', 24), (e) => !e.fatal && /^Private community: r\/asas\./.test(e.message));
});
