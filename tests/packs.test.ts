import { expect, test, vi } from 'vitest';
import { Refused } from '../src/core/download.ts';
import { PACKS_VERSION, Packs, cutOut, joinFiles, type PackEntry, type PacksIndex } from '../src/world/packs.ts';
import { joinTiles } from '../tools/release/packs.ts';

const bytes = (...values: number[]): Uint8Array => new Uint8Array(values);
const list = (b: ArrayBuffer): number[] => [...new Uint8Array(b)];
const flush = () => new Promise((r) => setTimeout(r));

const pack = joinFiles(new Map([['ground/10_20', bytes(1, 2, 3)], ['transit/10_20', bytes(4)], ['ground/11_20', bytes(5, 6)]])).buffer;
const entry = (name: string): PackEntry => [name, 1, 10, 20, 2, [3, 1]];
const index = (name: string, version = PACKS_VERSION): PacksIndex => (
  { version, layers: { ground: { attribution: [{ text: 'Somebody' }] } }, groups: { near: { layers: ['ground', 'transit'], packs: [entry(name)] } } });

/** A host whose files the test can change. */
function host(files: Record<string, unknown>) {
  const asked: string[] = [];
  const get = async (url: string, { cache }: { cache?: string } = {}): Promise<any> => {
    asked.push(cache ? `${url} ${cache}` : url);
    await flush();
    if (!(url in files)) throw new Refused(`404 for ${url}`);
    return files[url];
  };
  return { asked, packs: new Packs('packs', { file: get, json: get }) };
}

test('files come out of a pack as they went in, as copies', () => {
  expect(list(cutOut(pack, 'transit/10_20'))).toEqual([4]);
  const cut = cutOut(pack, 'ground/11_20');
  expect(list(cut)).toEqual([5, 6]);
  expect(cut.byteLength).toBe(2);
  expect(() => cutOut(pack, 'ground/12_20')).toThrow('not in its pack');
  expect(() => cutOut(pack.slice(0, -1), 'ground/11_20')).toThrow('Truncated');
  expect(() => cutOut(new ArrayBuffer(20), 'ground/11_20')).toThrow('Not a pack');
});

test('the index says which tiles each layer has', async () => {
  const { packs, asked } = host({ 'packs/index.json': index('a') });
  const [ground, transit] = await Promise.all([packs.index('ground'), packs.index('transit')]);
  expect(ground).toMatchObject({ layer: 'ground', tiles: ['10_20', '11_20'], attribution: [{ text: 'Somebody' }] });
  expect(transit.tiles).toEqual(['10_20']);
  expect(packs.source('transit', '10_20')).toEqual({ url: 'packs/near/a.pack', kB: 1 });
  await expect(packs.index('props')).rejects.toThrow();
  expect(asked).toEqual(['packs/index.json']);
});

test('tiles in one pack share a download, now and a little later', async () => {
  const { packs, asked } = host({ 'packs/index.json': index('a'), 'packs/near/a.pack': pack });
  const [a, b] = await Promise.all([packs.file('ground', '10_20'), packs.file('transit', '10_20')]);
  expect([list(a), list(b)]).toEqual([[1, 2, 3], [4]]);
  expect(list(await packs.file('ground', '11_20'))).toEqual([5, 6]);
  expect(asked).toEqual(['packs/index.json', 'packs/near/a.pack']);
});

test('a download stops only when nobody wants it any more', async () => {
  let stopped = false;
  const packs = new Packs('packs', {
    json: async () => index('a'),
    file: (_, { signal } = {}) => new Promise((_resolve, reject) => signal!.addEventListener('abort', () => {
      stopped = true;
      reject(signal!.reason);
    })),
  });
  const [one, two] = [new AbortController(), new AbortController()];
  const results = Promise.allSettled([packs.file('ground', '10_20', { signal: one.signal }), packs.file('ground', '11_20', { signal: two.signal })]);
  await flush();
  one.abort();
  await flush();
  expect(stopped).toBe(false);
  two.abort();
  expect((await results).map((r) => r.status)).toEqual(['rejected', 'rejected']);
  expect(stopped).toBe(true);
});

test('after a new version is published, tiles come from its packs', async () => {
  const files: Record<string, unknown> = { 'packs/index.json': index('a'), 'packs/near/a.pack': pack };
  const { packs, asked } = host(files);
  await packs.index('ground');
  delete files['packs/near/a.pack'];
  Object.assign(files, { 'packs/index.json': index('b'), 'packs/near/b.pack': pack });
  const both = await Promise.all([packs.file('ground', '10_20'), packs.file('ground', '11_20')]);
  expect(both.map(list)).toEqual([[1, 2, 3], [5, 6]]);
  expect(asked).toEqual(['packs/index.json', 'packs/near/a.pack', 'packs/index.json reload', 'packs/near/b.pack reload']);
});

test('a pack that the browser remembers as missing is asked for once more', async () => {
  const packs = new Packs('packs', {
    json: async () => index('a'),
    file: async (_, { cache } = {}) => {
      if (cache !== 'reload') throw new Refused('404');
      return pack;
    },
  });
  expect(list(await packs.file('ground', '10_20'))).toEqual([1, 2, 3]);
  const { packs: gone } = host({ 'packs/index.json': index('a') });
  await expect(gone.file('ground', '10_20')).rejects.toThrow(Refused);
});

test('a map for newer code is reported', async () => {
  const { packs } = host({ 'packs/index.json': index('a', '99.1') });
  packs.onOutdated = vi.fn();
  await expect(packs.file('ground', '10_20')).rejects.toThrow('99.1');
  expect(packs.onOutdated).toHaveBeenCalled();
});

test('an index that did not arrive is asked for again', async () => {
  let tries = 0;
  const packs = new Packs('packs', {
    json: async () => {
      if (++tries === 1) throw new Error('offline');
      return index('a');
    },
    file: async () => pack,
  });
  await expect(packs.index('ground')).rejects.toThrow('offline');
  expect((await packs.index('ground')).tiles).toHaveLength(2);
});

test('light neighbours share a pack, and a heavy tile has its own', () => {
  const tile = (id: string, size: number) => [id, new Map([[`ground/${id}`, new Uint8Array(size)]])] as const;
  const light = Array.from({ length: 16 }, (_, i) => tile(`${8 + (i % 4)}_${12 + Math.floor(i / 4)}`, 10));
  expect(joinTiles(new Map(light), 200)).toMatchObject([{ tx: 8, ty: 12, width: 4, height: 4, size: 160 }]);
  const mixed = joinTiles(new Map([...light.slice(1), tile('8_12', 500)]), 200);
  expect(mixed.flatMap((b) => [...b.files.keys()]).sort()).toEqual(light.map(([id]) => `ground/${id}`).sort());
  expect(mixed.find((b) => b.files.has('ground/8_12'))).toMatchObject({ width: 1, height: 1 });
  expect(mixed.every((b) => b.size <= 200 || b.files.size === 1)).toBe(true);
});
