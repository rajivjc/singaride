/** Streets of Little India as lines of world points, and spots beside them. */
import type { City } from '../../city.ts';
import type { P } from '../../shape.ts';

export interface Line { points: readonly P[] }

/** The middle of Serangoon Road from Tekka Centre to Kitchener Road, as in the ground tiles. */
export const SERANGOON: Line = {
  points: [
    [45, -2048], [70, -2091], [92, -2125], [109, -2150], [123, -2171], [149, -2211], [186, -2268], [203, -2293], [231, -2335], [256, -2374], [276, -2404],
    [296, -2434], [332, -2490], [363, -2535], [394, -2581], [430, -2629], [466, -2676], [502, -2726], [549, -2784], [589, -2833], [649, -2904], [703, -2971], [768, -3054],
  ],
};
export const BUFFALO: Line = { points: [[72, -2094], [29, -2130], [0, -2153], [-24, -2172], [-61, -2198], [-86, -2216]] };
/** The part of Campbell Lane without cars. */
export const CAMPBELL: Line = { points: [[66, -2086], [126, -2048], [166, -2026]] };

const parts = ({ points }: Line): { a: P; ux: number; uz: number; from: number; length: number }[] => {
  let from = 0;
  return points.slice(1).map((b, i) => {
    const a = points[i]!;
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const part = { a, ux: (b[0] - a[0]) / length, uz: (b[1] - a[1]) / length, from, length };
    from += length;
    return part;
  });
};
export const lengthOf = (line: Line): number => parts(line).reduce((sum, p) => sum + p.length, 0);

/** How far along the line a point is, and how far beside it, to the right of travel when positive. */
export function beside(line: Line, [x, z]: P): { along: number; side: number; distance: number } {
  return parts(line).map(({ a, ux, uz, from, length }) => {
    const [dx, dz] = [x - a[0], z - a[1]];
    const t = Math.max(0, Math.min(length, dx * ux + dz * uz));
    const side = -dx * uz + dz * ux;
    return { along: from + t, side, distance: Math.hypot(dx - ux * t, dz - uz * t) };
  }).reduce((best, p) => (p.distance < best.distance ? p : best));
}

/** A point at a distance along the line and beside it, and the direction of travel there. */
export function spot(line: Line, along: number, side: number): { at: P; ux: number; uz: number } {
  const all = parts(line);
  const { a, ux, uz, from } = all.findLast((p) => p.from <= along) ?? all[0]!;
  const d = along - from;
  return { at: [a[0] + ux * d - uz * side, a[1] + uz * d + ux * side], ux, uz };
}

/** From the middle of the street to the first building on one side, or null where there is a gap. */
export function toWall(city: City, line: Line, along: number, way: 1 | -1, most = 14): { room: number; top: number; shophouse: boolean } | null {
  for (let room = 1.5; room < most; room += 0.1) {
    const block = city.over(...spot(line, along, room * way).at).find((b) => b.look.kind !== 'canopy' && b.bottom < b.ground + 5);
    if (block) return { room, top: block.top - block.ground, shophouse: block.look.kind === 'shophouse' };
  }
  return null;
}
