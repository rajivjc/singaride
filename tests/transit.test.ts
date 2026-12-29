import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import type { World } from '../src/core/module.ts';
import { BikePhysics, NO_INPUT } from '../src/modules/bike/physics.ts';
import { layOut, type SignRow } from '../src/modules/transit/signs.ts';
import { BlockerIndex } from '../src/world/blockers.ts';
import { GroundIndex } from '../src/world/ground.ts';
import { unpackTile, type LayerIndex } from '../src/world/tilefile.ts';
import type { Plan } from '../tools/transit/bridges.ts';
import type { Entrance } from '../tools/transit/entrances.ts';
import { world as toWorld, worldPoints, type P } from '../tools/transit/ground.ts';

const root = join(import.meta.dirname, '..');
const FLOOR = 3.12;
const DECK = 8;
let world: World;
let plans: Plan[];
let entrances: Entrance[];

const json = async <T>(path: string): Promise<T> => JSON.parse(await readFile(join(root, path), 'utf8')) as T;
const towards = (a: P, b: P, metres: number): P => {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return [a[0] + ((b[0] - a[0]) / d) * metres, a[1] + ((b[1] - a[1]) / d) * metres];
};

beforeAll(async () => {
  const [ground, blockers] = [new GroundIndex(), new BlockerIndex()];
  for (const layer of ['ground', 'transit']) {
    const { tiles } = await json<LayerIndex>(`public/tiles/${layer}/index.json`);
    for (const id of tiles) {
      const tile = await unpackTile(new Uint8Array(await readFile(join(root, `public/tiles/${layer}/${id}.tile`))).buffer);
      ground.add(tile);
      blockers.add(tile);
    }
  }
  world = {
    groundAt: (x: number, z: number, y: number) => ground.groundAt(x, z, y),
    blockersNear: (x: number, z: number, r: number) => blockers.near(x, z, r),
  } as unknown as World;
  plans = (await json<(Plan & { hidden?: boolean })[]>('data/transit/plan.json')).filter((p) => !p.hidden); // the build draws no hidden ones
  entrances = await json('data/transit/entrances.json');
});

/** Rides along a line for a while and gives every place the bike was. */
function follow(path: P[], y: number, seconds = 40): { x: number; y: number; z: number }[] {
  const bike = new BikePhysics(world);
  const [a, b] = [path[0]!, path[1]!];
  if (!bike.spawn(a[0], y, a[1], Math.atan2(b[0] - a[0], a[1] - b[1]))) return [];
  const been = [];
  let next = 1;
  for (let t = 0; t < seconds && next < path.length; t += 1 / 60) {
    const { x, z, heading, speed } = bike.pose;
    const goal = path[next]!;
    if (Math.hypot(goal[0] - x, goal[1] - z) < 0.9) next++;
    const turn = Math.atan2(goal[0] - x, z - goal[1]) - heading;
    bike.update(1 / 60, { ...NO_INPUT, steer: Math.max(-1, Math.min(1, Math.atan2(Math.sin(turn), Math.cos(turn)) * 2.5)), pedal: speed < 2.5 ? 1 : 0, sprint: true });
    been.push({ x: bike.pose.x, y: bike.pose.y, z: bike.pose.z });
  }
  return been;
}

describe('overhead bridges', () => {
  it('can be climbed and left by their straight stairs', () => {
    const failed: string[] = [];
    let rides = 0;
    for (const plan of plans) {
      plan.stairs.forEach((stair, i) => {
        if (stair.path.length !== 4 || plan.height) return;
        const [top, foot] = worldPoints(stair.path) as [P, P];
        const way = [towards(foot, top, -2.5), towards(foot, top, 1), towards(top, foot, -0.4)];
        const [up, down] = [follow(way, FLOOR), follow([...way].reverse(), DECK)];
        rides++;
        if (!(Math.max(...up.map((p) => p.y)) > DECK - 0.6)) failed.push(`up ${plan.id} ${i}`);
        if (!(Math.abs((down.at(-1)?.y ?? 0) - FLOOR) < 0.5)) failed.push(`down ${plan.id} ${i}`);
      });
    }
    expect(rides).toBeGreaterThan(20);
    expect(failed).toEqual([]);
  }, 30_000); // two rides for every flight of stairs on the map

  it('lead down the long ramp into Fort Canning Park, and back up', () => {
    const ramp = plans.flatMap((p) => p.stairs).find((stair) => stair.ramp)!;
    const path = worldPoints(ramp.path);
    const down = follow([towards(path[0]!, path[1]!, 0.3), ...path.slice(1)], DECK);
    const up = follow([towards(path.at(-1)!, path.at(-2)!, -2), ...[...path].reverse()], FLOOR);
    expect(down.at(-1)!.y).toBeLessThan(FLOOR + 0.5);
    expect(up.at(-1)!.y).toBeGreaterThan(DECK - 0.5);
  });

  it('carry the bike over the road without a fall', () => {
    const plan = plans.find((p) => p.id === '30207_31645')!;
    const [a, b] = plan.stairs.map((s) => worldPoints(s.path)) as [P[], P[]];
    const ride = follow([towards(a[1]!, a[0]!, -2), a[1]!, a[0]!, towards(a[0]!, a[1]!, -1.5), towards(b[0]!, b[1]!, -1.5), b[0]!, b[1]!, towards(b[1]!, b[0]!, -2)], FLOOR, 90);
    expect(Math.max(...ride.map((p) => p.y))).toBeGreaterThan(DECK);
    expect(ride.at(-1)!.y).toBeCloseTo(FLOOR, 0);
    expect(Math.hypot(ride.at(-1)!.x - b[1]![0], ride.at(-1)!.z - b[1]![1])).toBeLessThan(3);
  });
});

describe('station entrances', () => {
  it('let the bike under the canopy but not down the stairs', () => {
    const failed: string[] = [];
    for (const e of entrances) {
      const [door, out]: [P, P] = [toWorld(...e.door), [e.way[0], -e.way[1]]];
      const ride = follow([[door[0] + out[0] * 3, door[1] + out[1] * 3], [door[0] - out[0] * 12, door[1] - out[1] * 12]], FLOOR, 12);
      const lowest = Math.min(...ride.map((p) => p.y));
      const deepest = Math.max(...ride.map((p) => (door[0] - p.x) * out[0] + (door[1] - p.z) * out[1]));
      if (lowest < FLOOR - 0.5 || deepest > e.stairs[0] + 0.6) failed.push(`${e.name} ${e.exit} ${lowest.toFixed(1)} ${deepest.toFixed(1)}`);
    }
    expect(entrances.length).toBeGreaterThan(50);
    expect(failed).toEqual([]);
  }, 30_000); // a ride down every entrance on the map

  it('have a plain name and a line code for their sign', () => {
    for (const e of entrances) {
      expect(e.name).toMatch(/^[A-Z][A-Za-z' -]+$/);
      expect(e.codes.length).toBeGreaterThan(0);
    }
  });

  it('share one picture between all signs of a tile, each facing its own way', () => {
    const sign = (name: string, yaw: number): SignRow => ({ at: [10, 6, 20], yaw, width: 6, height: 0.64, name, codes: ['CC4'], exit: 'A' });
    const { places, position, normal, uv, index } = layOut([sign('Bugis', 0), sign('Downtown', Math.PI / 2), sign('Bugis', Math.PI)]);
    expect(places.size).toBe(2);
    expect(index).toHaveLength(18);
    expect(normal.slice(0, 3)).toEqual([0, 0, 1]);
    expect(normal[12]).toBeCloseTo(1);
    // The left end, for someone reading it from the front.
    expect(position[0]).toBeLessThan(10);
    expect(position[12 + 2]).toBeGreaterThan(20);
    expect(uv.slice(0, 8)).toEqual(uv.slice(16, 24));
    expect(Math.min(...uv)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...uv)).toBeLessThanOrEqual(1);
  });
});
