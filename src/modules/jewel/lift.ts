import type { Stop } from '../gardens/lift.ts';
import { FLOOR, GROUND, LEVELS, LIFT, PARK_WALK, SHOPS, onOval, type Oval } from './layout.ts';

/** The lift between the ground floor and the park under the roof. */
export function liftStops(): Stop[] {
  const inside = (by: number): Oval => [SHOPS[0] - by, SHOPS[1] - by];
  const [low, out] = [onOval(inside(1.2), LIFT.a), onOval(inside(6), LIFT.a)];
  const heading = Math.atan2(out[0] - low[0], -(out[1] - low[1]));
  const park = GROUND + LEVELS[4];
  const top = onOval([PARK_WALK[0] + 2, PARK_WALK[1] + 2], LIFT.a);
  const next = onOval(PARK_WALK, LIFT.a + 0.13);
  const start = onOval(PARK_WALK, LIFT.a + 0.05);
  return [
    { x: low[0], z: low[1], y: FLOOR, to: { x: start[0], y: park, z: start[1], heading: Math.atan2(next[0] - start[0], -(next[1] - start[1])) } },
    { x: top[0], z: top[1], y: park, to: { x: out[0], y: FLOOR, z: out[1], heading } },
  ];
}
