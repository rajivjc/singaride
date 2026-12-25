import { expect, test } from 'vitest';
import { wayFor } from '../src/modules/ride/give.ts';
import { kept } from '../src/modules/ride/keep.ts';
import { viewOf, within } from '../src/modules/ride/route.ts';
import { Trip } from '../src/modules/ride/trip.ts';
import { averageSpeed, distance, figures, inWords, ridingTime } from '../src/modules/ride/words.ts';

/** Rides east at `speed` for so many seconds. */
function go(trip: Trip, from: { x: number; z: number }, speed: number, seconds: number, dt = 1 / 60): { x: number; z: number } {
  const position = { ...from, y: 0 };
  trip.update(dt, { position: position as never, speed });
  for (let t = 0; t < seconds - dt / 2; t += dt) {
    position.x += speed * dt;
    trip.update(dt, { position: position as never, speed });
  }
  return position;
}

test('counts metres and only the time spent riding', () => {
  const trip = new Trip();
  const start = trip.mark();
  const at = go(trip, { x: 0, z: 0 }, 5, 60);
  go(trip, at, 0, 300);
  const { metres, seconds, lines } = trip.since(start);
  expect(metres).toBeCloseTo(300, 0);
  expect(seconds).toBeCloseTo(60, 0);
  expect(averageSpeed({ metres, seconds }).value).toBe('18');
  expect(lines).toHaveLength(1);
  expect(lines[0]!.at(-2)).toBeCloseTo(300, 0);
  // A point every few metres is plenty.
  expect(lines[0]!.length / 2).toBeLessThan(65);
});

test('a jump on the map adds no distance and starts a new line', () => {
  const trip = new Trip();
  const start = trip.mark();
  go(trip, { x: 0, z: 0 }, 5, 20);
  trip.jump();
  go(trip, { x: 2000, z: 500 }, 5, 20);
  // Without being told as well.
  go(trip, { x: 90, z: 900 }, 5, 20);
  const { metres, lines } = trip.since(start);
  expect(metres).toBeCloseTo(300, -1);
  expect(lines).toHaveLength(3);
});

test('standing somewhere after a jump leaves no line', () => {
  const trip = new Trip();
  const start = trip.mark();
  go(trip, { x: 0, z: 0 }, 5, 20);
  trip.jump();
  go(trip, { x: 700, z: 0 }, 0, 5);
  expect(trip.since(start).lines).toHaveLength(1);
});

test('a new ride begins where the last one ended', () => {
  const trip = new Trip();
  const at = go(trip, { x: 0, z: 0 }, 5, 60);
  const mark = trip.mark();
  expect(trip.since(mark)).toMatchObject({ metres: 0, seconds: 0 });
  go(trip, at, 5, 20);
  const { metres, lines } = trip.since(mark);
  expect(metres).toBeCloseTo(100, 0);
  expect(lines[0]![0]).toBeGreaterThan(290);
});

test('goes on after the browser has cut the page short', () => {
  const trip = new Trip();
  const mark = trip.mark();
  const at = go(trip, { x: 0, z: 0 }, 5, 60);
  const next = new Trip();
  expect(next.restore(JSON.parse(JSON.stringify(trip.save())))).toBe(true);
  go(next, at, 5, 20);
  expect(next.since(mark).metres).toBeCloseTo(400, -1);
  for (const bad of [null, 'x', {}, { metres: 1, seconds: 1, lines: [[1]] }, { metres: 'a', seconds: 1, lines: [] }]) expect(new Trip().restore(bad)).toBe(false);
});

test('says distance, time and speed in plain words', () => {
  expect(inWords(distance(644))).toBe('640 m');
  expect(inWords(distance(996))).toBe('1.0 km');
  expect(inWords(distance(4236))).toBe('4.2 km');
  expect(inWords(distance(123_456))).toBe('123 km');
  expect(inWords(ridingTime(42))).toBe('42 s');
  expect(inWords(ridingTime(59.7 * 60))).toBe('1:00 h');
  expect(inWords(ridingTime(72 * 60))).toBe('1:12 h');
  expect(figures({ metres: 0, seconds: 0 }).map(inWords)).toEqual(['0 m', '0 s', '0 km/h']);
});

test('the map holds the whole ride, and stays on the map', () => {
  const box = { width: 972, height: 800 };
  const lines = [[0, 0, 900, 100], [400, -700, 420, -500]];
  const view = viewOf(lines, box);
  for (const line of lines) {
    for (let i = 0; i < line.length; i += 2) {
      expect((line[i]! - view.west) * view.scale).toBeGreaterThan(80);
      expect((line[i]! - view.west) * view.scale).toBeLessThan(box.width - 80);
      expect((line[i + 1]! - view.north) * view.scale).toBeGreaterThan(80);
      expect((line[i + 1]! - view.north) * view.scale).toBeLessThan(box.height - 80);
    }
  }
  const map = { x: -1000, z: -720, width: 4000, height: 4000 };
  expect(viewOf(lines, box).north).toBeLessThan(map.z);
  const moved = within(view, box, map, lines);
  // As near the edge as a line this close to it allows.
  expect(moved.north).toBeGreaterThan(view.north);
  expect(moved.north).toBeLessThan(-700);
  // A few metres still give a map with streets on it.
  expect(viewOf([[0, 0, 3, 0]], box).scale).toBeLessThan(2);
});

test('keeps things on the device, and copes with a browser that keeps nothing', () => {
  const inside = new Map<string, string>();
  const store = { getItem: (k: string) => inside.get(k) ?? null, setItem: (k: string, v: string) => void inside.set(k, v) };
  const number = (v: unknown): number | null => (typeof v === 'number' ? v : null);
  kept('a', 1, 0, number, store).set(5);
  expect(kept('a', 1, 0, number, store).get()).toBe(5);
  expect(kept('a', 2, 0, number, store).get()).toBe(0);
  inside.set('a', 'not json');
  expect(kept('a', 1, 7, number, store).get()).toBe(7);
  for (const broken of [null, { getItem: () => null, setItem: () => { throw new Error('full'); } }]) {
    const alone = kept('b', 1, 0, number, broken);
    alone.set(3);
    expect(alone.get()).toBe(3);
  }
});

test('a picture leaves by the way that works on the device', () => {
  const file = {} as File;
  const iphone = { userAgent: 'iPhone', maxTouchPoints: 5 };
  expect(wayFor(true, file, { ...iphone, canShare: () => true })).toBe('menu');
  expect(wayFor(true, file, iphone)).toBe('hold');
  expect(wayFor(true, file, { userAgent: 'Android', maxTouchPoints: 5, canShare: () => false })).toBe('download');
  expect(wayFor(false, file, { userAgent: 'Windows', maxTouchPoints: 0, canShare: () => true })).toBe('download');
});
