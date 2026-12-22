// The scan runs in an MV3 service worker that Chrome stops when it has been idle for about 30 s, so a
// long scan has to keep calling the extension API and save what it found as it goes.
import test from 'node:test';
import assert from 'node:assert/strict';

const nowIso = (hoursAgo) => new Date(Date.now() - hoursAgo * 3600_000).toISOString();
const post = (id, hoursAgo) => `<shreddit-post id="t3_${id}" permalink="/r/x/comments/${id}/q/" post-title="How do I ${id}?"
  author="someone" subreddit-name="x" comment-count="0" score="1" created-timestamp="${nowIso(hoursAgo)}"></shreddit-post>`;

const events = [];
const store = {
  settings: { intervalMin: 30, minDelayMs: 1000, retentionHours: 72 },
  watchlists: [{ id: 'w1', name: 'Test', enabled: true, subreddits: ['aaa', 'bbb'], windowHours: 24, questionsOnly: false,
    maxReplies: 0, deepCheck: false, minScore: 0, include: '', exclude: '', flairs: '', allowNsfw: false }],
};
let onMessage;
globalThis.chrome = {
  storage: {
    local: {
      get: async () => structuredClone(store),
      set: async (patch) => { Object.assign(store, structuredClone(patch)); events.push({ type: 'set', patch: structuredClone(patch) }); },
    },
    onChanged: { addListener() {} },
  },
  action: { setBadgeBackgroundColor: async () => {}, setBadgeText: async () => {} },
  alarms: { clear: async () => {}, create() {}, onAlarm: { addListener() {} } },
  runtime: { onInstalled: { addListener() {} }, onStartup: { addListener() {} }, getManifest: () => ({ version: '0' }),
    onMessage: { addListener: (fn) => { onMessage = fn; } } },
};
// One fresh question, and one older than the window so each subreddit's feed ends after its first page.
globalThis.fetch = async (url) => {
  const sub = /\/r\/(\w+)\//.exec(url)[1];
  events.push({ type: 'fetch', sub });
  return { status: 200, text: async () => post(`${sub}1`, 1) + post(`${sub}2`, 30) };
};
await import('../src/background.js');

const scan = () => new Promise((resolve) => onMessage({ type: 'scan' }, {}, resolve));

test('a scan reports in before every request and saves each subreddit as it finishes', async () => {
  const done = await scan();
  assert.equal(done.ok, true);

  const fetches = events.filter((e) => e.type === 'fetch');
  assert.deepEqual(fetches.map((f) => f.sub), ['aaa', 'bbb']);

  // A heartbeat precedes each request.
  for (const f of fetches) {
    const before = events.slice(0, events.indexOf(f)).filter((e) => e.type === 'set' && e.patch.status?.running && e.patch.status.heartbeatAt);
    assert.ok(before.length >= fetches.indexOf(f) + 1, `no heartbeat before the request for r/${f.sub}`);
  }

  // What r/aaa turned up is saved before r/bbb is requested, so a worker stopped there loses nothing.
  const bbb = events.indexOf(fetches[1]);
  const saved = events.slice(0, bbb).some((e) => e.type === 'set' && e.patch.results && 'aaa1' in e.patch.results);
  assert.ok(saved, 'r/aaa results were not saved before r/bbb was requested');
});

test('a finished scan is no longer running, and keeps both subreddits\' results', () => {
  assert.equal(store.status.running, false);
  assert.deepEqual(Object.keys(store.results).sort(), ['aaa1', 'bbb1']);
});

test('a rescan keeps which posts were opened and which were marked answered', async () => {
  store.results.aaa1 = { ...store.results.aaa1, openedAt: 111, answeredAt: 222 };
  store.results.bbb1 = { ...store.results.bbb1, openedAt: 333 };
  await scan();
  assert.equal(store.results.aaa1.openedAt, 111);
  assert.equal(store.results.aaa1.answeredAt, 222);
  assert.equal(store.results.bbb1.openedAt, 333);
  assert.equal(store.results.bbb1.answeredAt, undefined);
});

test('a mark or a dismissal made while a scan runs survives it', async () => {
  delete store.results.aaa1.answeredAt;
  delete store.dismissed;
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    // The popup writes while the scan waits for r/aaa.
    if (url.includes('/r/aaa/')) {
      store.results.aaa1.answeredAt = 444;
      delete store.results.bbb1;
      store.dismissed = { bbb1: Date.now() };
    }
    return realFetch(url);
  };
  try { await scan(); } finally { globalThis.fetch = realFetch; }
  assert.equal(store.results.aaa1.answeredAt, 444);
  assert.ok(!('bbb1' in store.results), 'the dismissed post came back');
  assert.ok('bbb1' in store.dismissed, 'the dismissal was lost');
});

test('an answered post stays in the activity log after it leaves the results', async () => {
  store.activity.aaa1 = { ...store.activity.aaa1, answeredAt: 555 };
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const r = await realFetch(url);
    return { ...r, text: async () => (await r.text()).replaceAll('comment-count="0"', 'comment-count="1"') };
  };
  try { await scan(); } finally { globalThis.fetch = realFetch; }
  assert.ok(!('aaa1' in store.results));
  assert.equal(store.activity.aaa1.answeredAt, 555);
  assert.equal(store.activity.aaa1.sub, 'x');
});
