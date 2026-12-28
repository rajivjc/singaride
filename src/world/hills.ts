/**
 * Hills. The tile files are all made for flat land, and stay that way, so nobody who builds
 * a layer has to think of slopes. Where there is a hill, `raise` lifts what is in a tile once
 * it has been read: the ground, what is ridden on, what stands there and what stops the bike.
 *
 * Ways and buildings lie on level benches in the hill (see tools/hills), so lifting each corner
 * of a thing by the height below it leaves it straight. Runs in the worker and in Node.
 */
import { TILE_SIZE } from './grid.ts';
import { inOpening } from './ground.ts';
import type { Tile, TileBlockers, TileDeck, TileGround, TileInstances, TileMesh } from './tilefile.ts';

/** As written by tools/hills. Lengths are metres, places are SVY21. */
export interface HillFile {
  name: string;
  west: number;
  north: number;
  columns: number;
  rows: number;
  step: number;
  /** What a whole number in `heights` is worth. */
  scale: number;
  /** i16 as base64, row by row from the north-west. Each is its difference from the one before it, both ways. */
  heights: string;
  /** Buildings and what belongs to them are lifted by one height, whatever the ground beside them does. */
  platforms: { name: string; lift: number; ring: [number, number][] }[];
  /** Holes in the ground where a tunnel goes in, each a convex ring. What closes them comes from tools/tunnels. */
  openings?: { name: string; ring: [number, number][] }[];
}

/** Which tiles a hill touches, west, south, east and north, both ends included. */
interface Place {
  tiles: readonly [number, number, number, number];
  load(): Promise<{ default: HillFile }>;
}

/** Each is a file of its own, so that a visit elsewhere never downloads it. */
const PLACES: readonly Place[] = [
  { tiles: [114, 118, 116, 121], load: () => import('./hills/fort-canning.ts') },
  { tiles: [172, 160, 174, 162], load: () => import('./hills/old-changi-hospital.ts') },
  { tiles: [94, 106, 97, 109], load: () => import('./hills/labrador.ts') },
];

/** Metres between two heights in a tile on a hill. Elsewhere they are 4 m apart. */
const STEP = 2;
const CELLS = TILE_SIZE / STEP;
/** How many squares wide a flat piece of a hill can be. */
const LARGEST_FACET = 16;
/** Parts of the ground that lie wholly below this are in tunnels, and stay where they are. */
const BELOW = 2.75;
/** Layers that lie on the ground, so they have to bend with it. */
const LYING = new Set(['ground', 'markings']);
/** Layers made for the hill itself, with their real heights. */
const ON_THE_HILL = new Set(['tunnels']);
/** Metres from a building's outline that still belong to it, such as its steps and awnings. */
const MARGIN = 1.5;
/** Longest straight piece of a line or of a wall that stops the bike. */
const PIECE = 3;
const TINY = 1e-4;

interface Platform {
  lift: number;
  ring: [number, number][];
  west: number;
  east: number;
  north: number;
  south: number;
}

function distanceTo(ring: readonly [number, number][], x: number, z: number): number {
  let inside = false;
  let best = Infinity;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[j]!;
    const [bx, bz] = ring[i]!;
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
    const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2 || 1)));
    best = Math.min(best, Math.hypot(ax + (bx - ax) * t - x, az + (bz - az) * t - z));
  }
  return inside ? 0 : best;
}

/** A hill seen from one tile, in the tile's own metres. */
export class Slope {
  /** Metres above flat land, 2 m apart, with one more on each side than the tile has. */
  private readonly lifts: Float32Array;
  private readonly platforms: Platform[];
  private static readonly WIDE = CELLS + 3;
  readonly flat: boolean;
  /** The hill's openings that touch the tile, in its own metres. */
  readonly openings: [number, number][][];
  /** For each square, how many squares wide the largest facet is that it lies in. See `findFacets`. */
  private readonly facets = new Uint8Array(CELLS * CELLS).fill(1);

  constructor(hill: HillFile, heights: Int32Array, tx: number, ty: number) {
    const W = Slope.WIDE;
    const west = (tx * TILE_SIZE - hill.west) / hill.step - 1;
    const north = (hill.north - (ty + 1) * TILE_SIZE) / hill.step - 1;
    this.lifts = new Float32Array(W * W);
    for (let r = 0; r < W; r++) {
      for (let c = 0; c < W; c++) {
        const [row, column] = [r + north, c + west];
        if (row >= 0 && column >= 0 && row < hill.rows && column < hill.columns) this.lifts[r * W + c] = heights[row * hill.columns + column]! * hill.scale;
      }
    }
    this.platforms = hill.platforms.map(({ lift, ring }) => {
      const local = ring.map(([e, n]): [number, number] => [e - tx * TILE_SIZE, (ty + 1) * TILE_SIZE - n]);
      const [xs, zs] = [local.map(([x]) => x), local.map(([, z]) => z)];
      return { lift, ring: local, west: Math.min(...xs) - MARGIN, east: Math.max(...xs) + MARGIN, north: Math.min(...zs) - MARGIN, south: Math.max(...zs) + MARGIN };
    });
    this.openings = (hill.openings ?? [])
      .map(({ ring }) => ring.map(([e, n]): [number, number] => [e - tx * TILE_SIZE, (ty + 1) * TILE_SIZE - n]))
      .filter((ring) => [0, 1].every((k) => Math.min(...ring.map((p) => p[k]!)) < TILE_SIZE && Math.max(...ring.map((p) => p[k]!)) > 0));
    this.flat = this.lifts.every((v) => v === 0);
    if (!this.flat) this.findFacets(hill.scale * 1.05);
  }

  /**
   * Finds the large squares that are two flat triangles, which tools/hills makes wherever it can, so that they are
   * drawn as two. Undoes the rounding in them too, or else hairline gaps would show between large and small ones.
   */
  private findFacets(close: number): void {
    const W = Slope.WIDE;
    for (let size = LARGEST_FACET; size > 1; size /= 2) {
      for (let row = 0; row < CELLS; row += size) {
        for (let column = 0; column < CELLS; column += size) {
          const [nw, ne, sw, se] = [this.corner(column, row), this.corner(column + size, row), this.corner(column, row + size), this.corner(column + size, row + size)];
          const at = (c: number, r: number): number => (c + r <= size ? nw + ((ne - nw) * c + (sw - nw) * r) / size : se + ((sw - se) * (size - c) + (ne - se) * (size - r)) / size);
          let even = true;
          for (let r = 0; r <= size && even; r++) for (let c = 0; c <= size && even; c++) even = Math.abs(this.corner(column + c, row + r) - at(c, r)) <= close;
          if (!even) continue;
          for (let r = 0; r <= size; r++) for (let c = 0; c <= size; c++) this.lifts[(row + r + 1) * W + column + c + 1] = at(c, r);
          for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) {
            const i = (row + r) * CELLS + column + c;
            if (this.facets[i] === 1) this.facets[i] = size;
          }
        }
      }
    }
  }

  /** The facet that a square of the tile lies in: its north-west corner, and how many squares wide it is. */
  facet(column: number, row: number): [column: number, row: number, size: number] {
    const [c, r] = [Math.min(CELLS - 1, Math.max(0, column)), Math.min(CELLS - 1, Math.max(0, row))];
    if (c !== column || r !== row) return [column, row, 1];
    const size = this.facets[r * CELLS + c]!;
    return [c - (c % size), r - (r % size), size];
  }

  /** The lift at a corner of the 2 m grid, which may be one step outside the tile. */
  corner(column: number, row: number): number {
    return this.lifts[(row + 1) * Slope.WIDE + column + 1]!;
  }

  /** How far the ground is lifted. Each square of the grid is two flat triangles, just as it is drawn. */
  ground(x: number, z: number): number {
    const c = Math.min(CELLS, Math.max(-1, Math.floor(x / STEP)));
    const r = Math.min(CELLS, Math.max(-1, Math.floor(z / STEP)));
    const fx = Math.min(1, Math.max(0, x / STEP - c));
    const fz = Math.min(1, Math.max(0, z / STEP - r));
    const [ne, sw] = [this.corner(c + 1, r), this.corner(c, r + 1)];
    if (fx + fz <= 1) {
      const nw = this.corner(c, r);
      return nw + (ne - nw) * fx + (sw - nw) * fz;
    }
    const se = this.corner(c + 1, r + 1);
    return se + (sw - se) * (1 - fx) + (ne - se) * (1 - fz);
  }

  /** How far something standing here is lifted. */
  thing(x: number, z: number): number {
    for (const p of this.platforms) {
      if (x > p.west && x < p.east && z > p.north && z < p.south && distanceTo(p.ring, x, z) < MARGIN) return p.lift;
    }
    return this.ground(x, z);
  }

  /** Which way the ground faces, evened out over the squares around. */
  normal(x: number, z: number): [number, number, number] {
    const dx = (this.ground(x + STEP / 2, z) - this.ground(x - STEP / 2, z)) / STEP;
    const dz = (this.ground(x, z + STEP / 2) - this.ground(x, z - STEP / 2)) / STEP;
    const long = Math.hypot(dx, 1, dz);
    return [-dx / long, 1 / long, -dz / long];
  }

  /** Whether everything in a square of the tile is lifted by the same. */
  level(x0: number, z0: number, x1: number, z1: number): boolean {
    const [c0, r0] = [Math.max(-1, Math.floor(x0 / STEP)), Math.max(-1, Math.floor(z0 / STEP))];
    const [c1, r1] = [Math.min(CELLS + 1, Math.ceil(x1 / STEP)), Math.min(CELLS + 1, Math.ceil(z1 / STEP))];
    const first = this.corner(Math.min(c0, CELLS + 1), Math.min(r0, CELLS + 1));
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (this.corner(c, r) !== first) return false;
    return true;
  }
}

const read = new Map<Place, Promise<{ hill: HillFile; heights: Int32Array }>>();

/** Undoes the differences in a hill's file. */
export function heightsOf({ heights, columns, rows }: HillFile): Int32Array {
  const text = atob(heights);
  const out = new Int32Array(columns * rows);
  for (let i = 0; i < out.length; i++) {
    const v = ((text.charCodeAt(i * 2) | (text.charCodeAt(i * 2 + 1) << 8)) << 16) >> 16;
    const [first, top] = [i % columns === 0, i < columns];
    out[i] = v + (first ? 0 : out[i - 1]!) + (top ? 0 : out[i - columns]!) - (first || top ? 0 : out[i - columns - 1]!);
  }
  return out;
}

/** The hill in a tile, or null where the land is flat. */
export async function slopeIn(tx: number, ty: number): Promise<Slope | null> {
  const place = PLACES.find(({ tiles: [w, s, e, n] }) => tx >= w && tx <= e && ty >= s && ty <= n);
  if (!place) return null;
  if (!read.has(place)) {
    const file = place.load().then(({ default: hill }) => ({ hill, heights: heightsOf(hill) }));
    // A download that failed is tried again with the next tile.
    file.catch(() => read.delete(place));
    read.set(place, file);
  }
  const { hill, heights } = await read.get(place)!;
  const slope = new Slope(hill, heights, tx, ty);
  return slope.flat ? null : slope;
}

type Corner = number[]; // x, y, z, then whatever else the mesh has for each corner

/** Cuts a polygon in two along a straight line across the map, given how far each corner is on either side. */
function split(polygon: Corner[], side: (c: Corner) => number): [Corner[], Corner[]] {
  const parts: [Corner[], Corner[]] = [[], []];
  // One that stands on the line goes to one side only.
  if (polygon.every((c) => Math.abs(side(c)) <= TINY)) return [polygon, []];
  for (let i = 0; i < polygon.length; i++) {
    const [a, b] = [polygon[i]!, polygon[(i + 1) % polygon.length]!];
    const [da, db] = [side(a), side(b)];
    if (da <= TINY) parts[0].push(a);
    if (da >= -TINY) parts[1].push(a);
    if ((da < -TINY && db > TINY) || (da > TINY && db < -TINY)) {
      const t = da / (da - db);
      const cut = a.map((v, k) => v + (b[k]! - v) * t);
      parts[0].push(cut);
      parts[1].push(cut);
    }
  }
  return parts;
}

/** Takes what lies inside a convex ring out of a mesh. */
function cutOut(mesh: TileMesh, ring: readonly [number, number][]): TileMesh {
  const { position: p, uv, color, index } = mesh;
  const middle = [0, 1].map((k) => ring.reduce((sum, at) => sum + at[k]!, 0) / ring.length) as [number, number];
  /** How far a corner is inside each side of the ring. */
  const sides = ring.map(([ax, az], i) => {
    const [bx, bz] = ring[(i + 1) % ring.length]!;
    const long = Math.hypot(bx - ax, bz - az);
    const inside = (x: number, z: number): number => ((bx - ax) * (z - az) - (bz - az) * (x - ax)) / long;
    const turned = Math.sign(inside(...middle));
    return (c: Corner): number => inside(c[0]!, c[2]!) * turned;
  });
  const kept: number[] = [];
  const added: Corner[] = [];
  const count = p.length / 3;
  for (let i = 0; i < index.length; i += 3) {
    const triangle = [index[i]!, index[i + 1]!, index[i + 2]!];
    let inside: Corner[] = triangle.map((v) => [
      p[v * 3]!, p[v * 3 + 1]!, p[v * 3 + 2]!,
      ...(uv ? [uv[v * 2]!, uv[v * 2 + 1]!] : []),
      ...(color ? [color[v * 3]!, color[v * 3 + 1]!, color[v * 3 + 2]!] : []),
    ]);
    const outside: Corner[][] = [];
    for (const side of sides) {
      const [out, rest] = split(inside, side);
      if (out.length > 2) outside.push(out);
      inside = rest;
      if (inside.length < 3) break;
    }
    if (inside.length < 3) {
      kept.push(...triangle);
      continue;
    }
    for (const polygon of outside) {
      const first = count + added.length;
      added.push(...polygon);
      for (let k = 2; k < polygon.length; k++) kept.push(first, first + k - 1, first + k);
    }
  }
  if (!added.length && kept.length === index.length) return mesh;
  const join = (old: Float32Array, from: number, to: number): Float32Array => Float32Array.from([...old, ...added.flatMap((c) => c.slice(from, to))]);
  const after = uv ? 5 : 3;
  return {
    material: mesh.material, position: join(p, 0, 3), index: Uint32Array.from(kept),
    ...(uv ? { uv: join(uv, 3, 5) } : {}), ...(color ? { color: join(color, after, after + 3) } : {}),
  };
}

/** The number between two others that can be halved most often, the most central one if there are more. `by` is 0 if there is none. */
function roundest(from: number, to: number): { at: number; by: number } {
  for (let by = LARGEST_FACET; to - from > 1 && by >= 1; by /= 2) {
    const at = Math.round((from + to) / 2 / by) * by;
    for (const n of [at, at - by, at + by]) if (n > from && n < to) return { at: n, by };
  }
  return { at: from, by: 0 };
}

/** One of the two triangles of a facet. */
interface Half {
  column: number;
  row: number;
  size: number;
  south: boolean;
}

/** Closer than this, in metres, a corner lies on the line between two others. */
const STRAIGHT = 0.003;

/** Whether a polygon turns one way only, seen from where `up` points. */
function convex(polygon: Corner[], up: readonly number[]): boolean {
  for (let i = 0; i < polygon.length; i++) if (turn(polygon[i]!, polygon[(i + 1) % polygon.length]!, polygon[(i + 2) % polygon.length]!, up) < -STRAIGHT) return false;
  return true;
}

/** How far `c` lies to the left of the line from `a` to `b`, seen from where `up` points. */
function turn(a: Corner, b: Corner, c: Corner, up: readonly number[]): number {
  const [ux, uy, uz] = [b[0]! - a[0]!, b[1]! - a[1]!, b[2]! - a[2]!];
  const [vx, vy, vz] = [c[0]! - a[0]!, c[1]! - a[1]!, c[2]! - a[2]!];
  return ((uy * vz - uz * vy) * up[0]! + (uz * vx - ux * vz) * up[1]! + (ux * vy - uy * vx) * up[2]!) / (Math.hypot(ux, uy, uz) || 1);
}

/** Without the corners that lie on the line between their neighbours. */
function plain(polygon: Corner[], up: readonly number[]): Corner[] {
  const out = polygon.slice();
  for (let i = 0; i < out.length && out.length > 3; ) {
    const [a, b, c] = [out[(i + out.length - 1) % out.length]!, out[i]!, out[(i + 1) % out.length]!];
    if (Math.abs(turn(a, c, b, up)) < STRAIGHT) out.splice(i, 1);
    else i++;
  }
  return out;
}

/**
 * Puts the pieces that lie in one plane of one facet together again, as long as each stays convex. The triangles of
 * the flat map are long and thin, so cutting them leaves far more pieces than the ground needs. Only for meshes that
 * have nothing but a place for each corner.
 */
function together(parts: Corner[][], up: readonly number[]): Corner[][] {
  if (parts.length < 2) return parts;
  const name = (c: Corner): string => `${Math.round(c[0]! * 250)},${Math.round(c[1]! * 250)},${Math.round(c[2]! * 250)}`;
  const list = parts.map((polygon) => {
    const corners = polygon.map((c) => ({ c, id: name(c) }));
    return corners.filter(({ id }, i) => id !== corners[(i + 1) % corners.length]!.id);
  }).filter((p) => p.length >= 3);
  for (let i = 0; i < list.length; i++) {
    for (let j = 0; j < list.length; j++) {
      if (i === j) continue;
      const [one, other] = [list[i]!, list[j]!];
      // An edge of one is the same edge of the other, walked the other way.
      let joined: typeof one | undefined;
      for (let k = 0; k < one.length && !joined; k++) {
        const [a, b] = [one[k]!.id, one[(k + 1) % one.length]!.id];
        const m = other.findIndex(({ id }, n) => id === b && other[(n + 1) % other.length]!.id === a);
        if (m < 0) continue;
        const both = [...one.slice(k + 1), ...one.slice(0, k + 1), ...Array.from({ length: other.length - 2 }, (_, n) => other[(m + 2 + n) % other.length]!)];
        if (convex(both.map(({ c }) => c), up)) joined = both;
        else break;
      }
      if (!joined) continue;
      list[i] = joined;
      list.splice(j, 1);
      if (j < i) i--;
      j = -1;
    }
  }
  return list.map((p) => plain(p.map(({ c }) => c), up));
}

/** Cuts triangles along the facets of the hill, wherever the ground below is not level. */
function* pieces(triangle: Corner[], slope: Slope): Generator<{ polygon: Corner[]; half?: Half }> {
  const waiting: Corner[][] = [triangle];
  while (waiting.length) {
    const polygon = waiting.pop()!;
    if (polygon.length < 3) continue;
    let [x0, x1, z0, z1] = [Infinity, -Infinity, Infinity, -Infinity];
    for (const c of polygon) {
      x0 = Math.min(x0, c[0]!);
      x1 = Math.max(x1, c[0]!);
      z0 = Math.min(z0, c[2]!);
      z1 = Math.max(z1, c[2]!);
    }
    const [c0, c1] = [Math.floor((x0 + TINY) / STEP), Math.ceil((x1 - TINY) / STEP)];
    const [r0, r1] = [Math.floor((z0 + TINY) / STEP), Math.ceil((z1 - TINY) / STEP)];
    if (slope.level(x0 + TINY, z0 + TINY, x1 - TINY, z1 - TINY)) {
      yield { polygon };
      continue;
    }
    const [column, row, size] = slope.facet(c0, r0);
    if (c1 <= column + size && r1 <= row + size) {
      const at = (column + row + size) * STEP;
      for (const [i, part] of split(polygon, (c) => c[0]! + c[2]! - at).entries()) if (part.length >= 3) yield { polygon: part, half: { column, row, size, south: i === 1 } };
      continue;
    }
    // Along the edges of the largest squares first, so that no facet is cut for nothing.
    const [across, down] = [roundest(c0, c1), roundest(r0, r1)];
    if (across.by > down.by || (across.by === down.by && c1 - c0 >= r1 - r0)) waiting.push(...split(polygon, (c) => c[0]! - across.at * STEP));
    else waiting.push(...split(polygon, (c) => c[2]! - down.at * STEP));
  }
}

/** Lays a mesh over the hill. */
function drape(mesh: TileMesh, slope: Slope): TileMesh {
  const { position: p, uv, color, index } = mesh;
  const out: Corner[] = [];
  const normals: number[] = [];
  const triangles: number[] = [];
  const seen = new Map<string, number>();
  const halves = new Map<string, { up: readonly number[]; parts: Corner[][]; draw(polygon: Corner[]): void }>();
  const add = (c: Corner, normal: [number, number, number], lift: number): number => {
    const key = `${Math.round(c[0]! * 200)},${Math.round((c[1]! + lift) * 200)},${Math.round(c[2]! * 200)},${normal.map((v) => Math.round(v * 60)).join()}`;
    const known = seen.get(key);
    if (known !== undefined) return known;
    seen.set(key, out.length);
    normals.push(...normal);
    return out.push([c[0]!, c[1]! + lift, c[2]!, ...c.slice(3)]) - 1;
  };
  for (let i = 0; i < index.length; i += 3) {
    const corners = [index[i]!, index[i + 1]!, index[i + 2]!].map((v): Corner => [
      p[v * 3]!, p[v * 3 + 1]!, p[v * 3 + 2]!,
      ...(uv ? [uv[v * 2]!, uv[v * 2 + 1]!] : []),
      ...(color ? [color[v * 3]!, color[v * 3 + 1]!, color[v * 3 + 2]!] : []),
    ]) as [Corner, Corner, Corner];
    const [a, b, c] = corners;
    const [ux, uy, uz] = [b[0]! - a[0]!, b[1]! - a[1]!, b[2]! - a[2]!];
    const [vx, vy, vz] = [c[0]! - a[0]!, c[1]! - a[1]!, c[2]! - a[2]!];
    const [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    const long = Math.hypot(nx, ny, nz) || 1;
    const facing: [number, number, number] = [nx / long, ny / long, nz / long];
    const deep = Math.max(a[1]!, b[1]!, c[1]!) < BELOW;
    const lying = Math.abs(facing[1]) > 0.9;
    const draw = (polygon: Corner[]): void => {
      const at = polygon.map((corner) => {
        const lift = deep ? 0 : slope.ground(corner[0]!, corner[2]!);
        const up = lying && !deep ? slope.normal(corner[0]!, corner[2]!) : facing;
        return add(corner, facing[1] < 0 && lying && !deep ? [-up[0], -up[1], -up[2]] : up, lift);
      });
      for (let k = 2; k < at.length; k++) if (at[0] !== at[k - 1] && at[k - 1] !== at[k] && at[0] !== at[k]) triangles.push(at[0]!, at[k - 1]!, at[k]!);
    };
    if (deep) draw(corners);
    else for (const { polygon, half } of pieces(corners, slope)) {
      if (!half || uv || color) draw(polygon);
      else {
        // One plane of one half of a facet.
        const plane = facing[0] * a[0]! + facing[1] * a[1]! + facing[2] * a[2]!;
        const key = [half.column, half.row, Number(half.south), ...facing.map((v) => Math.round(v * 50)), Math.round(plane * 50)].join();
        const known = halves.get(key);
        if (known) known.parts.push(polygon);
        else halves.set(key, { up: facing, parts: [polygon], draw });
      }
    }
  }
  for (const { up, parts, draw } of halves.values()) together(parts, up).forEach(draw);
  const { detail: _, bounds: __, ...rest } = mesh;
  const take = (from: number, count: number): Float32Array<ArrayBuffer> => {
    const all = new Float32Array(out.length * count);
    out.forEach((c, i) => {
      for (let k = 0; k < count; k++) all[i * count + k] = c[from + k]!;
    });
    return all;
  };
  return {
    ...rest,
    position: take(0, 3),
    normal: Float32Array.from(normals),
    ...(uv ? { uv: take(3, 2) } : {}),
    ...(color ? { color: take(uv ? 5 : 3, 3) } : {}),
    index: out.length > 65535 ? Uint32Array.from(triangles) : Uint16Array.from(triangles),
  };
}

/** Lifts every corner of what stands on the hill. */
function lift(mesh: TileMesh, slope: Slope): void {
  const p = mesh.position;
  for (let i = 0; i < p.length; i += 3) p[i + 1]! += slope.thing(p[i]!, p[i + 2]!);
}

function drapeDeck(deck: TileDeck, slope: Slope): TileDeck {
  const { position, index } = drape({ material: '', position: deck.position, index: deck.index }, slope);
  return { surface: deck.surface, position, index };
}

function liftInstances({ transform: t }: TileInstances, slope: Slope): void {
  for (let i = 0; i < t.length; i += 5) {
    const [x, z] = [t[i]!, t[i + 2]!];
    t[i + 1]! += slope.thing(x, z);
  }
}

function liftBlockers(b: TileBlockers, slope: Slope): void {
  if (b.points && b.starts && b.heights) {
    for (let r = 0; r < b.starts.length; r++) {
      const to = r + 1 < b.starts.length ? b.starts[r + 1]! : b.points.length / 2;
      let [low, high] = [Infinity, -Infinity];
      for (let i = b.starts[r]!; i < to; i++) {
        const up = slope.thing(b.points[i * 2]!, b.points[i * 2 + 1]!);
        [low, high] = [Math.min(low, up), Math.max(high, up)];
      }
      if (b.heights[r * 2 + 1]! < BELOW || low > high) continue;
      b.heights[r * 2]! += low;
      b.heights[r * 2 + 1]! += high;
    }
  }
  if (b.walls) {
    const walls: number[] = [];
    for (let i = 0; i + 5 < b.walls.length; i += 6) {
      const [ax, az, bx, bz, bottom, top] = b.walls.subarray(i, i + 6) as unknown as [number, number, number, number, number, number];
      if (top < BELOW) {
        walls.push(ax, az, bx, bz, bottom, top);
        continue;
      }
      const even = Math.abs(slope.thing(ax, az) - slope.thing(bx, bz)) < TINY && slope.level(Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz));
      const parts = even ? 1 : Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / PIECE));
      for (let k = 0; k < parts; k++) {
        const [x0, z0, x1, z1] = [ax + ((bx - ax) * k) / parts, az + ((bz - az) * k) / parts, ax + ((bx - ax) * (k + 1)) / parts, az + ((bz - az) * (k + 1)) / parts];
        const [from, to] = [slope.thing(x0, z0), slope.thing(x1, z1)];
        walls.push(x0, z0, x1, z1, bottom + Math.min(from, to), top + Math.max(from, to));
      }
    }
    b.walls = Float32Array.from(walls);
  }
  if (b.circles) for (let i = 0; i + 4 < b.circles.length; i += 5) {
    if (b.circles[i + 4]! < BELOW) continue;
    const up = slope.thing(b.circles[i]!, b.circles[i + 1]!);
    b.circles[i + 3]! += up;
    b.circles[i + 4]! += up;
  }
}

/** A line of x, y, z laid over the hill, with more corners where it needs them. */
function drapeLine(p: number[], slope: Slope): number[] {
  const out: number[] = [];
  const add = (x: number, y: number, z: number): void => void out.push(x, y < BELOW ? y : y + slope.ground(x, z), z);
  for (let i = 0; i + 2 < p.length; i += 3) {
    if (i) {
      const [ax, ay, az, bx, by, bz] = p.slice(i - 3, i + 3) as [number, number, number, number, number, number];
      const parts = ay < BELOW || slope.level(Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz)) ? 1 : Math.ceil(Math.hypot(bx - ax, bz - az) / PIECE);
      for (let k = 1; k < parts; k++) add(ax + ((bx - ax) * k) / parts, ay + ((by - ay) * k) / parts, az + ((bz - az) * k) / parts);
    }
    add(p[i]!, p[i + 1]!, p[i + 2]!);
  }
  return out;
}

/** Lists in `data` whose items start with x, y and z. */
const ROWS = ['faces', 'signals', 'texts', 'stops', 'shops', 'parked', 'lamps'];
/** Lists in `data` of so many numbers for each thing, the first three of them x, y and z. */
const RUNS: Record<string, number> = { seats: 4, standing: 5, glow: 3 };

function liftData(data: Record<string, unknown>, slope: Slope): void {
  const up = (row: number[], at = 0): void => {
    if (row[at + 1]! >= BELOW) row[at + 1]! += slope.thing(row[at]!, row[at + 2]!);
  };
  for (const name of ROWS) for (const row of (data[name] ?? []) as unknown[]) if (Array.isArray(row)) up(row as number[]);
  for (const [name, step] of Object.entries(RUNS)) {
    const list = data[name] as number[] | undefined;
    for (let i = 0; list && i + 2 < list.length; i += step) up(list, i);
  }
  for (const { at } of (data['signs'] ?? []) as { at: number[] }[]) up(at);
  for (const line of (data['lines'] ?? []) as { points: number[]; level?: number }[]) if ((line.level ?? 0) >= 0) line.points = drapeLine(line.points, slope);
  for (const path of (data['paths'] ?? []) as { p: number[] }[]) path.p = drapeLine(path.p, slope);
  // Upper floors of shophouses, in centimetres: x, z, ..., and the height as the fifth. See modules/fronts/format.ts.
  for (const row of (data['fronts'] ?? []) as number[][]) row[4]! += Math.round(slope.thing(row[0]! / 100, row[1]! / 100) * 100);
}

/** The heights of a tile on the hill, 129 x 129 instead of 65 x 65. */
function raiseHeights(height: Float32Array, slope: Slope): Float32Array<ArrayBuffer> {
  const n = CELLS + 1;
  const out = new Float32Array(n * n);
  const wide = Math.sqrt(height.length);
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const [x, z] = [(c / CELLS) * (wide - 1), (r / CELLS) * (wide - 1)];
      const [x0, z0] = [Math.min(wide - 2, Math.floor(x)), Math.min(wide - 2, Math.floor(z))];
      const at = (dx: number, dz: number): number => height[(z0 + dz) * wide + x0 + dx]!;
      const north = at(0, 0) + (at(1, 0) - at(0, 0)) * (x - x0);
      const south = at(0, 1) + (at(1, 1) - at(0, 1)) * (x - x0);
      out[r * n + c] = north + (south - north) * (z - z0) + slope.corner(c, r);
    }
  }
  return out;
}

/** Leaves the openings out of what is ridden on. Nothing grows in them either. */
function openGround(ground: TileGround, openings: [number, number][][]): void {
  ground.openings = openings;
  for (let z = 0; z < TILE_SIZE; z++) {
    for (let x = 0; x < TILE_SIZE; x++) if (inOpening(openings, x + 0.5, z + 0.5)) ground.surface[z * TILE_SIZE + x] = 0;
  }
}

/** Lifts everything in a tile onto its hill. Tiles without one come back untouched. */
export async function raise(tile: Tile): Promise<Tile> {
  if (ON_THE_HILL.has(tile.layer)) return tile;
  const slope = await slopeIn(tile.tx, tile.ty);
  if (!slope) return tile;
  if (LYING.has(tile.layer)) tile.meshes = tile.meshes?.map((m) => drape(slope.openings.reduce(cutOut, m), slope));
  else tile.meshes?.forEach((m) => lift(m, slope));
  tile.instances?.forEach((i) => liftInstances(i, slope));
  tile.decks = tile.decks?.map((d) => drapeDeck(d, slope));
  if (tile.blockers) liftBlockers(tile.blockers, slope);
  if (tile.ground) {
    tile.ground.height = raiseHeights(tile.ground.height, slope);
    if (slope.openings.length) openGround(tile.ground, slope.openings);
  }
  if (tile.data) liftData(tile.data, slope);
  return tile;
}
