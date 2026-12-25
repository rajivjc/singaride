import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { settle } from '../src/core/taps.ts';

const SECOND_TAP = 300;
let frames: (() => void)[] = [];
const draw = (): void => frames.splice(0).forEach((f) => f());

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('requestAnimationFrame', (f: () => void) => frames.push(f));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  frames = [];
});

function fakeNode() {
  const classes = new Set<string>();
  const node = { dataset: {}, classList: { add: (c: string) => classes.add(c), remove: (c: string) => classes.delete(c) } };
  return { node: node as unknown as HTMLElement, settling: () => classes.has('settling') };
}

test('a second tap does nothing, and a later one does', () => {
  const { node, settling } = fakeNode();
  settle(node);
  draw();
  vi.advanceTimersByTime(SECOND_TAP);
  expect(settling()).toBe(true);
  vi.advanceTimersByTime(200);
  expect(settling()).toBe(false);
});

test('a slow first picture does not use up the time', () => {
  const { node, settling } = fakeNode();
  settle(node);
  vi.advanceTimersByTime(2000);
  draw();
  vi.advanceTimersByTime(SECOND_TAP);
  expect(settling()).toBe(true);
});

test('opened again, it starts again', () => {
  const { node, settling } = fakeNode();
  settle(node);
  draw();
  vi.advanceTimersByTime(200);
  settle(node);
  draw();
  vi.advanceTimersByTime(SECOND_TAP);
  expect(settling()).toBe(true);
  vi.advanceTimersByTime(200);
  expect(settling()).toBe(false);
});
