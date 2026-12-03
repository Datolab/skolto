// The GitHub Actions workflows are not exercised by the unit tests, so these pin the guarantees the
// pipeline makes (ADR-0003): what triggers a publish, and what must pass before the upload runs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const workflow = (name) => parse(fs.readFileSync(path.join(root, '.github/workflows', name), 'utf8'));
const runs = (job) => job.steps.map((step) => step.run ?? '').join('\n');
const indexOf = (job, pattern) => job.steps.findIndex((step) => pattern.test(step.run ?? ''));

test('CI runs the tests and lint on pull requests and on main', () => {
  const ci = workflow('ci.yml');
  assert.ok(ci.on.pull_request !== undefined);
  assert.deepEqual(ci.on.push.branches, ['main']);
  assert.match(runs(ci.jobs.test), /pnpm test/);
  assert.match(runs(ci.jobs.test), /pnpm lint/);
});

test('CI checks the commit titles of a pull request, which feed the changelog', () => {
  const ci = workflow('ci.yml');
  assert.equal(ci.jobs.commit_messages.if, "github.event_name == 'pull_request'");
  assert.match(runs(ci.jobs.commit_messages), /commitlint --from/);
});

test('a release is only cut by hand from main', () => {
  const release = workflow('release.yml');
  assert.deepEqual(Object.keys(release.on), ['workflow_dispatch']);
  assert.equal(release.jobs.release.if, "github.ref == 'refs/heads/main'");
  assert.match(runs(release.jobs.release), /release-it/);
});

test('the release pushes with a deploy key, so its tag starts the deploy workflow', () => {
  // Pushes made with GITHUB_TOKEN start no workflows, so a tag pushed with it would never deploy.
  const checkout = workflow('release.yml').jobs.release.steps.find((s) => s.uses?.startsWith('actions/checkout'));
  assert.equal(checkout.with['ssh-key'], '${{ secrets.RELEASE_DEPLOY_KEY }}');
});

test('the release commit and tag are signed', () => {
  const script = runs(workflow('release.yml').jobs.release);
  assert.match(script, /commit\.gpgsign true/);
  assert.match(script, /tag\.gpgsign true/);
});

test('the store upload runs only for vX.Y.Z tags', () => {
  const deploy = workflow('deploy.yml');
  assert.deepEqual(Object.keys(deploy.on), ['push']);
  assert.deepEqual(deploy.on.push.tags, ['v[0-9]+.[0-9]+.[0-9]+']);
  assert.equal(deploy.on.push.branches, undefined);
});

test('the deploy checks the tag and scans the zip for every secret value before uploading', () => {
  const job = workflow('deploy.yml').jobs.chrome_web_store;
  const upload = indexOf(job, /chrome-webstore-upload/);
  assert.ok(upload > 0, 'no upload step');
  const tagCheck = indexOf(job, /check-release-tag\.js/);
  assert.ok(tagCheck >= 0 && tagCheck < upload, 'the tag check must come before the upload');
  const scan = indexOf(job, /check-extension-package\.js/);
  assert.ok(scan >= 0 && scan < upload, 'the package check must come before the upload');
  assert.equal(job.steps[scan].env.ALL_SECRETS, '${{ toJSON(secrets) }}');
  assert.match(job.steps[scan].run, /unzip/);
});

test('the store listing identity comes from committed config, not from CI variables', () => {
  const job = workflow('deploy.yml').jobs.chrome_web_store;
  assert.doesNotMatch(JSON.stringify(job), /(vars|secrets)\.(EXTENSION|PUBLISHER)_ID/);
  assert.match(runs(job), /chromeWebStore\.extensionId/);
  assert.match(runs(job), /chromeWebStore\.publisherId/);
});

test('the deploy publishes the release, not only uploads a draft', () => {
  // The CLI's bare form uploads and submits for review; its `upload` command leaves a draft.
  const job = workflow('deploy.yml').jobs.chrome_web_store;
  const upload = job.steps[indexOf(job, /chrome-webstore-upload/)].run;
  assert.doesNotMatch(upload, /chrome-webstore-upload-cli@[\d.]+\s+upload\b/);
  assert.match(upload, /--publisher-id "\$PUBLISHER_ID"/);
  assert.match(upload, /--extension-id "\$EXTENSION_ID"/);
});

test('the site deploys on vX.Y.Z tags, and by hand so the privacy page can go live first', () => {
  const site = workflow('site.yml');
  assert.deepEqual(site.on.push.tags, ['v[0-9]+.[0-9]+.[0-9]+']);
  assert.ok('workflow_dispatch' in site.on);
  assert.equal(site.on.push.branches, undefined);
});

test('the site job gets only the permissions a Pages deploy needs', () => {
  const site = workflow('site.yml');
  assert.deepEqual(site.permissions, { contents: 'read', pages: 'write', 'id-token': 'write' });
  assert.equal(site.jobs.pages.environment.name, 'github-pages');
});

test('the site is built, then scanned for every secret value, before it is published', () => {
  const job = workflow('site.yml').jobs.pages;
  const build = indexOf(job, /pnpm --filter @skolto\/web build/);
  const scan = indexOf(job, /check-secret-values\.js apps\/web\/dist/);
  const upload = job.steps.findIndex((step) => step.uses?.startsWith('actions/upload-pages-artifact'));
  const deploy = job.steps.findIndex((step) => step.uses?.startsWith('actions/deploy-pages'));
  assert.ok(build >= 0 && build < scan && scan < upload && upload < deploy, `build ${build}, scan ${scan}, upload ${upload}, deploy ${deploy}`);
  assert.equal(job.steps[scan].env.ALL_SECRETS, '${{ toJSON(secrets) }}');
  assert.equal(job.steps[upload].with.path, 'apps/web/dist');
});

test('the store deploy scans the unpacked zip for secret values with the shared check', () => {
  const job = workflow('deploy.yml').jobs.chrome_web_store;
  const scan = indexOf(job, /check-secret-values\.js/);
  assert.ok(scan >= 0 && scan < indexOf(job, /chrome-webstore-upload/));
});

// Each `uses: owner/name@<sha> # vX.Y.Z` line, read from the file text because YAML drops the comment.
function actionRefs() {
  const dir = path.join(root, '.github/workflows');
  return fs.readdirSync(dir).flatMap((name) =>
    [...fs.readFileSync(path.join(dir, name), 'utf8').matchAll(/uses:\s*(\S+)@(\S+)(?:\s+#\s*(\S+))?/g)].map(
      ([, action, sha, version = '']) => ({ action, sha, version, ref: `${action}@${sha}` }),
    ),
  );
}

test('every action runs on Node.js 24, since runners have deprecated Node.js 20', () => {
  // The first major of each action whose runtime is node24 (for composite actions, whose nested
  // actions are).
  const node24 = {
    'actions/checkout': 5,
    'actions/setup-node': 5,
    'actions/upload-pages-artifact': 5,
    'actions/deploy-pages': 5,
    'pnpm/action-setup': 5,
  };
  const uses = actionRefs();
  assert.ok(uses.length > 0);
  for (const { action, version, ref } of uses) {
    assert.ok(action in node24, `${ref}: no known Node.js 24 version for this action`);
    assert.ok(Number(version.replace(/^v/, '').split('.')[0]) >= node24[action], `${ref} runs on Node.js 20`);
  }
});

test('every action is pinned to a commit SHA, with its version in a comment', () => {
  // A tag can be moved to other code after review; a commit SHA cannot.
  for (const { ref, sha, version } of actionRefs()) {
    assert.match(sha, /^[0-9a-f]{40}$/, `${ref} is not pinned to a commit SHA`);
    assert.match(version, /^v\d+\.\d+\.\d+$/, `${ref} has no # vX.Y.Z comment`);
  }
});

test('the release bump reaches the shell through env, never interpolated into the script', () => {
  const step = workflow('release.yml').jobs.release.steps.find((s) => /release-it/.test(s.run ?? ''));
  assert.equal(step.env.BUMP, '${{ inputs.bump }}');
  assert.doesNotMatch(step.run, /\$\{\{/);
  for (const name of fs.readdirSync(path.join(root, '.github/workflows'))) {
    for (const job of Object.values(workflow(name).jobs)) {
      for (const run of job.steps.map((x) => x.run).filter(Boolean)) {
        assert.doesNotMatch(run, /\$\{\{\s*(inputs|github\.event|github\.head_ref)/, `${name} interpolates an input into a script`);
      }
    }
  }
});
