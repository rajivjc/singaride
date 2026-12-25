/** Overhead bridges, from the decks and stairs in data/transit/plan.json. */
import { ShapeUtils, Vector2 } from 'three';
import { mix, paint, type Paint, type V3 } from '../../src/modules/river/pen.ts';
import { toSegment, world, worldPoints, type P } from './ground.ts';
import { within, type Outlines } from './outlines.ts';
import { chance, planting } from './planting.ts';
import type { Scene } from './scene.ts';
import { RAIL, add, drawStairs, heading, length, lift, parts, slopes, type Part } from './stairs.ts';

export interface Plan {
  id: string;
  roof: boolean;
  /** Corners of the deck, stairs left out, in SVY21. */
  deck: number[];
  /** The middle line of each flight of stairs from the top down. Corners are landings. A ramp has no steps. */
  stairs: { path: number[]; width: number; ramp?: boolean }[];
  /** [easting, northing] of the lift, then of a point its door looks towards. */
  lifts: [number, number, number, number][];
  /** Height of the deck above sea level, where the default is wrong. */
  height?: number;
  hidden?: boolean;
}

/** From the road to the top of a deck: 4.9 m free for traffic, and half a metre of concrete. */
const RISE = 5.42;
const DEEP = 0.52;
const TUBE = paint('#fff4dc', 'glow');
const TROUGH = { wide: 0.5, high: 0.44, soil: 0.34 };
const RAILING = 1.1;
const ROOF = 2.6;
/** Longest stretch without a column, where there is a place for one. */
const SPAN = 24;

const CONCRETE = [paint('#b0aca1', 'plaster'), paint('#bdb7a8', 'plaster'), paint('#a5a69f', 'plaster')];
const FLOOR = paint('#9a968c', 'plaster');
const SOIL = paint('#3b2e22');
const ROOFS = [paint('#8b9694'), paint('#5d7a70'), paint('#a9aca6'), paint('#74564a')];
const CEILING = paint('#c6c6bf');
const STEEL = paint('#7d8785', 'metal');
const FRAME = paint('#3f4a4c', 'metal');
const PANE = paint('#a9c0c0', 'glass');
const DARK = paint('#22292b', 'glass');

type EdgeKind = 'wall' | 'rail' | 'planter' | 'stairs' | 'door' | 'glass';
export interface Edge { a: P; b: P; kind: EdgeKind; /** Offsets inwards of the walking side and the outside. */ inner: number; outer: number }
export interface Laid extends Edge { ia: P; ib: P; oa: P; ob: P; out: P }

/** Corners in the order that has the deck on the left of travel seen from above, with north up. */
export function ordered(ring: P[]): P[] {
  return ShapeUtils.isClockWise(ring.map(([x, z]) => new Vector2(x, z))) ? ring : [...ring].reverse();
}

export const inwards = (a: P, b: P): P => {
  const d = heading(a, b);
  return [d[1], -d[0]];
};

/** How far it is from the middle of an edge straight across to the other side. */
function across(ring: P[], a: P, b: P): number {
  const n = inwards(a, b);
  const m: P = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  for (let s = 0.4; s < 40; s += 0.2) if (!within(m[0] + n[0] * s, m[1] + n[1] * s, ring)) return s;
  return 40;
}

/** Cuts the edges where stairs or doors are, and says what each one is. */
function edges(ring: P[], stairs: { top: P; way: P; width: number }[], outlines: Outlines, link: boolean, id: string): Edge[] {
  const out: Edge[] = [];
  const missed = new Set(stairs);
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    const long = length(a, b);
    if (long < 0.02) return;
    const d = heading(a, b);
    const n = inwards(a, b);
    // Stairs that leave over this edge, as stretches of it.
    const gaps: [number, number][] = [];
    for (const s of stairs) {
      const [dx, dz] = [s.top[0] - a[0], s.top[1] - a[1]];
      const off = dx * n[0] + dz * n[1];
      const along = dx * d[0] + dz * d[1];
      if (Math.abs(off) > 0.75 || s.way[0] * n[0] + s.way[1] * n[1] > -0.75) continue;
      const [s0, s1] = [Math.max(0, along - s.width / 2), Math.min(long, along + s.width / 2)];
      if (s1 - s0 < s.width * 0.5) continue;
      missed.delete(s);
      gaps.push([s0 < 0.25 ? 0 : s0, s1 > long - 0.25 ? long : s1]);
    }
    gaps.sort((p, q) => p[0] - q[0]);
    const put = (s0: number, s1: number, kind: EdgeKind): void => {
      if (s1 - s0 > 0.02) out.push({ a: add(a, d, s0), b: add(a, d, s1), kind, inner: 0, outer: 0 });
    };
    const wide = across(ring, a, b);
    const wall = (s0: number, s1: number): void => {
      const m = add(add(a, d, (s0 + s1) / 2), n, -0.7);
      const kind = s1 - s0 > 1.4 && s1 - s0 < 9 && outlines.at(m[0], m[1]) ? 'door' : link ? 'glass' : s1 - s0 > 4.5 ? 'planter' : 'rail';
      put(s0, s1, kind);
      const e = out.at(-1)!;
      if (kind === 'planter') {
        // Narrow decks carry their planters outside.
        const inside = wide >= 3.1;
        e.inner = inside ? TROUGH.wide : 0.06;
        e.outer = inside ? 0 : 0.06 - TROUGH.wide;
      } else if (kind !== 'door') {
        e.inner = 0.06;
        e.outer = -0.06;
      }
    };
    let s = 0;
    for (const [g0, g1] of gaps) {
      if (g0 - s > 0.05) wall(s, g0);
      put(g0, g1, 'stairs');
      s = Math.max(s, g1);
    }
    if (long - s > 0.05) wall(s, long);
  });
  for (const s of missed) console.log(`  ${id}: stairs at ${s.top.map(Math.round).join(', ')} do not reach the deck`);
  return out;
}

/** Works out the corners of the walking area and of the outside, mitred where edges meet. */
export function lay(list: Edge[]): Laid[] {
  const corner = (e: Edge, f: Edge, offE: number, offF: number): [P, P] => {
    const [d, g] = [heading(e.a, e.b), heading(f.a, f.b)];
    const [n, m] = [inwards(e.a, e.b), inwards(f.a, f.b)];
    const p = add(e.b, n, offE);
    const q = add(f.a, m, offF);
    const turn = d[0] * g[1] - d[1] * g[0];
    if (Math.abs(turn) < 0.12) return [p, q];
    // Where the two offset lines cross.
    const t = ((q[0] - p[0]) * g[1] - (q[1] - p[1]) * g[0]) / turn;
    if (Math.abs(t) > 1.6) return [p, q];
    const c = add(p, d, t);
    return [c, c];
  };
  const n = list.length;
  const laid = list.map((e) => ({ ...e, ia: e.a, ib: e.b, oa: e.a, ob: e.b, out: inwards(e.b, e.a) }));
  laid.forEach((e, i) => {
    const f = laid[(i + 1) % n]!;
    [e.ib, f.ia] = corner(e, f, e.inner, f.inner);
    [e.ob, f.oa] = corner(e, f, e.outer, f.outer);
  });
  return laid;
}

export const loop = (points: P[]): P[] => points.filter((p, i) => length(p, points[(i + 1) % points.length]!) > 0.02);

export function bridge(scene: Scene, outlines: Outlines, plan: Plan): { columns: number; span: number } {
  const { far, near, glass, ground } = scene;
  const pick = chance(...(plan.id.split('_').map(Number) as P));
  const concrete = CONCRETE[Math.floor(pick * CONCRETE.length)]!;
  const ring = ordered(worldPoints(plan.deck));
  const stairs = plan.stairs.map(({ path, width, ramp = false }) => {
    const points = worldPoints(path);
    return { path: points, width, ramp, top: points[0]!, way: heading(points[0]!, points[1]!) };
  });
  const link = stairs.length === 0 && plan.lifts.length === 0;
  const H = plan.height ?? deckHeight(scene, ring);
  const laid = lay(edges(ring, stairs, outlines, link, plan.id));
  const inside = loop(laid.flatMap((e) => [e.ia, e.ib]));
  const outside = loop(laid.flatMap((e) => [e.oa, e.ob]));

  // The deck.
  scene.ride('plaza', inside.map((p) => lift(p, H)));
  far.prism(outside, H - DEEP, H - 0.02, concrete, null, true);
  far.prism(inside, H - 0.1, H, FLOOR);

  for (const e of laid) {
    const long = length(e.ia, e.ib);
    const back = lift(add(e.a, e.out, -1), H);
    /** A point between the walking side at 0 and the outside at 1. */
    const at = (t: number, k: number, y: number): V3 => [
      mix(mix(e.ia[0], e.oa[0], k), mix(e.ib[0], e.ob[0], k), t), H + y, mix(mix(e.ia[1], e.oa[1], k), mix(e.ib[1], e.ob[1], k), t),
    ];
    if (e.kind === 'stairs') {
      // A sill over the joint.
      scene.ride('plaza', [lift(add(e.a, e.out, -0.4), H), lift(add(e.b, e.out, -0.4), H), lift(add(e.b, e.out, 0.12), H), lift(add(e.a, e.out, 0.12), H)]);
      far.face([at(0, 0, 0.012), at(1, 0, 0.012), lift(add(e.b, e.out, -0.4), H + 0.012), lift(add(e.a, e.out, -0.4), H + 0.012)], paint('#b99b3a', 'plaster'), at(0.5, 0, -1));
      continue;
    }
    scene.wall(e.ia, e.ib, H - 0.4, H + (e.kind === 'door' ? ROOF : 1.25));
    if (e.kind === 'door') {
      door(scene, e, H);
      continue;
    }
    if (e.kind === 'glass') {
      far.face([at(0, 0, 0), at(1, 0, 0), at(1, 0, 0.4), at(0, 0, 0.4)], concrete, back);
      far.face([at(0, 1, 0), at(1, 1, 0), at(1, 1, 0.4), at(0, 1, 0.4)], concrete);
      const pane: V3[] = [at(0, 0.5, 0.4), at(1, 0.5, 0.4), at(1, 0.5, ROOF), at(0, 0.5, ROOF)];
      glass.face(pane, PANE);
      const n = Math.max(1, Math.round(long / 2.4));
      for (let i = 0; i <= n; i++) far.bar(at(i / n, 0.5, 0.4), at(i / n, 0.5, ROOF), 0.09, 0.12, FRAME);
      far.bar(at(0, 0.5, 1.15), at(1, 0.5, 1.15), 0.06, 0.06, FRAME);
      far.bar(at(0, 0.5, 0.42), at(1, 0.5, 0.42), 0.14, 0.08, FRAME);
      continue;
    }
    const middle = at(0.5, 0.5, 0.2);
    if (e.kind === 'planter') {
      const { high, soil } = TROUGH;
      far.face([at(0, 1, -DEEP), at(1, 1, -DEEP), at(1, 1, high), at(0, 1, high)], concrete, middle);
      far.face([at(0, 0, 0), at(1, 0, 0), at(1, 0, high), at(0, 0, high)], concrete, middle);
      for (const [k0, k1] of [[0, 0.16], [0.84, 1]] as const) far.face([at(0, k0, high), at(1, k0, high), at(1, k1, high), at(0, k1, high)], concrete, middle);
      far.face([at(0, 0.16, soil), at(1, 0.16, soil), at(1, 0.84, soil), at(0, 0.84, soil)], SOIL, middle);
      for (const k of [0.16, 0.84]) near.face([at(0, k, soil), at(1, k, soil), at(1, k, high), at(0, k, high)], concrete);
      for (const t of [0, 1]) far.face([at(t, 0, 0), at(t, 1, 0), at(t, 1, high), at(t, 0, high)], concrete, middle);
      if (e.outer < 0) far.face([at(0, 0, -DEEP), at(1, 0, -DEEP), at(1, 1, -DEEP), at(0, 1, -DEEP)], concrete, middle);
      // A shadow line below the lip.
      near.bar(at(0, 1.02, high - 0.05), at(1, 1.02, high - 0.05), 0.04, 0.1, concrete);
      planting(scene, at(0, 0.62, soil), at(1, 0.62, soil), e.out);
    } else {
      far.face([at(0, 0, 0), at(1, 0, 0), at(1, 0, 0.14), at(0, 0, 0.14)], concrete, middle);
      far.face([at(0, 1, -DEEP), at(1, 1, -DEEP), at(1, 1, 0.14), at(0, 1, 0.14)], concrete, middle);
      far.face([at(0, 0, 0.14), at(1, 0, 0.14), at(1, 1, 0.14), at(0, 1, 0.14)], concrete, middle);
    }
    // The railing, at the walking side.
    const foot = e.kind === 'planter' ? TROUGH.high : 0.1;
    const k = e.kind === 'planter' ? 0.08 : 0.5;
    scene.railing(at(0, k, foot), at(1, k, foot), RAILING + 0.05 - foot);
    far.bar(at(0, k, RAILING + 0.08), at(1, k, RAILING + 0.08), 0.07, 0.05, RAIL, true);
    const n = Math.max(1, Math.round(long / 2));
    for (let i = 0; i <= n; i++) near.bar(at(i / n, k, foot), at(i / n, k, RAILING + 0.06), 0.05, 0.05, RAIL);
  }

  const drawn: Part[][] = stairs.map((s) => {
    const foot = s.path.at(-1)!;
    const list = (s.ramp ? slopes : parts)(s.path, s.width, H, ground.height(...foot));
    drawStairs(scene, list, (x, z) => ground.height(x, z), { side: concrete, steps: !s.ramp });
    return list;
  });
  if (plan.roof || link) {
    const paintRoof = ROOFS[Math.floor(chance(ring[0]![0], ring[0]![1], 3) * ROOFS.length)]!;
    roof(scene, laid, H, paintRoof, link);
    for (const list of drawn) stairRoof(scene, list, paintRoof);
  }
  lamps(scene, laid, H, plan.roof || link);
  for (const [e, n, te, tn] of plan.lifts) liftTower(scene, world(e, n), world(te, tn), H, concrete);
  return columns(scene, outlines, ring, stairs.flatMap((s) => s.path.slice(1).map((p, i): [P, P, number] => [s.path[i]!, p, s.width / 2])), H, concrete);
}

/** Lights along the middle of the deck, on the underside of the roof if there is one. */
function lamps(scene: Scene, laid: Laid[], H: number, roofed: boolean): void {
  const seen: P[] = [];
  for (const e of laid) {
    const long = length(e.ia, e.ib);
    if (e.kind === 'stairs' || e.kind === 'door' || long < 4) continue;
    const way = heading(e.ia, e.ib);
    for (let s = 2; s < long - 1; s += 6.5) {
      const p = add(add(e.ia, way, s), e.out, -1.2);
      if (seen.some((q) => length(p, q) < 5)) continue;
      seen.push(p);
      scene.lamps.push({ at: lift(p, H + (roofed ? ROOF : 1.3)), radius: 3, strength: roofed ? 1.1 : 0.7 });
      if (roofed) scene.near.bar(lift(add(p, way, -0.6), H + ROOF - 0.06), lift(add(p, way, 0.6), H + ROOF - 0.06), 0.14, 0.05, TUBE);
    }
  }
}

/** Level with the paths it leads on to, if those are bridges too. Otherwise clear of the highest road below. */
function deckHeight(scene: Scene, ring: P[]): number {
  const { ground } = scene;
  let road = -Infinity;
  let next = -Infinity;
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    const n = inwards(a, b);
    const long = length(a, b);
    for (let s = 0.5; s < long; s += 1) {
      const p = add(a, heading(a, b), s);
      const under = ground.floor(...p);
      if (under) road = Math.max(road, under.height - under.surface.rise);
      const beyond = add(p, n, -1);
      const top = ground.top(...beyond);
      if (top - ground.height(...beyond) > 3.5 && top - ground.height(...beyond) < 9) next = Math.max(next, top);
    }
  });
  const own = (road === -Infinity ? 3 : road) + RISE;
  return Math.abs(next - own) < 1 ? next : own;
}

/** A glazed door into the building at the end. */
function door(scene: Scene, e: Laid, H: number): void {
  const { far } = scene;
  const wide = length(e.a, e.b);
  far.at(lift(e.a, H), heading(e.a, e.b), () => {
    // v runs to the right of travel, which is outwards.
    far.box(0, wide, 0, 2.5, 0, 0.06, DARK, 'bottom');
    for (const u of [0.05, wide / 2, wide - 0.05, wide / 4, (wide * 3) / 4]) far.block(u, -0.02, 0.08, 0.1, 0, 2.5, FRAME, 'bottom');
    for (const y of [2.12, 2.46]) far.box(0, wide, y, y + 0.08, -0.07, 0.03, FRAME);
    for (const side of [-1, 1]) far.block(wide / 2 + side * 0.14, -0.1, 0.03, 0.05, 0.85, 1.35, STEEL);
  });
}

function roof(scene: Scene, laid: Laid[], H: number, top: Paint, link: boolean): void {
  const { far, near } = scene;
  const spread = laid.map((e) => ({ ...e, outer: e.kind === 'door' ? 0 : e.kind === 'stairs' ? -0.1 : Math.min(e.outer, 0) - 0.28 }));
  const eaves = loop(lay(spread).flatMap((e) => [e.oa, e.ob]));
  far.prism(eaves, H + ROOF, H + ROOF + 0.24, top);
  far.prism(eaves, H + ROOF - 0.03, H + ROOF, CEILING, null, true);
  if (link) return;
  for (const e of laid) {
    if (e.kind === 'stairs' || e.kind === 'door') continue;
    const long = length(e.ia, e.ib);
    if (long < 1.2) continue;
    const n = Math.max(1, Math.round(long / 3.4));
    const d = heading(e.ia, e.ib);
    for (let i = 0; i <= n; i++) {
      const p = add(e.ia, d, Math.min(long - 0.12, Math.max(0.12, (long * i) / n)));
      const q = add(p, e.out, 0.05);
      far.bar(lift(q, H), lift(q, H + ROOF), 0.1, 0.1, STEEL);
      // A bracket under the eaves, and a rib across the ceiling.
      near.bar(lift(add(q, e.out, -0.55), H + ROOF - 0.05), lift(q, H + ROOF - 0.5), 0.05, 0.06, STEEL);
    }
    far.bar(lift(add(e.ia, e.out, 0.05), H + ROOF - 0.08), lift(add(e.ib, e.out, 0.05), H + ROOF - 0.08), 0.1, 0.14, STEEL);
  }
}

function stairRoof(scene: Scene, list: Part[], top: Paint): void {
  const { far } = scene;
  for (const { a, b, ya, yb, width } of list) {
    const d = heading(a, b);
    const n: P = [-d[1], d[0]];
    const half = width / 2 + 0.12;
    const long = length(a, b);
    const at = (s: number, k: number, y: number): V3 => {
      const p = add(add(a, d, s), n, k * half);
      return [p[0], mix(ya, yb, s / long) + y, p[1]];
    };
    const [low, high] = [ROOF, ROOF + 0.16];
    const c = at(long / 2, 0, (low + high) / 2);
    far.face([at(0, -1, high), at(long, -1, high), at(long, 1, high), at(0, 1, high)], top, c);
    far.face([at(0, -1, low), at(long, -1, low), at(long, 1, low), at(0, 1, low)], CEILING, c);
    for (const k of [-1, 1]) far.face([at(0, k, low), at(long, k, low), at(long, k, high), at(0, k, high)], top, c);
    for (const s of [0, long]) far.face([at(s, -1, low), at(s, 1, low), at(s, 1, high), at(s, -1, high)], top, c);
    const posts = Math.max(1, Math.round(long / 3.2));
    for (let i = 0; i <= posts; i++) {
      const s = Math.min(long - 0.08, Math.max(0.08, (long * i) / posts));
      for (const k of [-1, 1]) far.bar(at(s, k * ((width / 2 - 0.02) / half), 0), at(s, k * ((width / 2 - 0.02) / half), low), 0.08, 0.08, STEEL);
    }
  }
}

/** A glass lift in a steel frame. */
export function liftTower(scene: Scene, at: P, toward: P, H: number, concrete: Paint): void {
  const { far, glass, ground } = scene;
  const y0 = ground.height(...at);
  const top = H + 3.2;
  const half = 1.05;
  const d = heading(at, toward);
  const n: P = [-d[1], d[0]];
  const corner = (i: number, j: number, r = half): P => add(add(at, d, i * r), n, j * r);
  scene.solid([corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)], y0 - 0.5, top);
  far.at([at[0], 0, at[1]], d, () => {
    const h = half;
    far.block(0, 0, 2 * h + 0.1, 2 * h + 0.1, y0 - 0.1, y0 + 0.22, concrete, 'bottom');
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) far.block(u * (h - 0.07), v * (h - 0.07), 0.14, 0.14, y0, top, STEEL, 'bottom');
    // The car waits at the top. A dark shaft shows behind the glass.
    far.block(0, 0, 1.5, 1.5, H + 0.05, H + 2.35, paint('#d8d5c8'));
    far.block(0, 0, 0.16, 1.7, y0, H, paint('#4b5356', 'metal'), 'bottom');
    for (let y = y0 + 2.6; y < top; y += 2.6) for (const s of [-1, 1]) {
      far.block(s * (h - 0.04), 0, 0.08, 2 * h, y - 0.07, y + 0.07, STEEL);
      far.block(0, s * (h - 0.04), 2 * h, 0.08, y - 0.07, y + 0.07, STEEL);
    }
    far.block(0, 0, 2 * h + 0.5, 2 * h + 0.5, top, top + 0.18, STEEL);
    // Doors upstairs on the bridge side, and downstairs on both.
    for (const [side, y] of [[1, H], [-1, y0], [1, y0]] as const) {
      far.block(side * (h + 0.01), 0, 0.06, 1.3, y + 0.02, y + 2.15, paint('#9aa3a3', 'metal'));
      far.block(side * (h + 0.045), 0, 0.02, 0.03, y + 0.02, y + 2.12, FRAME);
      far.block(side * (h + 0.05), 0.85, 0.05, 0.14, y + 0.95, y + 1.3, FRAME);
    }
    glass.at([at[0], 0, at[1]], d, () => {
      for (const s of [-1, 1]) {
        glass.face([[s * h, y0 + 0.2, -h], [s * h, y0 + 0.2, h], [s * h, top, h], [s * h, top, -h]], PANE);
        glass.face([[-h, y0 + 0.2, s * h], [h, y0 + 0.2, s * h], [h, top, s * h], [-h, top, s * h]], PANE);
      }
    });
  });
}

/** Single round columns with a tapered head, on ground where nobody drives or walks. */
function columns(scene: Scene, outlines: Outlines, ring: P[], stairs: [P, P, number][], H: number, concrete: Paint): { columns: number; span: number } {
  const { far, near, ground } = scene;
  // The deck runs the way its longest side does.
  const [a, b] = ring.map((p, i): [P, P] => [p, ring[(i + 1) % ring.length]!]).sort((p, q) => length(...q) - length(...p))[0]!;
  const d = heading(a, b);
  const n = inwards(a, b);
  const along = ring.map((p) => (p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]);
  const [s0, s1] = [Math.min(...along), Math.max(...along)];
  const reach = ring.map((p) => (p[0] - a[0]) * n[0] + (p[1] - a[1]) * n[1]);
  interface Spot { s: number; v: number; wide: number; good: number }
  const spots: Spot[] = [];
  for (let s = s0 + 1; s <= s1 - 1; s += 0.5) {
    // The stretch of the deck on this cross line, or two when it is very wide.
    const on: number[] = [];
    for (let v = Math.min(...reach); v <= Math.max(...reach); v += 0.25) if (within(...add(add(a, d, s), n, v), ring)) on.push(v);
    if (on.length < 4) continue;
    const [v0, v1] = [on[0]!, on.at(-1)!];
    const wide = v1 - v0;
    for (const v of wide > 9 ? [v0 + wide * 0.22, v0 + wide * 0.78] : [(v0 + v1) / 2]) {
      const p = add(add(a, d, s), n, v);
      if (!within(p[0], p[1], ring) || !ground.inside(...p) || outlines.at(...p)) continue;
      if (!ground.keepsOff(p[0], p[1], 0.75, ['road', 'none', 'cyclepath']) || !ground.keepsOff(p[0], p[1], 0.5, ['water'])) continue;
      if (H - ground.height(...p) < 3 || ground.toPath(...p) < 0.85) continue;
      if (stairs.some(([q, r, half]) => toSegment(p, q, r) < half + 0.7)) continue;
      const soft = ['grass', 'land'].includes(ground.surface(...p));
      spots.push({ s, v, wide: Math.min(wide, 7), good: soft ? 0 : 1 });
    }
  }
  const chosen: Spot[] = [];
  const free = (s: Spot): boolean => chosen.every((c) => Math.abs(c.s - s.s) > 6 || (Math.abs(c.s - s.s) < 0.01 && Math.abs(c.v - s.v) > 3));
  const take = (want: number, tolerance: number): boolean => {
    const best = spots.filter((s) => Math.abs(s.s - want) <= tolerance && free(s)).sort((p, q) => Math.abs(p.s - want) + p.good * 1.5 - Math.abs(q.s - want) - q.good * 1.5)[0];
    if (!best) return false;
    // The other half of a pair, on a wide deck.
    chosen.push(best, ...spots.filter((s) => s.s === best.s && Math.abs(s.v - best.v) > 3));
    return true;
  };
  take(s0 + 1.5, 9);
  take(s1 - 1.5, 9);
  for (let k = 0; k < 12; k++) {
    const at = [s0, ...chosen.map((c) => c.s), s1].sort((p, q) => p - q);
    const gaps = at.slice(1).map((s, i): [number, number] => [at[i]!, s]).filter(([p, q]) => q - p > SPAN).sort((p, q) => q[1] - q[0] - (p[1] - p[0]));
    if (!gaps.some(([p, q]) => take((p + q) / 2, (q - p) / 2 - 5))) break;
  }
  for (const { s, v, wide } of chosen) {
    const [x, z] = add(add(a, d, s), n, v);
    const y = ground.height(x, z);
    const under = H - DEEP;
    const r = wide > 3.4 ? 0.52 : 0.42;
    const half = Math.max(r + 0.1, wide / 2 - 0.35);
    far.at([x, 0, z], n, () => {
      far.turned(0, 0, [[r, y - 0.2], [r, under - 0.75]], 14, concrete);
      // The head, wider at the top, in the width of the bridge.
      far.plate([[-half, under], [half, under], [half, under - 0.28], [r + 0.02, under - 0.8], [-r - 0.02, under - 0.8], [-half, under - 0.28]], -r - 0.06, r + 0.06, concrete);
      near.tube([[r + 0.05, y, 0], [r + 0.05, under - 0.85, 0], [half * 0.8, under - 0.35, 0]].map(([u, h, w]): V3 => [u!, h!, w! + r * 0.4]), 0.05, 6, paint('#8d8a82'));
    });
    // Black and yellow bands where cars come close.
    if (!ground.keepsOff(x, z, 2.6, ['road'])) {
      for (let i = 0; i < 6; i++) near.turned(x, z, [[r + 0.012, y + 0.15 + i * 0.2], [r + 0.012, y + 0.35 + i * 0.2]], 14, paint(i % 2 ? '#1f2021' : '#d6a51f'));
    }
    scene.post(x, z, r + 0.04, y - 0.5, under);
  }
  const at = [s0, ...chosen.map((c) => c.s), s1].sort((p, q) => p - q);
  return { columns: chosen.length, span: Math.max(...at.slice(1).map((s, i) => s - at[i]!)) };
}
