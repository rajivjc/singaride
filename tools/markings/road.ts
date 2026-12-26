/** The drawn road surface, from the ground tiles, and how to lay flat shapes on it. */
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { TILE_SIZE, parseTileId, tileId, tileOrigin, worldToTile } from '../../src/world/grid.ts';
import { unpackTile, type Tile } from '../../src/world/tilefile.ts';

export type Point = readonly [x: number, z: number];

/** Which of several stacked roads a shape belongs to, as LTA numbers them. */
export const GROUND = 2;
const TUNNEL = 8;

/** Height of ground-level roads. Anything else is a bridge, a ramp or a tunnel. */
const LAND = 3;
const FLAT = 0.004;
/** Surfaces this close in height are the same road, drawn twice where pieces overlap. */
const SAME = 0.4;
const CELL = 8;
const CELLS = TILE_SIZE / CELL;

/** Local corners, x y z three times over, and whether it lies flat at land height. */
interface Triangle {
  p: number[];
  flat: boolean;
}

/** A piece of a shape on the road: local x, y, z of each corner. */
export interface Laid {
  tile: RoadTile;
  corners: [number, number, number][];
}

export class RoadTile {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  readonly tile: Tile;
  readonly triangles: Triangle[] = [];
  private readonly cells: number[][] = Array.from({ length: CELLS * CELLS }, () => []);
  private readonly stones: number[][][] = Array.from({ length: CELLS * CELLS }, () => []);

  constructor(tile: Tile) {
    this.tile = tile;
    this.id = tileId(tile.tx, tile.ty);
    ({ x: this.x, z: this.z } = tileOrigin(tile.tx, tile.ty));
    for (const { material, position: v, index } of tile.meshes ?? []) {
      if (material !== 'road' && material !== 'kerb') continue;
      for (let i = 0; i < index.length; i += 3) {
        const p = [0, 1, 2].flatMap((k) => [...v.subarray(index[i + k]! * 3, index[i + k]! * 3 + 3)]);
        if (Math.abs(area2(p)) < 1e-6) continue;
        if (material === 'kerb') {
          this.eachCell(p[0]!, p[2]!, p[3]!, p[5]!, p[6]!, p[8]!, (cell) => cell.push(p), this.stones);
          continue;
        }
        const flat = [p[1]!, p[4]!, p[7]!].every((y) => Math.abs(y - LAND) < FLAT);
        const n = this.triangles.push({ p, flat }) - 1;
        this.eachCell(p[0]!, p[2]!, p[3]!, p[5]!, p[6]!, p[8]!, (cell) => cell.push(n), this.cells);
      }
    }
  }

  private eachCell<T>(ax: number, az: number, bx: number, bz: number, cx: number, cz: number, fn: (cell: T[]) => void, cells: T[][]): void {
    const lo = (a: number, b: number, c: number) => Math.max(0, Math.floor(Math.min(a, b, c) / CELL));
    const hi = (a: number, b: number, c: number) => Math.min(CELLS - 1, Math.floor(Math.max(a, b, c) / CELL));
    for (let j = lo(az, bz, cz); j <= hi(az, bz, cz); j++) {
      for (let i = lo(ax, bx, cx); i <= hi(ax, bx, cx); i++) fn(cells[j * CELLS + i]!);
    }
  }

  /** Triangles whose cell overlaps the box. */
  near(minX: number, minZ: number, maxX: number, maxZ: number): Set<number> {
    const out = new Set<number>();
    this.eachCell(minX, minZ, maxX, maxZ, minX, minZ, (cell) => cell.forEach((n) => out.add(n)), this.cells);
    return out;
  }

  /** Whether a kerb stone stands at a point. There is none where the kerb is lowered. */
  kerbAt(x: number, z: number): boolean {
    let found = false;
    this.eachCell(x, z, x, z, x, z, (cell) => {
      for (const p of cell) found ||= covers(p, x, z);
    }, this.stones);
    return found;
  }

  surfaceAt(x: number, z: number): number {
    const i = Math.min(TILE_SIZE - 1, Math.max(0, Math.floor(x)));
    const j = Math.min(TILE_SIZE - 1, Math.max(0, Math.floor(z)));
    return this.tile.ground!.surface[j * TILE_SIZE + i]!;
  }
}

const area2 = (p: number[]): number => (p[3]! - p[0]!) * (p[8]! - p[2]!) - (p[6]! - p[0]!) * (p[5]! - p[2]!);

function heightOn(p: number[], x: number, z: number): number {
  const d = area2(p);
  const u = ((x - p[0]!) * (p[8]! - p[2]!) - (p[6]! - p[0]!) * (z - p[2]!)) / d;
  const v = ((p[3]! - p[0]!) * (z - p[2]!) - (x - p[0]!) * (p[5]! - p[2]!)) / d;
  return p[1]! + u * (p[4]! - p[1]!) + v * (p[7]! - p[1]!);
}

function covers(p: number[], x: number, z: number): boolean {
  const s = Math.sign(area2(p));
  for (let k = 0; k < 3; k++) {
    const a = k * 3;
    const b = ((k + 1) % 3) * 3;
    if (((p[b]! - p[a]!) * (z - p[a + 2]!) - (x - p[a]!) * (p[b + 2]! - p[a + 2]!)) * s < -1e-4) return false;
  }
  return true;
}

/** The part of a convex shape on the inner side of a line, which is where `side` is not negative. */
function cut(shape: Point[], side: (p: Point) => number): Point[] {
  const out: Point[] = [];
  for (let i = 0; i < shape.length; i++) {
    const p = shape[i]!;
    const q = shape[(i + 1) % shape.length]!;
    const a = side(p);
    const b = side(q);
    if (a >= 0) out.push(p);
    if (a * b < 0) {
      const t = a / (a - b);
      out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
  }
  return out;
}

export function sizeOf(shape: Point[]): number {
  let sum = 0;
  for (let i = 0; i < shape.length; i++) {
    const p = shape[i]!;
    const q = shape[(i + 1) % shape.length]!;
    sum += p[0] * q[1] - q[0] * p[1];
  }
  return Math.abs(sum) / 2;
}

function inTriangle(shape: Point[], p: number[]): Point[] {
  const s = Math.sign(area2(p));
  for (let k = 0; k < 3 && shape.length > 2; k++) {
    const ax = p[k * 3]!;
    const az = p[k * 3 + 2]!;
    const bx = p[((k + 1) % 3) * 3]!;
    const bz = p[((k + 1) % 3) * 3 + 2]!;
    shape = cut(shape, ([x, z]) => ((bx - ax) * (z - az) - (x - ax) * (bz - az)) * s);
  }
  return shape;
}

const middle = (shape: Point[]): Point => [
  shape.reduce((s, p) => s + p[0], 0) / shape.length,
  shape.reduce((s, p) => s + p[1], 0) / shape.length,
];

export class Roads {
  readonly tiles = new Map<string, RoadTile>();

  static async load(folder: string): Promise<Roads> {
    const roads = new Roads();
    const names = (await readdir(folder)).filter((f) => f.endsWith('.tile')).sort();
    const tiles = await Promise.all(names.map(async (name) => unpackTile(new Uint8Array(await readFile(join(folder, name))).buffer)));
    // Always in the same order, whichever loads first, so that the paint comes out the same every time.
    for (const tile of tiles) roads.add(tile);
    return roads;
  }

  add(tile: Tile): void {
    const road = new RoadTile(tile);
    this.tiles.set(road.id, road);
  }

  tileAt(x: number, z: number): RoadTile | undefined {
    const { tx, ty } = worldToTile(x, z);
    return this.tiles.get(tileId(tx, ty));
  }

  /** Height of the road that a point on `level` belongs to, or null where no road is drawn. */
  heightAt([x, z]: Point, level: number): number | null {
    const road = this.tileAt(x, z);
    if (!road) return null;
    x -= road.x;
    z -= road.z;
    const heights: number[] = [];
    for (const n of road.near(x, z, x, z)) {
      const { p } = road.triangles[n]!;
      if (covers(p, x, z)) heights.push(heightOn(p, x, z));
    }
    return choose(heights, level);
  }

  /**
   * Lays a convex shape, in world x and z, on the road. Whatever hangs over the
   * road's edge is cut off, and the rest follows its slopes.
   */
  lay(shape: Point[], level: number): Laid[] {
    const xs = shape.map((p) => p[0]);
    const zs = shape.map((p) => p[1]);
    const a = worldToTile(Math.min(...xs), Math.max(...zs));
    const b = worldToTile(Math.max(...xs), Math.min(...zs));
    const out: Laid[] = [];
    for (let ty = a.ty; ty <= b.ty; ty++) {
      for (let tx = a.tx; tx <= b.tx; tx++) {
        const road = this.tiles.get(tileId(tx, ty));
        if (!road) continue;
        let piece: Point[] = shape.map(([x, z]) => [x - road.x, z - road.z]);
        for (const axis of [0, 1] as const) {
          piece = cut(piece, (p) => p[axis]);
          piece = cut(piece, (p) => TILE_SIZE - p[axis]);
        }
        if (piece.length > 2) layInTile(road, piece, level, out);
      }
    }
    return out;
  }
}

/** Picks from the heights of stacked roads. */
function choose(heights: number[], level: number): number | null {
  // Roads in tunnels are below ground, and raised ones above. LTA's level says which to look for.
  const fits = heights.filter((y) => (level === GROUND ? true : level === TUNNEL ? y < LAND - 0.03 : y > LAND + 0.03));
  if (!fits.length) return null;
  const best = fits.reduce((a, b) => (Math.abs(b - LAND) < Math.abs(a - LAND) ? b : a));
  // Where two pieces of one road overlap, the upper one is what shows.
  return Math.max(...fits.filter((y) => y - best < SAME));
}

function layInTile(road: RoadTile, shape: Point[], level: number, out: Laid[]): void {
  const size = sizeOf(shape);
  if (size < 1e-4) return;
  const xs = shape.map((p) => p[0]);
  const zs = shape.map((p) => p[1]);
  const pieces: { part: Point[]; triangle: Triangle }[] = [];
  let flat = 0;
  let sloped = false;
  for (const n of road.near(Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs))) {
    const triangle = road.triangles[n]!;
    const part = inTriangle(shape, triangle.p);
    if (part.length < 3) continue;
    const covered = sizeOf(part);
    if (covered < 1e-5) continue;
    pieces.push({ part, triangle });
    if (triangle.flat) flat += covered;
    else sloped = true;
  }
  // On flat ground the shape stays whole, which saves most of the triangles.
  // The little that hangs over the edge lies hidden under the kerb.
  if (!sloped && level === GROUND && flat > size * 0.95) {
    out.push({ tile: road, corners: shape.map(([x, z]) => [x, LAND, z]) });
    return;
  }
  const parts: { part: Point[]; triangle: Triangle }[] = [];
  for (const { part, triangle } of pieces) {
    const [x, z] = middle(part);
    const here = heightOn(triangle.p, x, z);
    const all = pieces.filter((o) => covers(o.triangle.p, x, z)).map((o) => heightOn(o.triangle.p, x, z));
    const wanted = choose(all, level);
    if (wanted === null || Math.abs(here - wanted) > 1e-3) continue;
    parts.push({ part, triangle });
  }
  for (const { part, triangle } of joined(parts)) {
    out.push({ tile: road, corners: part.map(([px, pz]) => [px, heightOn(triangle.p, px, pz), pz]) });
  }
}

/** Puts neighbouring parts on one plane back together, wherever the result is still convex. */
function joined(parts: { part: Point[]; triangle: Triangle }[]): { part: Point[]; triangle: Triangle }[] {
  const out = [...parts];
  for (let i = 0; i < out.length; i++) {
    for (let j = i + 1; j < out.length; j++) {
      const a = out[i]!;
      const b = out[j]!;
      const both = hull([...a.part, ...b.part], a.part);
      if (Math.abs(sizeOf(both) - sizeOf(a.part) - sizeOf(b.part)) > 1e-3) continue;
      if (both.some(([x, z]) => Math.abs(heightOn(a.triangle.p, x, z) - heightOn(b.triangle.p, x, z)) > 0.004)) continue;
      out[i] = { part: both, triangle: a.triangle };
      out.splice(j, 1);
      j = i; // What didn't fit before may fit the larger part.
    }
  }
  return out;
}

/** The outline around points, going round the same way as `like`. */
function hull(points: Point[], like: Point[]): Point[] {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list: Point[]): Point[] => {
    const out: Point[] = [];
    for (const p of list) {
      while (out.length > 1 && turn(out.at(-2)!, out.at(-1)!, p) < 1e-5) out.pop();
      out.push(p);
    }
    return out.slice(0, -1);
  };
  const round = [...half(sorted), ...half(sorted.reverse())];
  const way = (shape: Point[]) => shape.reduce((sum, p, k) => sum + turn([0, 0], p, shape[(k + 1) % shape.length]!), 0);
  return way(round) * way(like) < 0 ? round.reverse() : round;
}

const turn = (a: Point, b: Point, c: Point): number => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);

export { parseTileId };
