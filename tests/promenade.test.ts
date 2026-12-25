import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import type { LayerIndex } from '../src/world/tilefile.ts';
import { Bay, ROOT, distance, moved, readTile, spotOn } from '../tools/promenade/edge.ts';
import { STRETCHES } from '../tools/promenade/stretches.ts';

const bay = new Bay();
await bay.load([]);
const shores = STRETCHES.flatMap((s) => bay.between(s.from, s.to).map((shore) => ({ ...s, shore })));
const { tiles } = JSON.parse(await readFile(join(ROOT, 'public/tiles/promenade/index.json'), 'utf8')) as LayerIndex;

test('every stretch is still on the map', () => {
  expect(STRETCHES.filter((s) => !shores.some((found) => found.name === s.name)).map((s) => s.name)).toEqual([]);
});

test('every stretch has the water on its right', () => {
  let [right, all] = [0, 0];
  for (const { shore } of shores) {
    for (let s = 3; s < shore.length - 3; s += 3) {
      if (bay.wet(...spotOn(shore, s, 2).at) && !bay.wet(...spotOn(shore, s, -2).at)) right++;
      all++;
    }
  }
  // The map's water follows whole metres, so a sharp corner can be off.
  expect(right / all).toBeGreaterThan(0.9);
});

test('stretches do not overlap', () => {
  const ends = shores.map(({ shore }) => [spotOn(shore, 1), spotOn(shore, shore.length / 2), spotOn(shore, shore.length - 1)]);
  for (const [i, { shore, name }] of shores.entries()) {
    for (const [j, spots] of ends.entries()) {
      if (i === j) continue;
      for (const { at } of spots) {
        const off = shore.points.slice(1).reduce((best, p, k) => Math.min(best, distance(at, shore.points[k]!, p)), Infinity);
        expect(off, `${name} and ${shores[j]!.name}`).toBeGreaterThan(0.5);
      }
    }
  }
});

test('moving a shore sideways keeps its distance', () => {
  for (const { shore } of shores) {
    const inner = moved(shore, -1);
    expect(inner.length).toBe(shore.points.length);
    for (const [i, p] of inner.entries()) expect(Math.hypot(p[0] - shore.points[i]![0], p[1] - shore.points[i]![1])).toBeLessThan(2.05);
  }
});

test('nothing solid stands on a path', async () => {
  const inTheWay: string[] = [];
  for (const id of tiles) {
    const tile = (await readTile('promenade', id))!;
    const [tx, ty] = id.split('_').map(Number) as [number, number];
    const [x, z] = [(tx - 117) * 256, (116 - ty) * 256];
    const { walls = [], circles = [] } = tile.blockers ?? {};
    for (let i = 0; i < walls.length; i += 6) {
      for (const [a, b] of [[walls[i]!, walls[i + 1]!], [walls[i + 2]!, walls[i + 3]!]] as const) if (bay.toWay(a + x, b + z) < 0.3) inTheWay.push(`${id} ${a} ${b}`);
    }
    for (let i = 0; i < circles.length; i += 5) if (bay.toWay(circles[i]! + x, circles[i + 1]! + z) < 0.3) inTheWay.push(`${id} ${circles[i]}`);
  }
  expect(inTheWay).toEqual([]);
});
