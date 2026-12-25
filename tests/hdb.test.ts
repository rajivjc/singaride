import { expect, test } from 'vitest';
import { GLYPHS } from '../src/modules/buildings/facades.ts';
import { area, orient, type Ring } from '../tools/buildings/shape.ts';
import { joined } from '../tools/hdb/draw.ts';
import { lettersMatch, matchStreets } from '../tools/hdb/join.ts';
import { recess, sidesOf } from '../tools/hdb/kit.ts';
import { groundOf } from '../tools/hdb/ground.ts';
import { makePlans, type Plan } from '../tools/hdb/plan.ts';
import { SEEN } from '../tools/hdb/seen.ts';
import { levels } from '../tools/hdb/work.ts';

const { plans, replaces } = await makePlans();
const find = (block: string): Plan[] => plans.filter((p) => p.block.block === block);

test('street codes are matched by their letters and block numbers', () => {
  expect(lettersMatch('BAS02G', 'BAIN ST')).toBe(true);
  expect(lettersMatch('TAP10G', 'TG PAGAR PLAZA')).toBe(true);
  expect(lettersMatch('QUS00Z', 'BAIN ST')).toBe(false);
  const found = matchStreets(
    [{ code: 'BAS05U', block: '5' }, { code: 'BAS02G', block: '231' }, { code: 'BAS02G', block: '232' }],
    [{ street: 'BAIN ST', block: '231' }, { street: 'BAIN ST', block: '232' }, { street: 'BANDA ST', block: '5' }],
  );
  expect(found.get('BAS02G')).toBe('BAIN ST');
  expect(found.get('BAS05U')).toBe('BANDA ST');
});

test('the ground floor follows the year and the uses', () => {
  const block = { id: '1', block: '1', polygons: [] };
  expect(groundOf({ ...block, year: 1985, uses: ['residential'] })).toBe('open');
  expect(groundOf({ ...block, year: 1965, uses: ['residential'] })).toBe('homes');
  expect(groundOf({ ...block, year: 1985, uses: ['residential', 'commercial'] })).toBe('shops');
  // The counts of homes say more than the year: 12 on each of 16 storeys, and 4 on each of 24 out of 25.
  expect(groundOf({ ...block, year: 1973, uses: ['residential'], units: 192, storeys: 16 })).toBe('homes');
  expect(groundOf({ ...block, year: 1970, uses: ['residential'], units: 96, storeys: 25 })).toBe('open');
});

test('Hong Lim Complex is towers on a podium', () => {
  const [podium] = find('531');
  const [tower] = find('532');
  expect(tower!.on).toBe(podium);
  // Twenty storeys in all, the podium's four among them.
  expect(levels(tower!, 3).base).toBe(levels(podium!, 3).top);
  expect(levels(tower!, 3).top).toBeGreaterThan(55);
  expect(levels(tower!, 3).top).toBeLessThan(70);
});

test('every block in the area has a number that can be painted, and replaces what the map had', () => {
  expect(plans.length).toBeGreaterThan(40);
  expect(replaces.length).toBeGreaterThan(20);
  for (const { block } of plans) for (const letter of block.block) expect(GLYPHS.letters).toContain(letter);
});

test('a recessed side moves in and its neighbours follow', () => {
  const ring: Ring = orient([[0, 0], [20, 0], [20, 10], [0, 10]]);
  const sides = sidesOf(ring);
  const long = sides.findIndex((s) => s.length === 20);
  expect(area(recess(sides, new Set([long]), 2))).toBeCloseTo(160);
  // Too deep to fit, so it stays where it was.
  const chosen = new Set([long]);
  expect(area(recess(sides, chosen, 11))).toBeCloseTo(200);
  expect(chosen.size).toBe(0);
});

test('a road that the map loses under a block of homes is put back, but not a side road', () => {
  const road = (id: string, ...points: [number, number, number][]) => ({ id, kind: 'road', class: 'service', width: 5, level: 0, points });
  const near = road('a', [0, 3, 0], [20, 3, 0]);
  const far = road('a', [34, 3, 1], [60, 3, 1]);
  expect(joined([near, far]).slice(2).map((s) => s.points)).toEqual([[[20, 3, 0], [34, 3, 1]]]);
  // Another road, a turn, and a gap too long to be a block.
  expect(joined([near, road('b', [34, 3, 0], [60, 3, 0])])).toHaveLength(2);
  expect(joined([near, road('a', [34, 3, 8], [34, 3, 40])])).toHaveLength(2);
  expect(joined([near, road('a', [50, 3, 0], [80, 3, 0])])).toHaveLength(2);
});

test('paint seen in photos is for blocks that exist, and no block has two coats', () => {
  const real = new Set(plans.map(({ block }) => `${block.block}|${block.street}`));
  const streets = new Set(plans.map(({ block }) => block.street));
  const rows = SEEN.flatMap(({ street, blocks }) => (blocks ?? ['']).map((b) => `${b}|${street}`));
  expect(new Set(rows).size).toBe(rows.length);
  // Streets of areas that are not on the map yet can't be checked.
  const lost = SEEN.flatMap(({ street, blocks }) => (streets.has(street) ? (blocks ?? []).map((b) => `${b}|${street}`) : [])).filter((row) => !real.has(row));
  expect(lost).toEqual([]);
});
