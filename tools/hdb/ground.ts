/** Works out what is on a block's ground floor from HDB's own numbers. */
import type { HdbBlock } from './types.ts';

export type GroundFloor = 'open' | 'shops' | 'homes';

/** Where the numbers don't settle it: open from about this year on. */
const VOID_DECKS_FROM = 1971;
/** By now every new block had a void deck, whatever its numbers look like. */
const ALWAYS_OPEN_FROM = 1978;

/** How many homes a block is short of having the same number on each of its floors. */
const short = (homes: number, floors: number): number => Math.ceil(homes / floors) * floors - homes;

/**
 * HDB publishes no list of void decks, but its counts give them away. Block 100 in
 * Lorong 1 has 192 homes on 16 storeys, 12 to a floor, so people live on the ground
 * floor. Block 217 in Lorong 8 has 96 on 25 storeys, 4 to a floor on 24 of them, so
 * its ground floor is open. A home or two is often missing, for a lift or a store.
 */
export function groundOf(b: Pick<HdbBlock, 'uses' | 'year' | 'units' | 'storeys'>): GroundFloor {
  if (b.uses?.includes('commercial') || b.uses?.includes('market_hawker')) return 'shops';
  const year = b.year ?? 1980;
  if (year >= ALWAYS_OPEN_FROM) return 'open';
  const [homes, storeys] = [b.units ?? 0, b.storeys ?? 0];
  if (storeys >= 4 && homes >= storeys * 2) {
    const [all, above] = [short(homes, storeys), short(homes, storeys - 1)];
    if (all < above && all <= 2) return 'homes';
    // An odd number on a floor is more often chance than a real plan.
    if (above < all && above <= 2 && Math.ceil(homes / (storeys - 1)) % 2 === 0) return 'open';
  }
  return year >= VOID_DECKS_FROM ? 'open' : 'homes';
}
