/**
 * The robot cyclist. It rides with the app's own bike physics, steering along each
 * road and path the way a person would: slow for corners, back up and try to go
 * round when something is in the way, give up after a few tries.
 */
import { BikePhysics, NO_INPUT, type BikeInput } from '../../src/modules/bike/physics.ts';
import { TUNING as T } from '../../src/modules/bike/tuning.ts';
import { type City, type Line, hasGround } from './city.ts';

export type Pass = 'there' | 'back' | 'keeping left';

export interface Route {
  /** Line that each stretch came from, by the index of its first point. */
  from: { at: number; line: Line }[];
  points: { x: number; y: number; z: number; s: number }[];
  /** Whether the start and the end lead nowhere else, as at a door. */
  deadStart: boolean;
  deadEnd: boolean;
}

export interface Trouble {
  /**
   * stuck: could not get past. snag: got past after backing up. knock: hit something
   * while on the line. fall: dropped or jumped to another level. start: no room for a bike.
   */
  what: 'stuck' | 'snag' | 'knock' | 'fall' | 'start';
  x: number;
  y: number;
  z: number;
  heading: number;
  cause: string;
  layer: string;
  line: { id: string; kind: string; class: string; name?: string; level: number };
  pass: Pass;
}

const DT = 1 / 60;
/** A path that ends at a door ends inside the wall. */
const DOOR = 5;
const TRIES = 6;
/** Room to each side for the hands with a little to spare, and for the wheels alone. */
const ROOMY = T.armRadius + 0.1;
const TIGHT = T.bodyRadius + 0.1;
/** Ways round, in metres to the right, for when no clear one can be seen. */
const DETOURS = [1.3, -1.3, 2.6, -2.6, 0.7, -0.7];
const LOOK_FOR = [0.8, 1.3, 1.8, 2.3, 2.8, 3.3].flatMap((d) => [d, -d]);

/** Joins the pieces of road and path into long rides that cover each piece once. */
export function planRoutes(lines: Line[]): Route[] {
  const pieces = lines.filter((l) => l.kind !== 'steps' && l.points.length >= 6);
  const nodeOf = (l: Line, end: boolean): string => {
    const i = end ? l.points.length - 3 : 0;
    return `${Math.round(l.points[i]! * 4)},${Math.round(l.points[i + 2]! * 4)},${Math.round(l.points[i + 1]! / 2)}`;
  };
  const nodes = new Map<string, { line: Line; end: boolean }[]>();
  for (const line of pieces) {
    for (const end of [false, true]) {
      const key = nodeOf(line, end);
      nodes.set(key, [...(nodes.get(key) ?? []), { line, end }]);
    }
  }
  const used = new Set<Line>();
  const degree = (key: string): number => nodes.get(key)?.length ?? 0;
  const starts = [...pieces].sort((a, b) =>
    Number(degree(nodeOf(a, false)) !== 1) - Number(degree(nodeOf(b, false)) !== 1));
  const routes: Route[] = [];
  for (const first of starts) {
    if (used.has(first)) continue;
    const route: Route = { from: [], points: [], deadStart: degree(nodeOf(first, false)) === 1, deadEnd: false };
    let next: { line: Line; reversed: boolean } | null = { line: first, reversed: false };
    while (next) {
      const { line, reversed }: { line: Line; reversed: boolean } = next;
      used.add(line);
      route.from.push({ at: route.points.length, line });
      const p = line.points;
      for (let k = 0; k < p.length; k += 3) {
        const i = reversed ? p.length - 3 - k : k;
        const [x, y, z] = [p[i]!, p[i + 1]!, p[i + 2]!];
        const last = route.points.at(-1);
        const step = last ? Math.hypot(x - last.x, z - last.z) : 0;
        if (last && step < 0.05) continue;
        route.points.push({ x, y, z, s: (last?.s ?? 0) + step });
      }
      const key = nodeOf(line, !reversed);
      route.deadEnd = degree(key) === 1;
      const [a, b] = [route.points.at(-2), route.points.at(-1)];
      next = null;
      let straightest = 0; // no turns sharper than a right angle
      for (const { line: other, end } of a && b ? nodes.get(key)! : []) {
        if (used.has(other)) continue;
        const q = other.points;
        const [i, j] = end ? [q.length - 3, q.length - 6] : [0, 3];
        const [dx, dz] = [q[j]! - q[i]!, q[j + 2]! - q[i + 2]!];
        const along = (dx * (b!.x - a!.x) + dz * (b!.z - a!.z)) / (Math.hypot(dx, dz) * Math.hypot(b!.x - a!.x, b!.z - a!.z) || 1);
        if (along <= straightest) continue;
        straightest = along;
        next = { line: other, reversed: end };
      }
    }
    if (route.points.length > 1) routes.push(route);
  }
  return routes;
}

export function backwards(route: Route): Route {
  const length = route.points.at(-1)!.s;
  const n = route.points.length;
  const points = route.points.map((p) => ({ ...p, s: length - p.s })).reverse();
  const from = route.from.map(({ line }, i) => ({ line, at: Math.max(0, n - (route.from[i + 1]?.at ?? n)) })).reverse();
  return { from, points, deadStart: route.deadEnd, deadEnd: route.deadStart };
}

/** Where the route is after `s` metres. */
function pointAt(route: Route, s: number, offset = 0): { x: number; y: number; z: number; heading: number; index: number } {
  const p = route.points;
  let [lo, hi] = [0, p.length - 2];
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (p[mid]!.s <= s) lo = mid;
    else hi = mid - 1;
  }
  const [a, b] = [p[lo]!, p[lo + 1]!];
  const t = Math.min(1, Math.max(0, (s - a.s) / (b.s - a.s)));
  const heading = Math.atan2(b.x - a.x, -(b.z - a.z));
  return {
    x: a.x + (b.x - a.x) * t + Math.cos(heading) * offset,
    y: a.y + (b.y - a.y) * t,
    z: a.z + (b.z - a.z) * t + Math.sin(heading) * offset,
    heading,
    index: lo,
  };
}

const angle = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/** Rides one route and lists what went wrong. */
export function ride(city: City, route: Route, pass: Pass): { troubles: Trouble[]; ridden: number; skipped: number } {
  const bike = new BikePhysics(city.world);
  const length = route.points.at(-1)!.s;
  const troubles: Trouble[] = [];
  const lineAt = (index: number): Line => route.from.findLast((f) => f.at <= index + 1e-9)!.line;
  // On the left, as Singapore drives.
  const lane = (s: number): number => {
    if (pass !== 'keeping left') return 0;
    const { kind, width } = lineAt(pointAt(route, s).index);
    return kind === 'road' ? -width / 4 : 0;
  };
  /** Parked cars may stand here: on the left of a road, and where the map draws a footpath on the road itself. */
  const amongParked = (s: number): boolean => {
    if (pass === 'keeping left') return true;
    const { x, y, z, index } = pointAt(route, s);
    return lineAt(index).kind === 'footpath' && city.world.groundAt(x, z, y + 0.3)?.surface.name === 'road';
  };
  const note = (what: Trouble['what'], s: number, cause: { cause: string; layer: string }, at = bike.pose): void => {
    const { id, kind, class: cls, name, level } = lineAt(pointAt(route, s).index);
    troubles.push({ what, x: at.x, y: at.y, z: at.z, heading: at.heading, ...cause, line: { id, kind, class: cls, name, level }, pass });
  };
  const atDoor = (s: number): boolean =>
    (route.deadStart && s < DOOR) || (route.deadEnd && length - s < DOOR);
  const place = (s: number): boolean => {
    let p = pointAt(route, s, lane(s));
    // Not in the gap between two parked cars.
    if (amongParked(s) && blocked(s, p.y, 0, 'traffic')) {
      p = pointAt(route, s, lane(s) + (LOOK_FOR.find((d) => !blocked(s, p.y, d)) ?? 0));
    }
    if (!bike.spawn(p.x, p.y, p.z, p.heading)) return false;
    const { x, y, z } = bike.pose;
    return Math.hypot(x - p.x, z - p.z) < 1 && Math.abs(y - p.y) < 1;
  };

  let ridden = 0;
  let skipped = 0;
  let s = 0;
  while (s < length - 1.5) {
    if (!place(s)) {
      if (!atDoor(s) && !troubles.some((t) => t.what === 'start' && Math.hypot(t.x - pointAt(route, s).x, t.z - pointAt(route, s).z) < 12)) {
        const p = pointAt(route, s, lane(s));
        if (hasGround(city, p.x, p.z)) note('start', s, causeAt(city, p.x, p.y, p.z, p.heading), { ...bike.pose, ...p });
      }
      s += 3;
      skipped += 3;
      continue;
    }
    const began = s;
    s = follow();
    ridden += s - began;
    if (s >= length - 1.5) break;
    // Stuck. Carry on from the far side.
    s += 3;
    skipped += 3;
  }
  return { troubles, ridden, skipped };

  /** Rides until the end or until stuck. Returns how far along the route it got. */
  function follow(): number {
    let best = s;
    let since = 0;
    let tries = 0;
    let detour = 0;
    let detourUntil = 0;
    let looked = -1;
    let reversing = 0;
    let patience = 2;
    let first: { s: number; pose: typeof bike.pose; cause: { cause: string; layer: string } } | null = null;
    bike.takeImpact();
    for (;;) {
      const p = bike.pose;
      const mid = { x: p.x + Math.sin(p.heading) * T.wheelbase * 0.5, z: p.z - Math.cos(p.heading) * T.wheelbase * 0.5 };
      const now = project(mid.x, mid.z, best);
      if (now > best + 0.3) {
        best = now;
        since = 0;
      } else since += DT;
      if (best >= length - 1.5) return length;
      if (first && best > first.s + 6) {
        if (!atDoor(first.s)) note('snag', first.s, first.cause, first.pose);
        first = null;
        tries = 0;
        patience = 2;
      }
      if (tries === 0 && amongParked(best)) {
        // Parked cars belong at the kerb, so a rider there goes round them.
        if (best > looked + 0.25) {
          looked = best;
          if (!blocked(best, p.y, 0, 'traffic')) detour = 0;
          else if (!detour || blocked(best, p.y, detour)) detour = LOOK_FOR.find((d) => !blocked(best, p.y, d)) ?? detour;
        }
      } else if (detour && best > detourUntil) {
        // Stay out until what is in the way ends.
        if (blocked(best, p.y, 0, undefined, TIGHT)) detourUntil = best + 1;
        else detour = 0;
      }

      if (since > patience && reversing <= 0) {
        first ??= { s: best, pose: { ...p }, cause: causeAt(city, p.x, p.y, p.z, p.heading) };
        if (tries >= TRIES) {
          if (!atDoor(best)) note('stuck', first.s, first.cause, first.pose);
          return best;
        }
        // Look before turning, as a rider would.
        const roomy = LOOK_FOR.filter((d) => !blocked(best, p.y, d));
        const tight = LOOK_FOR.filter((d) => !roomy.includes(d) && !blocked(best, p.y, d, undefined, TIGHT));
        detour = [...roomy, ...tight, ...DETOURS][tries++]!;
        detourUntil = best + 5;
        // A wider way round needs a longer run-up, and so does another go.
        reversing = 0.6 + Math.abs(detour) * 0.5 + tries * 0.6;
        // It takes as long again to ride back to where it was.
        patience = 2 + reversing;
        since = 0;
      }

      const ahead = Math.min(6, Math.max(1.6, 1.1 + 0.45 * p.speed));
      const target = pointAt(route, Math.min(length, best + ahead), lane(best + ahead) + detour);
      let input: BikeInput;
      if (reversing > 0) {
        reversing -= DT;
        input = { ...NO_INPUT, back: true };
        since = 0;
      } else {
        const off = angle(Math.atan2(target.x - p.x, -(target.z - p.z)) - p.heading);
        const reach = Math.hypot(target.x - p.x, target.z - p.z);
        const v = Math.max(0.01, Math.abs(p.speed));
        const limit = Math.min(Math.tan(T.maxSteer) / T.wheelbase, T.maxYawRate / v, (T.maxLateralAccel * bike.surface.grip) / (v * v));
        const steer = Math.abs(off) > 1.5 ? Math.sign(off) : Math.max(-1, Math.min(1, (2 * Math.sin(off)) / reach / limit));
        const turn = bend(best, Math.max(4, (p.speed * p.speed) / 5)) + Math.abs(off) * 0.5;
        const wanted = tries > 0 ? 2.5 : turn < 0.25 ? 9 : Math.max(1.8, 2.6 / turn);
        input = p.speed > wanted + 0.3
          ? { ...NO_INPUT, steer, brake: 0.7 }
          : { ...NO_INPUT, steer, pedal: p.speed < wanted ? 1 : 0 };
      }
      const before = p.y;
      const flat = Math.hypot(p.x, p.z);
      bike.update(DT, input);
      if (Math.abs(p.y - before) > 0.35 + Math.abs(Math.hypot(p.x, p.z) - flat) * 0.5) {
        note('fall', best, { cause: `height goes from ${before.toFixed(1)} to ${p.y.toFixed(1)}`, layer: 'ground' });
      }
      const knock = bike.takeImpact();
      const line = pointAt(route, best, lane(best));
      const strayed = Math.abs((mid.x - line.x) * Math.cos(line.heading) + (mid.z - line.z) * Math.sin(line.heading));
      if (bike.airborne) {
        if (Math.abs(line.y - p.y) > 1.2 && troubles.at(-1)?.what !== 'fall') {
          note('fall', best, { cause: `${(line.y - p.y).toFixed(1)} m below the road`, layer: 'ground' });
        }
      } else if (knock > 1.2 && strayed < 0.4 && !first && !atDoor(best)) {
        note('knock', best, causeAt(city, p.x, p.y, p.z, p.heading));
      }
    }
  }

  /** Whether a bike this far to the side of its lane would hit something in the next few metres. */
  function blocked(from: number, y: number, aside: number, layer?: string, room = ROOMY): boolean {
    // A parked car is seen from further off, in time to steer out at full speed.
    const far = layer ? 9 : 5;
    for (let d = layer ? -1 : 0; d <= far && from + d <= length; d += 0.5) {
      const { x, z } = pointAt(route, from + d, lane(from + d) + aside);
      const hit = city.solidNear(x, z, y, room);
      if (hit && (!layer || hit.layer === layer)) return true;
      if (layer) continue;
      const ground = city.world.groundAt(x, z, y);
      if (!ground?.surface.rideable || Math.abs(ground.height - y) > 1) return true;
    }
    return false;
  }

  /** The place on the route nearest to the bike, looking only a little ahead. */
  function project(x: number, z: number, near: number): number {
    let [bestS, bestD] = [near, Infinity];
    for (let i = pointAt(route, Math.max(0, near - 1)).index; i + 1 < route.points.length; i++) {
      const [a, b] = [route.points[i]!, route.points[i + 1]!];
      if (a.s > near + 5) break;
      const t = Math.min(1, Math.max(0, ((x - a.x) * (b.x - a.x) + (z - a.z) * (b.z - a.z)) / (b.s - a.s) ** 2));
      const at = a.s + (b.s - a.s) * t;
      const d = Math.hypot(x - a.x - (b.x - a.x) * t, z - a.z - (b.z - a.z) * t);
      if (d < bestD - 0.01 && at <= near + 5) [bestS, bestD] = [at, d];
    }
    return bestS;
  }

  /** How sharply the route turns over the next few metres, in radians. */
  function bend(from: number, distance: number): number {
    const here = pointAt(route, from).heading;
    let most = 0;
    for (let i = pointAt(route, from).index + 1; i + 1 < route.points.length && route.points[i]!.s < from + distance; i++) {
      const [a, b] = [route.points[i]!, route.points[i + 1]!];
      most = Math.max(most, Math.abs(angle(Math.atan2(b.x - a.x, -(b.z - a.z)) - here)));
    }
    return most;
  }
}

/** Why a bike standing here cannot go forward. */
export function causeAt(city: City, x: number, y: number, z: number, heading: number): { cause: string; layer: string } {
  const at = (d: number): [number, number] => [x + Math.sin(heading) * d, z - Math.cos(heading) * d];
  let solid: ReturnType<City['solidNear']> = null;
  for (const d of [0, T.wheelbase / 2, T.wheelbase]) {
    const hit = city.solidNear(...at(d), y, T.bodyRadius + 0.25);
    if (hit && (!solid || hit.distance < solid.distance)) solid = hit;
  }
  if (solid) {
    const { kind, bottom, top } = solid.blocker;
    const name = { ring: 'solid shape', wall: 'wall or railing', circle: 'post or trunk' }[kind];
    return { cause: `${name} from ${bottom.toFixed(1)} to ${top.toFixed(1)} m`, layer: solid.layer };
  }
  for (const d of [T.wheelbase + 0.1, T.wheelbase + 0.4, 0]) {
    const [px, pz] = at(d);
    const hit = city.world.groundAt(px, pz, y);
    if (!hit) return { cause: hasGround(city, px, pz) ? 'hole in the ground' : 'edge of the map', layer: 'ground' };
    if (!hit.surface.rideable) return { cause: `${hit.surface.name} in the way`, layer: 'ground' };
    const rise = hit.height - y;
    if (rise > T.maxStepUp) return { cause: `step up of ${rise.toFixed(2)} m`, layer: 'ground' };
    if (rise < -T.maxDrop) return { cause: `drop of ${(-rise).toFixed(1)} m`, layer: 'ground' };
  }
  return { cause: 'nothing found', layer: 'ground' };
}
