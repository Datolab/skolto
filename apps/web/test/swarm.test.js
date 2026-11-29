// The landing page's cursor swarm acts out a skolto scan: each cursor watches one subreddit, visits
// that subreddit's posts, and judges them with the extension's own filters.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSwarm, step } from '../src/swarm/model.js';

const slots = [
  { x: 100, y: 100 },
  { x: 400, y: 100 },
  { x: 100, y: 400 },
  { x: 400, y: 400 },
];

const post = (sub, title, comments = [], op = 'op') => ({ sub, title, op, comments });

function run(swarm, seconds, dt = 1 / 30) {
  for (let t = 0; t < seconds; t += dt) step(swarm, dt);
  return swarm;
}

const settle = (posts, cursors, options = {}) =>
  run(createSwarm({ width: 500, height: 500, slots: slots.slice(0, posts.length), posts, cursors, seed: 1, recycleAfter: 999, ...options }), 20);

test('a cursor only checks posts from the subreddit it watches', () => {
  const swarm = settle(
    [post('webdev', 'How do I center a div?'), post('homelab', 'Which NAS should I buy?')],
    ['webdev'],
  );
  assert.equal(swarm.posts[0].status, 'found');
  assert.equal(swarm.posts[1].status, 'new');
});

test('replies from OP, AutoModerator and deleted accounts leave a question unanswered', () => {
  const comments = [{ author: 'AutoModerator' }, { author: 'op' }, { author: '[deleted]' }];
  const swarm = settle([post('webdev', 'Why is my build slow?', comments)], ['webdev']);
  assert.equal(swarm.posts[0].status, 'found');
  assert.equal(swarm.found, 1);
});

test('a question with a real reply is marked answered and not counted', () => {
  const swarm = settle([post('webdev', 'Why is my build slow?', [{ author: 'helper' }])], ['webdev']);
  assert.equal(swarm.posts[0].status, 'answered');
  assert.equal(swarm.posts[0].replies, 1);
  assert.equal(swarm.found, 0);
});

test('a post that is not a question is skipped', () => {
  const swarm = settle([post('webdev', 'I shipped my first site today')], ['webdev']);
  assert.equal(swarm.posts[0].status, 'skipped');
});

test('cursors stay inside the field', () => {
  const swarm = createSwarm({
    width: 500, height: 500, slots, seed: 7,
    posts: [post('webdev', 'How?'), post('css', 'Why?')],
    cursors: ['webdev', 'webdev', 'css', 'css', 'homelab', 'homelab'],
  });
  for (let i = 0; i < 900; i += 1) {
    step(swarm, 1 / 30);
    for (const c of swarm.cursors) {
      assert.ok(c.x >= 0 && c.x <= 500 && c.y >= 0 && c.y <= 500, `cursor at ${c.x}, ${c.y}`);
    }
  }
});

test('checked posts make way for new ones, so the search never runs out', () => {
  const pool = [post('webdev', 'How do I A?'), post('webdev', 'How do I B?'), post('webdev', 'How do I C?')];
  const swarm = createSwarm({ width: 500, height: 500, slots: slots.slice(0, 1), posts: pool, cursors: ['webdev'], seed: 3, recycleAfter: 1 });
  run(swarm, 30);
  assert.ok(swarm.found >= 3, `found ${swarm.found}`);
  assert.ok(swarm.posts[0].generation > 0);
});

test('the same seed plays the same scan', () => {
  const make = () => createSwarm({ width: 500, height: 500, slots, seed: 42, posts: [post('webdev', 'How?')], cursors: ['webdev', 'css'] });
  const a = run(make(), 5);
  const b = run(make(), 5);
  assert.deepEqual(a.cursors.map((c) => [c.x, c.y]), b.cursors.map((c) => [c.x, c.y]));
});

test('cursors keep clear of the area behind the headline', () => {
  const avoid = { left: 150, right: 350, top: 150, bottom: 350 };
  const swarm = createSwarm({
    width: 500, height: 500, slots, seed: 11, avoid,
    posts: [post('webdev', 'How?'), post('css', 'Why?')],
    cursors: ['webdev', 'css', 'homelab', 'homelab', 'SaaS', 'SaaS'],
  });
  run(swarm, 3);
  for (let i = 0; i < 600; i += 1) {
    step(swarm, 1 / 30);
    for (const c of swarm.cursors) {
      const inside = c.x > avoid.left && c.x < avoid.right && c.y > avoid.top && c.y < avoid.bottom;
      assert.ok(!inside, `cursor ${c.id} at ${c.x.toFixed(0)}, ${c.y.toFixed(0)}`);
    }
  }
});
