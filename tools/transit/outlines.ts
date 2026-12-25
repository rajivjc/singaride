/** The mapped buildings, to know where a bridge meets a wall and which outline is a station entrance. */
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { parseTileId, tileOrigin } from '../../src/world/grid.ts';
import { ROOT, type P } from './ground.ts';

export interface Outline { id: string; name?: string; class?: string; base: number; ring: P[] }

export const within = (x: number, z: number, ring: P[]): boolean => {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[i]!;
    const [bx, bz] = ring[j]!;
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
  }
  return inside;
};

const CELL = 64;

export class Outlines {
  readonly all: Outline[] = [];
  private cells = new Map<string, Outline[]>();

  async load(): Promise<this> {
    const folder = join(ROOT, 'data/map/buildings');
    for (const file of await readdir(folder)) {
      if (!/^\d+_\d+\.json$/.test(file)) continue;
      const { tx, ty } = parseTileId(file.slice(0, -5));
      const o = tileOrigin(tx, ty);
      const list = JSON.parse(await readFile(join(folder, file), 'utf8')) as { id: string; name?: string; class?: string; base: number; polygons: number[][][] }[];
      for (const { id, name, class: kind, base, polygons } of list) {
        for (const [outer] of polygons) {
          const ring: P[] = [];
          for (let i = 0; i < outer!.length; i += 2) ring.push([outer![i]! + o.x, outer![i + 1]! + o.z]);
          this.add({ id, name, class: kind, base, ring });
        }
      }
    }
    return this;
  }

  private add(b: Outline): void {
    this.all.push(b);
    const xs = b.ring.map((p) => p[0]);
    const zs = b.ring.map((p) => p[1]);
    for (let i = Math.floor(Math.min(...xs) / CELL); i <= Math.floor(Math.max(...xs) / CELL); i++) {
      for (let j = Math.floor(Math.min(...zs) / CELL); j <= Math.floor(Math.max(...zs) / CELL); j++) {
        const key = `${i},${j}`;
        this.cells.set(key, [...(this.cells.get(key) ?? []), b]);
      }
    }
  }

  /** The building here that reaches the ground, if any. */
  at(x: number, z: number): Outline | null {
    return this.cells.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`)?.find((b) => !b.base && within(x, z, b.ring)) ?? null;
  }
}
