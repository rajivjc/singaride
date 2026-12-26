import { readFile, readdir } from 'node:fs/promises';
import { expect, test } from 'vitest';
import { ACCENTS, COLOUR_STEP, FACADES, ON_TOP } from '../src/modules/buildings/facades.ts';
import { unpackTile } from '../src/world/tilefile.ts';
import type { Feature } from '../tools/buildings/city.ts';
import { decide } from '../tools/buildings/look.ts';
import { Mesh } from '../tools/buildings/mesh.ts';
import { triangulate, type Ring } from '../tools/buildings/shape.ts';

const feature = (more: Partial<Feature>): Feature => ({ id: 'a1b2c3d4', base: 0, height: 10, heightSource: 'measured', polygons: [], ...more });
const look = (more: Partial<Feature>, size: number) => {
  const f = feature(more);
  // The builder passes a copy, so being the same building must go by id.
  return decide({ ...f }, f, size);
};

test('looks follow what the map says', () => {
  expect(look({}, 120).kind).toBe('shophouse');
  expect(look({ name: 'Masjid Sultan' }, 900).kind).toBe('mosque');
  expect(look({ name: 'Masjid Sultan Annexe House' }, 900).kind).not.toBe('mosque');
  expect(look({ name: 'Blk 34 Chin Swee Road', height: 60 }, 1200).wall).toBe('hdb');
  expect(look({ class: 'roof', height: 5 }, 300).kind).toBe('canopy');
  expect(look({ class: 'roof', height: 160 }, 1500).kind).not.toBe('canopy');
});

test('a building always gets the same look', () => {
  expect(look({ height: 90 }, 1500)).toEqual(look({ height: 90 }, 1500));
});

test('triangles cover an outline with a hole exactly', () => {
  const outer: Ring = [[0, 0], [0, 10], [10, 10], [10, 0]];
  const hole: Ring = [[4, 4], [6, 4], [6, 6], [4, 6]];
  const points = [...outer, ...hole];
  const total = triangulate(outer, [hole]).reduce((sum, [a, b, c]) => {
    const [p, q, r] = [points[a]!, points[b]!, points[c]!];
    return sum + Math.abs((q[0] - p[0]) * (r[1] - p[1]) - (r[0] - p[0]) * (q[1] - p[1])) / 2;
  }, 0);
  expect(total).toBeCloseTo(96);
});

test('walls face outwards and show whole windows', () => {
  const mesh = new Mesh();
  const ring: Ring = [[0, 0], [0, 10], [10, 10], [10, 0]];
  mesh.walls(ring, 0, 12, { facade: 'punched', colour: '#ffffff' });
  const { position, index, uv } = mesh.out() as unknown as { position: { values: number[] }; index: Uint16Array; uv: { values: number[] } };
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => position.values.slice(index[t + k]! * 3, index[t + k]! * 3 + 3)) as [number[], number[], number[]];
    const [u, v] = [b, c].map((p) => p.map((n, i) => n - a[i]!)) as [number[], number[]];
    const nx = u[1]! * v[2]! - u[2]! * v[1]!;
    const nz = u[0]! * v[1]! - u[1]! * v[0]!;
    const [mx, mz] = [(a[0]! + b[0]! + c[0]!) / 3 - 5, (a[2]! + b[2]! + c[2]!) / 3 - 5];
    expect(nx * mx + nz * mz).toBeGreaterThan(0);
  }
  // Two windows across and two up in each repeat.
  for (const value of uv.values) expect((value * 2) % 1).toBeCloseTo(0);
});

const folder = (layer: string): URL => new URL(`../public/tiles/${layer}/`, import.meta.url);

test('every tile uses patterns and colours that exist', async () => {
  for (const layer of ['buildings', 'building-details']) {
    for (const file of (await readdir(folder(layer))).filter((f) => f.endsWith('.tile'))) {
      const tile = await unpackTile(new Uint8Array(await readFile(new URL(file, folder(layer)))).buffer);
      let [pattern, accent] = [0, 0];
      // A surface that lies on another one has a mark on top of its second colour.
      // The plain stand-in for far shadows is never seen, so it has no colours.
      for (const { color, shadowOnly } of tile.meshes ?? []) {
        if (shadowOnly) continue;
        for (let i = 0; i < color!.length; i += 3) {
          pattern = Math.max(pattern, Math.floor(color![i]! / COLOUR_STEP + 0.01));
          accent = Math.max(accent, Math.floor(color![i + 2]! / COLOUR_STEP + 0.01) % ON_TOP);
        }
      }
      expect(pattern, file).toBeLessThan(FACADES.length);
      expect(accent, file).toBeLessThan(ACCENTS.length);
    }
  }
}, 90_000);

test('every tile with mapped buildings has something built on it', async () => {
  const mapped = (await readdir(new URL('../data/map/buildings/', import.meta.url))).filter((f) => f.endsWith('.json'));
  const { tiles } = JSON.parse(await readFile(new URL('index.json', folder('buildings')), 'utf8')) as { tiles: string[] };
  const missing = mapped.map((f) => f.slice(0, -5)).filter((id) => !tiles.includes(id));
  // A lone outline, or a pair of huts, may be a mistake that stands in a road, which is left out.
  const wrong = await Promise.all(missing.map(async (id) => {
    const outlines = JSON.parse(await readFile(new URL(`../data/map/buildings/${id}.json`, import.meta.url), 'utf8')) as { polygons: number[][][] }[];
    const small = outlines.every(({ polygons: [[ring = []] = []] }) => {
      const across = (axis: number): number => {
        const all = ring.filter((_, i) => i % 2 === axis);
        return Math.max(...all) - Math.min(...all);
      };
      return across(0) < 9 && across(1) < 9;
    });
    return outlines.length > (small ? 2 : 1) ? id : null;
  }));
  expect(wrong.filter((id) => id !== null)).toEqual([]);
});
