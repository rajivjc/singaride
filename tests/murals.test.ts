import { expect, test } from 'vitest';
import { MURALS } from '../src/modules/murals/list.ts';
import { allCorrections } from '../tools/buildings/landmarks/index.ts';

test('every mural has a wall to itself, kept free of shops and windows', async () => {
  const corrections = await allCorrections();
  const walls = MURALS.map((m) => `${m.building} ${m.faces.join()}`);
  expect(new Set(walls).size).toBe(MURALS.length);
  expect(new Set(MURALS.map((m) => m.id)).size).toBe(MURALS.length);
  for (const { building, faces } of MURALS) expect(corrections[building]?.look?.bare).toContainEqual(faces);
});
