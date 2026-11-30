// The promo video's scenes, in milliseconds. video.js draws each scene as a pure function of time,
// and render.mjs captures VIDEO.fps frames per second of it.
export const VIDEO = { width: 1920, height: 1080, fps: 30, duration: 33_000 };

// The same video in two shapes. The vertical one (Shorts, Reels, TikTok) keeps everything that
// matters inside `safe`, clear of the apps' top bar, caption area and side buttons.
export const FORMATS = {
  landscape: { width: 1920, height: 1080 },
  vertical: { width: 1080, height: 1920, safe: { top: 250, bottom: 1460, right: 1020 } },
};

export const SCENES = [
  { id: 'hook', start: 0, end: 4_500 },
  { id: 'buried', start: 4_500, end: 8_500 },
  { id: 'scout', start: 8_500, end: 14_500 },
  { id: 'rules', start: 14_500, end: 19_500 },
  { id: 'popup', start: 19_500, end: 25_000 },
  { id: 'reply', start: 25_000, end: 29_000 },
  { id: 'end', start: 29_000, end: 33_000 },
];

export const sceneAt = (ms) => SCENES.find((s) => ms >= s.start && ms < s.end) ?? SCENES.at(-1);
