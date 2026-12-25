/** What stands under and around a bridge or a station: heights, surfaces and paths, in world metres. */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { GroundHit } from '../../src/core/module.ts';
import { svy21ToWorld, tileId, tileOrigin, worldToTile } from '../../src/world/grid.ts';
import { GroundIndex } from '../../src/world/ground.ts';
import { unpackTile, type LayerIndex, type Tile } from '../../src/world/tilefile.ts';

export const ROOT = join(import.meta.dirname, '../..');
export type P = [number, number];

/** SVY21 to world metres. */
export const world = (easting: number, northing: number): P => {
  const { x, z } = svy21ToWorld(easting, northing);
  return [x, z];
};
/** A flat list of SVY21 pairs, as world points. */
export const worldPoints = (flat: number[]): P[] => {
  const out: P[] = [];
  for (let i = 0; i < flat.length; i += 2) out.push(world(flat[i]!, flat[i + 1]!));
  return out;
};

interface Path { a: P; b: P; half: number }
const CELL = 64;

export class Ground {
  private index = new GroundIndex();
  private paths = new Map<string, Path[]>();
  readonly tiles = new Set<string>();
  attribution: LayerIndex['attribution'] = [];

  async load(): Promise<this> {
    const folder = join(ROOT, 'public/tiles/ground');
    const { tiles, attribution } = JSON.parse(await readFile(join(folder, 'index.json'), 'utf8')) as LayerIndex;
    this.attribution = attribution;
    for (const id of tiles) {
      const tile = await unpackTile(new Uint8Array(await readFile(join(folder, `${id}.tile`))).buffer);
      this.index.add(tile);
      this.tiles.add(id);
      this.addPaths(tile);
    }
    return this;
  }

  private addPaths(tile: Tile): void {
    const o = tileOrigin(tile.tx, tile.ty);
    for (const l of (tile.data?.lines ?? []) as { kind: string; level: number; width: number; points: number[] }[]) {
      if (l.level !== 0) continue;
      // A street is known by its surface. Some run over paving, and there its middle has to stay free.
      const half = l.kind === 'road' ? 0.7 : l.width / 2;
      for (let i = 3; i < l.points.length; i += 3) {
        const path: Path = { a: [l.points[i - 3]! + o.x, l.points[i - 1]! + o.z], b: [l.points[i]! + o.x, l.points[i + 2]! + o.z], half };
        const middle: P = [(path.a[0] + path.b[0]) / 2, (path.a[1] + path.b[1]) / 2];
        const key = `${Math.floor(middle[0] / CELL)},${Math.floor(middle[1] / CELL)}`;
        this.paths.set(key, [...(this.paths.get(key) ?? []), path]);
      }
    }
  }

  /** The ground itself, below any bridge. Null outside the map and in a hole. */
  floor(x: number, z: number): GroundHit | null {
    return this.index.groundAt(x, z, -Infinity);
  }

  height(x: number, z: number): number {
    return this.floor(x, z)?.height ?? 3;
  }

  surface(x: number, z: number): string {
    return this.floor(x, z)?.surface.name ?? 'none';
  }

  /** The highest thing to ride on below `y`. */
  top(x: number, z: number, y = 60): number {
    return this.index.groundAt(x, z, y)?.height ?? 3;
  }

  inside(x: number, z: number): boolean {
    const { tx, ty } = worldToTile(x, z);
    return this.tiles.has(tileId(tx, ty));
  }

  /** Metres from here to the middle of the nearest path on the ground, less half its width. */
  toPath(x: number, z: number): number {
    let best = Infinity;
    const [cx, cz] = [Math.floor(x / CELL), Math.floor(z / CELL)];
    for (let i = -1; i <= 1; i++) {
      for (let j = -1; j <= 1; j++) {
        for (const { a, b, half } of this.paths.get(`${cx + i},${cz + j}`) ?? []) {
          best = Math.min(best, toSegment([x, z], a, b) - half);
        }
      }
    }
    return best;
  }

  /** True when none of the points around a circle is on one of these surfaces. */
  keepsOff(x: number, z: number, radius: number, surfaces: string[]): boolean {
    for (let i = 0; i < 9; i++) {
      const a = (i / 8) * Math.PI * 2;
      const r = i === 8 ? 0 : radius;
      if (surfaces.includes(this.surface(x + Math.cos(a) * r, z + Math.sin(a) * r))) return false;
    }
    return true;
  }
}

export function toSegment(p: P, a: P, b: P): number {
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dz * t);
}
