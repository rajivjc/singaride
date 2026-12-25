/** Where the Merlion stands. The tile builder and the water jet both read this. */
export const MERLION = {
  tile: '118_116',
  /** Tile metres: x east, z south. */
  x: 153.2,
  z: 37.3,
  /** Height above the sea of the paving under it. */
  y: 3.16,
  /** Height of the bay in the ground tiles. */
  water: 0.8,
  /** Turned from due east towards the south, in radians. It looks across to Marina Bay Sands. */
  turn: 0.12,
  /** The mouth, forwards from the middle and up from the foot. */
  mouth: [1.48, 6.8],
} as const;
