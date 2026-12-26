/**
 * Hoarding along the open edges of Little India, Novena, Orchard Road and Tiong Bahru, so that the streets that end there
 * don't run out into the sea. Nothing like it stands there. When tiles join on one side, take that
 * side out of `SIDES`: nothing else knows about it.
 */
import type { Site } from '../generic.ts';
import type { P } from '../shape.ts';
import type { Landmark } from './index.ts';
import { paint } from './kit.ts';
import { hoarding } from './site-kit.ts';

/** Metres past the edge, so that its face stands on it and no road runs through it. */
const PAST = 0.05;
const WEST: P[] = [[-PAST, 256], [-PAST, 0]];
const EAST: P[] = [[256 + PAST, 0], [256 + PAST, 256]];
const NORTH: P[] = [[0, -PAST], [256, -PAST]];
const SOUTH: P[] = [[256, 256 + PAST], [0, 256 + PAST]];

const column = (x: number, from: number, to: number): string[] => Array.from({ length: to - from + 1 }, (_, i) => `${x}_${from + i}`);
const row = (y: number, from: number, to: number): string[] => Array.from({ length: to - from + 1 }, (_, i) => `${from + i}_${y}`);

const SIDES: { name: string; tiles: string[]; line: P[] }[] = [
  { name: 'Little India, east edge', tiles: column(122, 124, 132), line: EAST },
  { name: 'Novena, west edge', tiles: column(110, 128, 132), line: WEST },
  { name: 'Orchard Road, west edge', tiles: column(102, 120, 127), line: WEST },
  { name: 'Orchard Road, south edge', tiles: row(120, 102, 104), line: SOUTH },
  { name: 'Orchard Road, north edge', tiles: row(127, 102, 109), line: NORTH },
  { name: 'Tiong Bahru, west edge', tiles: column(105, 112, 119), line: WEST },
  { name: 'Tiong Bahru, south edge', tiles: row(112, 105, 112), line: SOUTH },
];

export default {
  models: SIDES.flatMap(({ name, tiles, line }) => tiles.map((tile, i) => ({
    name: `${name} ${i + 1}`,
    tile,
    build: (site: Site) => hoarding(site, line, { high: 4, board: paint('#5d7d69', 'metal'), stripe: paint('#dfe2dc') }),
  }))),
} satisfies Landmark;
