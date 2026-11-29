// The store listing's support URL. Its answers are held to the messages the extension really shows,
// so a new error message can't ship without an explanation here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const web = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const root = path.resolve(web, '../..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const page = fs.readFileSync(path.join(web, 'support/index.html'), 'utf8');
const text = page.replace(/<[^>]+>/g, ' ').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ');

// The fixed start of each message: the text before any ${...} and before the first sentence ends.
function errorMessages() {
  const sources = read('apps/extension/src/lib/reddit.js') + read('apps/extension/src/lib/html.js');
  const literals = [
    ...sources.matchAll(/new RedditError\((['`])(.+?)\1/g),
    ...sources.matchAll(/return (')(Reddit .+?)'/g),
  ].map((m) => m[2]);
  return literals.map((m) => m.split('${')[0].split(/(?<=[.—]) /)[0].trim());
}

test('the support page explains every error message the extension shows', () => {
  const messages = errorMessages();
  assert.ok(messages.length >= 6, `found only ${messages.length} messages`);
  for (const message of messages) assert.ok(text.includes(message), `not explained: ${message}`);
});

test('the support page explains the popup message shown when nothing is found', () => {
  const empty = read('apps/extension/src/popup/popup.html').match(/<p id="empty"[^>]*>([^<]+)</)[1];
  assert.ok(text.includes(empty.split('.')[0]), 'the empty-list message is not explained');
});

test('the support page warns not to post the downloaded page HTML publicly', () => {
  assert.match(text, /Download page HTML/);
  assert.match(text, /Reddit username/);
});

test('the support page says where to report a problem', () => {
  assert.match(page, /href="https:\/\/github\.com\/Datolab\/skolto\/issues\/new"/);
  assert.match(page, /href="https:\/\/github\.com\/Datolab\/skolto\/issues"/);
});

test('the site build serves the support page at /support/, linked from the home and privacy pages', () => {
  execFileSync('npx', ['vite', 'build', '--logLevel', 'error'], { cwd: web, stdio: 'pipe' });
  assert.ok(fs.existsSync(path.join(web, 'dist/support/index.html')), 'dist/support/index.html is missing');
  for (const built of ['dist/index.html', 'dist/privacy/index.html']) {
    assert.match(fs.readFileSync(path.join(web, built), 'utf8'), /href="\/support\/"/, `${built} doesn't link to /support/`);
  }
});

