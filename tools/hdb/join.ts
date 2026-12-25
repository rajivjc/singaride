/** Joins HDB's outlines to HDB's facts. The outlines name streets by a code, the facts by name. */

export type Use = 'residential' | 'commercial' | 'market_hawker' | 'miscellaneous' | 'multistorey_carpark' | 'precinct_pavilion';

/**
 * Finds the street behind each code. No table of codes is published, but a street's
 * block numbers give it away, together with the letters the code starts with.
 */
export function matchStreets(outlines: { code: string; block: string }[], facts: { street: string; block: string }[]): Map<string, string> {
  const group = <T>(items: T[], key: (t: T) => string, value: (t: T) => string): Map<string, Set<string>> => {
    const out = new Map<string, Set<string>>();
    for (const item of items) {
      const set = out.get(key(item)) ?? new Set();
      set.add(value(item));
      out.set(key(item), set);
    }
    return out;
  };
  const codes = group(outlines, (o) => o.code, (o) => o.block);
  const streets = group(facts, (f) => f.street, (f) => f.block);
  const scored: { code: string; street: string; score: number }[] = [];
  for (const [code, blocks] of codes) {
    for (const [street, others] of streets) {
      const shared = [...blocks].filter((b) => others.has(b)).length;
      if (!shared) continue;
      const letters = lettersMatch(code, street);
      // Blocks alone settle a long street. A short one needs the letters too.
      if (!letters && (shared < 4 || shared / Math.max(blocks.size, others.size) < 0.8)) continue;
      scored.push({ code, street, score: (2 * shared) / (blocks.size + others.size) + (letters ? 0.5 : 0) + Math.min(shared, 20) / 200 });
    }
  }
  scored.sort((a, b) => b.score - a.score || a.code.localeCompare(b.code) || a.street.localeCompare(b.street));
  const found = new Map<string, string>();
  const taken = new Set<string>();
  for (const { code, street } of scored) {
    if (found.has(code) || taken.has(street)) continue;
    found.set(code, street);
    taken.add(street);
  }
  return found;
}

const GENERIC = new Set(['JLN', 'LOR', 'BT', 'KG', 'TG', 'UPP', 'NTH', 'STH', 'ST.', 'THE']);
const LONG: Record<string, string> = { TG: 'TANJONG', BT: 'BUKIT', KG: 'KAMPONG', JLN: 'JALAN', LOR: 'LORONG', UPP: 'UPPER', NTH: 'NORTH', STH: 'SOUTH', PK: 'PARK', 'ST.': 'SAINT', "C'WEALTH": 'COMMONWEALTH' };

/** Codes are a few letters of the name, two digits and one letter: BAS02G is Bain Street. */
export function lettersMatch(code: string, street: string): boolean {
  const letters = code.replace(/\d.*$/, '');
  const words = street.replace(/'/g, '').split(' ');
  const main = words.filter((w) => !GENERIC.has(w));
  const starts = new Set([words.join(''), main.join(''), words.map((w) => LONG[w] ?? w).join('')]);
  return [...starts].some((s) => s.slice(0, 2) === letters.slice(0, 2));
}
