# Development

## Setup

```bash
corepack enable        # provides the pnpm version pinned in package.json
nvm use                # Node 24, from .nvmrc
pnpm install           # also installs the commit-msg hook
```

## Commands

| Command | What it does |
|---|---|
| `pnpm test` | Every app's tests, through Turborepo |
| `pnpm lint` | ESLint across the workspace |
| `pnpm build` | Builds the apps that have a build (`apps/web`) |
| `pnpm pack` | Zips `apps/extension/src` into `apps/extension/dist/skolto-<version>.zip` |
| `pnpm --filter @skolto/web dev` | Runs the site locally |
| `pnpm format` | Prettier, across the workspace |

## Working on the extension

Load `apps/extension/src` unpacked in `chrome://extensions`. There is no build step
([ADR-0002](docs/adr/0002-keep-the-extension-in-plain-javascript-with-no-build-step.md)): after an
edit, click ↻ on the extension card.

## Commits and branches

- Branch off `main` and open a pull request. CI runs the tests, lint and commitlint.
- Commit titles follow [Conventional Commits](https://www.conventionalcommits.org/) and are 72
  characters at most, for example `feat(extension): hide posts I already answered`. The hook and CI
  both enforce it, because titles become the changelog.

## Releasing

See [docs/RELEASE_WORKFLOW.md](docs/RELEASE_WORKFLOW.md).
