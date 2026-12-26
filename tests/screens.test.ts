import { PerspectiveCamera, Quaternion, Vector3 } from 'three';
import { expect, test } from 'vitest';
import { Finder } from '../src/modules/screens/finder.ts';
import { Flight, flightFov } from '../src/modules/screens/flight.ts';
import { PLACES, placeNear } from '../src/modules/screens/places.ts';
import { Streets } from '../src/modules/screens/streets.ts';
import { heldSideways } from '../src/modules/screens/turn.ts';
import { createTimeControl } from '../src/modules/screens/times.ts';
import { createEmitter } from '../src/core/events.ts';
import type { TimeOfDay } from '../src/look/evening.ts';
import { encodePng, toPalette } from '../tools/screens/png.ts';
import { tileOrigin } from '../src/world/grid.ts';

const NORTH = 0;
const EAST = Math.PI / 2;

/** Two streets that cross in the middle of a tile, and a path beside the first. */
function crossing(): { streets: Streets; x: number; z: number } {
  const streets = new Streets();
  streets.add(117, 117, [
    { kind: 'road', name: 'Long Road', width: 10, points: [128, 3, 0, 128, 3, 256] },
    { kind: 'road', name: 'Cross Street', width: 10, points: [0, 3, 128, 256, 3, 128] },
    { kind: 'footpath', name: 'Drop Off', points: [140, 3, 0, 140, 3, 60] },
    { kind: 'road', name: 'High Flyover', width: 10, points: [100, 12, 0, 100, 12, 256] },
  ]);
  const { x, z } = tileOrigin(117, 117);
  return { streets, x, z };
}

test('names the street being ridden along at a crossing', () => {
  const at = crossing();
  expect(at.streets.at(at.x + 128, 3, at.z + 128, NORTH)?.name).toBe('Long Road');
  const other = crossing();
  expect(other.streets.at(other.x + 128, 3, other.z + 128, EAST)?.name).toBe('Cross Street');
});

test('leaves out flyovers overhead, names that are not streets, and streets far away', () => {
  const { streets, x, z } = crossing();
  expect(streets.at(x + 100, 3, z + 40, NORTH)).toBeNull();
  expect(streets.at(x + 100, 12, z + 40, NORTH)?.name).toBe('High Flyover');
  expect(streets.at(x + 142, 3, z + 40, NORTH)?.name).toBe('Long Road');
  streets.remove(117, 117);
  expect(streets.at(x + 128, 3, z + 40, NORTH)).toBeNull();
});

test('every place has its own spot', () => {
  for (const p of PLACES) expect(placeNear(p.x, p.z, 5)).toBe(p);
});

test('a landing says how long it still takes', () => {
  const flight = new Flight();
  const camera = new PerspectiveCamera();
  flight.update(0, camera);
  expect(flight.landsIn(1)).toBe(Infinity);
  flight.land(camera);
  // A slow device: a tenth of a second is counted for every half on the clock.
  for (let i = 0; i < 4; i++) flight.update(0.1, camera);
  expect(flight.landsIn(2)).toBeGreaterThan(15);
  for (let i = 0; i < 20; i++) flight.update(0.1, camera);
  expect(flight.landsIn(2.4)).toBeLessThan(5);
});

test('the flight hangs almost still while it waits, and then gets going smoothly', () => {
  const flight = new Flight();
  const camera = new PerspectiveCamera(60, 1.6);
  const last = new Vector3();
  const paceOver = (seconds: number): number[] => Array.from({ length: seconds * 60 }, () => {
    last.copy(camera.position);
    flight.update(1 / 60, camera);
    return camera.position.distanceTo(last) * 60;
  });
  flight.waiting = true;
  flight.update(0, camera);
  // Metres a second.
  expect(Math.max(...paceOver(20))).toBeLessThan(2);
  flight.waiting = false;
  const speeds = paceOver(12);
  for (const [i, speed] of speeds.entries()) if (i) expect(Math.abs(speed - speeds[i - 1]!)).toBeLessThan(1);
  expect(speeds.at(-1)).toBeGreaterThan(10);
});

test('the flight never jumps, and ends exactly where the ride begins', () => {
  const flight = new Flight();
  const camera = new PerspectiveCamera(60, 1.6);
  const ride = { position: new Vector3(250, 4.6, -304), turn: new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -2.6), fov: 70 };
  const last = new Vector3();
  const lastTurn = new Quaternion();
  const dt = 1 / 60;
  let landing = false;
  for (let i = 0; i < 60 * 200; i++) {
    // The bike's camera writes first, as it does in the app.
    camera.position.copy(ride.position);
    camera.quaternion.copy(ride.turn);
    camera.fov = ride.fov;
    const flying = flight.update(dt, camera);
    if (i > 0) {
      expect(camera.position.distanceTo(last)).toBeLessThan(landing ? 4 : 0.5);
      expect(camera.quaternion.angleTo(lastTurn)).toBeLessThan(0.05);
    }
    if (!flying) break;
    // Above the water all the way round.
    expect(camera.position.y).toBeGreaterThan(4);
    last.copy(camera.position);
    lastTurn.copy(camera.quaternion);
    if (i === 60 * 100) {
      flight.land(camera);
      landing = true;
    }
  }
  expect(landing).toBe(true);
  expect(flight.update(dt, camera)).toBe(false);
  expect(camera.position.distanceTo(ride.position)).toBe(0);
});

test('a tall phone sees as much from side to side as it can', () => {
  expect(flightFov(16 / 9)).toBe(44);
  expect(flightFov(0.6)).toBeGreaterThan(60);
  expect(flightFov(0.3)).toBeLessThanOrEqual(74);
});

test('map pictures keep common colours and are PNG files', () => {
  const rgb = Uint8Array.from({ length: 300 * 3 }, (_, i) => (i < 600 ? 200 : i % 256));
  const { palette, indices } = toPalette(rgb);
  expect(palette.length).toBeLessThanOrEqual(256 * 3);
  expect([...palette.slice(indices[0]! * 3, indices[0]! * 3 + 3)]).toEqual([200, 200, 200]);
  expect([...encodePng(20, 15, rgb).subarray(1, 4)]).toEqual([...Buffer.from('PNG')]);
});

test('the time button shows what was picked at once, and that it is on its way until it can be seen', async () => {
  const events = createEmitter();
  let finish = (): void => {};
  const time = {
    now: 'morning' as TimeOfDay,
    preparing: false,
    set: (next: TimeOfDay) => new Promise<void>((done) => {
      finish = () => {
        time.now = next;
        events.emit('time', { now: next });
        done();
      };
    }),
  };
  const shown: string[] = [];
  const control = createTimeControl({ time, events }, (now, onItsWay) => shown.push(onItsWay ? `${now}…` : now));
  control.next();
  control.next();
  expect(shown).toEqual(['morning', 'dusk…', 'night…']);
  finish();
  await Promise.resolve();
  expect(shown.at(-1)).toBe('night');
  // Someone else changed it.
  time.now = 'dusk';
  events.emit('time', { now: 'dusk' });
  expect(shown.at(-1)).toBe('dusk');
  control.next();
  expect(shown.at(-1)).toBe('night…');
});

/** Amoy Street runs north, a bridge crosses it, and there is a station and a hotel. */
const finder = new Finder({
  names: ['Amoy Street', 'Saint Andrew’s Road'],
  lines: [
    [0, 1, -1, 2000, 0, 0, -400],
    [-1, 0, 9, 1800, -200, 400, 0],
    [1, 1, -1, 4000, 0, 200, 0, 200, 0],
  ],
  spots: [['Telok Ayer', 1010, -20, 'station'], ['Mövenpick', 1200, -50, 'building']],
});

test('finds places however people type them', () => {
  const first = (query: string): string | undefined => finder.search(query)[0]?.name;
  expect(first('amoy st')).toBe('Amoy Street');
  expect(first('st andrews')).toBe('Saint Andrew’s Road');
  expect(first('merlon')).toBe('Merlion Park');
  expect(first('mbs')).toBe('Marina Bay Sands');
  expect(first('durian')).toBe('Esplanade');
  expect(first('movenpick')).toBe('Mövenpick');
  expect(first('telok')).toBe('Telok Ayer MRT');
  expect(finder.search('zzzz')).toEqual([]);
  expect(finder.search('  ')).toEqual([]);
});

test('a spot on the map goes to the nearest street, facing along it', () => {
  const near = finder.nearest(1030, -40)!;
  expect(near).toMatchObject({ x: 1000, z: -40, name: 'Amoy Street', away: 30 });
  expect(near.y).toBeUndefined();
  expect(Math.abs(Math.sin(near.heading))).toBeCloseTo(0);
  // On the bridge, not on the street below it.
  expect(finder.nearest(950, -98)).toMatchObject({ z: -100, y: 9, name: null });
  expect(finder.nameOf(1001, -190)).toBe('Amoy Street');
  expect(finder.nameOf(1040, -190)).toBe('Near Amoy Street');
  expect(finder.nameOf(1005, -20)).toBe('Telok Ayer MRT');
});

test('knows a phone held sideways from one held upright or lying on a table', () => {
  expect(heldSideways(5, -80)).toBe(true);
  expect(heldSideways(-10, 70)).toBe(true);
  expect(heldSideways(60, 10)).toBe(false);
  expect(heldSideways(0, 0)).toBe(false);
  expect(heldSideways(null, null)).toBe(false);
});
