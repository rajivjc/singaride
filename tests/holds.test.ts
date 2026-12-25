import { expect, test } from 'vitest';
import { Holds } from '../src/core/holds.ts';

test('stays held until every holder lets go, however often they say so', () => {
  const holds = new Holds();
  const a = holds.hold();
  const b = holds.hold();
  a();
  a();
  expect(holds.active).toBe(true);
  b();
  expect(holds.active).toBe(false);
});
