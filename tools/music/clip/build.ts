/**
 * Plays the music for the launch clip. Needs ffmpeg and fluidsynth. See ../README.md.
 *
 *   node tools/music/clip/build.ts <instruments.sf3> <folder with Sonic Pi's samples> <where to save> [name]
 */
import { mkdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mix } from './band.ts';
import { loadDrums } from './drums.ts';
import { market } from './market.ts';
import { skyline } from './skyline.ts';

const [bank, samples, out, only] = process.argv.slice(2);
if (!bank || !samples || !out) throw new Error('Usage: node tools/music/clip/build.ts <instruments.sf3> <samples> <out> [name]');
const drums = await loadDrums(samples);
await mkdir(out, { recursive: true });
for (const [name, { tracks, kicks }] of Object.entries({ skyline, market })) {
  if (only && only !== name) continue;
  const work = join(tmpdir(), `clip-${process.pid}-${name}`);
  await mkdir(work, { recursive: true });
  await mix(tracks(drums), { bank, work, tempo: 128, kicks }, join(out, name));
  await rm(work, { recursive: true });
  console.log(`${name} is ready`);
}
