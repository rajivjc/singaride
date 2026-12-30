import type { Vector3 } from 'three';
import { boats } from '../river/index.ts';
import { cabins } from '../skyrides/index.ts';
import type { Deck } from './physics.ts';

/** Metres within which boats count, and cabins, which the string reaches from further away. */
const NEAR = { boat: 60, cabin: 90 };

/** A flat roof of a boat: its middle ahead of the boat's own, its size, and its height above the water. */
const ROOFS: Record<string, { ahead: number; length: number; width: number; up: number }> = {
  bumboat: { ahead: -0.9, length: 8.8, width: 3.7, up: 2.68 },
  cruiser: { ahead: -2.6, length: 11.2, width: 4.1, up: 2.95 },
};
/** From the rope down to the roof of a cabin. */
const ROPE = 3.4;

/** What moves near `p`, `dt` seconds from now, which is when it will be drawn. */
export type RideSource = (p: Readonly<Vector3>, dt: number, add: (deck: Deck) => void) => void;

const boatRoofs: RideSource = (p, dt, add) => {
  for (const boat of boats()) {
    const roof = ROOFS[boat.kind];
    if (!roof || Math.abs(boat.x - p.x) > NEAR.boat || Math.abs(boat.z - p.z) > NEAR.boat) continue;
    const { heading, speed } = boat;
    const on = roof.ahead + speed * dt;
    add({ of: boat, ride: 'boat', x: boat.x + Math.sin(heading) * on, z: boat.z - Math.cos(heading) * on, top: boat.y + roof.up, heading, length: roof.length, width: roof.width, speed });
  }
};

const cabinRoofs: RideSource = (p, dt, add) => cabins(p.x, p.z, NEAR.cabin, dt, (of, x, y, z, heading, speed) => {
  // Its hanger goes up from the middle of the roof, so one stands in front of that.
  add({ of, ride: 'cabin', x, z, top: y - ROPE, heading, length: 2, width: 1.5, speed, seat: 0.52, string: true });
});

/**
 * Whatever the otter can ride on, besides buses, which `buses.ts` knows. To add something, push a source:
 * it tells of a flat top that moves, and the rest is the same for all of them.
 */
export const rideSources: RideSource[] = [boatRoofs, cabinRoofs];

/** Everything near by that can be ridden, buses included. */
export function ridesNear(buses: readonly Deck[], p: Readonly<Vector3>, dt: number): Deck[] {
  const all = [...buses];
  for (const source of rideSources) source(p, dt, (deck) => all.push(deck));
  return all;
}

/** What is said and scored for each kind. */
export const RIDES: Record<NonNullable<Deck['ride']>, { caught: string; surf: string }> = {
  bus: { caught: 'You caught the bus!', surf: 'Bus surfing' },
  boat: { caught: 'You caught the boat!', surf: 'Boat surfing' },
  cabin: { caught: 'You caught the cable car!', surf: 'Cable car surfing' },
  animal: { caught: 'It lets you ride along!', surf: 'Lizard surfing' },
};
