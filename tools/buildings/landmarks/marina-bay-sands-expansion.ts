/**
 * The land south of Marina Bay Sands where its next building is starting.
 *
 * Known: the building contract was given in March 2026 and the work should end in 2030 or later.
 * Satellite pictures from Copernicus Sentinel-2, the last clear one of 12 December 2026, show bare
 * earth on the whole plot. Guessed: the machines, cabins and hoarding.
 */
import type { Site } from '../generic.ts';
import { inset, orient, type P } from '../shape.ts';
import type { Landmark } from './index.ts';
import { paint } from './kit.ts';
import { cabins, crawlerCrane, digger, earth, heap, hoarding, pilingRig, shed, stack } from './site-kit.ts';

/** World metres to tile 120_114's. */
const at = (x: number, z: number): P => [x - 768, z - 512];

function plot(site: Site): void {
  const edge = inset(orient(site.city.outline('120_114', 'e5e7a40a')), 0.4);
  earth(site, edge, ([
    [980, 590, 17], [1010, 625, 15], [960, 640, 20], [930, 690, 18], [990, 680, 14], [900, 735, 20], [945, 745, 21], [880, 770, 12], [920, 790, 14], [960, 780, 12], [975, 715, 13], [1030, 605, 10],
  ] as [number, number, number][]).map(([x, z, r]) => [...at(x, z), r]));
  hoarding(site, [...edge, edge[0]!], { high: 4.2, board: paint('#bcc3c2', 'metal'), stripe: paint('#4d5f66') });
  pilingRig(site, at(968, 632), 20);
  pilingRig(site, at(1006, 646), 110, 21);
  pilingRig(site, at(938, 704), 200);
  pilingRig(site, at(905, 752), 65, 22);
  crawlerCrane(site, at(984, 604), 300, 40);
  crawlerCrane(site, at(960, 672), 40, 44, '#c99a2a');
  crawlerCrane(site, at(926, 738), 150, 38);
  crawlerCrane(site, at(950, 780), 330, 34, '#c99a2a');
  digger(site, at(1000, 618), 70);
  digger(site, at(948, 655), 210, '#c8762a');
  digger(site, at(888, 760), 120);
  digger(site, at(975, 735), 20);
  heap(site, at(1012, 672), 9, 3.6, 0);
  heap(site, at(918, 716), 8, 3, 1);
  heap(site, at(962, 755), 10, 3.4, 2);
  heap(site, at(955, 600), 6, 2.4, 3);
  for (const [x, z, h, kind] of [
    [990, 662, 32, 'pipes'], [978, 690, 32, 'steel'], [970, 696, 32, 'steel'], [945, 726, 32, 'pipes'], [900, 778, 122, 'steel'], [1024, 632, 32, 'boards'], [935, 620, 30, 'pipes'], [930, 800, 120, 'blocks'],
  ] as const) stack(site, at(x, z), h, kind);
  shed(site, at(915, 772), 122, 34, 16);
  cabins(site, at(1002, 583), 122, 7, 3);
  cabins(site, at(1036, 628), 212, 4, 2);
}

export default {
  models: [{ name: 'Marina Bay Sands expansion site', tile: '120_114', build: plot }],
  corrections: {
    e5e7a40a: { hide: true, why: 'Still bare earth in December 2026, drawn by hand as a building site' },
  },
} satisfies Landmark;
