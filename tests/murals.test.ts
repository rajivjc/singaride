import { expect, test } from 'vitest';
import { MURALS } from '../src/modules/murals/list.ts';
import { allCorrections } from '../tools/buildings/landmarks/index.ts';

test('every mural has a wall to itself, kept free of shops and windows', async () => {
  const corrections = await allCorrections();
  const walls = MURALS.map(({ wall }) => ('building' in wall ? `${wall.building} ${wall.faces.join()}` : `${wall.a.join()} ${wall.b.join()}`));
  expect(new Set(walls).size).toBe(MURALS.length);
  expect(new Set(MURALS.map((m) => m.id)).size).toBe(MURALS.length);
  for (const { wall } of MURALS) if ('building' in wall) expect(corrections[wall.building]?.look?.bare).toContainEqual(wall.faces);
});
