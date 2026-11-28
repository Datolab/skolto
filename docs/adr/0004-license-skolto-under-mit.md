# ADR-0004: License skolto under MIT

## Status

Accepted

## Date

2026-11-28

## Context

skolto is described as a free, open-source Chrome extension, but the repository had no license.
Without one, nobody else may legally use, copy or modify the code, so it is not open source in
practice. The choice comes down to what forks may do, in particular whether a fork republished on
the Chrome Web Store must stay open.

## Decision Drivers

- Make the code usable and contributable with as little friction as possible.
- Keep the obligations on Datolab and on contributors small.
- The extension holds no novel technique worth protecting with copyleft or a patent grant.

## Options Considered

### Option 1: MIT

- **Good:** The most common license for browser extensions. Short, understood everywhere, compatible
  with everything.
- **Bad:** A fork can be closed-source and republished, even sold.

### Option 2: GPL-3.0

- **Good:** A published fork has to release its source under GPL too.
- **Bad:** Some companies and contributors avoid GPL code. Enforcing it against a store clone is
  rarely worth the effort.

### Option 3: Apache-2.0

- **Good:** Permissive, with an explicit patent grant.
- **Bad:** Longer, with NOTICE obligations, and the patent grant matters little here.

### Option 4: MPL-2.0

- **Good:** Changes to skolto's own files stay open.
- **Bad:** Unusual for extensions, so it needs explaining.

## Decision

We will license skolto under MIT, with Datolab LLC as the copyright holder. MIT requires the notice
to accompany every copy, so the Chrome Web Store zip includes `LICENSE`. Every package declares
`"license": "MIT"`.

## Consequences

### Positive

- Anyone can use, fork and contribute without legal review.

### Negative / Trade-offs

- Closed clones of the code are allowed. The skolto name and icon aren't covered by the license, so
  the README asks forks to rename. Registering the name as a trademark is the stronger protection
  if clones become a problem.

### Risks

- The license only means something once the repository is public. Until then the code stays
  closed in practice.
