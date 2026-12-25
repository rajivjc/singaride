/** What every part of a block needs to know about it. */
import { GROUND_STOREY, SHOP_STOREY, STOREY, type Plan } from './plan.ts';
import { fits, type Side } from './kit.ts';
import type { Design, Scheme } from './paint.ts';
import type { Site } from '../buildings/generic.ts';
import type { Paint } from '../buildings/mesh.ts';
import { area, type Box, type P, type Ring } from '../buildings/shape.ts';

/** Height of the ceiling over the ground floor. */
export const CEILING = 3.4;

/** Tile metres, worked out once for each block. */
export interface Work {
  plan: Plan;
  site: Site;
  ring: Ring;
  holes: Ring[];
  sides: Side[];
  box: Box;
  /** Level it stands on: the ground, or the roof of a podium. */
  base: number;
  wall: Paint;
  second: Paint;
  accent: Scheme['accent'];
  scheme: Scheme;
  design: Design;
  /** The scheme's paler colour. */
  soft: Paint;
  inside(x: number, z: number): boolean;
}

export function levels(plan: Plan, ground: number): { base: number; top: number } {
  const base = plan.on ? levels(plan.on, ground).top : ground;
  if (plan.kind === 'pavilion') return { base, top: base + 4.2 };
  if (plan.kind !== 'homes') return { base, top: base + SHOP_STOREY * plan.storeys };
  return { base, top: base + GROUND_STOREY + STOREY * Math.max(1, plan.storeys - 1 - plan.below) };
}

/** Where the lifts are: one core in a short block, more in a long one. Never outside the walls. */
const coresOf = new WeakMap<Work, P[]>();
export function cores(work: Work): P[] {
  const known = coresOf.get(work);
  if (known) return known;
  const { ring, box, inside } = work;
  const long = box.along * 2;
  const n = area(ring) < 1300 && long < 62 ? 1 : Math.min(4, Math.max(2, Math.round(long / 45)));
  const [along, across] = [Math.min(4, box.along * 0.6), Math.min(2.4, box.across * 0.45)];
  const spots: P[] = [];
  for (let i = -20; i <= 20; i++) {
    for (let j = -8; j <= 8; j++) {
      const [u, v] = [(i / 20) * box.along, (j / 8) * box.across];
      const [x, z] = [box.cx + box.ux * u - box.uz * v, box.cz + box.uz * u + box.ux * v];
      if (inside(x, z) && fits(inside, x, z, box.ux, box.uz, along + 0.4, across + 0.4)) spots.push([x, z]);
    }
  }
  const out: P[] = [];
  for (let k = 0; k < n && spots.length; k++) {
    const u = ((k + 0.5) / n) * 2 - 1;
    const want: P = [box.cx + box.ux * u * box.along, box.cz + box.uz * u * box.along];
    const best = spots.reduce((p, q) => (Math.hypot(q[0] - want[0], q[1] - want[1]) < Math.hypot(p[0] - want[0], p[1] - want[1]) ? q : p));
    if (!out.some((o) => Math.hypot(o[0] - best[0], o[1] - best[1]) < 14)) out.push(best);
  }
  coresOf.set(work, out);
  return out;
}
