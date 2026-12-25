import { TILE_SIZE, tileOrigin } from './grid.ts';

/** Where someone looks from. */
export interface Look {
  x: number;
  z: number;
  /** Radians clockwise from north. */
  heading: number;
  /** Radians from the middle of the view to its side. */
  half: number;
}

/** Radians. Turning the head a little brings more into view, and a narrow phone shows little without it. */
const SPARE = 0.25;
const NARROWEST = Math.PI / 4;
/** The lens while riding, in radians from top to bottom. */
const LENS = (65 * Math.PI) / 180;

/** What a window of this shape shows, width over height. `fov` is in radians from top to bottom. */
export function lookFrom(at: { x: number; z: number; heading: number }, aspect: number, fov = LENS): Look {
  const { x, z, heading } = at;
  return { x, z, heading, half: Math.max(NARROWEST, Math.atan(Math.tan(fov / 2) * aspect)) + SPARE };
}

/** Whether any of a tile may be in view, however far off. What stands in front of it doesn't count. */
export function sees({ x, z, heading, half }: Look, tx: number, ty: number): boolean {
  const o = tileOrigin(tx, ty);
  const least = Math.cos(Math.min(half, Math.PI));
  const [fx, fz] = [Math.sin(heading), -Math.cos(heading)];
  return [0, 0.5, 1].some((east) => [0, 0.5, 1].some((south) => {
    const [dx, dz] = [o.x + east * TILE_SIZE - x, o.z + south * TILE_SIZE - z];
    return dx * fx + dz * fz >= Math.hypot(dx, dz) * least;
  }));
}
