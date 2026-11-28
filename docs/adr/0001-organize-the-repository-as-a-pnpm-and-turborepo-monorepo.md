# ADR-0001: Organize the repository as a pnpm and Turborepo monorepo

## Status

Proposed

## Date

2026-11-28

## Context

skolto started as one Chrome extension folder at the repository root. The skolto.app site is
coming next, and the release and CI tooling needs a home that is not inside the extension's
package. Datolab's other extension, MeetRinger, already uses an `apps/*` pnpm workspace driven by
Turborepo, so the same layout keeps the two projects familiar to work on.

## Decision Drivers

- The extension package must contain only what the browser loads.
- The site and the extension should build, test and lint with one command.
- Datolab projects should share one layout and one release flow.

## Options Considered

### Option 1: Keep a single package at the root

- **Good:** Nothing to learn. No workspace tooling.
- **Bad:** The site, scripts and release tooling would sit next to the extension's files, and the
  package step would have to list what to leave out.

### Option 2: pnpm workspace with `apps/extension` and `apps/web`, run by Turborepo

- **Good:** Each app owns its files and scripts. `pnpm test` runs every app's tests. Same layout as
  MeetRinger.
- **Bad:** Adds pnpm, Turborepo and a lockfile that has to stay committed.

## Decision

We will use a pnpm workspace with `apps/extension` (the extension's source in `src/`, its tests in
`test/`) and `apps/web` (the skolto.app site), run by Turborepo. Repository tooling (commitlint,
release-it, ESLint, Prettier) and the CI scripts live at the root.

## Consequences

### Positive

- The extension zip is built from `apps/extension/src` alone, so it cannot pick up repository files.
- The site can be built and deployed without touching the extension.

### Negative / Trade-offs

- Contributors need pnpm (`corepack enable` provides it).
- The global gitignore skips `*.png` and `pnpm-lock.yaml`, so the repository `.gitignore` has to
  whitelist the extension icons and the lockfile.

### Risks

- Turborepo caches test results by their inputs. A test that reads a file outside its app must list
  that file in `turbo.json`, or a stale result could be replayed.

## Links

- Related: [ADR-0002](0002-keep-the-extension-in-plain-javascript-with-no-build-step.md)
