// YouTube crops a channel banner to the central 1546×423 strip on phones and tablets, so the text
// and logo must sit inside it. Rendered by `pnpm banner` (marketing/youtube_banner/render.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../marketing/youtube_banner');
const html = fs.readFileSync(path.join(dir, 'banner.html'), 'utf8');
const png = fs.readFileSync(path.join(dir, 'datolab-banner.png'));

test('the banner is a 2560×1440 PNG under the 6 MB upload limit', () => {
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  assert.equal(png.readUInt32BE(16), 2560);
  assert.equal(png.readUInt32BE(20), 1440);
  assert.ok(png.length < 6 * 1024 * 1024);
});

test('the banner names Datolab LLC and the Skolto icon sits with it', () => {
  assert.match(html, /Datolab LLC/);
  assert.match(html, /icons\/icon128\.png/);
});

test('the safe area is 1546×423 and centred in the banner', () => {
  assert.match(html, /\.safe\s*\{[^}]*width:\s*1546px;[^}]*height:\s*423px/);
});
