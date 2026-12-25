/**
 * What stands on the paving between the ArtScience Museum, the Helix and The Shoppes: planted beds
 * with a timber seat round them, benches and lamps. Photos show palms and beds here, but where each
 * one stands is made up. The palms and shrubs are in data/trees/placed/helix-plaza.json, so move
 * them along.
 */
import type { Site } from '../generic.ts';
import { rectangle, type P } from '../shape.ts';
import type { Landmark } from './index.ts';
import { groundAt, paint } from './kit.ts';
import { bed, bench } from './marina-plazas.ts';

const POST = paint('#55595b', 'metal');
const LAMP = paint('#f2e3bd', 'plain', 'lamp');
/** World metres to tile 120_116's. */
const at = ([x, z]: P): P => [x - 768, z];

/** The middle of each bed, the way its long side runs in degrees clockwise from east, and its length. World metres. */
export const BEDS: [x: number, z: number, turn: number, long: number][] = [
  // Along the walk from the bridge to the front of the mall.
  [1000, 111, 12, 12], [977, 122, -42, 11], [963, 135, -42, 11], [952, 149, -55, 10],
  // Between the two paths from the bridge.
  [1019, 78.5, 0, 9], [1030, 94.6, 8, 9],
];
const WIDE = 3.2;
/** Where each bench stands, and the way it looks. */
const BENCHES: [P, P][] = [[[987.8, 114.2], [-0.5, -0.87]], [[970, 129.5], [-0.67, -0.74]], [[956.5, 142], [-0.67, -0.74]], [[1019, 82.6], [0, 1]]];
const LAMPS: P[] = [[989.2, 116.6], [971.2, 130.9], [957.7, 143.4], [946.5, 157.5], [1026, 78.5], [1037.5, 97]];

function plaza(site: Site): void {
  BEDS.forEach(([x, z, turn, long], i) => {
    const a = (turn * Math.PI) / 180;
    bed(site, rectangle(...at([x, z]), Math.cos(a), Math.sin(a), long / 2, WIDE / 2), i + 40);
  });
  BENCHES.forEach(([p, f], i) => bench(site, at(p), f, i + 50));
  for (const p of LAMPS) {
    const [x, z] = at(p);
    const y = groundAt(site, x, z) + 0.12;
    site.mesh.turned(x, z, [[0.16, y - 0.1], [0.16, y + 0.25], [0.07, y + 0.3], [0.06, y + 3.8], [0.2, y + 3.85]], 8, POST);
    site.mesh.turned(x, z, [[0.18, y + 3.85], [0.3, y + 4.05], [0.3, y + 4.25], [0, y + 4.4]], 10, LAMP);
  }
}

export default {
  models: [{ name: 'Helix plaza', tile: '120_116', build: plaza }],
} satisfies Landmark;
