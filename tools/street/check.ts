/**
 * Rides the middle of every road and path, and lists street objects, bridge columns and
 * station walls in the way.
 * Run after build.ts. Fails if a road is blocked, or a path has no room beside
 * the object.
 */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { BlockerIndex } from '../../src/world/blockers.ts';
import { tileOrigin } from '../../src/world/grid.ts';
import { GroundIndex } from '../../src/world/ground.ts';
import { unpackTile, type LayerIndex, type Tile } from '../../src/world/tilefile.ts';
import { ROOT } from './city.ts';

/** Half the width a bike needs, in metres. */
const BIKE = 0.35;
/** Paths that lead to a station end at its wall, with the bike this far away. */
const DOORSTEP = 0.6;

async function load(layer: string): Promise<Tile[]> {
  const folder = join(ROOT, 'public/tiles', layer);
  const { tiles } = JSON.parse(await readFile(join(folder, 'index.json'), 'utf8')) as LayerIndex;
  return Promise.all(tiles.map(async (id) => unpackTile(new Uint8Array(await readFile(join(folder, `${id}.tile`))).buffer)));
}

const blockers = new BlockerIndex();
const ground = new GroundIndex();
const stations = new BlockerIndex();
for (const tile of await load('street')) blockers.add(tile);
for (const tile of await load('transit')) stations.add(tile);
const tiles = await load('ground');
for (const tile of tiles) ground.add(tile);

const inWay = (x: number, z: number, y: number, room: number, atEnd: boolean): boolean =>
  [...blockers.near(x, z, room + 0.5), ...(atEnd ? [] : stations.near(x, z, room + 0.5))].some((b) => {
    if (b.kind === 'ring' || b.top < y + 0.25 || b.bottom > y + 1.7) return false;
    if (b.kind === 'circle') return Math.hypot(b.x - x, b.z - z) < b.radius + room;
    const [dx, dz] = [b.bx - b.ax, b.bz - b.az];
    const t = Math.max(0, Math.min(1, ((x - b.ax) * dx + (z - b.az) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(b.ax + dx * t - x, b.az + dz * t - z) < room;
  });

let metres = 0;
const stuck: string[] = [];
let tight = 0;
for (const tile of tiles) {
  const o = tileOrigin(tile.tx, tile.ty);
  for (const { points: p, kind, name, class: c } of (tile.data?.lines ?? []) as { points: number[]; kind: string; class: string; name?: string }[]) {
    if (kind === 'steps') continue;
    let was = false;
    for (let i = 3; i < p.length; i += 3) {
      const [dx, dz] = [p[i]! - p[i - 3]!, p[i + 2]! - p[i - 1]!];
      const length = Math.hypot(dx, dz);
      metres += length;
      for (let d = 0; d < length; d += 0.25) {
        const t = d / length;
        const [x, z] = [p[i - 3]! + dx * t + o.x, p[i - 1]! + dz * t + o.z];
        const y = ground.groundAt(x, z, p[i - 2]! + (p[i + 1]! - p[i - 2]!) * t + 0.3)?.height ?? 3;
        const atEnd = (i === 3 && d < DOORSTEP) || (i + 3 >= p.length && length - d < DOORSTEP);
        if (!inWay(x, z, y, BIKE, atEnd)) {
          was = false;
          continue;
        }
        if (was) continue;
        was = true;
        // Is there a way past, within 1.2 m to either side?
        const [nx, nz] = [-dz / length, dx / length];
        const past = [0.6, 0.9, 1.2, -0.6, -0.9, -1.2].some((s) => !inWay(x + nx * s, z + nz * s, y, BIKE, atEnd));
        if (past && kind !== 'road') tight++;
        else stuck.push(`${kind}/${c} ${name ?? ''} at ${(x).toFixed(1)}, ${(z).toFixed(1)}`);
      }
    }
  }
}
console.log(`${(metres / 1000).toFixed(0)} km of roads and paths: ${stuck.length} blocked, ${tight} with an object to ride around`);
for (const s of stuck.slice(0, 20)) console.log(`  ${s}`);
if (stuck.length) process.exitCode = 1;
