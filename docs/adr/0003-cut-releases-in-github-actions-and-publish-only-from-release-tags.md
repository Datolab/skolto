# ADR-0003: Cut releases in GitHub Actions and publish only from release tags

## Status

Proposed

## Date

2026-11-28

## Context

The Chrome Web Store rejects an upload whose manifest version it has already seen, and the
changelog is generated from commit titles. MeetRinger cuts releases in its pipeline and deploys
only from `vX.Y.Z` tags, on GitLab. skolto lives on GitHub, where pushes made with the built-in
`GITHUB_TOKEN` do not start other workflows, and only the secrets a step names are in its
environment.

## Decision Drivers

- A published version must match its tag, its manifest and its changelog entry.
- Release commits and tags must be signed.
- The published zip must never contain a CI secret.

## Options Considered

### Option 1: Release from a laptop

- **Good:** No CI secrets for signing.
- **Bad:** The release depends on whoever runs it having a clean checkout and the right tools.

### Option 2: Manual release workflow, deploy workflow on tags

- **Good:** Every release runs the same steps. The deploy only ever sees a tagged, tested commit.
- **Bad:** Needs a deploy key and a signing key stored as repository secrets.

## Decision

We will cut releases with a manual `Release` workflow on `main`. It runs release-it, which bumps the
version in `package.json`, `apps/extension/package.json` and `apps/extension/src/manifest.json`,
writes `CHANGELOG.md`, and pushes a signed `chore(release)` commit and `vX.Y.Z` tag. The push goes
through a deploy key (`RELEASE_DEPLOY_KEY`) so that the tag starts the `Deploy` workflow.

`Deploy` runs only for `vX.Y.Z` tags. Before the upload it checks that the tag matches every
versioned file, packs the zip, unpacks it, and scans it for the value of every repository secret
(passed as `toJSON(secrets)`) and for files the manifest, pages or modules reference but the zip
lacks. The Chrome Web Store extension ID is committed in `apps/extension/package.json`, not read
from a CI variable.

Pull requests must pass the tests, lint and commitlint, because every commit title feeds the changelog.

## Consequences

### Positive

- A release is one button. The store only ever receives tagged, tested, scanned packages.

### Negative / Trade-offs

- `RELEASE_DEPLOY_KEY` needs write access and must be allowed to push to `main` past branch
  protection.

### Risks

- If the deploy key leaks, someone can push to `main`. Keep it scoped to this repository and
  rotate it with the signing key.

## Links

- Related: [docs/RELEASE_WORKFLOW.md](../RELEASE_WORKFLOW.md)
