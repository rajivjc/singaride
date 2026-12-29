/**
 * Plans the streets that the bus takes in the otter's races, and swings every run the simplest way there
 * is, holding on and steering to where it goes, to see how long that takes.
 *
 *     node tools/swing/runs.ts            plans, swings and writes src/modules/swing/buses.json
 *     node tools/swing/runs.ts --routes   only plans
 *
 * Do it again after the lanes change or a run does, and look at the times in src/modules/swing/runs.ts.
 */
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Bus, type BusRoute } from '../../src/modules/swing/bus.ts';
import { Missions } from '../../src/modules/swing/missions.ts';
import { Perches } from '../../src/modules/swing/perches.ts';
import { SwingPhysics } from '../../src/modules/swing/physics.ts';
import { Pilot } from '../../src/modules/swing/pilot.ts';
import { RUNS, type Run } from '../../src/modules/swing/runs.ts';
import { Solid } from '../../src/modules/swing/solid.ts';
import { Network, type Path } from '../../src/modules/traffic/network.ts';
import { GroundIndex } from '../../src/world/ground.ts';
import { TILE_SIZE, tileOrigin } from '../../src/world/grid.ts';
import { raise } from '../../src/world/hills.ts';
import { unpackTile, type Tile } from '../../src/world/tilefile.ts';

const ROOT = join(import.meta.dirname, '../..');
const TILES = join(ROOT, 'public/tiles');
/** Metres from a place to the lane where the bus sets off or gets there. */
const NEAR = 160;
/** Metres. Points nearer than this to a straight line are left out. */
const PLAIN = 0.12;
/** Metres at both sides of the way that are swung through. */
const AROUND = 420;

type Point = [x: number, y: number, z: number];

async function* tiles(layer: string, wanted: (x: number, z: number) => boolean): AsyncGenerator<Tile> {
  for (const file of await readdir(join(TILES, layer))) {
    if (!file.endsWith('.tile')) continue;
    const [tx, ty] = file.split('.')[0]!.split('_').map(Number) as [number, number];
    const o = tileOrigin(tx, ty);
    if (!wanted(o.x + TILE_SIZE / 2, o.z + TILE_SIZE / 2)) continue;
    yield raise(await unpackTile(new Uint8Array(await readFile(join(TILES, layer, file))).buffer));
  }
}

/** The quickest way along the lanes. */
function quickest(net: Network, run: Run): Path[] {
  const to = run.through.at(-1)!;
  const cost = new Map<number, number>();
  const before = new Map<number, number>();
  const open: [number, number][] = [];
  const reach = (id: number, much: number, from?: number): void => {
    if (much >= (cost.get(id) ?? Infinity)) return;
    cost.set(id, much);
    if (from !== undefined) before.set(id, from);
    open.push([much, id]);
  };
  for (const path of net.paths.values()) {
    if (path.turn || path.k > 0 || path.length < 12) continue;
    const { away } = path.project(run.from.x, run.from.z);
    if (away < NEAR) reach(path.id, away * 0.15);
  }
  while (open.length) {
    open.sort((a, b) => b[0] - a[0]);
    const [much, id] = open.pop()!;
    if (much > cost.get(id)!) continue;
    const path = net.paths.get(id)!;
    if (!path.turn && path.k === 0 && path.project(to.x, to.z).away < NEAR) {
      const way = [path];
      for (let at = before.get(id); at !== undefined; at = before.get(at)) way.unshift(net.paths.get(at)!);
      return way;
    }
    for (const next of path.next) {
      const p = net.paths.get(next);
      if (p) reach(next, much + p.length / p.speed + (p.turn === 'M' ? 3 : p.turn && p.turn !== 'S' ? 4 : 0) + (p.k > 0 ? 0.5 : 0), id);
    }
  }
  throw new Error(`No way for the bus in ${run.id}`);
}

/** Without the points that a straight line passes anyway. */
function plain(line: Point[]): Point[] {
  if (line.length < 3) return line;
  const [a, b] = [line[0]!, line.at(-1)!];
  const long = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
  let [most, at] = [0, 0];
  line.forEach((p, i) => {
    const t = ((p[0] - a[0]) * (b[0] - a[0]) + (p[2] - a[2]) * (b[2] - a[2])) / long ** 2;
    const off = Math.hypot(p[0] - a[0] - (b[0] - a[0]) * t, p[2] - a[2] - (b[2] - a[2]) * t, (p[1] - a[1] - (b[1] - a[1]) * t));
    if (off > most) [most, at] = [off, i];
  });
  return most < PLAIN ? [a, b] : [...plain(line.slice(0, at + 1)).slice(0, -1), ...plain(line.slice(at))];
}

function routeOf(net: Network, run: Run): BusRoute {
  const way = quickest(net, run);
  const line: Point[] = [];
  const stops: number[] = [];
  const spot = { x: 0, y: 0, z: 0, heading: 0 };
  let metres = 0;
  way.forEach((path, i) => {
    const from = i ? 0 : Math.max(0, path.project(run.from.x, run.from.z).s);
    const to = i < way.length - 1 ? path.length : Math.max(from + 5, path.project(run.through.at(-1)!.x, run.through.at(-1)!.z).s);
    for (const s of net.busStopsOn(path)) if (s > from + 20 && s < to - 20) stops.push(Math.round(metres + s - from));
    for (let s = from; ; s = Math.min(to, s + 1.5)) {
      path.place(s, 0, spot);
      const last = line.at(-1);
      if (!last || Math.hypot(last[0] - spot.x, last[2] - spot.z) > 0.3) line.push([spot.x, spot.y, spot.z]);
      if (s >= to) break;
    }
    metres += to - from;
  });
  return { p: plain(line).flatMap((p) => p.map((v) => Math.round(v * 10))), stops };
}

/** Seconds from place to place, holding on all the way, and how much of a drink is left then. */
async function swing(run: Run): Promise<string> {
  const line = [run.from, ...run.through];
  const close = (x: number, z: number): boolean => line.slice(1).some((b, i) => {
    const a = line[i]!;
    const [dx, dz] = [b.x - a.x, b.z - a.z];
    const t = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(x - a.x - dx * t, z - a.z - dz * t) < AROUND;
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
  const first = run.through[0]!;
  physics.drop(run.from.x, (ground.groundAt(run.from.x, run.from.z, -Infinity)?.height ?? 3) + 45, run.from.z, Math.atan2(first.x - run.from.x, run.from.z - first.z));
  const pilot = new Pilot(run.through.map(({ x, z }) => [x, z]), 60);
  let seconds = 0;
  let left = 0;
  const missions = new Missions({}, { say: () => {}, send: () => {}, cheer: () => {}, count: () => {}, over: () => {} });
  missions.begin(run);
  missions.time = 0;
  physics.onHappening = (what) => missions.happening(what, physics);
  for (; !pilot.done && seconds < 900; seconds += 1 / 60) {
    while (solid.prepare(physics.position.x, physics.position.z, 250) > 0);
    physics.update(1 / 60, pilot.steer(physics));
    if (missions.run) left = missions.full;
    missions.update(1 / 60, physics);
  }
  return `${seconds.toFixed(0)} s${run.kind === 'spill' ? ` with ${Math.round(left * 100)}% left` : ''}`;
}

const net = new Network();
for await (const tile of tiles('traffic', () => true)) net.addLanes(tile);
for await (const tile of tiles('street', () => true)) net.addStreet(tile);
const routes: Record<string, BusRoute> = {};
for (const run of RUNS) {
  const metres = run.through.reduce((sum, b, i) => sum + Math.hypot(b.x - (run.through[i - 1] ?? run.from).x, b.z - (run.through[i - 1] ?? run.from).z), 0);
  let text = `${run.id.padEnd(10)} ${Math.round(metres)} m`;
  if (run.kind === 'bus') {
    const route = (routes[run.id] = routeOf(net, run));
    const bus = new Bus(route);
    text += `, bus ${Math.round(bus.length)} m with ${route.stops.length} stops in ${Math.round(bus.time())} s, ${route.p.length / 3} points`;
  }
  if (!process.argv.includes('--routes') && run.through.length) text += `, otter ${await swing(run)}`;
  console.log(`${text}, medals ${run.medals.join(' ')}`);
}
await writeFile(join(ROOT, 'src/modules/swing/buses.json'), `${JSON.stringify(routes)}\n`);
