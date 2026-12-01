# Skolto roadmap

What is done, what is next, and the track of every fix. `CHANGELOG.md` lists every release; this page
adds the reason behind each fix and what is still open.

## Status (2026-12-01)

Latest release: **0.4.1** (tag `v0.4.1`, cut by the Release workflow on 2026-11-30). 0.4.0, submitted
by hand, was approved by Google on 2026-11-30.

### ✅ Completed

- **Extension** (0.4.0): watchlists, unanswered-post detection, background scans, popup and options page
- **Chrome Web Store listing** (0.4.0): approved 2026-11-30 ([STORE_LISTING.md](STORE_LISTING.md))
- **Landing, privacy and support pages** on skolto.app, with issue forms tied to the support page
- **Releases from GitHub Actions** (0.4.1): the Release workflow bumps the version, writes `CHANGELOG.md` and tags; the tag starts the store upload ([ADR-0003](adr/0003-cut-releases-in-github-actions-and-publish-only-from-release-tags.md))
- **Store name and tagline** (0.4.1): "Skolto: grep for unanswered Reddit questions"
- **Promo videos** (landscape and vertical) and the Datolab LLC YouTube banner ([PROMO_VIDEO.md](PROMO_VIDEO.md))

### 🚧 Next

- **What's New page and changelog on the site**: generate `changelog.json` from `CHANGELOG.md` at build time and publish it at skolto.app/whats-new. Visitors see only Features and Bug Fixes, not chores, tests or CI.
- **Update and install notifications in the extension**: a welcome page on install and a NEW badge on the toolbar icon after an update, linking to the What's New page. Today the extension does neither (see [Update notifications](#update-notifications)).
- **Dependency updates**: `pnpm audit` reports 23 advisories, all in dev tooling (`release-it`, `eslint`, `vite`, `turbo`, `yaml`). None ship in the extension.
- **Harden the workflows**: pin GitHub Actions by commit SHA, and pass `inputs.bump` to `release-it` through `env` instead of the shell command.
- **Say it in the privacy policy**: scans send the user's logged-in Reddit cookies, because requests go through their own session.

### 💡 Waiting for demand

Not planned. Build only once users ask for it.

- Nothing parked yet.

## Update notifications

How people learn that a new version exists:

- **Chrome updates the extension by itself**, usually within a few hours of the store approving a release. There is nothing to build for the update itself.
- **The extension does not tell the user anything** when that happens. There is no `chrome.runtime.onInstalled` branch for `install` or `update` (`apps/extension/src/background.js` only sets defaults and the scan alarm), and no What's New page yet.
- **Planned:** a welcome page on `install`, and on `update` a NEW badge on the toolbar icon that clears when the user opens What's New. A badge rather than opening a tab, so an update never interrupts anyone.

## Fix log

Every fix, newest first. A security finding is listed with how it was found. Bug fixes in the
changelog come from commit titles; this table keeps the reason.

| Date | Fix | Why it mattered | Commit | Release |
|---|---|---|---|---|
| 2026-12-01 | Accept only Reddit post paths as post links | A permalink was joined onto the Reddit origin unchecked, so a value like `@host/x` changed a link's host. Found in the security audit; Reddit generates these values, so it was defence in depth | `4f70e60` | after 0.4.1 |
| 2026-12-01 | Stop post titles from halting scans | A post titled "too many requests" made a normal listing look like a block page, which aborts the whole scan, so one Reddit user could stop scans for everyone watching that subreddit. Found in the security audit | `7900546` | after 0.4.1 |
| 2026-11-30 | Stop scans hanging on stalled Reddit requests | Requests had no timeout, so one stalled fetch froze the scan and every later alarm reused it. A worker killed mid-scan left `running: true` in storage and the popup stuck on "Scanning…" with the button disabled. Reported as "scanning stuck since this morning" | `ded8c05` | 0.4.1 |
| 2026-11-29 | Keep the landing page heading sizes off the privacy page | The privacy page inherited the landing page's headings | `b3caf5f` | 0.4.1 |
| 2026-11-28 | Stop requesting the `tabs` permission | The extension only needs to find reddit.com tabs, which its host permission already allows, so the warning at install was unnecessary | `0df4690` | 0.4.1 |

### Security audit, 2026-12-01

Read all extension source, the built package, the manifest, the workflows and `pnpm audit`.

| Finding | Severity | Status |
|---|---|---|
| Post title can trigger the block-page detector and halt scans | Medium | Fixed (`7900546`) |
| Post permalink not validated before it becomes a link | Low to medium | Fixed (`4f70e60`) |
| 23 advisories in dev dependencies | Low (dev tooling only) | Open, see Next |
| Actions pinned by tag; `inputs.bump` interpolated in a shell command | Low | Open, see Next |
| Scans use the user's logged-in Reddit session | Informational | Open, privacy policy, see Next |

No issues found in: permissions (`storage`, `alarms`, `scripting`, reddit.com only), output
handling (no `innerHTML` or `eval`, `textContent` everywhere), network targets (reddit.com only),
message handling (own pages only), or the package contents (22 files, no tests or secrets).
