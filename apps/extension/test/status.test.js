import test from 'node:test';
import assert from 'node:assert/strict';
import { isScanRunning, STALE_SCAN_MS } from '../src/lib/status.js';

test('a scan that just started is running', () => {
  assert.equal(isScanRunning({ running: true, startedAt: 1000 }, 2000), true);
});

test('a scan marked running for longer than the stale limit is not running', () => {
  assert.equal(isScanRunning({ running: true, startedAt: 1000 }, 1000 + STALE_SCAN_MS), false);
});

test('a running flag without a start time is treated as stale', () => {
  assert.equal(isScanRunning({ running: true }, Date.now()), false);
});

test('a finished or empty status is not running', () => {
  assert.equal(isScanRunning({ running: false, startedAt: 1000 }, 2000), false);
  assert.equal(isScanRunning({}, 2000), false);
});
