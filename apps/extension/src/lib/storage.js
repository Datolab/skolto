export const DEFAULT_SETTINGS = {
  intervalMin: 30,      // background scan interval
  minDelayMs: 2500,     // minimum gap between Reddit requests
  retentionHours: 72    // drop results older than this
};

export function newWatchlist(overrides = {}) {
  return {
    id: crypto.randomUUID(),
    name: 'New watchlist',
    enabled: true,
    subreddits: [],
    windowHours: 24,
    minAgeHours: 0,       // only posts that have waited at least this long
    questionsOnly: true,
    maxReplies: 0,        // 0 = fully unanswered
    deepCheck: true,      // fetch comments to ignore OP/bot/removed replies
    minScore: 0,
    include: '',          // comma-separated, any must match
    exclude: '',          // comma-separated, none may match
    flairs: '',           // comma-separated exact flair names (optional)
    allowNsfw: false,
    ...overrides
  };
}

export const DEFAULT_WATCHLISTS = () => [
  newWatchlist({ name: 'Example: web dev questions', subreddits: ['webdev', 'learnprogramming'] })
];

export async function getState() {
  const s = await chrome.storage.local.get(['settings', 'watchlists', 'results', 'dismissed', 'activity', 'status', 'whatsNewUnseen']);
  return {
    settings: { ...DEFAULT_SETTINGS, ...(s.settings || {}) },
    watchlists: (s.watchlists || []).map(w => ({ minAgeHours: 0, ...w })),
    results: s.results || {},
    dismissed: s.dismissed || {},
    activity: s.activity || {},
    status: s.status || {},
    unseenVersion: s.whatsNewUnseen || null
  };
}

export async function ensureDefaults() {
  const s = await chrome.storage.local.get(['settings', 'watchlists']);
  const patch = {};
  if (!s.settings) patch.settings = DEFAULT_SETTINGS;
  // v0.2 migration: HTML pages are heavier than JSON, so request less often.
  else if ((s.settings.minDelayMs ?? 0) < DEFAULT_SETTINGS.minDelayMs) {
    patch.settings = { ...s.settings, minDelayMs: DEFAULT_SETTINGS.minDelayMs };
  }
  if (!s.watchlists) patch.watchlists = DEFAULT_WATCHLISTS();
  if (Object.keys(patch).length) await chrome.storage.local.set(patch);
}
