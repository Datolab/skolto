import test from 'node:test';
import assert from 'node:assert/strict';
import { isScanRunning, STALE_SCAN_MS } from '../src/lib/status.js';

test('a scan that just started is running', () => {
  assert.equal(isScanRunning({ running: true, startedAt: 1000 }, 2000), true);
});

test('a scan with no heartbeat is judged by when it started', () => {
  assert.equal(isScanRunning({ running: true, startedAt: 1000 }, 1000 + STALE_SCAN_MS), false);
});

test('a long scan that keeps reporting in is still running', () => {
  const status = { running: true, startedAt: 0, heartbeatAt: 30 * 60 * 1000 };
  assert.equal(isScanRunning(status, 30 * 60 * 1000 + STALE_SCAN_MS - 1), true);
});

test('a scan that stopped reporting in is dead, however recently it started', () => {
  const status = { running: true, startedAt: 1000, heartbeatAt: 1000 };
  assert.equal(isScanRunning(status, 1000 + STALE_SCAN_MS), false);
});

test('a dead scan is noticed within a few minutes, so the popup never waits ten', () => {
  assert.ok(STALE_SCAN_MS <= 3 * 60 * 1000);
});

test('a running flag without a start time is treated as stale', () => {
  assert.equal(isScanRunning({ running: true }, Date.now()), false);
});

test('a finished or empty status is not running', () => {
  assert.equal(isScanRunning({ running: false, startedAt: 1000 }, 2000), false);
  assert.equal(isScanRunning({}, 2000), false);
});
