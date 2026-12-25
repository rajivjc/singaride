import { expect, test } from 'vitest';
import { STORIES } from '../src/modules/stories/list.ts';
import { dateInWords, dateOf, dayOf, rideOf, singaporeDay } from '../src/modules/today/day.ts';
import { guide, inWords, turnTo, type DayRoute } from '../src/modules/today/guide.ts';
import { distance, fit } from '../src/modules/today/picture.ts';
import { Progress } from '../src/modules/today/progress.ts';
import { RIDES } from '../src/modules/today/rides.ts';
import json from '../src/modules/today/routes.json' with { type: 'json' };
import { Track } from '../src/modules/today/track.ts';
import { svy21ToWorld, wgs84ToSvy21 } from '../src/world/grid.ts';

const routes = json as unknown as Record<string, DayRoute>;
const story = (id: string) => STORIES.find((s) => s.id === id);

test('the day changes at midnight in Singapore', () => {
  const midnight = Date.UTC(2026, 11, 24, 16);
  expect(dateOf(singaporeDay(midnight - 1))).toBe('2026-12-24');
  expect(dateOf(singaporeDay(midnight))).toBe('2026-12-25');
  expect(dateInWords(singaporeDay(midnight))).toBe('25 December');
});

test('there is a month of rides before the first one comes again, and one for days before the first', () => {
  const first = dayOf('2026-12-25')!;
  expect(rideOf(first)).toBe(RIDES[0]);
  expect(new Set(Array.from({ length: 31 }, (_, i) => rideOf(first + i).id)).size).toBe(31);
  expect(rideOf(first + RIDES.length)).toBe(RIDES[0]);
  expect(rideOf(first - 1)).toBe(RIDES.at(-1));
  for (const wrong of ['', '25-12-2026', '2026-99-99', null]) expect(dayOf(wrong)).toBeNull();
});

test('every ride leads to three stories that exist, and has a planned way to them', () => {
  expect(new Set(RIDES.map((r) => r.id)).size).toBe(RIDES.length);
  expect(Object.keys(routes)).toEqual(RIDES.map((r) => r.id));
  for (const { id, finds, title } of RIDES) {
    const { start, finds: spots, legs } = routes[id]!;
    expect(new Set(finds).size, id).toBe(3);
    expect(title.length, id).toBeLessThanOrEqual(34);
    finds.forEach((find, i) => {
      const { lat, lon } = story(find)!;
      const { e, n } = wgs84ToSvy21(lat, lon);
      const at = svy21ToWorld(e, n);
      // Fails when a story has moved or a ride has changed: run tools/today/routes.ts.
      expect(Math.hypot(at.x - spots[i]!.x, at.z - spots[i]!.z), `${id}, ${find}`).toBeLessThan(0.2);
      const { way } = legs[i]!;
      const from = i ? legs[i - 1]!.way.slice(-2) : [start.x, start.z];
      expect(Math.hypot(way[0]! - from[0]!, way[1]! - from[1]!), `${id}, leg ${i + 1} begins where the last one ended`).toBeLessThan(1);
      expect(Math.hypot(way.at(-2)! - at.x, way.at(-1)! - at.z), `${id}, ${find} can be found from the way`).toBeLessThan(8);
    });
    expect(legs.reduce((sum, l) => sum + l.metres, 0), id).toBeLessThan(3000);
  }
});

test('two days in a row are never in the same part of the city', () => {
  RIDES.forEach(({ id, finds }, i) => {
    const next = RIDES[(i + 1) % RIDES.length]!;
    expect(story(finds[0])!.district, `${id} and ${next.id}`).not.toBe(story(next.finds[0])!.district);
  });
});

test('the arrow leads round a corner, and back from far off', () => {
  // 100 m north, then 100 m east.
  const leg = { metres: 200, way: [0, 0, 0, -100, 100, -100] };
  const degrees = (h: number): number => Math.round((h * 180) / Math.PI);
  expect(guide(leg, 0, 0)).toMatchObject({ metres: 200, off: 0 });
  expect(degrees(guide(leg, 0, 0).heading)).toBe(0);
  // Not across the corner, where there may be a wall, until the rider is there.
  expect(degrees(guide(leg, 0, -92).heading)).toBe(0);
  expect(degrees(guide(leg, 0, -98).heading)).toBeGreaterThan(70);
  expect(guide(leg, 0, -90).metres).toBeCloseTo(110);
  expect(degrees(guide(leg, 80, -20).heading)).toBe(0);
  expect(degrees(guide(leg, -60, -50).heading)).toBe(90);
  expect(guide(leg, 100, -100).metres).toBeCloseTo(0);
});

test('directions are said in words', () => {
  expect(turnTo(0.1, 0)).toBe(0);
  expect(turnTo(-Math.PI / 2, 0)).toBe(270);
  expect(turnTo(0, Math.PI * 3)).toBe(180);
  expect(inWords(212, 345)).toBe('About 200 m, ahead');
  expect(inWords(1230, 270)).toBe('About 1.2 km, to the left');
  expect(inWords(12, 180)).toBe('Very close now');
  expect([distance(944), distance(1230)]).toEqual(['940 m', '1.2 km']);
});

test('jumps on the map are not counted, and a long ride stays small', () => {
  const track = new Track();
  for (let x = 0; x <= 100; x++) track.add(x, 0);
  expect(track.metres).toBeCloseTo(96);
  track.add(2000, 0);
  expect(track.lines.length).toBe(2);
  expect(track.metres).toBeCloseTo(96);
  for (let i = 0; i < 40_000; i++) track.add(2000 + i, 50);
  expect(track.lines.flat().length).toBeLessThanOrEqual(1602);
  expect(track.metres).toBeGreaterThan(39_000);
});

test('a line fits its box and keeps its shape', () => {
  const at = fit([[0, 0, 200, 100]], { x: 10, y: 20, wide: 100, high: 100 });
  expect(at(0, 0)).toEqual([10, 45]);
  expect(at(200, 100)).toEqual([110, 95]);
});

test('progress is kept, and the ride goes on without storage or with something odd in it', () => {
  const kept = new Map<string, string>();
  const store = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) };
  const progress = new Progress(store);
  progress.begin('2026-12-25');
  Object.assign(progress, { found: 2, done: 4, riding: true });
  progress.track.add(1, 2);
  progress.save();
  expect(new Progress(store)).toMatchObject({ date: '2026-12-25', found: 2, done: 4, riding: true, track: { lines: [[1, 2]] } });
  for (const odd of ['', '{', 'null', '[]', '{"version":1}', '{"version":9}']) {
    kept.set('ride-day', odd);
    expect(new Progress(store).found).toBe(0);
  }
  const without = new Progress(null);
  without.begin('2026-12-25');
  without.save();
  expect(without.date).toBe('2026-12-25');
});
