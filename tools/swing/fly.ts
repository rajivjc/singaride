import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { Missions } from '../../src/modules/swing/missions.ts';
import { Perches } from '../../src/modules/swing/perches.ts';
import { SwingPhysics } from '../../src/modules/swing/physics.ts';
import { Pilot } from '../../src/modules/swing/pilot.ts';
import type { Run } from '../../src/modules/swing/runs.ts';
import { Solid } from '../../src/modules/swing/solid.ts';
import { GroundIndex } from '../../src/world/ground.ts';
import { TILE_SIZE, tileOrigin } from '../../src/world/grid.ts';
import { raise } from '../../src/world/hills.ts';
import { unpackTile, type Tile } from '../../src/world/tilefile.ts';

export const ROOT = join(import.meta.dirname, '../..');
const TILES = join(ROOT, 'public/tiles');
/** Metres at both sides of the way that are swung through. */
const AROUND = 420;

export async function* tiles(layer: string, wanted: (x: number, z: number) => boolean): AsyncGenerator<Tile> {
  for (const file of await readdir(join(TILES, layer))) {
    if (!file.endsWith('.tile')) continue;
    const [tx, ty] = file.split('.')[0]!.split('_').map(Number) as [number, number];
    const o = tileOrigin(tx, ty);
    if (!wanted(o.x + TILE_SIZE / 2, o.z + TILE_SIZE / 2)) continue;
    yield raise(await unpackTile(new Uint8Array(await readFile(join(TILES, layer, file))).buffer));
  }
}

/** The city around a mission's way, and an otter in the air where it starts. */
export async function open(run: Run, around = AROUND): Promise<{ physics: SwingPhysics; solid: Solid; floor: (x: number, z: number) => number }> {
  const line = [run.from, ...(run.round ?? run.through)];
  const close = (x: number, z: number): boolean => line.slice(1).some((b, i) => {
    const a = line[i]!;
    const [dx, dz] = [b.x - a.x, b.z - a.z];
    const t = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(x - a.x - dx * t, z - a.z - dz * t) < around;
  });
  const [ground, solid, perches] = [new GroundIndex(), new Solid(), new Perches()];
  for (const layer of ['buildings', 'ground', 'river', 'trees']) {
    for await (const tile of tiles(layer, close)) {
      ground.add(tile);
      solid.add(tile);
      perches.add(tile);
    }
  }
  const physics = new SwingPhysics({ groundAt: (x, z, y) => ground.groundAt(x, z, y) }, solid, perches);
  const first = line[1]!;
  physics.drop(run.from.x, (ground.groundAt(run.from.x, run.from.z, -Infinity)?.height ?? 3) + 45, run.from.z, Math.atan2(first.x - run.from.x, run.from.z - first.z));
  return { physics, solid, floor: (x, z) => ground.groundAt(x, z, -Infinity)?.height ?? 0 };
}

/** Seconds from place to place, holding on all the way, and how much of a drink is left then. */
export async function fly(run: Run, longest = 900): Promise<{ seconds: number; left: number }> {
  const { physics, solid } = await open(run);
  const pilot = new Pilot(run.through.map(({ x, z }) => [x, z]), 60);
  let seconds = 0;
  let left = 0;
  const missions = new Missions({}, { say: () => {}, send: () => {}, cheer: () => {}, grab: () => {}, count: () => {}, over: () => {} });
  missions.begin(run);
  missions.time = 0;
  physics.onHappening = (what) => missions.happening(what, physics);
  for (; !pilot.done && seconds < longest; seconds += 1 / 60) {
    while (solid.prepare(physics.position.x, physics.position.z, 250) > 0);
    physics.update(1 / 60, pilot.steer(physics));
    if (missions.run) left = missions.full;
    missions.update(1 / 60, physics);
  }
  return { seconds, left };
}
