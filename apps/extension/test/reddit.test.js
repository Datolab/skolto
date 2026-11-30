import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchHTML, setRequestTimeout } from '../src/lib/reddit.js';

test('a request that never answers fails instead of hanging the scan', async () => {
  globalThis.chrome = { tabs: { query: async () => [] } };
  globalThis.fetch = (_url, { signal }) => new Promise((_, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason));
  });
  setRequestTimeout(50);
  await assert.rejects(fetchHTML('/r/test/new/'), /Reddit refused the request/);
});
