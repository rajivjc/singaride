/**
 * Makes everything in public/sound/. Needs ffmpeg. See README.md.
 *
 *   node tools/sound/build.ts                       the generated sounds
 *   node tools/sound/build.ts --recordings <folder> also cut the recorded loops
 */
import { execFileSync } from 'node:child_process';
import { mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { animals } from './animals.ts';
import { birds } from './birds.ts';
import { bumboat, bus, car, cicadas, lapping, leaves, moments, motorbike } from './city.ts';
import { RATE, add, filter, joined, level, loopFrom, type Samples } from './dsp.ts';

const ROOT = join(import.meta.dirname, '../..');
const OUT = join(ROOT, 'public/sound');
const LIST = join(ROOT, 'src/modules/sound/files.json');
/** Silence round each call, because a decoder may shift a file by a few hundredths of a second. */
const GAP = 0.12;
/** Extra sound at both ends of a loop, for the same reason. */
const MARGIN = 0.15;

interface List { loops: Record<string, { length: number }>; calls: Record<string, [start: number, length: number]> }

const flag = process.argv.indexOf('--recordings');
const recordings = flag > 0 ? process.argv[flag + 1]! : null;
const work = join(tmpdir(), `sound-${process.pid}`);
await mkdir(work, { recursive: true });
await mkdir(OUT, { recursive: true });

async function save(name: string, x: Samples, rate: number, bits: string[]): Promise<void> {
  const raw = join(work, `${name}.f32`);
  await writeFile(raw, new Uint8Array(x.buffer, x.byteOffset, x.byteLength));
  const file = join(OUT, `${name}.mp3`);
  // MP3 because every browser reads it.
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', `${RATE}`, '-ac', '1', '-i', raw, '-ar', `${rate}`, '-c:a', 'libmp3lame', ...bits, '-map_metadata', '-1', file]);
  console.log(`${name.padEnd(10)} ${(x.length / RATE).toFixed(1).padStart(5)} s ${((await stat(file)).size / 1024).toFixed(0).padStart(4)} KB`);
}

const list: List = await readFile(LIST, 'utf8').then((t) => JSON.parse(t) as List, () => ({ loops: {}, calls: {} }));

async function loop(name: string, x: Samples, rate: number, kbps: number): Promise<void> {
  const m = Math.round(MARGIN * RATE);
  const padded = new Float32Array(x.length + 2 * m);
  for (let i = 0; i < padded.length; i++) padded[i] = x[(((i - m) % x.length) + x.length) % x.length]!;
  await save(name, padded, rate, ['-b:a', `${kbps}k`]);
  list.loops[name] = { length: x.length / RATE };
}

await loop('cicadas', cicadas(), 32000, 56);
await loop('leaves', leaves(), 32000, 40);
await loop('water', lapping(), 22050, 32);
await loop('car', car(), 22050, 32);
await loop('bus', bus(), 22050, 32);
await loop('motorbike', motorbike(), 22050, 32);
await loop('bumboat', bumboat(), 22050, 32);

/** Cuts from `from` to `to`, in seconds. */
const stretch = (x: Samples, from: number, to: number): Samples => x.slice(Math.round(from * RATE), Math.round(to * RATE));

if (recordings) {
  const read = (file: string): Samples => {
    const bytes = execFileSync('ffmpeg', ['-v', 'error', '-i', join(recordings, file), '-ac', '1', '-ar', `${RATE}`, '-f', 'f32le', '-'], { maxBuffer: 2 ** 29 });
    return new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length));
  };
  // Two stretches without a horn, which would give the repeat away, joined in the middle.
  const street = read('city.ogg');
  await loop('city', level(joined(stretch(street, 7.6, 15.2), stretch(street, 16.7, 24.4), 1), 0.1), 22050, 40);
  await loop('chatter', level(loopFrom(read('coffee-shop.ogg'), 1.3, 15.2, 1.2), 0.1), 32000, 48);
  await loop('fountain', level(filter(loopFrom(read('stream.ogg'), 30, 8, 1), 'high', 180, 0.7, true), 0.1), 32000, 48);
}

const calls: Record<string, () => Samples> = { ...birds, ...moments, ...animals };
/** Drops the silence at the end. */
const trim = (x: Samples): Samples => {
  let end = x.length;
  while (end > 1 && Math.abs(x[end - 1]!) < 0.002) end--;
  return x.slice(0, end);
};
const made = Object.entries(calls).map(([name, make]) => [name, trim(make())] as const);
const sheet = new Float32Array(Math.ceil(made.reduce((s, [, x]) => s + x.length + GAP * 2 * RATE, 0)));
let at = GAP;
list.calls = {};
for (const [name, x] of made) {
  add(sheet, x, at);
  list.calls[name] = [Number(at.toFixed(4)), Number((x.length / RATE).toFixed(4))];
  at += x.length / RATE + GAP * 2;
}
await save('calls', sheet, 32000, ['-q:a', '6']);
await writeFile(LIST, `${JSON.stringify(list, null, 1)}\n`);
await rm(work, { recursive: true });
