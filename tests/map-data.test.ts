import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync, inflateRawSync } from 'node:zlib';
import { expect, test } from 'vitest';
import { decodeTile, encodeTile } from '../src/world/tilefile.ts';
import { split, zip } from '../tools/release/map-data.ts';

const entry = (name: string, size: number) => ({ name, bytes: new Uint8Array(size).map((_, i) => i % 7) });

test('a download holds its files, and is the same every time', () => {
  const files = [entry('README.txt', 40), entry('data/a.json', 5000)];
  const made = Buffer.from(zip(files));
  expect(made.equals(zip(files))).toBe(true);
  // The list at the end leads to each file.
  let at = made.readUInt32LE(made.length - 6);
  for (const { name, bytes } of files) {
    expect(made.toString('latin1', at, at + 4)).toBe('PK\x01\x02');
    const [size, length, from] = [made.readUInt32LE(at + 20), made.readUInt16LE(at + 28), made.readUInt32LE(at + 42)];
    expect(made.toString('utf8', at + 46, at + 46 + length)).toBe(name);
    expect([...inflateRawSync(made.subarray(from + 30 + length, from + 30 + length + size))]).toEqual([...bytes]);
    at += 46 + length;
  }
});

test('a large download is split', () => {
  const groups = split([entry('a', 6), entry('b', 6), entry('c', 3), entry('d', 30)], 10);
  expect(groups.map((g) => g.map((e) => e.name))).toEqual([['a'], ['b', 'c'], ['d']]);
});

test('the reader in the download reads a tile as the app does', () => {
  const plain = encodeTile({
    layer: 'ground', tx: 1, ty: 2,
    meshes: [{
      material: 'road',
      position: { values: [-500, 3, 500, 511, 0, -512], type: 'i16', scale: 1 / 64 },
      color: { values: [1, 0, 0.2, 0, 1, 0.4], type: 'u8', scale: 1 / 255 },
      index: new Uint32Array([0, 1, 70_000, 5, 3_000_000_000, 2]),
    }],
    blockers: { circles: new Float32Array([1.5, 2.25, 0.5, 0, 3]) },
    data: { lines: [{ name: 'Haji Lane' }] },
  });
  const file = join(mkdtempSync(join(tmpdir(), 'tile-')), '1_2.tile');
  writeFileSync(file, gzipSync(plain));
  const read = JSON.parse(execFileSync('node', ['tools/release/read-tile.mjs', file], { encoding: 'utf8' }));
  const app = decodeTile(plain.buffer);
  expect(read.data).toEqual(app.data);
  expect(read.blockers.circles).toEqual([...app.blockers!.circles!]);
  expect(read.meshes[0].index).toEqual([...app.meshes![0]!.index]);
  for (const name of ['position', 'color'] as const) {
    expect(new Float32Array(read.meshes[0][name])).toEqual(app.meshes![0]![name]);
  }
});
