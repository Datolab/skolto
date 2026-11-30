// What the promo video says and when its sounds play. Every time comes from timeline.js and
// beats.js, so the sound follows the picture. mix.js turns this into an ffmpeg audio graph.
import { SCENES } from './timeline.js';
import { ANSWER, BEATS, score, typedChars } from './beats.js';
import { foundTimes } from './scout.js';

const scene = (id) => SCENES.find((s) => s.id === id);

// Lines are generated in VoiceStudio (voice.mjs) into voice/<file>, which isn't committed. `spoken`
// is what the voice model reads, spelled so it pronounces skolto and the numbers right.
export const VOICEOVER = {
  model: 'mlx-audio',
  voice: 'MeetRinger Male',
  lines: [
    { scene: 'hook', at: 300, text: 'Someone just asked a question you could answer.' },
    { scene: 'buried', at: 250, text: "But by the time you find it, it's buried." },
    { scene: 'scout', at: 350, text: 'skolto finds the unanswered questions in the subreddits you follow.', spoken: 'Skol-toe finds the unanswered questions in the subreddits you follow.' },
    { scene: 'rules', at: 300, text: "Replies from the poster, AutoModerator, or deleted accounts don't count." },
    { scene: 'popup', at: 300, text: 'It scans every 30 minutes, so your list is ready when you are.', spoken: 'It scans every thirty minutes, so your list is ready when you are.' },
    { scene: 'reply', at: 300, text: 'Answer first, and watch the votes come in.' },
    { scene: 'end', at: 500, text: 'skolto. Be the first reply.', spoken: 'Skolto. Be the first reply.' },
  ].map((line, i) => ({ ...line, file: `l${i + 1}.wav` })),
};

// Every sound effect, at ms from the start of the video. `sound` names a recipe in mix.js. Only the
// swarm's chimes differ between formats, because its layout does.
export function cues(format = 'landscape') {
  const list = [];
  const add = (id, at, sound, gain = 0) => list.push({ at: scene(id).start + at, sound, gain });

  for (const s of SCENES.slice(1)) list.push({ at: s.start - 150, sound: 'whoosh', gain: -8 });
  for (const at of BEATS.hook.lines) add('hook', at, 'thud', -3);
  for (const at of BEATS.buried.drops) add('buried', at + BEATS.buried.fall, 'thud', -10);
  const { start, end } = scene('scout');
  for (const at of foundTimes(end - start, format)) add('scout', at, 'found', -12);
  for (const at of BEATS.rules.comments) add('rules', at, 'pop', -20);
  for (const at of BEATS.rules.strikes) add('rules', at, 'buzz', -14);
  add('rules', BEATS.rules.verdict, 'found', -8);
  for (const at of BEATS.popup.badge) add('popup', at, 'pop', -16);
  add('popup', BEATS.popup.click, 'click', -6);
  add('popup', BEATS.popup.open, 'whoosh', -16);
  const reply = scene('reply');
  for (let t = 0, typed = 0; t < reply.end - reply.start; t += 10) {
    if (typedChars(t) > typed && typedChars(t) < ANSWER.length + 1 && ANSWER[typedChars(t) - 1] !== ' ') add('reply', t, 'tick', -24);
    typed = typedChars(t);
  }
  add('reply', BEATS.reply.send, 'click', -6);
  add('reply', BEATS.reply.posted, 'whoosh', -14);
  for (let t = 0, votes = score(0); t < reply.end - reply.start; t += 10) {
    if (score(t) > votes && score(t) % 3 === 1) add('reply', t, 'tick', -20);
    votes = score(t);
  }
  add('reply', BEATS.reply.thanks, 'pop', -16);
  add('end', BEATS.end.steps[0], 'thud', -2);
  add('end', BEATS.end.steps[2], 'found', -10);
  return list.sort((a, b) => a.at - b.at);
}
