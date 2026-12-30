import { PerspectiveCamera } from 'three';
import { afterEach, expect, test, vi } from 'vitest';
import { createEmitter } from '../src/core/events.ts';
import { createTime, timeAsked } from '../src/core/time.ts';
import type { TimeOfDay } from '../src/look/evening.ts';

function setup(start: TimeOfDay = 'morning', cover: HTMLElement | null = null) {
  const done: string[] = [];
  const environment = {
    setTime: vi.fn((time: TimeOfDay) => void done.push(`light ${time}`)),
    prepare: vi.fn(async () => {}),
    rehearsals: vi.fn(() => []),
  };
  const arrivals = { ready: vi.fn(async () => void done.push('ready')), rehearse: vi.fn((): Promise<void> | null => null), left: 0 };
  const events = createEmitter();
  events.on('time', ({ now }) => done.push(`event ${now}, and app.time says ${time.now}`));
  const asked: string[] = [];
  const time = createTime({ start, environment, camera: new PerspectiveCamera(), arrivals, events, cover, onAsked: () => void asked.push(time.wanted) });
  return { time, asked, done, environment, arrivals };
}

afterEach(() => void vi.unstubAllGlobals());

test('the address can ask for a time, and anything else means morning', () => {
  const asked = (query: string) => timeAsked(new URLSearchParams(query));
  expect(asked('time=night')).toBe('night');
  expect(asked('time=dusk')).toBe('dusk');
  expect(asked('time=noon')).toBe('morning');
  expect(asked('')).toBe('morning');
});

test('the light waits for the clouds of the new time', async () => {
  const { time, environment } = setup();
  let arrive!: () => void;
  environment.prepare.mockReturnValue(new Promise<void>((resolve) => (arrive = resolve)));
  const change = time.set('dusk');
  await new Promise((resolve) => setTimeout(resolve));
  expect(environment.setTime).not.toHaveBeenCalled();
  arrive();
  await change;
  expect(time.now).toBe('dusk');
});

test('shaders are prepared before the light changes, and the event comes after', async () => {
  const { time, done } = setup();
  const change = time.set('night');
  expect(time.now).toBe('morning');
  await change;
  expect(done).toEqual(['ready', 'light night', 'event night, and app.time says night']);
});

test('dusk and night share their sky, so nothing is prepared between them', async () => {
  const { time, arrivals } = setup('dusk');
  await time.set('night');
  expect(time.now).toBe('night');
  expect(arrivals.ready).not.toHaveBeenCalled();
});

test('what is wanted is known before any of the work', async () => {
  const { time, asked } = setup();
  const change = time.set('dusk');
  expect(asked).toEqual(['dusk']);
  expect(time.now).toBe('morning');
  await change;
  expect(time.wanted).toBe('dusk');
});

test('asking for the time it already is does nothing', async () => {
  const { time, done } = setup('night');
  await time.set('night');
  expect(done).toEqual([]);
});

test('the last of several quick requests wins', async () => {
  const { time, done } = setup();
  void time.set('night');
  await time.set('dusk');
  expect(time.now).toBe('dusk');
  expect(done.at(-1)).toBe('event dusk, and app.time says dusk');
});

test('the evening is prepared in the background once, and a change waits for that', async () => {
  const { time, done, arrivals } = setup();
  let ready = (): void => {};
  arrivals.ready.mockImplementationOnce(() => new Promise<undefined>((resolve) => (ready = () => resolve(undefined))));
  time.getReady();
  time.getReady();
  expect(arrivals.ready).toHaveBeenCalledOnce();
  const change = time.set('night');
  expect(time.changing).toBe(true);
  await Promise.resolve();
  expect(done).toEqual([]);
  ready();
  await change;
  expect(time.changing).toBe(false);
  expect(time.now).toBe('night');
  // Once is enough.
  time.getReady();
  expect(arrivals.ready).toHaveBeenCalledTimes(2);
});

test('the picture dims as soon as evening is asked for, and clears again even if that fails', async () => {
  const sheet = { style: {} as CSSStyleDeclaration, offsetWidth: 0, remove: vi.fn() };
  vi.stubGlobal('document', { createElement: () => sheet });
  const { time, arrivals } = setup('morning', { prepend: vi.fn() } as unknown as HTMLElement);
  let fail = (): void => {};
  arrivals.ready.mockImplementationOnce(() => new Promise<undefined>((_, reject) => (fail = () => reject(new Error('no memory')))));
  const change = time.set('dusk');
  expect(Number(sheet.style.opacity)).toBeGreaterThan(0);
  await vi.waitFor(() => expect(arrivals.ready).toHaveBeenCalled());
  fail();
  await expect(change).rejects.toThrow('no memory');
  expect(time.changing).toBe(false);
  expect(Number(sheet.style.opacity)).toBe(0);
  await vi.waitFor(() => expect(sheet.remove).toHaveBeenCalled());
});

test('a long rehearsal does not slow down the first dimming', async () => {
  const steps: string[] = [];
  const style = { set opacity(to: string) { steps.push(`${to} in ${this.transitionDuration}`); }, transitionDuration: '' };
  vi.stubGlobal('document', { createElement: () => ({ style, offsetWidth: 0, remove: vi.fn() }) });
  vi.stubGlobal('requestAnimationFrame', (next: () => void) => setTimeout(next, 0));
  const { time, arrivals } = setup('morning', { prepend: vi.fn() } as unknown as HTMLElement);
  arrivals.left = 100;
  let done = (): void => {};
  arrivals.rehearse.mockReturnValueOnce(new Promise((resolve) => (done = resolve)));
  const change = time.set('dusk');
  await vi.waitFor(() => expect(arrivals.rehearse).toHaveBeenCalled());
  await new Promise((resolve) => setTimeout(resolve, 100));
  expect(steps).toEqual(['0.4 in 0.5s']);
  await vi.waitFor(() => expect(steps).toEqual(['0.4 in 0.5s', '0.72 in 3s']));
  done();
  await change;
  expect(steps.slice(2)).toEqual(['1 in 0.45s', '0 in 0.45s']);
});
