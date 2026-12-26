import { Vector3 } from 'three';
import { expect, test } from 'vitest';
import type { Blocker, Rider, World } from '../src/core/module.ts';
import { LIGHTER, sculpt, type Detail } from '../src/modules/people/body.ts';
import { People } from '../src/modules/people/crowd.ts';
import { dress, type Role } from '../src/modules/people/looks.ts';
import { PathNetwork, isOn } from '../src/modules/people/paths.ts';
import { PIECES, type Piece } from '../src/modules/people/pieces.ts';
import { PHOTO_SPOTS, SQUARES, STROLLS } from '../src/modules/people/places.ts';
import { randomFrom } from '../src/modules/people/random.ts';
import type { SportRow } from '../src/modules/people/sport.ts';
import { SURFACES } from '../src/world/surfaces.ts';
import { svy21ToWorld, tileOrigin, wgs84ToSvy21, worldToTile } from '../src/world/grid.ts';
import type { Tile } from '../src/world/tilefile.ts';
import { shareOut } from '../src/modules/people/wardrobe.ts';

const at = { layer: 'ground', tx: 117, ty: 116 };
const line = (id: string, points: number[], more = {}) => ({ id, kind: 'footpath', class: 'footway', width: 3, level: 0, points, ...more });
/** One long path from west to east, with another that meets it half way. */
const streets = (): Tile => ({
  ...at,
  data: { lines: [line('a', [0, 3, 100, 120, 3, 100, 240, 3, 100]), line('b', [120, 3, 100, 120, 3, 30])] },
} as unknown as Tile);

/** Flat ground everywhere, with whatever stands on it. */
const flat = (blockers: Blocker[] = []): World => ({
  groundAt: () => ({ height: 3, surface: SURFACES[3]!, nx: 0, ny: 1, nz: 0, deck: false }),
  blockersNear: () => blockers,
  addBlockerSource: () => () => {},
  status: () => 'ready',
});
const rider = (x: number, z: number, heading = 0, speed = 0): Rider => ({ position: new Vector3(x, 3, z), heading, speed, bell: 0 }) as Rider;

test('paths are joined where they meet and taken away with their tile', () => {
  const network = new PathNetwork();
  network.add(streets());
  expect(network.paths.size).toBe(3);
  const [first] = [...network.paths];
  expect(first!.to.paths).toHaveLength(3);
  network.remove(at.tx, at.ty);
  expect(network.paths.size).toBe(0);
});

test('the models have no holes in their numbers and fit 16-bit indices', () => {
  for (const detail of [0, 1, 2, 3] as Detail[]) {
    const g = sculpt(detail);
    expect(g.getAttribute('position').count).toBeLessThan(65536);
    expect([...g.getAttribute('position').array].every(Number.isFinite)).toBe(true);
    // Every piece must exist at the nearest level.
    if (detail === 0) {
      const part = g.getAttribute('part');
      const found = new Set(Array.from({ length: part.count }, (_, i) => part.getW(i)));
      expect(found.size).toBe(Object.keys(PIECES).length);
    }
  }
});

test('everyone is dressed, with one thing on their head at most', () => {
  const has = (mask: number, p: Piece): boolean => ((mask >>> PIECES[p]) & 1) === 1;
  const tops: Piece[] = ['tee', 'shirt', 'blouse', 'singlet', 'tunic'];
  const legs: Piece[] = ['trousers', 'shorts', 'skirt', 'longSkirt', 'leggings', 'cropped'];
  const covers: Piece[] = ['headscarf', 'turban', 'cap', 'sunHat', 'helmet'];
  const roles: Role[] = ['office', 'resident', 'elder', 'student', 'tourist', 'evening', 'jogger', 'cyclist', 'courier', 'child'];
  for (const role of roles) {
    for (let i = 0; i < 400; i++) {
      const { mask } = dress(role, randomFrom(i));
      expect(tops.filter((p) => has(mask, p)), `${role} ${i}`).toHaveLength(1);
      expect(legs.filter((p) => has(mask, p)), `${role} ${i}`).toHaveLength(1);
      expect(covers.filter((p) => has(mask, p)).length, `${role} ${i}`).toBeLessThanOrEqual(1);
    }
  }
});

test.each([4, 8, 13])('people step out of the way of a bike at %i m/s', (speed) => {
  const people = new People(flat());
  people.addTile(streets());
  const r = rider(5, 100, Math.PI / 2, 0);
  for (let i = 0; i < 60; i++) people.update(1 / 60, r, 0);
  expect(people.list.length).toBeGreaterThan(7);
  r.speed = speed;
  let nearest = Infinity;
  let met = 0;
  for (let t = 0; t < 230 / speed; t += 1 / 60) {
    r.position.x += speed / 60;
    people.update(1 / 60, r, 0);
    for (const p of people.list) {
      // Along the length of the bike, not only at its back wheel.
      const ahead = Math.min(1.05, Math.max(0, p.x - r.position.x));
      const d = Math.hypot(p.x - r.position.x - ahead, p.z - r.position.z);
      nearest = Math.min(nearest, d);
      if (d < 2.5) met++;
    }
  }
  expect(met).toBeGreaterThan(0);
  expect(nearest).toBeGreaterThan(0.45);
});

test('nobody walks through a wall across the path', () => {
  const wall: Blocker = { kind: 'wall', ax: 60, az: 80, bx: 60, bz: 120, bottom: 0, top: 6 };
  const people = new People(flat([wall]));
  people.addTile(streets());
  const r = rider(60, 90);
  const sides = new Map<object, number>();
  for (let i = 0; i < 60 * 40; i++) {
    people.update(1 / 60, r, 0);
    for (const p of people.list) {
      const side = Math.sign(p.x - 60);
      expect(sides.get(p) ?? side).toBe(side);
      sides.set(p, side);
    }
  }
});

test('nobody is left behind far from the rider', () => {
  const people = new People(flat());
  people.addTile(streets());
  for (let i = 0; i < 60; i++) people.update(1 / 60, rider(100, 100), 0);
  expect(people.list.length).toBeGreaterThan(0);
  for (let i = 0; i < 60; i++) people.update(1 / 60, rider(2000, 2000), 0);
  expect(people.list).toHaveLength(0);
});

test('a crowd looks at the Merlion, leaves the path open and makes room for a building that loads late', () => {
  const [merlion] = PHOTO_SPOTS;
  const { tx, ty } = worldToTile(merlion!.x, merlion!.z);
  const o = tileOrigin(tx, ty);
  const [x, z] = [merlion!.x - o.x, merlion!.z - o.z];
  const blockers: Blocker[] = [];
  const people = new People(flat(blockers));
  people.addTile({ layer: 'ground', tx, ty, data: { lines: [line('a', [x - 60, 3, z + 14, x + 60, 3, z + 14])] } } as unknown as Tile);
  const bike = rider(merlion!.x, merlion!.z + 60);
  for (let i = 0; i < 60; i++) people.update(1 / 30, bike, 0);
  const standing = people.list.filter((p) => p.post);
  expect(standing.length).toBeGreaterThan(70);
  const network = new PathNetwork();
  network.add({ layer: 'ground', tx, ty, data: { lines: [line('a', [x - 60, 3, z + 14, x + 60, 3, z + 14])] } } as unknown as Tile);
  const [path] = [...network.paths];
  const looking = standing.filter((p) => p.look.right !== 'wave' && Math.cos(p.post!.yaw - Math.atan2(p.x - merlion!.x, p.z - merlion!.z)) > 0.9);
  expect(looking.length).toBeGreaterThan(50);
  expect(looking.filter((p) => isOn(path!, p.post!.x, p.post!.z, 0)).length).toBeLessThan(5);

  const inside = standing[0]!;
  blockers.push({ kind: 'circle', x: inside.x, z: inside.z, radius: 1, bottom: 0, top: 10 });
  people.addTile({ layer: 'buildings', tx, ty, blockers: {} } as unknown as Tile);
  people.update(1 / 30, bike, 0);
  expect(people.list).not.toContain(inside);
});

test('people near by look round at the bell, even when nothing is in their way', () => {
  const people = new People(flat());
  people.addTile(streets());
  const bike = rider(120, 104);
  for (let i = 0; i < 90; i++) people.update(1 / 30, bike, 0);
  const someone = people.list.find((p) => p.look.legs === 'walk')!;
  bike.position.set(someone.x, 3, someone.z + 6);
  people.update(1 / 30, bike, 0);
  const watching = () => people.list.filter((p) => p.alarm > 0).length;
  expect(watching()).toBe(0);
  bike.bell++;
  people.update(1 / 30, bike, 0);
  expect(watching()).toBeGreaterThan(0);
});

test('a long terrace fills up near by, leaves room for walkers, and seats nobody in a headscarf at a bar', () => {
  const people = new People(flat());
  // Stools 0.74 m high, on ground at 3 m.
  const seats = Array.from({ length: 1000 }, (_, i) => [(i % 100) * 2.4, 3.74, 60 + Math.floor(i / 100) * 2, 0]).flat();
  people.addTile({ layer: 'river-details', tx: at.tx, ty: at.ty, data: { seats } } as unknown as Tile);
  people.addTile(streets());
  const bike = rider(20, 90);
  for (let i = 0; i < 30; i++) people.update(1 / 30, bike, 0);
  const seated = () => people.list.filter((p) => p.look.legs === 'sit');
  expect(seated().length).toBeGreaterThan(100);
  expect(seated().length).toBeLessThanOrEqual(170);
  expect(seated().some((p) => (p.look.mask >>> PIECES.headscarf) & 1)).toBe(false);
  expect(people.list.some((p) => p.path)).toBe(true);
  bike.position.set(220, 3, 90);
  for (let i = 0; i < 60; i++) people.update(1 / 30, bike, 0);
  expect(seated().filter((p) => Math.hypot(p.x - 220, p.z - 90) < 30).length).toBeGreaterThan(20);
});

test('Haji Lane is walked down the middle, with people at the shop windows and nobody inside the wall', () => {
  // In the middle of Haji Lane, so that the lane has its crowd.
  const { x: wx, z: wz } = svy21ToWorld(...(({ e, n }) => [e, n] as const)(wgs84ToSvy21(1.3009, 103.859)));
  const { tx, ty } = worldToTile(wx, wz);
  const o = tileOrigin(tx, ty);
  const z = wz - o.z;
  const lane = { layer: 'ground', tx, ty, data: { lines: [
    line('haji', [20, 3, z, 230, 3, z], { kind: 'road', class: 'living_street', width: 3.5, name: 'Haji Lane' }),
    line('other', [20, 3, z + 40, 230, 3, z + 40], { kind: 'road', class: 'residential', width: 6, name: 'Another Street' }),
  ] } } as unknown as Tile;
  const network = new PathNetwork();
  network.add(lane);
  expect([...network.paths].map((p) => p.kind)).toEqual(['lane']);

  const wall: Blocker = { kind: 'wall', ax: o.x, az: wz + 3, bx: o.x + 256, bz: wz + 3, bottom: 0, top: 10 };
  const people = new People(flat([wall]));
  people.addTile(lane);
  const bike = rider(wx, wz - 1);
  for (let i = 0; i < 30; i++) people.update(1 / 30, bike, 0);
  const looking = people.list.filter((p) => p.post);
  expect(looking.length).toBeGreaterThan(10);
  expect(looking.every((p) => p.post!.z < wz + 2.7 && p.post!.z > wz + 1.5)).toBe(true);
  // rotation.y of pi faces +z, towards the wall.
  expect(looking.every((p) => Math.cos(p.post!.yaw) < -0.9)).toBe(true);
  expect(people.list.some((p) => p.path?.kind === 'lane')).toBe(true);
});

test('a thinner crowd keeps the people near the rider and has fewer further off', () => {
  const people = new People(flat());
  const lines = Array.from({ length: 12 }, (_, i) => line(`l${i}`, [0, 3, i * 20 + 5, 250, 3, i * 20 + 5]));
  people.addTile({ ...at, data: { lines } } as unknown as Tile);
  const bike = rider(120, 120);
  for (let i = 0; i < 60; i++) people.update(1 / 30, bike, 0);
  const before = people.list.length;
  const near = people.list.filter((p) => !p.with && Math.hypot(p.x - 120, p.z - 120) < 40);
  people.thin(0.4, 120, 120);
  for (let i = 0; i < 60; i++) people.update(1 / 30, bike, 0);
  expect(people.list.length).toBeLessThan(before * 0.75);
  expect(near.every((p) => people.list.includes(p))).toBe(true);
});

test('a square has its own crowd in the evening, on open paving and off the paths', () => {
  const people = new People(flat());
  const [square] = SQUARES;
  const [x, z] = square!.area[0]!;
  const on = () => people.list.filter((p) => p.post?.square);
  const later = () => { for (let i = 0; i < 30; i++) people.update(0.1, rider(x, z), 0); };
  later();
  const day = on().map((p) => `${p.x},${p.z}`);
  expect(day.length).toBeGreaterThan(20);
  people.setEvening(true);
  later();
  const evening = on();
  expect(evening.length).toBeGreaterThan(day.length);
  expect(evening.some((p) => day.includes(`${p.x},${p.z}`))).toBe(false);
});

test('people stroll where the map has no path', () => {
  const [stroll] = STROLLS;
  const [x, , z] = stroll!.points[0]!;
  const network = new PathNetwork();
  const { tx, ty } = worldToTile(x, z);
  network.add({ layer: 'ground', tx, ty } as unknown as Tile);
  expect([...network.paths].some((p) => isOn(p, x, z, 0))).toBe(true);
  network.remove(tx, ty);
  expect(network.paths.size).toBe(0);
});

test('sellers stand at their stalls without bags, even inside what stops the bike', () => {
  const people = new People(flat([{ kind: 'circle', x: 20, z: 20, radius: 400, bottom: 0, top: 9 }]));
  const o = tileOrigin(117, 116);
  const standing = Array.from({ length: 40 }, (_, i) => [i * 2, 3, 20, 0, 1]).flat();
  people.addTile({ layer: 'shopfronts', tx: 117, ty: 116, data: { standing } } as unknown as Tile);
  for (let i = 0; i < 20; i++) people.update(0.1, rider(o.x + 40, o.z + 10), 0);
  expect(people.list.length).toBeGreaterThan(20);
  for (const p of people.list) {
    expect(Math.abs(p.z - o.z - 20)).toBeLessThan(0.05);
    for (const bag of ['backpack', 'tote', 'shopping'] as Piece[]) expect((p.look.mask >>> PIECES[bag]) & 1).toBe(0);
  }
});

test('only the model for people beside the bike has many corners', () => {
  const corners = ([0, 1, 2, 3] as Detail[]).map((d) => sculpt(d).index!.count / 3);
  expect(corners[0]).toBeLessThan(75_000);
  expect(corners[1]).toBeLessThan(8_500);
  expect(corners[2]).toBeLessThan(2_600);
  expect(corners[3]).toBeLessThan(400);
});

test('nobody with a bag or a phone crosses their arms, and pockets need a pocket', () => {
  const people = new People(flat());
  const spot = PHOTO_SPOTS[0]!;
  for (let i = 0; i < 40; i++) people.update(0.1, rider(spot.x, spot.z), 0);
  const standing = people.list.filter((p) => p.post);
  expect(standing.some((p) => ['pocket', 'clasp', 'fold', 'hip'].includes(p.look.right))).toBe(true);
  for (const { look } of standing) {
    const wears = (p: Piece): boolean => ((look.mask >>> PIECES[p]) & 1) === 1;
    if (look.left === 'pocket') expect(wears('trousers') || wears('shorts')).toBe(true);
    if (look.right === 'fold') expect(wears('tote') || wears('shopping') || wears('phone')).toBe(false);
  }
});

test('nobody walks through a railing or onto the water beside a path, however long the rider stands there', () => {
  // A quay path with a fence close to its middle, a railing at its edge, and the river beyond.
  const o = tileOrigin(at.tx, at.ty);
  const fence: Blocker = { kind: 'wall', ax: o.x + 80, az: o.z + 100.5, bx: o.x + 150, bz: o.z + 100.2, bottom: 2.8, top: 4.1 };
  const railing: Blocker = { kind: 'wall', ax: o.x, az: o.z + 98, bx: o.x + 240, bz: o.z + 98, bottom: 2.8, top: 4.1 };
  const water = SURFACES.find((s) => s.name === 'water')!;
  const world: World = {
    ...flat([fence, railing]),
    groundAt: (_, z) => ({ height: z < o.z + 98 ? 0.8 : 3, surface: z < o.z + 98 ? water : SURFACES[3]!, nx: 0, ny: 1, nz: 0, deck: false }),
  };
  const people = new People(world);
  people.addTile({ ...at, data: { lines: [line('quay', [0, 3, 100, 120, 3, 100, 240, 3, 100], { width: 4.1 })] } } as unknown as Tile);
  // Far enough away that people there don't make room for each other.
  const where = rider(o.x + 120, o.z + 150);
  let seen = 0;
  for (let i = 0; i < 15 * 400; i++) {
    people.update(1 / 15, where, 0);
    for (const p of people.list) {
      seen++;
      expect(p.z).toBeGreaterThan(o.z + 97.9);
    }
  }
  expect(seen).toBeGreaterThan(1000);
});

test('people walk on the pavement beside a path that is mapped on the road', () => {
  const o = tileOrigin(at.tx, at.ty);
  const road = SURFACES.find((s) => s.name === 'road')!;
  const world: World = { ...flat(), groundAt: (_, z) => ({ height: 3, surface: Math.abs(z - o.z - 100) < 1.2 ? road : SURFACES[3]!, nx: 0, ny: 1, nz: 0, deck: false }) };
  const people = new People(world);
  people.addTile({ ...at, data: { lines: [line('a', [0, 3, 100, 240, 3, 100])] } } as unknown as Tile);
  const where = rider(o.x + 120, o.z + 160);
  for (let i = 0; i < 15 * 60; i++) people.update(1 / 15, where, 0);
  const walking = people.list.filter((p) => p.path && !p.with);
  expect(walking.length).toBeGreaterThan(3);
  for (const p of walking) expect(Math.abs(p.z - o.z - 100)).toBeGreaterThan(1);
});

const o = tileOrigin(at.tx, at.ty);
const doing = (sport: SportRow): Tile => ({ ...at, layer: 'sports', data: { sport: [sport] } } as unknown as Tile);
const oval = Array.from({ length: 120 }, (_, i) => {
  const a = (i / 120) * Math.PI * 2;
  return [120 + 50 * Math.cos(a), 3, 120 - 80 * Math.sin(a)];
}).flat();

test('runners go round the track the right way, keep to their lane and step aside', () => {
  const people = new People(flat());
  people.addTile(doing({ kind: 'run', count: 4, points: oval }));
  const where = (p: { x: number; z: number }): number => Math.atan2((o.z + 120 - p.z) / 80, (p.x - o.x - 120) / 50);
  const away = rider(o.x + 120, o.z + 120);
  people.update(0.5, away, 0);
  expect(people.list).toHaveLength(4);
  const before = people.list.map(where);
  for (let i = 0; i < 300; i++) people.update(1 / 30, away, 0);
  people.list.forEach((p, i) => {
    const turned = (where(p) - before[i]! + Math.PI * 4) % (Math.PI * 2);
    expect(turned).toBeGreaterThan(0.15);
    expect(turned).toBeLessThan(2);
    expect(Math.abs(Math.hypot((p.x - o.x - 120) / 50, (p.z - o.z - 120) / 80) - 1)).toBeLessThan(0.05);
  });
  // A bike coming the other way along the same lane.
  const [p] = people.list;
  const heading = Math.atan2(Math.sin(p!.yaw), Math.cos(p!.yaw));
  const bike = rider(p!.x - Math.sin(p!.yaw) * 14, p!.z - Math.cos(p!.yaw) * 14, Math.PI - heading, 4);
  let least = Infinity;
  for (let i = 0; i < 90; i++) {
    bike.position.x += Math.sin(bike.heading) * 4 / 30;
    bike.position.z -= Math.cos(bike.heading) * 4 / 30;
    people.update(1 / 30, bike, 0);
    least = Math.min(least, Math.hypot(p!.x - bike.position.x, p!.z - bike.position.z));
  }
  expect(least).toBeGreaterThan(0.5);
});

test('swimmers stay in their lane, turn at the walls and never jump', () => {
  const people = new People(flat());
  people.addTile(doing({ kind: 'swim', count: 2, points: [100, 2.95, 100, 100, 2.95, 149] }));
  const away = rider(o.x + 120, o.z + 120);
  people.update(0.5, away, 0);
  let [low, high] = [Infinity, -Infinity];
  for (let i = 0; i < 4000; i++) {
    const before = people.list.map(({ x, z, yaw }) => ({ x, z, yaw }));
    people.update(1 / 30, away, 0);
    people.list.forEach((p, k) => {
      expect(Math.hypot(p.x - before[k]!.x, p.z - before[k]!.z)).toBeLessThan(0.12);
      expect(Math.cos(p.yaw - before[k]!.yaw)).toBeGreaterThan(0.95);
      expect(Math.abs(p.x - o.x - 100)).toBeLessThan(0.6);
      [low, high] = [Math.min(low, p.z - o.z), Math.max(high, p.z - o.z)];
    });
  }
  expect(low).toBeCloseTo(100, 0);
  expect(high).toBeCloseTo(149, 0);
});

test('a football game keeps moving, stays on the pitch and ends when the rider leaves', () => {
  const people = new People(flat());
  people.addTile(doing({ kind: 'football', count: 12, points: [90, 3, 170, 154, 3, 170, 154, 3, 70, 90, 3, 70] }));
  const away = rider(o.x + 60, o.z + 120);
  people.update(0.5, away, 0);
  expect(new Set(people.list.map((p) => p.look.top)).size).toBe(2);
  let travelled = 0;
  let stuck = 0;
  let longest = 0;
  let [near, far] = [Infinity, -Infinity];
  for (let i = 0; i < 30 * 480; i++) {
    const [b] = [...people.balls()];
    const { x, z } = b!;
    people.update(1 / 30, away, 0);
    const d = Math.hypot(b!.x - x, b!.z - z);
    travelled += d;
    stuck = d < 0.005 ? stuck + 1 / 30 : 0;
    longest = Math.max(longest, stuck);
    [near, far] = [Math.min(near, b!.z - o.z), Math.max(far, b!.z - o.z)];
    expect(b!.x - o.x).toBeGreaterThanOrEqual(90);
    expect(b!.x - o.x).toBeLessThanOrEqual(154);
    expect(b!.z - o.z).toBeGreaterThanOrEqual(70);
    expect(b!.z - o.z).toBeLessThanOrEqual(170);
    for (const p of people.list) expect(p.speed).toBeLessThan(8);
  }
  expect(travelled).toBeGreaterThan(400);
  expect(longest).toBeLessThan(8);
  // Both goals see some of it.
  expect(near).toBeLessThan(90);
  expect(far).toBeGreaterThan(150);
  people.update(0.5, rider(o.x - 500, o.z), 0);
  expect(people.list.filter((p) => p.sport)).toHaveLength(0);
  expect([...people.balls()]).toHaveLength(0);
});

test('hawker centres in Toa Payoh have local diners, and cooks in aprons', () => {
  const { e, n } = wgs84ToSvy21(1.3345, 103.8515);
  const { x, z } = svy21ToWorld(e, n);
  const t = worldToTile(x, z);
  const corner = tileOrigin(t.tx, t.ty);
  const seats: number[] = [];
  const standing: number[] = [];
  for (let i = 0; i < 60; i++) seats.push(x - corner.x + (i % 10), 3.46, z - corner.z + Math.floor(i / 10), 0);
  for (let i = 0; i < 40; i++) standing.push(x - corner.x + i * 0.7, 3, z - corner.z + 12, 0, i % 2);
  const people = new People(flat());
  people.addTile({ layer: 'buildings', ...t, data: { seats, standing } } as unknown as Tile);
  people.update(0.5, rider(x, z), 0);
  const seated = people.list.filter((p) => p.look.legs === 'sit');
  expect(seated.length).toBeGreaterThan(15);
  expect(seated.some((p) => p.look.right === 'eat')).toBe(true);
  for (const p of people.list) expect(['resident', 'elder', 'student', 'child']).toContain(p.role);
  // Everyone in the mix gets a seat, not just the first in the list.
  expect(new Set(seated.map((p) => p.role)).size).toBeGreaterThan(2);
  const cooks = people.list.filter((p) => p.post?.sells);
  expect(cooks.length).toBeGreaterThan(5);
  for (const p of people.list) expect(p.look.pattern === 'apron').toBe(!!p.post?.sells);
});

test('clothes are shared out over a few draws, each piece in one of them', () => {
  const triangles = [900, 500, 400, 300, 30, 20, 0];
  const masks = Array.from({ length: 40 }, (_, i) => 1 | (1 << (1 + (i % 3))) | (i % 7 === 0 ? 1 << 4 : 0) | (i % 9 === 0 ? 1 << 6 : 0));
  const cost = (shares: number[]): number => shares.reduce((sum, pieces) => sum
    + triangles.reduce((n, t, bit) => n + ((pieces >>> bit) & 1) * t, 0) * masks.filter((m) => m & pieces).length, 0);
  const worn = cost(triangles.map((_, bit) => 1 << bit).filter((bit) => masks.some((m) => m & bit)));
  for (const draws of [1, 2, 3, 5]) {
    const shares = shareOut(masks, triangles, draws);
    expect(shares.length).toBeLessThanOrEqual(draws);
    // Nobody wears piece 5, and piece 6 has nothing to draw at this distance.
    expect(shares.reduce((a, b) => a | b, 0)).toBe(0b11111);
    expect(shares.reduce((a, b) => a + b, 0), 'no piece is drawn twice').toBe(0b11111);
  }
  expect(cost(shareOut(masks, triangles, 5))).toBeLessThan(worn * 1.05);
  expect(cost(shareOut(masks, triangles, 1))).toBeGreaterThan(worn * 1.4);
  expect(shareOut([], triangles, 3)).toEqual([]);
  expect(shareOut([(1 << 31) >>> 0], Array.from({ length: 32 }, () => 10), 2)).toEqual([2 ** 31]);
});

test('simpler versions of the nearest model keep every piece and use its corners', () => {
  const model = sculpt(0);
  const part = model.getAttribute('part');
  const pieces = (index: ArrayLike<number>): number => new Set(Array.from(index, (corner) => part.getW(corner))).size;
  const versions = model.userData.lighter as Uint16Array[];
  expect(versions).toHaveLength(LIGHTER.length);
  let before = model.index!.count;
  for (const index of versions) {
    expect(index.length).toBeLessThan(before * 0.85);
    expect(pieces(index)).toBe(pieces(model.index!.array));
    before = index.length;
  }
});

test('where a path just stops, people stay a while in plain view and leave out of sight', () => {
  for (const [ahead, heading] of [[true, 0], [false, Math.PI]] as const) {
    const people = new People(flat());
    people.addTile(streets());
    // The second path stops 30 m north of the rider.
    const here = rider(o.x + 120, o.z + 60, heading);
    for (let k = 0; k < 20; k++) people.update(0.1, here, 0);
    const p = people.list.find((q) => q.path && q.look.legs === 'walk')!;
    const path = p.path!.from.paths.concat(p.path!.to.paths).find((q) => Math.min(...[q.from, q.to].map((j) => j.z)) < o.z + 31)!;
    const way = path.to.z < path.from.z ? 1 : -1;
    Object.assign(p, { path, way, at: way > 0 ? path.length - 2 : 2, x: o.x + 120, z: o.z + 32, soundX: NaN, rest: 0 });
    let rested = 0;
    for (let k = 0; k < 30 * 25; k++) {
      people.update(1 / 30, here, 0);
      if (p.rest > 0) rested += 1 / 30;
    }
    expect(people.list.includes(p)).toBe(ahead);
    if (ahead) expect(rested).toBeGreaterThan(3.5);
    if (ahead) expect(p.z).toBeGreaterThan(o.z + 34);
  }
});

test('someone cut off from their company by a wall gets round it or goes on alone', () => {
  const wall: Blocker = { kind: 'wall', ax: o.x + 60, az: o.z + 101.6, bx: o.x + 90, bz: o.z + 101.6, bottom: 2.8, top: 6 };
  const people = new People(flat([wall]));
  people.addTile(streets());
  const here = rider(o.x + 75, o.z + 130);
  for (let k = 0; k < 20; k++) people.update(0.1, here, 0);
  const p = people.list.find((q) => q.with?.path && q.with.look.legs === 'walk')!;
  const lead = p.with!;
  const path = [...lead.path!.from.paths, ...lead.path!.to.paths].find((q) => Math.min(q.from.x, q.to.x) < o.x + 1)!;
  const way = path.to.x > path.from.x ? 1 : -1;
  Object.assign(lead, { path, way, at: way > 0 ? 70 : path.length - 70, x: o.x + 70, z: o.z + 100, soundX: NaN });
  Object.assign(p, { x: o.x + 72, z: o.z + 103, soundX: NaN });
  for (let k = 0; k < 30 * 40; k++) people.update(1 / 30, here, 0);
  if (p.gone) return;
  if (p.with) expect(Math.hypot(p.x - lead.x, p.z - lead.z)).toBeLessThan(2.5);
  else expect(p.path).not.toBeNull();
  expect(Math.hypot(p.x - o.x - 72, p.z - o.z - 103)).toBeGreaterThan(5);
});
