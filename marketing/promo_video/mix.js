// Builds the ffmpeg audio graph for the promo video, the way MeetRinger's capture.ts does: each
// sound is synthesized or read from its file, delayed to its time, and mixed into one track. The
// music, when given, sits under everything and dips under each voice line.
//
// Inputs, in this order: 0 the video, 1 the music (when there is music), then one per voice line.

export const MUSIC_GAIN_DB = -15;
const MUSIC_DUCK = 0.45; // the music's level while a line is spoken
const FADE = 0.3;
const RATE = 48000;

// Sound effect recipes: an aevalsrc expression and its length in seconds, or an anoisesrc chain.
const RECIPES = {
  click: { wave: '0.6*sin(2*PI*3200*t)*exp(-t/0.004)', length: 0.1 },
  pop: { wave: '0.7*sin(2*PI*(500+450*min(1\\,t/0.04))*t)*exp(-t/0.018)', length: 0.1 },
  thud: { wave: '0.9*sin(2*PI*(110-50*min(1\\,t/0.12))*t)*exp(-t/0.07)', length: 0.35 },
  tick: { wave: '0.35*sin(2*PI*1900*t)*exp(-t/0.0025)', length: 0.04 },
  found: { wave: '0.35*(sin(2*PI*988*t)+0.7*gte(t\\,0.07)*sin(2*PI*1319*t))*exp(-t/0.22)', length: 0.8 },
  buzz: { wave: '0.3*(2*gt(sin(2*PI*140*t)\\,0)-1)*exp(-t/0.09)*(1-exp(-t/0.003))', length: 0.3, after: 'lowpass=f=1800' },
  whoosh: { noise: 'anoisesrc=d=0.45:c=pink:r=48000:a=0.5', after: 'highpass=f=400,lowpass=f=6000,afade=t=in:d=0.2:curve=exp,afade=t=out:st=0.2:d=0.25' },
};

const seconds = (ms) => (ms / 1000).toFixed(3);

/**
 * @param {{ cues: {at: number, sound: string, gain?: number}[], voices: {at: number, dur: number}[],
 *           duration: number, music: boolean, musicStart?: number }} mix  times and durations in ms,
 *           except musicStart: where to start in the track, in seconds
 */
export function soundGraph({ cues, voices, duration, music, musicStart = 0 }) {
  const length = seconds(duration);
  const chains = [`anullsrc=r=${RATE}:cl=stereo,atrim=0:${length}[base]`];
  const labels = ['[base]'];
  const delay = (at) => `adelay=${Math.round(at)}:all=1`;

  cues.forEach((cue, i) => {
    const recipe = RECIPES[cue.sound];
    if (!recipe) throw new Error(`No recipe for the sound "${cue.sound}"`);
    const source = recipe.noise ?? `aevalsrc='${recipe.wave}':s=${RATE}:d=${recipe.length}`;
    const after = recipe.after ? `${recipe.after},` : '';
    chains.push(`${source},${after}aformat=channel_layouts=stereo,volume=${cue.gain ?? 0}dB,${delay(cue.at)}[fx${i}]`);
    labels.push(`[fx${i}]`);
  });

  const firstVoice = music ? 2 : 1;
  voices.forEach((voice, i) => {
    chains.push(`[${firstVoice + i}:a]aresample=${RATE},aformat=channel_layouts=stereo,${delay(voice.at)}[vo${i}]`);
    labels.push(`[vo${i}]`);
  });

  if (music) {
    const dips = voices
      .map(({ at, dur }) => {
        const from = (at / 1000 - FADE).toFixed(2);
        const to = ((at + dur) / 1000 + FADE).toFixed(2);
        return `clip((t-${from})/${FADE}\\,0\\,1)*clip((${to}-t)/${FADE}\\,0\\,1)`;
      })
      .join('+') || '0';
    chains.push(
      `[1:a]atrim=${musicStart.toFixed(3)}:${(musicStart + duration / 1000).toFixed(3)},asetpts=PTS-STARTPTS,aresample=${RATE},aformat=channel_layouts=stereo,volume=${MUSIC_GAIN_DB}dB,` +
        `volume='1-${1 - MUSIC_DUCK}*min(1\\,${dips})':eval=frame,afade=t=in:d=1,afade=t=out:st=${seconds(duration - 2500)}:d=2.5[music]`,
    );
    labels.push('[music]');
  }

  return `${chains.join(';')};${labels.join('')}amix=inputs=${labels.length}:normalize=0,alimiter=limit=0.9,apad,atrim=0:${length}[a]`;
}
