import type { River } from './ground.ts';
import type { P, Pen, V3 } from '../../src/modules/river/pen.ts';

/** What the parts of the river draw into. Everything is in world metres. */
export interface Scene {
  river: River;
  /** Seen from up to 1 km. */
  far: Pen;
  /** Added within 200 m. */
  near: Pen;
  /** Straight things that stop the bike: a, b, bottom, top. */
  walls: [P, P, number, number][];
  /** Round ones: x, z, radius, bottom, top. */
  posts: [number, number, number, number, number][];
  /** Copies of a model from src/modules/river/furniture.ts. */
  copies: { model: string; at: V3; yaw: number; scale: number }[];
  /** Boats tied up at the steps, seen from as far as the bridges. */
  moored: { at: V3; yaw: number }[];
  /** Places to sit, for the people. Top of the seat, facing local -z. */
  seats: { at: V3; yaw: number }[];
}

/** The same place always gives the same number, 0 to 1. */
export const chance = (x: number, z: number, n = 0): number => {
  const s = Math.sin(x * 12.9898 + z * 78.233 + n * 37.719) * 43758.5453;
  return s - Math.floor(s);
};
