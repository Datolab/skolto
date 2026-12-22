// What the popup and the toolbar badge say about a post: new until it is clicked, then opened,
// and answered once the person marks it so. Opening the popup alone changes nothing.

/** 'answered', 'opened' or 'new'. */
export function postState(result) {
  if (result.answeredAt) return 'answered';
  if (result.openedAt) return 'opened';
  return 'new';
}

/** Clicking a post opens it; the first time is kept. */
export function withOpened(result, now) {
  return { ...result, openedAt: result.openedAt ?? now };
}

/** Marks a post answered (which also counts it as read), or takes that back. */
export function withAnswered(result, now) {
  if (result.answeredAt) {
    const rest = { ...result };
    delete rest.answeredAt;
    return rest;
  }
  return { ...withOpened(result, now), answeredAt: now };
}

/** How many posts the badge announces. */
export function newCount(results) {
  return Object.values(results).filter((r) => postState(r) === 'new').length;
}

/** The scan's results with the marks and dismissals the popup saved while the scan was running. */
export function keepMarks(results, saved) {
  return Object.fromEntries(Object.entries(results)
    .filter(([id]) => !saved.dismissed[id])
    .map(([id, r]) => {
      const current = saved.results[id];
      return [id, current ? { ...r, openedAt: current.openedAt, answeredAt: current.answeredAt } : r];
    }));
}

/** Posts the earlier popup had marked seen become opened, so an update does not relight them. */
export function migrateSeen(results) {
  return Object.fromEntries(Object.entries(results).map(([id, { seen, ...rest }]) => [
    id,
    seen && !rest.openedAt ? { ...rest, openedAt: rest.foundAt ?? 1 } : rest,
  ]));
}
