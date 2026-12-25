import { expect, test } from 'vitest';
import { area, orient, setBack, type P, type Ring } from '../tools/buildings/shape.ts';

const ring = (...points: P[]): Ring => orient(points, false);
const box = (shape: Ring): number[] => {
  const [xs, zs] = [shape.map((p) => p[0]), shape.map((p) => p[1])];
  return [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)].map((v) => Math.round(v * 100) / 100);
};
/** One distance for the wall at z = 0, another for the rest. */
const along = (shape: Ring, front: number, others: number): number[] =>
  shape.map((a, i) => (a[1] === 0 && shape[(i + 1) % shape.length]![1] === 0 ? front : others));

test('a tower stands back from every side of its base', () => {
  const base = ring([0, 0], [30, 0], [30, 20], [0, 20]);
  const tower = setBack(base, base.map(() => 5))!;
  expect(box(tower)).toEqual([5, 5, 25, 15]);
  expect(area(tower)).toBeCloseTo(200);
});

test('a tower can stand back from one side and go straight up on the others', () => {
  const base = ring([0, 0], [30, 0], [30, 20], [0, 20]);
  expect(box(setBack(base, along(base, 8, 0))!)).toEqual([0, 8, 30, 20]);
});

test('a cut corner that shrinks to nothing is left out', () => {
  const base = ring([0, 0], [29, 0], [30, 1], [30, 20], [0, 20]);
  const tower = setBack(base, base.map(() => 6))!;
  expect(box(tower)).toEqual([6, 6, 24, 14]);
  expect(tower).toHaveLength(4);
});

test('walls that run on in the same line may stand back by different distances', () => {
  const base = ring([0, 0], [15, 0], [30, 0.1], [30, 20], [0, 20]);
  const tower = setBack(base, base.map((a) => (a[1] < 1 && a[0] < 20 ? a[0] / 3 + 1 : 0)));
  expect(tower).not.toBeNull();
  expect(area(tower!)).toBeLessThan(area(base));
});

test('nothing is left when a tower stands back too far', () => {
  const base = ring([0, 0], [30, 0], [30, 20], [0, 20]);
  expect(setBack(base, base.map(() => 11))).toBeNull();
});
