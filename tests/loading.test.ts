import { expect, test } from 'vitest';
import { Loading, percent } from '../src/core/loading.ts';

test('loading only ever goes forward, and ends at 1', () => {
  const loading = new Loading();
  const seen: number[] = [];
  const stop = loading.watch((share) => seen.push(share));
  loading.reach('app', 0.5);
  loading.reach('app', 0.2);
  loading.reach('shaders', 0);
  const before = loading.share;
  // Later news of an earlier part changes nothing.
  loading.reach('ground', 0.1);
  expect(loading.share).toBe(before);
  loading.reach('tiles', 0.5);
  loading.reach('tiles');
  expect(loading.share).toBeCloseTo(1);
  expect(seen).toEqual([...seen].sort((a, b) => a - b));
  stop();
});

test('a percentage is never rounded up to done', () => {
  expect(percent(0)).toBe('0%');
  expect(percent(0.999)).toBe('99%');
  expect(percent(1)).toBe('100%');
});
