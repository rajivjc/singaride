/** What the hawker module draws. The tile builder in tools/hawker and the app both read this file. */

/** Table tops and stools, one pair of colours to a centre. */
export const PAIRS = {
  pink: ['#d79aa0', '#cb7d87'],
  timber: ['#c9a36c', '#a8502f'],
  cream: ['#d9d2bd', '#d08a2f'],
  green: ['#b3c8ba', '#3f7f6a'],
  blue: ['#cfd3cf', '#41709a'],
  white: ['#dcd9cf', '#b9bebe'],
} as const;
export type Pair = keyof typeof PAIRS;

/** Round tables that differ in what the last people left on them, and a long one for four. */
export const TABLES = ['bare', 'rice', 'noodles', 'kopi', 'feast', 'long'] as const;
export type TableName = (typeof TABLES)[number];
export const FIXTURES = ['wall-fan', 'ceiling-fan', 'tray-rack', 'bins', 'lantern', 'basin', 'fish-lamp'] as const;
export type FixtureName = (typeof FIXTURES)[number];

export const PREFIX = 'hawker-';
export const tableModel = (table: TableName, pair: Pair): string => `${PREFIX}${table}-${pair}`;
export const fixtureModel = (name: FixtureName): string => PREFIX + name;

/** Metres. `out` is from the middle of a round table to the middle of a stool. */
export const STOOL = { out: 0.86, high: 0.46, radius: 0.17 } as const;
export const TABLE = { radius: 0.56, high: 0.75 } as const;
/** Stools at a round table. There is a gap for a wheelchair or a pram. */
export const STOOLS = 5;
export const stoolTurn = (i: number): number => ((i + 0.5) / (STOOLS + 1)) * Math.PI * 2;
/** The long table: half its length and width, and where its stools stand. */
export const LONG = { along: 0.62, across: 0.34, stools: [[-0.33, -0.66], [0.33, -0.66], [-0.33, 0.66], [0.33, 0.66]] } as const;
