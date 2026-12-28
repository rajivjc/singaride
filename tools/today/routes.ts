/**
 * Plans the way for every ride of the day along the streets and paths, and has the robot cyclist
 * ride it with the app's own bike. A ride that can't be ridden makes the command fail.
 *
 *     node tools/today/routes.ts          plans, rides and writes src/modules/today/routes.json
 *     node tools/today/routes.ts old-hill dates   the same for these rides only, the others stay as they are
 *     node tools/today/routes.ts --check  rides the ones that are written already
 *
 * Planning takes about five minutes, a check about one. Plan after changing a ride or a story, and use --check after the streets or buildings change.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { BikePhysics, NO_INPUT } from '../../src/modules/bike/physics.ts';
import { RIDES } from '../../src/modules/today/rides.ts';
import { FOUND, LEVEL, guide, turnTo, type DayRoute, type Leg } from '../../src/modules/today/guide.ts';
import { STORIES } from '../../src/modules/stories/list.ts';
import { ENOUGH, openWay } from '../../src/modules/screens/landing.ts';
import { svy21ToWorld, wgs84ToSvy21 } from '../../src/world/grid.ts';
import { readCity, where, type Line } from '../robot/city.ts';
import { ride, type Route } from '../robot/ride.ts';

const FILE = join(import.meta.dirname, '../../src/modules/today/routes.json');
/** Metres along the way from the start to the first spot. */
const RUN_UP = { from: 130, to: 330 };
/** Metres for a whole ride. Longer than this isn't a short one. */
const LONGEST = 3000;
/** A way this many times as long as the straight line feels wrong. */
const ROUNDABOUT = 2.6;
/** Metres around a spot in which the way may leave the paths. */
const OPEN = 45;
/** Metres. Points nearer than this to a straight line are left out. */
const PLAIN = 1.5;
/** How much longer a metre feels here than on a quiet path. */
const FEEL: Record<string, number> = {
  footway: 1, cycleway: 1, path: 1.1, pedestrian: 1, living_street: 1, residential: 1.1, service: 1.3, unclassified: 1.2, tertiary: 1.3,
  secondary: 1.5, primary: 1.7, unknown: 1.5, track: 1.5, trunk: 4,
};
const AGAINST_TRAFFIC = 1.5;
/** Metres to the nearest post or wall that leave room to steer badly. */
const ROOMY = 1.8;
/** How much longer a metre feels with none of that room. Each ride is planned with all of these, and the way that is easiest to steer is kept. */
const TIGHT = [1, 0.3, 3, 8];
/** Metres that a way may be longer for one time less against something. */
const WORTH = 40;

interface Node { x: number; y: number; z: number; to: { node: number; metres: number; cost: number; squeeze: number; line: Line }[] }

const city = await readCity(undefined, { pictures: false });
const nodes: Node[] = [];
const cells = new Map<string, number[]>();

function nodeAt(x: number, y: number, z: number): number {
  const [cx, cz] = [Math.floor(x), Math.floor(z)];
  for (let i = -1; i <= 1; i++) {
    for (let k = -1; k <= 1; k++) {
      for (const id of cells.get(`${cx + i},${cz + k}`) ?? []) {
        const n = nodes[id]!;
        if (Math.hypot(n.x - x, n.z - z) < 0.3 && Math.abs(n.y - y) < 1.2) return id;
      }
    }
  }
  const id = nodes.push({ x, y, z, to: [] }) - 1;
  const key = `${cx},${cz}`;
  cells.set(key, [...(cells.get(key) ?? []), id]);
  return id;
}

/** Whether a bike fits at a point of a line. Some paths run through buildings. */
const fits = (x: number, y: number, z: number): boolean => {
  const ground = city.world.groundAt(x, z, y + 0.5);
  return !!ground?.surface.rideable && Math.abs(ground.height - y) < 1 && !city.solidNear(x, z, ground.height, 0.35);
};

/** Metres to the nearest solid thing, up to `ROOMY`. */
const room = (x: number, y: number, z: number): number => city.solidNear(x, z, city.world.groundAt(x, z, y + 0.5)?.height ?? y, ROOMY)?.distance ?? ROOMY;

for (const line of city.lines) {
  const feel = FEEL[line.class];
  if (!feel || line.kind === 'steps') continue;
  const p = line.points;
  let last = nodeAt(p[0]!, p[1]!, p[2]!);
  for (let i = 3; i < p.length; i += 3) {
    const [ax, ay, az] = [p[i - 3]!, p[i - 2]!, p[i - 1]!];
    const long = Math.hypot(p[i]! - ax, p[i + 2]! - az);
    const parts = Math.max(1, Math.ceil(long / 4));
    for (let k = 1; k <= parts; k++) {
      const t = k / parts;
      const next = nodeAt(ax + (p[i]! - ax) * t, ay + (p[i + 1]! - ay) * t, az + (p[i + 2]! - az) * t);
      if (next === last) continue;
      const [a, b] = [nodes[last]!, nodes[next]!];
      const metres = Math.hypot(b.x - a.x, b.z - a.z);
      const free = [0, 0.25, 0.5, 0.75, 1].every((s) => fits(a.x + (b.x - a.x) * s, a.y + (b.y - a.y) * s, a.z + (b.z - a.z) * s));
      const squeeze = 1 - Math.max(0, Math.min(room(a.x, a.y, a.z), room((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2), room(b.x, b.y, b.z))) / ROOMY;
      const cost = metres * feel * (free ? 1 : 12);
      const oneway = (line as Line & { oneway?: boolean }).oneway;
      a.to.push({ node: next, metres, cost, squeeze, line });
      b.to.push({ node: last, metres, cost: cost * (oneway ? AGAINST_TRAFFIC : 1), squeeze, line });
      last = next;
    }
  }
}

interface Reach { cost: Float64Array; metres: Float64Array; from: Int32Array }

/** The easiest way from one node to all others. */
function reach(start: number, tight = TIGHT[0]!): Reach {
  const cost = new Float64Array(nodes.length).fill(Infinity);
  const metres = new Float64Array(nodes.length).fill(Infinity);
  const from = new Int32Array(nodes.length).fill(-1);
  const heap: [number, number][] = [[0, start]];
  cost[start] = metres[start] = 0;
  while (heap.length) {
    const [c, id] = heap[0]!;
    const end = heap.pop()!;
    if (heap.length) {
      let i = 0;
      for (;;) {
        let k = 2 * i + 1;
        if (k >= heap.length) break;
        if (k + 1 < heap.length && heap[k + 1]![0] < heap[k]![0]) k++;
        if (heap[k]![0] >= end[0]) break;
        heap[i] = heap[k]!;
        i = k;
      }
      heap[i] = end;
    }
    if (c > cost[id]!) continue;
    for (const { node, metres: m, cost: more, squeeze } of nodes[id]!.to) {
      const total = c + more * (1 + tight * squeeze);
      if (total >= cost[node]!) continue;
      cost[node] = total;
      metres[node] = metres[id]! + m;
      from[node] = id;
      let i = heap.push([total, node]) - 1;
      while (i > 0 && heap[(i - 1) >> 1]![0] > total) {
        heap[i] = heap[(i - 1) >> 1]!;
        i = (i - 1) >> 1;
      }
      heap[i] = [total, node];
    }
  }
  return { cost, metres, from };
}

const wayTo = (r: Reach, to: number): number[] => {
  const way = [to];
  while (r.from[way[0]!]! >= 0) way.unshift(r.from[way[0]!]!);
  return way;
};

/** Whether a bike can go straight from here to there, kerbs and all. */
function openBetween(x: number, y: number, z: number, to: Node): boolean {
  const steps = Math.ceil(Math.hypot(to.x - x, to.z - z) / 0.5);
  let height = y;
  for (let i = 0; i <= steps; i++) {
    const [px, pz] = [x + ((to.x - x) * i) / steps, z + ((to.z - z) * i) / steps];
    const ground = city.world.groundAt(px, pz, height);
    if (!ground?.surface.rideable || Math.abs(ground.height - height) > 0.35 || city.solidNear(px, pz, ground.height, 0.45)) return false;
    height = ground.height;
  }
  return Math.abs(height - to.y) < 0.5;
}

/** The nodes that hang together with most of an area. Areas may be apart from each other. */
const joined = ((): Set<number> => {
  const all = new Set<number>();
  const seen = new Set<number>();
  for (let i = 0; i < nodes.length; i++) {
    if (seen.has(i)) continue;
    const part = [i];
    seen.add(i);
    for (const id of part) for (const { node } of nodes[id]!.to) if (!seen.has(node)) {
      seen.add(node);
      part.push(node);
    }
    if (part.length > nodes.length / 10) for (const id of part) all.add(id);
  }
  return all;
})();

// Only the stories that a ride goes to. Others may stand in an area that no road joins to the rest, such as Sembawang.
const visited = new Set<string>(RIDES.flatMap(({ finds }) => finds));
const spots = new Map(STORIES.filter(({ id }) => visited.has(id)).map((s) => {
  const { e, n } = wgs84ToSvy21(s.lat, s.lon);
  const { x, z } = svy21ToWorld(e, n);
  const y = city.world.groundAt(x, z, s.y ?? -Infinity)!.height;
  // Onto the spot from any side that is open, across the road too.
  const node = nodes.push({ x, y, z, to: [] }) - 1;
  const link = (reach: number): void => {
    const spot = nodes[node]!;
    for (let i = 0; i < node; i++) {
      const p = nodes[i]!;
      const metres = Math.hypot(p.x - spot.x, p.z - spot.z);
      if (metres > reach || !joined.has(i) || !openBetween(spot.x, spot.y, spot.z, p)) continue;
      const line: Line = { id: 'open', kind: 'open', class: 'open', level: 0, width: 2, points: [] };
      spot.to.push({ node: i, metres, cost: metres * 1.6, squeeze: 0, line });
      p.to.push({ node, metres, cost: metres * 1.6, squeeze: 0, line });
    }
  };
  link(OPEN);
  // One can also be found from a path that passes above it, or from the street side of a planter.
  for (let away = 1; away < FOUND - 0.5 && !nodes[node]!.to.length; away += 0.5) {
    for (let turn = 0; turn < Math.PI * 2 && !nodes[node]!.to.length; turn += Math.PI / 8) {
      const [px, pz] = [x + Math.sin(turn) * away, z - Math.cos(turn) * away];
      for (const py of [y, y + LEVEL - 0.5]) {
        const ground = city.world.groundAt(px, pz, py);
        if (!ground?.surface.rideable || Math.abs(ground.height - y) > LEVEL - 0.3 || city.solidNear(px, pz, ground.height, 0.5)) continue;
        Object.assign(nodes[node]!, { x: px, y: ground.height, z: pz });
        link(OPEN / 2);
      }
    }
  }
  if (!nodes[node]!.to.length) throw new Error(`${s.id} is not beside a way`);
  return [s.id, { x, y, z, node}] as [string, { x: number; y: number; z: number; node: number }];
}));
const reached = new Map<string, Reach>();
function reachOf(id: string, tight: number): Reach {
  const key = `${id} ${tight}`;
  const r = reached.get(key) ?? reach(spots.get(id)!.node, tight);
  reached.set(key, r);
  return r;
}

/** Leaves out points that a straight line passes close by. */
function plainer(p: Node[]): Node[] {
  if (p.length < 3) return p;
  const [a, b] = [p[0]!, p.at(-1)!];
  const long = Math.hypot(b.x - a.x, b.z - a.z) || 1;
  let [worst, at] = [0, 0];
  p.forEach((q, i) => {
    const off = Math.max(Math.abs((q.x - a.x) * (b.z - a.z) - (q.z - a.z) * (b.x - a.x)) / long, long < 2 ? Math.hypot(q.x - a.x, q.z - a.z) : 0);
    if (off > worst) [worst, at] = [off, i];
  });
  const least = Math.min(...p.map((q) => room(q.x, q.y, q.z)));
  const clear = p.every((q) => {
    const t = Math.min(1, Math.max(0, ((q.x - a.x) * (b.x - a.x) + (q.z - a.z) * (b.z - a.z)) / long ** 2));
    return room(a.x + (b.x - a.x) * t, q.y, a.z + (b.z - a.z) * t) > least - 0.1;
  });
  return worst < 0.2 || (worst < PLAIN && clear) ? [a, b] : [...plainer(p.slice(0, at + 1)).slice(0, -1), ...plainer(p.slice(at))];
}

/** Metres to either side that the way may move from the middle of a path, to pass a post or a wall with room to spare. */
const ASIDE = 3;

/** The same way, moved away from what stands close to it. */
function roomier(way: Node[]): Node[] {
  const moved = [...way];
  for (let i = 1; i + 1 < way.length; i++) {
    const [p, before, after] = [way[i]!, moved[i - 1]!, way[i + 1]!];
    const long = Math.hypot(after.x - before.x, after.z - before.z);
    let most = room(p.x, p.y, p.z);
    if (most >= ROOMY || long < 0.1) continue;
    const [sx, sz] = [-(after.z - before.z) / long, (after.x - before.x) / long];
    for (let aside = -ASIDE; aside <= ASIDE; aside += 0.5) {
      const [x, z] = [p.x + sx * aside, p.z + sz * aside];
      const ground = city.world.groundAt(x, z, p.y + 0.5);
      if (!ground?.surface.rideable || Math.abs(ground.height - p.y) > 0.35) continue;
      const free = room(x, ground.height, z) - Math.abs(aside) * 0.1;
      const there = { x, y: ground.height, z, to: [] };
      if (free > most + 0.1 && openBetween(before.x, before.y, before.z, there) && openBetween(x, ground.height, z, after)) [most, moved[i]] = [free, there];
    }
  }
  return moved;
}

const tidy = (v: number): number => Math.round(v * 10) / 10;

/** Rides a leg point by point. Returns what went wrong. */
function tryOut(way: readonly { x: number; y: number; z: number }[]): string[] {
  const points: Route['points'] = [];
  for (const { x, y, z } of way) {
    const last = points.at(-1);
    const step = last ? Math.hypot(x - last.x, z - last.z) : 0;
    if (!last || step > 0.05) points.push({ x, y, z, s: (last?.s ?? 0) + step });
  }
  const line: Line = { id: 'today', kind: 'footpath', class: 'path', level: 0, width: 3, points: [] };
  if (points.length < 2) return ['there is no way'];
  const { troubles } = ride(city, { from: [{ at: 0, line }], points, deadStart: false, deadEnd: false }, 'there');
  return troubles.filter((t) => t.what !== 'snag' && t.what !== 'knock').map((t) => `${t.what} at ${where(t.x, t.z)}: ${t.cause}, ${t.layer}`);
}

function legOf(way: Node[]): Leg {
  let metres = 0;
  for (let i = 1; i < way.length; i++) metres += Math.hypot(way[i]!.x - way[i - 1]!.x, way[i]!.z - way[i - 1]!.z);
  return { metres: Math.round(metres), way: plainer(way).flatMap((p) => [tidy(p.x), tidy(p.z)]) };
}

function plan(id: string, finds: readonly string[], tight: number): { route: DayRoute; faults: string[] } {
  const [first, second, third] = finds.map((f) => spots.get(f)!) as [typeof spots extends Map<string, infer S> ? S : never, never, never];
  const back = reachOf(finds[0]!, tight);
  const straight = (second as typeof first);
  // Starts that lead on: the first spot lies between them and the second.
  const starts: { node: number; score: number }[] = [];
  nodes.forEach((n, i) => {
    const metres = back.metres[i]!;
    if (metres < RUN_UP.from || metres > RUN_UP.to || back.cost[i]! > metres * 2.2) return;
    if (!n.to.some(({ line }) => line.name) || metres > Math.max(150, Math.hypot(n.x - first.x, n.z - first.z) * ROUNDABOUT)) return;
    const onward = Math.hypot(n.x - straight.x, n.z - straight.z) - Math.hypot(first.x - straight.x, first.z - straight.z);
    starts.push({ node: i, score: onward - Math.abs(metres - 210) });
  });
  starts.sort((a, b) => b.score - a.score);
  const faults: string[] = [];
  const between = [[finds[0]!, second as typeof first], [finds[1]!, third as typeof first]] as const;
  const later = between.map(([from, to]) => roomier(wayTo(reachOf(from, tight), to.node).map((i) => nodes[i]!)));
  later.forEach((way, i) => faults.push(...tryOut(way).map((f) => `leg ${i + 2}, ${f}`)));
  let tried = 0;
  for (const { node } of starts) {
    if (tried++ > 400) break;
    const n = nodes[node]!;
    if (city.solidNear(n.x, n.z, n.y, 1.2)) continue;
    const way = roomier(wayTo(back, node).reverse().map((i) => nodes[i]!));
    const ahead = way.find((p) => Math.hypot(p.x - n.x, p.z - n.z) > 9)!;
    const heading = Math.atan2(ahead.x - n.x, -(ahead.z - n.z));
    const open = openWay(city.world, n.x, n.y, n.z, heading);
    if (open.free < ENOUGH || open.heading !== heading || tryOut(way).length) continue;
    const legs = [way, ...later].map(legOf);
    const metres = legs.reduce((sum, l) => sum + l.metres, 0);
    [first, second, third].forEach((to: typeof first, i, all) => {
      const from = i ? all[i - 1]! as typeof first : n;
      const straight = Math.hypot(to.x - from.x, to.z - from.z);
      if (legs[i]!.metres > Math.max(150, straight * ROUNDABOUT)) faults.push(`leg ${i + 1} is ${legs[i]!.metres} m for ${straight.toFixed(0)} m`);
    });
    if (metres > LONGEST) faults.push(`it is ${metres} m long`);
    const deck = city.world.groundAt(n.x, n.z, n.y)!.deck;
    return {
      faults,
      route: {
        start: { x: tidy(n.x), z: tidy(n.z), heading: Math.round(heading * 100) / 100, ...(deck && { y: tidy(n.y) }) },
        finds: [first, second, third].map(({ x, y, z }: typeof first) => ({ x: tidy(x), y: tidy(y), z: tidy(z) })),
        legs,
      },
    };
  }
  throw new Error(`${id}: no good start among ${starts.length}`);
}

const DT = 1 / 60;
/** Seconds between looks at the arrow, and without getting anywhere before backing up. */
const LOOK = 0.25;
const PATIENCE = 2.5;
/** Times against something in a whole ride. More than this is no fun. */
const MOST_BUMPS = 4;

/** People who only follow the arrow. `look` is seconds between looks, `slack` degrees that they let pass, `drift` how far they lean to one side. */
const RIDERS = {
  steady: { look: LOOK, slack: 0, drift: 0 },
  slowly: { look: 0.8, slack: 15, drift: 0 },
  'to the left': { look: 0.6, slack: 15, drift: -0.12 },
  'to the right': { look: 0.6, slack: 15, drift: 0.12 },
};

/** Times against something that someone who steers badly can put up with. More is only pointed out, because no way suits everyone. */
const ROUGH_BUMPS = 7;

/** Rides like someone who only follows the arrow: turns to it, slows down for that, and backs up from a wall. */
function followArrow({ start, finds, legs }: DayRoute, { look, slack, drift }: { look: number; slack: number; drift: number } = RIDERS.steady, stuck?: string[]): { faults: string[]; seconds: number; bumps: number } {
  const bike = new BikePhysics(city.world);
  if (!bike.spawn(start.x, start.y ?? city.world.groundAt(start.x, start.z, -Infinity)!.height, start.z, start.heading)) return { faults: ['no room at the start'], seconds: 0, bumps: 0 };
  let [seconds, bumps] = [0, 0];
  for (const [i, leg] of legs.entries()) {
    const spot = finds[i]!;
    const longest = seconds + 60 + leg.metres / 1.5;
    let [turn, looked, waited, backing] = [0, 0, 0, 0];
    let [again, caught] = [0, { x: Infinity, z: 0 }];
    let from = { x: bike.pose.x, z: bike.pose.z };
    while (Math.hypot(spot.x - bike.pose.x, spot.z - bike.pose.z) > FOUND || Math.abs(spot.y - bike.pose.y) > LEVEL) {
      const { x, z, heading, speed } = bike.pose;
      if (seconds > longest) return { faults: [`leg ${i + 1}, following the arrow ends at ${where(x, z)}`], seconds, bumps };
      seconds += DT;
      if ((looked -= DT) <= 0) {
        looked = look;
        turn = turnTo(guide(leg, x, z).heading, heading);
        if (turn > 180) turn -= 360;
        if (Math.abs(turn) <= slack) turn = 0;
      }
      if (Math.hypot(x - from.x, z - from.z) > 1) [from, waited] = [{ x, z }, 0];
      else if ((waited += DT) > PATIENCE) {
        bumps++;
        stuck?.push(`leg ${i + 1} at ${x.toFixed(0)},${z.toFixed(0)} ${city.solidNear(x, z, bike.pose.y, 1.5)?.layer ?? 'kerb'}`);
        // Caught in the same place again: further back, as anyone would.
        again = Math.hypot(x - caught.x, z - caught.z) < 4 ? again + 1 : 0;
        caught = { x, z };
        [waited, backing] = [0, 1.2 + (bumps % 3) * 0.6 + Math.min(again, 4) * 0.8];
      }
      const steer = Math.max(-1, Math.min(1, turn / 30 + drift));
      if (backing > 0) {
        backing -= DT;
        bike.update(DT, { ...NO_INPUT, back: true, steer: bumps % 2 ? 1 : -1 });
      } else bike.update(DT, { ...NO_INPUT, steer, pedal: speed < (Math.abs(turn) < 20 ? 6 : 2.5) ? 1 : 0, brake: speed > 4 && Math.abs(turn) > 30 ? 0.7 : 0 });
    }
  }
  return { faults: bumps > MOST_BUMPS ? [`${bumps} times against something by the arrow`] : [], seconds, bumps };
}

let wrong = 0;
if (process.argv.includes('--check')) {
  const routes = JSON.parse(await readFile(FILE, 'utf8')) as Record<string, DayRoute>;
  for (const { id } of RIDES) {
    const { start, finds, legs } = routes[id]!;
    let y = city.world.groundAt(start.x, start.z, start.y ?? -Infinity)!.height;
    const faults = legs.flatMap(({ way }, l) => {
      const points: { x: number; y: number; z: number }[] = [];
      for (let i = 0; i + 1 < way.length; i += 2) {
        const [x, z] = [way[i]!, way[i + 1]!];
        const last = points.at(-1);
        const steps = last ? Math.ceil(Math.hypot(x - last.x, z - last.z)) : 1;
        for (let k = 1; k <= steps; k++) {
          const [px, pz] = last ? [last.x + ((x - last.x) * k) / steps, last.z + ((z - last.z) * k) / steps] : [x, z];
          y = city.world.groundAt(px, pz, y)?.height ?? y;
          points.push({ x: px, y, z: pz });
        }
      }
      const off = Math.hypot(points.at(-1)!.x - finds[l]!.x, points.at(-1)!.z - finds[l]!.z);
      return [...tryOut(points), ...(off > FOUND - 0.5 || Math.abs(y - finds[l]!.y) > LEVEL ? [`ends ${off.toFixed(0)} m from the spot`] : [])].map((f) => `leg ${l + 1}, ${f}`);
    });
    const arrow = followArrow(routes[id]!);
    const rough = Object.entries(RIDERS).filter(([name]) => name !== 'steady').map(([name, rider]) => ({ name, stuck: [] as string[], rider }));
    for (const { stuck, rider } of rough) followArrow(routes[id]!, rider, stuck);
    faults.push(...arrow.faults);
    if (faults.length) wrong++;
    console.log(`${id}: ${arrow.seconds.toFixed(0)} s by the arrow, ${arrow.bumps} times against something`, ...faults.map((f) => `\n    ${f}`),
      ...rough.filter(({ stuck }) => stuck.length > ROUGH_BUMPS).map(({ name, stuck }) => `\n    worth a look: ${stuck.length} times for someone who steers ${name}, first ${stuck[0]}`));
  }
} else {
  const only = process.argv.slice(2);
  const unknown = only.filter((id) => !RIDES.some((r) => r.id === id));
  if (unknown.length) throw new Error(`There is no ride called ${unknown.join(' or ')}`);
  const routes: Record<string, DayRoute> = only.length ? JSON.parse(await readFile(FILE, 'utf8')) : {};
  for (const { id, finds } of RIDES.filter((r) => !only.length || only.includes(r.id))) {
    const plans = TIGHT.map((tight) => {
      const { route, faults } = plan(id, finds, tight);
      const bumps = Object.values(RIDERS).map((rider) => {
        const stuck: string[] = [];
        followArrow(route, rider, stuck);
        return Math.min(stuck.length, 25);
      });
      faults.push(...followArrow(route).faults);
      return { route, faults, bumps, tight, score: (faults.length ? 1e6 : 0) + bumps.reduce((a, b) => a + b, 0) * WORTH + route.legs.reduce((sum, l) => sum + l.metres, 0) };
    }).sort((a, b) => a.score - b.score);
    const { route, faults } = plans[0]!;
    routes[id] = route;
    if (faults.length) wrong++;
    console.log(`${id}: ${route.legs.map((l) => l.metres).join(' + ')} m from ${where(route.start.x, route.start.z)}`, ...faults.map((f) => `\n    ${f}`));
  }
  await writeFile(FILE, `{\n${Object.entries(routes).map(([id, r]) => `  "${id}": ${JSON.stringify(r)}`).join(',\n')}\n}\n`);
}
console.log(`${RIDES.length} rides, ${wrong} with something in the way.`);
process.exitCode = wrong ? 1 : 0;
