// Real Reddit pages, saved with Diagnostics → Download page HTML and scrubbed with
// scripts/scrub-fixture.js. The hand-written fixture in html.test.js stays green when Reddit changes its
// markup; these do not, so a change that breaks scans fails here first. See test/fixtures/README.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parsePosts, parseComments, findMorePostsPath, detectBlockPage } from '../src/lib/html.js';
import { findLeaks } from '../../../scripts/scrub-fixture.js';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures/pages');
const pages = fs.readdirSync(dir).filter((name) => name.endsWith('.html')).sort();
const read = (name) => fs.readFileSync(path.join(dir, name), 'utf8');
const expectation = (name) => JSON.parse(fs.readFileSync(path.join(dir, name.replace(/\.html$/, '.expect.json')), 'utf8'));

test('there are real pages to hold the parser to', () => {
  assert.ok(pages.length >= 1, 'no fixtures in test/fixtures/pages');
});

for (const name of pages) {
  test(`${name}: is scrubbed of user data`, () => {
    assert.deepEqual(findLeaks(read(name)), []);
  });

  test(`${name}: the parser finds what its expectation file says`, () => {
    const html = read(name);
    const want = expectation(name);
    assert.equal(parsePosts(html).length, want.posts, 'posts');
    if ('comments' in want) assert.equal(parseComments(html).length, want.comments, 'comments');
    assert.equal(Boolean(findMorePostsPath(html)), want.morePosts, 'a "more posts" link');
    const block = detectBlockPage(html);
    if (want.block === null) assert.equal(block, null, 'block page');
    else assert.match(block ?? '', new RegExp(want.block), 'block page');
  });
}

test('every expectation file belongs to a fixture, and every fixture has one', () => {
  const expects = fs.readdirSync(dir).filter((name) => name.endsWith('.expect.json')).map((n) => n.replace('.expect.json', '.html'));
  assert.deepEqual(expects.sort(), pages);
});
