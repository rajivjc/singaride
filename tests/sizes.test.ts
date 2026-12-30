import { afterEach, expect, test, vi } from 'vitest';
import { countOf } from '../src/modules/swing/sizes.ts';

afterEach(() => vi.unstubAllGlobals());
const keep = (kept: Record<string, string>): void => {
  vi.stubGlobal('localStorage', { getItem: (key: string) => kept[key] ?? null });
};

test('the Play window counts what the otter has kept in the browser', () => {
  keep({ 'swing-pups': 'kaya chendol', 'swing-runs': '{"lizard":20.1}' });
  expect(countOf('swing-pups')).toBe(2);
  expect(countOf('swing-runs')).toBe(1);
  keep({ 'swing-pups': '' });
  expect(countOf('swing-pups')).toBe(0);
  expect(countOf('swing-runs')).toBe(0);
});
