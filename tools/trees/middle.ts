/**
 * Lays a clipped hedge along the middle strip of a road, where photos show one.
 *
 *   node tools/trees/middle.ts "Middle Road"            # list the strips there are
 *   node tools/trees/middle.ts "Middle Road" 1,2,4      # write a hedge on these
 *
 * Writes data/trees/placed/<street>-middle.json. The strips are found from the
 * drawn road, so run it again when the kerbs of that road have changed.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseTileId, tileOrigin, worldToSvy21 } from '../../src/world/grid.ts';
import { unpackTile, type LayerIndex } from '../../src/world/tilefile.ts';

const root = join(import.meta.dirname, '../..');
const ground = (file: string): string => join(root, 'public/tiles/ground', file);
/** Metres from the middle of one side's lanes in which to look for the strip. */
const REACH = 16;
const FINE = 0.1;
const CELL = 8;
/** A strip has a kerb on both sides, and leaves in between. */
const [NARROWEST, WIDEST] = [0.55, 4];
/** Wide strips have two rows. */
const TWO_ROWS = 1.75;
/** The model is this long. */
const LENGTH = 1.9;

interface Line { kind: string; level: number; oneway?: boolean; name?: string; points: number[] }
interface Spot { x: number; z: number; wide: number; dx: number; dz: number }

const [street, chosen] = process.argv.slice(2);
if (!street) throw new Error('Which street?');

const { tiles } = JSON.parse(readFileSync(ground('index.json'), 'utf8')) as LayerIndex;
const cells = new Map<string, number[][]>();
const lines: { a: [number, number]; b: [number, number] }[] = [];
for (const id of tiles) {
  const tile = await unpackTile(new Uint8Array(await readFile(ground(`${id}.tile`))).buffer);
  const { tx, ty } = parseTileId(id);
  const o = tileOrigin(tx, ty);
  for (const { kind, level, oneway, name, points: p } of (tile.data?.lines ?? []) as Line[]) {
    if (kind !== 'road' || level !== 0 || !oneway || name !== street) continue;
    for (let i = 0; i + 5 < p.length; i += 3) lines.push({ a: [p[i]! + o.x, p[i + 2]! + o.z], b: [p[i + 3]! + o.x, p[i + 5]! + o.z] });
  }
  for (const { material, position, index } of tile.meshes ?? []) {
    if (material !== 'road' || !index) continue;
    for (let i = 0; i < index.length; i += 3) {
      const corners = [0, 1, 2].flatMap((k) => [position[index[i + k]! * 3]! + o.x, position[index[i + k]! * 3 + 2]! + o.z]);
      const [xs, zs] = [0, 1].map((k) => [corners[k]!, corners[k + 2]!, corners[k + 4]!].map((v) => Math.floor(v / CELL)));
      for (let x = Math.min(...xs!); x <= Math.max(...xs!); x++) {
        for (let z = Math.min(...zs!); z <= Math.max(...zs!); z++) {
          const key = `${x},${z}`;
          cells.set(key, [...(cells.get(key) ?? []), corners]);
        }
      }
    }
  }
}
if (!lines.length) throw new Error(`No one-way sides of a road called ${street} on the map`);

const isRoad = (x: number, z: number): boolean => (cells.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) ?? []).some((c) => {
  const side = (i: number, j: number): number => (c[j]! - c[i]!) * (z - c[i + 1]!) - (c[j + 1]! - c[i + 1]!) * (x - c[i]!);
  const s = [side(0, 2), side(2, 4), side(4, 0)];
  return s.every((v) => v >= 0) || s.every((v) => v <= 0);
});

// Traffic keeps left, so the strip is on the right. One direction is enough to find it.
const [first] = lines;
const heading = [first!.b[0] - first!.a[0], first!.b[1] - first!.a[1]];
const along = lines
  .filter(({ a, b }) => (b[0] - a[0]) * heading[0]! + (b[1] - a[1]) * heading[1]! > 0)
  .sort((p, q) => (p.a[0] - q.a[0]) * heading[0]! + (p.a[1] - q.a[1]) * heading[1]!);
const strips: Spot[][] = [];
for (const { a, b } of along) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [dx, dz] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
  for (let t = 0; t < length; t += 0.5) {
    const [x, z] = [a[0] + dx * t, a[1] + dz * t];
    let from = -1;
    for (let d = 1; d < REACH; d += FINE) {
      const road = isRoad(x - dz * d, z + dx * d);
      if (!road && from < 0) from = d;
      if (!road || from < 0) continue;
      const wide = d - from;
      if (wide >= NARROWEST && wide <= WIDEST) {
        const spot = { x: x - (dz * (from + d)) / 2, z: z + (dx * (from + d)) / 2, wide, dx, dz };
        const last = strips.at(-1)?.at(-1);
        if (last && Math.hypot(spot.x - last.x, spot.z - last.z) < 3) strips.at(-1)!.push(spot);
        else strips.push([spot]);
        break;
      }
      from = -1;
    }
  }
}
const long = strips.filter((s) => s.length > 20);
const svy = ({ x, z }: { x: number; z: number }): [number, number] => {
  const { e, n } = worldToSvy21(x, z);
  return [Math.round(e * 10) / 10, Math.round(n * 10) / 10];
};
long.forEach((s, i) => {
  const wide = s.map((p) => p.wide);
  console.log(`${i + 1}: ${svy(s[0]!).join(', ')} to ${svy(s.at(-1)!).join(', ')}, ${s.length / 2} m long, ${Math.min(...wide).toFixed(1)} to ${Math.max(...wide).toFixed(1)} m wide`);
});

if (chosen) {
  /** Plants that point the same way, by compass direction. */
  const rows = new Map<number, [number, number][]>();
  for (const k of chosen.split(',')) {
    const strip = long[Number(k) - 1];
    if (!strip) throw new Error(`There is no strip ${k}`);
    // The ends stay low, so that drivers can see past them.
    let last: Spot | undefined;
    for (const p of strip.slice(4, -4)) {
      if (last && Math.hypot(p.x - last.x, p.z - last.z) < LENGTH) continue;
      last = p;
      const compass = Math.round((Math.atan2(p.dx, -p.dz) * 180) / Math.PI);
      const list = rows.get(compass) ?? [];
      rows.set(compass, list);
      for (const off of p.wide > TWO_ROWS ? [-0.42, 0.42] : [0]) list.push(svy({ x: p.x - p.dz * off, z: p.z + p.dx * off }));
    }
  }
  const folder = join(root, 'data/trees/placed');
  mkdirSync(folder, { recursive: true });
  const file = `${street.toLowerCase().replace(/[^a-z]+/g, '-')}-middle.json`;
  const entries = [...rows].map(([compass, at]) => JSON.stringify({ name: `Hedge in the middle of ${street}`, kind: 'hedge', heading: compass, at }));
  writeFileSync(join(folder, file), `[\n${entries.join(',\n')}\n]\n`);
  console.log(`${[...rows.values()].flat().length} pieces of hedge in data/trees/placed/${file}`);
}
