/**
 * Builds the promenade's tiles from the ground tiles:
 *
 *     node tools/promenade/build.ts
 *
 * See tools/promenade/README.md.
 */
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { mix, Pen, range, split, type P, type V3 } from '../../src/modules/river/pen.ts';
import { PATTERNS, PATTERN_STEP } from '../../src/modules/promenade/paving.ts';
import { tileId, tileOrigin, worldToSvy21, worldToTile } from '../../src/world/grid.ts';
import { TILE_VERSION, packTile, type LayerIndex, type TileInput } from '../../src/world/tilefile.ts';
import { Bay, ROOT, WATER, cut, moved, nearest, spotOn, type Shore, type Spot } from './edge.ts';
import * as piece from './pieces.ts';
import { STRETCHES, type Band, type Stretch } from './stretches.ts';

/** Paving height in the ground tiles, and of what is laid on it. */
const FLOOR = 3.12;
const LAID = FLOOR + 0.012;
const RAIL = 1.08;

type Mesh = NonNullable<TileInput['meshes']>[number];

const bay = new Bay();
await bay.load(['buildings', 'flyer-helix', 'gardens', 'street']);
const [far, near] = [new Pen(), new Pen()];
/** What stops the bike: straight things as a, b, and round ones as x, z, radius. All with a top. */
const walls: { a: P; b: P; top: number }[] = [];
const posts: { at: P; r: number; top: number }[] = [];
const seats: { at: V3; yaw: number }[] = [];
const lamps: V3[] = [];
const plants: piece.Bush[] = [];
/** For the trees: walks to keep open, and palms behind the seats. */
const clearings: { name: string; polygon: P[] }[] = [];
const palms: P[] = [];
/** Corners of paving: x, z, metres along, metres back plus pattern, and its colour. */
const paved: { corners: [P, P, P, P]; along: P; band: Band }[] = [];

/** Somewhere `s` along and `u`, `v` from there, in the frame that the pieces are drawn in. */
const from = ({ at, dir }: Spot, u: number, v: number): P => [at[0] + dir[0] * u - dir[1] * v, at[1] + dir[1] * u + dir[0] * v];
const taken: { at: P; r: number }[] = [];

/** Whether a piece of this size has room, clear of paths, of what others built, and of the water. */
function room(spot: Spot, long: number, [v0, v1]: P, gap: number): boolean {
  const [nu, nv] = [Math.max(2, Math.ceil(long / 0.8)), Math.max(2, Math.ceil((v1 - v0) / 0.8))];
  for (const i of range(nu + 1)) {
    for (const j of range(nv + 1)) {
      const [x, z] = from(spot, mix(-long / 2, long / 2, i / nu), mix(v0, v1, j / nv));
      if (bay.wet(x, z) || bay.surface(x, z) === 'road' || bay.toWay(x, z) < gap || bay.toSolid(x, z) < 0.9 || bay.under(x, z)) return false;
      if (taken.some((t) => Math.hypot(t.at[0] - x, t.at[1] - z) < t.r)) return false;
    }
  }
  return true;
}

/** Marks a rectangle as solid, up to `top` above the paving. */
function solid(spot: Spot, long: number, [v0, v1]: P, top: number): void {
  const c = ([[-1, v0], [1, v0], [1, v1], [-1, v1]] as P[]).map(([u, v]) => from(spot, (u * long) / 2, v));
  c.forEach((a, i) => walls.push({ a, b: c[(i + 1) % 4]!, top }));
  for (const i of range(split(long, 1.5) + 1)) taken.push({ at: from(spot, mix(-long / 2, long / 2, i / split(long, 1.5)), (v0 + v1) / 2), r: 1.6 });
}

const draw = (spot: Spot, make: () => void): void => far.at([spot.at[0], 0, spot.at[1]], spot.dir, () => near.at([spot.at[0], 0, spot.at[1]], spot.dir, make));
/** A sitter faces local -z. Turned so that they look at the water, or away from it. */
const facing = ({ dir }: Spot, water = true): number => {
  const [x, z] = water ? [-dir[1], dir[0]] : [dir[1], -dir[0]];
  return Math.atan2(-x, -z);
};
const seat = (spot: Spot, u: number, v: number, y: number, water = true): void => {
  const [x, z] = from(spot, u, v);
  seats.push({ at: [x, y, z], yaw: facing(spot, water) });
};

function pave(shore: Shore, bands: readonly Band[]): void {
  for (const band of bands) {
    const [outer, inner] = [moved(shore, -band.from), moved(shore, -band.to)];
    for (let i = 0; i + 1 < outer.length; i++) {
      // Long straights are cut up, so that what is under a building or a road can be left out.
      const n = split(shore.along[i + 1]! - shore.along[i]!, 4);
      const between = (a: P, b: P, t: number): P => [mix(a[0], b[0], t), mix(a[1], b[1], t)];
      for (const k of range(n)) {
        const corners: [P, P, P, P] = [
          between(outer[i]!, outer[i + 1]!, k / n), between(outer[i]!, outer[i + 1]!, (k + 1) / n),
          between(inner[i]!, inner[i + 1]!, (k + 1) / n), between(inner[i]!, inner[i + 1]!, k / n),
        ];
        if (corners.slice(2).some(([x, z]) => bay.wet(x, z) || bay.surface(x, z) === 'road' || bay.surface(x, z) === 'none')) continue;
        paved.push({ corners, along: [mix(shore.along[i]!, shore.along[i + 1]!, k / n), mix(shore.along[i]!, shore.along[i + 1]!, (k + 1) / n)], band });
      }
    }
  }
}

/** A strip between two lines along the shore, each at its own height. */
function strip(shore: Shore, [out0, y0]: P, [out1, y1]: P, p: Parameters<Pen['face']>[1], inside: P): void {
  const [a, b] = [moved(shore, out0), moved(shore, out1)];
  const c = moved(shore, inside[0]);
  for (let i = 0; i + 1 < a.length; i++) {
    far.face([[a[i]![0], y0, a[i]![1]], [a[i + 1]![0], y0, a[i + 1]![1]], [b[i + 1]![0], y1, b[i + 1]![1]], [b[i]![0], y1, b[i]![1]]], p,
      [(c[i]![0] + c[i + 1]![0]) / 2, inside[1], (c[i]![1] + c[i + 1]![1]) / 2]);
  }
}

function face(shore: Shore, kind: Stretch['face']): void {
  if (kind === 'none') return;
  const top = FLOOR + 0.05;
  const lip = kind === 'piles' ? 0.62 : kind === 'braced' ? 0.55 : 0.18;
  const deep = kind === 'piles' ? 0.46 : 0.26;
  // The coping, its edge and its underside.
  strip(shore, [-0.32, top], [lip, top], piece.PALE, [0, 0]);
  strip(shore, [-0.32, FLOOR - 0.1], [-0.32, top], piece.PALE, [0, top - 0.02]);
  strip(shore, [lip, top - deep], [lip, top], piece.PALE, [0, top - 0.1]);
  strip(shore, [0.04, top - deep], [lip, top - deep], piece.PALE, [0.1, 9]);
  strip(shore, [0.05, -0.2], [0.05, top - deep], kind === 'stone' ? piece.GRANITE : piece.UNDER, [-0.5, 1.5]);
  if (kind === 'stone') return;
  // Where the water has been: weed and wet stone, a hand above the bay.
  strip(shore, [0.07, -0.2], [0.07, 1.22], piece.WET, [-0.5, 1]);
  if (kind === 'braced') {
    shore.points.slice(1).forEach((b, i) => {
      const a = shore.points[i]!;
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (length < 2) return;
      far.at([a[0], 0, a[1]], [(b[0] - a[0]) / length, (b[1] - a[1]) / length], () => piece.crosses(far, [0.2, length - 0.2], top - deep));
    });
    return;
  }
  const n = split(shore.length, 6.5);
  for (const i of range(n)) {
    const spot = spotOn(shore, ((i + 0.5) / n) * shore.length);
    far.at([spot.at[0], 0, spot.at[1]], spot.dir, () => {
      far.box(-0.85, 0.85, 2.16, top - deep, 0.05, 0.56, piece.CONCRETE, 'top');
      far.turned(0, 0.24, [[0.34, -0.4], [0.34, 2.18]], 9, piece.PILE);
    });
  }
}

/** Wires on leaning steel posts at Bayfront, white bars at Clifford Pier, and dark bars elsewhere. */
function railing(shore: Shore, kind: 'plain' | 'lean' | 'white'): void {
  const lean = kind === 'lean' ? 0.13 : 0;
  const [post, top] = kind === 'lean' ? [piece.POST, piece.STEEL] : kind === 'white' ? [piece.LIME, piece.LIME] : [piece.GREY, piece.GREY];
  const line = moved(shore, -0.12);
  const lifted = moved(shore, -0.12 + lean);
  const y = FLOOR + 0.05;
  /** Straight runs, short enough to leave out one that a building already closes. */
  const runs = line.slice(1).flatMap((q, i): [P, P, P, P][] => {
    const n = split(Math.hypot(q[0] - line[i]![0], q[1] - line[i]![1]), 7);
    const cut = (from: P, to: P, t: number): P => [mix(from[0], to[0], t), mix(from[1], to[1], t)];
    return range(n).flatMap((k): [P, P, P, P][] => {
      const run: [P, P, P, P] = [cut(line[i]!, q, k / n), cut(line[i]!, q, (k + 1) / n), cut(lifted[i]!, lifted[i + 1]!, k / n), cut(lifted[i]!, lifted[i + 1]!, (k + 1) / n)];
      const [x, z] = cut(run[0], run[1], 0.5);
      return bay.toSolid(x, z) < 0.7 ? [] : [run];
    });
  });
  for (const [i, [a, b, c, d]] of runs.entries()) {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (length < 0.02) continue;
    const dir: P = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
    const n = length < 1 ? 0 : split(length, 1.9);
    for (const k of range(n)) {
      far.at([mix(a[0], b[0], k / n), 0, mix(a[1], b[1], k / n)], dir, () => piece.railPost(far, y, RAIL, lean, post));
    }
    if (!n && i % 2 === 0) far.at([a[0], 0, a[1]], dir, () => piece.railPost(far, y, RAIL, lean, post));
    const at = (t: number, up: number): V3 => [mix(mix(a[0], b[0], t), mix(c[0], d[0], t), up), y + up * RAIL, mix(mix(a[1], b[1], t), mix(c[1], d[1], t), up)];
    far.bar(at(0, 1.02), at(1, 1.02), 0.09, 0.045, top);
    if (kind === 'lean') for (const up of [0.16, 0.34, 0.52, 0.7, 0.86]) (up === 0.52 ? far : near).bar(at(0, up), at(1, up), 0.014, 0.014, piece.STEEL);
    else for (const up of [0.2, 0.46, 0.73]) (up === 0.46 ? far : near).bar(at(0, up), at(1, up), 0.03, 0.03, post);
  }
}

/** Evenly spaced places along a stretch, away from its ends. */
const places = (shore: Shore, every: number): number[] => {
  const n = Math.floor(shore.length / every);
  return range(n).map((i) => ((i + 0.5) / n) * shore.length);
};

function furnish(shore: Shore, stretch: Stretch): void {
  if (stretch.lights) {
    for (const s of places(shore, stretch.lights)) {
      const spot = spotOn(shore, s, -0.27);
      draw(spot, () => piece.footLight(far, near, FLOOR + 0.05));
      lamps.push([spot.at[0], FLOOR + 0.4, spot.at[1]]);
    }
  }
  if (stretch.planters) {
    const { every, long, back, flowers, pergola } = stretch.planters;
    places(shore, every).forEach((s, i) => {
      const roofed = pergola && i % pergola === 1;
      const deep = roofed ? 3.4 : 1.9;
      const spot = back.map((d) => spotOn(shore, s, -d)).find((p) => room(p, long, [-deep, 0], 0.7));
      if (!spot) return;
      if (roofed) {
        draw(spot, () => piece.pergola(far, near, FLOOR, long, deep));
        const n = split(long, 3.4);
        for (const k of range(n + 1)) {
          for (const v of [-deep + 0.1, -0.1]) {
            const at = from(spot, mix(-long / 2 + 0.1, long / 2 - 0.1, k / n), v);
            posts.push({ at, r: 0.11, top: 3 });
            taken.push({ at, r: 1.4 });
          }
        }
        solid(spot, long - 1.2, [-deep / 2 - 0.35, -deep / 2 + 0.35], 0.5);
        for (const u of range(5)) seat(spot, mix(-long / 2 + 1.2, long / 2 - 1.2, u / 4), -deep / 2 + 0.12, FLOOR + 0.475);
      } else {
        draw(spot, () => piece.planter(far, near, plants, FLOOR, long, deep, i % 3 === 0 ? 0.6 : flowers));
        solid(spot, long, [-deep, 0], 0.86);
        for (const u of range(6)) seat(spot, mix(-long / 2 + 0.7, long / 2 - 0.7, u / 5), -0.24, FLOOR + 0.475);
      }
    });
  }
  if (stretch.lamps) {
    const { every, back } = stretch.lamps;
    for (const s of places(shore, every)) {
      const spot = back.map((d) => spotOn(shore, s, -d)).find((p) => room(p, 0.3, [-0.15, 0.15], 0.45));
      if (!spot) continue;
      draw(spot, () => piece.lamp(far, near, FLOOR));
      posts.push({ at: spot.at, r: 0.12, top: 5.2 });
      taken.push({ at: spot.at, r: 1.2 });
      const [x, z] = from(spot, 0, -0.9);
      lamps.push([x, FLOOR + 5.15, z]);
    }
  }
  if (stretch.benches) {
    const { every, back } = stretch.benches;
    for (const s of places(shore, every)) {
      const spot = back.map((d) => spotOn(shore, s, -d)).find((p) => room(p, 1.9, [-0.35, 0.3], 0.35));
      if (!spot) continue;
      draw(spot, () => piece.bench(far, near, FLOOR));
      solid(spot, 1.9, [-0.32, 0.26], 0.86);
      for (const u of [-0.5, 0.5]) seat(spot, u, 0, FLOOR + 0.44);
    }
  }
  if (stretch.palms) {
    const { every, back, rows = 1, apart = 5 } = stretch.palms;
    for (const s of places(shore, every)) {
      const first = back.find((d) => room(spotOn(shore, s, -d), 0.6, [-0.3, 0.3], 1));
      if (first === undefined) continue;
      for (const row of range(rows)) {
        // Palms of the second row stand between those of the first.
        const spot = spotOn(shore, s + (row % 2) * every * 0.5, -first - row * apart);
        if (row && !room(spot, 0.6, [-0.3, 0.3], 1.4)) continue;
        palms.push(spot.at);
        taken.push({ at: spot.at, r: 1.5 });
      }
    }
  }
  if (stretch.troughs) {
    const [run, gap] = stretch.troughs;
    for (let s = gap / 2; s + run < shore.length; s += run + gap) {
      for (const k of range(split(run, 3.5))) {
        const long = run / split(run, 3.5);
        const spot = spotOn(shore, s + (k + 0.5) * long);
        // Straight boxes don't go round corners.
        const ends = [-1, 1].map((e) => spotOn(shore, s + (k + 0.5) * long + (e * long) / 2).dir);
        if (ends.some((d) => d[0] * spot.dir[0] + d[1] * spot.dir[1] < 0.98)) continue;
        draw(spot, () => piece.trough(far, plants, FLOOR, long - 0.12));
      }
    }
  }
}

for (const [stretch, shore] of STRETCHES.flatMap((s) => {
  const parts = bay.between(s.from, s.to);
  // Better a gap in the railing than a build that stops everyone. The tests do fail on this.
  if (!parts.length) console.warn(`${s.name} was left out: no shoreline runs from ${s.from.join(', ')} to ${s.to?.join(', ')}. Has the map changed?`);
  return parts.map((part) => [s, part] as const);
})) {
  const before = [far.triangles, near.triangles, seats.length];
  if (stretch.bands) pave(shore, stretch.bands);
  face(shore, stretch.face);
  let rails = [shore];
  if (stretch.stairs) {
    const { s } = nearest(shore, stretch.stairs);
    draw(spotOn(shore, s), () => piece.stairs(far, near, FLOOR + 0.05));
    rails = [cut(shore, 0, s - piece.LANDING), cut(shore, s + piece.LANDING, shore.length)];
  }
  if (stretch.rail !== 'none') for (const part of rails) railing(part, stretch.rail);
  furnish(shore, stretch);
  const walk = Math.max(0, ...(stretch.bands ?? []).map((b) => b.to));
  if (walk) clearings.push({ name: stretch.name, polygon: [...moved(shore, 0.5), ...moved(shore, -walk - 0.3).reverse()] });
  console.log(`${stretch.name}: ${Math.round(shore.length)} m, ${far.triangles - before[0]!} + ${near.triangles - before[1]!} triangles, ${seats.length - before[2]!} seats`);
}

// --- Writing ------------------------------------------------------------------

/** Sorts things into the tile they stand in, with positions counted from its corner. */
function sorted<T>(things: T[], where: (t: T) => P, write: (t: T, x: number, z: number) => number[]): Map<string, number[]> {
  const out = new Map<string, number[]>();
  for (const t of things) {
    const { tx, ty } = worldToTile(...where(t));
    const o = tileOrigin(tx, ty);
    const key = tileId(tx, ty);
    const list = out.get(key) ?? [];
    list.push(...write(t, o.x, o.z));
    out.set(key, list);
  }
  return out;
}

function pavingMeshes(): Map<string, Mesh> {
  const groups = new Map<string, typeof paved>();
  for (const quad of paved) {
    const c = quad.corners;
    const { tx, ty } = worldToTile((c[0][0] + c[2][0]) / 2, (c[0][1] + c[2][1]) / 2);
    const key = tileId(tx, ty);
    groups.set(key, [...(groups.get(key) ?? []), quad]);
  }
  return new Map([...groups].map(([key, quads]): [string, Mesh] => {
    const [tx, ty] = key.split('_').map(Number) as P;
    const o = tileOrigin(tx, ty);
    const [position, normal, uv, color, index]: number[][] = [[], [], [], [], []] as number[][];
    for (const { corners, along, band } of quads) {
      const first = position!.length / 3;
      // Every pattern repeats within 256 m or carries on, so whole hundreds can be dropped.
      const base = Math.floor(along[0] / 87) * 87;
      const shift = PATTERNS.indexOf(band.pattern) * PATTERN_STEP;
      const n = parseInt(band.colour.slice(1), 16);
      corners.forEach(([x, z], i) => {
        position!.push(x - o.x, LAID, z - o.z);
        normal!.push(0, 1, 0);
        uv!.push(along[i === 1 || i === 2 ? 1 : 0] - base, shift + (i < 2 ? band.from : band.to));
        color!.push((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
      });
      // Counter-clockwise from above, with the water on the right.
      index!.push(first, first + 3, first + 2, first, first + 2, first + 1);
    }
    flipUp(position!, index!);
    return [key, {
      material: 'promenade-paving',
      position: { values: position!, type: 'i16', scale: 1 / 100 },
      normal: { values: normal!, type: 'i16', scale: 1 },
      uv: { values: uv!, type: 'u16', scale: 1 / 256 },
      color: { values: color!, type: 'u8', scale: 1 / 255 },
      index: new Uint16Array(index!),
    }];
  }));
}

/** Turns over any triangle that faces down. */
function flipUp(p: number[], index: number[]): void {
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [index[i]! * 3, index[i + 1]! * 3, index[i + 2]! * 3];
    const up = (p[b + 2]! - p[a + 2]!) * (p[c]! - p[a]!) - (p[b]! - p[a]!) * (p[c + 2]! - p[a + 2]!);
    if (up < 0) [index[i + 1], index[i + 2]] = [index[i + 2]!, index[i + 1]!];
  }
}

const { attribution } = JSON.parse(await readFile(join(ROOT, 'public/tiles/ground/index.json'), 'utf8')) as LayerIndex;
async function save(layer: string, tiles: Map<string, Omit<TileInput, 'layer' | 'tx' | 'ty'>>): Promise<void> {
  const folder = join(ROOT, 'public/tiles', layer);
  await mkdir(folder, { recursive: true });
  for (const old of await readdir(folder)) if (old.endsWith('.tile')) await rm(join(folder, old));
  const sizes: string[] = [];
  let total = 0;
  for (const [id, content] of [...tiles].sort(([a], [b]) => a.localeCompare(b))) {
    const [tx, ty] = id.split('_').map(Number) as P;
    const bytes = await packTile({ layer, tx, ty, ...content });
    await writeFile(join(folder, `${id}.tile`), bytes);
    total += bytes.length;
    sizes.push(`${id} ${Math.round(bytes.length / 1024)} KB`);
  }
  const index: LayerIndex = { layer, version: TILE_VERSION, tiles: [...tiles.keys()].sort(), attribution };
  await writeFile(join(folder, 'index.json'), `${JSON.stringify(index)}\n`);
  console.log(`${layer}: ${Math.round(total / 1024)} KB. ${sizes.join(', ')}`);
}

const ids = (...maps: Map<string, unknown>[]): string[] => [...new Set(maps.flatMap((m) => [...m.keys()]))];
const round = (v: number): number => Math.round(v * 100) / 100;
const [farMeshes, nearMeshes, paving] = [far.tiles(), near.tiles(), pavingMeshes()];
const wallTiles = sorted(walls, ({ a, b }) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], ({ a, b, top }, x, z) => [a[0] - x, a[1] - z, b[0] - x, b[1] - z, FLOOR - 0.2, FLOOR + top]);
const postTiles = sorted(posts, ({ at }) => at, ({ at, r, top }, x, z) => [at[0] - x, at[1] - z, r, FLOOR - 0.2, FLOOR + top]);
const seatTiles = sorted(seats, ({ at }) => [at[0], at[2]], ({ at, yaw }, x, z) => [at[0] - x, at[1], at[2] - z, yaw].map(round));
const lampTiles = sorted(lamps, (p) => [p[0], p[2]], ([a, y, b], x, z) => [a - x, y, b - z].map(round));
const bushTiles = (['promenade-shrub', 'promenade-bougainvillea'] as const).map((model) => ({
  model,
  tiles: sorted(plants.filter((p) => p.model === model), ({ at }) => [at[0], at[2]], ({ at, yaw, scale }, x, z) => [at[0] - x, at[1], at[2] - z, yaw, scale]),
}));
await save('promenade', new Map(ids(farMeshes, wallTiles, postTiles, lampTiles).map((id) => [id, {
  meshes: farMeshes.has(id) ? [farMeshes.get(id)!] : [],
  blockers: { walls: new Float32Array(wallTiles.get(id) ?? []), circles: new Float32Array(postTiles.get(id) ?? []) },
  data: { lamps: lampTiles.get(id) ?? [] },
}])));
await save('promenade-details', new Map(ids(nearMeshes, paving, seatTiles, ...bushTiles.map((b) => b.tiles)).map((id) => [id, {
  meshes: [nearMeshes.get(id), paving.get(id)].filter((m) => m !== undefined),
  instances: bushTiles.filter((b) => b.tiles.has(id)).map((b) => ({ model: b.model, transform: new Float32Array(b.tiles.get(id)!) })),
  data: { seats: seatTiles.get(id) ?? [] },
}])));
// The trees are planted afterwards, and read these. See tools/trees/README.md.
const east = ([x, z]: P): P => { const { e, n } = worldToSvy21(x, z); return [Math.round(e * 10) / 10, Math.round(n * 10) / 10]; };
const lines = (items: object[]): string => `[\n${items.map((i) => `  ${JSON.stringify(i)}`).join(',\n')}\n]\n`;
await writeFile(join(ROOT, 'data/trees/clearings/promenade.json'), lines(clearings.map(({ name, polygon }) => ({ name, polygon: polygon.flatMap(east) }))));
await writeFile(join(ROOT, 'data/trees/placed/promenade.json'), lines([{ name: 'Bayfront promenade', kind: 'royalPalm', scale: 1, at: palms.map(east) }]));
console.log(`${Math.round(far.triangles / 1000)}k triangles far, ${Math.round(near.triangles / 1000)}k near, ${seats.length} seats, ${lamps.length} lights, ${plants.length} bushes, ${palms.length} palms. The bay is at ${WATER} m.`);
