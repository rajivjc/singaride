import { expect, test } from 'vitest';
import type { Block, City, Street } from '../tools/buildings/city.ts';
import { bareParts, edgesOf } from '../tools/buildings/generic.ts';
import { contains, type Ring } from '../tools/buildings/shape.ts';

const house = (id: string, ring: Ring, more: Partial<Block['feature']> = {}): Block => {
  const feature = { id, heightSource: 'map', ...more };
  return { feature, owner: feature, ring, holes: [], area: 100, ground: 0, bottom: 0, top: 9, order: 1, look: { kind: 'block' } } as unknown as Block;
};
const box = (x0: number, z0: number, x1: number, z1: number): Ring => [[x0, z0], [x0, z1], [x1, z1], [x1, z0]];
const cityOf = (blocks: Block[], streets: Street[] = [], road: (x: number, z: number) => boolean = () => false): City => ({
  over: (x: number, z: number, except?: Block) => blocks.filter((b) => b !== except && contains(b.ring, x, z)),
  streetsNear: () => streets,
  correction: () => undefined,
  isRoad: road,
}) as unknown as City;
/** The length of the wall facing east that shows although it counts as hidden. */
const showing = (block: Block, city: City): number =>
  edgesOf(block.ring, block, city).filter((e) => Math.abs(e.a[0] - 10) + Math.abs(e.b[0] - 10) < 0.1).flatMap((e) => bareParts(e, block, city)).reduce((s, [from, to]) => s + to - from, 0);

const home = house('home', box(0, 0, 10, 20));

test('a shared wall shows where the neighbour ends sooner', () => {
  expect(showing(home, cityOf([home, house('same', box(10, 0, 20, 20))]))).toBe(0);
  expect(showing(home, cityOf([home, house('short', box(10, 0, 20, 18.4))]))).toBeCloseTo(1.6, 1);
});

test('a shared wall shows beside a neighbour that is left out for standing on a road', () => {
  const east = (road: (x: number) => boolean): number => {
    const city = cityOf([home, house('small', box(10, 0, 20, 20), { heightSource: 'guess' })], [], road);
    return edgesOf(home.ring, home, city).find((e) => e.a[0] === 10 && e.b[0] === 10)!.hidden;
  };
  expect(east(() => false)).toBe(9);
  expect(east((x) => x > 10)).toBe(-Infinity);
});
