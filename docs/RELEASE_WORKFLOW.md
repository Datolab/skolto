# Release workflow

Releases follow [ADR-0003](adr/0003-cut-releases-in-github-actions-and-publish-only-from-release-tags.md).

```mermaid
flowchart TD
    A[Merge PRs to main<br/>tests, lint, commitlint] --> B[Run the Release workflow<br/>patch / minor / major]
    B --> C[release-it bumps the versions<br/>and writes CHANGELOG.md]
    C --> D[Signed commit and vX.Y.Z tag<br/>pushed with the deploy key]
    D --> E[Deploy workflow on the tag]
    E --> F[Check the tag, pack, unpack,<br/>scan for secrets and missing files]
    F --> G[Upload to the Chrome Web Store<br/>and submit for review]
    D --> H[Site workflow on the tag:<br/>build, scan, deploy skolto.app]
```

## Cutting a release

1. Make sure `main` is green.
2. **Actions → Release → Run workflow**, pick the bump, and run it on `main`.
3. Watch the **Deploy** run that the new tag starts.

## One-time setup

Repository secrets:

| Secret | What it is |
|---|---|
| `RELEASE_DEPLOY_KEY` | Private half of an SSH deploy key with write access, allowed to push to `main` |
| `RELEASE_SIGNING_KEY` | Private SSH key that signs the release commit and tag |
| `RELEASE_GIT_EMAIL` | Email of the release commits; register the signing key on its GitHub account to show them as verified |
| `CWS_CLIENT_ID`, `CWS_CLIENT_SECRET`, `CWS_REFRESH_TOKEN` | Chrome Web Store API credentials |

Committed config: `chromeWebStore.extensionId` and `chromeWebStore.publisherId` in
`apps/extension/package.json`. Deploys fail until both are set. Step by step:
[DEPLOY_RUNBOOK.md](DEPLOY_RUNBOOK.md).

## Releasing from a laptop

Not recommended, but it works the same way: `pnpm release` (or `release:minor` / `release:major`)
on a clean `main` with signing configured.
