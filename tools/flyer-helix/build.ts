/**
 * Writes the `flyer-helix` tiles: the Helix deck, its railings, the pit straight
 * and everything else here that a bike rides on or runs into. The app draws the
 * models itself, from the same numbers in src/modules/flyer-helix/places.ts.
 *
 *     node tools/flyer-helix/build.ts
 */
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ShapeUtils, Vector2 } from 'three';
import { inset } from '../../src/modules/flyer-helix/draw.ts';
import { COLUMNS, TERMINAL_WALL } from '../../src/modules/flyer-helix/flyer.ts';
import { railRuns } from '../../src/modules/flyer-helix/helix.ts';
import { SLOPE, TOWERS, wallRuns } from '../../src/modules/flyer-helix/pit.ts';
import {
  APRON, BRIDGE_LENGTH, BRIDGE_TOP, DECK_HALF, LAND, LINK, OPENING, PAVING, PIT_LENGTH, PODS, STANDS, TRACK, WALLS, mix, pit, pitDepth, podEdge, station,
  type P, type V3,
} from '../../src/modules/flyer-helix/places.ts';
import { TERMINAL } from '../../src/modules/flyer-helix/terminal.ts';
import { TILE_SIZE, tileId, tileOrigin, worldToTile } from '../../src/world/grid.ts';
import { surfaceId } from '../../src/world/surfaces.ts';
import { TILE_VERSION, packTile, type LayerIndex, type TileInput } from '../../src/world/tilefile.ts';

const ROOT = join(import.meta.dirname, '../..');
const LAYER = 'flyer-helix';
const FOLDER = join(ROOT, 'public/tiles', LAYER);

interface Sheet {
  position: number[];
  index: number[];
}
interface Content {
  tx: number;
  ty: number;
  decks: Map<string, Sheet>;
  drawn: Map<string, Sheet>;
  walls: number[];
  circles: number[];
  rings: { points: P[]; bottom: number; top: number }[];
}
const tiles = new Map<string, Content>();

function tileAt(tx: number, ty: number): Content {
  const id = tileId(tx, ty);
  let t = tiles.get(id);
  if (!t) tiles.set(id, (t = { tx, ty, decks: new Map(), drawn: new Map(), walls: [], circles: [], rings: [] }));
  return t;
}
const tileOf = (x: number, z: number): Content => {
  const { tx, ty } = worldToTile(x, z);
  return tileAt(tx, ty);
};

/** Cuts a polygon where one coordinate passes `at`, keeping one side. */
function cut(polygon: V3[], axis: 0 | 2, at: number, keepAbove: boolean): V3[] {
  const inside = (p: V3): boolean => (keepAbove ? p[axis] >= at : p[axis] <= at);
  return polygon.flatMap((p, i) => {
    const q = polygon[(i + 1) % polygon.length]!;
    const out = inside(p) ? [p] : [];
    if (inside(p) !== inside(q)) {
      const t = (at - p[axis]) / (q[axis] - p[axis]);
      out.push([mix(p[0], q[0], t), mix(p[1], q[1], t), mix(p[2], q[2], t)]);
    }
    return out;
  });
}

/** Adds a convex surface to every tile it lies in, cut at their edges. */
function ride(surface: string, polygon: V3[], show = false): void {
  const xs = polygon.map((p) => p[0]);
  const zs = polygon.map((p) => p[2]);
  const a = worldToTile(Math.min(...xs), Math.max(...zs));
  const b = worldToTile(Math.max(...xs), Math.min(...zs));
  for (let tx = a.tx; tx <= b.tx; tx++) {
    for (let ty = a.ty; ty <= b.ty; ty++) {
      const o = tileOrigin(tx, ty);
      let part = cut(polygon, 0, o.x, true);
      part = cut(part, 0, o.x + TILE_SIZE, false);
      part = cut(part, 2, o.z, true);
      part = cut(part, 2, o.z + TILE_SIZE, false);
      if (part.length < 3) continue;
      const tile = tileAt(tx, ty);
      for (const sheets of show ? [tile.decks, tile.drawn] : [tile.decks]) {
        const sheet = sheets.get(surface) ?? { position: [], index: [] };
        sheets.set(surface, sheet);
        const first = sheet.position.length / 3;
        for (const [x, y, z] of part) sheet.position.push(x - o.x, y, z - o.z);
        const [p, q, r] = [part[0]!, part[1]!, part[2]!];
        const up = (q[2] - p[2]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[2] - p[2]) > 0;
        for (let i = 1; i + 1 < part.length; i++) sheet.index.push(first, first + (up ? i : i + 1), first + (up ? i + 1 : i));
      }
    }
  }
}

function wall(a: P, b: P, bottom: number, top: number): void {
  const t = tileOf((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
  const o = tileOrigin(t.tx, t.ty);
  t.walls.push(a[0] - o.x, a[1] - o.z, b[0] - o.x, b[1] - o.z, bottom, top);
}

function ring(points: P[], bottom: number, top: number): void {
  const x = points.reduce((s, p) => s + p[0], 0) / points.length;
  const z = points.reduce((s, p) => s + p[1], 0) / points.length;
  tileOf(x, z).rings.push({ points, bottom, top });
}

// --- The Helix ---------------------------------------------------------------

const across = (s: number, west: number): V3 => {
  const p = station(s);
  return [p.x + p.wx * west, p.y, p.z + p.wz * west];
};
const steps = Math.round(BRIDGE_LENGTH / 2);
for (let i = 0; i < steps; i++) {
  const [s, e] = [(i / steps) * BRIDGE_LENGTH, ((i + 1) / steps) * BRIDGE_LENGTH];
  ride('plaza', [across(s, -DECK_HALF), across(s, DECK_HALF), across(e, DECK_HALF), across(e, -DECK_HALF)]);
}
/** A railing between two points on the deck. */
const rail = (a: V3, b: V3): void => wall([a[0], a[2]], [b[0], b[2]], Math.min(a[1], b[1]) - 0.4, Math.max(a[1], b[1]) + 1.2);
for (const side of [1, -1] as const) {
  for (const [from, to] of railRuns(side)) {
    const n = Math.max(1, Math.round((to - from) / 4));
    for (let i = 0; i < n; i++) {
      rail(across(mix(from, to, i / n), side * (DECK_HALF - 0.05)), across(mix(from, to, (i + 1) / n), side * (DECK_HALF - 0.05)));
    }
  }
}
for (const pod of PODS) {
  const edge = podEdge(pod, 20).map(([x, z]): V3 => [x, pod.y, z]);
  for (let i = 0; i + 1 < edge.length; i++) {
    ride('plaza', [[pod.x, pod.y, pod.z], edge[i]!, edge[i + 1]!]);
    rail(edge[i]!, edge[i + 1]!);
  }
  const [north, south] = [across(pod.s - OPENING, DECK_HALF - 0.1), across(pod.s + OPENING, DECK_HALF - 0.1)];
  // The rim may be listed from either end.
  const first = edge[0]!;
  const last = edge.at(-1)!;
  const flip = Math.hypot(first[0] - north[0], first[2] - north[2]) > Math.hypot(last[0] - north[0], last[2] - north[2]);
  const [a, b] = flip ? [last, first] : [first, last];
  ride('plaza', [north, a, [pod.x, pod.y, pod.z], b, south]);
  rail(north, a);
  rail(south, b);
}
{
  const start = across(LINK.s, -(DECK_HALF - 0.1));
  const end: V3 = [LINK.end[0], BRIDGE_TOP, LINK.end[1]];
  const l = Math.hypot(end[0] - start[0], end[2] - start[2]);
  const n: P = [-(end[2] - start[2]) / l, (end[0] - start[0]) / l];
  const side = (v: V3, k: number): V3 => [v[0] + n[0] * k, v[1], v[2] + n[1] * k];
  const h = LINK.half + 0.15;
  // A little further than what is drawn, so there is no crack where the two bridges meet.
  const past: V3 = [end[0] + 0.5, end[1], end[2]];
  ride('plaza', [side(start, h), side(past, h), side(past, -h), side(start, -h)]);
  for (const k of [-1, 1]) rail(side(start, k * (h - 0.06)), side(end, k * (h - 0.06)));
}

// --- The Flyer ---------------------------------------------------------------

{
  // Paving all around, and under the arcade.
  const edge = inset(TERMINAL[0]!.outer, -APRON).map(([x, z]) => new Vector2(x, z));
  for (const triangle of ShapeUtils.triangulateShape(edge, [])) {
    ride('plaza', triangle.map((i): V3 => [edge[i!]!.x, LAND + 0.05, edge[i!]!.y]), true);
  }
}
ring(TERMINAL_WALL, LAND - 0.5, LAND + 7);
for (const [x, z] of COLUMNS) {
  const t = tileOf(x, z);
  const o = tileOrigin(t.tx, t.ty);
  t.circles.push(x - o.x, z - o.z, 0.32, LAND - 0.5, LAND + 7);
}

// --- The pits ----------------------------------------------------------------

const PAVED_AT = LAND + 0.03;
for (let a = PAVING[0]; a < PAVING[1]; a += 8) {
  const e = Math.min(PAVING[1], a + 8);
  const flat = (s: number, o: number): V3 => {
    const [x, z] = pit(s, o);
    return [x, PAVED_AT, z];
  };
  ride('road', [flat(a, 0), flat(e, 0), flat(e, TRACK.barrier + 0.4), flat(a, TRACK.barrier + 0.4)], true);
}
const outline: P[] = [pit(0, 0), pit(PIT_LENGTH, 0), pit(PIT_LENGTH, -pitDepth(PIT_LENGTH))];
for (const a of [262.1, 261.9, 130]) outline.push(pit(a, -pitDepth(a)));
outline.push(pit(0, -pitDepth(0)));
// The round stairs at the north end, the slope under the nose at the south end, and the stair towers behind.
ring(Array.from({ length: 13 }, (_, i): P =>
  pit(-0.2 - Math.sin((i / 12) * Math.PI) * 4.2, -pitDepth(0) / 2 + Math.cos((i / 12) * Math.PI) * 4.6)), LAND - 0.5, LAND + 13);
const block = ([a0, a1, o0, o1]: readonly [number, number, number, number], top: number): void =>
  ring([pit(a0, o0), pit(a1, o0), pit(a1, o1), pit(a0, o1)], LAND - 0.5, top);
block([PIT_LENGTH, PIT_LENGTH + SLOPE.reach - 0.8, SLOPE.from, SLOPE.to], LAND + 8);
for (const tower of TOWERS) block(tower, LAND + 14);
ring(outline, LAND - 0.5, LAND + 14);
for (const [o, half] of [[TRACK.wall, 0.25], [TRACK.barrier, 0.2]] as const) {
  for (const [a, b] of wallRuns(...WALLS)) ring([pit(a, o - half), pit(b, o - half), pit(b, o + half), pit(a, o + half)], LAND - 0.5, LAND + 1.05);
}
for (const { from, to, front, back } of STANDS) {
  ring([pit(from, front - 0.25), pit(to, front - 0.25), pit(to, back), pit(from, back)], LAND - 0.5, LAND + 12);
}

// --- Write -------------------------------------------------------------------

await rm(FOLDER, { recursive: true, force: true });
await mkdir(FOLDER, { recursive: true });
for (const t of tiles.values()) {
  const o = tileOrigin(t.tx, t.ty);
  const sheets = (from: Map<string, Sheet>) => [...from].map(([name, s]) => ({
    name, position: { values: s.position, type: 'i16', scale: 1 / 64 } as const, index: new Uint16Array(s.index),
  }));
  const starts: number[] = [];
  const points: number[] = [];
  for (const r of t.rings) {
    starts.push(points.length / 2);
    for (const [x, z] of r.points) points.push(x - o.x, z - o.z);
  }
  const tile: TileInput = {
    layer: LAYER, tx: t.tx, ty: t.ty,
    meshes: sheets(t.drawn).map(({ name, position, index }) => ({ material: name, position, index })),
    decks: sheets(t.decks).map(({ name, position, index }) => ({ surface: surfaceId(name), position, index })),
    blockers: {
      points: new Float32Array(points),
      starts: new Uint16Array(starts),
      heights: new Float32Array(t.rings.flatMap((r) => [r.bottom, r.top])),
      walls: new Float32Array(t.walls),
      circles: new Float32Array(t.circles),
    },
  };
  await writeFile(join(FOLDER, `${tileId(t.tx, t.ty)}.tile`), await packTile(tile));
}
const { attribution } = JSON.parse(await readFile(join(ROOT, 'public/tiles/ground/index.json'), 'utf8')) as LayerIndex;
const index: LayerIndex = { layer: LAYER, version: TILE_VERSION, tiles: [...tiles.keys()].sort(), attribution };
await writeFile(join(FOLDER, 'index.json'), `${JSON.stringify(index)}\n`);
console.log(`${tiles.size} tiles: ${index.tiles.join(', ')}`);
