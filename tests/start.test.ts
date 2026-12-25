import { expect, test } from 'vitest';
import type { Blocker, GroundHit } from '../src/core/module.ts';
import { wayOut } from '../src/world/start.ts';
import { SURFACES } from '../src/world/surfaces.ts';

const surface = (name: string) => SURFACES.find((s) => s.name === name)!;
/** Grass, with a road running north to south from x = 20 to x = 26. */
const groundAt = (x: number): GroundHit => ({
  height: 3, surface: surface(x >= 20 && x <= 26 ? 'road' : 'grass'), nx: 0, ny: 1, nz: 0, deck: false,
});
const wall = (ax: number, az: number, bx: number, bz: number, bottom = 2, top = 9): Blocker => ({ kind: 'wall', ax, az, bx, bz, bottom, top });
/** A room turned 45 degrees, with its corners 10 m from the middle. */
const room = [wall(0, -10, 10, 0), wall(10, 0, 0, 10), wall(0, 10, -10, 0), wall(-10, 0, 0, -10)];
const from = (blockers: Blocker[], x = 0, z = 0) => wayOut({ groundAt, blockersNear: () => blockers }, x, z);

test('a start inside a building moves to the nearest road', () => {
  const out = from(room)!;
  expect(out.x).toBeCloseTo(20);
  expect(Math.abs(out.z)).toBeLessThan(1);
});

test('a start inside a solid shape moves too', () => {
  const points = new Float32Array([-8, -8, 8, -8, 8, 8, -8, 8]);
  expect(from([{ kind: 'ring', points, bottom: 2, top: 9 }])?.x).toBeCloseTo(20);
});

test('a start in the open stays, even on grass or beside a wall', () => {
  expect(from([])).toBeNull();
  expect(from(room, 40)).toBeNull();
  expect(from([wall(-10, 0.2, 10, 0.2)])).toBeNull();
});

test('a room with a way out is left alone, and so is one that is overhead', () => {
  expect(from([...room.slice(1), wall(0, -10, 8, -2)])).toBeNull();
  expect(from(room.map((b) => ({ ...b, bottom: 6 })))).toBeNull();
});

test('a start on a skyway over a building stays, but a height with nothing there does not count', () => {
  const world = {
    groundAt: (x: number, _z: number, y: number): GroundHit => (y > 19 ? { ...groundAt(x), height: 20, deck: true } : groundAt(x)),
    blockersNear: () => room,
  };
  expect(wayOut(world, 0, 0, 20.3)).toBeNull();
  expect(wayOut(world, 0, 0, 40)?.x).toBeCloseTo(20);
  expect(wayOut(world, 0, 0, 3)?.x).toBeCloseTo(20);
  expect(wayOut(world, 0, 0)?.x).toBeCloseTo(20);
});
