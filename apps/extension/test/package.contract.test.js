// The Chrome Web Store gets the zip that `pnpm pack` builds, so these tests run against that zip,
// unpacked, and against the check the deploy workflow runs on it before uploading.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const extensionDir = path.join(root, 'apps/extension');
const checkScript = path.join(root, 'scripts/check-extension-package.js');
const { version } = JSON.parse(fs.readFileSync(path.join(extensionDir, 'package.json'), 'utf8'));

const tempDir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'skolto-package-'));

const secretScript = path.join(root, 'scripts/check-secret-values.js');

const run = (script, dir, secrets = {}) =>
  spawnSync(process.execPath, [script, dir], {
    encoding: 'utf8',
    env: { PATH: process.env.PATH, ALL_SECRETS: JSON.stringify(secrets) },
  });
const check = (dir) => run(checkScript, dir);
const scanSecrets = (dir, secrets) => run(secretScript, dir, secrets);

function packedExtension() {
  execFileSync('npm', ['run', '--silent', 'pack'], { cwd: extensionDir, stdio: 'pipe' });
  const zip = path.join(extensionDir, `dist/skolto-${version}.zip`);
  const dir = tempDir();
  execFileSync('unzip', ['-q', zip, '-d', dir]);
  return dir;
}

function copyOfSources() {
  const dir = tempDir();
  fs.cpSync(path.join(extensionDir, 'src'), dir, { recursive: true });
  return dir;
}

test('the packed zip holds the manifest at its root and every file the extension loads', () => {
  const dir = packedExtension();
  assert.ok(fs.existsSync(path.join(dir, 'manifest.json')));
  const result = check(dir);
  assert.equal(result.status, 0, result.stderr);
});

test('the packed zip leaves out tests and macOS metadata', () => {
  const dir = packedExtension();
  const files = fs.readdirSync(dir, { recursive: true }).map(String);
  assert.ok(!files.some((f) => f.endsWith('.DS_Store')), files.join(', '));
  assert.ok(!files.some((f) => f.includes('.test.')), files.join(', '));
});

test('a directory that contains a secret value fails without printing the value', () => {
  const dir = copyOfSources();
  const secret = 'cws-refresh-token-1234567890';
  fs.appendFileSync(path.join(dir, 'background.js'), `\nconst leaked = '${secret}';\n`);
  const result = scanSecrets(dir, { CWS_REFRESH_TOKEN: secret });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /background\.js contains the value of CWS_REFRESH_TOKEN/);
  assert.ok(!(result.stdout + result.stderr).includes(secret));
});

test('short secret values are not matched, so they cannot fail every package by chance', () => {
  const result = scanSecrets(copyOfSources(), { SHORT: 'true' });
  assert.equal(result.status, 0, result.stderr);
});

test('a package missing a file the manifest names fails', () => {
  const dir = copyOfSources();
  fs.rmSync(path.join(dir, 'icons/icon48.png'));
  const result = check(dir);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /manifest\.json names icons\/icon48\.png/);
});

test('a package missing a module a script imports fails', () => {
  const dir = copyOfSources();
  fs.rmSync(path.join(dir, 'lib/html.js'));
  const result = check(dir);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /lib\/reddit\.js imports lib\/html\.js/);
});

test('a package missing a script or stylesheet a page loads fails', () => {
  const dir = copyOfSources();
  fs.rmSync(path.join(dir, 'popup/popup.css'));
  const result = check(dir);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /popup\/popup\.html loads popup\/popup\.css/);
});

test('the packed zip carries the MIT license, which must travel with every copy', () => {
  const dir = packedExtension();
  const license = path.join(dir, 'LICENSE');
  assert.ok(fs.existsSync(license), 'LICENSE is not in the zip');
  assert.equal(fs.readFileSync(license, 'utf8'), fs.readFileSync(path.join(root, 'LICENSE'), 'utf8'));
});

test('every package declares the license the repository is under', () => {
  for (const file of ['package.json', 'apps/extension/package.json', 'apps/web/package.json']) {
    assert.equal(JSON.parse(fs.readFileSync(path.join(root, file), 'utf8')).license, 'MIT', file);
  }
});

test('the manifest asks only for the permissions the extension uses', () => {
  // `tabs` shows "Read your browsing history" at install. The reddit.com host permission already
  // lets chrome.tabs.query match reddit.com tabs by URL, so it isn't needed.
  const manifest = JSON.parse(fs.readFileSync(path.join(extensionDir, 'src/manifest.json'), 'utf8'));
  assert.deepEqual(manifest.permissions, ['storage', 'alarms', 'scripting']);
  assert.deepEqual(manifest.host_permissions, ['https://www.reddit.com/*']);
});
