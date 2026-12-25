import type { World } from '../../core/module.ts';
import { inRing, toSegment } from '../../world/start.ts';

/** Metres of free way that are enough to get going. */
export const ENOUGH = 14;
/** Less than this, and there is hardly room to turn. */
export const BOXED_IN = 6;
/** Half the width of a rider, with a little to spare. */
const HALF = 0.6;
/** Heights above the ground between which something stops a bike. */
const BIKE = { low: 0.4, high: 1.6 };
/** Metres up or down in one metre: a kerb is fine, steps up and the edge of a quay are not. */
const LEDGE = 0.45;
/** Straight on, the other way, and then ever further to the side. */
const TURNS = [0, 4, 1, -1, 3, -3, 2, -2].map((eighths) => (eighths * Math.PI) / 4);

type Ground = Pick<World, 'groundAt' | 'blockersNear'>;

/** How many metres a rider can go straight on from here, up to `ENOUGH`. */
function freeWay(world: Ground, blockers: ReturnType<World['blockersNear']>, x: number, y: number, z: number, heading: number): number {
  let height = y;
  for (let d = 1; d <= ENOUGH; d++) {
    const [px, pz] = [x + Math.sin(heading) * d, z - Math.cos(heading) * d];
    const ground = world.groundAt(px, pz, height);
    if (!ground?.surface.rideable || Math.abs(ground.height - height) > LEDGE) return d - 1;
    height = ground.height;
    const hit = blockers.some((b) => {
      if (b.bottom > height + BIKE.high || b.top < height + BIKE.low) return false;
      if (b.kind === 'wall') return toSegment(px, pz, b.ax, b.az, b.bx, b.bz) < HALF;
      if (b.kind === 'circle') return Math.hypot(px - b.x, pz - b.z) < b.radius + HALF;
      return inRing(px, pz, b.points);
    });
    if (hit) return d - 1;
  }
  return ENOUGH;
}

/** The first way with enough room, beginning with the one asked for, or else the one with the most. */
export function openWay(world: Ground, x: number, y: number, z: number, heading: number): { heading: number; free: number } {
  const blockers = world.blockersNear(x, z, ENOUGH + 2);
  let best = { heading, free: -1 };
  for (const turn of TURNS) {
    const free = freeWay(world, blockers, x, y, z, heading + turn);
    if (free >= ENOUGH) return { heading: heading + turn, free };
    if (free > best.free) best = { heading: heading + turn, free };
  }
  return best;
}
