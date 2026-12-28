/**
 * Hoarding along the open edges of Little India, the Botanic Gardens, Orchard Road, Tiong Bahru,
 * HarbourFront, Labrador, Sentosa, Katong, Changi and Sembawang, so that the streets that end there don't run out into
 * the sea. Nothing like it stands there. When tiles join on one side, take that side out of `SIDES`:
 * nothing else knows about it.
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
/** Part of an edge, where the rest is open water. In metres from the north, or from the west. */
const west = (from: number, to: number): P[] => [[-PAST, to], [-PAST, from]];
const east = (from: number, to: number): P[] => [[256 + PAST, from], [256 + PAST, to]];
const south = (from: number, to: number): P[] => [[to, 256 + PAST], [from, 256 + PAST]];

const column = (x: number, from: number, to: number): string[] => Array.from({ length: to - from + 1 }, (_, i) => `${x}_${from + i}`);
const row = (y: number, from: number, to: number): string[] => Array.from({ length: to - from + 1 }, (_, i) => `${from + i}_${y}`);

const SIDES: { name: string; tiles: string[]; line: P[] }[] = [
  { name: 'Little India, east edge', tiles: column(122, 124, 132), line: EAST },
  { name: 'Orchard Road, west edge', tiles: column(102, 120, 123), line: WEST },
  { name: 'Orchard Road, south edge', tiles: row(120, 102, 104), line: SOUTH },
  { name: 'Botanic Gardens, west edge', tiles: column(98, 124, 133), line: WEST },
  { name: 'Botanic Gardens, south edge', tiles: row(124, 98, 101), line: SOUTH },
  { name: 'Botanic Gardens, north edge', tiles: row(133, 98, 109), line: NORTH },
  { name: 'Tiong Bahru, west edge', tiles: column(105, 114, 119), line: WEST },
  { name: 'Tiong Bahru, south edge', tiles: row(112, 109, 112), line: SOUTH },
  { name: 'HarbourFront, north edge', tiles: row(113, 97, 104), line: NORTH },
  { name: 'HarbourFront, west edge', tiles: column(97, 112, 113), line: WEST },
  { name: 'Labrador, west edge', tiles: column(94, 109, 111), line: WEST },
  { name: 'Labrador, west shore', tiles: ['94_108'], line: west(0, 14) },
  { name: 'Labrador, north edge', tiles: row(111, 94, 96), line: NORTH },
  { name: 'Port, east edge', tiles: column(108, 109, 111), line: EAST },
  { name: 'Port, wharf', tiles: ['108_108'], line: east(0, 135) },
  { name: 'Pulau Brani, north shore', tiles: ['108_106'], line: east(31, 256) },
  { name: 'Pulau Brani, east edge', tiles: column(108, 104, 105), line: EAST },
  { name: 'Pulau Brani, south shore', tiles: ['108_103'], line: east(0, 109) },
  { name: 'Sentosa, north shore', tiles: ['108_102'], line: east(13, 256) },
  { name: 'Sentosa, east edge', tiles: column(108, 97, 101), line: EAST },
  { name: 'Sentosa, south edge', tiles: ['108_97'], line: south(12, 256) },
  { name: 'Katong, west edge', tiles: column(128, 124, 129), line: WEST },
  { name: 'Katong, north edge', tiles: row(129, 128, 156), line: NORTH },
  { name: 'Katong, east edge', tiles: column(156, 127, 129), line: EAST },
  { name: 'Katong, east edge by the beach', tiles: ['156_126'], line: east(0, 184) },
  { name: 'Katong, south edge', tiles: row(119, 128, 133), line: SOUTH },
  { name: 'Katong, south edge by the beach', tiles: ['134_119'], line: south(0, 149) },
  { name: 'Changi, west edge', tiles: column(170, 137, 159), line: WEST },
  { name: 'Changi, west edge at Loyang', tiles: ['170_160'], line: west(172, 256) },
  { name: 'Changi, south edge', tiles: row(137, 170, 182), line: SOUTH },
  { name: 'Changi, east edge', tiles: column(182, 137, 156), line: EAST },
  { name: 'Changi, east edge at the beach', tiles: ['182_157'], line: east(2, 256) },
  { name: 'Sembawang, west edge', tiles: column(106, 188, 191), line: WEST },
  { name: 'Sembawang, south edge', tiles: row(188, 106, 113), line: SOUTH },
  { name: 'Sembawang, east edge', tiles: column(113, 188, 191), line: EAST },
];

export default {
  models: SIDES.flatMap(({ name, tiles, line }) => tiles.map((tile, i) => ({
    name: `${name} ${i + 1}`,
    tile,
    build: (site: Site) => hoarding(site, line, { high: 4, board: paint('#5d7d69', 'metal'), stripe: paint('#dfe2dc') }),
  }))),
} satisfies Landmark;
