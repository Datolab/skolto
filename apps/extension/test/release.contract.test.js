// Releases bump three version fields at once (ADR-0003). The store rejects an upload whose manifest
// version it has already seen, and the tag names the version that ships, so all of them must agree.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const json = (file) => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
const VERSIONED = ['package.json', 'apps/extension/package.json', 'apps/extension/src/manifest.json'];

const checkTag = (tag) =>
  spawnSync(process.execPath, [path.join(root, 'scripts/check-release-tag.js'), tag], { encoding: 'utf8' });

test('the repository, extension package and manifest carry the same version', () => {
  const versions = VERSIONED.map((file) => json(file).version);
  assert.deepEqual(new Set(versions).size, 1, VERSIONED.map((f, i) => `${f}: ${versions[i]}`).join(', '));
});

test('release-it bumps every versioned file, not only the root package.json', () => {
  const bumper = json('.release-it.json').plugins['@release-it/bumper'];
  const bumped = bumper.out.map((entry) => (typeof entry === 'string' ? entry : entry.file));
  for (const file of VERSIONED.slice(1)) assert.ok(bumped.includes(file), `${file} is not bumped`);
});

test('release-it signs its tag as vX.Y.Z and leaves publishing to the deploy workflow', () => {
  const config = json('.release-it.json');
  assert.equal(config.git.tagName, 'v${version}');
  assert.equal(config.npm.publish, false);
});

test('a tag matching the version passes the release check', () => {
  const result = checkTag(`v${json('package.json').version}`);
  assert.equal(result.status, 0, result.stderr);
});

test('a tag that does not match the version fails the release check', () => {
  const result = checkTag('v0.0.0-not-this');
  assert.equal(result.status, 1);
  assert.match(result.stderr, /v0\.0\.0-not-this/);
});

test('commit titles are held to Conventional Commits and 72 characters', async () => {
  const { default: config } = await import(path.join(root, 'commitlint.config.js'));
  assert.deepEqual(config.extends, ['@commitlint/config-conventional']);
  assert.deepEqual(config.rules['header-max-length'], [2, 'always', 72]);
});

test('the committed Chrome Web Store extension ID has the shape Chrome gives IDs', () => {
  // 32 letters from a to p: a typo here would make every deploy fail with itemNotFound.
  const { extensionId } = json('apps/extension/package.json').chromeWebStore;
  assert.match(extensionId, /^[a-p]{32}$/);
});

test('the committed Chrome Web Store publisher ID has the shape of the dashboard URL segment', () => {
  const { publisherId } = json('apps/extension/package.json').chromeWebStore;
  assert.match(publisherId, /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
});
