// An update shows a NEW badge instead of opening a tab, and the popup links to the What's New page.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { WHATS_NEW_URL, badgeFor, unseenVersionAfter } from '../src/lib/whats-new.js';

test('an update to a new version leaves that version unseen', () => {
  assert.equal(unseenVersionAfter({ reason: 'update', previousVersion: '0.4.1' }, '0.4.2'), '0.4.2');
});

test('a fresh install, a reload on the same version, and a browser update announce nothing', () => {
  assert.equal(unseenVersionAfter({ reason: 'install' }, '0.4.2'), null);
  assert.equal(unseenVersionAfter({ reason: 'update', previousVersion: '0.4.2' }, '0.4.2'), null);
  assert.equal(unseenVersionAfter({ reason: 'chrome_update' }, '0.4.2'), null);
});

test('unseen matches show their count and win over the update notice', () => {
  assert.deepEqual(badgeFor({ unseenResults: 3, unseenVersion: '0.4.2' }), { text: '3', color: '#d93a00' });
});

test('an update with no unseen matches shows NEW', () => {
  assert.deepEqual(badgeFor({ unseenResults: 0, unseenVersion: '0.4.2' }), { text: 'NEW', color: '#3b82f6' });
});

test('nothing unseen shows no badge, and counts cap at 999', () => {
  assert.equal(badgeFor({ unseenResults: 0, unseenVersion: null }).text, '');
  assert.equal(badgeFor({ unseenResults: 5000, unseenVersion: null }).text, '999');
});

test('the link points at the page the site builds', () => {
  assert.equal(WHATS_NEW_URL, 'https://skolto.app/whats-new/');
  assert.ok(fs.existsSync(new URL('../../web/whats-new/index.html', import.meta.url)));
});

test('the popup and the options page always link to What\'s New, not only right after an update', () => {
  for (const page of ['popup/popup.html', 'options/options.html']) {
    const html = fs.readFileSync(new URL(`../src/${page}`, import.meta.url), 'utf8');
    assert.ok(html.includes(`href="${WHATS_NEW_URL}"`), `${page} has no What's New link`);
  }
});
