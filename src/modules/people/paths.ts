import { tileId, tileOrigin, worldToTile } from '../../world/grid.ts';
import type { Tile } from '../../world/tilefile.ts';
import type { Room } from './room.ts';
import { STROLLS, placeAt, type Mix } from './places.ts';
import { seedOf } from './random.ts';

/** A `lane` is a narrow street that people have to themselves, down the middle. */
type Kind = 'footpath' | 'plaza' | 'cyclepath' | 'crossing' | 'steps' | 'lane';
const WALKED: readonly string[] = ['footpath', 'plaza', 'cyclepath', 'crossing', 'steps'];
/** Roads without footpaths where people walk. Traffic has to keep off these: see tools/traffic. */
const LANES: readonly string[] = ['Haji Lane'];
/** Joints this close, in metres, are one. */
const JOIN = 0.25;

interface StreetLine { id: string; kind: string; class: string; width: number; level: number; points: number[]; name?: string }

export interface Junction { x: number; z: number; paths: Path[] }

/** A stretch of footpath between two junctions. */
export interface Path {
  kind: Kind;
  /** Half the width that people use. */
  half: number;
  /** World x, y, z of each corner. */
  points: Float64Array;
  /** Metres from the start to each corner. */
  along: Float64Array;
  length: number;
  from: Junction;
  to: Junction;
  seed: number;
  busy: number;
  /** How many groups stand outside the buildings along it, for each metre on each side. */
  shops: number;
  mix: Mix;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** Where on the path people can walk, once checked. Null until then. */
  clear: Room | null;
  /** People have been put here since the rider came near. */
  filled: boolean;
  /** The crossing's signal, once looked up. Null when it has none. */
  signal?: { start: number; street: 0 | 1 } | null;
}

const isLane = (l: StreetLine): boolean => l.kind === 'road' && LANES.includes(l.name ?? '');
/** The strolls that start in a tile, a line for each stretch so that they fill up bit by bit as the rider comes near. */
function strollsIn(tx: number, ty: number, o: { x: number; z: number }): StreetLine[] {
  return STROLLS.flatMap(({ id, width, points }) => points.slice(1).flatMap((b, i) => {
    const a = points[i]!;
    const at = worldToTile(a[0], a[2]);
    if (at.tx !== tx || at.ty !== ty) return [];
    return [{ id: `${id}/${i}`, kind: 'plaza', class: 'stroll', width, level: 0, points: [a, b].flatMap(([x, y, z]) => [x - o.x, y, z - o.z]) }];
  }));
}
const keyOf = (x: number, z: number): string => `${Math.round(x / JOIN)},${Math.round(z / JOIN)}`;

/** Every loaded footpath, joined where they meet, across tile edges too. */
export class PathNetwork {
  readonly paths = new Set<Path>();
  private junctions = new Map<string, Junction>();
  private tiles = new Map<string, Path[]>();

  add(tile: Tile): void {
    const lines = ((tile.data as { lines?: StreetLine[] } | undefined)?.lines ?? []).filter((l) => (WALKED.includes(l.kind) || isLane(l)) && l.level >= 0);
    const o = tileOrigin(tile.tx, tile.ty);
    lines.push(...strollsIn(tile.tx, tile.ty, o));
    // A corner that two lines share is a junction, and so is every end.
    const uses = new Map<string, number>();
    for (const { points: p } of lines) {
      for (let i = 0; i + 2 < p.length; i += 3) {
        const key = keyOf(p[i]! + o.x, p[i + 2]! + o.z);
        const end = i === 0 || i + 3 >= p.length;
        uses.set(key, (uses.get(key) ?? 0) + (end ? 2 : 1));
      }
    }
    const made: Path[] = [];
    for (const line of lines) {
      const { points: p } = line;
      let first = 0;
      for (let i = 3; i + 2 < p.length; i += 3) {
        if ((uses.get(keyOf(p[i]! + o.x, p[i + 2]! + o.z)) ?? 0) < 2) continue;
        const path = this.join(line, first, i, o);
        if (path) made.push(path);
        first = i;
      }
    }
    this.tiles.set(tileId(tile.tx, tile.ty), made);
  }

  remove(tx: number, ty: number): void {
    const id = tileId(tx, ty);
    for (const path of this.tiles.get(id) ?? []) {
      this.paths.delete(path);
      for (const j of [path.from, path.to]) {
        j.paths = j.paths.filter((other) => other !== path);
        if (j.paths.length === 0) this.junctions.delete(keyOf(j.x, j.z));
      }
    }
    this.tiles.delete(id);
  }

  /** Something new may stand on the paths of this tile, or just beside it. */
  recheck(tx: number, ty: number): void {
    for (let y = ty - 1; y <= ty + 1; y++) {
      for (let x = tx - 1; x <= tx + 1; x++) for (const p of this.tiles.get(tileId(x, y)) ?? []) p.clear = null;
    }
  }

  private junction(x: number, z: number): Junction {
    const key = keyOf(x, z);
    const known = this.junctions.get(key) ?? { x, z, paths: [] };
    this.junctions.set(key, known);
    return known;
  }

  private join(line: StreetLine, first: number, last: number, o: { x: number; z: number }): Path | null {
    const count = (last - first) / 3 + 1;
    const points = new Float64Array(count * 3);
    const along = new Float64Array(count);
    let [minX, maxX, minZ, maxZ] = [Infinity, -Infinity, Infinity, -Infinity];
    for (let k = 0; k < count; k++) {
      const x = (points[k * 3] = line.points[first + k * 3]! + o.x);
      points[k * 3 + 1] = line.points[first + k * 3 + 1]!;
      const z = (points[k * 3 + 2] = line.points[first + k * 3 + 2]! + o.z);
      if (k > 0) along[k] = along[k - 1]! + Math.hypot(x - points[k * 3 - 3]!, z - points[k * 3 - 1]!);
      [minX, maxX, minZ, maxZ] = [Math.min(minX, x), Math.max(maxX, x), Math.min(minZ, z), Math.max(maxZ, z)];
    }
    const length = along[count - 1]!;
    if (length < 0.3) return null;
    const from = this.junction(points[0]!, points[2]!);
    const to = this.junction(points[count * 3 - 3]!, points[count * 3 - 1]!);
    const { busy, mix, shops } = placeAt((minX + maxX) / 2, (minZ + maxZ) / 2);
    const path: Path = {
      kind: isLane(line) ? 'lane' : line.kind as Kind, half: Math.max(0.35, line.width / 2 - 0.45), points, along, length, from, to, shops,
      seed: seedOf(`${line.id}/${first}`), busy, mix, minX, maxX, minZ, maxZ, clear: null, filled: false,
    };
    from.paths.push(path);
    if (to !== from) to.paths.push(path);
    this.paths.add(path);
    return path;
  }
}

export interface Spot { x: number; y: number; z: number; dx: number; dz: number }

/** The point `s` metres along a path, and the path's direction there. */
export function pointOn(path: Path, s: number, out: Spot): Spot {
  const { points: p, along } = path;
  let i = 1;
  while (i < along.length - 1 && along[i]! < s) i++;
  const step = along[i]! - along[i - 1]! || 1;
  const t = Math.min(1, Math.max(0, (s - along[i - 1]!) / step));
  const a = i * 3 - 3;
  const b = i * 3;
  out.dx = (p[b]! - p[a]!) / step;
  out.dz = (p[b + 2]! - p[a + 2]!) / step;
  out.x = p[a]! + (p[b]! - p[a]!) * t;
  out.y = p[a + 1]! + (p[b + 1]! - p[a + 1]!) * t;
  out.z = p[a + 2]! + (p[b + 2]! - p[a + 2]!) * t;
  return out;
}

export const distanceTo = (p: Path, x: number, z: number): number =>
  Math.hypot(Math.max(p.minX - x, 0, x - p.maxX), Math.max(p.minZ - z, 0, z - p.maxZ));

/** Whether (x, z) is on the path, or within `room` metres of the part that people use. */
export function isOn(path: Path, x: number, z: number, room: number): boolean {
  const reach = path.half + room;
  if (distanceTo(path, x, z) > reach) return false;
  const { points: p } = path;
  for (let i = 3; i < p.length; i += 3) {
    const [ex, ez] = [p[i]! - p[i - 3]!, p[i + 2]! - p[i - 1]!];
    const t = Math.min(1, Math.max(0, ((x - p[i - 3]!) * ex + (z - p[i - 1]!) * ez) / (ex * ex + ez * ez || 1)));
    if (Math.hypot(x - p[i - 3]! - ex * t, z - p[i - 1]! - ez * t) < reach) return true;
  }
  return false;
}
