import { beforeEach, describe, expect, it } from 'vitest';
import { type BikeInput, BikePhysics, NO_INPUT } from '../src/modules/bike/physics.ts';
import { blockers, CANAL, FLYOVER, LEDGE, world } from '../tools/bike-ground/world.ts';

const RIDE: BikeInput = { ...NO_INPUT, pedal: 1 };
const SPRINT: BikeInput = { ...RIDE, sprint: true };
const EAST = Math.PI / 2;

let bike: BikePhysics;
beforeEach(() => {
  bike = new BikePhysics(world);
});

function ride(seconds: number, input: BikeInput, each?: () => void): void {
  for (let t = 0; t < seconds; t += 1 / 60) {
    bike.update(1 / 60, input);
    each?.();
  }
}

const kmh = () => bike.pose.speed * 3.6;

describe('riding', () => {
  it('cruises near 29 km/h and sprints near 45', () => {
    bike.spawn(-140, 3, 0, EAST);
    ride(12, RIDE);
    expect(kmh()).toBeGreaterThan(26);
    expect(kmh()).toBeLessThan(30);
    ride(8, SPRINT);
    expect(kmh()).toBeGreaterThan(40);
    expect(kmh()).toBeLessThan(46);
  });

  it('brakes from cruising within 6 m', () => {
    bike.spawn(-140, 3, 0, EAST);
    ride(10, RIDE);
    const from = bike.pose.x;
    ride(3, { ...NO_INPUT, brake: 1 });
    expect(bike.pose.speed).toBe(0);
    expect(bike.pose.x - from).toBeLessThan(6);
  });

  it('turns right with positive steering, tighter when slow', () => {
    bike.spawn(0, 3, 0, 0);
    ride(1, { ...RIDE, steer: 1 });
    expect(bike.pose.heading).toBeGreaterThan(0.5);
    expect(bike.pose.lean).toBeGreaterThan(0);
  });

  it('rides the same at 30 and 144 frames a second', () => {
    const run = (fps: number) => {
      const b = new BikePhysics(world);
      b.spawn(-140, 3, 0, EAST);
      for (let i = 0; i < fps * 6; i++) b.update(1 / fps, RIDE);
      return b.pose.x;
    };
    expect(Math.abs(run(30) - run(144))).toBeLessThan(0.3);
  });

  it('stays put on a slope with nobody pedalling', () => {
    bike.spawn(85, 6, 95, 0);
    const { x, z } = bike.pose;
    ride(3, NO_INPUT);
    expect(Math.hypot(bike.pose.x - x, bike.pose.z - z)).toBeLessThan(0.05);
  });

  it('climbs the hill and rides over kerbs', () => {
    bike.spawn(85, 3, 125, 0);
    let top = 0;
    ride(15, RIDE, () => (top = Math.max(top, bike.pose.y)));
    expect(top).toBeGreaterThan(9);
  });
});

describe('obstacles', () => {
  const inside = () => blockers.some((b) => b.kind === 'ring'
    && bike.pose.x > b.points[0] && bike.pose.x < b.points[2]
    && bike.pose.z > b.points[1] && bike.pose.z < b.points[5]);

  it('stops at a wall hit head on, and can back away', () => {
    bike.spawn(-26, 3, 4, Math.PI);
    ride(4, SPRINT);
    expect(inside()).toBe(false);
    expect(bike.takeImpact()).toBeGreaterThan(3);
    const { z } = bike.pose;
    ride(2, { ...NO_INPUT, back: true });
    expect(bike.pose.z).toBeLessThan(z - 0.8);
  });

  it('slides along a wall at a shallow angle', () => {
    bike.spawn(-38, 3, 12, EAST + 0.35);
    ride(4, RIDE);
    expect(inside()).toBe(false);
    expect(bike.pose.speed).toBeGreaterThan(3);
    expect(bike.pose.x).toBeGreaterThan(-30);
  });

  it('gets through the 1.8 m alley', () => {
    const alleyX = (-75 + -76.8) / 2;
    bike.spawn(alleyX, 3, 8, Math.PI);
    ride(9, RIDE);
    expect(bike.pose.z).toBeGreaterThan(48);
  });

  it('spawns beside a building rather than inside it', () => {
    expect(bike.spawn(-26, 3, 18, 0)).toBe(true);
    expect(inside()).toBe(false);
  });

  it('spawns on the bridge when given the water below it', () => {
    expect(bike.spawn(0, 1.5, -80, 0)).toBe(true);
    expect(bike.pose.x).toBe(0);
    expect(bike.pose.y).toBeGreaterThan(5);
  });

  it('stays where it was when there is nowhere to spawn', () => {
    bike.spawn(0, 3, 0, 1);
    expect(bike.spawn(5000, 3, 5000, 0)).toBe(false);
    expect(bike.pose).toMatchObject({ x: 0, z: 0, heading: 1 });
  });

  it('is stopped by water, a high ledge, the unloaded edge and an open flyover side', () => {
    bike.spawn(40, 3, -55, 0);
    ride(6, SPRINT);
    expect(bike.pose.z).toBeGreaterThan(CANAL.near);

    bike.spawn(12, 3, 20, EAST);
    ride(4, SPRINT);
    expect(bike.pose.x).toBeLessThan(LEDGE.minX);

    bike.spawn(130, 3, 0, EAST);
    ride(6, SPRINT);
    expect(bike.pose.x).toBeLessThan(150);

    bike.spawn(0, 9, FLYOVER.z, 0.6);
    ride(6, SPRINT);
    expect(bike.pose.y).toBeGreaterThan(4);
    expect(Math.abs(bike.pose.z - FLYOVER.z)).toBeLessThan(FLYOVER.halfWidth + 0.1);
  });

  it('crosses the bridge, then passes under the flyover', () => {
    bike.spawn(0, 3, -50, 0);
    let top = 0;
    ride(14, RIDE, () => (top = Math.max(top, bike.pose.y)));
    expect(top).toBeGreaterThan(5);
    expect(bike.pose.z).toBeLessThan(FLYOVER.z - 5);
    expect(bike.pose.y).toBeCloseTo(3, 1);
  });

  it('never gets stuck or inside anything under random riding', () => {
    let seed = 7;
    const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    let stuck = 0;
    for (let run = 0; run < 40; run++) {
      bike.spawn(random() * 240 - 120, 3, random() * 180 - 50, random() * 6.28);
      for (let turn = 0; turn < 12; turn++) {
        ride(1.5, { ...SPRINT, steer: random() * 2 - 1 }, () => {
          expect(Number.isFinite(bike.pose.x + bike.pose.y + bike.pose.z + bike.pose.heading)).toBe(true);
          expect(inside()).toBe(false);
        });
      }
      // Whatever it ran into, reversing or pedalling must get it moving again.
      const { x, z } = bike.pose;
      let furthest = 0;
      const track = () => (furthest = Math.max(furthest, Math.hypot(bike.pose.x - x, bike.pose.z - z)));
      ride(2.5, { ...NO_INPUT, back: true, steer: 0.7 }, track);
      ride(2.5, { ...RIDE, steer: -0.7 }, track);
      if (furthest < 1) stuck++;
    }
    expect(stuck).toBe(0);
  });
});

it('goes back along the ride on reset, further each time', () => {
  bike.spawn(-140, 3, 0, EAST);
  ride(8, RIDE);
  const end = bike.pose.x;
  bike.reset();
  const first = bike.pose.x;
  bike.reset();
  expect(first).toBeLessThan(end);
  expect(bike.pose.x).toBeLessThan(first);
  expect(bike.pose.speed).toBe(0);
});

describe('moving cars', () => {
  /** An open road and one car, driven straight at the bike from behind. */
  function hitBy(speed: number): { knocks: number; furthestStep: number } {
    const flat = world.groundAt(0, 62, 100)!;
    let z = 15;
    const car = () => ({
      kind: 'ring' as const, bottom: 0, top: 1.6,
      points: Float32Array.of(-0.9, z - 2.2, 0.9, z - 2.2, 0.9, z + 2.2, -0.9, z + 2.2),
    });
    const hit = new BikePhysics({ groundAt: () => ({ ...flat, height: 0 }), blockersNear: () => [car()] });
    hit.spawn(0, 0, 0, 0);
    let knocks = 0;
    let furthestStep = 0;
    for (let t = 0; t < 5; t += 1 / 60) {
      const before = hit.pose.z;
      z -= speed / 60;
      hit.update(1 / 60, NO_INPUT);
      if (hit.takeImpact() > 0.8) knocks += 1;
      furthestStep = Math.max(furthestStep, Math.abs(hit.pose.z - before));
      expect(hit.pose.z).toBeLessThan(z - 2.2);
    }
    return { knocks, furthestStep };
  }

  it('push the bike along without passing through it, and are felt once', () => {
    const { knocks, furthestStep } = hitBy(8);
    expect(knocks).toBe(1);
    expect(furthestStep).toBeLessThan(0.3);
  });
});

describe('the space around the hands', () => {
  /** How far each hand and elbow is from the railing's line at z = -10, the rider being south of it. */
  function clearance({ z, heading, lean }: BikePhysics['pose']): number {
    const spots = [[0.81, 0.341, 1.03], [0.47, 0.347, 1.175]] as const;
    return Math.min(...spots.flatMap(([ahead, aside, up]) => [-1, 1].map((side) => {
      const right = side * aside * Math.cos(lean) + up * Math.sin(lean);
      return z - Math.cos(heading) * ahead + Math.sin(heading) * right + 10;
    })));
  }

  const flat = world.groundAt(0, 62, 100)!;
  const beside = (top: number): BikePhysics => new BikePhysics({
    groundAt: () => ({ ...flat, height: 0 }),
    blockersNear: () => [{ kind: 'wall', ax: -500, az: -10, bx: 500, bz: -10, bottom: -1, top }],
  });

  it('stays clear of a railing, however the bike meets it', () => {
    for (const heading of [0.1, 0.5, 0.9, 1.3, 1.5]) {
      for (const steer of [-1, -0.4, -0.1, 0]) {
        const b = beside(1.15);
        b.spawn(0, 0, -4, heading);
        for (let t = 0; t < 8; t += 1 / 60) {
          b.update(1 / 60, { ...RIDE, steer });
          expect(clearance(b.pose)).toBeGreaterThan(0);
        }
      }
    }
  });

  it('keeps the head out of a wall when leaning towards it', () => {
    const b = beside(4);
    b.spawn(0, 0, -4, EAST);
    let most = 0;
    for (let t = 0; t < 12; t += 1 / 60) {
      b.update(1 / 60, { ...SPRINT, steer: t > 6 ? -1 : 0 });
      const { z, lean, heading } = b.pose;
      most = Math.max(most, -lean);
      expect(z - Math.cos(heading) * 0.57 + Math.sin(heading) * 1.62 * Math.sin(lean) + 10).toBeGreaterThan(0.1);
    }
    expect(most).toBeGreaterThan(0.4);
  });

  it('passes over posts and walls lower than the handlebar', () => {
    const closest = (top: number): number => {
      const b = beside(top);
      b.spawn(0, 0, -8, EAST - 0.15);
      for (let t = 0; t < 6; t += 1 / 60) b.update(1 / 60, RIDE);
      return b.pose.z + 10;
    };
    expect(closest(0.8)).toBeLessThan(closest(1.15) - 0.05);
  });
});
