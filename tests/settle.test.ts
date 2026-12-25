import { expect, test } from 'vitest';
import { COLOUR_STEP, ON_TOP } from '../src/modules/buildings/facades.ts';
import { meeting, triangles } from '../tools/buildings/flicker.ts';
import { Mesh } from '../tools/buildings/mesh.ts';
import { settle } from '../tools/buildings/settle.ts';

const rounded = (mesh: Mesh): Parameters<typeof triangles>[0] => ({ position: mesh.position.map((v) => Math.round(v * 64) / 64), color: mesh.colour, index: mesh.index });
const wallWithBand = (gap: number): { wall: Mesh; band: Mesh } => {
  const [wall, band] = [new Mesh(), new Mesh()];
  // Slanting, so that rounding pushes the corners about.
  const [a, b]: [[number, number], [number, number]] = [[10.31, 20.17], [21.83, 27.59]];
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [nx, nz] = [-(b[1] - a[1]) / length, (b[0] - a[0]) / length];
  wall.wall(a, b, 3, 8, { facade: 'plain', colour: '#d8c090' });
  const at = (t: number): [number, number] => [a[0] + (b[0] - a[0]) * t + nx * gap, a[1] + (b[1] - a[1]) * t + nz * gap];
  band.wall(at(0.2), at(0.6), 3, 4, { facade: 'plain', colour: '#704020' });
  return { wall, band };
};

test('a band in the same place as its wall steps forward, and is marked as on top', () => {
  const { wall, band } = wallWithBand(0);
  const found = (): number => meeting([...triangles(rounded(wall), 'wall'), ...triangles(rounded(band), 'band')]).length;
  expect(found()).toBeGreaterThan(0);
  const before = [...wall.position];
  settle([wall, band]);
  expect(found()).toBe(0);
  expect(wall.position).toEqual(before);
  expect(band.colour[2]).toBeGreaterThan(COLOUR_STEP * ON_TOP);
  expect(wall.colour[2]).toBeLessThan(COLOUR_STEP * ON_TOP);
});

test('a surface that already stands clear stays where it is', () => {
  const { wall, band } = wallWithBand(0.1);
  const before = [...band.position];
  settle([wall, band]);
  expect(band.position).toEqual(before);
});
