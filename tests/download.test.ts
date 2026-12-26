import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { Downloads } from '../src/core/download.ts';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

const text = (b: ArrayBuffer) => new TextDecoder().decode(b);
type Answer = () => Response | Promise<Response>;

function setup(answer: (n: number, signal: AbortSignal) => ReturnType<Answer>) {
  let asked = 0;
  const trouble: boolean[] = [];
  const d = new Downloads({ fetch: async (_url, init) => answer(++asked, init!.signal!), now: () => Date.now() });
  d.onTrouble = (t) => trouble.push(t);
  return { d, trouble, asked: () => asked };
}
const lost = (): never => {
  throw new TypeError('Failed to fetch');
};

test('goes on trying while the connection is gone, and says so', async () => {
  const { d, trouble } = setup((n) => (n < 9 ? lost() : new Response('here')));
  const file = d.file('a.tile');
  await vi.advanceTimersByTimeAsync(2000);
  expect(trouble).toEqual([]);
  await vi.advanceTimersByTimeAsync(5000);
  expect(trouble).toEqual([true]);
  await vi.advanceTimersByTimeAsync(200_000);
  expect(text(await file)).toBe('here');
  expect(trouble).toEqual([true, false]);
});

test('a file that is not there fails at once, and a busy server is asked again', async () => {
  const { d, asked } = setup((n) => new Response('', { status: n === 1 ? 503 : 404 }));
  const file = d.file('a.tile').catch((e: Error) => e.message);
  await vi.advanceTimersByTimeAsync(1000);
  expect(await file).toBe('404 for a.tile');
  expect(asked()).toBe(2);
});

test('a file that must be there is asked for past what the browser remembers, and for half a minute', async () => {
  const caches: (string | undefined)[] = [];
  let there = false;
  const d = new Downloads({
    fetch: async (_url, init) => {
      caches.push(init!.cache);
      return there ? new Response('here') : new Response('', { status: 404 });
    },
    now: () => Date.now(),
  });
  const file = d.file('/assets/bike-1.model');
  await vi.advanceTimersByTimeAsync(4000);
  expect(caches[0]).toBeUndefined();
  expect(new Set(caches.slice(1))).toEqual(new Set(['reload']));
  there = true;
  await vi.advanceTimersByTimeAsync(10_000);
  expect(text(await file)).toBe('here');
  there = false;
  const gone = d.file('packs/a.pack', { cache: 'reload', expected: true }).catch((e: Error) => e.message);
  await vi.advanceTimersByTimeAsync(40_000);
  expect(await gone).toBe('404 for packs/a.pack');
});

test('starts again when nothing has arrived for a while', async () => {
  const silent = (signal: AbortSignal) => new Promise<Response>((_, reject) => signal.addEventListener('abort', () => reject(signal.reason)));
  const { d, asked } = setup((n, signal) => (n === 1 ? silent(signal) : new Response('here')));
  const file = d.file('a.tile');
  await vi.advanceTimersByTimeAsync(19_000);
  expect(asked()).toBe(1);
  await vi.advanceTimersByTimeAsync(4000);
  expect(text(await file)).toBe('here');
});

test('a slow file is left alone as long as something arrives', async () => {
  const slow = () => new Response(new ReadableStream({
    async start(out) {
      for (let i = 0; i < 6; i++) {
        await new Promise((done) => setTimeout(done, 15_000));
        out.enqueue(new Uint8Array([48 + i]));
      }
      out.close();
    },
  }));
  const { d, asked } = setup(slow);
  const file = d.file('a.tile');
  await vi.advanceTimersByTimeAsync(95_000);
  expect(text(await file)).toBe('012345');
  expect(asked()).toBe(1);
});

test('hurries when the connection is back, and stops when it is told to', async () => {
  const { d, asked } = setup((n) => (n < 6 ? lost() : new Response('here')));
  const file = d.file('a.tile');
  for (let i = 0; i < 5; i++) {
    await vi.advanceTimersByTimeAsync(1);
    d.hurry();
  }
  expect(text(await file)).toBe('here');
  expect(asked()).toBe(6);

  const stop = new AbortController();
  const gone = setup(lost);
  const stopped = gone.d.file('b.tile', { signal: stop.signal }).catch(() => 'stopped');
  await vi.advanceTimersByTimeAsync(5000);
  const before = gone.asked();
  stop.abort();
  expect(await stopped).toBe('stopped');
  await vi.advanceTimersByTimeAsync(60_000);
  expect(gone.asked()).toBe(before);
});

test('a file that keeps failing while others arrive is given up', async () => {
  const d = new Downloads({ fetch: async (url) => (url === 'bad.tile' ? lost() : new Response('here')), now: () => Date.now() });
  const bad = d.file('bad.tile').catch(() => 'given up');
  for (let i = 0; i < 60; i++) {
    await vi.advanceTimersByTimeAsync(1000);
    await d.file('good.tile');
  }
  expect(await bad).toBe('given up');
});

test('what may come last waits until a shared view is there', async () => {
  const urls: unknown[] = [];
  const d = new Downloads({ fetch: async (url) => (urls.push(url), new Response('here')), now: () => Date.now() });
  await d.file('early.mp3', { priority: 'last' });
  const goOn = d.holdLast();
  const sound = d.file('sound.mp3', { priority: 'last' });
  await d.file('signs.webp', { priority: 'low' });
  expect(urls).toEqual(['early.mp3', 'signs.webp']);
  goOn();
  await sound;
  expect(urls).toEqual(['early.mp3', 'signs.webp', 'sound.mp3']);
});
