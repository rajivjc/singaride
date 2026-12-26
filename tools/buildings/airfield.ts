/**
 * Works out where the security fence of Changi Airport's airfield runs, so that nobody can ride
 * onto it over the grass. The real line is not on the map. Here it keeps a fixed distance from
 * the roads and paths that the app has, and stops where a building or water does its work.
 *
 *   node tools/buildings/airfield.ts
 *
 * Writes data/fences/changi-airport.json, which landmarks/changi-fence.ts draws. Run it again
 * when the ground there changes, and build the buildings before it and after it.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { BlockerIndex } from '../../src/world/blockers.ts';
import { parseTileId, svy21ToWorld, tileOrigin, worldToSvy21 } from '../../src/world/grid.ts';
import { GroundIndex } from '../../src/world/ground.ts';
import { unpackTile, type LayerIndex } from '../../src/world/tilefile.ts';
import { contains, type P, type Ring } from './shape.ts';

const root = join(import.meta.dirname, '../..');
/** Everything the fence may enclose, in SVY21 metres, drawn by hand well outside the airfield. Roads inside it keep their room. */
const AREA: P[] = [
  [44110, 40660], [44190, 41050], [44500, 41080], [44900, 41050], [45000, 40960], [45350, 40990], [45560, 41080], [45680, 41160], [46060, 41170],
  [46150, 40960], [46280, 40840], [46520, 40870], [46640, 40660], [46900, 40100], [46900, 35000], [44800, 35000], [44300, 35550], [43830, 35650],
  [43790, 35900], [43800, 36250], [43830, 37500], [43960, 37880], [44300, 38600], [44430, 39250], [44480, 39700], [44480, 39980], [44200, 40030],
];
const CELL = 4;
/** Metres from the middle of a road or path to the fence. */
const ROOM = 26;
/** Smaller pieces of airfield or of public ground are not worth a fence. */
const [LEAST_PUBLIC, LEAST_CLOSED] = [6000, 80000];

interface Line { level: number; width: number; points: number[] }

const area = AREA.map(([e, n]): P => { const { x, z } = svy21ToWorld(e, n); return [x, z]; });
const [x0, z0] = [Math.min(...area.map((p) => p[0])) - 80, Math.min(...area.map((p) => p[1])) - 80];
const wide = Math.ceil((Math.max(...area.map((p) => p[0])) + 80 - x0) / CELL);
const deep = Math.ceil((Math.max(...area.map((p) => p[1])) + 80 - z0) / CELL);
const middle = (k: number): P => [x0 + ((k % wide) + 0.5) * CELL, z0 + (Math.floor(k / wide) + 0.5) * CELL];

const land = new GroundIndex();
const things = new BlockerIndex();
const open = new Uint8Array(wide * deep);
for (const id of (JSON.parse(readFileSync(join(root, 'public/tiles/ground/index.json'), 'utf8')) as LayerIndex).tiles) {
  const { tx, ty } = parseTileId(id);
  const o = tileOrigin(tx, ty);
  if (o.x > x0 + wide * CELL || o.x + 256 < x0 || o.z > z0 + deep * CELL || o.z + 256 < z0) continue;
  for (const layer of ['ground', 'buildings']) {
    const path = join(root, 'public/tiles', layer, `${id}.tile`);
    if (!existsSync(path)) continue;
    const tile = await unpackTile(new Uint8Array(await readFile(path)).buffer);
    if (layer === 'buildings') { things.add(tile); continue; }
    land.add(tile);
    for (const { points: p, level } of (tile.data?.lines ?? []) as Line[]) {
      if (level < 0) continue;
      for (let i = 0; i + 5 < p.length; i += 3) {
        const [ax, az, bx, bz] = [o.x + p[i]!, o.z + p[i + 2]!, o.x + p[i + 3]!, o.z + p[i + 5]!];
        const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / CELL));
        for (let s = 0; s <= steps; s++) {
          const [cx, cz] = [(ax + ((bx - ax) * s) / steps - x0) / CELL, (az + ((bz - az) * s) / steps - z0) / CELL];
          const r = ROOM / CELL;
          for (let j = Math.max(0, Math.floor(cz - r)); j < Math.min(deep, cz + r); j++) for (let k = Math.max(0, Math.floor(cx - r)); k < Math.min(wide, cx + r); k++) {
            if (Math.hypot(k + 0.5 - cx, j + 0.5 - cz) < r) open[j * wide + k] = 1;
          }
        }
      }
    }
  }
}
for (let k = 0; k < open.length; k++) if (!contains(area as Ring, ...middle(k))) open[k] = 1;

/** Turns small patches of one kind into the other. */
function clean(kind: number): void {
  const seen = new Uint8Array(open.length);
  for (let start = 0; start < open.length; start++) {
    if (seen[start] || open[start] !== kind) continue;
    const patch = [start];
    seen[start] = 1;
    for (let i = 0; i < patch.length; i++) {
      const k = patch[i]!;
      const x = k % wide;
      for (const [near, ok] of [[k - 1, x > 0], [k + 1, x < wide - 1], [k - wide, k >= wide], [k + wide, k + wide < open.length]] as [number, boolean][]) {
        if (ok && !seen[near] && open[near] === kind) { seen[near] = 1; patch.push(near); }
      }
    }
    if (patch.length * CELL * CELL < (kind ? LEAST_PUBLIC : LEAST_CLOSED)) for (const k of patch) open[k] = 1 - kind;
  }
}
clean(1);
clean(0);

// Walk round every patch with the airfield on the right.
const next = new Map<string, P[]>();
const add = (a: P, b: P): void => void next.set(a.join(), [...(next.get(a.join()) ?? []), b]);
for (let j = 1; j < deep - 1; j++) for (let i = 1; i < wide - 1; i++) {
  if (open[j * wide + i]) continue;
  if (open[(j - 1) * wide + i]) add([i, j], [i + 1, j]);
  if (open[j * wide + i + 1]) add([i + 1, j], [i + 1, j + 1]);
  if (open[(j + 1) * wide + i]) add([i + 1, j + 1], [i, j + 1]);
  if (open[j * wide + i - 1]) add([i, j + 1], [i, j]);
}
const rings: P[][] = [];
for (const [from, ends] of next) while (ends.length) {
  const ring: P[] = [from.split(',').map(Number) as P];
  let at = ends.pop()!;
  while (at.join() !== from) { ring.push(at); at = next.get(at.join())!.pop()!; }
  rings.push(ring.map(([i, j]): P => [x0 + i * CELL, z0 + j * CELL]));
}

/** Leaves out points that are near the line between their neighbours. */
function simple(line: P[], near: number): P[] {
  const [a, b] = [line[0]!, line[line.length - 1]!];
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  let [far, at] = [near, 0];
  for (let i = 1; i < line.length - 1; i++) {
    const d = Math.abs((line[i]![0] - a[0]) * (b[1] - a[1]) - (line[i]![1] - a[1]) * (b[0] - a[0])) / long;
    if (d > far) [far, at] = [d, i];
  }
  return at ? [...simple(line.slice(0, at + 1), near).slice(0, -1), ...simple(line.slice(at), near)] : [a, b];
}

/** Whether a fence is needed here: not in a building, and not on water. */
const needed = (x: number, z: number): boolean => land.groundAt(x, z, -Infinity)?.surface.rideable === true &&
  !things.near(x, z, 0.5).some((b) => b.kind === 'ring' && b.top - b.bottom > 2 && contains(Array.from({ length: b.points.length / 2 }, (_, i): P => [b.points[i * 2]!, b.points[i * 2 + 1]!]), x, z));

const lines: number[][] = [];
let metres = 0;
const keep = (line: P[]): void => {
  if (line.length < 2) return;
  lines.push(line.flatMap(([x, z]) => { const { e, n } = worldToSvy21(x, z); return [Math.round(e * 10) / 10, Math.round(n * 10) / 10]; }));
  for (let i = 1; i < line.length; i++) metres += Math.hypot(line[i]![0] - line[i - 1]![0], line[i]![1] - line[i - 1]![1]);
};
for (const ring of rings) {
  const half = Math.floor(ring.length / 2);
  const round = [...simple(ring.slice(0, half + 1), 7).slice(0, -1), ...simple([...ring.slice(half), ring[0]!], 7)];
  let line: P[] = [];
  for (let i = 0; i + 1 < round.length; i++) {
    const [a, b] = [round[i]!, round[i + 1]!];
    const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2));
    const at = (k: number): P => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n];
    for (let k = 0; k < n; k++) {
      if (![k, k + 0.5, k + 1].some((d) => needed(...at(d)))) { keep(line); line = []; continue; }
      if (!line.length) line = [at(k)];
      // One long piece as far as it goes straight on.
      if (k > 0 && line.length > 1) line.pop();
      line.push(at(k + 1));
    }
  }
  keep(line);
}
mkdirSync(join(root, 'data/fences'), { recursive: true });
writeFileSync(join(root, 'data/fences/changi-airport.json'), `[\n${lines.map((l) => `  ${JSON.stringify(l)}`).join(',\n')}\n]\n`);
console.log(`${lines.length} pieces of fence, ${(metres / 1000).toFixed(1)} km`);
