import { afterEach, expect, test, vi } from 'vitest';
import { parseTileId, tileOrigin } from '../src/world/grid.ts';
import { lookFrom } from '../src/world/look.ts';
import { Refused } from '../src/core/download.ts';
import { Streamer, distanceToTile } from '../src/world/streamer.ts';

afterEach(() => void vi.restoreAllMocks());

const flush = () => new Promise((r) => setTimeout(r));

/** A 40 x 40 tile area around the origin, with a clock the test controls. */
async function setup(fail: (id: string, attempt: number) => boolean = () => false) {
  const tiles: string[] = [];
  for (let x = 97; x < 137; x++) for (let y = 97; y < 137; y++) tiles.push(`${x}_${y}`);
  const loaded = new Set<string>();
  const order: string[] = [];
  const attempts = new Map<string, number>();
  const clock = { now: 0 };
  let active = 0;
  let mostActive = 0;
  const s = new Streamer({
    budget: Infinity,
    now: () => clock.now,
    fetchIndex: async (layer) => {
      if (layer === 'missing') throw new Error('404');
      return { layer, version: 1, tiles, attribution: [] };
    },
    fetchTile: async (layer, id) => {
      const n = (attempts.get(id) ?? 0) + 1;
      attempts.set(id, n);
      mostActive = Math.max(mostActive, ++active);
      await Promise.resolve();
      active--;
      if (fail(id, n)) throw new Error('offline');
      return { layer, ...parseTileId(id) };
    },
    onLoad: (t) => {
      loaded.add(`${t.tx}_${t.ty}`);
      order.push(`${t.tx}_${t.ty}`);
    },
    onUnload: (_layer, tx, ty) => void loaded.delete(`${tx}_${ty}`),
  });
  await s.addLayer({ name: 'ground', radius: 600 });
  const settle = async (x: number, z: number, frames = 30) => {
    for (let i = 0; i < frames; i++) {
      s.update(x, z);
      await flush();
    }
  };
  return { s, loaded, order, attempts, clock, settle, mostActive: () => mostActive };
}

test('loads every tile in range, nearest first, a few at a time', async () => {
  const { s, loaded, order, settle, mostActive } = await setup();
  expect(s.status('ground', 10, 10)).toBe('loading');
  await settle(10, 10);
  expect(order[0]).toBe('117_116');
  expect(s.status('ground', 10, 10)).toBe('ready');
  expect(mostActive()).toBe(12);
  let expected = 0;
  for (let x = 97; x < 137; x++) for (let y = 97; y < 137; y++) if (distanceToTile(10, 10, x, y) <= 600) expected++;
  expect(loaded.size).toBe(expected);
});

test('fetches what the first view looks at once the closest surroundings are there', async () => {
  const { s, order, settle } = await setup();
  s.early = new Set(['ground/119_116', 'ground/110_110']);
  expect(s.firstViewReady).toBe(false);
  await settle(10, 10);
  const near = order.filter((id) => {
    const { tx, ty } = parseTileId(id);
    return distanceToTile(10, 10, tx, ty) <= 60;
  });
  expect(order.indexOf('119_116')).toBe(near.length);
  expect(s.firstViewReady).toBe(true);
  // It still has to be within reach.
  expect(order).not.toContain('110_110');
});

test('fetches what someone who opens a link sees before what is behind them', async () => {
  const { s, order, settle } = await setup();
  s.lookFirst([lookFrom({ x: 10, z: 10, heading: 0 }, 1)]);
  await settle(10, 10);
  const behind = order.findIndex((id) => {
    const { tx, ty } = parseTileId(id);
    return tileOrigin(tx, ty).z > 200;
  });
  const ahead = order.findLastIndex((id) => {
    const { tx, ty } = parseTileId(id);
    return tx === parseTileId(order[0]!).tx && tileOrigin(tx, ty).z < 0;
  });
  expect(ahead).toBeGreaterThan(3);
  expect(behind).toBeGreaterThan(ahead);
  expect(s.firstViewReady).toBe(true);
  expect(s.firstView.all).toBeLessThan(order.length);
  s.lookFirst([]);
  expect(s.firstView.all).toBeLessThan(ahead);
});

test('unloads behind the rider, with slack so edges do not flicker', async () => {
  const { loaded, order, settle } = await setup();
  await settle(10, 10);
  const first = order.length;
  await settle(70, 10);
  await settle(10, 10);
  const afterWobble = order.length;
  await settle(10, 10);
  expect(order.length).toBe(afterWobble);
  expect(afterWobble - first).toBeLessThan(10);
  await settle(3000, 10, 40);
  for (const id of loaded) {
    const { tx, ty } = parseTileId(id);
    expect(distanceToTile(3000, 10, tx, ty)).toBeLessThanOrEqual(728);
  }
});

test('retries a failed tile, then gives up', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const { s, attempts, clock, settle } = await setup((id, n) => id === '117_116' || (id === '118_116' && n < 2));
  await settle(10, 10);
  expect(attempts.get('117_116')).toBe(1);
  for (let i = 0; i < 5; i++) {
    clock.now += 5000;
    await settle(10, 10, 5);
  }
  expect(attempts.get('117_116')).toBe(3);
  expect(s.status('ground', 10, 10)).toBe('failed');
  expect(s.status('ground', 300, 10)).toBe('ready');
});

test('a place is settled without the small things that slower computers leave out', async () => {
  const { s, settle } = await setup();
  await s.addLayer({ name: 'details', radius: 100 });
  s.smallReach = 0.5;
  expect(s.settled(60, -60, 60.5)).toBe(false);
  // The next tiles are 60 metres away, and details are only loaded 50 metres out.
  await settle(60, -60);
  expect(s.status('details', 60, -60)).toBe('ready');
  expect(s.status('details', -1, -60)).toBe('loading');
  expect(s.settled(60, -60, 60.5)).toBe(true);
});

test('a missing layer is left out, and unbuilt places are empty', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const { s } = await setup();
  await s.addLayer({ name: 'missing', radius: 600 });
  expect(s.indexes).toHaveLength(1);
  expect(s.status('ground', 20000, 0)).toBe('empty');
  expect(s.nearest('ground', 20000, 10)).toEqual({ x: 19 * 256 + 128, z: 128 });
});

test('downloads the tiles at the starting point before the first frame, ground first', async () => {
  const asked: string[] = [];
  const both = new Streamer({
    fetchIndex: async (layer) => ({ layer, version: 1, tiles: ['117_116', '118_116'], attribution: [] }),
    fetchTile: async (layer, id) => {
      asked.push(layer);
      return { layer, ...parseTileId(id) };
    },
    onLoad: () => {},
    onUnload: () => {},
  });
  for (const name of ['trees', 'ground']) await both.addLayer({ name, radius: 600 });
  both.fetchAhead(10, 10);
  expect(asked).toEqual(['ground', 'trees']);
});

test('a tile that is not there fails at once, so that a start near it does not wait', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  let asked = 0;
  const s = new Streamer({
    fetchIndex: async (layer) => ({ layer, version: 1, tiles: ['117_116'], attribution: [] }),
    fetchTile: async () => {
      asked++;
      throw new Refused('404');
    },
    onLoad: () => {},
    onUnload: () => {},
  });
  await s.addLayer({ name: 'ground', radius: 600 });
  s.update(10, 10);
  await flush();
  expect(s.status('ground', 10, 10)).toBe('failed');
  expect(asked).toBe(1);
});

test('long frames fetch and put in more tiles', async () => {
  const count = async (frame: number): Promise<number> => {
    let time = 0;
    let built = 0;
    const s = new Streamer({
      now: () => time,
      fetchIndex: async (layer) => ({ layer, version: 1, tiles: Array.from({ length: 200 }, (_, i) => `${100 + (i % 20)}_${110 + Math.floor(i / 20)}`), attribution: [] }),
      fetchTile: async (layer, id) => ({ layer, ...parseTileId(id) }),
      onLoad: () => {
        time += 2;
        built++;
      },
      onUnload: () => {},
    });
    await s.addLayer({ name: 'ground', radius: 2000 });
    for (let i = 0; i < 4; i++) {
      s.update(0, 0);
      await flush();
      time += frame;
    }
    return built;
  };
  // The first frame has nothing to put in yet.
  expect(await count(16)).toBe(3 * 2);
  expect(await count(500)).toBeGreaterThan(3 * 20);
});

test('a slow connection gets no more downloads at once, however long frames are', async () => {
  let time = 0;
  let active = 0;
  let mostActive = 0;
  const waiting: (() => void)[] = [];
  const s = new Streamer({
    now: () => time,
    fetchIndex: async (layer) => ({ layer, version: 1, tiles: Array.from({ length: 200 }, (_, i) => `${100 + (i % 20)}_${110 + Math.floor(i / 20)}`), attribution: [] }),
    fetchTile: async (layer, id) => {
      mostActive = Math.max(mostActive, ++active);
      await new Promise<void>((done) => waiting.push(done));
      active--;
      return { layer, ...parseTileId(id) };
    },
    onLoad: () => {},
    onUnload: () => {},
  });
  await s.addLayer({ name: 'ground', radius: 2000 });
  for (let i = 0; i < 12; i++) {
    s.update(0, 0);
    // Two arrive in each frame.
    for (const done of waiting.splice(0, 2)) done();
    await flush();
    time += 500;
  }
  expect(mostActive).toBe(12);
});

test('downloads are limited by their size, the nearest first, and tiles in one of them count once', async () => {
  const waiting = new Set<string>();
  const ids = Array.from({ length: 12 }, (_, i) => `${112 + i}_116`);
  const packed = new Streamer({
    now: () => 0,
    fetchIndex: async (layer) => ({ layer, version: 1, tiles: ids, attribution: [] }),
    fetchTile: (layer, id) => {
      waiting.add(`${layer}/${id}`);
      return new Promise(() => {});
    },
    // Both layers of a tile share a pack.
    sourceOf: (_layer, id) => ({ url: id, kB: 100 }),
    onLoad: () => {},
    onUnload: () => {},
  });
  await packed.addLayer({ name: 'ground', radius: 2000 });
  await packed.addLayer({ name: 'street', radius: 2000 });
  packed.update(130, 10);
  packed.update(130, 10);
  // A few are always allowed, though they are more than the limit.
  const near = ['115', '116', '117', '118', '119'];
  for (const tx of near) for (const layer of ['ground', 'street']) expect(waiting).toContain(`${layer}/${tx}_116`);
  expect(waiting.size).toBe(12);
});
