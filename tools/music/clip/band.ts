/** Plays notes on many instruments and mixes them. */
import { execFile } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { RATE, add, dice, filter, type Samples } from '../../sound/dsp.ts';

const run = promisify(execFile);

/** Times and lengths are in beats, `loud` from 0 to 1. */
export interface Note { pitch: number; at: number; length: number; loud: number; /** Starts this many semitones off and slides to the note. */ from?: number }
export interface Track {
  notes: Note[];
  /** Either a number in the instrument file, or a function that makes one note. Lengths there are in seconds. */
  play: number | ((note: Note, length: number, index: number) => Samples);
  /** Played twice, a little differently in each ear. */
  wide?: boolean;
  /** How far it dips under each kick, from 0 to 1. The pumping of dance music. */
  duck?: number;
  /** Repeats that jump from ear to ear: beats between them, and how loud the first is. */
  echo?: readonly [beats: number, loud: number];
  /** How loud the whole track is, in LUFS. */
  level: number;
  /** From -1, left, to 1. */
  pan?: number;
  /** Share sent to the hall. */
  hall?: number;
  /** Shakes a held note, as a bow or a breath does: semitones, times a second. */
  shake?: readonly [number, number];
  /** Extra ffmpeg filters for its tone. */
  tone?: string;
  /** Milliseconds a player may be off the beat. */
  loose?: number;
}

export const SPAN = 45;
const FRAMES = SPAN * RATE;

interface Setup { bank: string; work: string; tempo: number; /** The beats that the others dip under. */ kicks: readonly number[] }

function midi(track: Track, tempo: number, random: () => number): Uint8Array {
  const TICKS = 960;
  const RANGE = 12;
  const events: { at: number; order: number; bytes: number[] }[] = [];
  const put = (at: number, order: number, ...bytes: number[]): void => void events.push({ at: Math.max(0, Math.round(at * TICKS)), order, bytes });
  const bend = (at: number, semitones: number): void => {
    const v = Math.max(0, Math.min(16383, Math.round(8192 + (semitones / RANGE) * 8191)));
    put(at, 2, 0xe0, v & 127, v >> 7);
  };
  const us = Math.round(60e6 / tempo);
  put(0, 0, 0xff, 0x51, 3, us >> 16, (us >> 8) & 255, us & 255);
  const program = track.play as number;
  put(0, 0, 0xb0, 0, program >> 8);
  put(0, 1, 0xc0, program & 127);
  for (const [c, v] of [[101, 0], [100, 0], [6, RANGE], [91, 0], [93, 0], [7, 110]]) put(0, 1, 0xb0, c!, v!);
  const beat = 60 / tempo;
  for (const n of track.notes) {
    const at = n.at + ((random() - 0.4) * (track.loose ?? 10)) / 1000 / beat;
    put(at, 3, 0x90, n.pitch, Math.round(Math.max(1, Math.min(127, n.loud * 127 + (random() - 0.5) * 6))));
    put(at + n.length, 1, 0x80, n.pitch, 0);
    if (!n.from && !track.shake) continue;
    const seconds = n.length * beat;
    for (let t = 0; t < seconds; t += 0.012) {
      const slide = (n.from ?? 0) * Math.max(0, 1 - t / 0.09) ** 2;
      const [depth, speed] = track.shake ?? [0, 0];
      bend(at + t / beat, slide + depth * Math.min(1, Math.max(0, (t - 0.22) / 0.35)) * Math.sin(2 * Math.PI * speed * t));
    }
  }
  events.sort((a, b) => a.at - b.at || a.order - b.order);
  const out: number[] = [];
  let now = 0;
  for (const { at, bytes } of events) {
    let wait = at - now;
    now = at;
    const parts = [wait & 127];
    while ((wait >>= 7)) parts.unshift((wait & 127) | 128);
    out.push(...parts, ...bytes);
  }
  out.push(0, 0xff, 0x2f, 0);
  const four = (n: number): number[] => [n >>> 24, (n >> 16) & 255, (n >> 8) & 255, n & 255];
  return Uint8Array.from([0x4d, 0x54, 0x68, 0x64, ...four(6), 0, 0, 0, 1, TICKS >> 8, TICKS & 255, 0x4d, 0x54, 0x72, 0x6b, ...four(out.length), ...out]);
}

export async function decode(file: string, filters = 'anull'): Promise<Samples> {
  const { stdout } = await run('ffmpeg', ['-v', 'error', '-i', file, '-af', filters, '-ac', '1', '-ar', `${RATE}`, '-f', 'f32le', '-'], { encoding: 'buffer', maxBuffer: 2 ** 28 });
  return new Float32Array(stdout.buffer.slice(stdout.byteOffset, stdout.byteOffset + stdout.length));
}

export async function save(file: string, left: Samples, right: Samples): Promise<void> {
  const both = new Float32Array(left.length * 2);
  left.forEach((v, i) => { both[i * 2] = v; both[i * 2 + 1] = right[i]!; });
  await writeFile(`${file}.f32`, new Uint8Array(both.buffer));
  await run('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', `${RATE}`, '-ac', '2', '-i', `${file}.f32`, '-c:a', 'pcm_f32le', file]);
}

export async function loudness(file: string): Promise<number> {
  const { stderr } = await run('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', 'ebur128', '-f', 'null', '-'], { maxBuffer: 2 ** 26 });
  return Number([...stderr.matchAll(/I:\s+(-?[\d.]+) LUFS/g)].at(-1)![1]);
}

/** One track by itself, at its level. */
async function perform(name: string, track: Track, { bank, work, tempo }: Setup, seed: number): Promise<Samples> {
  const base = join(work, name);
  const random = dice(seed);
  const beat = 60 / tempo;
  let dry: Samples;
  if (typeof track.play === 'number') {
    await writeFile(`${base}.mid`, midi(track, tempo, random));
    await run('fluidsynth', ['-ni', '-q', '-R', '0', '-C', '0', '-g', '0.6', '-r', `${RATE}`, '-O', 'float', '-T', 'wav', '-F', `${base}.raw.wav`, bank, `${base}.mid`]);
    dry = await decode(`${base}.raw.wav`, track.tone);
  } else {
    const { play } = track;
    dry = new Float32Array(FRAMES);
    track.notes.forEach((n, i) => {
      const off = ((random() - 0.4) * (track.loose ?? 8)) / 1000;
      add(dry, play(n, n.length * beat, i), Math.max(0, n.at * beat + off), n.loud * (0.92 + random() * 0.16));
    });
    if (track.tone) {
      await save(`${base}.raw.wav`, dry, dry);
      dry = await decode(`${base}.raw.wav`, track.tone);
    }
  }
  const whole = new Float32Array(FRAMES);
  whole.set(dry.subarray(0, FRAMES));
  await save(`${base}.wav`, whole, whole);
  const gain = 10 ** ((track.level - (await loudness(`${base}.wav`))) / 20);
  return whole.map((v) => v * gain);
}

function hall(seconds: number, seed: number): Samples {
  const random = dice(seed);
  const raw = Float32Array.from({ length: Math.round(seconds * RATE) }, (_, i) => {
    const t = i / RATE;
    return t < 0.018 ? 0 : (random() * 2 - 1) * Math.exp((-6.9 * t) / seconds) * Math.min(1, (t - 0.018) / 0.03);
  });
  const soft = filter(filter(raw, 'low', 4200), 'high', 220);
  const energy = Math.sqrt(soft.reduce((s, v) => s + v * v, 0));
  return soft.map((v) => v / energy);
}

/** 1 most of the time, and lower just after each kick. */
function dips(kicks: readonly number[], beat: number): Samples {
  const out = new Float32Array(FRAMES);
  for (const k of kicks) {
    for (let i = 0; i < 0.34 * RATE; i++) {
      const at = Math.round(k * beat * RATE) + i;
      const t = i / RATE;
      if (at < FRAMES) out[at] = Math.max(out[at]!, Math.min(1, t / 0.006) * Math.cos((Math.PI / 2) * Math.min(1, t / 0.34)) ** 1.5);
    }
  }
  return out;
}

/** Everything together: panned, in a hall, and brought to the level that posts with sound use. */
export async function mix(tracks: Record<string, Track>, setup: Setup, out: string): Promise<void> {
  const names = Object.keys(tracks);
  const [left, right, sendL, sendR] = [0, 1, 2, 3].map(() => new Float32Array(FRAMES)) as [Samples, Samples, Samples, Samples];
  const beat = 60 / setup.tempo;
  const dip = dips(setup.kicks, beat);
  const played = await Promise.all(names.map(async (name, i) => {
    const track = tracks[name]!;
    const one = perform(name, track, setup, i * 31 + 5);
    if (!track.wide) return [await one, await one] as const;
    const { play } = track;
    const other = typeof play === 'number' ? play : (n: Note, length: number, k: number): Samples => play(n, length, k + 5000);
    return Promise.all([one, perform(`${name}-right`, { ...track, play: other }, setup, i * 31 + 6)]);
  }));
  names.forEach((name, i) => {
    const { pan = 0, hall: send = 0.25, duck = 0, echo } = tracks[name]!;
    const angle = ((pan + 1) * Math.PI) / 4;
    const [l, r] = [Math.cos(angle), Math.sin(angle)];
    const [a, b] = played[i]!;
    const [outL, outR] = [a.map((v) => v * l), b.map((v) => v * r)];
    if (echo) {
      const step = Math.round(echo[0] * beat * RATE);
      for (let n = 1, loud = echo[1]; n < 6; n++, loud *= echo[1]) {
        const [to, from] = n % 2 ? [outR, a] : [outL, b];
        for (let k = step * n; k < FRAMES; k++) to[k]! += from[k - step * n]! * loud * 0.8;
      }
    }
    for (let k = 0; k < FRAMES; k++) {
      const under = 1 - duck * dip[k]!;
      left[k]! += outL[k]! * under;
      right[k]! += outR[k]! * under;
      sendL[k]! += outL[k]! * send * under;
      sendR[k]! += outR[k]! * send * under;
    }
  });
  const at = (name: string): string => join(setup.work, name);
  await save(at('dry.wav'), left, right);
  await save(at('send.wav'), sendL, sendR);
  await save(at('hall.wav'), hall(1.9, 11), hall(1.9, 12));
  // The last second fades, so that the ending never breaks off.
  await run('ffmpeg', ['-v', 'error', '-y', '-i', at('dry.wav'), '-i', at('send.wav'), '-i', at('hall.wav'), '-filter_complex',
    `[1][2]afir=gtype=none[wet];[0][wet]amix=normalize=0,atrim=0:${SPAN},highpass=32,acompressor=threshold=-16dB:ratio=2:attack=30:release=140:makeup=1,afade=out:st=${SPAN - 1.2}:d=1.2`,
    '-c:a', 'pcm_f32le', at('mixed.wav')]);
  const gain = -14 - (await loudness(at('mixed.wav')));
  const finish = `volume=${gain}dB,alimiter=limit=0.84:attack=3:release=80:level=0,apad=whole_dur=${SPAN},atrim=0:${SPAN}`;
  await run('ffmpeg', ['-v', 'error', '-y', '-i', at('mixed.wav'), '-af', finish, '-ar', '48000', '-c:a', 'pcm_s24le', `${out}.wav`]);
  await run('ffmpeg', ['-v', 'error', '-y', '-i', `${out}.wav`, '-b:a', '320k', '-map_metadata', '-1', `${out}.mp3`]);
}
