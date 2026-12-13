// What the popup and the toolbar badge say about each post: new until you click it, then opened,
// and answered once you mark it so. Opening the popup alone changes nothing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { postState, withOpened, withAnswered, newCount, migrateSeen } from '../src/lib/post-state.js';

const post = (extra = {}) => ({ id: 'a', foundAt: 1000, ...extra });

test('a post nobody has clicked is new, however often the popup was opened', () => {
  assert.equal(postState(post()), 'new');
});

test('clicking a post makes it opened, and it keeps the first time it was opened', () => {
  const opened = withOpened(post(), 5000);
  assert.equal(postState(opened), 'opened');
  assert.equal(withOpened(opened, 9000).openedAt, 5000);
});

test('marking a post answered wins over opened, and marking it again takes that back', () => {
  const answered = withAnswered(withOpened(post(), 5000), 6000);
  assert.equal(postState(answered), 'answered');
  const undone = withAnswered(answered, 7000);
  assert.equal(postState(undone), 'opened');
});

test('answering a post you never opened counts it as read too', () => {
  const answered = withAnswered(post(), 6000);
  assert.equal(postState(answered), 'answered');
  assert.equal(postState(withAnswered(answered, 7000)), 'opened');
});

test('the badge counts only new posts', () => {
  const results = { a: post({ id: 'a' }), b: withOpened(post({ id: 'b' }), 1), c: withAnswered(post({ id: 'c' }), 1) };
  assert.equal(newCount(results), 1);
  assert.equal(newCount({}), 0);
});

test('posts the old popup had already marked seen become opened, so an update does not relight them', () => {
  const migrated = migrateSeen({
    old: { id: 'old', foundAt: 2000, seen: true },
    fresh: { id: 'fresh', foundAt: 3000, seen: false },
  });
  assert.equal(postState(migrated.old), 'opened');
  assert.equal(postState(migrated.fresh), 'new');
  assert.ok(!('seen' in migrated.old) && !('seen' in migrated.fresh));
  assert.deepEqual(migrateSeen(migrated), migrated);
});
