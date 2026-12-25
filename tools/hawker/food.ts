/** What the stalls sell. Each kind takes its sign from a trade in tools/shopfronts/catalogue.ts. */
import type { Dish } from '../../src/modules/buildings/facades.ts';
import { TRADES } from '../shopfronts/catalogue.ts';

/** What stands behind the glass and on the stove. */
export type Counter = 'roast' | 'trays' | 'pots' | 'jars' | 'drinks' | 'steamers' | 'grill';

export interface Food {
  trade: string;
  counter: Counter;
  /** The photos over the stall. */
  dishes: readonly Dish[];
}

const ALL: readonly Food[] = [
  { trade: 'chicken-rice', counter: 'roast', dishes: ['chicken-rice', 'roast-duck'] },
  { trade: 'laksa', counter: 'pots', dishes: ['laksa', 'fried-noodles'] },
  { trade: 'coffee-shop', counter: 'drinks', dishes: ['kopi', 'fruit'] },
  { trade: 'nasi-padang', counter: 'trays', dishes: ['nasi-lemak', 'curry'] },
  { trade: 'carrot-cake', counter: 'grill', dishes: ['carrot-cake', 'fried-noodles'] },
  { trade: 'noodles', counter: 'pots', dishes: ['dry-noodles', 'dumplings'] },
  { trade: 'desserts', counter: 'jars', dishes: ['ice-kacang', 'fruit'] },
  { trade: 'curry-house', counter: 'trays', dishes: ['prata', 'curry'] },
  { trade: 'fish-soup', counter: 'pots', dishes: ['fish-soup', 'dry-noodles'] },
  { trade: 'mixed-rice', counter: 'trays', dishes: ['curry', 'roast-duck'] },
  { trade: 'satay', counter: 'grill', dishes: ['satay', 'nasi-lemak'] },
  { trade: 'char-kway-teow', counter: 'grill', dishes: ['fried-noodles', 'carrot-cake'] },
  { trade: 'dim-sum', counter: 'steamers', dishes: ['dumplings', 'kueh'] },
  { trade: 'kopi', counter: 'drinks', dishes: ['kopi', 'prata'] },
  { trade: 'fishball-noodles', counter: 'pots', dishes: ['dry-noodles', 'fish-soup'] },
  { trade: 'nasi-lemak', counter: 'trays', dishes: ['nasi-lemak', 'satay'] },
  { trade: 'popiah', counter: 'jars', dishes: ['kueh', 'dumplings'] },
  { trade: 'bak-kut-teh', counter: 'pots', dishes: ['fish-soup', 'curry'] },
  { trade: 'rojak', counter: 'jars', dishes: ['fruit', 'satay'] },
  { trade: 'sweets', counter: 'jars', dishes: ['kueh', 'ice-kacang'] },
  { trade: 'seafood', counter: 'pots', dishes: ['fried-noodles', 'fish-soup'] },
  { trade: 'cakes', counter: 'jars', dishes: ['kueh', 'kopi'] },
];
/** Those whose name is on the painted sheet. */
export const KINDS_OF_FOOD: readonly Food[] = ALL.filter(({ trade }) => TRADES.some((t) => t.id === trade));

/** Paint and topping for each photo. */
export const DISH_PAINT: Record<Dish, readonly [colour: string, accent: 'moss' | 'planting' | 'oxblood' | 'coral' | 'ochre']> = {
  'chicken-rice': ['#d8b27a', 'planting'], laksa: ['#d97f3a', 'moss'], 'dry-noodles': ['#d9a24a', 'planting'], satay: ['#b56a34', 'planting'],
  'nasi-lemak': ['#c98a3a', 'planting'], prata: ['#d8a45a', 'moss'], 'carrot-cake': ['#c79a5c', 'planting'], 'fish-soup': ['#d9c69a', 'planting'],
  'ice-kacang': ['#c23f4a', 'planting'], kopi: ['#8a5230', 'ochre'], 'roast-duck': ['#a8482a', 'planting'], 'fried-noodles': ['#7d4a2c', 'planting'],
  curry: ['#c4622a', 'moss'], kueh: ['#d98aa0', 'planting'], dumplings: ['#a8804a', 'planting'], fruit: ['#d8483a', 'ochre'],
};
