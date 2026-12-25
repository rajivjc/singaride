import { expect, test, vi } from 'vitest';
import type { Visit } from '../src/core/resume.ts';

vi.stubGlobal('location', { search: '?paused' });
vi.stubGlobal('document', {});
vi.stubGlobal('matchMedia', () => ({ matches: false }));
const { Resume } = await import('../src/core/resume.ts');

const place = { x: 10, y: 6, z: -20, heading: 1, time: 'dusk' as const };

function setup() {
  const kept = new Map<string, string>();
  const store = {
    getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v),
  };
  const clock = { now: 1_000_000 };
  const open = ({ visit = 'reload' as Visit, touch = false, asked = '' } = {}) => new Resume(store, { visit, touch, asked, now: () => clock.now });
  return { open, clock };
}

test('an ordinary visit or reload starts from the beginning', () => {
  const { open } = setup();
  const first = open({ visit: 'new' });
  expect(first.from).toBeNull();
  first.note(place, 'seen');
  first.note(place, 'left');
  expect(open().from).toBeNull();
});

test('a ride that was cut short goes on where it was, lighter on a phone', () => {
  const { open } = setup();
  open().note(place, 'seen');
  expect(open({ touch: true }).from).toEqual({ ...place, lighter: true });
});

test('a page ended behind another app comes back as it was', () => {
  const { open } = setup();
  open().note(place, 'hidden');
  expect(open({ touch: true }).from).toEqual({ ...place, lighter: false });
});

test('a copy of the tab starts from the beginning', () => {
  const { open } = setup();
  open().note(place, 'seen');
  expect(open({ visit: 'new' }).from).toBeNull();
});

test('a computer draws less only the second time, and the third time it is up to the rider', () => {
  const { open, clock } = setup();
  let r = open();
  for (const lighter of [false, true]) {
    expect(r.mayStartAgain).toBe(true);
    r.note(place, 'lost');
    clock.now += 60_000;
    r = open();
    expect(r.from?.lighter).toBe(lighter);
  }
  expect(r.mayStartAgain).toBe(false);
  clock.now += 10 * 60_000;
  expect(r.mayStartAgain).toBe(true);
});

test('a note that makes no sense is ignored', () => {
  const { open } = setup();
  open().note({ ...place, x: NaN }, 'seen');
  expect(open().from).toBeNull();
});

test('a phone may call it a new visit when it loads a page again that it had ended', () => {
  const { open } = setup();
  open().note(place, 'seen');
  expect(open({ visit: 'new', touch: true, asked: '?at=1.28,103.85' }).from).toBeNull();
  expect(open({ visit: 'new', touch: true }).from).toEqual({ ...place, lighter: true });
});

test('going back from another page returns to the ride, and visiting again doesn’t', () => {
  const { open } = setup();
  open().note(place, 'left');
  expect(open({ visit: 'back' }).from).toEqual({ ...place, lighter: false });
  expect(open({ visit: 'new', touch: true }).from).toBeNull();
});

test('a new tab goes on for one that a phone has just ended, but not for one in the background', () => {
  const kept = new Map<string, string>();
  const shared = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) };
  const clock = { now: 1_000_000 };
  const open = (touch = true) => new Resume(null, { visit: 'new', touch, shared, now: () => clock.now });
  open().note(place, 'hidden');
  expect(open().from).toBeNull();
  open().note(place, 'seen');
  expect(open(false).from).toBeNull();
  expect(open().from).toEqual({ ...place, lighter: true });
  clock.now += 5 * 60_000;
  expect(open().from).toBeNull();
});
