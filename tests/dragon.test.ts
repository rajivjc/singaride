import { readFile } from 'node:fs/promises';
import { expect, test } from 'vitest';
import { body, tunnel } from '../src/modules/dragon/dragon.ts';
import { drawSolid, drawSteel } from '../src/modules/dragon/model.ts';
import { Pen, type Lines } from '../src/modules/dragon/pen.ts';
import { PIT } from '../src/modules/dragon/place.ts';
import { unpackTile } from '../src/world/tilefile.ts';

const sound = (lines: Lines): void => {
  expect(lines.position.every(Number.isFinite)).toBe(true);
  expect(lines.normal.every(Number.isFinite)).toBe(true);
  expect(lines.index.reduce((a, b) => Math.max(a, b), 0)).toBeLessThan(lines.position.length / 3);
};

test('the dragon stays inside its pit and stands on the sand', () => {
  sound(drawSteel('near'));
  sound(drawSolid());
  const pen = new Pen();
  tunnel(pen, 'near');
  body(pen);
  const steel = pen.done();
  let [low, high] = [Infinity, -Infinity];
  for (let i = 0; i < steel.position.length; i += 3) {
    expect(Math.abs(steel.position[i]!)).toBeLessThan(PIT.wide / 2);
    expect(Math.abs(steel.position[i + 2]!)).toBeLessThan(PIT.long / 2);
    low = Math.min(low, steel.position[i + 1]!);
    high = Math.max(high, steel.position[i + 1]!);
  }
  expect(low).toBeGreaterThan(-0.5);
  expect(high).toBeLessThan(4.5);
});

test('each version of the steel is lighter than the one before', () => {
  const [near, middle, far] = (['near', 'middle', 'far'] as const).map((d) => drawSteel(d).index.length / 3) as [number, number, number];
  expect(near).toBeLessThan(60_000);
  expect(middle).toBeLessThan(near / 3);
  expect(far).toBeLessThan(1000);
});

test('the wall of the pit stops the bike where it is drawn', async () => {
  const file = await readFile(new URL(`../public/tiles/dragon/${PIT.tile}.tile`, import.meta.url));
  const { blockers, data } = await unpackTile(new Uint8Array(file).buffer);
  const { x, z } = data as { x: number; z: number };
  const corners = Array.from(blockers!.points!.slice(0, 8));
  for (let i = 0; i < 8; i += 2) expect(Math.hypot(corners[i]! - x, corners[i + 1]! - z)).toBeCloseTo(Math.hypot(PIT.wide, PIT.long) / 2, 2);
});
