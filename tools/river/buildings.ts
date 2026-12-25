/** Mapped building outlines near the river. */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tileOrigin } from '../../src/world/grid.ts';
import type { P } from '../../src/modules/river/pen.ts';
import { ROOT, distance } from './ground.ts';

interface Feature {
  id: string;
  polygons: number[][][];
}

export class Buildings {
  private rings = new Map<string, P[]>();
  private hidden: Set<string>;

  /** `hidden` lists buildings that this folder draws itself. */
  constructor(hidden: string[]) {
    this.hidden = new Set(hidden);
  }

  async load(): Promise<void> {
    for (let tx = 113; tx <= 118; tx++) for (let ty = 115; ty <= 118; ty++) {
      const o = tileOrigin(tx, ty);
      const features = JSON.parse(await readFile(join(ROOT, 'data/map/buildings', `${tx}_${ty}.json`), 'utf8')) as Feature[];
      for (const { id, polygons } of features) {
        polygons.forEach(([outer], i) => {
          const ring: P[] = [];
          for (let k = 0; k < outer!.length; k += 2) ring.push([outer![k]! + o.x, outer![k + 1]! + o.z]);
          this.rings.set(i ? `${id.slice(0, 8)}#${i}` : id.slice(0, 8), ring);
        });
      }
    }
  }

  outline(id: string): P[] {
    const ring = this.rings.get(id);
    if (!ring) throw new Error(`No building ${id} near the river`);
    return ring;
  }

  /** Metres to the nearest wall that stays. Negative inside. */
  toWall(x: number, z: number): number {
    let best = Infinity;
    for (const [id, ring] of this.rings) {
      if (this.hidden.has(id)) continue;
      let inside = false;
      let near = Infinity;
      for (let i = 0; i < ring.length; i++) {
        const [a, b] = [ring[i]!, ring[(i + 1) % ring.length]!];
        near = Math.min(near, distance([x, z], a, b));
        if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
      }
      best = Math.min(best, inside ? -near : near);
    }
    return best;
  }
}
