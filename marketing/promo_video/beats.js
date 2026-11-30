// When things happen in each scene, in ms from the scene's start. video.js animates on these
// times and soundtrack.js puts its sound effects on them, so picture and sound can't drift apart.
export const BEATS = {
  hook: { lines: [200, 900, 1700] },
  buried: { drops: Array.from({ length: 7 }, (_, i) => 700 + i * 360), fall: 260 },
  rules: { comments: [500, 900, 1300], strikes: [2100, 2500, 2900], verdict: 3400 },
  popup: { badge: [900, 1300, 1700], move: [2000, 800], click: 2850, open: 2950 },
  reply: { typing: [250, 1450], send: 1800, posted: 2000, score: [2200, 1500], thanks: 3000 },
  end: { steps: [0, 250, 550, 1000, 1300] },
};

// The reply scene types this answer, then its score climbs from 1 to 31.
export const ANSWER = 'Use minmax(0, 1fr) instead of 1fr. Grid items can’t grow past the column then.';
const easeOut = (p) => 1 - (1 - p) ** 3;
export const typedChars = (local) => {
  const [at, length] = BEATS.reply.typing;
  return Math.round(ANSWER.length * Math.min(1, Math.max(0, (local - at) / length)));
};
export const score = (local) => {
  const [at, length] = BEATS.reply.score;
  return 1 + Math.round(30 * easeOut(Math.min(1, Math.max(0, (local - at) / length))));
};
