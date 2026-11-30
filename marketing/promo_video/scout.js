// The scout scene's swarm: its layout and settings, shared by video.js (which draws it) and
// soundtrack.js (which replays it to find when each unanswered question lights up).
import { createSwarm, step } from '../../apps/web/src/swarm/model.js';
import { POSTS, SUBREDDITS } from '../../apps/web/src/swarm/posts.js';

export const SPEEDUP = 1.9;
export const STEP = 1 / 60;

// The swarm's field and card grid for each format: 5×5 cards across the landscape frame, 3×6 in
// the vertical one's safe zone.
const GRIDS = {
  landscape: { field: { width: 1920, height: 770 }, card: { width: 320, height: 118 }, cols: 5, rows: 5, left: 80, gapX: 40, gapY: 34, stagger: 22 },
  vertical: { field: { width: 1080, height: 940 }, card: { width: 296, height: 118 }, cols: 3, rows: 6, left: 66, gapX: 30, gapY: 30, stagger: 0 },
};

export function layout(format = 'landscape') {
  const g = GRIDS[format];
  const slots = [];
  for (let r = 0; r < g.rows; r += 1) {
    for (let c = 0; c < g.cols; c += 1) {
      const left = g.left + c * (g.card.width + g.gapX) + (r % 2 ? g.stagger : -g.stagger);
      const top = 6 + r * (g.card.height + g.gapY);
      slots.push({ left, top, x: left + g.card.width * 0.62, y: top + g.card.height * 0.55 });
    }
  }
  return { field: g.field, card: g.card, slots };
}

export const watchers = Array.from({ length: 12 }, (_, i) => SUBREDDITS[i % SUBREDDITS.length]);

export function newSwarm(format = 'landscape') {
  const { field, slots } = layout(format);
  return createSwarm({ ...field, slots, posts: POSTS, cursors: watchers, seed: 5, recycleAfter: 2.2 });
}

// The ms into the scene at which each question is found, replaying the swarm the way video.js does.
export function foundTimes(lengthMs, format = 'landscape') {
  const swarm = newSwarm(format);
  const times = [];
  for (let simulated = 0; simulated * 1000 / SPEEDUP < lengthMs; simulated += STEP) {
    const before = swarm.found;
    step(swarm, STEP);
    if (swarm.found > before) times.push(Math.round(((simulated + STEP) * 1000) / SPEEDUP));
  }
  return times;
}
