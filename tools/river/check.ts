/**
 * Rides every mapped street and path past what tools/river has put down, and
 * lists the places where something stands in the way:
 *
 *     node tools/river/check.ts
 */
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import type { P } from '../../src/modules/river/pen.ts';
import { tileOrigin } from '../../src/world/grid.ts';
import { unpackTile } from '../../src/world/tilefile.ts';
import { ROOT, River, distance } from './ground.ts';

/** Half the width a bike needs. */
const BIKE = 0.35;
const STEP = 0.5;

interface Solid { a: P; b: P; r: number; y0: number; y1: number }

const river = new River();
await river.load();
const solids = new Map<string, Solid[]>();
const cell = (x: number, z: number): string => `${Math.floor(x / 8)},${Math.floor(z / 8)}`;
const add = (s: Solid): void => {
  const cells = new Set<string>();
  const n = Math.ceil(Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1])) + 1;
  for (let i = 0; i <= n; i++) {
    const [x, z] = [s.a[0] + ((s.b[0] - s.a[0]) * i) / n, s.a[1] + ((s.b[1] - s.a[1]) * i) / n];
    for (const dx of [-1, 1]) for (const dz of [-1, 1]) cells.add(cell(x + dx * (s.r + 1), z + dz * (s.r + 1)));
  }
  for (const c of cells) solids.set(c, [...(solids.get(c) ?? []), s]);
};
const folder = join(ROOT, 'public/tiles/river');
for (const file of await readdir(folder)) {
  if (!file.endsWith('.tile')) continue;
  const tile = await unpackTile(new Uint8Array(await readFile(join(folder, file))).buffer);
  const { x, z } = tileOrigin(tile.tx, tile.ty);
  const { walls = new Float32Array(), circles = new Float32Array() } = tile.blockers ?? {};
  for (let i = 0; i < walls.length; i += 6) {
    add({ a: [walls[i]! + x, walls[i + 1]! + z], b: [walls[i + 2]! + x, walls[i + 3]! + z], r: 0, y0: walls[i + 4]!, y1: walls[i + 5]! });
  }
  for (let i = 0; i < circles.length; i += 5) {
    const p: P = [circles[i]! + x, circles[i + 1]! + z];
    add({ a: p, b: p, r: circles[i + 2]!, y0: circles[i + 3]!, y1: circles[i + 4]! });
  }
}

let metres = 0;
let blocked = 0;
for (const line of river.lines) {
  if (line.level < 0) continue;
  let clear = true;
  for (let i = 0; i + 1 < line.points.length; i++) {
    const [p, q] = [line.points[i]!, line.points[i + 1]!];
    const l = Math.hypot(q[0] - p[0], q[2] - p[2]);
    metres += l;
    for (let s = 0; s < l; s += STEP) {
      const [x, y, z] = [0, 1, 2].map((k) => p[k]! + ((q[k]! - p[k]!) * s) / l) as [number, number, number];
      const hit = (solids.get(cell(x, z)) ?? []).find((w) => w.y1 > y + 0.3 && w.y0 < y + 1.6 && distance([x, z], w.a, w.b) < w.r + BIKE);
      if (hit && clear) {
        blocked++;
        console.log(`  ${line.kind} ${line.class} ${line.name ?? ''} level ${line.level} at ${x.toFixed(1)}, ${z.toFixed(1)}: ${hit.r ? 'post' : 'wall'} ${hit.y0.toFixed(1)} to ${hit.y1.toFixed(1)}`);
      }
      clear = !hit;
    }
  }
}
console.log(`${Math.round(metres / 1000)} km of streets and paths, ${blocked} places blocked by the river's own things`);
