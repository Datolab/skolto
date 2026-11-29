// The cursor swarm on the landing page, as a pure simulation: no DOM, so it runs in tests.
// Each cursor watches one subreddit. It drifts with the swarm, flies to a post from its subreddit,
// reads it, and judges it with the extension's own rules.
import { countRealReplies, isQuestion } from '../../../extension/src/lib/filters.js';

const SPEED = 140; // px per second
const IDLE_SPEED = 55;
const ARRIVE = 10;
const READ_SECONDS = 0.9;
const SEPARATION = 46;

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createSwarm({ width, height, slots, posts, cursors, seed = 1, recycleAfter = 5, avoid = null }) {
  const rng = mulberry32(seed);
  const swarm = { width, height, rng, recycleAfter, avoid, pool: posts, next: 0, found: 0, posts: [], cursors: [] };
  swarm.posts = slots.map((slot, i) => ({ ...slot, slot: i, generation: 0, ...fresh(swarm) }));
  swarm.cursors = cursors.map((sub, i) => ({
    id: i,
    sub,
    x: rng() * width,
    y: rng() * height,
    vx: 0,
    vy: 0,
    target: null,
    reading: 0,
    heading: rng() * Math.PI * 2,
  }));
  swarm.cursors.forEach((cursor) => keepOut(swarm, cursor));
  return swarm;
}

function fresh(swarm) {
  const p = swarm.pool[swarm.next % swarm.pool.length];
  swarm.next += 1;
  return { sub: p.sub, title: p.title, op: p.op, comments: p.comments ?? [], status: 'new', replies: null, doneFor: 0 };
}

// Pushes a cursor inside the avoided area out through the nearest edge, like a wall. Edges that
// touch the field's own border are skipped, so a cursor is never pushed out of the field.
function keepOut(swarm, cursor) {
  const a = swarm.avoid;
  if (!a || cursor.x <= a.left || cursor.x >= a.right || cursor.y <= a.top || cursor.y >= a.bottom) return;
  const exits = [];
  if (a.left > 0) exits.push({ d: cursor.x - a.left, x: a.left, vx: -1 });
  if (a.right < swarm.width) exits.push({ d: a.right - cursor.x, x: a.right, vx: 1 });
  if (a.top > 0) exits.push({ d: cursor.y - a.top, y: a.top, vy: -1 });
  if (a.bottom < swarm.height) exits.push({ d: a.bottom - cursor.y, y: a.bottom, vy: 1 });
  const exit = exits.sort((p, q) => p.d - q.d)[0];
  if (!exit) return;
  if (exit.vx) {
    cursor.x = exit.x;
    cursor.vx = exit.vx * Math.abs(cursor.vx);
  } else {
    cursor.y = exit.y;
    cursor.vy = exit.vy * Math.abs(cursor.vy);
  }
  cursor.heading = Math.atan2(cursor.vy, cursor.vx);
}

function judge(post) {
  if (!isQuestion(post.title)) return { status: 'skipped', replies: null };
  const replies = countRealReplies(post.comments, post.op);
  return { status: replies === 0 ? 'found' : 'answered', replies };
}

function pickTarget(swarm, cursor) {
  let best = null;
  let bestDistance = Infinity;
  for (const post of swarm.posts) {
    if (post.sub !== cursor.sub || post.status !== 'new' || post.claimedBy != null) continue;
    const d = Math.hypot(post.x - cursor.x, post.y - cursor.y);
    if (d < bestDistance) {
      best = post;
      bestDistance = d;
    }
  }
  return best;
}

function steer(swarm, cursor, dt) {
  let ax = 0;
  let ay = 0;
  for (const other of swarm.cursors) {
    if (other === cursor) continue;
    const dx = cursor.x - other.x;
    const dy = cursor.y - other.y;
    const d = Math.hypot(dx, dy);
    if (d > 0 && d < SEPARATION) {
      ax += (dx / d) * (SEPARATION - d) * 6;
      ay += (dy / d) * (SEPARATION - d) * 6;
    }
  }
  let speed = IDLE_SPEED;
  if (cursor.target) {
    const dx = cursor.target.x - cursor.x;
    const dy = cursor.target.y - cursor.y;
    const d = Math.hypot(dx, dy) || 1;
    speed = Math.min(SPEED, d * 3);
    ax += (dx / d) * speed * 4;
    ay += (dy / d) * speed * 4;
  } else {
    cursor.heading += (swarm.rng() - 0.5) * 2.4 * dt;
    ax += Math.cos(cursor.heading) * IDLE_SPEED * 2;
    ay += Math.sin(cursor.heading) * IDLE_SPEED * 2;
  }
  cursor.vx += (ax - cursor.vx * 2) * dt;
  cursor.vy += (ay - cursor.vy * 2) * dt;
  const v = Math.hypot(cursor.vx, cursor.vy);
  const max = cursor.target ? SPEED : IDLE_SPEED * 1.6;
  if (v > max) {
    cursor.vx = (cursor.vx / v) * max;
    cursor.vy = (cursor.vy / v) * max;
  }
  cursor.x += cursor.vx * dt;
  cursor.y += cursor.vy * dt;
  if (cursor.x < 0 || cursor.x > swarm.width) {
    cursor.x = Math.min(Math.max(cursor.x, 0), swarm.width);
    cursor.vx = -cursor.vx;
    cursor.heading = Math.PI - cursor.heading;
  }
  if (cursor.y < 0 || cursor.y > swarm.height) {
    cursor.y = Math.min(Math.max(cursor.y, 0), swarm.height);
    cursor.vy = -cursor.vy;
    cursor.heading = -cursor.heading;
  }
  keepOut(swarm, cursor);
}

export function step(swarm, dt) {
  for (const cursor of swarm.cursors) {
    if (cursor.reading > 0) {
      cursor.reading -= dt;
      cursor.vx *= 0.8;
      cursor.vy *= 0.8;
      if (cursor.reading <= 0) {
        const post = cursor.target;
        Object.assign(post, judge(post));
        post.claimedBy = null;
        if (post.status === 'found') swarm.found += 1;
        cursor.target = null;
      }
      continue;
    }
    if (!cursor.target) {
      cursor.target = pickTarget(swarm, cursor);
      if (cursor.target) cursor.target.claimedBy = cursor.id;
    }
    steer(swarm, cursor, dt);
    if (cursor.target && Math.hypot(cursor.target.x - cursor.x, cursor.target.y - cursor.y) < ARRIVE) {
      cursor.target.status = 'checking';
      cursor.reading = READ_SECONDS;
    }
  }
  for (const post of swarm.posts) {
    if (post.status === 'new' || post.status === 'checking') continue;
    post.doneFor += dt;
    if (post.doneFor >= swarm.recycleAfter) {
      Object.assign(post, fresh(swarm), { generation: post.generation + 1, claimedBy: null });
    }
  }
}
