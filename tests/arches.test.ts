import { expect, test } from 'vitest';
import { WallFace, archPath, archTop } from '../tools/buildings/arches.ts';
import { Mesh } from '../tools/buildings/mesh.ts';
import { paint } from '../tools/buildings/landmarks/kit.ts';

test.each(['pointed', 'foil', 'round'] as const)('a %s arch fills its box and is the same on both sides', (kind) => {
  for (const [width, height] of [[1, 2.4], [4.5, 5.9]] as const) {
    const path = archPath(kind, width, height);
    expect(Math.max(...path.map((p) => p[1]))).toBeCloseTo(height, 1);
    expect(Math.max(...path.map((p) => Math.abs(p[0])))).toBeCloseTo(width / 2, 5);
    path.forEach(([x, y], i) => {
      const twin = path[path.length - 1 - i]!;
      expect(twin[0]).toBeCloseTo(-x, 5);
      expect(twin[1]).toBeCloseTo(y, 5);
    });
    expect(archTop(path, 0.01)).toBeGreaterThan(height * 0.9);
  }
});

test('a pierced wall keeps its wall inside its own edges', () => {
  const mesh = new Mesh();
  const wall = new WallFace([10, 10], [16, 10], 3);
  wall.pierced(mesh, mesh, 0, 6, 0, 5, [{ s: 3, y: 1, width: 1.6, height: 3, kind: 'foil', deep: 0.4, fill: 'glass' }], paint('#e9dec4'), paint('#f4eddb'));
  expect(mesh.triangles).toBeGreaterThan(20);
  expect(wall.at(0, 0)).toEqual([10, 3, 10]);
  // The outside is where Mesh.wall faces.
  expect(wall.at(0, 0, 1)[2]).toBe(11);
});
