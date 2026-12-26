import { readFile } from 'node:fs/promises';
import { BufferAttribute, BufferGeometry } from 'three';
import { expect, test, vi } from 'vitest';
import { boundsOf, buffersOf, facingOf, normalsOf, prepareTile } from '../src/world/prepare.ts';
import { GROUND, JOINED, joinGround } from '../src/world/joinground.ts';
import { splitPools } from '../src/world/pools.ts';
import { packTile, unpackTile, type Tile, type TileMesh } from '../src/world/tilefile.ts';
import { createPreparer, type Helper } from '../src/world/workers.ts';

const file = async (): Promise<ArrayBuffer> => {
  const packed = await packTile({
    layer: 'test', tx: 1, ty: 2,
    meshes: [{ material: 'road', position: new Float32Array([0, 0, 0, 0, 0, 4, 4, 1, 0]), index: new Uint16Array([0, 1, 2]) }],
    blockers: { circles: new Float32Array([1, 2, 0.3, 0, 5]) },
  });
  return packed.buffer;
};

test('normals and bounds are the ones three.js would work out', async () => {
  const bytes = new Uint8Array(await readFile('public/tiles/ground/117_116.tile'));
  const { meshes } = await prepareTile(bytes.buffer);
  for (const { position, index } of meshes!) {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(position, 3));
    geometry.setIndex(new BufferAttribute(index, 1));
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    const wanted = geometry.getAttribute('normal').array;
    const worst = normalsOf(position, index).reduce((w, v, i) => Math.max(w, Math.abs(v - wanted[i]!)), 0);
    expect(worst).toBeLessThan(1e-3);
    const { center, radius } = geometry.boundingSphere!;
    boundsOf(position).forEach((v, i) => expect(v).toBeCloseTo([center.x, center.y, center.z, radius][i]!, 3));
  }
});

test('arrays that share memory hand it over once', () => {
  const shared = new ArrayBuffer(16);
  const tile = { a: new Float32Array(shared, 0, 2), b: [{ c: new Uint8Array(shared, 8, 4) }], d: new Uint8Array(3), e: null };
  expect(buffersOf(tile).size).toBe(2);
});

/** Stands in for a worker, and does the work at once. */
const helper = (): Helper => {
  const self: Helper = {
    onmessage: null,
    onerror: null,
    terminate: () => {},
    postMessage: ({ id, file }) => void prepareTile(file).then(
      (tile) => self.onmessage!({ data: { id, tile } } as MessageEvent),
      (error: Error) => self.onmessage!({ data: { id, error: error.message } } as MessageEvent),
    ),
  };
  return self;
};

test('normals for the graphics card point the same way, to half a degree', () => {
  const normal = new Float32Array([0, 1, 0, -1, 0, 0, 0.48, -0.6, 0.64]);
  const facing = facingOf(normal);
  expect([...facing.slice(0, 8)]).toEqual([0, 127, 0, 0, -127, 0, 0, 0]);
  const [x, y, z] = [...facing.slice(8, 11)] as [number, number, number];
  expect((x * 0.48 - y * 0.6 + z * 0.64) / Math.hypot(x, y, z)).toBeGreaterThan(Math.cos(Math.PI / 360));
});

test('each file gets its own tile back, and a damaged one is refused', async () => {
  const prepare = createPreparer(helper);
  const [first, last] = [await file(), await file()];
  const [good, bad, other] = await Promise.allSettled([prepare(first), prepare(new ArrayBuffer(4)), prepare(last)]);
  expect((good as PromiseFulfilledResult<Tile>).value.meshes![0]!.facing).toHaveLength(12);
  expect(bad.status).toBe('rejected');
  expect(other.status).toBe('fulfilled');
});

test('without working workers, the main thread takes over', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const refused = createPreparer(() => { throw new Error('no workers here'); });
  expect((await refused(await file())).tx).toBe(1);

  const broken: Helper[] = [];
  const prepare = createPreparer(() => {
    const h: Helper = { onmessage: null, onerror: null, terminate: () => {}, postMessage: () => {} };
    broken.push(h);
    return h;
  });
  const lost = prepare(await file());
  broken[0]!.onerror!({ message: 'could not load' } as ErrorEvent);
  await expect(lost).rejects.toThrow('stopped');
  expect((await prepare(await file())).ty).toBe(2);
  warn.mockRestore();
});

test('ground surfaces are joined into one mesh that knows which corner is which', () => {
  const flat = (material: string, x: number): TileMesh => ({
    material,
    position: new Float32Array([x, 0, 0, x, 0, 4, x + 4, 0, 0]),
    normal: new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0]),
    index: new Uint16Array([0, 1, 2]),
  });
  const [ground, ...others] = joinGround([flat('land', 0), flat('kerb', 9), flat('brick', 4)]);
  expect(ground!.material).toBe(JOINED);
  expect([...ground!.index]).toEqual([0, 1, 2, 3, 4, 5]);
  expect([...ground!.kinds!].map((k) => GROUND[k])).toEqual(['land', 'land', 'land', 'brick', 'brick', 'brick']);
  expect(ground!.position[9]).toBe(4);
  expect(others.map((m) => m.material)).toEqual(['kerb']);
});

test('a real ground tile keeps all its triangles when it is joined', async () => {
  const bytes = new Uint8Array(await readFile('public/tiles/ground/117_116.tile'));
  const count = (meshes: TileMesh[]): number => meshes.reduce((n, m) => n + m.index.length, 0);
  const before = await unpackTile(bytes.buffer.slice(0));
  const { meshes } = await prepareTile(bytes.buffer);
  expect(count(meshes!)).toBe(count(before.meshes!));
  expect(meshes!.length).toBeLessThan(before.meshes!.length);
});

test('water well away from other water becomes a mesh of its own', () => {
  // Two triangles with an edge in common, listed with corners of their own, one close by, and one far off.
  const position = new Float32Array([0, 1, 0, 0, 1, 9, 9, 1, 0, 9, 1, 0, 0, 1, 9, 9, 1, 9, 20, 1, 9, 20, 1, 15, 25, 1, 9, 90, 1, 90, 90, 1, 95, 95, 1, 90]);
  const parts = splitPools({ material: 'water', position, index: Uint16Array.from({ length: 12 }, (_, i) => i) });
  expect(parts.map((p) => p.index.length)).toEqual([9, 3]);
  expect([...parts[1]!.position]).toEqual([90, 1, 90, 90, 1, 95, 95, 1, 90]);
  expect([...parts[1]!.index]).toEqual([0, 1, 2]);
  const whole = { material: 'water', position: position.slice(0, 18), index: new Uint16Array([0, 1, 2, 3, 4, 5]) };
  expect(splitPools(whole)).toEqual([whole]);
});

test('a pond and a lower canal close by do not share a mesh', () => {
  const position = new Float32Array([0, 2.5, 0, 0, 2.5, 5, 5, 2.5, 0, 10, 0.8, 0, 10, 0.8, 5, 15, 0.8, 0]);
  const parts = splitPools({ material: 'water', position, index: new Uint16Array([0, 1, 2, 3, 4, 5]) });
  expect(parts.map((p) => p.position[1])).toEqual([2.5, expect.closeTo(0.8)]);
});
