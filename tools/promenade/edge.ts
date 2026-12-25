/** The water's edge around the bay, measured from the ground tiles. */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { P } from '../../src/modules/river/pen.ts';
import { tileId, tileOrigin } from '../../src/world/grid.ts';
import { GroundIndex } from '../../src/world/ground.ts';
import { unpackTile, type Tile } from '../../src/world/tilefile.ts';

export const ROOT = join(import.meta.dirname, '../..');
/** Height of the bay, as in the ground tiles. */
export const WATER = 0.8;
/** Tiles around the bay: west, south, east, north. */
const AREA = [117, 113, 121, 118] as const;

export interface Way {
  kind: string;
  class: string;
  name?: string;
  width: number;
  level: number;
  points: [number, number, number][];
}

/** One unbroken shoreline. The water is on the right of travel. */
export interface Shore {
  points: P[];
  /** Metres from the start to each point. */
  along: number[];
  length: number;
}

export interface Spot {
  at: P;
  /** Unit vector along the shore, with the water on its right. */
  dir: P;
}

export const span = (a: P, b: P): number => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** From a point to the segment a to b. */
export function distance([x, z]: P, [ax, az]: P, [bx, bz]: P): number {
  const l = (bx - ax) ** 2 + (bz - az) ** 2 || 1;
  const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l));
  return Math.hypot(ax + (bx - ax) * t - x, az + (bz - az) * t - z);
}

export async function readTile(layer: string, id: string): Promise<Tile | null> {
  try {
    return await unpackTile(new Uint8Array(await readFile(join(ROOT, 'public/tiles', layer, `${id}.tile`))).buffer);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw error;
  }
}

export class Bay {
  private index = new GroundIndex();
  readonly ways: Way[] = [];
  readonly shores: Shore[] = [];
  /** Streets and paths on the ground, those overhead, and what other layers have put at bike height. */
  private onGround = new Lines();
  private overhead = new Lines();
  private solid = new Lines();

  async load(others: readonly string[]): Promise<void> {
    const pieces: [P, P][] = [];
    for (let tx = AREA[0]; tx <= AREA[2]; tx++) {
      for (let ty = AREA[1]; ty <= AREA[3]; ty++) {
        const id = tileId(tx, ty);
        const o = tileOrigin(tx, ty);
        const ground = await readTile('ground', id);
        if (!ground) continue;
        this.index.add(ground);
        for (const line of (ground.data?.lines ?? []) as (Omit<Way, 'points'> & { points: number[] })[]) {
          const points: Way['points'] = [];
          for (let i = 0; i < line.points.length; i += 3) points.push([line.points[i]! + o.x, line.points[i + 1]!, line.points[i + 2]! + o.z]);
          this.ways.push({ ...line, points });
          const lines = line.level === 0 ? this.onGround : line.level > 0 ? this.overhead : null;
          for (let i = 1; i < points.length; i++) lines?.add([points[i - 1]![0], points[i - 1]![2]], [points[i]![0], points[i]![2]], line.width / 2);
        }
        const w = ground.blockers?.walls ?? new Float32Array();
        for (let i = 0; i < w.length; i += 6) {
          if (Math.abs(w[i + 4]! - WATER) < 0.3 && w[i + 5]! < 5) pieces.push([[w[i]! + o.x, w[i + 1]! + o.z], [w[i + 2]! + o.x, w[i + 3]! + o.z]]);
        }
        for (const layer of others) this.addSolid(await readTile(layer, id), o.x, o.z);
      }
    }
    this.shores.push(...this.join(pieces));
  }

  private addSolid(tile: Tile | null, x: number, z: number): void {
    if (!tile?.blockers) return;
    const { walls = [], circles = [], points = [], starts = [], heights = [] } = tile.blockers;
    const low = (bottom: number, top: number): boolean => bottom < 4.6 && top > 3.4;
    for (let i = 0; i < walls.length; i += 6) {
      if (low(walls[i + 4]!, walls[i + 5]!)) this.solid.add([walls[i]! + x, walls[i + 1]! + z], [walls[i + 2]! + x, walls[i + 3]! + z], 0);
    }
    for (let i = 0; i < circles.length; i += 5) {
      const at: P = [circles[i]! + x, circles[i + 1]! + z];
      if (low(circles[i + 3]!, circles[i + 4]!)) this.solid.add(at, at, circles[i + 2]!);
    }
    for (let r = 0; r < starts.length; r++) {
      if (!low(heights[r * 2]!, heights[r * 2 + 1]!)) continue;
      const [from, to] = [starts[r]!, starts[r + 1] ?? points.length / 2];
      for (let i = from; i < to; i++) {
        const j = i + 1 < to ? i + 1 : from;
        this.solid.add([points[i * 2]! + x, points[i * 2 + 1]! + z], [points[j * 2]! + x, points[j * 2 + 1]! + z], 0);
      }
    }
  }

  /** Joins the map's short wall pieces, each turned so that the water is on its right. */
  private join(raw: [P, P][]): Shore[] {
    const left = new Set(raw.flatMap(([a, b]): [P, P][] => {
      const l = span(a, b);
      if (l < 0.02) return [];
      const [nx, nz] = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
      const [mx, mz] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const count = (side: number): number => [0.8, 1.6, 2.4].filter((k) => this.wet(mx + nx * k * side, mz + nz * k * side)).length;
      const lean = count(1) - count(-1);
      return lean ? [lean > 0 ? [a, b] : [b, a]] : [];
    }));
    const out: Shore[] = [];
    const close = (p: P, q: P): boolean => span(p, q) < 0.35;
    while (left.size) {
      const first = [...left][0]!;
      left.delete(first);
      const points: P[] = [...first];
      for (let grown = true; grown;) {
        grown = false;
        for (const piece of left) {
          if (close(piece[0], points.at(-1)!)) points.push(piece[1]);
          else if (close(piece[1], points[0]!)) points.unshift(piece[0]);
          else continue;
          left.delete(piece);
          grown = true;
        }
      }
      const shore = measured(points);
      if (shore.length > 1) out.push(shore);
    }
    return out;
  }

  /**
   * The shore from the place nearest `from` to the place nearest `to`, or a whole shoreline without `to`.
   * Comes in several parts where a bridge or jetty lands in between, and is empty if the map has changed too much.
   */
  between(from: P, to?: P): Shore[] {
    const close = (p: P): { shore: Shore; s: number; off: number }[] => this.shores.map((shore) => ({ shore, ...nearest(shore, p) })).filter((n) => n.off < 5).sort((a, b) => a.off - b.off);
    if (!to) return close(from).slice(0, 1).map((n) => n.shore);
    let best: { parts: Shore[]; off: number } | null = null;
    for (const start of close(from)) {
      for (const end of close(to)) {
        const parts: Shore[] = [];
        let { shore, s } = start;
        for (let hops = 0; hops < 5; hops++) {
          if (shore === end.shore && end.s > s) {
            parts.push(cut(shore, s, end.s));
            const off = start.off + end.off + hops * 3;
            if (!best || off < best.off) best = { parts, off };
            break;
          }
          parts.push(cut(shore, s, shore.length));
          const last = shore.points.at(-1)!;
          const next = this.shores.filter((other) => other !== shore && span(other.points[0]!, last) < 9).sort((a, b) => span(a.points[0]!, last) - span(b.points[0]!, last))[0];
          if (!next) break;
          [shore, s] = [next, 0];
        }
      }
    }
    return (best?.parts ?? []).filter((part) => part.length > 1);
  }

  private ground(x: number, z: number): { height: number; surface: string } | null {
    // From far below, nothing but the ground itself is in reach.
    const hit = this.index.groundAt(x, z, -100);
    return hit && { height: hit.height, surface: hit.surface.name };
  }

  wet(x: number, z: number): boolean {
    return this.surface(x, z) === 'water';
  }

  surface(x: number, z: number): string {
    return this.ground(x, z)?.surface ?? 'none';
  }

  /** Where the wheels go. */
  height(x: number, z: number): number {
    return this.ground(x, z)?.height ?? 3;
  }

  /** Metres to the edge of the nearest street or path on the ground. Negative on it. */
  toWay(x: number, z: number): number {
    return this.onGround.from(x, z);
  }

  /** Whether a bridge or flyover is close overhead. */
  under(x: number, z: number): boolean {
    return this.overhead.from(x, z) < 1;
  }

  /** Metres to the nearest thing that another layer has built. */
  toSolid(x: number, z: number): number {
    return this.solid.from(x, z);
  }
}

const CELL = 16;

/** Straight lines with a thickness, sorted into cells so that the nearest is found quickly. */
class Lines {
  private cells = new Map<string, [P, P, number][]>();

  add(a: P, b: P, half: number): void {
    // Listed in every cell from which it could be the nearest within a cell's width.
    const reach = half + CELL;
    for (let i = Math.floor((Math.min(a[0], b[0]) - reach) / CELL); i <= (Math.max(a[0], b[0]) + reach) / CELL; i++) {
      for (let j = Math.floor((Math.min(a[1], b[1]) - reach) / CELL); j <= (Math.max(a[1], b[1]) + reach) / CELL; j++) {
        const key = `${i},${j}`;
        const list = this.cells.get(key);
        if (list) list.push([a, b, half]);
        else this.cells.set(key, [[a, b, half]]);
      }
    }
  }

  /** Metres to the nearest edge. Right up to 16 m; further off it says Infinity or a little too much. */
  from(x: number, z: number): number {
    const near = this.cells.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) ?? [];
    return near.reduce((best, [a, b, half]) => Math.min(best, distance([x, z], a, b) - half), Infinity);
  }
}

export function measured(raw: P[]): Shore {
  const points = raw.filter((p, i) => i === 0 || span(p, raw[i - 1]!) > 0.12);
  const along = [0];
  for (let i = 1; i < points.length; i++) along.push(along[i - 1]! + span(points[i - 1]!, points[i]!));
  return { points, along, length: along.at(-1)! };
}

/** The part of a shore between two distances from its start. */
export function cut(shore: Shore, a: number, b: number): Shore {
  const inside = shore.points.filter((_, i) => shore.along[i]! > a + 0.05 && shore.along[i]! < b - 0.05);
  return measured([spotOn(shore, a).at, ...inside, spotOn(shore, b).at]);
}

export function nearest(shore: Shore, p: P): { s: number; off: number } {
  let best = { s: 0, off: Infinity };
  for (let i = 0; i + 1 < shore.points.length; i++) {
    const [a, b] = [shore.points[i]!, shore.points[i + 1]!];
    const off = distance(p, a, b);
    if (off >= best.off) continue;
    const l = span(a, b);
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / l ** 2));
    best = { s: shore.along[i]! + t * l, off };
  }
  return best;
}

/** A place on a shore, s metres from its start and `out` metres towards the water. */
export function spotOn({ points, along, length }: Shore, s: number, out = 0): Spot {
  const k = Math.max(0, Math.min(length, s));
  let i = 0;
  while (i + 2 < along.length && along[i + 1]! < k) i++;
  const [p, q] = [points[i]!, points[i + 1]!];
  const l = along[i + 1]! - along[i]!;
  const dir: P = [(q[0] - p[0]) / l, (q[1] - p[1]) / l];
  return { at: [p[0] + dir[0] * (k - along[i]!) - dir[1] * out, p[1] + dir[1] * (k - along[i]!) + dir[0] * out], dir };
}

/** The shore moved sideways, `out` metres towards the water, with proper corners. */
export function moved({ points }: Shore, out: number): P[] {
  return points.map((p, i) => {
    const normals = [[points[i - 1], p], [p, points[i + 1]]].flatMap(([a, b]): P[] => {
      if (!a || !b) return [];
      const l = span(a, b) || 1;
      return [[-(b[1] - a[1]) / l, (b[0] - a[0]) / l]];
    });
    const sum: P = [normals.reduce((s, n) => s + n[0], 0), normals.reduce((s, n) => s + n[1], 0)];
    const l = Math.hypot(...sum) || 1;
    const n: P = [sum[0] / l, sum[1] / l];
    const reach = out / Math.max(0.5, n[0] * normals[0]![0] + n[1] * normals[0]![1]);
    return [p[0] + n[0] * reach, p[1] + n[1] * reach];
  });
}
