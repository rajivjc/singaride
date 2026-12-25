import { describe, expect, it } from 'vitest';
import { around, hull, rounded, sides } from '../tools/buildings/landmarks/downtown-kit.ts';
import { area, contains, signedArea, type Ring } from '../tools/buildings/shape.ts';

const square: Ring = [[0, 0], [0, 30], [30, 30], [30, 0]];

describe('downtown tower parts', () => {
  it('points every side away from the building', () => {
    for (const { a, b, n } of sides(square)) {
      const [x, z] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      expect(contains(square, x + n[0], z + n[1])).toBe(false);
      expect(contains(square, x - n[0], z - n[1])).toBe(true);
    }
  });

  it('wraps points in an outline that faces outwards', () => {
    const ring = hull([[0, 0], [30, 30], [15, 12], [0, 30], [30, 0]]);
    expect(ring).toHaveLength(4);
    expect(signedArea(ring)).toBeLessThan(0);
  });

  it('rounds corners without growing the outline', () => {
    const ring = rounded(square, 6);
    expect(ring.length).toBeGreaterThan(12);
    expect(area(ring)).toBeLessThan(900);
    expect(area(ring)).toBeGreaterThan(850);
  });

  it('spaces columns evenly, on corners made of short sides too', () => {
    expect(around(square, 10)).toHaveLength(12);
    expect(around(rounded(square, 10, 8), 3).length).toBeGreaterThan(25);
  });
});
