import { expect, test } from 'vitest';
import { entrance } from '../tools/buildings/entrances.ts';
import type { Street } from '../tools/buildings/city.ts';
import type { Blockers, Site } from '../tools/buildings/generic.ts';
import { Mesh } from '../tools/buildings/mesh.ts';

const door = (seed: number, old: boolean, streets: Street[] = []): Blockers => {
  const blockers: Blockers = { circles: [], walls: [], rings: [] };
  const edge = { a: [-5, 0], b: [5, 0], length: 10, nx: 0, nz: 1, hidden: -Infinity } as unknown as Parameters<typeof entrance>[1]['edge'];
  entrance({ details: new Mesh(), blockers, city: { streetsNear: () => streets }, dx: 0, dz: 0 } as unknown as Site, { edge, x: 0, z: 0, y: 3, room: 8, height: 4, seed, old });
  return blockers;
};

test('what stands beside a front door stops the bike, and the way in stays free', () => {
  for (const old of [false, true]) {
    for (let seed = 0; seed < 6; seed++) {
      const blockers = door(seed, old);
      const sides = [...blockers.circles.map(([x, , r]) => Math.abs(x) - r), ...blockers.rings.flatMap(({ points }) => points.map(([x]) => Math.abs(x)))];
      expect(sides.length).toBeGreaterThan(0);
      expect(Math.min(...sides)).toBeGreaterThan(1);
    }
  }
});

test('nothing is put out on a path that cuts the corner beside a door', () => {
  const path: Street = { id: 'p', kind: 'footpath', class: 'footway', width: 2.4, level: 0, points: [[3, 3, -5], [3, 3, 5]] };
  // Timber slats, with a planter on each side.
  expect(door(2, false).rings).toHaveLength(2);
  const [left, ...others] = door(2, false, [path]).rings;
  expect(others).toHaveLength(0);
  expect(Math.max(...left!.points.map(([x]) => x))).toBeLessThan(0);
});
