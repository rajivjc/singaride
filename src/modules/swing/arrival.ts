import { roofOver } from '../jewel/layout.ts';
import type { Hit, Solid } from './solid.ts';

/** Where the otter comes in over a place, and which way it glides. */
export interface Arrival { x: number; y: number; z: number; heading: number }

/** Metres above a place picked on the map. */
const HIGH = 45;

/** How far above the ground to come in: under Jewel's glass, which isn't a wall to swing from, much lower. */
export function arrivalHeight(x: number, z: number): number {
  return Math.min(HIGH, (roofOver([x, z]) || Infinity) * 0.5);
}

/** Metres up that count as the ground there, or null where nothing is known. */
type FloorAt = (x: number, z: number) => number | null;

/** What to look at from a spot in the air: to the sides, and down, in radians. The second is about how a glide falls. */
const SIDES = [-0.5, -0.25, 0, 0.25, 0.5];
const DOWN = [0.02, 0.19, 0.36];
/** Metres. Further away than this, nothing is in the way any more. */
const FAR = 110;
/** Metres that the camera needs behind. */
const BEHIND = 9;
/** Other spots to try: metres back from the place, to the right, and up. */
const BACK = [0, 20, 40, 65];
const ASIDE = [0, -20, 20];
const UP = [0, 15, 30];
const TURNS = [0, 0.35, -0.35, 0.8, -0.8, 1.5, -1.5, Math.PI];
/** What a perfect view is worth giving up for: a metre further from the place, a metre higher, a radian turned away. */
const COST = { metre: 0.004, up: 0.003, turn: 0.16 };
const hit: Hit = { x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, distance: 0 };

/** Metres to the first wall, roof or slope, up to `reach`. */
function free(solid: Solid, floorAt: FloorAt, x: number, y: number, z: number, heading: number, down: number, reach: number): number {
  const flat = Math.cos(down);
  const [dx, dy, dz] = [Math.sin(heading) * flat, -Math.sin(down), -Math.cos(heading) * flat];
  const wall = solid.ray(x, y, z, dx, dy, dz, reach, hit) ? hit.distance : reach;
  // Only a hill that rises in the way. The ground below is meant to be seen.
  if (down < 0.1) {
    for (let far = 10; far < wall; far += 10) if ((floorAt(x + dx * far, z + dz * far) ?? -Infinity) > y + dy * far - 4) return far;
  }
  return wall;
}

/** From 0 for a wall right ahead to 1 for a free way and view. */
export function openness(solid: Solid, floorAt: FloorAt, { x, y, z, heading }: Arrival): number {
  if (free(solid, floorAt, x, y + 1, z, heading + Math.PI, -0.15, BEHIND) < BEHIND) return 0;
  let [seen, way] = [0, FAR];
  for (const side of SIDES) {
    for (const down of DOWN) {
      const far = free(solid, floorAt, x, y, z, heading + side, down, FAR);
      seen += far / FAR;
      if (Math.abs(side) < 0.3 && down < 0.3) way = Math.min(way, far);
    }
  }
  return (0.5 * seen) / (SIDES.length * DOWN.length) + (0.5 * way) / FAR;
}

/**
 * The best way in near a spot in the air: that spot itself if there is a clear view, or else a little
 * further back, higher, or turned. Nothing may stand between the two, so that nobody ends up behind a wall.
 */
export function findArrival(solid: Solid, floorAt: FloorAt, at: Readonly<Arrival>): Arrival {
  let best: Arrival = { ...at };
  let most = -Infinity;
  const [sin, cos] = [Math.sin(at.heading), Math.cos(at.heading)];
  for (const back of BACK) {
    for (const aside of ASIDE) {
      for (const up of UP) {
        const [ox, oz] = [-sin * back + cos * aside, cos * back + sin * aside];
        const away = Math.hypot(ox, up, oz);
        const price = Math.hypot(ox, oz) * COST.metre + up * COST.up;
        // Not even a perfect view would make up for it.
        if (1 - price <= most) continue;
        if (away > 0 && solid.ray(at.x, at.y, at.z, ox / away, up / away, oz / away, away + 2, hit)) continue;
        for (const turn of TURNS) {
          const cost = price + Math.abs(turn) * COST.turn;
          if (1 - cost <= most) continue;
          const spot = { x: at.x + ox, y: at.y + up, z: at.z + oz, heading: at.heading + turn };
          const worth = openness(solid, floorAt, spot) - cost;
          if (worth > most) [best, most] = [spot, worth];
        }
      }
    }
  }
  return best;
}
