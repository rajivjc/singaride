import { expect, test } from 'vitest';
import { GLYPHS } from '../src/modules/passport/glyphs.ts';
import { Passport, checkStamps, wayTo } from '../src/modules/passport/passport.ts';
import { PAGE_IDS, STAMPS, stampsOn } from '../src/modules/passport/places.ts';
import { kept } from '../src/modules/ride/keep.ts';

const store = (inside = new Map<string, string>()) => ({ getItem: (k: string) => inside.get(k) ?? null, setItem: (k: string, v: string) => void inside.set(k, v) });
const passport = (s = store()): Passport => new Passport(kept('ride-passport', 1, {}, checkStamps, s));

test('every place has its own picture, and every picture a place', () => {
  expect(new Set(STAMPS.map((s) => s.id)).size).toBe(STAMPS.length);
  expect(STAMPS.map((s) => s.id).sort()).toEqual(Object.keys(GLYPHS).sort());
  for (const { name, about, reach } of STAMPS) {
    expect(name.length, name).toBeLessThanOrEqual(30);
    expect(about, name).toMatch(/\.$/);
    expect(reach, name).toBeGreaterThanOrEqual(40);
  }
});

test('every page has enough on it to be worth a badge', () => {
  for (const page of PAGE_IDS) expect(stampsOn(page).length, page).toBeGreaterThanOrEqual(5);
  expect(STAMPS.filter((s) => s.hawker).length).toBeGreaterThanOrEqual(5);
});

test('riding past gives a stamp, once', () => {
  const p = passport();
  const merlion = STAMPS.find((s) => s.id === 'merlion')!;
  expect(p.pass(merlion.x + merlion.reach + 1, merlion.z, 1000).map((s) => s.id)).not.toContain('merlion');
  expect(p.pass(merlion.x + 20, merlion.z, 2000).map((s) => s.id)).toContain('merlion');
  expect(p.pass(merlion.x, merlion.z, 3000).map((s) => s.id)).not.toContain('merlion');
  expect(p.at('merlion')).toBe(2000);
});

test('stamps are still there on the next visit, and in the order they came', () => {
  const s = store();
  const [a, b] = [STAMPS.find((x) => x.id === 'maxwell')!, STAMPS.find((x) => x.id === 'flyer')!];
  passport(s).pass(a.x, a.z, 5000);
  passport(s).pass(b.x, b.z, 4000);
  const next = passport(s);
  expect(next.since(0).map((x) => x.id).slice(0, 1)).toEqual(['flyer']);
  expect(next.since(4500).map((x) => x.id)).toContain('maxwell');
  expect(next.since(4500).map((x) => x.id)).not.toContain('flyer');
});

test('a page with every stamp has its badge, until it is cleared', () => {
  const p = passport();
  for (const { x, z } of stampsOn('river')) p.pass(x, z);
  expect(p.hasBadge('river')).toBe(true);
  expect(p.hasBadge('bay')).toBe(false);
  expect(p.badges).toBe(1);
  p.clear();
  expect(p.count).toBe(0);
  expect(p.badges).toBe(0);
});

test('a stored passport that makes no sense is an empty one', () => {
  for (const bad of [null, 3, 'x', []]) expect(checkStamps(bad)).toBeNull();
  // A place of a later version stays, but isn't counted.
  expect(checkStamps({ merlion: 1, jurong: 2, flyer: 'yes' })).toEqual({ merlion: 1, jurong: 2 });
});

test('says which way a place is', () => {
  expect(wayTo({ x: 0, z: 0 }, { x: 0, z: -300 })).toBe('300 m to the north');
  expect(wayTo({ x: 0, z: 0 }, { x: -1000, z: 1000 })).toBe('1.4 km to the south-west');
  expect(wayTo({ x: 0, z: 0 }, { x: 5, z: 0 })).toBe('50 m to the east');
});
