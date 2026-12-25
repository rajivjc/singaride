/**
 * Where the dragon playground at Toa Payoh Lorong 6 is. The tile builder and the app both read this.
 *
 * The dragon was measured from seven photos on Wikimedia Commons: where each was taken from and
 * the shape of the dragon were worked out together, on the scale of the 20 cm tiles round the pit.
 * Its points agree with the photos to about 5 cm on the heads, slides and tail.
 */
export const PIT = {
  tile: '118_136',
  /** Middle of the pit, SVY21 east and north. */
  e: 30337.3,
  n: 34910.3,
  /** Turned clockwise from north, in radians, as OpenStreetMap has it. */
  turn: 0.026,
  /** Outside of its wall, west to east and north to south. */
  wide: 9.6,
  long: 11.2,
  wall: 0.4,
  /** Heights above the path. */
  top: 0.42,
  sand: 0.29,
} as const;

export type P = [number, number];
export type V3 = [number, number, number];

/** Things that stand on the grass around it: metres east and south of the pit's middle, along its walls. */
export const BENCH: P = [0.9, -7.1];
export const HORSE: P = [7.4, -5];
export const SIGN: P = [-9, 8];
