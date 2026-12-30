import { expect, test } from 'vitest';
import { BLOCK, Packer, packBlock } from '../src/workshop/astc.ts';

const bits = (block: Uint8Array, at: number, count: number): number => {
  let out = 0;
  for (let i = 0; i < count; i++) out |= ((block[(at + i) >> 3]! >> ((at + i) & 7)) & 1) << i;
  return out;
};
const packed = (colours: number[][], at: (i: number) => number): Uint8Array => {
  const out = new Uint8Array(BLOCK);
  packBlock(Uint8Array.from(Array.from({ length: 16 }, (_, i) => colours[at(i)]!).flat()), out, 0);
  return out;
};

test('a block of one colour is stored exactly', () => {
  expect([...packed([[200, 0, 128, 255]], () => 0)]).toEqual([0xfc, 0xfd, 255, 255, 255, 255, 255, 255, 200, 200, 0, 0, 128, 128, 255, 255]);
});

test('a block of two colours keeps both, the brighter one second', () => {
  for (const flip of [0, 1]) {
    const block = packed([[200, 0, 0, 255], [90, 255, 0, 255]], (i) => (i & 1) ^ flip);
    expect(bits(block, 0, 11)).toBe(0x43);
    expect(Array.from({ length: 8 }, (_, i) => bits(block, 17 + i * 8, 8))).toEqual([200, 90, 0, 255, 0, 0, 255, 255]);
  }
});

test('one channel can go its own way', () => {
  const block = packed([[200, 0, 0, 255], [200, 255, 0, 255], [40, 0, 0, 255], [40, 255, 0, 255]], (i) => i & 3);
  expect(bits(block, 0, 11)).toBe(0x451);
  expect(bits(block, 74, 2)).toBeLessThan(2);
});

test('the larger sizes are packed and the next one is left as it is', () => {
  const packer = new Packer(16, 3, 2);
  for (let i = 0; i < 3; i++) packer.add(new Uint8Array(16 * 16 * 4).fill(7));
  const { levels, rest } = packer.done();
  expect(levels.map(({ width, data }) => [width, data.length])).toEqual([[16, 16 * 48], [8, 4 * 48]]);
  expect(rest).toEqual(new Uint8Array(4 * 4 * 4 * 3).fill(7));
  expect(levels.every(({ data }) => data[8] === 7)).toBe(true);
});
