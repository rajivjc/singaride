/** Everything of the old estate that stands in one tile. */
import type { Site } from '../buildings/generic.ts';
import type { P, Ring } from '../buildings/shape.ts';
import type { Flat } from './blocks.ts';
import { postwar } from './postwar.ts';
import { prewar } from './prewar.ts';

/** The court inside the horseshoe of Block 78, in world metres. */
const COURT: Ring = [[-2288, 433], [-2280, 414], [-2267, 402], [-2250, 397.5], [-2239, 403], [-2196, 459], [-2242, 495], [-2286, 440]];

export function drawFlats(flats: Flat[], site: Site): void {
  const court = COURT.map(([x, z]): P => [x + site.dx, z + site.dz]);
  const horseshoe = flats.filter((f) => f.number === '78');
  for (const flat of flats) {
    if (flat.storeys === 1) continue;
    if (flat.year >= 1940) postwar(flat, site);
    else prewar(flat, site, flat.number === '78' ? horseshoe : [], flat.number === '78' ? court : null);
  }
}
