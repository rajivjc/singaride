import { describe, expect, it } from 'vitest';
import { behindKerb, cornersIn } from '../tools/buildings/city.ts';
import type { Ring } from '../tools/buildings/shape.ts';

/** Two houses side by side, 5 m wide and 15 m deep, with their fronts at z = 0. */
const left: Ring = [[5, 0], [5, -15], [0, -15], [0, 0]];
const right: Ring = [[10, 0], [10, -15], [5, -15], [5, 0]];

describe('rows of shophouses by a kerb', () => {
  it('moves fronts that stand on the road behind the kerb, and keeps neighbours together', () => {
    const road = (_: number, z: number): boolean => z > -2;
    const [a, b] = [left, right].map((ring) => behindKerb(ring, road, [left, right])) as [Ring, Ring];
    expect(a[0]![1]).toBeLessThan(-2);
    expect(a[0]![1]).toBeGreaterThan(-3);
    expect(a[0]).toEqual(b[3]);
    expect(a[1]).toEqual(left[1]);
  });

  it('leaves a row behind the kerb alone', () => {
    expect(behindKerb(left, (_, z) => z > 1, [left, right])).toBe(left);
  });
});

describe('one corner on a road', () => {
  it('draws in that corner and leaves the others', () => {
    const square: Ring = [[20, 0], [20, -20], [0, -20], [0, 0]];
    const moved = cornersIn(square, (x, z) => x > 17 && z > -3);
    expect(moved[0]![0]).toBeLessThan(17);
    expect(moved[0]![1]).toBeLessThan(-2.5);
    expect(moved.slice(1)).toEqual(square.slice(1));
  });
});
