import { Matrix4, PerspectiveCamera, Vector3 } from 'three';
import { expect, it } from 'vitest';
import type { World } from '../src/core/module.ts';
import { BikeCamera } from '../src/modules/bike/camera.ts';
import { RideMotion } from '../src/modules/bike/motion.ts';
import type { BikePose } from '../src/modules/bike/physics.ts';
import { BOTTOM_BRACKET, CRANK_LENGTH, pedalAt, PEDAL_X } from '../src/modules/bike/rig.ts';

const standing = (): BikePose => ({ x: 0, y: 0, z: 0, heading: 0, pitch: 0, lean: 0, steer: 0, speed: 0, yawRate: 0 });

/** Rides straight, and gives the furthest that each movement got from the middle. */
function ride(speed: number, effort: number, surface = 'road', dt = 1 / 60) {
  const motion = new RideMotion();
  const pose = { ...standing(), speed };
  const most = { x: 0, y: 0, roll: 0, rock: 0, steer: 0, lift: 0, jump: 0 };
  let last: Vector3 | null = null;
  for (let t = 0; t < 20; t += dt) {
    motion.update(dt, pose, effort, (t * speed * Math.PI * 2) / 6, surface);
    const { body, view } = motion;
    const now = { x: body.x, y: body.y, roll: view.roll, rock: motion.rock, steer: motion.steer, lift: motion.lift };
    for (const [key, value] of Object.entries(now)) most[key as keyof typeof now] = Math.max(most[key as keyof typeof now], Math.abs(value));
    if (last) most.jump = Math.max(most.jump, body.distanceTo(last) / dt);
    last = body.clone();
  }
  return most;
}

it('moves the rider with each pedal stroke, but only a little', () => {
  const cruising = ride(7, 1);
  expect(cruising.x).toBeGreaterThan(0.006);
  expect(cruising.x).toBeLessThan(0.015);
  expect(cruising.roll).toBeLessThan(0.012);
  const sprinting = ride(12, 2);
  expect(sprinting.rock).toBeGreaterThan(cruising.rock * 1.7);
  expect(sprinting.x).toBeLessThan(0.02);
  // Metres a second. More than this looks like a jolt.
  expect(sprinting.jump).toBeLessThan(0.4);
});

it('is still when the bike is', () => {
  const still = ride(0, 0);
  expect(Math.max(still.x, still.y, still.roll, still.rock, still.steer)).toBeLessThan(1e-9);
});

it('shakes more on grass, and needs more steering when slow', () => {
  expect(ride(5, 0, 'grass').lift).toBeGreaterThan(ride(5, 0).lift * 3);
  expect(ride(2, 0).steer).toBeGreaterThan(ride(9, 0).steer * 2);
});

it('feels about the same at 30 and 144 frames a second', () => {
  const [slow, fast] = [ride(7, 1, 'plaza', 1 / 30), ride(7, 1, 'plaza', 1 / 144)];
  expect(Math.abs(slow.x - fast.x)).toBeLessThan(0.001);
  expect(Math.abs(slow.y - fast.y)).toBeLessThan(0.003);
});

it('leans the rider forwards under the brakes, and forgets it after a jump', () => {
  const motion = new RideMotion();
  const pose = { ...standing(), speed: 8 };
  for (let i = 0; i < 40; i++) {
    motion.update(1 / 60, pose, 0, 0, 'road');
    pose.speed -= 6.5 / 60;
  }
  expect(motion.body.z).toBeLessThan(-0.01);
  motion.settle();
  motion.update(1 / 60, standing(), 0, 0, 'road');
  expect(Math.abs(motion.body.z)).toBeLessThan(1e-9);
});

it('leaves a steady view alone', () => {
  const world: Pick<World, 'groundAt' | 'blockersNear'> = { groundAt: () => null, blockersNear: () => [] };
  const camera = new PerspectiveCamera();
  const view = new BikeCamera(camera, world);
  view.bump(8);
  view.update(1 / 60, standing(), new Vector3(0, 1.3, 0), null);
  expect(camera.position.y).toBe(1.3);
  expect(camera.rotation.z).toBeCloseTo(0, 9);
  view.update(1 / 60, standing(), new Vector3(0, 1.3, 0), { pitch: 0, yaw: 0, roll: 0.01 });
  expect(camera.rotation.z).toBeCloseTo(0.01, 5);
});

it('keeps the pedals on the ends of the cranks', () => {
  for (const turn of [0, 0.8, 2, 4.5]) {
    const cranks = new Matrix4().makeTranslation(BOTTOM_BRACKET).multiply(new Matrix4().makeRotationX(-turn));
    for (const side of [-1, 1]) {
      const end = new Vector3(side * PEDAL_X, 0, side * CRANK_LENGTH).applyMatrix4(cranks);
      expect(pedalAt(turn, side, new Vector3()).distanceTo(end)).toBeLessThan(1e-9);
    }
  }
});
