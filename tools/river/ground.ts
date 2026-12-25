/** The map under the river: heights, water, streets and what already stops the bike. */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tileId, tileOrigin } from '../../src/world/grid.ts';
import { GroundIndex } from '../../src/world/ground.ts';
import { unpackTile, type Tile } from '../../src/world/tilefile.ts';
import { WATER } from '../../src/modules/river/course.ts';
import type { P } from '../../src/modules/river/pen.ts';

export const ROOT = join(import.meta.dirname, '../..');
/** Where trees stand along the banks (x, z), so that tables leave them room. */
const TREES = JSON.parse(await readFile(join(import.meta.dirname, 'trees.json'), 'utf8')) as P[];
/** Tiles the river runs through, and the ones beside them. */
const AREA = { west: 112, east: 118, south: 115, north: 119 };

export interface Line {
  kind: string;
  class: string;
  name?: string;
  width: number;
  level: number;
  points: [number, number, number][];
}

async function readTile(layer: string, id: string): Promise<Tile | null> {
  try {
    return await unpackTile(new Uint8Array(await readFile(join(ROOT, 'public/tiles', layer, `${id}.tile`))).buffer);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw error;
  }
}

export class River {
  private index = new GroundIndex();
  readonly lines: Line[] = [];
  /** Walls along the water that stop the bike: [ax, az, bx, bz]. */
  readonly shore: [number, number, number, number][] = [];

  async load(): Promise<void> {
    for (let tx = AREA.west; tx <= AREA.east; tx++) {
      for (let ty = AREA.south; ty <= AREA.north; ty++) {
        const id = tileId(tx, ty);
        const o = tileOrigin(tx, ty);
        const ground = await readTile('ground', id);
        if (!ground) continue;
        this.index.add(ground);
        for (const line of (ground.data?.lines ?? []) as (Omit<Line, 'points'> & { points: number[] })[]) {
          const points: Line['points'] = [];
          for (let i = 0; i < line.points.length; i += 3) points.push([line.points[i]! + o.x, line.points[i + 1]!, line.points[i + 2]! + o.z]);
          this.lines.push({ ...line, points });
        }
        const w = ground.blockers?.walls ?? new Float32Array();
        for (let i = 0; i < w.length; i += 6) {
          if (Math.abs(w[i + 4]! - WATER) < 0.3 && w[i + 5]! > 2 && w[i + 5]! < 5) this.shore.push([w[i]! + o.x, w[i + 1]! + o.z, w[i + 2]! + o.x, w[i + 3]! + o.z]);
        }
      }
    }
  }

  /** Top of whatever is ridden on here, bridges included. */
  top(x: number, z: number): { height: number; deck: boolean; surface: string } {
    const hit = this.index.groundAt(x, z, 40);
    return hit ? { height: hit.height, deck: hit.deck, surface: hit.surface.name } : { height: 3, deck: false, surface: 'none' };
  }

  /** The ground itself, under any bridge. */
  floor(x: number, z: number): { height: number; surface: string } {
    // From far below nothing is in reach, which gives back the ground.
    const hit = this.index.groundAt(x, z, -100);
    return hit ? { height: hit.height, surface: hit.surface.name } : { height: 3, surface: 'none' };
  }

  wet(x: number, z: number): boolean {
    return this.floor(x, z).surface === 'water';
  }

  /** Metres from a point to the nearest street or path edge at ground level. Negative on it. */
  toPath(x: number, z: number): number {
    let best = Infinity;
    for (const line of this.lines) {
      if (line.level < 0) continue;
      const p = line.points;
      for (let i = 0; i + 1 < p.length; i++) best = Math.min(best, distance([x, z], [p[i]![0], p[i]![2]], [p[i + 1]![0], p[i + 1]![2]]) - line.width / 2);
    }
    return best;
  }

  /** Metres to the nearest place kept free for a tree. The trees themselves are planted after the river is built. */
  toTree(x: number, z: number): number {
    return TREES.reduce((best, [a, b]) => Math.min(best, Math.hypot(a - x, b - z)), Infinity);
  }
}

/** From a point to the segment a to b. */
export function distance([x, z]: P, [ax, az]: P, [bx, bz]: P): number {
  const l = (bx - ax) ** 2 + (bz - az) ** 2 || 1;
  const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l));
  return Math.hypot(ax + (bx - ax) * t - x, az + (bz - az) * t - z);
}
