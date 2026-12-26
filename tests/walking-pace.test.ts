import { beforeEach, describe, expect, it } from 'vitest';
import { type BikeInput, BikePhysics, NO_INPUT } from '../src/modules/bike/physics.ts';
import { TUNING } from '../src/modules/bike/tuning.ts';
import outlines from '../src/modules/bike/walking.json';
import { WalkingPlaces } from '../src/modules/bike/walking.ts';
import { ORIGIN_E, ORIGIN_N } from '../src/world/grid.ts';
import { world } from '../tools/bike-ground/world.ts';

const RIDE: BikeInput = { ...NO_INPUT, pedal: 1 };
const SPRINT: BikeInput = { ...RIDE, sprint: true };
const square = (from: number, to: number) => [[from, from], [to, from], [to, to], [from, to]].map(([x, z]) => [ORIGIN_E + x, ORIGIN_N - z]);

describe('walking pace', () => {
  let bike: BikePhysics;
  beforeEach(() => {
    bike = new BikePhysics(world);
    bike.spawn(-140, 3, 0, Math.PI / 2);
  });
  const ride = (seconds: number, input: BikeInput): void => {
    for (let t = 0; t < seconds; t += 1 / 60) bike.update(1 / 60, input);
  };

  it('eases down from cruising instead of stopping dead', () => {
    ride(10, RIDE);
    const { speed, x } = bike.pose;
    bike.pace = TUNING.walkingPace;
    ride(0.5, RIDE);
    expect(speed - bike.pose.speed).toBeGreaterThan(1);
    expect(speed - bike.pose.speed).toBeLessThan(2);
    while (bike.pose.speed > 1.45) ride(1 / 60, RIDE);
    expect(bike.pose.x - x).toBeGreaterThan(8);
    expect(bike.pose.x - x).toBeLessThan(15);
  });

  it('holds 5 km/h however hard the rider pedals, and lets go again', () => {
    bike.pace = TUNING.walkingPace;
    ride(5, SPRINT);
    expect(bike.pose.speed).toBeCloseTo(1.4, 1);
    bike.pace = Infinity;
    ride(6, RIDE);
    expect(bike.pose.speed).toBeGreaterThan(6);
  });

  it('still brakes and rolls back', () => {
    bike.pace = TUNING.walkingPace;
    ride(3, RIDE);
    ride(1, { ...NO_INPUT, brake: 1 });
    expect(bike.pose.speed).toBe(0);
    ride(2, { ...NO_INPUT, back: true });
    expect(bike.pose.speed).toBeLessThan(-1);
  });

  it('knows the inside of an outline, its holes and its separate parts', () => {
    const places = new WalkingPlaces([{ name: 'park', rings: [square(0, 100), square(40, 60), square(200, 300)] }]);
    expect(places.at(20, 20)).toBe('park');
    expect(places.at(50, 50)).toBeNull();
    expect(places.at(250, 250)).toBe('park');
    expect(places.at(150, 150)).toBeNull();
    expect(places.at(-1, 20)).toBeNull();
  });

  it('has outlines in metres, near Singapore', () => {
    for (const { name, rings } of outlines as { name: string; rings: number[][][] }[]) {
      for (const ring of rings) {
        expect(ring.length, name).toBeGreaterThan(2);
        for (const [e, n] of ring) {
          expect(e, name).toBeGreaterThan(2000);
          expect(e, name).toBeLessThan(58000);
          expect(n, name).toBeGreaterThan(20000);
          expect(n, name).toBeLessThan(51000);
        }
      }
    }
  });
});
