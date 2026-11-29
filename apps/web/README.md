# @skolto/web

The skolto.app site, served by GitHub Pages (ADR-0005): the landing page and the privacy policy.

```bash
pnpm --filter @skolto/web dev     # http://localhost:5173
pnpm --filter @skolto/web build   # writes apps/web/dist
pnpm --filter @skolto/web test
```

The hero's cursor swarm acts out a scan. Each cursor watches one subreddit, visits that
subreddit's posts, and judges them with the extension's own `isQuestion` and `countRealReplies`
(`apps/extension/src/lib/filters.js`), so the demo follows the same rules as the extension.

| Path | Purpose |
|---|---|
| `src/swarm/model.js` | The simulation, with no DOM, so it runs in tests |
| `src/swarm/render.js` | Lays out the post cards, draws the cursors, pauses off screen |
| `src/swarm/posts.js` | Invented sample posts |
| `privacy/index.html` | The privacy policy the store listing links to |
