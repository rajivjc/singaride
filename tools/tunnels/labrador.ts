/**
 * Where the first tunnel of Labrador lies, in metres. The wall with the two doors (tools/buildings/landmarks/labrador-battery.ts),
 * the hole in the hill (data/hills/labrador.json) and the passage (build.ts) all go by it.
 *
 * Known: two doors in this wall; tunnels here are 46 m and 63 m long and between 2.5 m and 4 m high (National Library Board).
 * Guessed: that a passage joins the doors, its width and slopes, and the room beside it.
 */
export type P = [number, number];

/** SVY21 east and north of the middle of the wall. `into` points into the hill, `along` to the right as you ride out. */
export const WALL = { at: [24654, 27628] as P, into: [-0.86514, -0.50153] as P, along: [-0.50153, 0.86514] as P };
export const TILE: P = [96, 107];

/** How far `along` each doorway is, its width, and its height above the ground before it. */
export const DOORS = [{ along: 1.6, wide: 1.5, high: 2.2 }, { along: 5.8, wide: 1.5, high: 2.2 }] as const;
/** Half the width of the passage, the height of its upright walls, and of the top of its arch. */
export const HALF = 1.2;
export const SPRING = 1.75;
export const CROWN = 2.5;
/** How thick the wall with the doors is. */
export const FRONT = 0.4;
/** How far in the passage starts to turn. With the turn it is 46 m long. */
export const STRAIGHT = 19.7;
/** The floor in there, above the sea of the map. */
export const DEEP = 22.45;
/** The hole in the ground, `into` and `along`. Beyond it the hill lies over the passage. */
export const OPENING = { into: [0.05, 6.6] as P, along: [0.15, 7.25] as P };
/** A room beside the way in: its doorway and its walls. */
export const ROOM = { door: [11.9, 13.1] as P, into: [11.1, 13.9] as P, along: [-2.1, 0.2] as P, high: 2.2 };

/** SVY21 of a place given by how far into the hill it is, and how far along the wall. */
export const spot = (into: number, along: number): P => [
  WALL.at[0] + WALL.into[0] * into + WALL.along[0] * along, WALL.at[1] + WALL.into[1] * into + WALL.along[1] * along,
];
export const local = ([e, n]: P): P => [e - TILE[0] * 256, (TILE[1] + 1) * 256 - n];
