import { expect, test } from 'vitest';
import {
  inGrid, parseTileId, svy21ToTile, svy21ToWgs84, svy21ToWorld, tileId, tileOrigin,
  wgs84ToSvy21, worldToSvy21, worldToTile,
} from '../src/world/grid.ts';

// Reference values from proj4 with the EPSG:3414 definition.
const REFERENCE: [string, number, number, number, number][] = [
  ['Merlion', 1.2868, 103.8545, 30357.314, 29913.335],
  ['Tuas', 1.234, 103.606, 2700.774, 24076.056],
  ['Woodlands', 1.4705, 103.77, 20953.712, 50226.038],
  ['Pulau Tekong', 1.41, 104.09, 56565.147, 43537.726],
  ['Pedra Branca', 1.3304, 104.4058, 91712.342, 34741.779],
  ['Pulau Senang', 1.164, 103.74, 17613.948, 16334.914],
];

test.each(REFERENCE)('%s projects to SVY21 and back', (_name, lat, lon, e, n) => {
  const p = wgs84ToSvy21(lat, lon);
  expect(p.e).toBeCloseTo(e, 2);
  expect(p.n).toBeCloseTo(n, 2);
  const back = svy21ToWgs84(p.e, p.n);
  expect(back.lat).toBeCloseTo(lat, 8);
  expect(back.lon).toBeCloseTo(lon, 8);
});

test('the grid covers the main island and its neighbours, but not Pedra Branca', () => {
  for (const [name, , , e, n] of REFERENCE) {
    const { tx, ty } = svy21ToTile(e, n);
    expect(inGrid(tx, ty), name).toBe(name !== 'Pedra Branca');
  }
});

test('world and SVY21 agree on which tile a point is in', () => {
  for (const [e, n] of [[30000.5, 29900.5], [2700, 49000], [51000, 16000]] as const) {
    const { x, z } = svy21ToWorld(e, n);
    expect(worldToTile(x, z)).toEqual(svy21ToTile(e, n));
    expect(worldToSvy21(x, z)).toEqual({ e, n });
  }
});

test('local coordinates run 0 to 256 from the north-west corner', () => {
  const o = tileOrigin(117, 116);
  expect(o).toEqual({ x: 0, z: 0 });
  expect(worldToTile(o.x, o.z)).toEqual({ tx: 117, ty: 116 });
  expect(worldToTile(o.x + 255.9, o.z + 255.9)).toEqual({ tx: 117, ty: 116 });
  expect(worldToTile(o.x, o.z + 256)).toEqual({ tx: 117, ty: 115 });
});

test('tile ids round-trip and reject rubbish', () => {
  expect(parseTileId(tileId(3, 45))).toEqual({ tx: 3, ty: 45 });
  expect(() => parseTileId('3-45')).toThrow();
});
