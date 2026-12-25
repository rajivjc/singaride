import { expect, test } from 'vitest';
import { worldToTile } from '../src/world/grid.ts';
import { City, nearestOn } from '../tools/buildings/city.ts';
import { decide } from '../tools/buildings/look.ts';
import { area } from '../tools/buildings/shape.ts';

test('a corner that the map puts on a lane draws back, and the building keeps its size', async () => {
  const [x, z] = [-642.7, 890.9];
  const city = new City({}, decide);
  const { tx, ty } = worldToTile(x, z);
  await city.open(tx, ty);
  const block = city.blocks(tx, ty).find((b) => b.feature.id.startsWith('f7920f88'))!;
  const lanes = city.streetsNear(x, z, 20).filter((s) => s.level === 0 && nearestOn(s, x, z).distance < 0.5);
  expect(lanes.length).toBeGreaterThan(0);
  expect(Math.min(...block.ring.flatMap((p) => lanes.map((s) => nearestOn(s, ...p).distance)))).toBeGreaterThan(1);
  expect(area(block.ring) / block.area).toBeGreaterThan(0.85);
}, 30_000);
