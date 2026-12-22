<div align="center">

<img src="apps/extension/src/icons/icon128.png" alt="" width="96" height="96" />

# Skolto

### `grep` for unanswered Reddit questions. Be the first reply.

Find **unanswered Reddit questions from the last 24 hours** across the subreddits you care about,
right from your browser toolbar.

[![CI](https://github.com/Datolab/skolto/actions/workflows/ci.yml/badge.svg)](https://github.com/Datolab/skolto/actions/workflows/ci.yml)
![Version](https://img.shields.io/github/package-json/v/Datolab/skolto?label=version)
![Manifest V3](https://img.shields.io/badge/Chrome-Manifest%20V3-4285F4?logo=googlechrome&logoColor=white)
![No build step](https://img.shields.io/badge/build-none%20needed-success)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

[skolto.app](https://skolto.app) · Built by [Herson Cruz](https://hersoncruz.com) at [Datolab](https://datolab.com)

<sub>*Skolto* is Esperanto for "scout".</sub>

</div>

---

## ✨ What it does

- 🎯 **Watchlists of subreddits**, each with its own filters: time window, minimum wait, minimum
  score, keywords to include or exclude, flairs, and questions only. Set a wait to find questions that
  have gone unanswered for hours, for example in a community you moderate.
- 🧹 **Finds posts that are actually unanswered.** Replies from OP, AutoModerator, deleted users and
  stickied mod notices don't count. Raise **Max real replies** to find posts that are barely
  answered.
- ⏰ **Scans in the background** on a schedule (every 30 min by default) and shows the number of
  matches on the toolbar badge.
- 🏠 **Shows where your replies go.** Home base, in the settings, counts the questions found, opened
  and answered in each subreddit over 14 days, so you can keep the ones worth your time.
- 🐢 **Gentle with Reddit.** Requests are serialized, jittered, back off on 429, and stop when a
  block page appears.
- 🔒 **Nothing leaves your browser.** No account and no server. Results stay in `chrome.storage.local`.

## 🚀 Install

[**Add skolto to Chrome**](https://chromewebstore.google.com/detail/lhbhocbonbjdeodkggjginibbdjlpjih) from the Chrome Web Store, or load it from source in developer mode:

1. Clone this repository.
2. Open `chrome://extensions` and turn on **Developer mode** (top right).
3. Click **Load unpacked** and pick **`apps/extension/src`**.
4. Pin skolto, open ⚙, edit the example watchlist, and click **Save**.
5. Make sure you're **logged in to reddit.com** in this browser, then click **Scan now**.

## ⚙️ How it works

```mermaid
flowchart TD
    A[chrome.alarms<br/>every N min] --> B[background.js<br/>scanAll]
    P[Popup: Scan now] --> B
    B --> C[/r/sub/new/ HTML<br/>+ more-posts partials/]
    C --> D{basicMatch<br/>age, score, comments,<br/>question?, keywords, flair}
    D -- candidate --> E{deepCheck?}
    E -- yes, has comments --> F[/post page HTML<br/>shreddit-comment → countRealReplies/]
    E -- no / 0 comments --> G
    F --> G{replies ≤ maxReplies}
    G -- yes --> H[(chrome.storage.local<br/>results)]
    H --> I[Badge count + popup list]
```

<details>
<summary><b>Under the hood</b></summary>

- **Reddit access.** Reddit blocks the `.json` endpoints ("You've been blocked by network
  security"), even for logged-in browsers. So skolto fetches the same HTML pages you see
  (`/r/<sub>/new/`, plus the "load more" partials) and parses the `<shreddit-post>` /
  `<shreddit-comment>` elements (`lib/html.js`). Requests go from the service worker with your
  cookies. If Reddit refuses them, they're replayed inside an open reddit.com tab. If a block page
  is detected, the scan stops immediately.
- **When Reddit changes its markup**, scans report "Couldn't find posts in … page markup". Fix the
  attribute names in `lib/html.js` → `parsePosts`. To list them, check one post in DevTools:
  `[...document.querySelector('shreddit-post').attributes].map(a => a.name)`.
- **Pacing.** A minimum delay of 2.5 s plus up to 1 s of jitter between requests, at most 5
  listing pages per subreddit, and scans at most every 5 min.
- **"Unanswered"**, with deep check on, means zero replies from anyone except OP, AutoModerator,
  deleted or removed users, and stickied mod notices.
- **Retention.** Results are kept for 72 h by default. Dismissed posts stay hidden for 7 days. Posts
  that get answered drop off on the next scan.

</details>

## 🗂️ Repository layout

A pnpm + Turborepo monorepo ([ADR-0001](docs/adr/0001-organize-the-repository-as-a-pnpm-and-turborepo-monorepo.md)).

| Path | Purpose |
|---|---|
| `apps/extension/src/manifest.json` | MV3 manifest |
| `apps/extension/src/background.js` | Alarm scheduling, scan loop, badge |
| `apps/extension/src/lib/reddit.js` | Throttled fetch, tab fallback, listing and comment fetchers |
| `apps/extension/src/lib/html.js` | Parses Reddit's shreddit HTML into posts and comments |
| `apps/extension/src/lib/filters.js` | Pure filter logic |
| `apps/extension/src/lib/storage.js` | Defaults and storage helpers |
| `apps/extension/src/popup/`, `options/` | Results list, watchlists and settings |
| `apps/extension/test/` | Unit tests, plus contract tests for packaging, releases and CI |
| `apps/web/` | The skolto.app site: landing page and privacy policy |
| `scripts/` | Release and package checks run by CI |
| `docs/` | [ADRs](docs/adr/), [release workflow](docs/RELEASE_WORKFLOW.md) |

## 🛠️ Development

```bash
corepack enable && pnpm install
pnpm test      # unit + contract tests
pnpm lint
pnpm pack      # apps/extension/dist/skolto-<version>.zip for the Chrome Web Store
```

The extension has no build step ([ADR-0002](docs/adr/0002-keep-the-extension-in-plain-javascript-with-no-build-step.md)).
After an edit, click ↻ on the extension card in `chrome://extensions`.

Commits follow Conventional Commits, and releases are cut from GitHub Actions. See
[DEVELOPMENT.md](DEVELOPMENT.md) and [docs/RELEASE_WORKFLOW.md](docs/RELEASE_WORKFLOW.md).

## 🧭 Ideas for next iterations

- [ ] Search-based watchlists (`/search/?q=…&sort=new&t=day`), not only subreddit `/new`
- [ ] "Rising but ignored" filter (score velocity with zero replies)
- [ ] Hide posts I've already commented on
- [ ] OP account age and karma filter
- [ ] Desktop notifications for new matches, and CSV export
- [ ] Inline filter bar on reddit.com listing pages

## 📄 License

[MIT](LICENSE) © Datolab LLC. You may fork, modify and republish the code, as long as you keep the
copyright and license notice.

The license covers the code, not the name. If you publish a fork, please give it a different name
and icon so nobody mistakes it for skolto.

---

<sub>skolto is an independent project and is not affiliated with or endorsed by Reddit, Inc.</sub>
