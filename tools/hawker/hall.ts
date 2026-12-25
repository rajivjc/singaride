/** What every part of a hawker centre needs to know about it, and the small things that stand in one. */
import { KINDS_OF_FOOD } from './food.ts';
import { LONG, STOOL, STOOLS, TABLE, fixtureModel, stoolTurn, tableModel, type FixtureName, type Pair, type TableName } from '../../src/modules/hawker/kinds.ts';
import type { Place } from '../buildings/chinese.ts';
import type { Site } from '../buildings/generic.ts';
import type { Paint } from '../buildings/mesh.ts';
import { contains, type P, type Ring } from '../buildings/shape.ts';

export const plain = (colour: string): Paint => ({ facade: 'plain', colour });
export const CREAM = plain('#d8cfb8');
export const WHITE = plain('#d6d6cd');
export const STEEL = plain('#b4b8b8');
export const DUCT = plain('#c3c1b6');
export const DARK = plain('#3d4144');
export const TILED = plain('#d3d8d2');
/** Shines after dark. */
export const LAMP: Paint = { facade: 'plain', colour: '#e6e3d8', accent: 'lamp' };

/** One hall. `at` is its middle on the floor: u runs along it and v across it. Lengths are metres. */
export interface Hall {
  site: Site;
  /** The same for every build of the same hall. */
  key: string;
  at: Place;
  long: number;
  deep: number;
  ring: Ring;
  pair: Pair;
  /** Share of the usual places for people that this hall has. Less than 1 where a full hall would be too much to draw. */
  busy: number;
  /** Things that stand on the floor already. */
  taken: { u0: number; u1: number; v0: number; v1: number }[];
}

/** Whether a rectangle on the floor is inside the hall and still empty. */
export function free({ at, ring, taken }: Hall, u: number, v: number, along: number, across: number): boolean {
  for (const du of [-along, 0, along]) for (const dv of [-across, 0, across]) if (!contains(ring, ...at.p(u + du, v + dv))) return false;
  return !taken.some((t) => u + along > t.u0 && u - along < t.u1 && v + across > t.v0 && v - across < t.v1);
}
export const take = ({ taken }: Hall, u: number, v: number, along: number, across: number): void => {
  taken.push({ u0: u - along, u1: u + along, v0: v - across, v1: v + across });
};

const round = (v: number): number => Math.round(v * 1000) / 1000;
/** Hands a copy of a ready-made model to the app. Its front, local -z, faces the way that `at` does. */
function copy({ copies }: Site, model: string, x: number, y: number, z: number, yaw: number): void {
  const list = copies.get(model) ?? [];
  copies.set(model, list);
  list.push(...[x, y, z, yaw, 1].map(round));
}

/** The turn of a model whose front looks along v (1) or against it (-1). */
export const facing = (at: Place, way: number): number => Math.atan2(at.uz * way, -at.ux * way);
/** The turn that points a model's x axis along v (1) or against it (-1). */
const blowing = (at: Place, way: number): number => Math.atan2(-at.ux * way, -at.uz * way);

/** A caged fan on a post or a wall at (u, v), blowing along v. */
export function wallFan({ site, at }: Hall, u: number, v: number, high: number, way: number): void {
  const [x, y, z] = at.at(u, v + way * 0.42, high);
  copy(site, fixtureModel('wall-fan'), x, y, z, blowing(at, way));
}

/** Anything else from the list, at a height above the floor. */
export function fixture({ site, at }: Pick<Hall, 'site' | 'at'>, name: FixtureName, u: number, v: number, way = 1, high = 0): void {
  const [x, y, z] = at.at(u, v, high);
  copy(site, fixtureModel(name), x, y, z, facing(at, way));
}

const FOOD_ON_TABLES: readonly TableName[] = ['rice', 'kopi', 'bare', 'noodles', 'feast', 'rice', 'bare', 'kopi', 'noodles', 'feast', 'bare'];

/** A table with its stools, and a place to sit on each. `n` picks what is on it. */
export function table(hall: Hall, u: number, v: number, n: number, long = false): boolean {
  const { site, at, pair, busy } = hall;
  let stools = n * 3;
  const reach = long ? LONG.along + 0.1 : STOOL.out + 0.2;
  if (!free(hall, u, v, reach, long ? 0.86 : reach)) return false;
  take(hall, u, v, reach, long ? 0.86 : reach);
  const [x, z] = at.p(u, v);
  const { y } = at;
  // Round tables are turned every which way, long ones stand along the hall.
  const yaw = long ? Math.atan2(-at.uz, at.ux) : ((n * 137) % 360) * (Math.PI / 180);
  copy(site, tableModel(long ? 'long' : FOOD_ON_TABLES[n % FOOD_ON_TABLES.length]!, pair), x, y, z, yaw);
  const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
  const sit = (lx: number, lz: number, dx: number, dz: number): void => {
    // The golden ratio spreads the empty ones evenly.
    if ((stools++ * 0.618034) % 1 > busy) return;
    const turn = (px: number, pz: number): P => [px * c + pz * s, -px * s + pz * c];
    const [[px, pz], [ox, oz]] = [turn(lx, lz), turn(dx, dz)];
    site.seats?.push(...[x + px, y + STOOL.high, z + pz, Math.atan2(ox, oz)].map((k) => Math.round(k * 100) / 100));
  };
  if (long) for (const [lx, lz] of LONG.stools) sit(lx, lz, 0, lz);
  else for (let i = 0; i < STOOLS; i++) sit(Math.cos(stoolTurn(i)) * STOOL.out, Math.sin(stoolTurn(i)) * STOOL.out, Math.cos(stoolTurn(i)), Math.sin(stoolTurn(i)));
  // The bike stops at the stools, because there is no room to ride between them.
  if (long) site.blockers.rings.push({ points: at.moved(u, v).ring(1.25, 1.5), bottom: y - 0.3, top: y + TABLE.high });
  else site.blockers.circles.push([x, z, STOOL.out + 0.04, y - 0.3, y + TABLE.high]);
  return true;
}

/** Something solid that is only drawn close up still has to stop the bike. */
export function solid({ site, at }: Hall, u: number, v: number, long: number, deep: number, high: number): void {
  site.blockers.rings.push({ points: at.moved(u, v).ring(long, deep), bottom: at.y - 0.3, top: at.y + high });
}

export const foodAt = (n: number): (typeof KINDS_OF_FOOD)[number] => KINDS_OF_FOOD[n % KINDS_OF_FOOD.length]!;
