# Real Reddit pages

Saved pages the parser is tested against (`test/real-pages.contract.test.js`). The hand-written fixture in
`html.test.js` stays green when Reddit changes its markup; these do not.

## Add a page

1. In skolto's settings, open **Diagnostics**, run it on the page, and click **Download page HTML**.
   Useful pages: a busy subreddit's `/new/`, a post with comments, an empty or private subreddit, and
   any page that made a scan fail.
2. Scrub it: `node scripts/scrub-fixture.js ~/Downloads/page.html apps/extension/test/fixtures/pages/<name>.html`.
   It removes scripts, styles, tokens, account ids and email addresses, and swaps usernames for `user1`,
   `user2`. It refuses to write a page that still holds any of them.
3. **Read the scrubbed file before committing it.** A scrubber cannot know every way a page names the
   person who saved it, such as a display name in the header or a subreddit they moderate.
4. Describe it in `<name>.expect.json`:

   ```json
   { "posts": 25, "comments": 12, "morePosts": true, "block": null }
   ```

   `comments` is optional (leave it out for a listing). `block` is `null`, or a pattern the block
   message must match.

## When Reddit changes its markup

Save the page that broke as a new fixture first, watch its test fail, then fix the parser.
