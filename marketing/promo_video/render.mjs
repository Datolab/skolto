// Renders the promo video in two steps. The picture: headless Chrome, driven over the DevTools
// protocol, captures every frame of video.html with window.seek(ms), and ffmpeg encodes them. The
// sound: the voice lines (voice.mjs), the sound effects and the music are mixed onto it (mix.js).
//
//   node marketing/promo_video/render.mjs --music track.mp3   # skolto-promo.mp4, picture and sound
//   node marketing/promo_video/render.mjs --audio-only --music track.mp3   # re-mix the sound only
//   node marketing/promo_video/render.mjs --stills 2000,9000  # still-<ms>.png only
//   add --vertical for the 1080×1920 version (Shorts, Reels, TikTok): skolto-promo-vertical.mp4
//
// --music-start <seconds> starts the track partway in. --no-voice leaves the voiceover out, to
// preview the music and sound effects before the voice lines exist.
//
// The music is optional and stays out of git: its licence covers using it in videos, not
// redistributing it.
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serveRepository } from '../serve.mjs';
import { FORMATS, SCENES, VIDEO } from './timeline.js';
import { VOICEOVER, cues } from './soundtrack.js';
import { soundGraph } from './mix.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const CHROME = process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const FORMAT = process.argv.includes('--vertical') ? 'vertical' : 'landscape';
const SIZE = FORMATS[FORMAT];
const NAME = FORMAT === 'vertical' ? 'skolto-promo-vertical' : 'skolto-promo';
const OUT = path.join(here, `${NAME}.mp4`);
const PICTURE = path.join(here, `${NAME}.picture.mp4`);
const arg = (name) => (process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : null);
const stills = arg('--stills')?.split(',').map(Number) ?? null;
const music = arg('--music') ? path.resolve(arg('--music')) : null;
const musicStart = Number(arg('--music-start') ?? 0);
const audioOnly = process.argv.includes('--audio-only');
const noVoice = process.argv.includes('--no-voice');
const run = promisify(execFile);
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function openDevTools(profile) {
  const file = path.join(profile, 'DevToolsActivePort');
  for (let i = 0; i < 100 && !fs.existsSync(file); i += 1) await wait(100);
  const port = fs.readFileSync(file, 'utf8').split('\n')[0];
  const targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
  const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });
  let id = 0;
  const pending = new Map();
  const listeners = new Map();
  ws.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (message.id) {
      const { resolve, reject } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) reject(new Error(`${message.error.message}`));
      else resolve(message.result);
    } else {
      listeners.get(message.method)?.(message.params);
    }
  };
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      id += 1;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });
  const once = (method) => new Promise((resolve) => listeners.set(method, resolve));
  return { send, once, close: () => ws.close() };
}

async function evaluate(cdp, expression) {
  const { exceptionDetails, result } = await cdp.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
  return result.value;
}

if (!audioOnly) await renderPicture();
if (!stills) await addSound();

async function renderPicture() {
  const { server, base } = await serveRepository();
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'skolto-video-'));
  const chrome = spawn(CHROME, [
    '--headless=new', '--hide-scrollbars', '--no-first-run', '--mute-audio', '--remote-debugging-port=0',
    `--user-data-dir=${profile}`, '--force-device-scale-factor=1', '--force-color-profile=srgb',
    `--window-size=${SIZE.width},${SIZE.height}`, 'about:blank',
  ], { stdio: 'ignore' });

  try {
    const cdp = await openDevTools(profile);
    await cdp.send('Page.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: SIZE.width, height: SIZE.height, deviceScaleFactor: 1, mobile: false });
    const loaded = cdp.once('Page.loadEventFired');
    await cdp.send('Page.navigate', { url: `${base}/marketing/promo_video/video.html?render${FORMAT === 'vertical' ? '&vertical' : ''}` });
    await loaded;
    await evaluate(cdp, 'window.ready');
    if (SIZE.safe) await checkSafeZone(cdp);

    const capture = async (ms) => {
      await evaluate(cdp, `window.seek(${ms})`);
      const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
      return Buffer.from(data, 'base64');
    };

    if (stills) {
      for (const ms of stills) {
        const name = `still-${FORMAT === 'vertical' ? 'vertical-' : ''}${ms}.png`;
        fs.writeFileSync(path.join(here, name), await capture(ms));
        console.log(name);
      }
    } else {
      const ffmpeg = spawn('ffmpeg', [
        '-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(VIDEO.fps), '-i', '-',
        '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p', '-r', String(VIDEO.fps),
        '-movflags', '+faststart', PICTURE,
      ], { stdio: ['pipe', 'inherit', 'inherit'] });
      const encoded = new Promise((resolve, reject) => ffmpeg.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg exited with ${code}`)))));
      const frames = Math.round((VIDEO.duration / 1000) * VIDEO.fps);
      for (let f = 0; f < frames; f += 1) {
        const png = await capture((f * 1000) / VIDEO.fps);
        if (!ffmpeg.stdin.write(png)) await new Promise((resolve) => ffmpeg.stdin.once('drain', resolve));
        if (f % VIDEO.fps === 0) process.stdout.write(`\r${Math.round((f / frames) * 100)}% `);
      }
      ffmpeg.stdin.end();
      await encoded;

      // Smoke check of the file itself: the size, frame rate and length the store and YouTube get.
      const { stdout } = await run('ffprobe', [
        '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height,r_frame_rate,nb_frames,pix_fmt', '-of', 'json', PICTURE,
      ]);
      const [stream] = JSON.parse(stdout).streams;
      const expected = { width: SIZE.width, height: SIZE.height, r_frame_rate: `${VIDEO.fps}/1`, nb_frames: String(frames), pix_fmt: 'yuv420p' };
      for (const [key, value] of Object.entries(expected)) {
        if (String(stream[key]) !== String(value)) throw new Error(`${path.basename(PICTURE)}: ${key} is ${stream[key]}, expected ${value}`);
      }
      console.log(`\rpicture: ${SIZE.width}×${SIZE.height}, ${VIDEO.fps} fps, ${frames} frames`);
    }
    cdp.close();
  } finally {
    const exited = new Promise((resolve) => chrome.once('exit', resolve));
    chrome.kill();
    await exited;
    server.close();
    fs.rmSync(profile, { recursive: true, force: true });
  }
}

// Fails the render when something that must stay readable leaves the vertical safe zone, at three
// moments in every scene: a third in, two thirds in, and just before it ends.
async function checkSafeZone(cdp) {
  const { top, bottom, right } = SIZE.safe;
  const problems = [];
  for (const scene of SCENES) {
    const length = scene.end - scene.start;
    for (const at of [length / 3, (2 * length) / 3, length - 300].map((t) => Math.round(scene.start + t))) {
      await evaluate(cdp, `window.seek(${at})`);
      for (const box of await evaluate(cdp, 'window.safeBoxes()')) {
        if (box.top < top - 1 || box.bottom > bottom + 1 || box.right > right + 1 || box.left < 0) {
          problems.push(`${scene.id} at ${at} ms: ${box.what} spans x ${Math.round(box.left)}–${Math.round(box.right)}, y ${Math.round(box.top)}–${Math.round(box.bottom)}`);
        }
      }
    }
  }
  if (problems.length) throw new Error(`Outside the vertical safe zone (y ${top}–${bottom}, x < ${right}):\n${[...new Set(problems)].join('\n')}`);
  console.log('safe zone: every scene clear');
}

// Mixes the voice lines, the sound effects and the music onto the picture.
async function addSound() {
  if (!fs.existsSync(PICTURE)) throw new Error('No picture to add sound to: render without --audio-only first.');
  const voices = [];
  for (const line of noVoice ? [] : VOICEOVER.lines) {
    const file = path.join(here, 'voice', line.file);
    if (!fs.existsSync(file)) throw new Error(`voice/${line.file} is missing. Generate the voiceover with: node marketing/promo_video/voice.mjs`);
    const scene = SCENES.find((s) => s.id === line.scene);
    const { stdout } = await run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]);
    const dur = Number(stdout) * 1000;
    const at = scene.start + line.at;
    if (at + dur > scene.end + 150) throw new Error(`voice/${line.file} runs ${Math.round(at + dur - scene.end)} ms past the end of its scene`);
    voices.push({ at, dur, file });
  }
  if (music && !fs.existsSync(music)) throw new Error(`No music file at ${music}`);
  await run('ffmpeg', [
    '-y', '-loglevel', 'error', '-i', PICTURE,
    ...(music ? ['-i', music] : []),
    ...voices.flatMap((v) => ['-i', v.file]),
    '-filter_complex', soundGraph({ cues: cues(FORMAT), voices, duration: VIDEO.duration, music: Boolean(music), musicStart }),
    '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000',
    '-movflags', '+faststart', OUT,
  ], { maxBuffer: 1 << 24 });
  const { stdout } = await run('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type', '-of', 'csv=p=0', OUT]);
  if (!/video/.test(stdout) || !/audio/.test(stdout)) throw new Error(`${path.basename(OUT)} is missing its picture or its sound`);
  const { stderr } = await run('ffmpeg', ['-hide_banner', '-nostats', '-i', OUT, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { maxBuffer: 1 << 24 });
  const loudness = stderr.match(/I:\s+(-?[\d.]+) LUFS/g)?.at(-1);
  console.log(`${path.relative(process.cwd(), OUT)}: ${voices.length} voice lines, ${cues(FORMAT).length} sound effects, ${music ? `${path.basename(music)} from ${musicStart} s` : 'no music'}; ${loudness}, ${(fs.statSync(OUT).size / 1e6).toFixed(1)} MB`);
}
