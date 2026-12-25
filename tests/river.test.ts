import { expect, test } from 'vitest';
import { boatLoop, drawBumboat } from '../src/modules/river/boats.ts';
import { MODELS } from '../src/modules/river/models.ts';
import { Pen, paint, type P, type V3 } from '../src/modules/river/pen.ts';
import { River } from '../tools/river/ground.ts';
import { findBanks, spotOn } from '../tools/river/shore.ts';

const river = new River();
await river.load();

test('boats keep to the water', () => {
  const loop = boatLoop();
  loop.arcLengthDivisions = 2000;
  const length = loop.getLength();
  const aground: string[] = [];
  for (let s = 0; s < length; s += 2) {
    const { x, z } = loop.getPointAt(s / length);
    // Under a bridge the map may show the road instead of the water.
    if (river.top(x, z).deck) continue;
    for (const [dx, dz] of [[-2, 0], [2, 0], [0, -2], [0, 2]] as const) {
      if (!river.wet(x + dx, z + dz) && !river.top(x + dx, z + dz).deck) aground.push(`${x.toFixed()}, ${z.toFixed()}`);
    }
  }
  expect(aground).toEqual([]);
});

test('every bank has water on its right and land on its left', () => {
  const banks = findBanks(river).filter((b) => b.length > 20);
  expect(banks.length).toBeGreaterThan(5);
  let [right, all] = [0, 0];
  for (const bank of banks) {
    for (let s = 5; s < bank.length - 5; s += 5) {
      const { at: [x, z], dir } = spotOn(bank, s);
      const side = (k: number): P => [x - dir[1] * k, z + dir[0] * k];
      if (river.wet(...side(2)) && !river.wet(...side(-2))) right++;
      all++;
    }
  }
  // The map's water follows whole metres, so a sharp corner can be off.
  expect(right / all).toBeGreaterThan(0.9);
});

test('faces point outwards, whatever way the pen is turned', () => {
  for (const turn of [[1, 0], [0, 1], [-0.6, 0.8]] as P[]) {
    const pen = new Pen();
    pen.at([50, 3, -20], turn, () => {
      pen.prism([[-1, -1], [1, -1], [1, 1], [-1, 1]], 0, 2, paint('#888888'), paint('#888888'), true);
    });
    const geometry = pen.geometry();
    const { index } = geometry;
    const position = geometry.getAttribute('position');
    const corner = (i: number): V3 => [0, 1, 2].map((k) => position.array[index!.array[i]! * 3 + k]!) as V3;
    let volume = 0;
    for (let i = 0; i < index!.count; i += 3) {
      const [a, b, c] = [corner(i), corner(i + 1), corner(i + 2)].map(([x, y, z]): V3 => [x - 50, y - 4, z + 20]) as [V3, V3, V3];
      volume += (a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
    }
    expect(volume).toBeCloseTo(8, 2);
  }
});

test('sorting into tiles keeps every triangle', () => {
  const pen = new Pen();
  for (const x of [-10, 10, 250, 270]) pen.block(x, 5, 2, 2, 0, 1, paint('#888888'));
  const tiles = [...pen.tiles().values()];
  expect(tiles.length).toBe(3);
  expect(tiles.reduce((sum, t) => sum + (t.index as Uint16Array).length / 3, 0)).toBe(pen.triangles);
});

test('tables and boats stay cheap to draw', () => {
  for (const [name, { full, plain }] of Object.entries(MODELS)) {
    const [near, far] = [full().triangles, plain?.().triangles ?? 0];
    expect(far, name).toBeLessThanOrEqual(near);
    expect(far, name).toBeLessThan(200);
  }
  expect(drawBumboat().triangles).toBeLessThan(5000);
});
