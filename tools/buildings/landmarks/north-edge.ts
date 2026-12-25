/**
 * Hoarding along the north edge of the map, so that the streets that end there don't run out into
 * the sea. Nothing like it stands there. Delete this file when the tiles to the north
 * join: nothing else knows about it.
 */
import type { Site } from '../generic.ts';
import type { Landmark } from './index.ts';
import { paint } from './kit.ts';
import { hoarding } from './site-kit.ts';

const ROW = 123;
const [WEST, EAST] = [113, 122];
/** Metres past the edge, so that its face stands on it and no road runs through it. */
const PAST = 0.05;

const fence = (site: Site): void =>
  hoarding(site, [[0, -PAST], [256, -PAST]], { high: 4, board: paint('#5d7d69', 'metal'), stripe: paint('#dfe2dc') });

export default {
  models: Array.from({ length: EAST - WEST + 1 }, (_, i) => ({ name: `North edge ${i + 1}`, tile: `${WEST + i}_${ROW}`, build: fence })),
} satisfies Landmark;
