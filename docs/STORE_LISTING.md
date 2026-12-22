# Chrome Web Store listing

The source of truth for the listing copy. The **name** and **summary** come from
`apps/extension/src/manifest.json` (`name`, `description`), so changing them takes a release.
Everything else is edited in the Developer Dashboard.

Every claim here must match the extension and the privacy policy, because the store's review
compares them.

## First submission

The pipeline publishes every version, including the first. The item is only created by hand, as a
draft that is never submitted. Follow [DEPLOY_RUNBOOK.md](DEPLOY_RUNBOOK.md).

## Store listing tab

**Name** (from the manifest, max 75 characters):
Skolto: grep for unanswered Reddit questions

**Summary** (from the manifest, max 132 characters):
Find unanswered Reddit questions from the last 24 hours across your subreddits. Be the first reply.

**Description:**

The best time to answer a question on Reddit is before anyone else has. skolto watches the
subreddits you choose and finds the questions from the last 24 hours that nobody has answered yet,
so you can be the first reply.

🎯 Watchlists that fit what you know
Group subreddits into watchlists, each with its own filters: how far back to look, how long a
question has waited, minimum score, keywords to include or exclude, flairs, and questions only.

🧹 Unanswered means unanswered
Replies from the poster, AutoModerator, deleted accounts and pinned mod notices don't count. Want
posts with only a reply or two? Raise the reply limit.

⏰ Scans in the background
skolto checks your watchlists on a schedule (every 30 minutes by default) and shows the number of
new matches on its toolbar icon. Click it to see the list and open a post in one click.

🐢 Gentle with Reddit
One request at a time, with a pause between them. skolto backs off when Reddit asks it to and
stops if Reddit blocks the request.

🔒 Nothing leaves your browser
• No account, no server, no ads, no analytics.
• skolto reads Reddit pages the same way your browser does, using your reddit.com sign-in.
• Your watchlists and results stay in your browser's local storage.
• Free and open source under the MIT license.

skolto is an independent project and is not affiliated with or endorsed by Reddit, Inc.

**Category:** Productivity → Tools · **Language:** English

**Homepage URL:** https://skolto.app/

**Support URL:** https://skolto.app/support/ (source: `apps/web/support/index.html`)

## Privacy practices tab

**Single purpose:**
Find recent unanswered questions in the subreddits the user chooses, and list them so the user can
reply.

**Permission justifications:**
- `storage`: Saves the user's watchlists, settings, the current results, the posts they dismissed,
  and a 14-day log of which found posts they opened or marked answered, shown to them as a
  per-subreddit report. The log never leaves the browser.
- `alarms`: Runs the scan in the background on the schedule the user sets (every 30 minutes by
  default).
- `scripting`: If Reddit refuses a request from the background script, skolto repeats the same page
  request inside a reddit.com tab the user already has open.
- Host `https://www.reddit.com/*`: Reads the subreddit and post pages the user's watchlists name,
  so it can find posts and count their replies, and finds the open reddit.com tab used for the
  fallback above.

**Remote code:** No. All code ships in the package. The only network requests are to
www.reddit.com.

**Data usage:**
- **Website content:** Reddit pages are read and processed in the browser. Nothing is sent to
  Datolab or to anyone else.
- Nothing else is collected: no personally identifiable information, authentication information,
  location, browsing history, or user activity.
- Certify: not sold to third parties; not used or transferred for purposes unrelated to the single
  purpose; not used for creditworthiness or lending.

**Privacy policy URL:** https://skolto.app/privacy/ (source: `apps/web/privacy/index.html`)

## Graphics

Rendered by `pnpm graphics` (headless Chrome, macOS) into `marketing/chrome_store/`. The
screenshots show the real popup and options pages with the sample data in
`marketing/chrome_store/chrome-stub.js`, in the light theme. The frames are
`marketing/chrome_store/frames/*.html`. Re-render after a UI change, then upload the new files in the
dashboard.

| Asset | Size | File |
|---|---|---|
| Store icon | 128×128 | `apps/extension/src/icons/icon128.png` |
| Screenshot 1: results | 1280×800 | `screenshot-1-results.png` "Be the first reply." |
| Screenshot 2: watchlists | 1280×800 | `screenshot-2-watchlists.png` "Your subreddits. Your filters." |
| Screenshot 3: privacy | 1280×800 | `screenshot-3-privacy.png` "Nothing leaves your browser." |
| Small promo tile | 440×280 | `promo-tile-440x280.png` |
| Marquee | 1400×560 | `marquee-1400x560.png` |

Upload the screenshots in this order: search results show the first one. The graphics leave out
Reddit's logo and interface on purpose; skolto isn't affiliated with Reddit.

## Promo video

The store's **Global promo video** field takes a YouTube URL. How the video is made, rendered and
published: [PROMO_VIDEO.md](PROMO_VIDEO.md).

## Distribution tab

- **Visibility:** Public, or Unlisted for a soft launch.
- **Regions:** All regions.
- **Pricing:** Free.

## Search terms to rank for

Use them in the description in natural sentences. Don't list them as a block, because the store's
keyword-spam policy rejects that.

- reddit unanswered questions, reddit new posts, reddit questions
- reddit monitor, subreddit monitor, reddit keyword alert
- be the first to reply, community engagement
