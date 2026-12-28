/** For landmarks on a hill. The app adds the hill when it reads a tile (src/world/hills.ts), so they are drawn on flat land. */
import { slopeIn, type Slope } from '../../../src/world/hills.ts';
import type { Site } from '../generic.ts';
import type { P } from '../shape.ts';
import type { Landmark } from './index.ts';

export interface HillTile {
  /** SVY21 metres, east then north, to metres in the tile. */
  here(p: P): P;
  /** What the app will add to the height of something at this place in the tile. */
  liftAt(p: P): number;
  /**
   * Draws something that has to stay level: all of it is lifted by what the hill is at `at`, or by `lift` if given.
   * Heights are the ones of the flat land.
   */
  rigid(site: Site, at: P, draw: () => void, lift?: number): void;
}

export async function hillTile(tile: string): Promise<HillTile> {
  const [tx, ty] = tile.split('_').map(Number) as P;
  const slope: Slope | null = await slopeIn(tx, ty);
  const liftAt = ([x, z]: P): number => slope?.thing(x, z) ?? 0;
  return {
    here: ([e, n]) => [e - tx * 256, (ty + 1) * 256 - n],
    liftAt,
    rigid(site, at, draw, lift = liftAt(at)) {
      const meshes = [site.mesh, site.details];
      const from = meshes.map((m) => m.position.length);
      draw();
      meshes.forEach((m, k) => {
        for (let i = from[k]!; i < m.position.length; i += 3) m.position[i + 1]! += lift - liftAt([m.position[i]!, m.position[i + 2]!]);
      });
    },
  };
}

export default {} satisfies Landmark;
