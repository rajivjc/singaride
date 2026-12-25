/**
 * Hoarding along the west and east edges of Little India, so that the streets that end there don't
 * run out into the sea. Nothing like it stands there. When tiles join on one side, take that side
 * out of `SIDES`: nothing else knows about it.
 */
import type { Site } from '../generic.ts';
import type { P } from '../shape.ts';
import type { Landmark } from './index.ts';
import { paint } from './kit.ts';
import { hoarding } from './site-kit.ts';

const [SOUTH, NORTH] = [124, 132];
/** Metres past the edge, so that its face stands on it and no road runs through it. */
const PAST = 0.05;
const SIDES: { name: string; column: number; line: P[] }[] = [
  { name: 'West edge', column: 113, line: [[-PAST, 256], [-PAST, 0]] },
  { name: 'East edge', column: 122, line: [[256 + PAST, 0], [256 + PAST, 256]] },
];

export default {
  models: SIDES.flatMap(({ name, column, line }) => Array.from({ length: NORTH - SOUTH + 1 }, (_, i) => ({
    name: `${name} ${i + 1}`,
    tile: `${column}_${SOUTH + i}`,
    build: (site: Site) => hoarding(site, line, { high: 4, board: paint('#5d7d69', 'metal'), stripe: paint('#dfe2dc') }),
  }))),
} satisfies Landmark;
