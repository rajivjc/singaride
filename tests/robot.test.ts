import { describe, expect, it } from 'vitest';
import { surfaceId } from '../src/world/surfaces.ts';
import type { Tile } from '../src/world/tilefile.ts';
import { assemble } from '../tools/robot/city.ts';
import { backwards, planRoutes, ride } from '../tools/robot/ride.ts';
import { type Finding, compare, gather } from '../tools/robot/run.ts';
import { touch } from '../tools/robot/touch.ts';

const line = (id: string, ...points: number[]) => ({ id, kind: 'road', class: 'service', level: 0, width: 6, points });
const STREET = line('a', 20, 0, 128, 236, 0, 128);

/** Upright triangles from one point to another, facing both ways. */
function wall(ax: number, az: number, bx: number, bz: number, top: number, layer = 'buildings'): Partial<Tile> {
  return {
    layer,
    meshes: [{ material: 'wall', position: new Float32Array([ax, 0, az, bx, 0, bz, bx, top, bz, ax, top, az]), index: new Uint16Array([0, 1, 2, 0, 2, 3]) }],
  };
}
const stops = (ax: number, az: number, bx: number, bz: number): Partial<Tile> => ({
  layer: 'buildings', blockers: { walls: new Float32Array([ax, az, bx, bz, -1, 3]) },
});

/** A flat tile of road with a street across it, plus whatever is added. */
function town(...extras: Partial<Tile>[]) {
  const place = { tx: 117, ty: 116 };
  const ground: Tile = {
    layer: 'ground', ...place,
    ground: { height: new Float32Array(65 * 65), surface: new Uint8Array(65536).fill(surfaceId('road')) },
    meshes: [{ material: 'road', position: new Float32Array([0, 0, 0, 0, 0, 256, 256, 0, 256, 256, 0, 0]), index: new Uint16Array([0, 1, 2, 0, 2, 3]) }],
    data: { lines: [STREET] },
  };
  return assemble([ground, ...extras.map((e) => ({ layer: 'buildings', ...place, ...e }) as Tile)]);
}
const rideAll = (city: ReturnType<typeof town>) => planRoutes(city.lines).flatMap((r) => ride(city, r, 'there').troubles);
const whats = (city: ReturnType<typeof town>) => touch(city).spots.map((s) => s.what);

describe('planning', () => {
  it('joins pieces that meet, whichever way they were drawn', () => {
    const routes = planRoutes([line('a', 0, 0, 0, 50, 0, 0), line('b', 100, 0, 0, 50, 0, 0)]);
    expect(routes).toHaveLength(1);
    expect(routes[0]!.points.at(-1)).toMatchObject({ x: 100, s: 100 });
  });

  it('knows which line it is on when riding backwards', () => {
    const [route] = planRoutes([line('a', 0, 0, 0, 50, 0, 0), line('b', 50, 0, 0, 100, 0, 0)]);
    const back = backwards(route!);
    expect(back.points[0]).toMatchObject({ x: 100, s: 0 });
    expect(back.from.map((f) => f.line.id)).toEqual(['b', 'a']);
  });
});

describe('riding', () => {
  it('has no trouble on an open street', () => {
    expect(rideAll(town())).toEqual([]);
  });

  it('gets stuck at a wall across the street, and says which layer it is in', () => {
    const first = rideAll(town(stops(128, 60, 128, 200))).find((t) => t.what === 'stuck');
    expect(first).toBeDefined();
    expect(first).toMatchObject({ layer: 'buildings' });
    expect(Math.abs(first!.x - 128)).toBeLessThan(3);
  });

  it('goes round a post and calls it a snag or a knock', () => {
    const post: Partial<Tile> = { blockers: { circles: new Float32Array([128, 128, 0.2, -1, 3]) } };
    const found = rideAll(town(post)).map((t) => t.what);
    expect(found.length).toBeGreaterThan(0);
    expect(found).not.toContain('stuck');
  });

  it('backs up further each time, until it gets round a wall or out of a pocket', () => {
    const wide = [stops(128, 125, 128, 131)];
    const pocket = [stops(128, 127, 128, 129), stops(126, 127, 128, 127), stops(126, 129, 128, 129)];
    for (const walls of [wide, pocket]) {
      const found = rideAll(town(...walls)).map((t) => t.what);
      expect(found).toContain('snag');
      expect(found).not.toContain('stuck');
    }
  });

  it('goes round a row of parked cars when keeping left', () => {
    // Eight cars, 1 m apart, over the lane the robot keeps to when it keeps left.
    const cars = Array.from({ length: 8 }, (_, i) => 80 + i * 6);
    const row: Partial<Tile> = {
      layer: 'traffic',
      blockers: {
        points: new Float32Array(cars.flatMap((x) => [x, 125.2, x + 5, 125.2, x + 5, 127, x, 127])),
        starts: new Uint16Array(cars.map((_, i) => i * 4)),
        heights: new Float32Array(cars.flatMap(() => [-1, 1.5])),
      },
    };
    const city = town(row);
    const found = planRoutes(city.lines).flatMap((r) => ride(city, r, 'keeping left').troubles);
    expect(found).toEqual([]);
    // Down the middle, a car in the way is still a finding.
    const middle = town({ ...row, blockers: { ...row.blockers!, points: row.blockers!.points!.map((v, i) => (i % 2 ? v + 2 : v)) } });
    expect(rideAll(middle).length).toBeGreaterThan(0);
  });
});

describe('feeling around', () => {
  it('is happy with a wall that is drawn and stops the bike', () => {
    expect(whats(town(stops(100, 90, 150, 90), wall(100, 90, 150, 90, 3)))).toEqual([]);
  });

  it('finds a wall that is not drawn', () => {
    const { spots } = touch(town(stops(100, 90, 150, 90), wall(20, 20, 21, 20, 0.1)));
    expect(spots.every((s) => s.what === 'invisible')).toBe(true);
    expect(spots.reduce((a, s) => a + s.size, 0)).toBeCloseTo(50, 0);
  });

  it('allows shop windows set a little back from the wall that stops the bike', () => {
    // The ends are closed, so that the bike can't get in behind.
    const box = (back: number): Partial<Tile>[] => [
      stops(100, 90, 150, 90), wall(100, 90 + back, 150, 90 + back, 3),
      stops(100, 90, 100, 96), wall(100, 90, 100, 96, 3), stops(150, 90, 150, 96), wall(150, 90, 150, 96, 3),
      stops(100, 96, 150, 96), wall(100, 96, 150, 96, 3),
    ];
    expect(whats(town(...box(0.9)))).toEqual([]);
    expect(new Set(whats(town(...box(1.5))))).toEqual(new Set(['invisible']));
  });

  it('finds a wall drawn too low, and one the bike goes through', () => {
    expect(new Set(whats(town(stops(100, 90, 150, 90), wall(100, 90, 150, 90, 0.4))))).toEqual(new Set(['low']));
    expect(new Set(whats(town(wall(100, 90, 150, 90, 3))))).toEqual(new Set(['ghost']));
  });

  it('does not judge a layer that its module draws', () => {
    expect(whats(town({ ...stops(100, 90, 150, 90), layer: 'traffic' }))).toEqual([]);
    const deck = { surface: surfaceId('plaza'), position: new Float32Array([110, 0, 118, 110, 0, 138, 200, 3, 138, 200, 3, 118]), index: new Uint16Array([0, 1, 2, 0, 2, 3]) };
    expect(whats(town({ ...stops(100, 90, 150, 90), ...wall(20, 20, 21, 20, 0.1, 'flyer-helix') }))).toEqual([]);
    expect(whats(town({ decks: [deck], layer: 'flyer-helix' }))).not.toContain('floor');
    expect(whats(town({ decks: [deck], layer: 'bridges' }))).toContain('floor');
  });

  it('trusts a shelter placed as a copy, and steps that rise behind their foot', () => {
    const copy: Partial<Tile> = { ...stops(122, 90, 128, 90), instances: [{ model: 'shelter', transform: new Float32Array([125, 0, 91, 0, 1]) }] };
    expect(whats(town(copy))).toEqual([]);
    expect(whats(town(stops(100, 90, 150, 90), stops(100, 91, 150, 91), stops(100, 90, 100, 91), stops(150, 90, 150, 91),
      wall(100, 90, 150, 90, 0.4), wall(100, 91, 150, 91, 3), wall(100, 90, 100, 91, 3), wall(150, 90, 150, 91, 3)))).not.toContain('invisible');
  });

  it('finds missing ground, and a roof with nothing drawn under it', () => {
    const slab = (y: number, order: number[]): Partial<Tile> => ({
      meshes: [{ material: 'x', position: new Float32Array([90, y, 90, 90, y, 110, 110, y, 110, 110, y, 90]), index: new Uint16Array(order) }],
    });
    const roof = slab(6, [0, 1, 2, 0, 2, 3]);
    expect(whats(town(roof))).toContain('hollow');
    expect(whats(town({ ...roof, layer: 'street' }))).not.toContain('hollow');
    // The street's first point is inside, but the walls are shut.
    const shut = town(slab(6, [0, 1, 2, 0, 2, 3]), stops(90, 90, 110, 90), stops(110, 90, 110, 110), stops(110, 110, 90, 110), stops(90, 110, 90, 90));
    const [x, , z] = shut.lines[0]!.points as [number, number, number];
    shut.lines.push(line('inside', x + 80, 0, z - 28, x + 85, 0, z - 28));
    expect(whats(shut)).not.toContain('hollow');
    expect(whats(town(roof, slab(5.8, [2, 1, 0, 3, 2, 0])))).toEqual([]);

    const bare = town();
    bare.drawn.floorAt = (x) => (x < 100 ? null : 0);
    expect(whats(bare)).toContain('floor');
  });
});

describe('reports', () => {
  const at = (x: number, what = 'stuck'): Finding => ({ what, layer: 'ground', at: '', x, y: 0, z: 0, heading: 0, size: 1, detail: '' });

  it('counts one place once', () => {
    const troubles = rideAll(town(stops(128, 60, 128, 200)));
    expect(gather([...troubles, ...troubles]).filter((f) => f.what === 'stuck')).toHaveLength(1);
  });

  it('says what was fixed and what is new', () => {
    const { fixed, fresh } = compare([at(0), at(100)], [at(3), at(200)]);
    expect(fixed.map((f) => f.x)).toEqual([100]);
    expect(fresh.map((f) => f.x)).toEqual([200]);
  });
});
