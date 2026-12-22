// Stands in for the chrome.* APIs so the real popup and options pages render with sample data.
// Loaded before the page's own scripts by render.mjs. Sample content only: no real users or posts.
(() => {
  const now = Date.now();
  const ago = (minutes) => Math.floor(now / 1000) - minutes * 60;
  const watchlists = [
    {
      id: 'wl-web', name: 'Web dev questions', enabled: true,
      subreddits: ['webdev', 'learnprogramming', 'css'], windowHours: 24, questionsOnly: true,
      maxReplies: 0, deepCheck: true, minScore: 0, include: '', exclude: 'hiring, [meta]',
      flairs: '', allowNsfw: false,
    },
    {
      id: 'wl-hosting', name: 'Self-hosting help', enabled: true,
      subreddits: ['selfhosted', 'homelab', 'docker'], windowHours: 12, questionsOnly: true,
      maxReplies: 1, deepCheck: true, minScore: 1, include: 'nginx, proxy, backup, compose',
      exclude: '', flairs: 'Need Help', allowNsfw: false,
    },
  ];
  const post = (id, minutes, subreddit, title, extra) => ({
    id, created_utc: ago(minutes), subreddit, title,
    permalink: `https://www.reddit.com/r/${subreddit}/comments/${id}/`,
    score: 1, realReplies: 0, seen: true, watchlists: ['wl-web'], ...extra,
  });
  const results = Object.fromEntries([
    post('s1', 6, 'webdev', 'How do I stop my CSS grid from overflowing on small screens?', {
      score: 3, seen: false, flair: 'Question',
      snippet: 'I have a 3-column grid that looks fine on desktop, but on phones the last column gets pushed off the screen. I tried minmax() but…',
    }),
    post('s2', 14, 'selfhosted', 'Nginx Proxy Manager keeps returning 502 for one container. What am I missing?', {
      score: 2, seen: false, flair: 'Need Help', watchlists: ['wl-hosting'],
      snippet: 'Every other service works. This one is on the same Docker network and I can curl it from the host…',
    }),
    post('s3', 31, 'learnprogramming', 'Is it normal to forget syntax you learned a week ago?', {
      score: 7, seen: false,
      snippet: 'Started JavaScript a month ago. I can follow tutorials, but when I open a blank file my mind goes empty.',
    }),
    post('s4', 52, 'homelab', 'Which backup strategy for a single Proxmox node and a NAS?', {
      score: 4, realReplies: 1, watchlists: ['wl-hosting'], flair: 'Need Help',
      snippet: 'Looking for something simple: nightly VM backups to the NAS and a weekly copy offsite.',
    }),
    post('s5', 78, 'css', 'Why does position: sticky stop working inside my flex container?', {
      score: 2, snippet: 'The header sticks until it reaches the second section, then scrolls away with the content.',
    }),
    post('s6', 95, 'docker', 'Compose: how do I wait for Postgres to be ready before the app starts?', {
      score: 5, watchlists: ['wl-hosting'],
    }),
  ].map((r) => [r.id, r]));

  // Fourteen days of the home base log: [subreddit, found, opened, answered].
  const activity = Object.fromEntries([
    ['selfhosted', 31, 14, 9], ['css', 12, 7, 4], ['webdev', 48, 11, 3],
    ['docker', 17, 4, 1], ['learnprogramming', 63, 5, 0],
  ].flatMap(([sub, found, opened, answered]) => Array.from({ length: found }, (_, i) => [`${sub}-${i}`, {
    sub, foundAt: now - (i % 13) * 864e5,
    ...(i < opened && { openedAt: now }), ...(i < answered && { answeredAt: now }),
  }])));

  const store = {
    settings: { intervalMin: 30, minDelayMs: 2500, retentionHours: 72 },
    watchlists, results, activity, dismissed: {},
    status: { lastScanAt: now - 3 * 60 * 1000, checked: 214, errors: [] },
  };
  const pick = (keys) =>
    Object.fromEntries((Array.isArray(keys) ? keys : [keys]).filter((k) => k in store).map((k) => [k, structuredClone(store[k])]));

  window.chrome = {
    storage: {
      local: { get: async (keys) => pick(keys), set: async () => {} },
      onChanged: { addListener() {} },
    },
    runtime: {
      sendMessage: async () => ({}),
      openOptionsPage() {},
      getManifest: () => ({ version: '0.4.0' }),
    },
  };
})();
