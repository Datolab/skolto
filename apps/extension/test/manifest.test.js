import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const manifest = JSON.parse(fs.readFileSync(new URL('../src/manifest.json', import.meta.url), 'utf8'));

test('the extension name is capitalised and carries the tagline, within the store limit', () => {
  assert.equal(manifest.name, 'Skolto: grep for unanswered Reddit questions');
  assert.ok(manifest.name.length <= 75);
});

test('the short name is the capitalised brand alone', () => {
  assert.equal(manifest.short_name, 'Skolto');
});
