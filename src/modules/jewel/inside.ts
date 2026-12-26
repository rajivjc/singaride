import { BufferAttribute, BufferGeometry, Color, Vector3 } from 'three';
import type { Plant } from '../gardens/flora.ts';
import { withoutSway } from '../gardens/plants.ts';
import { PAINT, Shape } from '../gardens/shape.ts';
import type { Sprite } from '../trees/leaves.ts';
import { hash, random } from '../trees/random.ts';
import { PlantBuilder } from '../trees/shapes.ts';
import {
  BEDS, BED_KERB, COLUMN, COLUMNS, EDGE, FLOOR, GARDEN, GATES, GROUND, HILL, HILLS, HILL_PARTS, LEVELS, LIFT, OCULUS, PARK, PAVING, POOL, SHOPS, SLAB, TRACK, TROUGH, BRIDGE, PIER, PIERS, atBridge, atLink, atDoor, atGate, bridgeEnd, byHill, isBend, locate, onOval, onProfile, place, roofOver,
  type Oval, type Point,
} from './layout.ts';

type V3 = [number, number, number];
const FULL = Math.PI * 2;
const WHITE = '#d6d5cd';
const STONE = '#b8a88f';
const PALE = '#c9c2b4';
const lift = ([x, z]: Point, y: number): V3 => [x, y, z];

/** Goes round an oval in `n` parts. */
function round(oval: Oval, n: number, visit: (a: Point, b: Point, i: number, angle: number) => void): void {
  for (let i = 0; i < n; i++) visit(onOval(oval, (i / n) * FULL), onOval(oval, ((i + 1) / n) * FULL), i, ((i + 0.5) / n) * FULL);
}

/** A flat ring between two ovals, facing up or down. */
function ringFloor(s: Shape, inner: Oval, outer: Oval, y: number, n: number, down = false, skip?: (a: number) => boolean): void {
  for (let i = 0; i < n; i++) {
    const [a, b] = [(i / n) * FULL, ((i + 1) / n) * FULL];
    if (skip?.((a + b) / 2)) continue;
    const [p, q, r, t] = [onOval(inner, a), onOval(outer, a), onOval(outer, b), onOval(inner, b)].map((v) => lift(v, y)) as [V3, V3, V3, V3];
    if (down) s.quad(p, q, r, t);
    else s.quad(t, r, q, p);
  }
}

/** An upright band along an oval, facing in towards the garden or out. */
function band(s: Shape, oval: Oval, from: number, to: number, n: number, inwards: boolean, skip?: (a: number) => boolean): void {
  round(oval, n, (a, b, _i, angle) => {
    if (skip?.(angle)) return;
    if (inwards) s.quad(lift(a, from), lift(b, from), lift(b, to), lift(a, to));
    else s.quad(lift(b, from), lift(a, from), lift(a, to), lift(b, to));
  });
}

/** The train goes through the highest gallery at both ends. */
const byTrain = (oval: Oval) => (a: number): boolean => Math.abs(locate(onOval(oval, a))[1] - TRACK.across) < TRACK.half + 0.9;
/** Whether the trough of trees of level `k` leaves a place free: for a hillside, the train or the bridge. */
const noTrough = (k: number, a: number): boolean =>
  (k < 2 && byHill(a, 0.03)) || (k === 2 && Math.abs(locate(onOval(GARDEN, a))[1] - TRACK.across) < TRACK.half + 2.4) || (k === 3 && atBridge(onOval(GARDEN, a), 0.8));
const doorway = (oval: Oval) => (a: number): boolean => atDoor(onOval(oval, a));

/** Everything built of stone, plaster and steel. */
export function rooms(near: boolean): BufferGeometry {
  const s = new Shape();
  const n = near ? 144 : 72;
  // The ground floor, a hair above the ground that the map draws.
  s.use('#9c9486', PAINT.paving);
  ringFloor(s, [0.01, 0.01], [100, 74], FLOOR + 0.012, n);
  LEVELS.slice(1).forEach((h, k) => {
    const y = GROUND + h;
    const top = k === 3;
    const skip = k === 2 ? byTrain(GARDEN) : undefined;
    const [inner, outer]: [Oval, Oval] = [GARDEN, top ? PARK.outer : EDGE];
    s.use(top ? '#9f9788' : PALE, PAINT.paving);
    ringFloor(s, inner, outer, y, n, false, skip);
    s.use('#efece4');
    ringFloor(s, inner, outer, y - SLAB, n, true, skip);
    // Seen from the garden the galleries are dark, and mostly hidden by plants.
    s.use('#4f4d46');
    band(s, inner, y - SLAB - 0.35, y + 0.12, n, true, skip);
    const free = (a: number): boolean => noTrough(k, a);
    const edge: Oval = [inner[0] - TROUGH, inner[1] - TROUGH];
    s.use('#3a3128', PAINT.planted);
    ringFloor(s, edge, inner, y + 0.3, n, false, free);
    s.use('#4a4842');
    ringFloor(s, edge, inner, y - 0.55, n, true, free);
    band(s, edge, y - 0.55, y + 0.42, n, true, free);
    s.use('#d6d5cd');
    band(s, outer, y - SLAB, y, n, false, skip);
    // Lamps in the ceiling over the walk.
    s.use('#ffe7bf', PAINT.glow);
    if (near) for (const wide of [[78, 53], [82, 57]] as Oval[]) ringFloor(s, wide, [wide[0] + 0.16, wide[1] + 0.16], y - SLAB - 0.01, n, true, skip);
  });
  // Behind the shops: the back walls that show through the glass from the road.
  s.use('#b9b8b0');
  LEVELS.slice(0, 4).forEach((h, k) => band(s, [96, 70], GROUND + h, GROUND + LEVELS[k + 1]! - SLAB, near ? 96 : 48, false, k === 0 ? doorway([96, 70]) : k === 2 ? (a) => byTrain([96, 70])(a) || atLink(onOval([96, 70], a), 0.5) : k === 3 ? byTrain([96, 70]) : undefined));
  columns(s, near);
  track(s, near);
  pool(s, near);
  bridge(s, near);
  return s.geometry();
}

function columns(s: Shape, near: boolean): void {
  s.use(WHITE, PAINT.metal);
  for (const { at: [x, z] } of COLUMNS) {
    const deck = GROUND + LEVELS[4];
    s.rod([new Vector3(x, GROUND - 0.2, z), new Vector3(x, deck, z)], COLUMN, near ? 14 : 6);
    const fork = deck + 4.6;
    s.rod([new Vector3(x, deck, z), new Vector3(x, fork, z)], (t) => COLUMN * (1 - 0.12 * t), near ? 14 : 6);
    // Each opens into eight branches that reach up to the glass, longer towards the middle.
    const count = near ? 8 : 4;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * FULL + 0.2;
      const tip: Point = [x + Math.cos(a) * 6.4, z + Math.sin(a) * 6.4];
      const y = GROUND + roofOver(tip) - 0.1;
      const [bx, bz] = [x + Math.cos(a) * 2.2, z + Math.sin(a) * 2.2];
      s.rod([new Vector3(x, fork - 0.3, z), new Vector3(bx, fork + (y - fork) * 0.55, bz), new Vector3(tip[0], y, tip[1])], (t) => 0.3 - 0.14 * t, near ? 8 : 4);
    }
  }
}

function track(s: Shape, near: boolean): void {
  const y = GROUND + TRACK.top;
  const ends = 128;
  const [ux, uz] = (([ax, az], [bx, bz]) => [bx - ax, bz - az])(place(0, 0), place(1, 0)) as Point;
  const mid = place(0, TRACK.across);
  s.use('#dddcd6');
  s.box(...mid, ux, uz, ends * 2, TRACK.half * 2, y - TRACK.deep, y - 0.3, true);
  for (const side of [-1, 1]) {
    s.box(...place(0, TRACK.across + side * (TRACK.half - 0.14)), ux, uz, ends * 2, 0.28, y - 0.3, y + 0.35);
    // The two running strips.
    s.box(...place(0, TRACK.across + side * 0.9), ux, uz, ends * 2, 0.5, y - 0.3, y - 0.05);
  }
  s.use('#aeb0ac');
  for (const [x, z] of PIERS) s.rod([new Vector3(x, GROUND - 0.2, z), new Vector3(x, y - TRACK.deep, z)], PIER, near ? 16 : 7);
  if (!near) return;
  s.use('#8c908d', PAINT.metal);
  s.box(...mid, ux, uz, ends * 2, 0.16, y - 0.3, y + 0.25);
}

/** The long thin bridge high over the garden. */
function bridge(s: Shape, near: boolean): void {
  const y = GROUND + LEVELS[4];
  const { across, half } = BRIDGE;
  const ends = bridgeEnd(PARK.inner, half);
  const [ux, uz] = (([ax, az], [bx, bz]) => [bx - ax, bz - az])(place(0, 0), place(1, 0)) as Point;
  s.use('#9f9788', PAINT.paving).box(...place(0, across), ux, uz, ends * 2, half * 2, y - 0.12, y);
  s.use('#3c3e3d', PAINT.metal);
  s.box(...place(0, across), ux, uz, ends * 2, half * 1.5, y - 0.75, y - 0.12, true);
  for (const side of [-1, 1]) {
    s.use('#3c3e3d', PAINT.metal);
    s.box(...place(0, across + side * (half + 0.06)), ux, uz, ends * 2, 0.12, y - 0.5, y + 0.1, true);
    if (!near) continue;
    const [a, b] = [place(-ends, across + side * half), place(ends, across + side * half)];
    s.rod([new Vector3(a[0], y + 1.15, a[1]), new Vector3(b[0], y + 1.15, b[1])], 0.03, 6);
    s.use('#ffe7bf', PAINT.glow).box(...place(0, across + side * (half - 0.05)), ux, uz, ends * 2, 0.04, y + 0.02, y + 0.06);
  }
}

function pool(s: Shape, near: boolean): void {
  const [x, z] = POOL.at;
  const [r, y] = [POOL.radius, FLOOR];
  const sides = near ? 64 : 28;
  // A smooth dark kerb. Inside it the water runs in towards the middle and drops out of sight.
  s.use('#34322f', PAINT.metal);
  s.turned(x, z, [[r + 0.55, y - 0.1], [r + 0.5, y + POOL.kerb - 0.06], [r + 0.42, y + POOL.kerb], [r, y + POOL.kerb], [r - 0.08, y + POOL.kerb - 0.12]], sides);
  // Thin water at the edge, white and broken towards the middle.
  const bowl: [string, [number, number][]][] = [
    ['#6f706b', [[r, y + POOL.kerb - 0.14], [9, y + 0.78]]], ['#8b8d88', [[9, y + 0.78], [7, y + 0.52]]], ['#a9aeab', [[7, y + 0.52], [4.6, y + 0.24]]], ['#c3cac8', [[4.6, y + 0.24], [2.4, y + 0.06], [0.01, y + 0.05]]],
  ];
  for (const [colour, line] of bowl) s.use(colour, PAINT.metal).turned(x, z, line, sides);
}

/** The front of the shops on each floor, bay by bay. */
export function shops(near: boolean): BufferGeometry {
  const s = new Shape();
  const bays = 78;
  const BACK = ['#cbbfa8', '#b8b3a4', '#a99680', '#c3c7c2', '#8f8779', '#d0c8b6', '#7d837f'];
  const SIGN = ['#7a2f2a', '#25444f', '#3a4a33', '#8a6a35', '#33333a', '#6d4058', '#2f5d57', '#b0603a'];
  LEVELS.slice(0, 4).forEach((h, floor) => {
    const y = GROUND + h + (floor ? 0 : PAVING);
    const ceiling = GROUND + LEVELS[floor + 1]! - SLAB;
    round(SHOPS, bays, (a, b, i, angle) => {
      if (floor === 0 && atDoor(onOval(SHOPS, angle), 0.6)) return;
      if (floor === 2 && [a, b, onOval(SHOPS, angle)].some((q) => atLink(q))) return;
      const lifts = floor === 0 && Math.abs(angle - (LIFT.a + FULL)) < 0.05;
      const [ux, uz] = [b[0] - a[0], b[1] - a[1]];
      const l = Math.hypot(ux, uz);
      const [dx, dz] = [ux / l, uz / l];
      // Away from the garden.
      const p = (along: number, deep: number, up: number): V3 => [a[0] + dx * along + dz * deep, up, a[1] + dz * along - dx * deep];
      const front = (from: number, to: number, low: number, high: number, deep: number): void => s.quad(p(from, deep, low), p(to, deep, low), p(to, deep, high), p(from, deep, high));
      const pick = hash(i >> 1, floor, 5);
      const head = y + 3.5;
      s.use(floor ? '#7b756a' : '#bfb6a5');
      front(0, l, head, ceiling, 0);
      if (lifts) {
        s.use('#8d9290', PAINT.metal);
        front(0, l, y, head, 0);
        return;
      }
      // The room behind, brighter towards the back.
      s.use(BACK[Math.floor(pick * BACK.length)]!, PAINT.plain);
      s.quad(p(0, 0, y + 0.02), p(l, 0, y + 0.02), p(l, 2.2, y + 0.02), p(0, 2.2, y + 0.02));
      front(0, l, y, head, 2.2);
      s.use('#ffe3b5', PAINT.glow);
      front(0.3, l - 0.3, head - 0.42, head - 0.24, 2.17);
      if (i % 2 === 0) {
        s.use('#55524c');
        s.quad(p(0, 0, y), p(0, 2.2, y), p(0, 2.2, head), p(0, 0, head), true);
      }
      s.use(SIGN[Math.floor(hash(i >> 1, floor, 9) * SIGN.length)]!);
      if (hash(i >> 1, floor, 12) > 0.25) front(i % 2 ? 0 : 0.3, i % 2 ? l - 0.3 : l, head + 0.12, head + 0.72, -0.06);
      if (!near) return;
      s.use('#4a4a48', PAINT.metal);
      const [mx, mz] = [a[0] + dz * 0.05, a[1] - dx * 0.05];
      s.box(mx, mz, dx, dz, 0.12, 0.16, y, head);
      s.box((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, dx, dz, l, 0.14, head - 0.12, head);
      // Tables and racks of goods.
      for (let k = 0; k < 3; k++) {
        const at = l * (0.2 + 0.3 * k);
        const tall = 0.7 + hash(i, floor, k, 3) * 1.3;
        const [gx, , gz] = p(at, 1.25, 0);
        s.use(SIGN[Math.floor(hash(i, floor, k, 7) * SIGN.length)]!).box(gx, gz, dx, dz, l * 0.18, 0.55, y, y + tall);
        s.use(BACK[Math.floor(hash(i, floor, k, 8) * BACK.length)]!).box(gx, gz, dx, dz, l * 0.21, 0.62, y + tall, y + tall + 0.06);
      }
    });
  });
  return s.geometry();
}

/** The hillsides, with their paths, stone walls and earth, and the beds on the garden floor. */
export function garden(near: boolean): BufferGeometry {
  const s = new Shape();
  const step = near ? 1 : 2;
  for (const { inner, outer, y } of HILLS) {
    const last = HILL.lengths - 1;
    for (let i = 0; i <= last; i++) {
      for (let k = 0; k < HILL_PARTS; k += step) {
        const m = k + step;
        const [a, b, c, d] = [inner[i]![k]!, outer[i]![k]!, outer[i]![m]!, inner[i]![m]!];
        const [p, q] = [y[i]![k]!, y[i]![m]!];
        s.use('#a08f78', PAINT.paving).quad(lift(d, q), lift(c, q), lift(b, p), lift(a, p));
        // Below the path: a stone wall down to the bank, or to the garden floor.
        s.use(STONE, PAINT.stonework);
        const foot = i ? undefined : FLOOR - 0.1;
        if (foot !== undefined) s.quad(lift(a, foot), lift(d, foot), lift(d, q + 0.35), lift(a, p + 0.35), true);
        if (i === last) {
          // The back of the hillside is a wall of plants.
          s.use('#4c6a35', PAINT.planted).quad(lift(c, FLOOR - 0.1), lift(b, FLOOR - 0.1), lift(b, p + 0.3), lift(c, q + 0.3), true);
          continue;
        }
        const [e, f] = [inner[i + 1]![k]!, inner[i + 1]![m]!];
        const [u, v] = [y[i + 1]![k]!, y[i + 1]![m]!];
        if (isBend(i, k)) {
          s.use('#a08f78', PAINT.paving).quad(lift(c, q), lift(f, v), lift(e, u), lift(b, p));
          continue;
        }
        // A low wall beside the path, a bank of earth, and a wall under the next length.
        const t = 0.72;
        const mid = (g: Point, h: Point): Point => [g[0] + (h[0] - g[0]) * t, g[1] + (h[1] - g[1]) * t];
        const [g, h] = [mid(b, e), mid(c, f)];
        const [gy, hy] = [p + (u - p) * 0.55 + 0.3, q + (v - q) * 0.55 + 0.3];
        s.use(STONE, PAINT.stonework).quad(lift(b, p), lift(c, q), lift(c, q + 0.42), lift(b, p + 0.42));
        s.use('#4c3d2b').quad(lift(c, q + 0.42), lift(h, hy), lift(g, gy), lift(b, p + 0.42));
        s.use('#4c6a35', PAINT.planted).quad(lift(g, gy), lift(h, hy), lift(f, v + 0.3), lift(e, u + 0.3));
      }
    }
    // The two ends of the hillside, from the floor up.
    for (const k of [0, HILL_PARTS]) {
      s.use(STONE, PAINT.stonework);
      for (let i = 0; i <= last; i++) {
        const [a, b] = [inner[i]![k]!, outer[i]![k]!];
        const h = y[i]![k]!;
        if (h > FLOOR + 0.05) s.quad(lift(a, FLOOR - 0.1), lift(b, FLOOR - 0.1), lift(b, h), lift(a, h), true);
        if (i < last) s.quad(lift(b, FLOOR - 0.1), lift(inner[i + 1]![k]!, FLOOR - 0.1), lift(inner[i + 1]![k]!, y[i + 1]![k]!), lift(b, h), true);
      }
    }
  }
  s.use('#a08f78', PAINT.paving);
  for (const { path, gallery } of GATES) {
    const y = GROUND + HILL.top;
    for (let k = 0; k + 1 < path.length; k++) s.quad(lift(path[k + 1]!, y), lift(gallery[k + 1]!, y), lift(gallery[k]!, y), lift(path[k]!, y), true);
  }
  for (const { at: [x, z], r } of BEDS) {
    const top = FLOOR + BED_KERB;
    s.use(STONE, PAINT.stonework).turned(x, z, [[r, FLOOR - 0.1], [r, top], [r - 0.35, top], [r - 0.36, top - 0.12]], near ? 40 : 18);
    s.use('#4c3d2b').turned(x, z, [[r - 0.35, top - 0.1], [r * 0.5, top + 0.3], [0.01, top + 0.45]], near ? 20 : 10);
  }
  return s.geometry();
}

/** Glass balustrades, with the light coming through them. */
export function balustrades(): BufferGeometry {
  const position: number[] = [];
  const index: number[] = [];
  LEVELS.slice(1).forEach((h, k) => {
    const y = GROUND + h + 0.12;
    const oval: Oval = [GARDEN[0] + 0.12, GARDEN[1] + 0.12];
    round(oval, 144, (a, b, _i, angle) => {
      if ((k === 2 && byTrain(oval)(angle)) || (k === 1 && atGate(angle)) || (k === 3 && atBridge(onOval(oval, angle), -0.2))) return;
      const first = position.length / 3;
      position.push(...lift(a, y), ...lift(b, y), ...lift(b, y + 1.05), ...lift(a, y + 1.05));
      index.push(first, first + 1, first + 2, first, first + 2, first + 3);
    });
  });
  // Along the bridge too.
  for (const side of [-BRIDGE.half, BRIDGE.half]) {
    const end = bridgeEnd(PARK.inner, side);
    const [a, b] = [place(-end, BRIDGE.across + side), place(end, BRIDGE.across + side)];
    const [y, first] = [GROUND + LEVELS[4] + 0.1, position.length / 3];
    position.push(...lift(a, y), ...lift(b, y), ...lift(b, y + 1.05), ...lift(a, y + 1.05));
    index.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  g.setIndex(index);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

/** The water: a hollow column, drawn in as it falls. `uv.x` never reaches the edges that the material fades. */
export function water(): BufferGeometry {
  const [x, z] = POOL.at;
  const position: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  const [top, rows, sides] = [GROUND + onProfile(0)[1] - 0.9, 26, 48];
  for (const [r0, r1, turn] of [[OCULUS.radius - 0.7, 3.3, 0], [OCULUS.radius - 1.2, 2.6, 0.4]] as const) {
    const first = position.length / 3;
    for (let i = 0; i <= rows; i++) {
      const f = i / rows;
      const drop = f * (top - FLOOR - 0.1);
      const r = r0 + (r1 - r0) * Math.sqrt(f);
      for (let k = 0; k <= sides; k++) {
        const a = (k / sides) * FULL + turn;
        const rag = 1 + 0.05 * f * Math.sin(a * 5 + f * 3);
        position.push(x + Math.cos(a) * r * rag, top - drop, z + Math.sin(a) * r * rag);
        uv.push(0.2 + 0.6 * Math.abs((2 * k) / sides - 1), drop);
      }
    }
    for (let i = 0; i < rows; i++) for (let k = 0; k < sides; k++) {
      const a = first + i * (sides + 1) + k;
      index.push(a, a + 1, a + sides + 1, a + 1, a + sides + 2, a + sides + 1);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(index);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

/** Spray where the water lands. */
export function spray(): BufferGeometry {
  const r = random(23);
  const [x, z] = POOL.at;
  const position: number[] = [];
  const uv: number[] = [];
  const puff: number[] = [];
  const index: number[] = [];
  for (let i = 0; i < 26; i++) {
    const [a, d, size] = [r() * FULL, 1.5 + r() * 5.5, 1.8 + r() * 2.2];
    const first = position.length / 3;
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]] as const) {
      position.push(x + Math.cos(a) * d, FLOOR + 0.5 + size * 0.3, z + Math.sin(a) * d);
      uv.push(u, v);
      puff.push(size, i * 1.37);
    }
    index.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(position.map((_, i) => (i % 3 === 1 ? 1 : 0))), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setAttribute('puff', new BufferAttribute(new Float32Array(puff), 2));
  g.setIndex(index);
  g.computeBoundingSphere();
  g.boundingSphere!.radius += 5;
  return g;
}

/** Leaves that hang over the edges of the galleries and cover the walls of the hillsides. */
export function hanging(near: boolean): BufferGeometry {
  const b = new PlantBuilder();
  const r = random(61);
  const LOOKS: [Sprite, string, number][] = [['broad', '#cfe49c', 0.5], ['feather', '#bfdc94', 0.6], ['paddle', '#d8ec98', 0.55], ['broad', '#aacb88', 0.5]];
  const [at, out, right, up, normal, tint] = [new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Color()];
  const leaf = (p: Point, y: number, dx: number, dz: number): void => {
    const [sprite, colour, half] = LOOKS[Math.floor(hash(Math.floor(p[0] / 5), Math.floor(p[1] / 5), 2) * 2.5 + r() * 1.5)]!;
    const size = half * (near ? 1 : 1.9) * (0.7 + r() * 0.6);
    out.set(dx, 0, dz);
    at.set(p[0] + dx * 0.15, y, p[1] + dz * 0.15);
    right.set(-dz, 0, dx).applyAxisAngle(out, (r() - 0.5) * 1.2);
    up.set(0, 0.75, 0).addScaledVector(out, 0.4 + r() * 0.5).normalize();
    right.addScaledVector(up, -right.dot(up)).normalize();
    normal.set(out.x * 0.5, 1, out.z * 0.5).normalize();
    b.card(at, right.multiplyScalar(size), up.multiplyScalar(size), sprite, normal, tint.set(colour), 0.65 + r() * 0.45);
  };
  const each = near ? 1 : 0.28;
  LEVELS.slice(1).forEach((h, k) => {
    const count = Math.round(2600 * each);
    for (let i = 0; i < count; i++) {
      const a = ((i + r()) / count) * FULL;
      const bare = noTrough(k, a);
      const p = onOval(bare ? GARDEN : [GARDEN[0] - TROUGH, GARDEN[1] - TROUGH], a);
      if ((k === 2 && byTrain(GARDEN)(a)) || (k === 1 && atGate(a)) || (k === 3 && atBridge(p, 0.2))) continue;
      const [u, v] = [Math.cos(a) / GARDEN[0], Math.sin(a) / GARDEN[1]];
      const l = Math.hypot(u, v);
      const o = place(-u / l, -v / l);
      const m = place(0, 0);
      leaf(p, GROUND + h + 0.4 - r() * r() * (0.8 + 1.9 * hash(Math.floor(a * 14), k, 4)), o[0] - m[0], o[1] - m[1]);
    }
  });
  for (const { inner, y } of HILLS) {
    for (let i = 1; i < HILL.lengths; i++) {
      for (let k = 0; k < HILL_PARTS; k++) {
        if (isBend(i - 1, k)) continue;
        const [p, q] = [inner[i]![k]!, inner[i]![k + 1]!];
        const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
        for (let j = 0; j < 9 * each; j++) {
          const f = r();
          leaf([p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f], y[i]![k]! + 0.3 - r() * Math.max(0.6, (y[i]![k]! - y[i - 1]![k]!) * 0.5), (q[1] - p[1]) / -l, (q[0] - p[0]) / l);
        }
      }
    }
  }
  return withoutSway(b.geometry());
}

/** A mixed bank: mostly low green, some large leaves and flowers. `pick` runs from 0 to 1. */
const low = (pick: number, at: Point, h: number, r: () => number): Plant =>
  pick < 0.62 ? plant('bed', at, h, 0.7 + r() * 0.8, r() * 6) : pick < 0.84 ? plant('heliconia', at, h, 0.42 + r() * 0.38, r() * 6) : pick < 0.94 ? plant('pinkBed', at, h, 0.7 + r() * 0.5, r() * 6) : plant('yellowBed', at, h, 0.6 + r() * 0.4, r() * 6);

const plant = (kind: Plant['kind'], [x, z]: Point, y: number, scale: number, turn: number): Plant => ({ kind, x, z, y, scale, turn });

/** Tree ferns, palms and flowers on the banks of one hillside. */
export function hillPlants(side: 0 | 1): Plant[] {
  const { inner, outer, y } = HILLS[side];
  const out: Plant[] = [];
  const r = random(91 + side);
  for (let i = 0; i + 1 < HILL.lengths; i++) {
    for (let k = 0; k < HILL_PARTS; k++) {
      if (isBend(i, k)) continue;
      const [b, e] = [outer[i]![k]!, inner[i + 1]![k]!];
      const [p, u] = [y[i]![k]!, y[i + 1]![k]!];
      for (let j = 0; j < 6; j++) {
        const [f, g, pick] = [0.12 + r() * 0.52, r(), r()];
        const next = outer[i]![k + 1]!;
        const at: Point = [b[0] + (e[0] - b[0]) * f + (next[0] - b[0]) * g, b[1] + (e[1] - b[1]) * f + (next[1] - b[1]) * g];
        const h = p + 0.42 + ((f / 0.72) * ((u - p) * 0.55 - 0.12));
        // Tall ones only where there is room below the train.
        const under = Math.abs(locate(at)[1] - TRACK.across) < 5 ? GROUND + TRACK.top - TRACK.deep - h : 99;
        if (pick > 0.975 && under > 7.5) out.push(plant('palm', at, h, 0.6 + r() * 0.6, r() * 6));
        else if (pick > 0.74 && under > 8) out.push(plant('forest', at, h - 0.1, 0.8 + r() * 0.55, r() * 6));
        else if (pick > 0.68 && under > 4.5) out.push(plant('fern', at, h, 0.4 + r() * 0.75, r() * 6));
        else out.push(low(r(), at, h, r));
      }
    }
  }
  return out;
}

export function bedPlants(): Plant[] {
  const out: Plant[] = [];
  const random3 = random(17);
  for (const { at: [x, z], r } of BEDS) {
    const top = FLOOR + BED_KERB;
    for (let i = 0; i < r * r * 2.6; i++) {
      const [a, d, pick] = [random3() * FULL, Math.sqrt(random3()) * (r - 0.8), random3()];
      const p: Point = [x + Math.cos(a) * d, z + Math.sin(a) * d];
      const h = top + 0.4 * (1 - d / r);
      out.push(pick > 0.93 ? plant('fern', p, h, 0.5 + random3() * 0.5, a) : low(random3(), p, h, random3));
    }
    out.push(plant('palm', [x, z], top + 0.3, 0.9 + random3() * 0.6, random3() * 6));
    for (let i = 0; i < r * 2; i++) {
      const [a, d] = [random3() * FULL, (0.35 + 0.45 * random3()) * r];
      out.push(plant('forest', [x + Math.cos(a) * d, z + Math.sin(a) * d], top + 0.1, 0.9 + random3() * 0.8, random3() * 6));
    }
  }
  return out;
}

/** The trees and bushes in the troughs along the galleries, between two angles. */
export function troughPlants(from: number, to: number): Plant[] {
  const out: Plant[] = [];
  const r = random(Math.round(from * 100) + 41);
  LEVELS.slice(1).forEach((h, k) => {
    for (let a = from; a < to; ) {
      const [length, width] = [GARDEN[0] - TROUGH * (0.3 + r() * 0.5), GARDEN[1] - TROUGH * (0.3 + r() * 0.5)];
      // About as far apart on the long sides as on the round ends.
      const metre = 1 / Math.hypot(length * Math.sin(a), width * Math.cos(a));
      const p = onOval([length, width], a);
      a += metre * (0.55 + r() * 0.5);
      if (noTrough(k, a) || noTrough(k, a - metre)) continue;
      const y = GROUND + h + 0.28;
      // Here and there a gap to look through.
      const open = hash(Math.floor(a * 16), k, 21) < 0.16;
      const pick = r();
      if (pick < 0.46 && !open) out.push(plant('forest', p, y, 0.62 + r() * 0.42, r() * 6));
      else if (pick < 0.52 && !open) out.push(plant('fern', p, y, 0.7 + r() * 0.5, r() * 6));
      else out.push(low(r(), p, y, r));
    }
  });
  return out;
}

/** Edges of the beds on both sides of the way round the park: `[inner oval, outer oval]`. */
export const PARK_BEDS: [Oval, Oval][] = [
  [[PARK.inner[0] + 0.6, PARK.inner[1] + 0.6], [79.7, 54.7]],
  [[85.4, 60.4], [89.6, 64.6]],
];
/** Gaps in those beds, to stop and look over the edge. */
export const parkGap = (a: number, row: number): boolean => (row === 0 && Math.sin(a) > -0.76 && Math.sin(a) < -0.6) || ((a / FULL) * 14 + (row ? 0.5 : 0)) % 1 < 0.16;

export function park(near: boolean): BufferGeometry {
  const s = new Shape();
  const n = near ? 168 : 84;
  const y = GROUND + LEVELS[4];
  PARK_BEDS.forEach(([inner, outer], row) => {
    const skip = (a: number): boolean => parkGap(a, row);
    s.use('#4c3d2b', PAINT.planted);
    ringFloor(s, inner, outer, y + 0.4, n, false, skip);
    s.use(STONE, PAINT.stonework);
    band(s, inner, y, y + 0.5, n, true, skip);
    band(s, outer, y, y + 0.5, n, false, skip);
  });
  return s.geometry();
}

export function parkPlants(from: number, to: number): Plant[] {
  const out: Plant[] = [];
  const r = random(Math.round(from * 100) + 3);
  const y = GROUND + LEVELS[4] + 0.4;
  PARK_BEDS.forEach(([inner, outer], row) => {
    for (let a = from; a < to; a += 0.0095) {
      if (parkGap(a - 0.02, row) || parkGap(a + 0.02, row)) continue;
      const f = 0.15 + r() * 0.7;
      const pick = r();
      const p = onOval([inner[0] + (outer[0] - inner[0]) * f, inner[1] + (outer[1] - inner[1]) * f], a);
      out.push(pick > 0.95 ? plant(row ? 'olive' : 'fern', p, y, row ? 0.85 + r() * 0.2 : 0.6 + r() * 0.3, r() * 6) : low(r(), p, y, r));
    }
  });
  return out;
}
