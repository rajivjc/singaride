import { expect, test } from 'vitest';
import { addPart, countFor, sortIntoBlocks } from '../src/world/detail.ts';

/** Flat right-angled triangles, `thin` metres one way and 10 m the other. */
function strips(widths: number[], spread = 0) {
  const position = new Float32Array(widths.flatMap((thin, i) => {
    const x = i * spread;
    return [x, i, 0, x + 10, i, 0, x, i, thin];
  }));
  return { position, index: Uint16Array.from({ length: widths.length * 3 }, (_, i) => i) };
}

test('thick triangles come first, and every one is kept', () => {
  const { position, index } = strips([0.02, 5, 0.3, 0.001, 1]);
  const { blocks } = sortIntoBlocks(position, index);
  expect([...index].filter((_, i) => i % 3 === 0).map((i) => i / 3)).toEqual([1, 4, 2, 0, 3]);
  // Corners stay in order, or the triangle would face the other way.
  expect([...index.slice(0, 3)]).toEqual([3, 4, 5]);
  expect(blocks).toHaveLength(1);
  expect(blocks[0]!.low).toEqual([0, 0, 0]);
  expect(blocks[0]!.high).toEqual([10, 4, 5]);
});

test('close up everything is drawn, and nothing thicker than the limit is ever left out', () => {
  const widths = [0.02, 5, 0.3, 0.001, 1, 0.07, 0.5];
  const { position, index } = strips(widths);
  const [block] = sortIntoBlocks(position, index).blocks;
  expect(countFor(block!, 0)).toBe(index.length);
  for (const limit of [0.05, 0.1, 0.25, 0.7, 50]) {
    const drawn = new Set([...index.slice(0, countFor(block!, limit))].map((i) => Math.floor(i / 3)));
    widths.forEach((w, i) => { if (w >= limit) expect(drawn.has(i)).toBe(true); });
  }
});

test('large meshes are split into blocks that hold every triangle once, inside their box', () => {
  const widths = Array.from({ length: 6000 }, (_, i) => 0.01 + (i % 7) * 0.2);
  const { position, index } = strips(widths, 0.04);
  const { blocks } = sortIntoBlocks(position, index);
  expect(blocks.length).toBeGreaterThan(2);
  expect(new Set(index).size).toBe(18000);
  let at = 0;
  for (const { start, counts, low, high } of blocks) {
    expect(start).toBe(at);
    at += counts.at(-1)!;
    for (const corner of index.slice(start, at)) {
      const x = position[corner * 3]!;
      expect(x >= low[0] && x <= high[0]).toBe(true);
    }
  }
  expect(at).toBe(index.length);
});

test('parts that follow on from each other are drawn as one', () => {
  const parts = { starts: [], counts: [] };
  addPart(parts, 0, 30);
  addPart(parts, 30, 12);
  addPart(parts, 60, 0);
  addPart(parts, 90, 6);
  expect(parts).toEqual({ starts: [0, 90], counts: [42, 6] });
});
