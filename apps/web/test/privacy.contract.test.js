// The Chrome Web Store review compares the privacy policy with the extension and its listing
// (docs/STORE_LISTING.md), so the policy is held to what the extension actually does.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSite } from './site-build.js';

const web = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const root = path.resolve(web, '../..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'apps/extension/src/manifest.json'), 'utf8'));
const policy = fs.readFileSync(path.join(web, 'privacy/index.html'), 'utf8');
const text = policy.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

test('the policy explains every permission the extension requests', () => {
  for (const permission of [...manifest.permissions, ...manifest.host_permissions]) {
    assert.ok(policy.includes(`<code>${permission}</code>`), `${permission} is not explained`);
  }
});

test('the policy makes the claims the store listing makes', () => {
  assert.match(text, /does not collect/i);
  assert.match(text, /never sent to Datolab/i);
  assert.match(text, /no analytics/i);
  assert.match(text, /www\.reddit\.com/);
  assert.match(text, /Chrome Web Store User Data Policy/);
});

test('the policy says scans reach Reddit with the reader\'s own signed-in session', () => {
  assert.match(text, /sends your reddit\.com cookies to Reddit/i);
  assert.match(text, /signed-in account/i);
});

test('the policy names who is responsible and how to reach them', () => {
  assert.match(text, /Datolab LLC/);
  assert.match(policy, /href="https:\/\/github\.com\/Datolab\/skolto\/issues"/);
});

test('the policy carries an effective date', () => {
  assert.match(text, /Effective \d{4}-\d{2}-\d{2}/);
});

test('the site build serves the policy at /privacy/ and links to it from the home page', () => {
  const dist = buildSite();
  assert.ok(fs.existsSync(path.join(dist, 'privacy/index.html')), 'privacy/index.html is missing');
  assert.match(fs.readFileSync(path.join(dist, 'index.html'), 'utf8'), /href="\/privacy\/"/);
});

test('the policy says how long the home base activity log is kept and what it holds', () => {
  assert.match(text, /which posts you opened or marked answered/i);
  assert.match(text, /14 days/);
});
