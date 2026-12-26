import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { plan } from '../tools/buildings/street-fronts.ts';
import { HOUSE_FIRSTS, HOUSE_KINDS, HOUSE_WORDS, REAL_HOUSES, TOWER_FIRSTS } from '../tools/shopfronts/catalogue.ts';
import { dice, houseName, type ShopSite } from '../tools/shopfronts/kit.ts';
import { ShopMesh } from '../tools/shopfronts/mesh.ts';
import { HOUSE_CELLS } from '../tools/shopfronts/widths.ts';
import { houseCells } from '../src/modules/shopfronts/atlas.ts';

const lengths = [5.2, 9, 13.7, 24, 41, 69, 98, 162, 187];

test('the parts of a front cover the wall, without gaps', () => {
  for (const mall of [true, false]) {
    for (const length of lengths) {
      for (let n = 0; n < 20; n++) {
        const parts = plan(length, { mall, roll: dice(`wall ${n}`) }, n);
        expect(parts[0]!.from).toBe(0);
        expect(parts.at(-1)!.to).toBeCloseTo(length);
        parts.slice(1).forEach((part, i) => expect(part.from).toBeCloseTo(parts[i]!.to));
        for (const { from, to } of parts) expect(to - from).toBeGreaterThan(4);
      }
    }
  }
});

test('a long wall has one named way in, and changes along its length', () => {
  for (const mall of [true, false]) {
    for (let n = 0; n < 20; n++) {
      const parts = plan(120, { mall, roll: dice(`wall ${n}`) }, n);
      expect(parts.filter((p) => p.main)).toHaveLength(1);
      expect(new Set(parts.map((p) => p.kind)).size).toBeGreaterThan(2);
      for (const { from, to } of parts) expect(to - from).toBeLessThan(33);
    }
  }
});

test('every word for a building name is painted, in a place of its own', () => {
  // Repaint the sheet after changing the words.
  expect(Object.keys(HOUSE_CELLS)).toEqual([...HOUSE_WORDS]);
  const cells = Object.values(HOUSE_CELLS);
  for (const [i, [x, y, w, h]] of cells.entries()) {
    expect(houseCells().some(([a, b, c, d]) => x >= a && y >= b && x + w <= a + c && y + h <= b + d)).toBe(true);
    for (const [x2, y2, w2, h2] of cells.slice(i + 1)) expect(x + w <= x2 || x2 + w2 <= x || y + h <= y2 || y2 + h2 <= y).toBe(true);
  }
});

test('a building keeps its name, and no two on a road share one', () => {
  const site: ShopSite = { shops: new ShopMesh(), goods: new ShopMesh(), placed: [], houses: [], dx: 0, dz: 0 };
  const names = Array.from({ length: 90 }, (_, i) => houseName(site, `house ${i}`, [i * 40, 0], i % 2 === 0).join(' '));
  expect(new Set(names).size).toBe(90);
  expect(houseName(site, 'house 7', [500, 500]).join(' ')).toBe(names[7]);
  for (let i = 0; i + 20 < 90; i++) expect(new Set(names.slice(i, i + 20).map((n) => n.replace(/ \w+$/, ''))).size).toBe(20);
});

test('landmark towers and other buildings never share a word', () => {
  expect(TOWER_FIRSTS.filter((word) => (HOUSE_FIRSTS as readonly string[]).includes(word))).toEqual([]);
});

test('no building has the name of a real one on the map', () => {
  const folder = join(import.meta.dirname, '../data/map/buildings');
  const real = new Set(readdirSync(folder).flatMap((file) =>
    [...readFileSync(join(folder, file), 'utf8').matchAll(/"name": ?"([^"]+)"/g)].map((m) => m[1]!.toUpperCase())));
  expect(real.size).toBeGreaterThan(200);
  for (const first of [...HOUSE_FIRSTS, ...TOWER_FIRSTS]) for (const kind of new Set([...HOUSE_KINDS.tall, ...HOUSE_KINDS.low])) {
    const name = `${first} ${kind}`;
    if (!REAL_HOUSES.includes(name)) expect(real.has(name), name).toBe(false);
  }
});
