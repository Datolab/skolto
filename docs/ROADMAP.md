# Skolto roadmap

What is done, what is next, and the track of every fix. `CHANGELOG.md` lists every release; this page
adds the reason behind each fix and what is still open.

## Status (2026-12-13)

Latest release: **0.5.0** (tag `v0.5.0`, cut by the Release workflow on 2026-12-13), uploaded to the
Chrome Web Store and pending review. 0.4.8 was published on 2026-12-11, 0.4.7 on 2026-12-10, 0.4.6 on
2026-12-03, 0.4.4 on 2026-12-02, 0.4.2 on 2026-12-01, and 0.4.0, submitted by hand, was approved on
2026-11-30.

### ✅ Completed

- **Extension** (0.4.0): watchlists, unanswered-post detection, background scans, popup and options page
- **Chrome Web Store listing** (0.4.0): approved 2026-11-30 ([STORE_LISTING.md](STORE_LISTING.md))
- **Landing, privacy and support pages** on skolto.app, with issue forms tied to the support page
- **Releases from GitHub Actions** (0.4.1): the Release workflow bumps the version, writes `CHANGELOG.md` and tags; the tag starts the store upload ([ADR-0003](adr/0003-cut-releases-in-github-actions-and-publish-only-from-release-tags.md))
- **Store name and tagline** (0.4.1): "Skolto: grep for unanswered Reddit questions"
- **What's New page** (0.4.3): skolto.app/whats-new lists the latest Features and Bug Fixes, built from `CHANGELOG.md` at site build time
- **Marketing notes off What's New** (2026-12-03): changelog entries scoped `marketing` (videos, banners, graphics) no longer show on the page
- **Update badge** (0.4.3): after an update the toolbar icon shows NEW until the popup is opened, and the popup links to What's New
- **Privacy policy on the session** (2026-12-03): says that scans send the reader's reddit.com cookies to Reddit, so Reddit sees their signed-in account
- **Hardened workflows** (2026-12-03): every GitHub Action is pinned by commit SHA, and `inputs.bump` and the PR commit SHAs reach the shell through `env`
- **Dependency updates** (2026-12-03): dev tooling updated, `release-it`, `commitlint` and `eslint` each moved up a major, taking `pnpm audit` from 23 advisories to none. A local release run in a throwaway clone produced the same changelog format
- **New, opened and answered posts** (0.5.0): a post stays new, with its orange bar and a place in the toolbar count, until it is clicked; then it is opened, and a ✓ button marks it answered. Opening the popup no longer clears them.
- **Home base report** (built 2026-12-22, not released): the settings page counts, per subreddit, the questions found, opened and answered over 14 days, and suggests dropping one that had a fair try (10 days, 5 questions) and got no answers. It has its own log because an answered post leaves the results at the next scan
- **Minimum wait** (built 2026-12-22, not released): a watchlist can list only posts still unanswered after a number of hours, for people who look after a community, such as moderators, and want nobody ignored. Mod queue, reports, removals and bans stay out: Reddit has tools for them, and skolto only reads
- **Promo videos** (landscape and vertical) and the Datolab LLC YouTube banner ([PROMO_VIDEO.md](PROMO_VIDEO.md))

### 🚧 Next

- **Real-page fixtures** (parsing robustness, stage 1): saved and scrubbed Reddit pages that the parser is tested against, so a markup change fails a test before it breaks a scan. Five pages are in (browser check, busy listing, post with comments, empty subreddit, private subreddit); add more from Diagnostics as scans fail ([how](../apps/extension/test/fixtures/README.md)). Stage 2 is a scan-time check that names a markup change instead of reporting zero posts; stage 3, parsing with `DOMParser` in an offscreen document, only if the regex parser keeps breaking.
- **Scan in slices**: give each scan a time or request budget, remember where it stopped (watchlist, subreddit, page) and let the next alarm continue. Large watchlists take many minutes, and slices keep the load on Reddit predictable and each run short.

### 💡 Waiting for demand

Not planned. Build only once users ask for it.

- **Reply outcomes in the home base report**: about 48 hours after a post is marked answered, recheck it once for your reply's score and any responses. Opt-in, with the Reddit username typed in by the user. It adds requests, so it comes after scanning in slices, and it needs the privacy policy and store disclosures updated.

## Update notifications

How people learn that a new version exists:

- **Chrome updates the extension by itself**, usually within a few hours of the store approving a release.
- **After an update** the extension sets `whatsNewUnseen` to the new version and shows a blue **NEW** badge on the toolbar icon. Unseen matches keep priority: while there are any, the icon shows their count instead. Opening the popup clears the notice, and the popup shows a "Skolto X.Y.Z is here · See what's new" link to [skolto.app/whats-new](https://skolto.app/whats-new/) for that session. An update never opens a tab. The popup footer and the options page always link to What's New, so the way back doesn't depend on catching the badge.
- **A fresh install** announces nothing. A welcome page for new installs is not planned yet.
- **After a browser restart** the toolbar badge is rebuilt from storage, because Chrome does not keep it.
- **The page** is `apps/web/whats-new/index.html`. `changelog-plugin.js` fills it from `CHANGELOG.md` when the site is built, keeping only Features and Bug Fixes, so each release shows up on the site when its tag deploys it.

## Fix log

Every fix, newest first. A security finding is listed with how it was found. Bug fixes in the
changelog come from commit titles; this table keeps the reason.

| Date | Fix | Why it mattered | Commit | Release |
|---|---|---|---|---|
| 2026-12-22 | Keep marks and dismissals made during a scan | A scan wrote back the results it had read at its start, so a post opened, marked answered or dismissed while it ran went back to how it was. Found while building the home base report | `3db4bc9` | not released |
| 2026-12-10 | Treat an empty subreddit as empty, and name a private one | Reddit's empty-community page says "This community doesn't have any posts yet"; the scan only recognised "no posts" or "be the first", so an empty subreddit showed `Couldn't find posts… Reddit may have changed its HTML`. A private community, which Reddit shows with no posts and a membership gate, got the same message. Both found by saving real pages as fixtures | `2ec430d` | 0.4.8 |
| 2026-12-05 | Keep scans alive and detect dead ones by heartbeat | Chrome stops an idle service worker after about 30 s and a scan wrote to storage only at its start and end, so a scan longer than that could be stopped, leave `running: true` and save nothing. The popup then showed `Scanning…` for up to ten minutes. Scans now report in before every request, save each subreddit as it finishes, and count as dead after three quiet minutes; the popup rechecks on a timer. From a written analysis of "scanning stuck again"; the worker stop itself was not reproduced in a browser | `a2b5c21` | 0.4.7 |
| 2026-12-05 | Stop a frozen reddit.com tab from hanging the scan | The fallback that replays a refused request inside a reddit.com tab had no deadline, so a frozen or discarded tab left the scan waiting for ever and the popup on `Scanning…`. Reported as "scanning stuck again" | `bda297a` | 0.4.7 |
| 2026-12-05 | Name Reddit's browser check instead of blaming its HTML | Reddit answers some background requests with a 200 page holding a script challenge and no posts. The scan called that changed markup, so the message sent people to report a bug that wasn't one. Found from a popup showing `Couldn't find posts in r/techsupport` | `f8415c7` | 0.4.7 |
| 2026-12-03 | Build the site into its own folder in each web test | Two tests built into `dist/` at once and Vite empties it first, so one could delete the other's pages. It failed the Release workflow's test step, the first run after the release tooling upgrade | `5568b97` | 0.4.6 |
| 2026-12-01 | Always link to What's New from the popup and the options page | After an update the only link was a line shown until the popup closed, so anyone who missed it had no way back to the page. Reported after 0.4.3 | `2009cb4` | 0.4.4 |
| 2026-12-01 | Accept only Reddit post paths as post links | A permalink was joined onto the Reddit origin unchecked, so a value like `@host/x` changed a link's host. Found in the security audit; Reddit generates these values, so it was defence in depth | `4f70e60` | 0.4.2 |
| 2026-12-01 | Stop post titles from halting scans | A post titled "too many requests" made a normal listing look like a block page, which aborts the whole scan, so one Reddit user could stop scans for everyone watching that subreddit. Found in the security audit | `7900546` | 0.4.2 |
| 2026-11-30 | Stop scans hanging on stalled Reddit requests | Requests had no timeout, so one stalled fetch froze the scan and every later alarm reused it. A worker killed mid-scan left `running: true` in storage and the popup stuck on "Scanning…" with the button disabled. Reported as "scanning stuck since this morning" | `ded8c05` | 0.4.1 |
| 2026-11-29 | Keep the landing page heading sizes off the privacy page | The privacy page shares the stylesheet, and the global heading sizes made its title a 76px display heading that crowded the effective date | `b3caf5f` | 0.4.1 |
| 2026-11-28 | Stop requesting the `tabs` permission | `tabs` adds "Read your browsing history" to the install prompt, and the only use was finding an open reddit.com tab, which the host permission already allows | `0df4690` | 0.4.1 |

### Security audit, 2026-12-01

Read all extension source, the built package, the manifest, the workflows and `pnpm audit`.

| Finding | Severity | Status |
|---|---|---|
| Post title can trigger the block-page detector and halt scans | Medium | Fixed (`7900546`) |
| Post permalink not validated before it becomes a link | Low to medium | Fixed (`4f70e60`) |
| 23 advisories in dev dependencies | Low (dev tooling only) | Fixed: all 23 cleared by 2026-12-03 updates |
| Actions pinned by tag; `inputs.bump` interpolated in a shell command | Low | Fixed: SHA pins and `env` (2026-12-03) |
| Scans use the user's logged-in Reddit session | Informational | Fixed: the privacy policy now says it (2026-12-03) |

No issues found in: permissions (`storage`, `alarms`, `scripting`, reddit.com only), output
handling (no `innerHTML` or `eval`, `textContent` everywhere), network targets (reddit.com only),
message handling (own pages only), or the package contents (22 files, no tests or secrets).
