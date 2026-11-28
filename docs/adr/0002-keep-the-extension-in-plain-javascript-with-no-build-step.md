# ADR-0002: Keep the extension in plain JavaScript with no build step

## Status

Proposed

## Date

2026-11-28

## Context

The monorepo layout (ADR-0001) comes from MeetRinger, whose extension is TypeScript and React
built by Vite. skolto's extension is a few hundred lines of plain ES modules that Chrome loads
straight from `apps/extension/src`. Its parsing and filter logic is covered by `node --test`.

## Options Considered

### Option 1: Migrate to TypeScript, React and Vite like MeetRinger

- **Good:** Types, and the same stack as MeetRinger.
- **Bad:** A rewrite, plus a build step between editing and reloading the extension, for a codebase
  this size.

### Option 2: Keep plain JavaScript modules with no build step

- **Good:** `Load unpacked` on `apps/extension/src` runs the code you edited. The zip is the source.
- **Bad:** No compile-time type checking.

## Decision

We will keep the extension in plain JavaScript with no build step. We'll revisit this if the
extension grows a UI that needs components, or if type errors start reaching releases.

## Consequences

### Positive

- What ships is byte for byte what is reviewed.
- No bundler configuration to maintain.

### Negative / Trade-offs

- The package check (`scripts/check-extension-package.js`) has to find missing imports itself,
  since no bundler fails on them.

## Links

- Related: [ADR-0001](0001-organize-the-repository-as-a-pnpm-and-turborepo-monorepo.md)
