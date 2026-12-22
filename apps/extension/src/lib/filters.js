// Pure filtering logic — no chrome.* APIs, so it can be unit-tested in Node.

const QUESTION_STARTERS = [
  'how', 'what', 'why', 'when', 'where', 'which', 'who', 'whats', "what's",
  'is', 'are', 'can', 'could', 'should', 'would', 'will', 'does', 'do', 'did',
  'has', 'have', 'anyone', 'any', 'help', 'need', 'looking for', 'recommend',
  'recommendation', 'recommendations', 'advice', 'question', 'eli5', 'tips'
];

const NON_ANSWER_AUTHORS = new Set(['automoderator', '[deleted]']);

/** Heuristic: does this post look like a question? */
export function isQuestion(title = '', body = '') {
  const t = title.trim().toLowerCase();
  if (t.includes('?')) return true;
  const firstLine = body.split('\n').find(l => l.trim()) || '';
  if (firstLine.length < 300 && firstLine.includes('?')) return true;
  const normalized = t.replace(/^[[(][^\])]*[\])]\s*/, ''); // strip "[Help] " style prefixes
  return QUESTION_STARTERS.some(w => normalized === w || normalized.startsWith(w + ' ') || normalized.startsWith(w + ','));
}

/** "foo, bar baz, qux" -> ["foo", "bar baz", "qux"] */
export function parseTerms(str = '') {
  return str.split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
}

/** include: any term must match (if list non-empty); exclude: no term may match. */
export function matchesKeywords(text, include = [], exclude = []) {
  const hay = text.toLowerCase();
  if (exclude.some(term => hay.includes(term))) return false;
  if (include.length === 0) return true;
  return include.some(term => hay.includes(term));
}

export function isRemoved(post) {
  return Boolean(post.removed_by_category) ||
    post.selftext === '[removed]' || post.selftext === '[deleted]' ||
    post.author === '[deleted]';
}

/**
 * Cheap filters that only need listing data.
 * Returns true if the post is a candidate for this watchlist.
 */
export function basicMatch(post, wl, nowSec = Date.now() / 1000) {
  if (post.stickied || post.locked || isRemoved(post)) return false;
  if (post.over_18 && !wl.allowNsfw) return false;

  const ageSec = nowSec - post.created_utc;
  if (ageSec > wl.windowHours * 3600 || ageSec < 0) return false;
  if (ageSec < (wl.minAgeHours ?? 0) * 3600) return false;
  if ((post.score ?? 0) < (wl.minScore ?? 0)) return false;

  // With deep check on, allow some slack: bot/OP/removed comments inflate num_comments.
  const commentCap = wl.deepCheck ? wl.maxReplies + 3 : wl.maxReplies;
  if (post.num_comments > commentCap) return false;

  if (wl.questionsOnly && !isQuestion(post.title, post.selftext)) return false;

  const flairs = parseTerms(wl.flairs);
  if (flairs.length && !flairs.includes((post.link_flair_text || '').toLowerCase())) return false;

  const text = `${post.title}\n${post.selftext || ''}`;
  return matchesKeywords(text, parseTerms(wl.include), parseTerms(wl.exclude));
}

/** Why a watchlist's wait can never match a post, or '' when it can. */
export function waitProblem({ minAgeHours, windowHours }, retentionHours) {
  if (minAgeHours >= windowHours) return `This must be less than Time window (${windowHours} hours), or nothing will match.`;
  if (minAgeHours >= retentionHours) return `This must be less than Keep results for (${retentionHours} hours), or matches will be deleted right away.`;
  return '';
}

/**
 * Count "real" replies in a flat comment list (from parseComments): not from OP,
 * AutoModerator, deleted/removed, or stickied mod notices.
 */
export function countRealReplies(comments = [], opAuthor) {
  const op = (opAuthor || '').toLowerCase();
  return comments.filter(c => {
    const author = (c.author || '').toLowerCase();
    if (!author || NON_ANSWER_AUTHORS.has(author) || author === op) return false;
    if (c.removed) return false;
    if (c.stickied && /mod/i.test(c.distinguished || 'moderator')) return false;
    return true;
  }).length;
}

export function normalizeSub(s) {
  return s.trim().replace(/^\/?r\//i, '').replace(/\/+$/, '');
}
