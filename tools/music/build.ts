/**
 * Plays the music in pieces.ts and saves it in public/music/. Needs ffmpeg and fluidsynth. See README.md.
 *
 *   node tools/music/build.ts <the .sf3 file with the instruments>
 */
import { execFileSync } from 'node:child_process';
import { mkdir, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { RATE, dice, filter } from '../sound/dsp.ts';
import { midiFile, notesOf } from './midi.ts';
import { PIECES } from './pieces.ts';

const ROOT = join(import.meta.dirname, '../..');
const OUT = join(ROOT, 'public/music');
/** Seconds that the last notes and the hall may ring on after a section's last bar. */
const TAIL = 5;
/** Seconds the hall takes to go quiet. */
const HALL = 2.6;

const bank = process.argv[2];
if (!bank) throw new Error('Say where the instruments are: node tools/music/build.ts <file.sf3>');
const work = join(tmpdir(), `music-${process.pid}`);
await mkdir(work, { recursive: true });
await mkdir(OUT, { recursive: true });
const ffmpeg = (...args: string[]): void => void execFileSync('ffmpeg', ['-v', 'error', '-y', ...args]);

/** What a clap would sound like in the hall: soft noise that dies away, different in each ear. */
async function hall(): Promise<string> {
  const n = Math.round(HALL * RATE);
  const ears = [1, 2].map((seed) => {
    const random = dice(seed * 77);
    const raw = Float32Array.from({ length: n }, (_, i) => {
      const t = i / RATE;
      return t < 0.022 ? 0 : (random() * 2 - 1) * Math.exp((-6.9 * t) / HALL) * Math.min(1, (t - 0.022) / 0.04);
    });
    return filter(filter(raw, 'low', 3000), 'high', 180);
  });
  const energy = Math.sqrt(ears[0]!.reduce((s, v) => s + v * v, 0));
  const both = new Float32Array(n * 2);
  ears.forEach((ear, e) => ear.forEach((v, i) => { both[i * 2 + e] = v / energy; }));
  const file = join(work, 'hall.wav');
  await writeFile(join(work, 'hall.f32'), new Uint8Array(both.buffer));
  ffmpeg('-f', 'f32le', '-ar', `${RATE}`, '-ac', '2', '-i', join(work, 'hall.f32'), '-c:a', 'pcm_f32le', file);
  return file;
}
const room = await hall();

function loudness(file: string): number {
  const args = ['-hide_banner', '-nostats', '-i', file, '-af', 'ebur128', '-f', 'null', '-'];
  const text = execFileSync('sh', ['-c', 'ffmpeg "$@" 2>&1', 'sh', ...args], { encoding: 'utf8' });
  // It reports as it goes along. The last one is for the whole file.
  return Number([...text.matchAll(/I:\s+(-?[\d.]+) LUFS/g)].at(-1)![1]);
}

const list: Record<string, Record<string, number>> = {};
let seed = 1;
for (const [name, piece] of Object.entries(PIECES)) {
  list[name] = {};
  const played: { part: string; file: string; length: number }[] = [];
  for (const [part, section] of Object.entries(piece.sections)) {
    const base = join(work, `${name}-${part}`);
    const length = (section.chords.length * 4 * 60) / piece.tempo;
    await writeFile(`${base}.mid`, midiFile(notesOf(piece, section, seed++), piece));
    execFileSync('fluidsynth', ['-ni', '-q', '-R', '0', '-C', '0', '-g', '0.5', '-r', `${RATE}`, '-O', 'float', '-T', 'wav', '-F', `${base}.dry.wav`, bank, `${base}.mid`], { stdio: 'ignore' });
    const total = length + TAIL;
    // Below 70 Hz a small speaker only rattles. The edge comes off the top, so that birds and crossings stay clear.
    ffmpeg('-i', `${base}.dry.wav`, '-i', room, '-filter_complex',
      `[0]apad=whole_dur=${total + 1},highpass=70,equalizer=f=3000:t=q:w=0.8:g=-3,lowpass=9000,asplit[dry][send];[send][1]afir=gtype=none[wet];[dry][wet]amix=weights=1 0.32:normalize=0,atrim=0:${total},afade=out:st=${total - 1.5}:d=1.5`,
      '-c:a', 'pcm_f32le', `${base}.wav`);
    played.push({ part, file: `${base}.wav`, length });
  }
  // One level for the whole piece, so that its quiet parts stay quieter.
  const gain = -20 - Math.max(...played.map(({ file }) => loudness(file)));
  for (const { part, file, length } of played) {
    const out = join(OUT, `${name}-${part}.mp3`);
    ffmpeg('-i', file, '-af', `volume=${gain}dB,alimiter=limit=0.8:level=0`, '-ar', '32000', '-c:a', 'libmp3lame', '-q:a', '6', '-map_metadata', '-1', out);
    list[name]![part] = Number(length.toFixed(4));
    console.log(`${name}-${part}`.padEnd(15), `${length.toFixed(1)} s`, `${((await stat(out)).size / 1024).toFixed(0)} KB`);
  }
}
await writeFile(join(ROOT, 'src/modules/music/files.json'), `${JSON.stringify(list, null, 1)}\n`);
await rm(work, { recursive: true });
