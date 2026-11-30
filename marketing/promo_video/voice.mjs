// Generates the promo video's voiceover in VoiceStudio, the way MeetRinger's beta voiceover was
// made: each line is spoken by the voice profile in VOICEOVER, with seeds tried in turn until
// Whisper's transcript matches the script word for word. The take is trimmed to its speech, faded,
// normalized to -16 LUFS and saved as voice/lN.wav, which isn't committed.
//
// VoiceStudio must be open: it serves its API on localhost only, so the script never leaves this Mac.
//
//   node marketing/promo_video/voice.mjs          # every line
//   node marketing/promo_video/voice.mjs 3 5      # only lines 3 and 5
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { VOICEOVER } from './soundtrack.js';
import { SCENES } from './timeline.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const API = 'http://127.0.0.1:3900/v1';
const SEEDS = [11, 1, 2, 3, 4, 5, 6, 7];
const run = promisify(execFile);
const headers = process.env.OMNIVOICE_API_KEY ? { Authorization: `Bearer ${process.env.OMNIVOICE_API_KEY}` } : {};

// Words to compare, so "30" and "thirty", or "Skolto", "Skol-toe" and "Skullto" (Whisper's spellings of
// the same sound), count as the same.
const NUMBERS = { 30: 'thirty' };
const words = (text) =>
  text
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/\bs[ck]h?[ou]ll?[\s-]*toe?\b/g, 'skolto')
    .replace(/\bauto[\s-]*moderator\b/g, 'automoderator')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => NUMBERS[w] ?? w)
    .map((w) => (/^s[ck]h?oll?to$/.test(w) ? 'skolto' : w));

async function api(pathname, init = {}) {
  let response;
  try {
    response = await fetch(`${API}${pathname}`, { ...init, headers: { ...headers, ...init.headers } });
  } catch {
    throw new Error('VoiceStudio isn’t running. Open the VoiceStudio app, then run this again.');
  }
  if (!response.ok) throw new Error(`VoiceStudio ${pathname}: ${response.status} ${await response.text()}`);
  return response;
}

async function speak(text, seed) {
  const body = JSON.stringify({ model: VOICEOVER.model, voice: VOICEOVER.voice, input: text, response_format: 'wav', seed });
  return Buffer.from(await (await api('/audio/speech', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body })).arrayBuffer());
}

async function transcribe(file) {
  const form = new FormData();
  form.append('file', new Blob([fs.readFileSync(file)], { type: 'audio/wav' }), 'take.wav');
  form.append('model', 'whisper-1');
  form.append('language', 'en');
  return (await (await api('/audio/transcriptions', { method: 'POST', body: form })).json()).text ?? '';
}

async function duration(file) {
  const { stdout } = await run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]);
  return Number(stdout) * 1000;
}

// Trims the silence (and any noise burst) before the first word, and only true silence after the
// last one, keeping 150 ms of air: a final "s" is quiet, and a firmer cut clipped "questions" to
// "question". Then fades and normalizes the loudness.
async function finish(take, out) {
  const head = 'silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.05';
  const tail = 'silenceremove=start_periods=1:start_threshold=-55dB:start_silence=0.15:detection=peak';
  await run('ffmpeg', [
    '-y', '-loglevel', 'error', '-i', take,
    '-af', `${head},areverse,${tail},afade=t=in:d=0.03,areverse,afade=t=in:d=0.02,loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000`,
    '-ac', '1', out,
  ]);
}

const voices = await (await api('/audio/voices')).json();
const names = JSON.stringify(voices);
if (!names.toLowerCase().includes(VOICEOVER.voice.toLowerCase())) {
  throw new Error(`VoiceStudio has no voice profile named "${VOICEOVER.voice}". Available: ${names.slice(0, 400)}`);
}

const only = process.argv.slice(2).map(Number);
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'skolto-voice-'));
fs.mkdirSync(path.join(here, 'voice'), { recursive: true });
let failed = 0;

try {
  for (const [i, line] of VOICEOVER.lines.entries()) {
    if (only.length && !only.includes(i + 1)) continue;
    const spoken = line.spoken ?? line.text;
    const scene = SCENES.find((s) => s.id === line.scene);
    const room = scene.end - scene.start - line.at;
    let kept = null;
    for (const seed of SEEDS) {
      const take = path.join(work, `l${i + 1}-${seed}.wav`);
      fs.writeFileSync(take, await speak(spoken, seed));
      const heard = await transcribe(take);
      const match = words(heard).join(' ') === words(spoken).join(' ');
      console.log(`${line.file} seed ${seed}: ${match ? 'matches' : `heard "${heard.trim()}"`}`);
      if (!match) continue;
      const finished = path.join(work, `l${i + 1}-${seed}-finished.wav`);
      await finish(take, finished);
      const length = await duration(finished);
      if (length > room) {
        console.log(`  ${Math.round(length)} ms is longer than the ${room} ms its scene leaves; trying another seed`);
        continue;
      }
      fs.copyFileSync(finished, path.join(here, 'voice', line.file));
      kept = { seed, length };
      break;
    }
    if (kept) console.log(`✓ ${line.file}: seed ${kept.seed}, ${Math.round(kept.length)} ms of ${room} ms`);
    else {
      failed += 1;
      console.log(`✗ ${line.file}: no take matched "${spoken}" and fit its scene`);
    }
  }
} finally {
  fs.rmSync(work, { recursive: true, force: true });
}
if (failed) process.exit(1);
