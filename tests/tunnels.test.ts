import { readFile, readdir } from 'node:fs/promises';
import { beforeAll, describe, expect, it } from 'vitest';
import { BikePhysics, NO_INPUT } from '../src/modules/bike/physics.ts';
import { TUNING } from '../src/modules/bike/tuning.ts';
import { BlockerIndex } from '../src/world/blockers.ts';
import { svy21ToWorld } from '../src/world/grid.ts';
import { GroundIndex } from '../src/world/ground.ts';
import { raise } from '../src/world/hills.ts';
import { Solid, type Hit } from '../src/modules/swing/solid.ts';
import { unpackTile, type Tile } from '../src/world/tilefile.ts';
import { CROWN, DEEP, DOORS, OPENING, STRAIGHT, TILE, spot } from '../tools/tunnels/labrador.ts';

const TILES = new URL('../public/tiles/', import.meta.url);
const ground = new GroundIndex();
const blockers = new BlockerIndex();
const tiles = new Map<string, Tile>();

beforeAll(async () => {
  for (const layer of await readdir(TILES)) {
    const file = await readFile(new URL(`${layer}/${TILE.join('_')}.tile`, TILES)).catch(() => null);
    if (!file) continue;
    const tile = await raise(await unpackTile(new Uint8Array(file).buffer));
    tiles.set(layer, tile);
    ground.add(tile);
    blockers.add(tile);
  }
});

const at = (into: number, along: number): { x: number; z: number } => svy21ToWorld(...spot(into, along));

/** From the road before one door, round the bend and out of the other. */
function* wayThrough(): Generator<[number, number]> {
  const [a, b] = [DOORS[0].along, DOORS[1].along];
  const radius = (b - a) / 2;
  for (let s = -2; s < STRAIGHT; s += 0.1) yield [s, a];
  for (let t = 0; t < Math.PI; t += 0.05) yield [STRAIGHT + Math.sin(t) * radius, (a + b) / 2 - Math.cos(t) * radius];
  for (let s = STRAIGHT; s > -2; s -= 0.1) yield [s, b];
}

describe('The tunnel in Labrador Nature Reserve', () => {
  it('can be ridden through from one door to the other', () => {
    const start = at(-2, DOORS[0].along);
    let { height } = ground.groundAt(start.x, start.z, Infinity)!;
    let lowest = height;
    for (const [s, o] of wayThrough()) {
      const { x, z } = at(s, o);
      const hit = ground.groundAt(x, z, height)!;
      expect(hit.surface.rideable).toBe(true);
      expect(Math.abs(hit.height - height), `step ${s.toFixed(1)} m in`).toBeLessThan(0.08);
      height = hit.height;
      lowest = Math.min(lowest, height);
    }
    expect(lowest).toBeCloseTo(DEEP, 1);
  });

  it.each(['in by the first door', 'in by the second door'])('lets a bike through without a bump, %s', (which) => {
    const way = [...wayThrough()].map(([s, o]) => at(s, o));
    if (which.includes('second')) way.reverse();
    const bike = new BikePhysics({ groundAt: (x, z, y) => ground.groundAt(x, z, y), blockersNear: (x, z, r) => blockers.near(x, z, r) });
    const [from, to] = [way[0]!, way[10]!];
    expect(bike.spawn(from.x, 24, from.z, Math.atan2(to.x - from.x, from.z - to.z))).toBe(true);
    let next = 0;
    let hardest = 0;
    let frames = 0;
    for (; next < way.length - 1 && frames < 60 * 60; frames++) {
      while (next < way.length - 1 && Math.hypot(way[next]!.x - bike.pose.x, way[next]!.z - bike.pose.z) < 1.7) next++;
      const off = Math.atan2(way[next]!.x - bike.pose.x, bike.pose.z - way[next]!.z) - bike.pose.heading;
      const steer = Math.max(-1, Math.min(1, Math.atan2(Math.sin(off), Math.cos(off)) * 3));
      bike.pace = TUNING.walkingPace;
      bike.update(1 / 60, { ...NO_INPUT, steer, pedal: 1 });
      hardest = Math.max(hardest, bike.takeImpact());
    }
    expect(next, 'how far it got').toBe(way.length - 1);
    expect(hardest).toBeLessThan(0.5);
  });

  it('leaves the lawn above as it was, and rideable', () => {
    for (let s = OPENING.into[1] + 2.5; s < 25; s += 0.5) for (const { along } of DOORS) {
      const { x, z } = at(s, along);
      const hit = ground.groundAt(x, z, Infinity)!;
      expect(hit.height).toBeGreaterThan(DEEP + CROWN + 0.3);
    }
  });

  it('has a hole in the hill that nobody can fall into', () => {
    const { ground: land } = tiles.get('ground')!;
    expect(land!.openings).toHaveLength(1);
    // Solid from the lawn's height up, everywhere over the hole.
    for (let s = 0.3; s < 6.5; s += 0.5) for (let o = 0.3; o < 7.2; o += 0.3) {
      const { x, z } = at(s, o);
      expect(blockers.near(x, z, 0.01).some((b) => b.kind === 'ring' && b.top > 27.5 && b.bottom < 27), `${s}, ${o.toFixed(1)}`).toBe(true);
    }
  });

  it('has a roof over the hole that the otter can stand on', () => {
    const solid = new Solid();
    // The wall with the doors covers the front of it.
    for (const layer of ['buildings', 'tunnels']) solid.add(tiles.get(layer)!);
    const middle = at(3.5, 3.7);
    while (solid.prepare(middle.x, middle.z) > 0);
    const hit: Hit = { x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, distance: 0 };
    // Not exactly along a seam between two shapes, which a line without width can slip through.
    for (let s = 1.13; s < 6; s += 0.5) for (let o = 1.13; o < 7; o += 0.5) {
      const { x, z } = at(s, o);
      expect(solid.ray(x, 40, z, 0, -1, 0, 30, hit), `${s}, ${o}`).toBe(true);
      expect(hit.y, `${s}, ${o}`).toBeGreaterThan(DEEP + CROWN);
    }
  });
});
