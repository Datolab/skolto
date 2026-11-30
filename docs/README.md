# Skolto documentation

- [Development](../DEVELOPMENT.md): setup, commands and the commit rules
- [Release workflow](RELEASE_WORKFLOW.md): how a version gets to the Chrome Web Store
- [Deploy runbook](DEPLOY_RUNBOOK.md): one-time setup so the pipeline can publish to the Chrome Web Store
- [Store listing](STORE_LISTING.md): Chrome Web Store copy, privacy answers and the first submission
- [Promo video](PROMO_VIDEO.md): how the 33-second video is drawn, voiced, scored and published
- Architecture decisions:
  - [ADR-0001](adr/0001-organize-the-repository-as-a-pnpm-and-turborepo-monorepo.md): organize the repository as a pnpm and Turborepo monorepo
  - [ADR-0002](adr/0002-keep-the-extension-in-plain-javascript-with-no-build-step.md): keep the extension in plain JavaScript with no build step
  - [ADR-0003](adr/0003-cut-releases-in-github-actions-and-publish-only-from-release-tags.md): cut releases in GitHub Actions and publish only from release tags
  - [ADR-0004](adr/0004-license-skolto-under-mit.md): license skolto under MIT
  - [ADR-0005](adr/0005-host-skolto-app-on-github-pages.md): host skolto.app on GitHub Pages

New decisions: `adr new "Title"` from the repository root.
