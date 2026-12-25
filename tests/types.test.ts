import { expect, test } from 'vitest';
import { TYPES, fit, typical } from '../tools/buildings/types.ts';
import type { Design, Floor } from '../tools/buildings/survey-format.ts';

const stacks = (d: Design): Floor[][] => (d.floors ? [d.floors] : (d.sections ?? []).map((s) => s.floors ?? []));
const tall = (floors: Floor[]): number => floors.reduce((sum, f) => sum + f.height * (f.times ?? 1), 0);

test('the floors of every kind add up to about its height', () => {
  for (const [name, type] of Object.entries(TYPES)) {
    for (const floors of type.design!.flatMap(stacks)) expect(Math.abs(tall(floors) - type.height!), name).toBeLessThan(1.5);
  }
});

test('floors repeat until they fill the building', () => {
  const floors: Floor[] = [{ height: 4, kind: 'shops' }, { height: 3, times: 3, kind: 'holes' }];
  expect(fit(floors, 25).map((f) => f.times)).toEqual([undefined, 7]);
  expect(fit(floors, 5).map((f) => f.times)).toEqual([undefined, 1]);
});

test('an unseen building always gets the same front, and its floors come close to its height', () => {
  for (let hash = 0; hash < 40_000; hash += 997) {
    for (const height of [9, 14, 22, 38]) {
      const unseen = { height, size: 300, use: '', name: '', around: hash >>> 4, busy: hash % 2 === 0, street: hash % 3 > 0, walled: hash % 5 === 0, hash };
      const front = typical(unseen)!;
      expect(typical(unseen)).toEqual(front);
      for (const floors of front.design!.flatMap(stacks)) expect(Math.abs(tall(floors) - height), front.like).toBeLessThan(2.3);
    }
  }
});

test('huts and towers keep the older patterns', () => {
  expect(typical({ height: 4, size: 30, use: '', name: '', hash: 1, around: 1, busy: true, street: true, walled: false })).toBeNull();
  expect(typical({ height: 90, size: 900, use: 'office', name: '', hash: 1, around: 1, busy: true, street: true, walled: false })).toBeNull();
});
