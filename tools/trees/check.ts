/**
 * Checks every planted tree against the built ground tiles:
 *
 *   node tools/trees/check.ts
 *
 * Reports trunks that a bike on the middle of any road or path would hit, trunks
 * on a road, in water or under a bridge (unless placed by hand, with room above),
 * trunks that touch something in another layer, and anything planted in a clearing.
 */
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import type { Blocker } from '../../src/core/module.ts';
import { BlockerIndex } from '../../src/world/blockers.ts';
import { svy21ToWgs84, tileOrigin, worldToSvy21 } from '../../src/world/grid.ts';
import { GroundIndex } from '../../src/world/ground.ts';
import { unpackTile, type Tile } from '../../src/world/tilefile.ts';
import type { Line } from './plant.ts';
import { readRequests } from './requests.ts';

/** Half a handlebar, and a little to spare. */
const BIKE = 0.45;
const root = join(import.meta.dirname, '../../public/tiles');
const read = async (layer: string): Promise<Tile[]> => {
  const files = (await readdir(join(root, layer))).filter((f) => f.endsWith('.tile'));
  return Promise.all(files.map(async (f) => unpackTile(new Uint8Array(await readFile(join(root, layer, f))).buffer)));
};

const others = (await readdir(root)).filter((name) => !['ground', 'trees', 'massing'].includes(name));
const [groundTiles, treeTiles, ...otherTiles] = await Promise.all(['ground', 'trees', ...others].map(read)) as [Tile[], Tile[], ...Tile[][]];
const ground = new GroundIndex();
const trunks = new BlockerIndex();
groundTiles.forEach((t) => ground.add(t));
treeTiles.forEach((t) => trunks.add(t));
const things = new BlockerIndex();
for (const t of otherTiles.flat()) {
  things.add(t);
  ground.add(t);
}

/** Whether a point is inside a ring of x, z pairs. */
const inside = (x: number, z: number, ring: ArrayLike<number>): boolean => {
  let odd = false;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const [ax, az, bx, bz] = [ring[j]!, ring[j + 1]!, ring[i]!, ring[i + 1]!];
    if (az > z !== bz > z && x < ax + ((z - az) / (bz - az)) * (bx - ax)) odd = !odd;
  }
  return odd;
};
const toSegment = (x: number, z: number, ax: number, az: number, bx: number, bz: number): number => {
  const [dx, dz] = [bx - ax, bz - az];
  const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
};
/** Distance to a shape, 0 inside it. */
const toShape = (x: number, z: number, b: Blocker): number => {
  if (b.kind === 'circle') return Math.max(0, Math.hypot(x - b.x, z - b.z) - b.radius);
  if (b.kind === 'wall') return toSegment(x, z, b.ax, b.az, b.bx, b.bz);
  if (inside(x, z, b.points)) return 0;
  let least = Infinity;
  for (let i = 0, j = b.points.length - 2; i < b.points.length; j = i, i += 2) {
    least = Math.min(least, toSegment(x, z, b.points[j]!, b.points[j + 1]!, b.points[i]!, b.points[i + 1]!));
  }
  return least;
};
const { clearings, placed } = readRequests(join(import.meta.dirname, '../..'));

/** How far above the ground a trunk was asked to stand. */
const raised = placed.filter((p) => p.lift > 0);
const liftAt = (x: number, z: number): number => raised.find((p) => Math.hypot(p.x - x, p.z - z) < 0.05)?.lift ?? 0;

const where = (x: number, z: number): string => {
  const { e, n } = worldToSvy21(x, z);
  const { lat, lon } = svy21ToWgs84(e, n);
  return `${lat.toFixed(5)},${lon.toFixed(5)}`;
};
const problems: string[] = [];
let trees = 0;
for (const t of treeTiles) {
  const o = tileOrigin(t.tx, t.ty);
  for (const { model, transform: p } of t.instances ?? []) {
    for (let i = 0; i < p.length; i += 5) {
      const [x, z] = [o.x + p[i]!, o.z + p[i + 2]!];
      if (clearings.some((k) => k.mappedToo && inside(x, z, k.ring)) && !placed.some((p) => Math.hypot(p.x - x, p.z - z) < 0.1)) problems.push(`${model} in a clearing at ${where(x, z)}`);
    }
  }
  const c = t.blockers?.circles ?? [];
  for (let i = 0; i < c.length; i += 5) {
    trees++;
    const [x, z] = [o.x + c[i]!, o.z + c[i + 1]!];
    const below = ground.groundAt(x, z, -Infinity);
    const above = ground.groundAt(x, z, Infinity);
    if (!below || below.surface.name === 'road' || !below.surface.rideable) problems.push(`trunk on ${below?.surface.name ?? 'nothing'} at ${where(x, z)}`);
    else if (above?.deck && !(above.height - below.height > 4 && placed.some((p) => Math.hypot(p.x - x, p.z - z) < 0.1))) problems.push(`trunk under a bridge at ${where(x, z)}`);
    else if (Math.abs(below.height + liftAt(x, z) - (c[i + 3]! + 0.5)) > 0.1) problems.push(`trunk off the ground at ${where(x, z)}`);
    const [radius, foot] = [c[i + 2]!, c[i + 3]!];
    if (things.near(x, z, 3).some((b) => b.bottom < foot + 3 && b.top > foot + 0.6 && toShape(x, z, b) < radius + 0.3)) problems.push(`trunk touches something at ${where(x, z)}`);
  }
}

let metres = 0;
for (const t of groundTiles) {
  const o = tileOrigin(t.tx, t.ty);
  for (const line of (t.data?.lines ?? []) as Line[]) {
    const p = line.points;
    let clear = true;
    for (let i = 0; i + 5 < p.length && clear; i += 3) {
      const [ax, ay, az, bx, by, bz] = p.slice(i, i + 6) as [number, number, number, number, number, number];
      const length = Math.hypot(bx - ax, bz - az);
      metres += length;
      for (let d = 0; d < length && clear; d += 0.5) {
        const f = d / length;
        const [x, y, z] = [o.x + ax + (bx - ax) * f, ay + (by - ay) * f, o.z + az + (bz - az) * f];
        const hit = trunks.near(x, z, 2).find((b: Blocker) =>
          b.kind === 'circle' && b.bottom < y + 1.6 && b.top > y + 0.3 && Math.hypot(b.x - x, b.z - z) < b.radius + BIKE);
        if (!hit) continue;
        clear = false;
        problems.push(`trunk in the way on ${line.kind} ${line.name ?? line.class} at ${where(x, z)}`);
      }
    }
  }
}
console.log(`${trees} trunks beside ${(metres / 1000).toFixed(0)} km of roads and paths: ${problems.length} problems`);
for (const p of problems.slice(0, 20)) console.log(`  ${p}`);
process.exitCode = problems.length ? 1 : 0;
