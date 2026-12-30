import { Vector3 } from 'three';
import type { Goal } from '../swing/goals.ts';
import type { SwingPhysics } from '../swing/physics.ts';
import edges from './edges.json' with { type: 'json' };
import tops from './tops.json' with { type: 'json' };

export interface Roof {
  id: string;
  /** As it is said on the card. */
  name: string;
  /** Its middle, and how high it is there. Its beam stands here. */
  x: number;
  y: number;
  z: number;
  /** The heights between which all that belongs to it counts, terraces and ledges too. */
  from: number;
  to: number;
  /** The pin only leads to places above this. */
  best: number;
  /** Places on it from which the rest of it can be reached, besides the middle, and how far that goes at most. */
  also?: readonly (readonly [number, number])[];
  within: number;
  /** Of its light. */
  colour: string;
}

/** Round the bay with the sun, from the easy ones by the river up to the highest. The last one has the best view of all. */
export const ROOFS: readonly Roof[] = [
  { id: 'bayfront', name: 'OUE Bayfront', x: 217, y: 94, z: 228, from: 60, to: 110, best: 85, within: 60, colour: '#ff5a4d' },
  { id: 'fullerton', name: 'the Fullerton Hotel', x: 240, y: 40.3, z: 102, from: 22, to: 60, best: 33, within: 80, colour: '#ffb02e' },
  { id: 'esplanade', name: 'the Esplanade', x: 523, y: 38, z: -337, from: 14, to: 45, best: 28, also: [[490, -245]], within: 125, colour: '#8ee04a' },
  { id: 'oriental', name: 'the Mandarin Oriental', x: 836, y: 76.4, z: -365, from: 23, to: 95, best: 70, within: 80, colour: '#28d8c4' },
  { id: 'artscience', name: 'the ArtScience Museum', x: 946, y: 19, z: 98, from: 15.5, to: 70, best: 15.5, within: 62, colour: '#5a8bff' },
  { id: 'sands', name: 'the top of Marina Bay Sands', x: 1093, y: 203, z: 381, from: 185, to: 225, best: 195, within: 200, colour: '#e05cff' },
];

/** Lamps along the edge of each roof, as x, y and z. Like `tops.json` they come from tools/fireworks/roofs.ts. */
export const EDGES = edges as Record<string, number[]>;

/** Metres between two points of a roof in `tops.json`. */
export const GRID = 4;
/** `all` of its surface as x and z, for what counts, and the `flat` parts of it as x, y and z, where one lands well. */
export const TOPS = tops as Record<string, { all: number[]; flat: number[] }>;
/** Metres beside a point that still count. */
const BESIDE = 6;

/** Whether the otter stands on it, anywhere. */
export function standsOn({ id, from, to }: Roof, { position: p, mode, carrier }: Pick<SwingPhysics, 'position' | 'mode' | 'carrier'>): boolean {
  if (mode !== 'ground' || carrier !== null || p.y < from || p.y > to) return false;
  const { all } = TOPS[id]!;
  for (let i = 0; i < all.length; i += 2) if (Math.hypot(p.x - all[i]!, p.z - all[i + 1]!) < BESIDE) return true;
  return false;
}

/** The place on it to land that is closest to `p`. */
export function closest({ id }: Roof, p: Readonly<Vector3>, out: Vector3): Vector3 {
  const { flat } = TOPS[id]!;
  let least = Infinity;
  for (let i = 0; i < flat.length; i += 3) {
    const [x, y, z] = [flat[i]!, flat[i + 1]!, flat[i + 2]!];
    const away = Math.hypot(p.x - x, p.y - y, p.z - z);
    if (away >= least) continue;
    least = away;
    out.set(x, y, z);
  }
  return out;
}

/** How quickly the pin follows to another place on the same roof. */
const FOLLOWS = 4;

/** Where the pin is: on the roof itself, at the nearest place to land. The metres to it are those that are left to fly. */
export class Way {
  readonly goal: Goal = { name: '', x: 0, y: 0, z: 0, own: true, exact: true };
  /** What the pin says when the roof is mostly above or below, or null for the metres alone. */
  words: string | null = null;
  private roof: Roof | null = null;
  private readonly to = new Vector3();

  update(dt: number, roof: Roof, p: Readonly<Vector3>): void {
    const { goal } = this;
    closest(roof, p, this.to);
    const share = roof === this.roof ? 1 - Math.exp(-FOLLOWS * dt) : 1;
    this.roof = roof;
    goal.name = roof.name;
    goal.spots = TOPS[roof.id]!.flat;
    for (const axis of ['x', 'y', 'z'] as const) goal[axis] += (this.to[axis] - goal[axis]) * share;
    const up = goal.y - p.y;
    const metres = Math.round(Math.abs(up) / 5) * 5;
    this.words = metres > 0 && Math.abs(up) > Math.hypot(goal.x - p.x, goal.z - p.z) ? `${metres} m ${up > 0 ? 'up' : 'down'}` : null;
  }
}
