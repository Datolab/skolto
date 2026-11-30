// The promo video (marketing/promo_video) is rendered frame by frame from a timeline. These pin the
// format YouTube and the store expect, and hold the video's claims to the extension.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SCENES, VIDEO, sceneAt } from '../../../marketing/promo_video/timeline.js';
import { DEFAULT_SETTINGS } from '../src/lib/storage.js';

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../marketing/promo_video');
const html = fs.readFileSync(path.join(dir, 'video.html'), 'utf8');
const script = fs.readFileSync(path.join(dir, 'video.js'), 'utf8');

test('the video is 1080p at 30 fps and between 25 and 40 seconds long', () => {
  assert.deepEqual({ width: VIDEO.width, height: VIDEO.height, fps: VIDEO.fps }, { width: 1920, height: 1080, fps: 30 });
  assert.ok(VIDEO.duration >= 25_000 && VIDEO.duration <= 40_000, `${VIDEO.duration} ms`);
});

test('the scenes play back to back, from the first frame to the last, each long enough to read', () => {
  assert.equal(SCENES[0].start, 0);
  for (let i = 1; i < SCENES.length; i += 1) assert.equal(SCENES[i].start, SCENES[i - 1].end, SCENES[i].id);
  assert.equal(SCENES.at(-1).end, VIDEO.duration);
  for (const scene of SCENES) assert.ok(scene.end - scene.start >= 2000, `${scene.id} is too short`);
  for (const scene of SCENES) assert.ok(html.includes(`data-scene="${scene.id}"`), `${scene.id} has no markup`);
});

test('every moment of the video belongs to exactly one scene', () => {
  assert.equal(sceneAt(0).id, SCENES[0].id);
  assert.equal(sceneAt(VIDEO.duration - 1).id, SCENES.at(-1).id);
  assert.equal(sceneAt(SCENES[1].start).id, SCENES[1].id);
});

test('the scan interval the video claims is the extension default', () => {
  const claimed = (html + script).match(/every (\d+) minutes/);
  assert.ok(claimed, 'the video states no scan interval');
  assert.equal(Number(claimed[1]), DEFAULT_SETTINGS.intervalMin);
});

test('the video says skolto is not affiliated with Reddit, and uses none of its logos', () => {
  assert.match(html, /not affiliated with or endorsed by Reddit, Inc\./);
  assert.doesNotMatch(html + script, /snoo|redditstatic|reddit-logo|redditmedia/i);
});

test('the end card carries the store name and its grep tagline', () => {
  assert.match(html, /<h1>Skolto<span class="grep">grep for unanswered Reddit questions<\/span><\/h1>/);
});

// ── Soundtrack ─────────────────────────────────────────────────────────────

const { BEATS } = await import('../../../marketing/promo_video/beats.js');
const { VOICEOVER, cues } = await import('../../../marketing/promo_video/soundtrack.js');
const { soundGraph } = await import('../../../marketing/promo_video/mix.js');
const { foundTimes } = await import('../../../marketing/promo_video/scout.js');
const scene = (id) => SCENES.find((s) => s.id === id);
const WORDS_PER_SECOND = 2.6;

test('every voiceover line starts in its scene and can be spoken before the scene ends', () => {
  let previousEnd = 0;
  for (const line of VOICEOVER.lines) {
    const { start, end } = scene(line.scene);
    const at = start + line.at;
    const spoken = (line.text.split(/\s+/).length / WORDS_PER_SECOND) * 1000;
    assert.ok(at >= previousEnd, `"${line.text}" overlaps the line before it`);
    assert.ok(at + spoken <= end, `"${line.text}" needs ${Math.round(spoken)} ms but has ${end - at}`);
    previousEnd = at + spoken;
  }
});

test('the voiceover states the extension default scan interval', () => {
  const claimed = VOICEOVER.lines.map((l) => l.text).join(' ').match(/every (\d+) minutes/);
  assert.ok(claimed, 'the voiceover states no scan interval');
  assert.equal(Number(claimed[1]), DEFAULT_SETTINGS.intervalMin);
});

test('the picture animates on the beats the sound effects use', () => {
  const attr = (scene, name) => [...html.split(`data-scene="${scene}"`)[1].split('</section>')[0].matchAll(new RegExp(`${name}="(\\d+)"`, 'g'))].map((m) => Number(m[1]));
  assert.deepEqual(attr('hook', 'data-in'), BEATS.hook.lines);
  assert.deepEqual(attr('rules', 'data-strike'), BEATS.rules.strikes);
});

test('every sound effect plays inside the video, and each scene change has a transition sound', () => {
  const all = cues();
  for (const cue of all) assert.ok(cue.at >= 0 && cue.at < VIDEO.duration, `${cue.sound} at ${cue.at}`);
  for (const s of SCENES.slice(1)) assert.ok(all.some((c) => c.sound === 'whoosh' && Math.abs(c.at - s.start) <= 300), `no transition into ${s.id}`);
});

test('a chime plays each time the swarm finds an unanswered question on screen', () => {
  const { start, end } = scene('scout');
  const found = foundTimes(end - start);
  assert.ok(found.length >= 3, `found ${found.length}`);
  const chimes = cues().filter((c) => c.sound === 'found' && c.at >= start && c.at < end).map((c) => c.at);
  assert.deepEqual(chimes, found.map((t) => start + t));
});

test('every voice line has its own file, numbered in script order', () => {
  assert.deepEqual(VOICEOVER.lines.map((l) => l.file), VOICEOVER.lines.map((_, i) => `l${i + 1}.wav`));
});

test('the music fades in and out, and dips under every voice line', () => {
  const voices = VOICEOVER.lines.map((l) => ({ at: scene(l.scene).start + l.at, dur: 2000 }));
  const graph = soundGraph({ cues: cues(), voices, duration: VIDEO.duration, music: true });
  assert.match(graph, /afade=t=in/);
  assert.match(graph, /afade=t=out/);
  for (const v of voices) assert.ok(graph.includes(`(t-${(v.at / 1000 - 0.3).toFixed(2)})`), `no dip at ${v.at} ms`);
});

test('without music, the mix is the voice and the sound effects only', () => {
  const graph = soundGraph({ cues: cues(), voices: [], duration: VIDEO.duration, music: false });
  assert.doesNotMatch(graph, /\[1:a\]|\[music\]/);
  assert.match(graph, new RegExp(`amix=inputs=${cues().length + 1}:`));
});

test('the music can start partway into the track, so its lift lands where the video wants it', () => {
  const graph = soundGraph({ cues: [], voices: [], duration: VIDEO.duration, music: true, musicStart: 10 });
  assert.match(graph, new RegExp(`\\[1:a\\]atrim=10\\.000:${(10 + VIDEO.duration / 1000).toFixed(3)}`));
});

// ── Vertical version (Shorts, Reels, TikTok) ──────────────────────────────

const { FORMATS } = await import('../../../marketing/promo_video/timeline.js');
const { layout } = await import('../../../marketing/promo_video/scout.js');

test('the vertical version is 1080×1920, with a safe zone clear of the apps’ own buttons and captions', () => {
  assert.deepEqual(FORMATS.landscape, { width: 1920, height: 1080 });
  assert.equal(FORMATS.vertical.width, 1080);
  assert.equal(FORMATS.vertical.height, 1920);
  assert.deepEqual(FORMATS.vertical.safe, { top: 250, bottom: 1460, right: 1020 });
});

test('every card in the vertical swarm sits left of the apps’ side buttons', () => {
  const { slots, card } = layout('vertical');
  assert.ok(slots.length >= 12, `${slots.length} cards`);
  for (const slot of slots) assert.ok(slot.left >= 40 && slot.left + card.width <= FORMATS.vertical.safe.right, `card at ${slot.left}`);
});

test('the vertical cut chimes when its own swarm finds a question', () => {
  const { start, end } = scene('scout');
  const found = foundTimes(end - start, 'vertical');
  assert.ok(found.length >= 3, `found ${found.length}`);
  const chimes = cues('vertical').filter((c) => c.sound === 'found' && c.at >= start && c.at < end).map((c) => c.at);
  assert.deepEqual(chimes, found.map((t) => start + t));
});
