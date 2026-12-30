import { afterEach, describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { Bags, bagsOf, PAUSE } from '../src/modules/boost/bags.ts';
import { boost, LASTS } from '../src/modules/boost/boost.ts';
import { gapTo, NearMiss } from '../src/modules/boost/close.ts';
import { BikePhysics, NO_INPUT } from '../src/modules/bike/physics.ts';
import { TUNING } from '../src/modules/bike/tuning.ts';
import { SwingPhysics } from '../src/modules/swing/physics.ts';
import { Solid } from '../src/modules/swing/solid.ts';
import type { Tile } from '../src/world/tilefile.ts';
import { tileOrigin } from '../src/world/grid.ts';
import { world } from '../tools/bike-ground/world.ts';

const lane = (id: number, x: number, more = {}): object => ({ id, p: [x, 3, 200, x, 3, 100, x, 3, 40], next: [], turn: '', road: id, k: 0, n: 1, v: 12, w: 3.2, bus: 0, rank: 2, cross: [], stops: [], ...more });
const tile = (...paths: object[]): Tile => ({ layer: 'traffic', tx: 120, ty: 115, meshes: [], data: { paths } }) as unknown as Tile;
const o = tileOrigin(120, 115);

afterEach(() => {
  boost.rests = false;
  boost.stop();
});

describe('kopi along the streets', () => {
  it('hangs half-way along the lane at the kerb, at the same spot for everybody', () => {
    const [bag, ...others] = bagsOf(tile(lane(1, 50)));
    expect(others).toHaveLength(0);
    expect([bag!.x - o.x, bag!.y, bag!.z - o.z]).toEqual([50, 3, 120]);
    expect(bagsOf(tile(lane(1, 50), lane(2, 200)))).toEqual(bagsOf(tile(lane(2, 200), lane(1, 50))));
  });

  it('stays off expressways, inner lanes and junctions, and is never crowded', () => {
    expect(bagsOf(tile(lane(1, 50, { rank: 8 }), lane(2, 90, { k: 1 }), lane(3, 130, { turn: 'L' })))).toHaveLength(0);
    expect(bagsOf(tile(...Array.from({ length: 12 }, (_, i) => lane(i, i * 20)))).length).toBeLessThanOrEqual(2);
  });

  it('is taken by riding through, hangs there again later, and not at once after the tile was away', () => {
    const bags = new Bags();
    const only = tile(lane(1, 50));
    bags.add(only);
    const [x, z] = [o.x + 50, o.z + 120];
    expect(bags.take('bike', x, 3, z, 0)).toBe(false);
    expect(bags.take('bike', x + 8, 3, z, 6)).toBe(false);
    expect(bags.take('bike', x + 2, 3, z, 6)).toBe(true);
    expect(bags.take('bike', x, 3, z, 6)).toBe(false);
    bags.remove(120, 115);
    bags.add(only);
    expect([...bags.hanging('bike')]).toHaveLength(0);
    bags.now += 60;
    expect(bags.take('bike', x, 3, z, 6)).toBe(true);
  });

  it('puts three in a row over the middle of the street for the otter, at the height it swings at', () => {
    const bags = new Bags();
    bags.add(tile(lane(1, 50), lane(2, 60, { p: [60, 3, 40, 60, 3, 200] })));
    const [x, z] = [o.x + 55, o.z + 120];
    for (let i = 0; i < 600; i++) bags.follow(1 / 60, x, 80, z + 300);
    const row = [...bags.hanging('otter')];
    expect(row).toHaveLength(3);
    for (const bag of row) {
      expect(bag.x).toBeCloseTo(x);
      expect(bag.y).toBeCloseTo(80);
    }
    // Once the otter is close, they stay where they are.
    for (let i = 0; i < 600; i++) bags.follow(1 / 60, x, 40, z + 50);
    expect(row[0]!.y).toBeCloseTo(80);
    expect(bags.next(x, 80, z + 50, 0, -1)?.z).toBeCloseTo(z + 16);
    expect(bags.next(x, 80, z + 50, 0, 1)).toBeNull();
    expect(bags.take('otter', x + 8, 72, z + 16, 20)).toBe(true);
    expect(bags.take('otter', x + 12, 80, z, 20)).toBe(false);
    expect([...bags.hanging('otter')]).toHaveLength(2);
  });

  it('hangs along the mynah’s way in a chase, and over the streets again after it', () => {
    const bags = new Bags();
    bags.add(tile(lane(1, 50)));
    const way = [[0, 0], [400, 0], [400, 400], [0, 400]].map(([x, z]) => ({ x: x!, y: 40, z: z! }));
    bags.along(way);
    const rows = [...bags.hanging('otter')];
    expect(rows).toHaveLength(12 * 3);
    for (const { x, z } of rows) expect(Math.min(Math.abs(x), Math.abs(x - 400), Math.abs(z), Math.abs(z - 400))).toBeLessThan(0.01);
    // Never lower than the mynah's own line, which goes through no wall.
    for (let i = 0; i < 600; i++) bags.follow(1 / 60, 200, 10, 200);
    for (const { y } of rows) expect(y).toBeCloseTo(40);
    bags.along(null);
    expect([...bags.hanging('otter')]).toHaveLength(3);
  });

  it('gives the otter a pause between two rows', () => {
    const bags = new Bags();
    bags.add(tile(lane(1, 50), lane(2, 200)));
    expect([...bags.hanging('otter')]).toHaveLength(6);
    const [first] = bags.hanging('otter');
    expect(bags.take('otter', first!.x, first!.y, first!.z, 20)).toBe(true);
    // What is left of this row, and nothing else.
    expect([...bags.hanging('otter')].map(({ x }) => x)).toEqual([first!.x, first!.x]);
    expect([...bags.hanging('bike')]).toHaveLength(2);
    bags.now += PAUSE;
    expect([...bags.hanging('otter')]).toHaveLength(5);
  });

  it('lasts a few seconds, wears off gently and never adds up', () => {
    boost.start();
    boost.start();
    expect(boost.level).toBe(1);
    boost.update(LASTS - 0.5);
    expect(boost.level).toBeGreaterThan(0);
    expect(boost.level).toBeLessThan(1);
    boost.update(1);
    expect(boost.level).toBe(0);
  });

  it('is off in a mission, also what was left of it', () => {
    boost.start();
    boost.rests = true;
    expect(boost.level).toBe(0);
    boost.update(0.1);
    boost.start();
    boost.rests = false;
    expect(boost.level).toBe(0);
  });
});

describe('close to kopi', () => {
  const flat = { groundAt: () => ({ height: 0, surface: { name: 'road' } }) } as unknown as ConstructorParameters<typeof SwingPhysics>[0];
  /** Metres by which it is missed, 8 metres to the side of the way ahead. */
  const missed = (drawn: boolean, x = 0, wall = false): number => {
    const solid = new Solid();
    if (wall) solid.ray = (_x, _y, _z, _dx, dy, _dz, _reach, hit) => { hit.distance = 5; return dy > -0.9; };
    const physics = new SwingPhysics(flat, solid);
    physics.drop(0, 60, 0, 0);
    physics.velocity.set(0, 0, -25);
    const bag = { x: 8, y: 55, z: -50 };
    if (drawn) physics.lure = bag;
    let least = Infinity;
    for (let i = 0; i < 180; i++) {
      physics.update(1 / 60, { x, z: x ? -0.5 : 0, hold: false });
      least = Math.min(least, physics.position.distanceTo(new Vector3(bag.x, bag.y, bag.z)));
    }
    return least;
  };

  it('is drawn to it, but not past a wall and not against the stick', () => {
    expect(missed(true)).toBeLessThan(missed(false) - 4);
    expect(missed(true, -0.8)).toBeCloseTo(missed(false, -0.8), 0);
    expect(missed(true, 0, true)).toBeCloseTo(missed(false, 0, true));
  });
});

describe('near misses', () => {
  const LIMITS = { near: 0.7, clear: 1.6, fast: 7 };
  /** Gaps one after the other, a tenth of a second each. */
  const pass = (gaps: number[], speed = 9, touchedAt = -1): number => {
    const miss = new NearMiss(LIMITS);
    return gaps.filter((gap, i) => miss.update(0.1, gap, speed, i === touchedAt)).length;
  };
  const BY = [3, 1.5, 0.5, 0.3, 0.5, 1.2, 2, 3, 3, 3];

  it('counts once, when it is over', () => {
    expect(pass(BY)).toBe(1);
    expect(pass(BY.slice(0, 5))).toBe(0);
  });

  it('never counts a hit, before, during or right after', () => {
    for (let i = 0; i < 7; i++) expect(pass(BY, 9, i)).toBe(0);
  });

  it('does not count for whoever slides along a wall long after touching it', () => {
    expect(pass([3, 1, 0.4, 0, ...Array<number>(40).fill(0.2), 1, 2, 3, 3, 3, 3], 9, 3)).toBe(0);
  });

  it('wants speed, and closeness, and a pause between two', () => {
    expect(pass(BY, 4)).toBe(0);
    expect(pass([3, 1.5, 0.9, 1.5, 3, 3, 3])).toBe(0);
    expect(pass([...BY, ...BY])).toBe(1);
    expect(pass([...BY, ...Array<number>(50).fill(3), ...BY])).toBe(2);
  });

  it('gives some of the speed of a bag, and never more than one', () => {
    boost.start('near miss');
    const { left } = boost;
    expect(left).toBeGreaterThan(0);
    expect(left).toBeLessThan(LASTS);
    for (let i = 0; i < 5; i++) boost.start('near miss');
    expect(boost.left).toBe(LASTS);
  });

  it('sees buses and walls, but no lamps, kerbs or decks overhead', () => {
    const ring = { kind: 'ring' as const, points: new Float32Array([2, -5, 4, -5, 4, 5, 2, 5]), bottom: 3, top: 7 };
    expect(gapTo([ring], 0, 3, 0)).toBeCloseTo(2);
    expect(gapTo([{ ...ring, top: 3.9 }, { ...ring, bottom: 8, top: 9 }, { kind: 'circle', x: 1, z: 0, radius: 0.1, bottom: 3, top: 9 }], 0, 3, 0)).toBe(Infinity);
    expect(gapTo([{ kind: 'wall', ax: -5, az: 1, bx: 5, bz: 1, bottom: 3, top: 6 }], 0, 3, 0)).toBeCloseTo(1);
  });
});

describe('the bike with kopi', () => {
  const ride = (input: object, set: (bike: BikePhysics) => void = () => {}): number => {
    const bike = new BikePhysics(world);
    bike.spawn(-140, 3, 0, Math.PI / 2);
    for (let t = 0; t < 8; t += 1 / 60) bike.update(1 / 60, { ...NO_INPUT, pedal: 1 });
    bike.boost = 1;
    set(bike);
    for (let t = 0; t < 4; t += 1 / 60) bike.update(1 / 60, { ...NO_INPUT, ...input });
    return bike.pose.speed;
  };

  it('is much faster, but not faster than it can be downhill', () => {
    const speed = ride({ pedal: 1 });
    expect(speed * 3.6).toBeGreaterThan(50);
    expect(speed).toBeLessThanOrEqual(TUNING.maxSpeed);
  });

  it('slows down as ever for whoever brakes, lets go or has to walk', () => {
    expect(ride({ brake: 1 })).toBe(0);
    expect(ride({})).toBeLessThan(8);
    expect(ride({ pedal: 1 }, (bike) => { bike.pace = 1.4; })).toBeLessThan(1.5);
  });
});
