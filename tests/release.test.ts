import { gunzipSync } from 'node:zlib';
import { expect, test } from 'vitest';
import { encodeTile, unpackTile, type TileInput } from '../src/world/tilefile.ts';
import { mustMatch, shrink } from '../tools/release/smaller.ts';

const wave = (n: number, size: number, step = 1) => Array.from({ length: n }, (_, i) => Math.round(Math.sin(i / 7) * size * step) / step);
const tile: TileInput = {
  layer: 'buildings', tx: 117, ty: 116,
  meshes: [
    {
      material: 'facade',
      // The whole range, so that differences wrap round.
      position: { values: [...wave(894, 511, 64), -512, 511, 0, 511, -512, 0], type: 'i16', scale: 1 / 64 },
      uv: { values: wave(600, 100, 16), type: 'i16', scale: 1 / 256 },
      color: { values: wave(900, 1).map(Math.abs), type: 'u16', scale: 1 / 65535 },
      index: new Uint32Array([0, 1, 2, 70_000, 3_000_000_000, 5]),
    },
    { material: 'road', position: new Float32Array([0.1, 0.2, 0.3]), color: { values: [1, 0, 0.2], type: 'u8', scale: 1 / 255 }, index: new Uint16Array([0, 0, 0]) },
  ],
  instances: [{ model: 'bench', transform: new Float32Array([1.1, 2.2, 3.3, 0.4, 1]) }],
  blockers: { points: new Float32Array(wave(30, 200)), starts: new Uint16Array([0, 4]), walls: new Float32Array(wave(60, 90.123)), circles: new Float32Array([1.234, 5.678, 0.05, 0, 3]) },
  ground: { height: new Float32Array(wave(65 * 65, 3.3)), surface: new Uint8Array(65536).map((_, i) => (i >> 9) % 7) },
  data: { lines: [{ name: 'Haji Lane', at: null }] },
};
const plain = encodeTile(tile).buffer;

test('a smaller tile says the same as before', async () => {
  const small = shrink(plain);
  await mustMatch(plain, small.buffer);
  const { data, meshes } = await unpackTile(small.buffer);
  expect(data).toEqual(tile.data);
  expect(meshes![0]!.index[4]).toBe(3_000_000_000);
});

test('it can be read when a server has already unzipped it', async () => {
  const bytes = gunzipSync(shrink(plain));
  await mustMatch(plain, bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length) as ArrayBuffer);
});

test('a difference is noticed', async () => {
  const other = encodeTile({ ...tile, blockers: { circles: new Float32Array([1.3, 5.678, 0.05, 0, 3]) } }).buffer;
  await expect(mustMatch(encodeTile({ ...tile, blockers: { circles: new Float32Array([1.234, 5.678, 0.05, 0, 3]) } }).buffer, other)).rejects.toThrow('circles');
});
