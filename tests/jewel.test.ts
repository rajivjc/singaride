import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import type { World } from '../src/core/module.ts';
import { liftStops } from '../src/modules/jewel/lift.ts';
import { ARCHES, BEDS, BRIDGE, COLUMN, COLUMNS, DOORS, FLOOR, GARDEN, GROUND, HILL, HILLS, LEVELS, LINK, LINKS, PARK_WALK, POOL, SHOPS, TRACK, byDoor, inArch, locate, onOval, place, roofOver, type Point } from '../src/modules/jewel/layout.ts';
import { BikePhysics, NO_INPUT } from '../src/modules/bike/physics.ts';
import { BlockerIndex } from '../src/world/blockers.ts';
import { GroundIndex } from '../src/world/ground.ts';
import { unpackTile, type LayerIndex } from '../src/world/tilefile.ts';

const tiles = join(import.meta.dirname, '../public/tiles/jewel');
let world: World;

beforeAll(async () => {
  const ground = new GroundIndex();
  const blockers = new BlockerIndex();
  const { tiles: ids } = JSON.parse(await readFile(join(tiles, 'index.json'), 'utf8')) as LayerIndex;
  for (const id of ids) {
    const tile = await unpackTile(new Uint8Array(await readFile(join(tiles, `${id}.tile`))).buffer);
    ground.add(tile);
    blockers.add(tile);
  }
  world = {
    groundAt: (x: number, z: number, y: number) => ground.groundAt(x, z, y),
    blockersNear: (x: number, z: number, r: number) => blockers.near(x, z, r),
    status: () => 'ready',
    nearestGround: (x: number, z: number) => ({ x, z }),
  } as unknown as World;
});

/** Follows a line at an easy pace and says how much of it was ridden, and how high the bike ended up. */
function follow(line: Point[], y: number, pace = 3): { reached: number; y: number } {
  const bike = new BikePhysics(world);
  const [a, b] = [line[0]!, line[1]!];
  bike.spawn(a[0], y, a[1], Math.atan2(b[0] - a[0], -(b[1] - a[1])));
  let next = 1;
  for (let t = 0; t < 400 && next < line.length; t += 1 / 60) {
    const { x, z, heading, speed } = bike.pose;
    while (next < line.length && Math.hypot(line[next]![0] - x, line[next]![1] - z) < 1.6) next++;
    const goal = line[Math.min(next, line.length - 1)]!;
    let turn = Math.atan2(goal[0] - x, -(goal[1] - z)) - heading;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    bike.update(1 / 60, { ...NO_INPUT, steer: Math.max(-1, Math.min(1, turn * 2.5)), pedal: speed < pace ? 0.8 : 0 });
  }
  return { reached: next / line.length, y: bike.pose.y };
}

const round = (oval: readonly [number, number]): Point[] => Array.from({ length: 181 }, (_, i) => onOval(oval, (i / 180) * Math.PI * 2 + 0.05));

describe('riding in Jewel', () => {
  it('goes in and out by each door', () => {
    for (const d of DOORS) {
      const line = [3, 0, -4, -10, -20].map((out) => byDoor(d, out, 0));
      expect(follow(line, FLOOR).reached, `into the ${d.name} door`).toBe(1);
      expect(follow([...line].reverse(), FLOOR).reached, `out of the ${d.name} door`).toBe(1);
    }
  });

  it('stops the bike at the glass in the arches, beside the doors', () => {
    for (const d of ARCHES) {
      for (const side of [-13, -8, 8, 13]) {
        const [x, , z] = inArch(d, side, 0);
        const near = world.blockersNear(x, z, 0.2).some((b) => {
          if (b.kind !== 'wall' || b.top < FLOOR + 1.5) return false;
          const [ux, uz] = [b.bx - b.ax, b.bz - b.az];
          const s = Math.max(0, Math.min(1, ((x - b.ax) * ux + (z - b.az) * uz) / (ux * ux + uz * uz)));
          return Math.hypot(b.ax + ux * s - x, b.az + uz * s - z) < 0.1;
        });
        expect(near, `${d.name} arch, ${side} m to the side`).toBe(true);
      }
    }
  });

  it('goes all the way round the shops, the gallery and the park', () => {
    const walk = [(GARDEN[0] + SHOPS[0]) / 2 + 0.6, (GARDEN[1] + SHOPS[1]) / 2 + 0.6] as const;
    expect(follow(round(walk), FLOOR).reached).toBe(1);
    const upper = follow(round(walk), GROUND + LEVELS[2]);
    expect(upper.reached).toBe(1);
    expect(upper.y).toBeCloseTo(GROUND + LEVELS[2], 1);
    expect(follow(round(PARK_WALK), GROUND + LEVELS[4]).reached).toBe(1);
  });

  it('goes round the waterfall', () => {
    const r = POOL.radius + 2.2;
    const line = Array.from({ length: 41 }, (_, i): Point => [POOL.at[0] + Math.cos((i / 40) * Math.PI * 2) * r, POOL.at[1] + Math.sin((i / 40) * Math.PI * 2) * r]);
    expect(follow(line, FLOOR).reached).toBe(1);
  });

  it('crosses the bridge high over the garden, both ways', () => {
    const y = GROUND + LEVELS[4];
    const line = Array.from({ length: 23 }, (_, i) => place(-55 + i * 5, BRIDGE.across));
    for (const way of [line, [...line].reverse()]) {
      const there = follow(way, y);
      expect(there.reached).toBe(1);
      expect(there.y).toBeCloseTo(y, 1);
    }
  });

  it('rides from the gallery over each glass bridge and back', () => {
    for (const { line } of LINKS) {
      const way = line.slice(0, -1);
      const there = follow(way, LINK.y, 5);
      expect(there.reached).toBe(1);
      expect(there.y).toBeCloseTo(LINK.y, 1);
      expect(follow([...way].reverse(), LINK.y, 5).reached).toBe(1);
    }
  }, 20_000);

  it('climbs both hillsides to the gallery, and comes down again', () => {
    for (const { line } of HILLS) {
      const last = line.at(-1)!.p;
      const [u, v] = locate(last);
      const a = Math.atan2(v / GARDEN[1], u / GARDEN[0]);
      const path = [...line.slice(1, -2).map((s) => s.p), onOval([GARDEN[0] + 3, GARDEN[1] + 3], a - 0.05), onOval([GARDEN[0] + 5, GARDEN[1] + 5], a - 0.02)];
      const up = follow(path, FLOOR, 2.4);
      expect(up.reached).toBe(1);
      expect(up.y).toBeCloseTo(GROUND + HILL.top, 1);
      const down = follow([...path].reverse(), GROUND + HILL.top, 2.4);
      expect(down.reached).toBe(1);
      expect(down.y).toBeLessThan(FLOOR + 0.15);
    }
  }, 20_000);

  it('comes out of the lift where there is floor', () => {
    for (const { x, z, y, to } of liftStops()) {
      expect(world.groundAt(x, z, y)?.height).toBeCloseTo(y, 1);
      expect(world.groundAt(to.x, to.z, to.y)?.height).toBeCloseTo(to.y, 1);
    }
  });
});

describe('the shape of Jewel', () => {
  it('leaves room below the train for a rider on the hillsides', () => {
    for (const { line } of HILLS) {
      for (const { p, y } of line) if (Math.abs(locate(p)[1] - TRACK.across) < TRACK.half + 1) expect(GROUND + TRACK.top - TRACK.deep - y).toBeGreaterThan(2.1);
    }
  });

  it('keeps the beds clear of each other, the pool and the columns', () => {
    BEDS.forEach((bed, i) => {
      for (const other of BEDS.slice(i + 1)) expect(Math.hypot(bed.at[0] - other.at[0], bed.at[1] - other.at[1]) - bed.r - other.r).toBeGreaterThan(2.4);
      expect(Math.hypot(bed.at[0] - POOL.at[0], bed.at[1] - POOL.at[1]) - bed.r - POOL.radius).toBeGreaterThan(4);
      for (const { at } of COLUMNS) expect(Math.hypot(bed.at[0] - at[0], bed.at[1] - at[1]) - bed.r - COLUMN).toBeGreaterThan(2);
    });
  });

  it('has the park under the glass', () => {
    for (let i = 0; i < 24; i++) expect(roofOver(onOval([90, 65], (i / 24) * Math.PI * 2))).toBeGreaterThan(LEVELS[4] + 2.6);
  });
});
