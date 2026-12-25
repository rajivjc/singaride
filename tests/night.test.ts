import { Color } from 'three';
import { expect, test } from 'vitest';
import { Halos } from '../src/look/halos.ts';
import { facts, setDarkness } from '../src/look/evening.ts';
import { lampsIn } from '../src/modules/night/index.ts';
import { floods } from '../src/modules/night/places.ts';
import skypark from '../src/modules/night/skypark.json' with { type: 'json' };
import tops from '../src/modules/night/tops.json' with { type: 'json' };
import { MERLION } from '../src/modules/merlion/place.ts';
import { parseTileId, tileOrigin } from '../src/world/grid.ts';

const at = { tx: 117, ty: 117 };
const o = tileOrigin(at.tx, at.ty);

test('a street lamp lights the road in front of its pole, and one with two arms both sides', () => {
  const one = lampsIn({ ...at, layer: 'street', instances: [{ model: 'lamp-main', transform: new Float32Array([10, 3, 20, 0, 1]) }] })!;
  expect(one.pools).toHaveLength(1);
  expect(one.pools[0]).toMatchObject({ x: 10 + o.x, top: 13 });
  expect(one.pools[0]!.z).toBeCloseTo(20 + o.z - 2.2);
  expect(one.halos).toHaveLength(1);
  const two = lampsIn({ ...at, layer: 'street', instances: [{ model: 'lamp-main-double', transform: new Float32Array([10, 3, 20, 0, 1]) }] })!;
  expect(two.pools.map((p) => Math.round((p.z - o.z) * 10) / 10)).toEqual([17.8, 22.2]);
});

test('paths have a lamp every 14 m, and tunnels none', () => {
  const path = (level: number) => lampsIn({ ...at, layer: 'ground', data: { lines: [{ kind: 'footpath', level, points: [0, 3, 0, 100, 3, 0] }] } });
  const { pools } = path(0)!;
  expect(pools).toHaveLength(7);
  expect(pools[1]!.x - pools[0]!.x).toBeCloseTo(14);
  expect(path(-1)).toBeNull();
});

test('stations and overhead bridges are lit under their roofs', () => {
  const { pools, halos } = lampsIn({ ...at, layer: 'transit', data: { lamps: [[1, 6.4, 2, 4, 1.5]] } })!;
  expect(pools).toHaveLength(1);
  expect(pools[0]!.radius).toBe(4);
  expect(pools[0]!.top).toBeGreaterThan(6.4);
  expect(halos).toHaveLength(0);
});

test('lamps along the bay are bright on tall poles and small by the railing', () => {
  const { pools, halos } = lampsIn({ ...at, layer: 'promenade', data: { lamps: [1, 7.5, 2, 5, 3.6, 6] } })!;
  expect(pools.map((p) => p.radius)).toEqual([7, 2.4]);
  expect(halos[1]).toMatchObject({ x: 5 + o.x, y: 3.6, z: 6 + o.z });
});

test('other layers have no lamps', () => {
  expect(lampsIn({ ...at, layer: 'trees' })).toBeNull();
});

test('a floodlight stands just in front of the Merlion', () => {
  const { tx, ty } = parseTileId(MERLION.tile);
  const { x, z } = tileOrigin(tx, ty);
  const nearest = Math.min(...floods.map((f) => Math.hypot(f.x - x - MERLION.x, f.z - z - MERLION.z)));
  expect(nearest).toBeLessThan(6);
});

test('red lamps are only on tall buildings, and the SkyPark has lamps all round', () => {
  expect(tops.length).toBeGreaterThan(50);
  expect(Math.min(...tops.map((t) => t[1]!))).toBeGreaterThan(150);
  expect(skypark.length).toBeGreaterThan(100);
});

test('a list of glows that is full leaves out the rest', () => {
  const halos = new Halos('test', 2);
  halos.begin();
  for (let i = 0; i < 5; i++) halos.add({ x: i, y: 0, z: 0, size: 1, colour: new Color(1, 1, 1) });
  halos.end();
  expect(halos.points.geometry.drawRange.count).toBe(2);
});

test('darkness is kept for every shader to read', () => {
  setDarkness(0.5);
  expect(facts.x).toBe(0.5);
  expect(facts.clone()).toBe(facts);
});
