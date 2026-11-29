// The home page sends people to the store listing the deploy publishes to, and carries the notices
// the listing and the privacy policy rely on.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const web = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const root = path.resolve(web, '../..');
const home = fs.readFileSync(path.join(web, 'index.html'), 'utf8');
const { extensionId } = JSON.parse(fs.readFileSync(path.join(root, 'apps/extension/package.json'), 'utf8')).chromeWebStore;

test('any store link on the home page points at the committed extension ID', () => {
  const links = [...home.matchAll(/href="(https:\/\/chromewebstore\.google\.com[^"]*)"/g)].map((m) => m[1]);
  for (const link of links) assert.equal(link, `https://chromewebstore.google.com/detail/${extensionId}`);
});

test('until the store listing is approved, the install buttons lead to the install steps on GitHub', () => {
  // The store page doesn't exist while the first version is in review, so a store link would 404.
  const buttons = [...home.matchAll(/<a class="button primary" href="([^"]+)">([^<]+)<\/a>/g)];
  assert.ok(buttons.length > 0, 'no install button');
  for (const [, href, label] of buttons) {
    assert.equal(href, 'https://github.com/Datolab/skolto#-install-developer-mode');
    assert.doesNotMatch(label, /Chrome Web Store|Add to Chrome/);
  }
});

test('the home page says skolto is not affiliated with Reddit', () => {
  assert.match(home, /not affiliated with or endorsed by Reddit, Inc\./);
});

test('the swarm is hidden from assistive technology', () => {
  assert.match(home, /<div class="swarm" aria-hidden="true">/);
});

test('the logo and favicon load from the site root, in the dev server and in the build', () => {
  // A path outside apps/web only resolves in the build, so the dev server showed a broken logo.
  const refs = [...home.matchAll(/(?:src|href)="([^"]+\.png)"/g)].map((m) => m[1]);
  assert.ok(refs.length > 0, 'no images');
  for (const ref of refs) {
    assert.match(ref, /^\/[^/]+\.png$/, `${ref} is not served from the site root`);
    assert.ok(fs.existsSync(path.join(root, 'apps/extension/src/icons', ref)), `${ref} is not an extension icon`);
  }
});
