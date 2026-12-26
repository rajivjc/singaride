/** The back stairs that the flats are known for: round ones, and ones that go up in a zigzag. */
import type { Mesh, Paint, V3 } from '../buildings/mesh.ts';
import type { P } from '../buildings/shape.ts';
import { circle } from '../buildings/shape.ts';
import type { Place } from '../buildings/chinese.ts';
import { FOOT, MAROON, TRIM, plain } from './paint.ts';

const TREAD = plain('#a5a39a');
const RAIL = 0.95;

/** A small balcony with solid sides, standing out along v from v0 to v1. */
function landing(mesh: Mesh, at: Place, u: number, v0: number, v1: number, wide: number, y: number, open: 'left' | 'right'): void {
  const [mid, deep] = [(v0 + v1) / 2, v1 - v0];
  at.box(mesh, u, mid, wide, deep, y - 0.16, y, TREAD);
  at.box(mesh, u, v1 - 0.05, wide, 0.1, y - 0.16, y + RAIL, TRIM);
  const s = open === 'left' ? 1 : -1;
  at.box(mesh, u + s * (wide / 2 - 0.05), mid, 0.1, deep, y - 0.16, y + RAIL, TRIM);
}

/**
 * A round stair with a solid balustrade, from h0 up to a landing at each of `floors`.
 * `at` is the axis: u runs along the back wall, and v away from it.
 */
export function spiral(mesh: Mesh, details: Mesh, at: Place, h0: number, floors: readonly number[], radius = 1.12): void {
  const top = floors.at(-1)!;
  const rise = 3.0;
  const inner = 0.12;
  const step = Math.PI / 7;
  const turn = (h: number): number => ((h - top) / rise) * Math.PI * 2 - Math.PI / 2;
  const spot = (a: number, r: number, h: number): V3 => at.at(Math.cos(a) * r, Math.sin(a) * r, h);
  const n = Math.round(((top - h0) / rise) * Math.PI * 2 / step);
  const rows = Array.from({ length: n + 1 }, (_, i) => {
    const h = h0 + ((top - h0) * i) / n;
    return { h, a: turn(h) };
  });
  const ribbon = (into: Mesh, from: (r: (typeof rows)[number]) => V3, to: (r: (typeof rows)[number]) => V3, paint: Paint): void =>
    into.sheet([rows.map(from), rows.map(to)], paint, [1, 1], true);
  // The balustrade, then from close by its thickness and the slope underneath.
  ribbon(mesh, ({ a, h }) => spot(a, radius, h - 0.24), ({ a, h }) => spot(a, radius, h + RAIL), TRIM);
  ribbon(details, ({ a, h }) => spot(a, radius, h + RAIL), ({ a, h }) => spot(a, radius - 0.1, h + RAIL), TRIM);
  ribbon(details, ({ a, h }) => spot(a, inner, h - 0.2), ({ a, h }) => spot(a, radius, h - 0.24), TREAD);
  rows.slice(1).forEach(({ h, a }, i) => {
    const before = rows[i]!;
    details.quad(spot(before.a, inner, h), spot(before.a, radius, h), spot(a, radius, h), spot(a, inner, h), TREAD);
  });
  const [x, z] = at.p(0, 0);
  mesh.walls(circle(x, z, inner, 6), at.y + h0 - 0.3, at.y + top + RAIL, TRIM);
}

/** One storey of straight stair: out along u, a turn, and back. */
function flight(mesh: Mesh, at: Place, u0: number, u1: number, v: number, wide: number, h0: number, h1: number): void {
  const p = (u: number, dv: number, h: number): V3 => at.at(u, v + dv, h);
  const half = wide / 2;
  for (const s of [-1, 1]) {
    const [a, b, c, d] = [p(u0, s * half, h0 - 0.22), p(u1, s * half, h1 - 0.22), p(u1, s * half, h1 + RAIL), p(u0, s * half, h0 + RAIL)];
    mesh.quad(a, b, c, d, TRIM);
    mesh.quad(b, a, d, c, TRIM);
  }
  const under = [p(u0, -half, h0 - 0.22), p(u1, -half, h1 - 0.22), p(u1, half, h1 - 0.22), p(u0, half, h0 - 0.22)] as const;
  mesh.quad(under[0], under[1], under[2], under[3], TREAD);
  mesh.quad(under[3], under[2], under[1], under[0], TREAD);
}

/** A stair in a zigzag beside a wing, with solid sides. `at` as for `spiral`. */
export function zigzag(mesh: Mesh, at: Place, h0: number, floors: readonly number[]): void {
  const long = 2.5;
  const wide = 0.92;
  let low = h0;
  for (const floor of floors) {
    const half = (low + floor) / 2;
    if (floor - low > 2) {
      flight(mesh, at, -long / 2, long / 2, wide / 2 + 0.04, wide, low, half);
      flight(mesh, at, long / 2, -long / 2, -wide / 2 - 0.04, wide, half, floor);
      at.box(mesh, long / 2 + 0.5, 0, 1, wide * 2 + 0.08, half - 0.2, half, TREAD);
      at.box(mesh, long / 2 + 0.98, 0, 0.1, wide * 2 + 0.08, half - 0.2, half + RAIL, TRIM);
      for (const s of [-1, 1]) at.box(mesh, long / 2 + 0.5, s * (wide + 0.02), 1, 0.1, half - 0.2, half + RAIL, TRIM);
    } else flight(mesh, at, long / 2, -long / 2, -wide / 2 - 0.04, wide, low, floor);
    landing(mesh, at, -long / 2 - 0.5, -wide - 0.04, wide + 0.04, 1, floor, 'right');
    low = floor;
  }
}

/** The little roof over the highest landing, on posts. */
export function shelter(mesh: Mesh, at: Place, u: number, v: number, wide: number, deep: number, floor: number, high = 2.35, posts: readonly P[] = [[-1, 1], [1, 1]]): void {
  at.box(mesh, u, v, wide + 0.7, deep + 0.7, floor + high, floor + high + 0.12, TRIM);
  at.box(mesh, u, v, wide + 0.8, deep + 0.8, floor + high + 0.12, floor + high + 0.34, MAROON);
  for (const [s, t] of posts) at.box(mesh, u + s * (wide / 2 - 0.1), v + t * (deep / 2 - 0.1), 0.16, 0.16, floor, floor + high, FOOT, FOOT, false);
}

export { landing };
