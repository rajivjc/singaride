/** Station entrances: a glass hall with stairs and escalators going down, from data/transit/entrances.json. */
import { ShapeUtils, Vector2 } from 'three';
import { paint, type Paint, type V3 } from '../../src/modules/river/pen.ts';
import { lineColour } from '../../src/modules/transit/lines.ts';
import { inwards, lay, loop, ordered, type Edge } from './bridges.ts';
import { world, worldPoints, type P } from './ground.ts';
import type { Scene } from './scene.ts';
import { add, drawStairs, heading, length, lift } from './stairs.ts';

export interface Entrance {
  /** Start of the id of the mapped building it stands for. */
  id: string;
  /** Corners of the building, in SVY21. */
  ring: number[];
  /** Middle of the open side, the way out through it in SVY21, and how wide and deep the hall is from there. */
  door: P;
  way: P;
  wide: number;
  deep: number;
  /** The way down: metres back from the door, length and width. */
  stairs: [number, number, number];
  drop: number;
  style: 'box' | 'tall' | 'granite';
  name: string;
  exit: string;
  codes: string[];
}

const STEP_UP = 0.15;
/** How far the edge of the roof comes out before the door, within `half` metres to either side. Out is negative. */
function foremost(eaves: P[], door: P, into: P, half: number): number {
  const seen = eaves.map(([x, z]): P => [(x - door[0]) * into[0] + (z - door[1]) * into[1], (x - door[0]) * -into[1] + (z - door[1]) * into[0]]);
  let least = 0;
  seen.forEach(([u0, v0], i) => {
    const [u1, v1] = seen[(i + 1) % seen.length]!;
    for (let t = 0; t <= 1; t += 1 / 64) if (Math.abs(v0 + (v1 - v0) * t) <= half) least = Math.min(least, u0 + (u1 - u0) * t);
  });
  return least;
}

/** How much of the ceiling's thickness hangs into the passage at the foot of the stairs. */
const BEAM = 0.45;

const FLOOR = paint('#b3aea3', 'granite', 0.6);
const SKIRT = paint('#8d8980', 'granite', 0.3);
const TILES = paint('#d5d1c4');
const DEEP_FLOOR = paint('#a39e93');
const LIGHT = paint('#fff4dc', 'glow');
const CEILING = paint('#dcdad2');
const STEEL = paint('#9ea6a6', 'metal');
const BLACK = paint('#191b1c', 'rubber');
const YELLOW = paint('#d8a81e');
const ESCALATOR = paint('#5d6467', 'metal');
const PANE = paint('#a9c0c0', 'glass');
const BOARD = paint('#143d33');

interface Style {
  /** Floor to ceiling. */
  high: number;
  /** Thickness and overhang of the roof. */
  thick: number;
  over: number;
  roof: Paint;
  frame: Paint;
  gap: number;
  post: number;
}
const STYLES: Record<Entrance['style'], Style> = {
  box: { high: 3.9, thick: 0.24, over: 0.95, roof: paint('#dedcd3'), frame: paint('#d2d3cd'), gap: 2.1, post: 0.12 },
  tall: { high: 4.4, thick: 0.85, over: 0.35, roof: paint('#6f7779', 'metal'), frame: paint('#4a5355', 'metal'), gap: 1.45, post: 0.08 },
  granite: { high: 4.1, thick: 0.36, over: 0.7, roof: paint('#b9bab4'), frame: paint('#3f484b', 'metal'), gap: 2.4, post: 0.1 },
};

export function entrance(scene: Scene, e: Entrance): void {
  const { far, near, ground } = scene;
  const look = STYLES[e.style];
  const door = world(...e.door);
  /** Into the hall, and to the right of that. */
  const into: P = [-e.way[0], e.way[1]];
  const right: P = [-into[1], into[0]];
  const ring = ordered(worldPoints(e.ring));
  const floor = Math.max(...ring.map((p) => ground.height(...p)), ground.height(...add(door, into, -1))) + STEP_UP;
  const top = floor + look.high;
  const [lobby, run, wide] = e.stairs;
  const half = wide / 2;
  const at = (u: number, v: number, y: number): V3 => lift(add(add(door, into, u), right, v), floor + y);
  const flat = (u: number, v: number): P => add(add(door, into, u), right, v);
  const accent = paint(lineColour(e.codes[0] ?? ''));

  // The floor, with the way down cut out of it.
  const hole = [flat(lobby, -half), flat(lobby + run, -half), flat(lobby + run, half), flat(lobby, half)];
  const all = [...ring, ...hole];
  const vectors = (points: P[]): Vector2[] => points.map(([x, z]) => new Vector2(x, z));
  for (const t of ShapeUtils.triangulateShape(vectors(ring), [vectors(hole)])) {
    far.face(t.map((i) => lift(all[i!]!, floor)), FLOOR, lift(all[t[0]!]!, floor - 1));
  }
  scene.ride('plaza', ring.map((p) => lift(p, floor)), [hole.map((p) => lift(p, floor))]);
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    far.face([lift(a, floor - 0.7), lift(b, floor - 0.7), lift(b, floor), lift(a, floor)], SKIRT, lift(add(a, inwards(a, b), 1), floor - 0.3));
  });

  // Walls, apart from the open side.
  const open = Math.min(e.wide / 2 - 0.35, 4.4);
  const walls = cutDoor(ring, door, into, open);
  for (const [a, b] of walls) wall(scene, e.style, a, b, floor, look);
  /** The open side between its two posts. */
  for (const v of [-open, open]) {
    far.bar(at(0.05, v, 0), at(0.05, v, look.high), 0.2, 0.2, look.frame);
  }

  // The roof, and a lit ceiling below it.
  const edges: Edge[] = ring.map((a, i) => ({ a, b: ring[(i + 1) % ring.length]!, kind: 'wall', inner: 0, outer: -look.over }));
  const laid = lay(edges);
  const eaves = loop(laid.flatMap((s) => [s.oa, s.ob]));
  far.prism(eaves, top, top + look.thick, look.roof);
  far.prism(eaves, top - 0.02, top, CEILING, null, true);
  if (e.style === 'box') {
    // The slab looks thin because its edge steps back.
    far.prism(ring, top - 0.3, top, look.frame, null);
  }
  const lamps = Math.max(1, Math.round(e.wide / 2.6));
  for (let i = 0; i < lamps; i++) {
    const v = ((i + 0.5) / lamps - 0.5) * (e.wide - 0.6);
    far.face([at(0.6, v - 0.08, look.high - 0.04), at(e.deep - 0.8, v - 0.08, look.high - 0.04), at(e.deep - 0.8, v + 0.08, look.high - 0.04), at(0.6, v + 0.08, look.high - 0.04)], LIGHT, at(e.deep / 2, v, look.high + 1));
  }
  for (let u = 2; u < e.deep; u += 6) scene.lamps.push({ at: at(u, 0, look.high), radius: Math.min(4.5, 1.5 + e.wide / 3), strength: 1.5 });
  if (e.style === 'granite' && e.wide > 5) clerestory(scene, e, at, look);

  // The sign over the open side: a board that shows from far away, with the words on it close by.
  const board = Math.min(open * 2, 7.2);
  const [tall, y] = e.style === 'tall' ? [0.64, look.high + look.thick / 2] : [0.66, look.high - 0.42];
  const out = e.style === 'tall' ? foremost(eaves, flat(0, 0), into, board / 2) - 0.04 : -0.16;
  far.at(at(out, 0, 0), right, () => far.box(-board / 2, board / 2, y - tall / 2 - 0.04, y + tall / 2 + 0.04, 0, 0.14, BOARD));
  if (e.style !== 'tall') far.at(at(0, 0, 0), right, () => far.box(-open, open, look.high - 0.86, look.high, -0.12, 0.02, look.frame));
  const words = { height: tall, name: e.name, codes: e.codes, exit: e.exit };
  scene.signs.push({ at: at(out - 0.155, 0, y), yaw: Math.atan2(-into[0], -into[1]), width: board, kind: 'front', ...words });
  // The name again on long side walls, near the front.
  for (const [a, b] of walls) {
    const d = heading(a, b);
    if (length(a, b) < 9 || Math.abs(d[0] * into[0] + d[1] * into[1]) < 0.9) continue;
    const n = inwards(b, a);
    const ahead = d[0] * into[0] + d[1] * into[1] > 0;
    const p = add(ahead ? a : b, d, ahead ? 3.6 : -3.6);
    const sideOut = e.style === 'tall' ? look.over + 0.03 : 0.1;
    const q = add(p, n, sideOut);
    far.at(lift(q, floor), d, () => far.box(-2.5, 2.5, y - 0.31, y + 0.31, -0.03, 0.03, BOARD));
    scene.signs.push({ at: lift(add(q, n, 0.045), floor + y), yaw: Math.atan2(n[0], n[1]), width: 4.9, kind: 'side', ...words, height: 0.56 });
  }

  wayDown(scene, e, at, flat, floor, accent);

  // Yellow studs for people who can't see well: inside the door, and before the stairs.
  for (const [u, v0, v1] of [[0.45, -1.2, 1.2], [lobby - 1.95, -half, half]] as const) {
    near.face([at(u, v0, 0.012), at(u + 0.4, v0, 0.012), at(u + 0.4, v1, 0.012), at(u, v1, 0.012)], YELLOW, at(u, v0, -1));
  }
  // A lift stands at the back when there is room behind the stairs.
  const behind = e.deep - lobby - run;
  if (behind > 5 && e.wide > 4.6) {
    const u = lobby + run + Math.min(behind - 1.7, 4.4);
    far.at(at(u, 0, 0), into, () => {
      far.block(0, 0, 2.2, 2.4, 0, look.high, paint('#c9cbc6'), 'bottom');
      for (const s of [-1, 1]) {
        far.block(s * 1.12, 0, 0.05, 1.3, 0.02, 2.15, STEEL);
        far.block(s * 1.15, 0, 0.02, 0.03, 0.02, 2.15, BLACK);
      }
    });
    scene.solid([flat(u - 1.15, -1.2), flat(u + 1.15, -1.2), flat(u + 1.15, 1.2), flat(u - 1.15, 1.2)], floor - 0.5, top);
  }
}

/** The outline without the open side, as stretches of wall. */
function cutDoor(ring: P[], door: P, into: P, open: number): [P, P][] {
  const right: P = [-into[1], into[0]];
  const out: [P, P][] = [];
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    const d = heading(a, b);
    const long = length(a, b);
    const off = (p: P): number => (p[0] - door[0]) * into[0] + (p[1] - door[1]) * into[1];
    const side = (p: P): number => (p[0] - door[0]) * right[0] + (p[1] - door[1]) * right[1];
    if (Math.abs(d[0] * into[0] + d[1] * into[1]) > 0.35 || Math.abs((off(a) + off(b)) / 2) > 1.1) {
      if (long > 0.05) out.push([a, b]);
      return;
    }
    // Where the wall passes the two door posts.
    const [va, vb] = [side(a), side(b)];
    const cut = (v: number): number => Math.min(1, Math.max(0, (v - va) / (vb - va))) * long;
    const [s0, s1] = [cut(-open), cut(open)].sort((p, q) => p - q) as P;
    if (s0 > 0.05) out.push([a, add(a, d, s0)]);
    if (long - s1 > 0.05) out.push([add(a, d, s1), b]);
  });
  return out;
}

function wall(scene: Scene, style: Entrance['style'], a: P, b: P, floor: number, look: Style): void {
  const { far, near, glass } = scene;
  const long = length(a, b);
  const d = heading(a, b);
  const n = inwards(b, a);
  const { high, frame, gap, post } = look;
  const at = (s: number, o: number, y: number): V3 => lift(add(add(a, d, s), n, o), floor + y);
  const sill = style === 'granite' ? 0.95 : style === 'box' ? 0.18 : 0.08;
  const sole = style === 'granite' ? paint('#77766f', 'granite', 0.5) : paint('#8f8d86', 'granite', 0.3);
  far.at(lift(a, floor), d, () => far.box(0, long, -0.5, sill, style === 'granite' ? -0.18 : -0.08, style === 'granite' ? 0.1 : 0.08, sole, 'bottom'));
  glass.face([at(0, 0, sill), at(long, 0, sill), at(long, 0, high), at(0, 0, high)], PANE);
  const bays = Math.max(1, Math.round(long / gap));
  for (let i = 0; i <= bays; i++) {
    const s = Math.min(long - post / 2, Math.max(post / 2, (long * i) / bays));
    far.bar(at(s, 0, sill), at(s, 0, high), post, post, frame);
  }
  for (const y of style === 'tall' ? [sill, 2.7] : style === 'box' ? [sill, 2.5] : [sill, high - 0.7]) far.bar(at(0, 0, y), at(long, 0, y), 0.07, 0.07, frame);
  if (style === 'granite') {
    // Louvres below the roof, and a handrail along the stone.
    for (let k = 0; k < 5; k++) near.bar(at(0, 0.05, high - 0.62 + k * 0.13), at(long, 0.05, high - 0.62 + k * 0.13), 0.1, 0.025, frame);
    near.tube([at(0.2, 0.2, 0.82), at(long - 0.2, 0.2, 0.82)], 0.025, 6, STEEL);
    for (let s = 0.4; s < long; s += 1.6) near.bar(at(s, 0.1, 0.76), at(s, 0.2, 0.8), 0.025, 0.025, STEEL);
  }
  // A frosted stripe, so that nobody walks into the glass.
  near.bar(at(0, 0.012, sill + 0.55 + (style === 'granite' ? 0 : 0.5)), at(long, 0.012, sill + 0.55 + (style === 'granite' ? 0 : 0.5)), 0.004, 0.07, paint('#dfe6e4'));
  scene.wall(a, b, floor - 0.6, floor + high);
}

/** A raised middle with windows all round, as on the newest stations. */
function clerestory(scene: Scene, e: Entrance, at: (u: number, v: number, y: number) => V3, look: Style): void {
  const { far, glass } = scene;
  const [u0, u1] = [Math.min(2, e.deep * 0.15), e.deep - Math.min(2, e.deep * 0.15)];
  const h = e.wide / 2 - Math.min(1.6, e.wide * 0.2);
  const [y0, y1] = [look.high + look.thick, look.high + look.thick + 0.95];
  const corners: P[] = [[u0, -h], [u1, -h], [u1, h], [u0, h]];
  corners.forEach(([u, v], i) => {
    const [p, q] = corners[(i + 1) % 4]!;
    glass.face([at(u, v, y0), at(p, q, y0), at(p, q, y1), at(u, v, y1)], PANE);
    const long = Math.hypot(p - u, q - v);
    const bays = Math.max(1, Math.round(long / 2.4));
    for (let k = 0; k < bays; k++) {
      const t = k / bays;
      far.bar(at(u + (p - u) * t, v + (q - v) * t, y0), at(u + (p - u) * t, v + (q - v) * t, y1), 0.1, 0.1, look.frame);
    }
  });
  const o = 0.55;
  const [a, b, c, d] = ([[u0 - o, -h - o], [u1 + o, -h - o], [u1 + o, h + o], [u0 - o, h + o]] as P[]).map(([u, v]): P => {
    const [x, , z] = at(u, v, 0);
    return [x, z];
  });
  const floor = at(0, 0, 0)[1];
  far.prism([a!, b!, c!, d!], floor + y1, floor + y1 + 0.2, look.roof, look.roof, true);
}

/** Stairs and escalators through the hole in the floor, into a lit passage. */
function wayDown(scene: Scene, e: Entrance, at: (u: number, v: number, y: number) => V3, flat: (u: number, v: number) => P, floor: number, accent: Paint): void {
  const { far, near, glass } = scene;
  const [lobby, run, wide] = e.stairs;
  const half = wide / 2;
  const foot = lobby + run;
  const end = foot + 5.5;
  const low = -e.drop;

  // The pit and the passage: walls with a stripe in the colour of the line.
  for (const v of [-half, half]) {
    far.face([at(lobby, v, low), at(foot, v, low), at(foot, v, 0), at(lobby, v, 0)], TILES);
    far.face([at(foot, v, low), at(end, v, low), at(end, v, -BEAM), at(foot, v, -BEAM)], TILES);
    const w = v - Math.sign(v) * 0.02;
    const y = (u: number): number => Math.max(low, -((u - lobby) / run) * e.drop) + 1.15;
    far.face([at(lobby + 0.4, w, y(lobby + 0.4) - 0.4), at(foot, w, y(foot) - 0.4), at(foot, w, y(foot)), at(lobby + 0.4, w, y(lobby + 0.4))], accent);
    far.face([at(foot, w, y(foot) - 0.4), at(end, w, y(foot) - 0.4), at(end, w, y(foot)), at(foot, w, y(foot))], accent);
  }
  far.face([at(lobby, -half, low), at(lobby, half, low), at(lobby, half, 0), at(lobby, -half, 0)], TILES);
  far.face([at(foot, -half, -BEAM), at(foot, half, -BEAM), at(foot, half, 0), at(foot, -half, 0)], CEILING);
  far.face([at(foot, -half, low), at(end, -half, low), at(end, half, low), at(foot, half, low)], DEEP_FLOOR);
  far.face([at(foot, -half, -BEAM), at(end, -half, -BEAM), at(end, half, -BEAM), at(foot, half, -BEAM)], CEILING);
  far.face([at(end, -half, low), at(end, half, low), at(end, half, -BEAM), at(end, -half, -BEAM)], paint('#cfc7b2'));
  far.face([at(end - 0.02, -half + 0.3, -BEAM - 0.5), at(end - 0.02, half - 0.3, -BEAM - 0.5), at(end - 0.02, half - 0.3, -BEAM - 1), at(end - 0.02, -half + 0.3, -BEAM - 1)], paint('#cfe0d4', 'glow'));
  for (const v of [-half * 0.5, half * 0.5]) far.face([at(foot + 0.3, v - 0.1, -BEAM - 0.02), at(end - 0.3, v - 0.1, -BEAM - 0.02), at(end - 0.3, v + 0.1, -BEAM - 0.02), at(foot + 0.3, v + 0.1, -BEAM - 0.02)], LIGHT);

  // Stairs in the middle and an escalator on each side, as far as the width goes.
  const lift1 = 1.24;
  const lanes: { v: number; wide: number; moving: boolean }[] = wide >= 5
    ? [{ v: -half + lift1 / 2, wide: lift1, moving: true }, { v: 0, wide: wide - lift1 * 2, moving: false }, { v: half - lift1 / 2, wide: lift1, moving: true }]
    : wide >= 3 ? [{ v: -half + lift1 / 2, wide: lift1, moving: true }, { v: lift1 / 2, wide: wide - lift1, moving: false }] : [{ v: 0, wide, moving: false }];
  for (const lane of lanes) {
    if (lane.moving) escalator(scene, at, lobby, foot, lane.v, e.drop);
    else {
      drawStairs(scene, [{ a: flat(lobby, lane.v), b: flat(foot, lane.v), ya: floor, yb: floor + low, width: lane.wide, open: [] }], () => -1000, { tread: paint('#b7b2a6'), sole: null, railings: false });
      const rail = lane.wide > 3 ? [-lane.wide / 2 + 0.12, 0, lane.wide / 2 - 0.12] : [-lane.wide / 2 + 0.12, lane.wide / 2 - 0.12];
      for (const v of rail) {
        far.tube([at(lobby - 0.3, lane.v + v, 0), at(lobby - 0.3, lane.v + v, 0.92), at(lobby, lane.v + v, 0.92), at(foot, lane.v + v, low + 0.92), at(foot + 0.3, lane.v + v, low + 0.92)], 0.026, 6, STEEL);
        for (let k = 1; k < 6; k++) near.bar(at(lobby + (run * k) / 6, lane.v + v, (low * k) / 6), at(lobby + (run * k) / 6, lane.v + v, (low * k) / 6 + 0.92), 0.035, 0.035, STEEL);
      }
    }
  }

  // Glass round the hole, from the posts at the stair head to the back.
  const head = lobby - 1.3;
  const guard: [P, P][] = [[[head, -half], [foot + 0.08, -half]], [[foot + 0.08, -half], [foot + 0.08, half]], [[foot + 0.08, half], [head, half]]];
  for (const [[u0, v0], [u1, v1]] of guard) {
    const s = (v: number): number => v + Math.sign(v) * 0.08;
    glass.face([at(u0, s(v0), 0.08), at(u1, s(v1), 0.08), at(u1, s(v1), 1.08), at(u0, s(v0), 1.08)], PANE);
    far.bar(at(u0, s(v0), 1.1), at(u1, s(v1), 1.1), 0.06, 0.05, STEEL, true);
    far.bar(at(u0, s(v0), 0.06), at(u1, s(v1), 0.06), 0.06, 0.12, STEEL, true);
    const long = Math.hypot(u1 - u0, v1 - v0);
    const n = Math.max(1, Math.round(long / 1.5));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      near.bar(at(u0 + (u1 - u0) * t, s(v0 + (v1 - v0) * t), 0), at(u0 + (u1 - u0) * t, s(v0 + (v1 - v0) * t), 1.1), 0.04, 0.04, STEEL);
    }
    scene.wall(flat(u0, s(v0)), flat(u1, s(v1)), floor - 0.4, floor + 1.25);
  }
  // Steel posts across the stair head keep trolleys and bikes off the stairs.
  const posts = Math.ceil(wide / 0.62) - 1;
  for (let i = 1; i <= posts; i++) {
    const v = -half + (wide * i) / (posts + 1);
    const [x, , z] = at(head, v, 0);
    near.turned(x, z, [[0.055, floor], [0.055, floor + 0.88], [0.03, floor + 0.93], [0, floor + 0.93]], 10, STEEL);
    near.turned(x, z, [[0.058, floor + 0.7], [0.058, floor + 0.78]], 10, YELLOW);
    scene.post(x, z, 0.06, floor - 0.3, floor + 1.2);
  }
}

function escalator(scene: Scene, at: (u: number, v: number, y: number) => V3, top: number, foot: number, v: number, drop: number): void {
  const { far, near, glass } = scene;
  const run = foot - top;
  const slope = (u: number): number => (u <= top ? 0 : u >= foot ? -drop : -((u - top) / run) * drop);
  const w = 0.42;
  far.face([at(top, v - w, -0.2), at(foot, v - w, -drop - 0.2), at(foot, v + w, -drop - 0.2), at(top, v + w, -0.2)], ESCALATOR, at((top + foot) / 2, v, -drop / 2 - 2));
  const n = Math.round(drop / 0.21);
  for (let i = 0; i < n; i++) {
    const [u0, u1] = [top + (run * i) / n, top + (run * (i + 1)) / n];
    const y = -(drop * (i + 1)) / n;
    const under = at((u0 + u1) / 2, v, y - 1);
    near.face([at(u0, v - w, y), at(u1 - 0.04, v - w, y), at(u1 - 0.04, v + w, y), at(u0, v + w, y)], ESCALATOR, under);
    near.face([at(u1 - 0.04, v - w, y), at(u1, v - w, y), at(u1, v + w, y), at(u1 - 0.04, v + w, y)], YELLOW, under);
    near.face([at(u1, v - w, y - drop / n), at(u1, v + w, y - drop / n), at(u1, v + w, y), at(u1, v - w, y)], paint('#474d50', 'metal'), at(u0, v, y));
  }
  // The comb plate, and the sides with their black handrails.
  near.face([at(top - 0.9, v - w, 0.015), at(top, v - w, 0.015), at(top, v + w, 0.015), at(top - 0.9, v + w, 0.015)], ESCALATOR, at(top, v, -1));
  for (const s of [-1, 1]) {
    const side = v + s * 0.52;
    const path = [top - 0.9, top, foot, foot + 0.9];
    for (let i = 0; i < 3; i++) {
      const [a, b] = [path[i]!, path[i + 1]!];
      far.face([at(a, side - s * 0.1, slope(a) - 0.2), at(b, side - s * 0.1, slope(b) - 0.2), at(b, side - s * 0.1, slope(b) + 0.22), at(a, side - s * 0.1, slope(a) + 0.22)], STEEL);
      far.face([at(a, side - s * 0.1, slope(a) + 0.22), at(b, side - s * 0.1, slope(b) + 0.22), at(b, side + s * 0.1, slope(b) + 0.22), at(a, side + s * 0.1, slope(a) + 0.22)], STEEL);
      far.face([at(a, side + s * 0.1, slope(a) - 0.2), at(b, side + s * 0.1, slope(b) - 0.2), at(b, side + s * 0.1, slope(b) + 0.22), at(a, side + s * 0.1, slope(a) + 0.22)], STEEL);
      glass.face([at(a, side, slope(a) + 0.22), at(b, side, slope(b) + 0.22), at(b, side, slope(b) + 0.92), at(a, side, slope(a) + 0.92)], PANE);
    }
    const a = top - 0.9;
    far.tube([at(a, side, 0.3), at(a - 0.2, side, 0.45), at(a - 0.24, side, 0.65), at(a - 0.14, side, 0.86), at(a + 0.05, side, 0.95), at(top, side, 0.95), at(foot, side, 0.95 - drop), at(foot + 0.9, side, 0.95 - drop)], 0.042, 6, BLACK);
  }
}
