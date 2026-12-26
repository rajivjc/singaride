import { expect, test } from 'vitest';
import { MURALS } from '../src/modules/murals/list.ts';
import { contains, orient, signedArea, type P, type Ring } from '../tools/buildings/shape.ts';
import { isOldFlat, type Flat } from '../tools/tiong-bahru/blocks.ts';
import { split } from '../tools/tiong-bahru/postwar.ts';
import { shapeOf } from '../tools/tiong-bahru/shape.ts';

const area = (ring: Ring): number => Math.abs(signedArea(ring));

test('only homes from before 1950 are old flats', () => {
  expect(isOldFlat({ year: 1937 })).toBe(true);
  expect(isOldFlat({ year: 1949 })).toBe(true);
  expect(isOldFlat({ year: 1967 })).toBe(false);
  expect(isOldFlat({ year: undefined })).toBe(false);
});

test('round stair towers come off the outline of a block of 1949', () => {
  const tower = (u: number): Ring => [[u - 1.5, 10], [u - 1.5, 13], ...[150, 120, 90, 60, 30].map((d): P => [u + 1.5 * Math.cos((d * Math.PI) / 180), 13 + 1.5 * Math.sin((d * Math.PI) / 180)]), [u + 1.5, 13], [u + 1.5, 10]];
  const { slab, towers } = split(orient([[0, 0], [0, 10], ...tower(10), ...tower(30), [40, 10], [40, 0]]));
  expect(towers).toHaveLength(2);
  expect(area(slab)).toBeCloseTo(400, 0);
  for (const { at, half, reach } of towers) {
    expect(half).toBeCloseTo(1.5, 1);
    expect(reach).toBeCloseTo(4.5, 1);
    // It stands out, away from the block.
    expect(contains(slab, ...at.p(0, 1))).toBe(false);
    expect(contains(slab, ...at.p(0, -1))).toBe(true);
  }
});

test('a block of 1937 gets fronts on the streets and a yard on its lane', () => {
  // Block 65 looks north west with its back, so its yard has to be on that side.
  const [ux, uz]: P = [0.785, -0.62];
  const p = (u: number, v: number): P => [u * ux - v * uz, u * uz + v * ux];
  const flat: Flat = { tile: '', number: '65', street: '', year: 1937, storeys: 3, shops: true, ring: orient([p(0, 0), p(50, 0), p(50, 24), p(0, 24)]) };
  const { walls, yard, upper } = shapeOf(flat, [], null);
  expect(yard).not.toBeNull();
  expect(yard!.a[0] * -0.62 + yard!.a[1] * -0.785).toBeGreaterThan(-24);
  expect(Math.abs(area(upper) + area(yard!.ring) - 50 * 24)).toBeLessThan(5);
  expect(walls.map(({ kind }) => kind)).toContain('ribbon');
  expect(walls.map(({ kind }) => kind)).toContain('rear');
});

test('the murals in the lanes fit the shape of their walls', () => {
  for (const { wall, from, to, pixels } of MURALS) {
    if (!('a' in wall)) continue;
    const long = Math.hypot(wall.b[0] - wall.a[0], wall.b[1] - wall.a[1]);
    expect(long / (to - from) / (pixels[0] / pixels[1])).toBeCloseTo(1, 1);
  }
});
