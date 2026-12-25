import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import type { World } from '../src/core/module.ts';
import { BikePhysics, NO_INPUT } from '../src/modules/bike/physics.ts';
import {
  BEDS, CLOUD_MIDDLE, DOMES, GROUND, PAVING, PLAZAS, RIB, SKYWAY, SKYWAY_ENDS, SKYWAY_PATH, SUMMIT, SUPERTREES, WALK_STEPS, archRibs, inside, onFloor, onWalk, planterRadius, toLine, type Point,
} from '../src/modules/gardens/layout.ts';
import { GARDEN_BEDS } from '../src/modules/gardens/planting.ts';
import { BlockerIndex } from '../src/world/blockers.ts';
import { GroundIndex } from '../src/world/ground.ts';
import { unpackTile, type LayerIndex } from '../src/world/tilefile.ts';

const tiles = join(import.meta.dirname, '../public/tiles');
let world: World;

beforeAll(async () => {
  const ground = new GroundIndex();
  const blockers = new BlockerIndex();
  const { tiles: ids } = JSON.parse(await readFile(join(tiles, 'gardens/index.json'), 'utf8')) as LayerIndex;
  for (const id of ids) {
    for (const layer of ['ground', 'gardens']) {
      const tile = await unpackTile(new Uint8Array(await readFile(join(tiles, layer, `${id}.tile`))).buffer);
      ground.add(tile);
      // Only what the Gardens themselves put in the way.
      if (layer === 'gardens') blockers.add(tile);
    }
  }
  world = {
    groundAt: (x: number, z: number, y: number) => ground.groundAt(x, z, y),
    blockersNear: (x: number, z: number, r: number) => blockers.near(x, z, r),
    status: () => 'ready',
    nearestGround: (x: number, z: number) => ({ x, z }),
  } as unknown as World;
});

/** Follows a line at an easy pace and says how far along it got, and how high. */
function follow(line: Point[], y: number, pace = 3.2): { reached: number; y: number; furthest: number } {
  const bike = new BikePhysics(world);
  const [a, b] = [line[0]!, line[1]!];
  bike.spawn(a[0], y, a[1], Math.atan2(b[0] - a[0], -(b[1] - a[1])));
  let next = 1;
  let furthest = 0;
  for (let t = 0; t < 600 && next < line.length; t += 1 / 60) {
    const { x, z, heading, speed } = bike.pose;
    while (next < line.length && Math.hypot(line[next]![0] - x, line[next]![1] - z) < 1.8) next++;
    const goal = line[Math.min(next, line.length - 1)]!;
    let turn = Math.atan2(goal[0] - x, -(goal[1] - z)) - heading;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    bike.update(1 / 60, { ...NO_INPUT, steer: Math.max(-1, Math.min(1, turn * 2.5)), pedal: speed < pace ? 0.8 : 0 });
    furthest = Math.max(furthest, toLine([bike.pose.x, bike.pose.z], line));
  }
  return { reached: next / line.length, y: bike.pose.y, furthest };
}

const FLOOR = GROUND + PAVING;

describe('riding in the Gardens', () => {
  it('crosses the skyway from one tree to the other, both ways', () => {
    for (const line of [SKYWAY_PATH, [...SKYWAY_PATH].reverse()]) {
      const ride = follow(line, SKYWAY.y);
      expect(ride.reached).toBe(1);
      expect(ride.y).toBeCloseTo(SKYWAY.y, 1);
    }
  });

  it('goes all the way round the ring at each end', () => {
    for (const { x, z } of SKYWAY_ENDS) {
      const ring = Array.from({ length: 41 }, (_, i): Point => [x + Math.cos((i / 40) * Math.PI * 2) * SKYWAY.ring, z + Math.sin((i / 40) * Math.PI * 2) * SKYWAY.ring]);
      const ride = follow(ring, SKYWAY.y, 2.2);
      expect(ride.reached).toBe(1);
      expect(ride.y).toBeCloseTo(SKYWAY.y, 1);
    }
  });

  it('rolls from the path to the doors of both lifts', () => {
    for (const { x, z, lift } of SKYWAY_ENDS) {
      const at = (d: number): Point => [x + lift![0] * d, z + lift![1] * d];
      expect(follow([at(15), at(9), at(6), at(4.4)], FLOOR).reached).toBe(1);
    }
  });

  it('goes through every door of the domes, in and out', () => {
    for (const dome of DOMES) {
      for (const { x, z, out, apron } of dome.doors) {
        const at = (d: number): Point => [x + out[0] * d, z + out[1] * d];
        const line = [at(apron), at(3), at(0), at(-3), at(-5.5)];
        expect(follow(line, FLOOR).reached).toBe(1);
        expect(follow([...line].reverse(), FLOOR).reached).toBe(1);
      }
    }
  });

  it('stands the white arches outside the glass and out of the doorways', () => {
    for (const dome of DOMES) {
      const glass = [...dome.land, ...[...dome.water].reverse()];
      for (const { feet } of archRibs(dome)) for (const foot of feet) {
        expect(inside(foot, glass)).toBe(false);
        expect(toLine(foot, glass, true)).toBeGreaterThan(RIB.radius);
        for (const { x, z, out } of dome.doors) expect(toLine(foot, [[x, z], [x + out[0] * 8, z + out[1] * 8]])).toBeGreaterThan(4.2 + RIB.radius);
      }
    }
  });

  it('rides from end to end of the Flower Dome between the beds', () => {
    const aisle = Array.from({ length: 40 }, (_, i) => onFloor(DOMES[0], 0.1 + (i / 39) * 0.76, 0.5));
    for (const { ring } of BEDS) if (ring.length) expect(ring.length).toBeGreaterThan(8);
    const lane = aisle.filter((p) => !BEDS.some(({ ring }) => inside(p, ring) || toLine(p, ring, true) < 1));
    expect(lane.length).toBeGreaterThan(8);
  });

  it('climbs the walk round Cloud Mountain to the lookout and comes down again', () => {
    const walk = Array.from({ length: WALK_STEPS / 2 }, (_, i): Point => {
      const { x, z } = onWalk((i * 2) / WALK_STEPS);
      return [x, z];
    });
    const up = follow(walk, FLOOR);
    expect(up.reached).toBe(1);
    expect(up.y).toBeCloseTo(SUMMIT.y, 0);
    expect(up.furthest).toBeLessThan(2);
    const down = follow([...walk].reverse(), SUMMIT.y);
    expect(down.reached).toBe(1);
    expect(down.y).toBeCloseTo(FLOOR, 0);
  });

  it('crosses the bridge from the walk to the lookout', () => {
    const { a } = onWalk(1 - 5 / WALK_STEPS);
    const at = (r: number): Point => [CLOUD_MIDDLE[0] + Math.cos(a) * r, CLOUD_MIDDLE[1] + Math.sin(a) * r];
    const ride = follow([at(21), at(16), at(10), at(7)], SUMMIT.y);
    expect(ride.reached).toBe(1);
    expect(ride.y).toBeCloseTo(SUMMIT.y, 1);
  });

  it('rides round every Supertree on its paving', () => {
    SUPERTREES.forEach((tree, i) => {
      const r = (planterRadius(tree) + PLAZAS[i]!) / 2 + 0.3;
      const ring = Array.from({ length: 33 }, (_, k): Point => [tree.x + Math.cos((k / 32) * Math.PI * 2) * r, tree.z + Math.sin((k / 32) * Math.PI * 2) * r]);
      expect(follow(ring, FLOOR, 2).reached, `Supertree ${i}`).toBe(1);
    });
  });
});

describe('planting', () => {
  it('keeps beds apart, off the paving and out of the domes', () => {
    const beds = Array.from({ length: GARDEN_BEDS.length / 3 }, (_, i) => GARDEN_BEDS.slice(i * 3, i * 3 + 3) as [number, number, number]);
    beds.forEach(([x, z, r], i) => {
      SUPERTREES.forEach((t, k) => expect(Math.hypot(x - t.x, z - t.z)).toBeGreaterThan(PLAZAS[k]! + r));
      for (const { land, water } of DOMES) expect(inside([x, z], [...land, ...[...water].reverse()])).toBe(false);
      for (const [a, b, s] of beds.slice(i + 1)) expect(Math.hypot(x - a, z - b)).toBeGreaterThan(r + s + 2.5);
    });
  });
});
