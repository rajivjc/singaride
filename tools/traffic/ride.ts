/**
 * Runs traffic without a screen and looks for trouble: crashes, jams, red
 * lights, and vehicles that touch or trap a bike that rides among them.
 *
 *     node tools/traffic/ride.ts [minutes at each place] [names of places, with commas]
 */
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import type { Blocker, Rider, World } from '../../src/core/module.ts';
import { BikePhysics } from '../../src/modules/bike/physics.ts';
import { KINDS, type TrafficData } from '../../src/modules/traffic/catalogue.ts';
import { Network, type Path } from '../../src/modules/traffic/network.ts';
import { Traffic, overlap, randoms } from '../../src/modules/traffic/sim.ts';
import type { Vehicle } from '../../src/modules/traffic/vehicle.ts';
import { BlockerIndex } from '../../src/world/blockers.ts';
import { svy21ToWorld, tileOrigin, wgs84ToSvy21 } from '../../src/world/grid.ts';
import { GroundIndex } from '../../src/world/ground.ts';
import { unpackTile, type Tile } from '../../src/world/tilefile.ts';

const TILES = join(import.meta.dirname, '../../public/tiles');
const load = async (layer: string): Promise<Tile[]> => {
  const files = (await readdir(join(TILES, layer))).filter((f) => f.endsWith('.tile'));
  return Promise.all(files.map(async (f) => unpackTile(new Uint8Array(await readFile(join(TILES, layer, f))).buffer)));
};
const [lanes, streets, grounds, houses] = await Promise.all(['traffic', 'street', 'ground', 'buildings'].map(load)) as [Tile[], Tile[], Tile[], Tile[]];
const net = new Network();
for (const t of lanes) net.addLanes(t);
for (const t of streets) net.addStreet(t);
const ground = new GroundIndex();
const still = new BlockerIndex();
for (const t of [...grounds, ...lanes, ...streets, ...houses]) {
  ground.add(t);
  still.add(t);
}

const ends = [...net.paths.values()].filter((p) => !p.turn && p.next.some((n) => ['S', 'L', 'R'].includes(net.paths.get(n)?.turn ?? '')));
console.log(`${net.paths.size} paths; ${ends.filter((p) => p.head(p.stops.length - 1, net)).length} of ${ends.length} lanes into junctions have a light; `
  + `${[...net.paths.values()].reduce((n, p) => n + net.busStopsOn(p).length, 0)} bus stops`);

// Every parked vehicle must leave room for a bike to ride past on one side.
{
  const alone = { groundAt: (x: number, z: number, y: number) => ground.groundAt(x, z, y), blockersNear: (x: number, z: number, r: number) => still.near(x, z, r) as Blocker[] };
  const passes = (x: number, y: number, z: number, heading: number, length: number, off: number): boolean => {
    const [fx, fz] = [Math.sin(heading), -Math.cos(heading)];
    const bike = new BikePhysics(alone);
    const reach = length / 2 + 1.5;
    const from = { x: x - fx * reach - fz * off, z: z - fz * reach + fx * off };
    if (!bike.spawn(from.x, y, from.z, heading) || Math.hypot(bike.pose.x - from.x, bike.pose.z - from.z) > 0.3) return false;
    for (let t = 0; t < 8; t += 1 / 60) {
      bike.update(1 / 60, { steer: 0, pedal: bike.pose.speed < 3 ? 1 : 0, brake: 0, back: false, sprint: false });
      if ((bike.pose.x - from.x) * fx + (bike.pose.z - from.z) * fz > reach * 2) return true;
    }
    return false;
  };
  const shut: string[] = [];
  let parked = 0;
  for (const tile of lanes) {
    const o = tileOrigin(tile.tx, tile.ty);
    for (const [lx, y, lz, heading, kind] of ((tile.data ?? {}) as TrafficData).parked ?? []) {
      if (kind === 'bike') continue;
      parked++;
      const [x, z] = [lx + o.x, lz + o.z];
      const { length, width } = KINDS[kind];
      if (![1, -1].some((side) => [0.8, 1.2, 1.6].some((off) => passes(x, y, z, heading, length, side * (width / 2 + off))))) shut.push(`${kind} ${x.toFixed(1)},${z.toFixed(1)}`);
    }
  }
  console.log(`${parked} parked vehicles, ${shut.length} of them with no room to ride past${shut.length ? `: ${shut.join('; ')}` : ''}`);
}

const minutes = Number(process.argv[2] ?? 3);
const PLACES: Record<string, [number, number]> = {
  Bugis: [1.2985, 103.8553], 'City Hall': [1.2925, 103.8525], 'Raffles Place': [1.2838, 103.8515], Chinatown: [1.2835, 103.8445],
  'Marina Bay': [1.2828, 103.8585], 'Suntec': [1.2945, 103.8585], 'Kampong Glam': [1.302, 103.8595], 'Clarke Quay': [1.2905, 103.8455],
};
const chosen = process.argv[3]?.split(',') ?? Object.keys(PLACES);
const DT = 1 / 60;

/** Do two vehicles overlap by more than a little? */
const crash = (a: Vehicle, b: Vehicle): boolean => Math.abs(a.y - b.y) < 2 && overlap(a, a, b, -0.15);

for (const [name, [lat, lon]] of Object.entries(PLACES).filter(([k]) => chosen.includes(k))) {
  const { e, n } = wgs84ToSvy21(lat, lon);
  const start = svy21ToWorld(e, n);
  const random = randoms(7);
  // Leave nothing behind from the place before.
  for (const p of net.paths.values()) {
    p.users.length = 0;
    p.granted.clear();
  }
  const traffic = new Traffic(net, 11);
  const rider = { position: { x: start.x, y: 3, z: start.z }, heading: 0, speed: 0 } as unknown as Rider;
  const world: Pick<World, 'groundAt' | 'blockersNear'> = {
    groundAt: (x, z, y) => ground.groundAt(x, z, y),
    blockersNear: (x, z, r) => [...still.near(x, z, r), ...traffic.blockers(x, z, r)] as Blocker[],
  };
  const bike = new BikePhysics(world);
  // The rider follows a lane, a little left of its middle, as cyclists do.
  let lane: Path = [...net.paths.values()].filter((p) => !p.turn && p.k === 0 && p.length > 40 && p.rank < 7)
    .sort((a, b) => a.project(start.x, start.z).away - b.project(start.x, start.z).away)[0]!;
  const spot = lane.place(5, -0.8, { x: 0, y: 0, z: 0, heading: 0 });
  bike.spawn(spot.x, spot.y, spot.z, spot.heading);
  let [frames, speeds, slow, reds, shoved, trapped, longest, ridden, cost, count, resets] = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  const knocks = [0, 0, 0];
  let stillFor = 0;
  let backing = -1;
  let backed = 0;
  const crashes = new Map<string, number>();
  const stuck = new Map<Vehicle, number>();
  const was = new Map<Vehicle, { path: Path; s: number; heading: number }>();
  let spun = 0;
  for (let t = 0; t < minutes * 60; t += DT) {
    // Aim for a point ahead on the lane. Every so often stop dead in the road.
    const q = lane.project(bike.pose.x, bike.pose.z);
    if (q.s > lane.length - 3) {
      const options = lane.next.map((i) => net.paths.get(i)!).filter((p) => p && p.rank < 7);
      if (options.length) lane = options[Math.floor(random() * options.length)]!;
    }
    const ahead = lane.place(Math.min(lane.length + 4, q.s + 5), lane.turn ? -0.3 : -0.8, spot);
    let steer = Math.atan2(ahead.x - bike.pose.x, bike.pose.z - ahead.z) - bike.pose.heading;
    steer -= Math.round(steer / (2 * Math.PI)) * 2 * Math.PI;
    const resting = Math.floor(t / 20) % 3 === 2 && t % 20 < 9;
    const from = { x: bike.pose.x, z: bike.pose.z };
    const own = bike.pose.speed;
    rider.position.x = bike.pose.x; rider.position.y = bike.pose.y; rider.position.z = bike.pose.z;
    rider.heading = bike.pose.heading; rider.speed = bike.pose.speed;
    const before = performance.now();
    traffic.update(DT, rider, t);
    cost += performance.now() - before;
    bike.update(DT, { steer: Math.max(-1, Math.min(1, steer * 2.5)), pedal: resting || backing > 0 ? 0 : 1, brake: resting ? 1 : 0, back: backing > 0, sprint: false });
    if (bike.takeImpact() > 0.5) {
      const by = traffic.vehicles.find((v) => overlap({ x: bike.pose.x, z: bike.pose.z, heading: bike.pose.heading }, { length: 2.4, width: 1.2 }, v, 0.3));
      knocks[!by ? 0 : by.speed > 0.3 ? 2 : 1]!++;
      if (process.env['SHOW'] && by) console.log(name, `knock ${by.kind}@${by.path.id}${by.path.turn} v${by.speed.toFixed(1)} bike v${own.toFixed(1)} turned ${((by.heading - bike.pose.heading) * 57.3).toFixed(0)} at ${bike.pose.x.toFixed(0)},${bike.pose.z.toFixed(0)}`);
    }
    const step = Math.hypot(bike.pose.x - from.x, bike.pose.z - from.z);
    ridden += step;
    if (step > Math.abs(own) * DT + 0.12) shoved++;
    stillFor = !resting && step < 0.002 ? stillFor + DT : 0;
    longest = Math.max(longest, stillFor);
    // After standing for a while, which may just be a queue, the rider backs out.
    if (stillFor > 6 && backing < 0) [backing, backed] = [2.5, 0];
    if (backing > 0) {
      backing -= DT;
      backed += step;
      if (backing <= 0 && backed < 0.6) trapped++;
    } else if (stillFor === 0) backing = -1;
    if (stillFor > 9) {
      stillFor = 0;
      backing = -1;
      const p = lane.place(Math.min(lane.length - 2, q.s + 8), -0.8, spot);
      if (!traffic.vehicles.some((v) => Math.hypot(v.x - p.x, v.z - p.z) < 8)) { bike.spawn(p.x, p.y, p.z, p.heading); resets++; }
    }

    // Running a red light means the nose crosses the line after a full second of red.
    for (const v of traffic.vehicles) {
      const nose = v.s + v.length / 2;
      const old = was.get(v);
      if (old?.path === v.path) {
        v.path.stops.forEach((stop, i) => {
          if (v.path.turn || (i === v.path.stops.length - 1 && (!v.plan || v.plan.turn === 'M'))) return;
          if (old.s <= stop && nose > stop && net.light(v.path, i, t - 1) === 'red' && net.light(v.path, i, t) === 'red') {
            reds++;
            if (process.env['SHOW']) console.log(name, `red ${v.kind}@${v.path.id} stop ${i} of ${v.path.stops.length} v${v.speed.toFixed(1)} plan ${v.plan?.turn} ${v.grant ? 'granted' : ''} at ${v.x.toFixed(0)},${v.z.toFixed(0)}`);
          }
        });
      }
      if (old && v.away < 40) {
        // A long vehicle that turns without rolling sweeps its corners sideways through whatever is beside it.
        const turn = Math.abs(Math.atan2(Math.sin(v.heading - old.heading), Math.cos(v.heading - old.heading)));
        if (turn * v.length / 2 > 0.12 + v.speed * DT) {
          spun++;
          if (process.env['SHOW']) console.log(name, `spun ${v.kind}@${v.path.id}${v.path.turn} ${(turn * 57.3).toFixed(1)} degrees at v${v.speed.toFixed(1)} at ${v.x.toFixed(0)},${v.z.toFixed(0)}`);
        }
      }
      was.set(v, { path: v.path, s: nose, heading: v.heading });
    }
    frames++;
    count += traffic.vehicles.length;
    if (frames % 15) continue;
    for (const v of traffic.vehicles) {
      speeds += v.speed;
      if (v.speed < 0.3) slow++;
      if (v.waited > 70) stuck.set(v, v.waited);
      for (const u of traffic.vehicles) {
        if (u.picture * 1e4 + u.haste <= v.picture * 1e4 + v.haste || !crash(u, v)) continue;
        const key = `${u.path.turn || 'lane'}+${v.path.turn || 'lane'}`;
        crashes.set(key, (crashes.get(key) ?? 0) + 1);
        if (process.env['SHOW'] && Math.random() < 0.15) console.log(name, key, ...[u, v].map((w) => `${w.kind}@${w.path.id}/${w.path.k} s${w.s.toFixed(1)}/${w.path.length.toFixed(0)} o${w.offset.toFixed(1)} v${w.speed.toFixed(1)} w${w.path.width}`), `road ${u.path.road} ${v.path.road} at ${u.x.toFixed(0)},${u.z.toFixed(0)}`);
      }
    }
  }
  const seen = count / 15;
  console.log(`${name}: ${(count / frames).toFixed(0)} vehicles, mean ${((speeds / seen) * 3.6).toFixed(0)} km/h, ${((slow / seen) * 100).toFixed(0)}% waiting, over 70 s ${stuck.size}, red lights ${reds}, `
    + `overlaps ${((([...crashes.values()].reduce((a, b) => a + b, 0)) / seen) * 1000).toFixed(1)} per 1000 ${JSON.stringify(Object.fromEntries(crashes))} | bike ${ridden.toFixed(0)} m, ran into ${knocks[0]} fixed things, ${knocks[1]} waiting and ${knocks[2]} moving vehicles, shoved ${shoved}, turned on the spot ${spun}, longest stop ${longest.toFixed(0)} s, couldn't back out ${trapped} | ${(cost / frames).toFixed(2)} ms a frame`);
}
