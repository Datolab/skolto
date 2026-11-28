# skolto

**Be the first reply.** skolto is a free, open-source Chrome extension that finds unanswered Reddit questions from the last 24 hours across the subreddits you choose.

*Skolto* is Esperanto for "scout".

Website: [skolto.app](https://skolto.app) · Built by [Herson Cruz](https://hersoncruz.com) at [Datolab](https://datolab.com)

> skolto is an independent project and is not affiliated with or endorsed by Reddit, Inc.

## Install (developer mode)

1. Open `chrome://extensions`
2. Turn on **Developer mode** (top right)
3. Click **Load unpacked** and pick this folder
4. Pin the extension, open ⚙, edit the example watchlist, click **Save**
5. Make sure you're **logged in to reddit.com** in this browser, then click **Scan now**

## How it works

```mermaid
flowchart LR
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

- **Reddit access:** Reddit blocks `.json` endpoints entirely ("You've been blocked by network security"), even for logged-in browsers. So skolto fetches the same HTML pages you see (`/r/<sub>/new/`, plus the "load more" partials) and parses the `<shreddit-post>` / `<shreddit-comment>` elements (`lib/html.js`). Requests go from the service worker with your cookies. If Reddit refuses, they're replayed inside an open reddit.com tab. If a block page is detected, the scan stops immediately.
- **If Reddit changes its markup**, scans will report "Couldn't find posts in … page markup". Fix the attribute names in `lib/html.js` → `parsePosts` (check one post in DevTools: `[...document.querySelector('shreddit-post').attributes].map(a => a.name)`).
- **Being gentle:** requests are serialized with a minimum delay (default 2.5 s + up to 1 s jitter), back off on 429, and page through at most 5 listing pages per subreddit. Scans run at most every 5 min (default 30).
- **"Unanswered"** with deep check on means zero replies from anyone except OP, AutoModerator, deleted/removed users, or stickied mod notices. Raise **Max real replies** to find "barely answered" posts.
- **Results** are kept for 72 h by default. Dismissed posts stay hidden for 7 days. Posts that get answered are removed on the next scan.

## Files

| Path | Purpose |
|---|---|
| `manifest.json` | MV3 manifest |
| `background.js` | Alarm scheduling, scan loop, badge |
| `lib/reddit.js` | Throttled fetch, tab fallback, listing/comment fetchers |
| `lib/html.js` | Parses Reddit's shreddit HTML into post/comment objects (unit tested) |
| `lib/filters.js` | Pure filter logic (unit tested) |
| `lib/storage.js` | Defaults and storage helpers |
| `popup/` | Results list |
| `options/` | Watchlists and settings |
| `test/` | `node --test test/*.test.js` |

## Dev

```bash
npm run pack             # builds dist/skolto-<version>.zip for the Chrome Web Store
node --test test/*.test.js        # filter unit tests (Node 20+)
```

After editing, click the ↻ reload icon on the extension card in `chrome://extensions`.

## Ideas for next iterations

- Search-based watchlists (`/search/?q=…&sort=new&t=day`) instead of only subreddit `/new`
- "Rising but ignored" filter (score velocity with zero replies)
- Hide posts I've already commented on
- OP account age/karma filter
- Desktop notifications for new matches; CSV export
- Inline filter bar injected into reddit.com listing pages
