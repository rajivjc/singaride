/** Everything in a hall that is not a stall: posts, lamps, fans, rows of tables, railings and notices. */
import type { Paint, V3 } from '../buildings/mesh.ts';
import { hanging, streetClear } from '../hdb/kit.ts';
import { DARK, LAMP, fixture, free, plain, solid, table, take, wallFan, type Hall } from './hall.ts';

const YELLOW = plain('#caa23a');

/** Square posts with a painted foot. `fans` hangs a caged fan on every second one, blowing towards the middle of the hall. */
export function posts(hall: Hall, us: readonly number[], v: number, high: (v: number) => number, wall: Paint, foot: Paint, fans = 0, size = 0.3): void {
  const { at, site: { mesh, details } } = hall;
  us.forEach((u, i) => {
    at.box(mesh, u, v, size, size, 0, high(v), wall, wall, false);
    at.box(details, u, v, size + 0.05, size + 0.05, 0, 1.1, foot);
    if (fans && i % 2 === 0) wallFan(hall, u, v + fans * (size / 2), 2.75, fans);
    take(hall, u, v, size / 2 + 0.05, size / 2 + 0.05);
  });
}

/** Tube lights in a row along the hall. They shine after dark, and light the floor below. */
export function tubes({ site, at }: Hall, us: readonly number[], v: number, high: number, across = false): void {
  for (const u of us) {
    const [x, y, z] = at.at(u, v, high);
    const [ux, uz] = across ? [-at.uz, at.ux] : [at.ux, at.uz];
    hanging(site.details, x, z, ux, uz, 1.3, 0.14, y - 0.08, y, LAMP);
    site.details.box(x, z, ux, uz, 1.36, 0.2, y, y + 0.04, DARK);
    site.glow?.push(...[x, y, z].map((k) => Math.round(k * 100) / 100));
  }
}

/** Rows of tables, each row half a step out of line with the one before it. `first` picks what is on them. */
export function tables(hall: Hall, from: number, to: number, rows: readonly number[], first: number, step = 2.5, long = false): void {
  let n = first;
  rows.forEach((v, r) => {
    for (let u = from + 1.1 + (r % 2 ? step / 2 : 0); u <= to - 1.1; u += step) table(hall, u, v, n++, long && n % 3 === 0);
  });
}

export const evenly = (from: number, to: number, step: number): number[] => {
  const n = Math.max(1, Math.round((to - from) / step));
  return Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);
};

/** Ceiling fans in a row. They hang 0.9 m below `high`. */
export const fans = (hall: Hall, us: readonly number[], v: number, high: number): void => {
  for (const u of us) fixture(hall, 'ceiling-fan', u, v, 1, high - 0.9);
};

/** A black railing along the edge of the hall. It stops the bike, so leave gaps wherever there is a way in. */
export function railing({ at, site }: Hall, from: number, to: number, v: number): void {
  const { details, blockers } = site;
  const { y } = at;
  for (const h of [0.12, 0.98]) details.tube([at.at(from, v, h), at.at(to, v, h)], 0.028, 4, DARK);
  for (const u of evenly(from, to, 1.9)) at.box(details, u, v, 0.055, 0.055, 0, 1.06, DARK);
  // Bars as thin sheets, two triangles a side, because there are hundreds.
  for (const u of evenly(from + 0.15, to - 0.15, 0.2)) {
    const [a, b, c, d]: V3[] = [at.at(u - 0.011, v, 0.12), at.at(u + 0.011, v, 0.12), at.at(u + 0.011, v, 0.98), at.at(u - 0.011, v, 0.98)];
    details.quad(a!, b!, c!, d!, DARK);
    details.quad(b!, a!, d!, c!, DARK);
  }
  blockers.walls.push([...at.p(from, v), ...at.p(to, v), y - 0.3, y + 1.05]);
}

/** A string of coloured bulbs, sagging a little between its hooks. */
export function bulbs({ at, site: { details } }: Hall, from: number, to: number, v: number, high: number): void {
  const us = evenly(from, to, 3.2);
  const colours = ['#d9b23a', '#c9402f', '#4b8f5a', '#d98a2f'];
  us.slice(1).forEach((u1, i) => {
    const u0 = us[i]!;
    const p = (t: number): V3 => at.at(u0 + (u1 - u0) * t, v, high - 0.22 * (1 - (t * 2 - 1) ** 2));
    details.tube([0, 0.5, 1].map(p), 0.008, 3, DARK);
    [0.12, 0.37, 0.63, 0.88].forEach((t, k) => {
      const [x, y, z] = p(t);
      details.turned(x, z, [[0, y - 0.14], [0.045, y - 0.08], [0, y]], 5, { facade: 'plain', colour: colours[(i + k) % 4]!, accent: 'lamp' });
    });
  });
}

/** Where people hand back their trays, wash their hands and throw things away. */
export function corner(hall: Hall, u: number, v: number, way: number): void {
  if (!free(hall, u, v, 1.9, 0.5)) return;
  take(hall, u, v, 1.9, 0.5);
  fixture(hall, 'tray-rack', u - 0.9, v, way);
  fixture(hall, 'bins', u + 0.7, v, way);
  solid(hall, u - 0.9, v, 1.3, 0.6, 1.5);
  solid(hall, u + 0.7, v, 1.2, 0.55, 0.8);
}

/** Wash basins with a mirror, their back towards -v when `way` is 1. */
export function wash(hall: Hall, u: number, v: number, way: number): void {
  if (!free(hall, u, v, 0.9, 0.35)) return;
  take(hall, u, v, 0.9, 0.35);
  fixture(hall, 'basin', u, v, way);
  solid(hall, u, v, 1.6, 0.5, 1);
}

/** A low yellow bar that keeps prams and trolleys off a post or a wall. */
export function bump({ at, site: { details } }: Hall, u: number, v: number, long: number): void {
  details.tube([at.at(u - long / 2, v, 0.02), at.at(u - long / 2, v, 0.3), at.at(u + long / 2, v, 0.3), at.at(u + long / 2, v, 0.02)], 0.03, 5, YELLOW);
}

/** Whether something outside the hall would stand clear of the streets. */
export const outside = ({ at, site }: Hall, u: number, v: number, room: number): boolean => streetClear(site, ...at.p(u, v), room);
