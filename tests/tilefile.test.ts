import { expect, test } from 'vitest';
import { decodeTile, encodeTile, packTile, unpackTile, type TileInput } from '../src/world/tilefile.ts';

const sample: TileInput = {
  layer: 'ground',
  tx: 117,
  ty: 116,
  meshes: [
    {
      material: 'asphalt',
      position: { values: [0, 1.5, 0, 256, -2, 0, 0, 0, 256], type: 'i16', scale: 1 / 64 },
      index: new Uint16Array([0, 2, 1]),
    },
  ],
  instances: [{ model: 'lamp-post', transform: new Float32Array([1, 2, 3, 0.5, 1]) }],
  ground: { height: new Float32Array(65 * 65).fill(3), surface: new Uint8Array(65536).fill(2) },
  decks: [{ surface: 2, position: new Float32Array(9), index: new Uint32Array([0, 1, 2]) }],
  blockers: { circles: new Float32Array([1, 2, 0.3, 0, 5]) },
  data: { streets: ['Jalan Bésar'], $: 'left alone', at: 1, n: 2 },
};

test('a tile survives saving and loading', async () => {
  const tile = await unpackTile((await packTile(sample)).buffer);
  expect(tile).toMatchObject({ layer: 'ground', tx: 117, ty: 116, data: sample.data });
  expect([...tile.meshes![0]!.position]).toEqual([0, 1.5, 0, 256, -2, 0, 0, 0, 256]);
  expect(tile.meshes![0]!.index).toEqual(new Uint16Array([0, 2, 1]));
  expect(tile.ground!.surface.length).toBe(65536);
  expect(tile.ground!.height[4224]).toBe(3);
  expect(tile.decks![0]!.index).toEqual(new Uint32Array([0, 1, 2]));
});

test('an already unzipped file also loads', async () => {
  expect((await unpackTile(encodeTile(sample).buffer)).layer).toBe('ground');
});

test('values that do not fit are refused, not clipped', () => {
  const position = { values: [600, 0, 0], type: 'i16', scale: 1 / 64 } as const;
  expect(() =>
    encodeTile({ ...sample, meshes: [{ material: 'a', position, index: new Uint16Array() }] }),
  ).toThrow(/does not fit/);
});

test('damaged files are refused', () => {
  const bytes = encodeTile(sample);
  expect(() => decodeTile(bytes.slice(0, bytes.length - 8).buffer)).toThrow(/Truncated/);
  expect(() => decodeTile(new ArrayBuffer(4))).toThrow(/Not a/);
});

test('differences that overflow their type still come back exactly', async () => {
  const position = [-500, 0, 500, 500, 1, -500, -500, 2, 500];
  const index = new Uint16Array([65535, 0, 32768, 1, 65535, 0]);
  const packed = await packTile({
    layer: 'test', tx: 0, ty: 0,
    meshes: [{ material: 'road', position: { values: position, type: 'i16', scale: 1 / 64 }, index }],
  });
  const [mesh] = (await unpackTile(packed.buffer)).meshes!;
  expect([...mesh!.position]).toEqual(position);
  expect(mesh!.index).toEqual(index);
});
