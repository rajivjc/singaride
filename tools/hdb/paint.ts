/**
 * How blocks are painted. Guessed, but for the blocks in seen.ts: no open data lists paint. What is true to life is
 * that neighbours are painted together, and that estates have a new coat every few
 * years, so blocks of any age can have any of these.
 */
import type { ACCENT } from '../../src/modules/buildings/facades.ts';
import { hash } from '../buildings/look.ts';
import { SEEN } from './seen.ts';
import type { HdbBlock } from './types.ts';

export interface Scheme {
  wall: string;
  /** A paler relation of the second colour, for large areas. */
  soft: string;
  second: string;
  accent: keyof typeof ACCENT;
  /** Paint of the wide bays of windows, where it differs from the wall between them. */
  bays?: string;
}

const SCHEMES: Scheme[] = [
  { wall: '#dcd2b8', soft: '#d9a791', second: '#a8624f', accent: 'coral' },
  { wall: '#cfd3ca', soft: '#9dbfc4', second: '#3f7f8a', accent: 'turquoise' },
  { wall: '#e4d4a5', soft: '#dfba7d', second: '#a98148', accent: 'ochre' },
  { wall: '#cbd5d6', soft: '#96b0ca', second: '#3f6596', accent: 'blue' },
  { wall: '#d9d9bd', soft: '#aac49c', second: '#5a8260', accent: 'green' },
  { wall: '#decbb5', soft: '#cc9a88', second: '#7d4d45', accent: 'oxblood' },
  { wall: '#d3cbd6', soft: '#b5a6c8', second: '#776c92', accent: 'mauve' },
  { wall: '#dfd6bf', soft: '#ecd08f', second: '#bb7f48', accent: 'ochre' },
  { wall: '#ced2d5', soft: '#b4bec5', second: '#59666f', accent: 'charcoal' },
  { wall: '#e2cfbf', soft: '#e3b4ad', second: '#a05f63', accent: 'oxblood' },
];

/**
 * Where the soft colour goes: on set-back walls, on every fifth floor, on the top and bottom floors, or on the ends
 * alone. With 'towers' it goes on narrow parts that stand out in front. With 'floors' the second colour runs under
 * the windows of every floor, and with 'turns' it takes turns with the soft one there.
 */
export type Design = 'set-back' | 'bands' | 'crown' | 'ends' | 'towers' | 'floors' | 'turns';
const DESIGNS: Design[] = ['set-back', 'crown', 'bands', 'ends'];

/** Blocks 1 to 12 of a street share a coat, 13 to 24 the next, and so on. */
export function schemeOf(block: HdbBlock, part: 'homes' | 'podium' = 'homes'): { scheme: Scheme; design: Design } {
  const seen = SEEN.find((s) => s.street === block.street && (s.blocks?.includes(block.block) ?? true));
  if (seen) return { scheme: (part === 'podium' && seen.podium) || seen.scheme, design: seen.design };
  const precinct = Math.floor((parseInt(block.block, 10) || 0) / 12);
  const street = hash(block.street ?? block.id);
  return { scheme: SCHEMES[(street + precinct * 3) % SCHEMES.length]!, design: DESIGNS[(street + precinct) % DESIGNS.length]! };
}
