// The home base report: how many questions each subreddit gave over the last 14 days, and how many of
// them the person opened and answered. An answered post leaves the results at the next scan, so this
// keeps its own log, with no title or author in it.

const DAY_MS = 864e5;
export const ACTIVITY_DAYS = 14;
// Below these a subreddit has not had a fair try, so the report suggests nothing.
const FAIR_TRY_DAYS = 10;
const FAIR_TRY_QUESTIONS = 5;

function entry(result, foundAt) {
  return {
    sub: result.subreddit,
    foundAt,
    ...(result.openedAt && { openedAt: result.openedAt }),
    ...(result.answeredAt && { answeredAt: result.answeredAt })
  };
}

/** Adds the posts a scan found; one already logged stays as it is. */
export function logFound(activity, results) {
  const added = Object.values(results).filter(r => !activity[r.id]).map(r => [r.id, entry(r, r.foundAt)]);
  return { ...activity, ...Object.fromEntries(added) };
}

/** Copies a post's opened and answered marks into the log, or takes back one that was undone. */
export function logMarks(activity, result) {
  return { ...activity, [result.id]: entry(result, activity[result.id]?.foundAt ?? result.foundAt) };
}

export function pruneActivity(activity, now) {
  return Object.fromEntries(Object.entries(activity).filter(([, a]) => a.foundAt > now - ACTIVITY_DAYS * DAY_MS));
}

/** One row per subreddit, most answered first. Watched subreddits with nothing found are included. */
export function homeBase(activity, watchedSubs, now) {
  const rows = new Map();
  const rowFor = sub => {
    const key = sub.toLowerCase();
    if (!rows.has(key)) rows.set(key, { sub, found: 0, opened: 0, answered: 0, firstFoundAt: now });
    return rows.get(key);
  };
  for (const a of Object.values(pruneActivity(activity, now))) {
    const row = rowFor(a.sub);
    row.found++;
    if (a.openedAt) row.opened++;
    if (a.answeredAt) row.answered++;
    row.firstFoundAt = Math.min(row.firstFoundAt, a.foundAt);
  }
  watchedSubs.forEach(rowFor);
  return [...rows.values()]
    .map(({ firstFoundAt, ...row }) => ({
      ...row,
      considerDropping: row.answered === 0 && row.found >= FAIR_TRY_QUESTIONS && now - firstFoundAt >= FAIR_TRY_DAYS * DAY_MS
    }))
    .sort((a, b) => b.answered - a.answered || b.opened - a.opened || b.found - a.found || a.sub.localeCompare(b.sub));
}
