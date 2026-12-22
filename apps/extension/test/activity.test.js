// The home base report: which subreddits gave the person questions they went on to answer. It keeps
// its own log because an answered post leaves the results at the next scan.
import test from 'node:test';
import assert from 'node:assert/strict';
import { logFound, logMarks, pruneActivity, homeBase } from '../src/lib/activity.js';

const DAY = 864e5;
const NOW = 100 * DAY;
const result = (id, extra = {}) => ({ id, subreddit: 'debian', title: 'secret title', author: 'someone', foundAt: NOW - DAY, ...extra });
const entries = (n, extra) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`${extra.sub}${i}`, extra]));

test('a found post is logged without its title or author', () => {
  const log = logFound({}, { a: result('a') });
  assert.deepEqual(log, { a: { sub: 'debian', foundAt: NOW - DAY } });
});

test('finding a post again keeps what was already logged about it', () => {
  const log = { a: { sub: 'debian', foundAt: 1, openedAt: 2, answeredAt: 3 } };
  assert.deepEqual(logFound(log, { a: result('a') }), log);
});

test('posts opened or answered before the log existed bring those marks along', () => {
  const log = logFound({}, { a: result('a', { openedAt: 5, answeredAt: 6 }) });
  assert.deepEqual(log.a, { sub: 'debian', foundAt: NOW - DAY, openedAt: 5, answeredAt: 6 });
});

test('marking a post answered is logged, and taking it back is too', () => {
  const answered = logMarks({}, result('a', { openedAt: 5, answeredAt: 6 }));
  assert.equal(answered.a.answeredAt, 6);
  const undone = logMarks(answered, result('a', { openedAt: 5 }));
  assert.equal(undone.a.answeredAt, undefined);
  assert.equal(undone.a.openedAt, 5);
});

test('the log forgets posts found more than 14 days ago', () => {
  const log = { old: { sub: 'x', foundAt: NOW - 15 * DAY }, recent: { sub: 'x', foundAt: NOW - 13 * DAY } };
  assert.deepEqual(Object.keys(pruneActivity(log, NOW)), ['recent']);
});

test('the report counts each subreddit and puts the most answered first', () => {
  const rows = homeBase({
    a: { sub: 'webdev', foundAt: NOW }, b: { sub: 'webdev', foundAt: NOW, openedAt: NOW }, c: { sub: 'webdev', foundAt: NOW },
    d: { sub: 'debian', foundAt: NOW, openedAt: NOW, answeredAt: NOW },
  }, [], NOW);
  assert.deepEqual(rows.map(({ sub, found, opened, answered }) => [sub, found, opened, answered]),
    [['debian', 1, 1, 1], ['webdev', 3, 1, 0]]);
});

test('a watched subreddit where nothing was found is listed, once, whatever its letter case', () => {
  const rows = homeBase({ a: { sub: 'WebDev', foundAt: NOW } }, ['webdev', 'padel', 'Padel'], NOW);
  assert.deepEqual(rows.map((r) => [r.sub, r.found]), [['WebDev', 1], ['padel', 0]]);
});

test('expired posts are not counted, even before a scan prunes them', () => {
  assert.deepEqual(homeBase({ a: { sub: 'x', foundAt: NOW - 15 * DAY } }, [], NOW), []);
});

test('dropping a subreddit is suggested only after enough days, enough questions and no answers', () => {
  const suggested = (log) => homeBase(log, [], NOW)[0].considerDropping;
  const long = NOW - 11 * DAY;
  assert.equal(suggested(entries(5, { sub: 'x', foundAt: long })), true);
  assert.equal(suggested(entries(4, { sub: 'x', foundAt: long })), false, 'too few questions');
  assert.equal(suggested(entries(50, { sub: 'x', foundAt: NOW - 2 * DAY })), false, 'too few days');
  assert.equal(suggested({ ...entries(5, { sub: 'x', foundAt: long }), y: { sub: 'x', foundAt: NOW, answeredAt: NOW } }), false, 'answered one');
});
