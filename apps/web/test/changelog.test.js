// The What's New page lists what changed for visitors, taken from CHANGELOG.md at build time.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseChangelog, renderChangelog } from '../src/changelog.js';
import { changelogPage } from '../changelog-plugin.js';

const web = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const root = path.resolve(web, '../..');
const MARKDOWN = `# Changelog

## 0.5.0 (2026-12-05)

### Features

* **web:** add the what's new page ([aad0667](https://github.com/Datolab/skolto/commit/aad0667))
* **marketing:** add the channel banner ([ab12cd3](https://github.com/Datolab/skolto/commit/ab12cd3))

### Bug Fixes

* **extension:** stop <b>titles</b> halting scans ([bb12cd3](https://github.com/Datolab/skolto/commit/bb12cd3))

### Documentation

* explain the release flow ([cc34de5](https://github.com/Datolab/skolto/commit/cc34de5))

## 0.4.5 (2026-12-04)

### Features

* **marketing:** render the promo video again ([ff00aa1](https://github.com/Datolab/skolto/commit/ff00aa1))

## [0.4.1](https://github.com/Datolab/skolto/compare/v0.4.0...v0.4.1) (2026-11-30)

### Miscellaneous Chores

* bump tooling ([dd45ef6](https://github.com/Datolab/skolto/commit/dd45ef6))

## 0.4.0 (2026-11-28)

### Features

* first release ([ee56f07](https://github.com/Datolab/skolto/commit/ee56f07))
`;

test('each release keeps its version, date, features and fixes', () => {
  const [latest] = parseChangelog(MARKDOWN);
  assert.equal(latest.version, '0.5.0');
  assert.equal(latest.date, '2026-12-05');
  assert.deepEqual(latest.sections.map((s) => s.title), ['New', 'Fixed']);
});

test('notes read for visitors: no scope, no commit link, capitalised', () => {
  const [latest] = parseChangelog(MARKDOWN);
  assert.equal(latest.sections[0].items[0], "Add the what's new page");
});

test('chores and documentation stay off the page, and a release with nothing to show is dropped', () => {
  const versions = parseChangelog(MARKDOWN).map((v) => v.version);
  assert.deepEqual(versions, ['0.5.0', '0.4.0']);
});

test('notes about marketing material stay off the page, and a release with only those is dropped', () => {
  const releases = parseChangelog(MARKDOWN);
  assert.deepEqual(releases[0].sections[0].items, ["Add the what's new page"]);
  assert.ok(!releases.some((v) => v.version === '0.4.5'));
  assert.doesNotMatch(renderChangelog(releases), /banner|promo/i);
});

test('only the newest releases are shown', () => {
  assert.equal(parseChangelog(MARKDOWN, { limit: 1 }).length, 1);
});

test('a note is escaped so a commit title cannot inject markup', () => {
  const html = renderChangelog(parseChangelog(MARKDOWN));
  assert.match(html, /stop &lt;b&gt;titles&lt;\/b&gt; halting scans/i);
  assert.doesNotMatch(html, /<b>titles/);
});

test('the rendered page names each version with its date', () => {
  const html = renderChangelog(parseChangelog(MARKDOWN));
  assert.match(html, /0\.5\.0/);
  assert.match(html, /<time datetime="2026-12-05">/);
});

test('the real CHANGELOG renders its newest visible release into the page', () => {
  const markdown = fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8');
  const [newest] = parseChangelog(markdown);
  assert.ok(newest, 'the CHANGELOG has no release with features or fixes');
  const page = fs.readFileSync(path.join(web, 'whats-new/index.html'), 'utf8');
  const html = changelogPage(path.join(root, 'CHANGELOG.md')).transformIndexHtml(page);
  assert.match(html, new RegExp(`<h2>${newest.version.replaceAll('.', '\\.')} <time`));
  assert.doesNotMatch(html, /<!--changelog-->/);
});

test('the What\'s New page is built and linked from the home page footer', () => {
  const config = fs.readFileSync(path.join(web, 'vite.config.js'), 'utf8');
  assert.match(config, /whats-new\/index\.html/);
  const home = fs.readFileSync(path.join(web, 'index.html'), 'utf8');
  assert.match(home, /<a href="\/whats-new\/">/);
});
