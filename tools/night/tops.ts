/**
 * Finds the highest point of every tall building, for the red lamps that warn aircraft, and the
 * rim of the SkyPark on Marina Bay Sands, for the line of light round it:
 * node tools/night/tops.ts. Run it after towers have changed.
 */
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { tileOrigin } from '../../src/world/grid.ts';
import { unpackTile } from '../../src/world/tilefile.ts';

const TILES = 'public/tiles/buildings';
const OUT = 'src/modules/night/tops.json';
const RIM_OUT = 'src/modules/night/skypark.json';
/** Height in metres above the sea from which a building has a lamp. */
const TALL = 150;
/** One lamp for all points this close together. */
const APART = 48;

const points: [number, number, number][] = [];
for (const file of await readdir(TILES)) {
  if (!file.endsWith('.tile')) continue;
  const bytes = await readFile(`${TILES}/${file}`);
  const tile = await unpackTile(new Uint8Array(bytes).buffer);
  const o = tileOrigin(tile.tx, tile.ty);
  for (const { position: p, shadowOnly } of tile.meshes ?? []) {
    if (shadowOnly) continue;
    for (let i = 0; i < p.length; i += 3) if (p[i + 1]! > TALL) points.push([p[i]! + o.x, p[i + 1]!, p[i + 2]! + o.z]);
  }
}
points.sort((a, b) => b[1] - a[1]);
const tops: number[][] = [];
for (const p of points) if (tops.every((q) => Math.hypot(q[0]! - p[0], q[2]! - p[2]) > APART)) tops.push(p.map((v) => Math.round(v * 10) / 10));
await writeFile(OUT, `[\n${tops.map((t) => `  ${JSON.stringify(t)}`).join(',\n')}\n]\n`);
console.log(`${tops.length} lamps on tall buildings`);

// The rim is the lower edge of the pale lip round the deck, which has a point every few metres.
const RIM = 201.7;
const rim: number[][] = [];
for (const [x, y, z] of points) {
  if (x < 960 || x > 1200 || z < 180 || z > 600 || Math.abs(y - RIM) > 0.05) continue;
  if (rim.every(([a, , b]) => Math.hypot(a! - x, b! - z) > 2.5)) rim.push([x, y, z].map((v) => Math.round(v * 10) / 10));
}
await writeFile(RIM_OUT, `[\n${rim.map((t) => `  ${JSON.stringify(t)}`).join(',\n')}\n]\n`);
console.log(`${rim.length} lamps round the SkyPark`);
