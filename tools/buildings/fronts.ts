/**
 * Writes down the upper floors and the backs of shophouses for the `fronts`
 * module, which builds them near the rider. Everything from the first-floor beam
 * up is here. Shopfronts, name boards and the five-foot way are not.
 */
import { ACCENTS, ACCENT } from '../../src/modules/buildings/facades.ts';
import { packFront, packRear, type Front, type FrontKind, type Rear } from '../../src/modules/fronts/format.ts';
import { nearestOn, type Block } from './city.ts';
import type { Edge, Site } from './generic.ts';
import type { Look } from './look.ts';
import type { P } from './shape.ts';

/**
 * Changes the front of one shop. Return a changed copy, null to leave the wall
 * bare (for a mural, say), or undefined if the building is not in your district.
 */
export type FrontStyle = (block: Block, front: Front) => Front | null | undefined;

/** Everything a tile knows about its shop fronts. */
export class Fronts {
  readonly rows: number[][] = [];
  readonly rears: number[][] = [];
  private styles: FrontStyle[];

  constructor(styles: FrontStyle[] = []) {
    this.styles = styles;
  }

  add(block: Block, front: Front): void {
    for (const style of this.styles) {
      const changed = style(block, front);
      if (changed === undefined) continue;
      if (changed) this.rows.push(packFront(changed));
      return;
    }
    this.rows.push(packFront(front));
  }

  addRear(rear: Rear): void {
    this.rears.push(packRear(rear));
  }
}

const hex = (colour: string): number => parseInt(colour.slice(1), 16);
/** The flat pattern shows from further off, so the front in the round has to match it. */
const KIND: Partial<Record<Look['wall'], FrontKind>> = { shutters: 'transitional', arches: 'late', deco: 'deco' };
const TRIMS = ['#e6e0d0', '#e6e0d0', '#ddd2b8', '#d9d9cf', '#cfc6b4'];

/** The front of one shop between two party walls, running from p to q. */
export function shopFront(site: Site, block: Block, edge: Edge, p: P, q: P, bottom: number, top: number, floors: number, look: Look, n: number): void {
  const width = Math.hypot(q[0] - p[0], q[1] - p[1]);
  if (floors < 1 || width < 1.6) return;
  let kind = KIND[look.wall] ?? 'transitional';
  // The oldest rows are low and plain.
  if (kind === 'transitional' && floors === 1 && n % 5 < 2) kind = 'early';
  site.fronts.add(block, {
    x: (p[0] + q[0]) / 2, z: (p[1] + q[1]) / 2, yaw: Math.atan2(edge.nx, edge.nz), width, y: bottom, floors, storey: (top - bottom) / floors,
    kind, ornament: kind === 'early' ? 0 : kind === 'late' ? 1 + (n >>> 4) % 2 : 1,
    body: hex(look.colour), trim: hex(TRIMS[(n >>> 7) % TRIMS.length]!), shutter: hex(ACCENTS[ACCENT[look.accent]]), seed: n % 1024,
    ...(look.ground === 'home' ? { tiles: null } : {}),
  });
}

const chance = (seed: number, n: number): number => {
  const x = Math.sin(seed * 12.9898 + n * 78.233) * 43758.5453;
  return x - Math.floor(x);
};
const STAIR_REACH = 0.8;
const BINS = ['#2f6b45', '#2f6b45', '#3b4146', '#2c5a86'];
const STAIRS = ['#7c8f86', '#8a8f92', '#a5533f', '#d3cfc2', '#4d6f78'];

/** The back wall over the lane, from a to b: cooling units, rainwater pipes, bins and now and then a spiral stair. */
export function shopRear(site: Site, edge: Edge, a: P, b: P, ground: number, floors: number, storey: number, seed: number): void {
  const yaw = Math.atan2(edge.nx, edge.nz);
  const at = (m: number, out = 0): P => [a[0] + ((b[0] - a[0]) * m) / edge.length + edge.nx * out, a[1] + ((b[1] - a[1]) * m) / edge.length + edge.nz * out];
  const add = (kind: Rear['kind'], [x, z]: P, y: number, size: number, colour: string): void => site.fronts.addRear({ kind, x, y, z, yaw, size, colour: hex(colour) });
  const bays = Math.floor(edge.length / 1.5);
  for (let f = 0; f < floors; f++) {
    for (let i = 0; i < Math.min(6, bays); i++) {
      if (chance(seed + f * 5, i) < 0.55) add('cooler', at(((i + 0.5) / bays) * edge.length), ground + 3.6 + f * storey, 0.9 + chance(seed, i + 9) * 0.25, '#cbc8bd');
    }
  }
  add('pipe', at(0.25), ground, 3.6 + floors * storey, chance(seed, 40) < 0.5 ? '#b9b5a8' : '#8d8f8c');
  if (edge.length > 4) add('pipe', at(edge.length * (0.35 + chance(seed, 43) * 0.3)), ground, 3.2 + floors * storey * 0.7, '#a7a294');
  // Room for something that stands on the ground, off the road and away from other walls.
  const clear = ([x, z]: P, reach: number, spare: number): boolean => {
    const [wx, wz] = [x - site.dx, z - site.dz];
    return site.city.streetsNear(wx, wz, 12).every((s) => s.level !== 0 || nearestOn(s, wx, wz).distance > s.width / 2 + reach + spare) &&
      [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].every(([dx, dz]) =>
        !site.city.over(wx + dx! * (reach + 0.3), wz + dz! * (reach + 0.3) + edge.nz * 0.3).some((o) => dx || dz ? o.look.kind !== 'shophouse' : true));
  };
  const bins = edge.length < 3 ? 0 : Math.floor(chance(seed, 44) * 3);
  for (let i = 0; i < bins; i++) {
    const m = 0.9 + i * 0.72;
    const [bx, bz] = at(m, 0.36);
    if (!clear([bx, bz], 0.3, 0)) break;
    add('bin', at(m, 0.08), ground, 1, BINS[Math.floor(chance(seed, 45 + i) * BINS.length)]!);
    site.blockers.circles.push([bx, bz, 0.33, ground, ground + 1]);
  }
  if (edge.length < 3.4 || chance(seed, 41) > 0.3) return;
  const [x, z] = at(edge.length - 1.2, STAIR_REACH + 0.12);
  if (!clear([x, z], STAIR_REACH, 0.3)) return;
  add('stair', [x, z], ground, 3.6 + (floors - 1) * storey, STAIRS[Math.floor(chance(seed, 42) * STAIRS.length)]!);
  site.blockers.circles.push([x, z, STAIR_REACH, ground, ground + 3]);
}
