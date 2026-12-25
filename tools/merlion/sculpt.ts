/**
 * Sculpts the Merlion and its cub, and saves them for the building tiles.
 *
 *     node tools/merlion/sculpt.ts
 *
 * Metres, with the statue's foot at the origin: x forwards, y up, z to its right.
 * It is 8.6 m tall, as the National Archives publish; the shapes follow photos on
 * Wikimedia Commons. The face, body and tail are wrapped in one skin; the locks of
 * the mane and the scales are plates of their own, so that their edges stay crisp.
 */
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { normalsOf } from '../../src/world/prepare.ts';
import { packTile } from '../../src/world/tilefile.ts';
import { SHELL } from '../../src/modules/merlion/surface.ts';
import { Field, curve, egg, rod, type Shape, type V } from './field.ts';
import { simplify, wrap, type Skin } from './surface.ts';

const { PI, abs, cos, floor, hypot, max, min, sin } = Math;
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const clamp = (v: number): number => min(1, max(0, v));
const both = (make: (side: 1 | -1) => Shape[]): Shape[] => [...make(1), ...make(-1)];
/** Reads a table of numbers at a place between its rows. */
function look(table: readonly (readonly number[])[], at: number, column: number): number {
  let i = 1;
  while (i < table.length - 1 && table[i]![0]! < at) i++;
  const [a, b] = [table[i - 1]!, table[i]!];
  return mix(a[column]!, b[column]!, clamp((at - a[0]!) / (b[0]! - a[0]!)));
}

/** Loose plates: corners, how open to the sky each is, and triangles. */
class Plates {
  readonly position: number[] = [];
  readonly open: number[] = [];
  readonly normal: number[] = [];
  /** Only scales have one: see src/modules/merlion/surface.ts. */
  readonly skin: number[] = [];
  readonly index: number[] = [];

  /** A sheet of corners in rows, shaded smoothly within itself. Every face looks away from `core`, which may differ from column to column. */
  sheet(rows: (readonly [V, number])[][], core: V | ((column: number) => V), skin?: (row: number, column: number) => [number, number]): void {
    const first = this.open.length;
    const from = this.index.length;
    const wide = rows[0]!.length;
    rows.forEach((row, r) => row.forEach(([p, open], c) => {
      this.position.push(...p);
      this.open.push(open);
      this.skin.push(...(skin?.(r, c) ?? [0, 0]));
    }));
    const at = (i: number): V => [this.position[i * 3]!, this.position[i * 3 + 1]!, this.position[i * 3 + 2]!];
    for (let r = 0; r + 1 < rows.length; r++) {
      for (let c = 0; c + 1 < wide; c++) {
        const [a, b, d, e] = [first + r * wide + c, first + r * wide + c + 1, first + (r + 1) * wide + c, first + (r + 1) * wide + c + 1];
        const heart = typeof core === 'function' ? core(c) : core;
        for (const [i, j, k] of [[a, b, e], [a, e, d]] as const) {
          const [p, q, s] = [at(i), at(j), at(k)];
          const [u, v] = [[q[0] - p[0], q[1] - p[1], q[2] - p[2]], [s[0] - p[0], s[1] - p[1], s[2] - p[2]]] as const;
          const n = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!] as const;
          if (hypot(...n) < 1e-7) continue;
          const away = n[0] * (p[0] - heart[0]) + n[1] * (p[1] - heart[1]) + n[2] * (p[2] - heart[2]);
          away >= 0 ? this.index.push(i, j, k) : this.index.push(i, k, j);
        }
      }
    }
    const normal = normalsOf(Float32Array.from(this.position), this.index.slice(from));
    for (let i = first * 3; i < this.position.length; i++) this.normal.push(normal[i]!);
  }
}

// --- Body and tail ----------------------------------------------------------------

// Down the neck and the back, round under the belly, and up again in front as the tail.
const SPINE = curve([[-0.3, 6, 0], [-0.3, 4.8, 0], [-0.38, 3.6, 0], [-0.47, 2.6, 0], [-0.34, 1.85, 0], [0.1, 1.44, 0], [0.62, 1.38, 0], [1.1, 1.62, 0], [1.32, 2.15, 0], [1.29, 2.75, 0], [1.17, 3.3, 0]], 60);
const GIRTH = [[0, 1.18], [0.1, 1.22], [0.2, 1.13], [0.3, 1], [0.4, 0.84], [0.5, 0.62], [0.6, 0.45], [0.7, 0.42], [0.8, 0.37], [0.9, 0.3], [1, 0.25]] as const;
const girth = (t: number): number => look(GIRTH, t, 1);

/** Shell-shaped scales with ribs that fan out to a wavy rim. They get smaller as the body does. */
function scales(field: Field, fine: boolean): Plates {
  const out = new Plates();
  const length = SPINE.slice(1).reduce((l, p, i) => l + hypot(p[0] - SPINE[i]![0], p[1] - SPINE[i]![1]), 0);
  const on = (t: number, turn: number, lift: number): V => {
    const k = min(SPINE.length - 1.001, max(0, t * (SPINE.length - 1)));
    const i = floor(k);
    const [p, q] = [SPINE[i]!, SPINE[i + 1]!];
    const l = hypot(q[0] - p[0], q[1] - p[1]);
    const r = girth(t) + lift;
    const [nx, ny] = [-(q[1] - p[1]) / l, (q[0] - p[0]) / l];
    return [mix(p[0], q[0], k - i) + nx * cos(turn) * r, mix(p[1], q[1], k - i) + ny * cos(turn) * r, sin(turn) * r];
  };
  const around = 11;
  const wide = PI / around;
  let row = 0;
  for (let root = 0.02; root < 0.86; row++) {
    const r = girth(root);
    for (let i = 0; i < around; i++) {
      const turn = (i + (row % 2) / 2) * 2 * wide;
      const reach = max(0.17, r * 0.44) / length;
      const [mx, my, mz] = on(root + reach * 0.6, turn, 0.1 * r);
      if (field.distance(mx, my, mz) < 0.015 || hidden(mx, my, mz)) continue;
      const n = fine ? 10 : 4;
      const at = (j: number, far: number, sink = false): V => {
        const a = mix(-1.45, 1.45, j / n);
        return on(root + reach * cos(a) ** 0.8 * far, turn + wide * 1.28 * sin(a) * far, sink ? -0.02 : r * (0.035 + 0.1 * far * cos(a * 0.7) + 0.05 * far ** 3));
      };
      const line = (far: number, open: number): [V, number][] => Array.from({ length: n + 1 }, (_, j) => [at(j, far), open]);
      const core = on(root + reach * 0.5, turn, -0.5 * r);
      const fan = (row: number, j: number): [number, number] => [SHELL + mix(-1.45, 1.45, j / n), (fine ? [0.08, 0.66, 1] : [0.05, 1])[row]!];
      out.sheet(fine ? [line(0.08, 0.5), line(0.66, 0.93), line(1, 1)] : [line(0.05, 0.65), line(1, 1)], core, fan);
      const hinge = on(root - reach * 0.4, turn, 0.02);
      // The cub is two metres tall, so its rims are too thin to see.
      if (fine) out.sheet([line(1, 0.8), Array.from({ length: n + 1 }, (_, j) => [at(j, 0.93, true), 0.3])], hinge);
    }
    root += (r * 0.29) / length;
  }
  return out;
}

const HOLE: V = [0.7, 2.2, 0];
function body(): Shape[] {
  return [
    rod(SPINE, girth, 0),
    // It sits in the waves.
    egg([0.1, 0.7, 0], [1.25, 0.75, 0.85], 0.15),
    ...both((s) => [
      // The tail opens into two broad flukes that curl forwards at the top.
      rod(curve([[1.24, 2.95, s * 0.06], [1.08, 3.7, s * 0.24], [1.16, 4.5, s * 0.4], [1.45, 5.05, s * 0.46], [1.8, 5.4, s * 0.46]], 14), (t) => mix(0.27, 0.36, sin(min(1, t * 1.6) * PI)) - 0.13 * t ** 3, 0.06),
      rod(curve([[1.05, 3.6, s * 0.22], [1.02, 4.5, s * 0.3], [1.18, 5.05, s * 0.24], [1.36, 5.22, s * 0.22]], 8), (t) => mix(0.3, 0.13, t), 0.03),
      // Fins fan out of the curl, lying on the belly: some hug the hole, others open like petals.
      ...([[0.37, 0.38, 4.8, 1.5], [0.5, 0.62, 4.7, 1.4], [0.63, 0.92, 4.6, 1.5], [0.77, 1.3, 4.5, 2.45], [0.7, 1.62, 3.4, 2.12], [0.62, 1.9, 2.75, 1.86], [0.6, 2, 2.2, 1.6]] as const).map(([near, far, start, end]) => {
        const path = Array.from({ length: 13 }, (_, k): V => {
          const t = k / 12;
          const a = mix(start, end, t ** 0.85);
          const out = mix(near, far, t * t * (3 - 2 * t));
          const [x, y] = [HOLE[0] + cos(a) * out, HOLE[1] + sin(a) * out];
          const r = mix(0.95, 1.14, clamp((y - 2.2) / 1.4));
          return [x, y, s * max(0.2, Math.sqrt(max(0, r * r - (x + 0.42) ** 2)) * mix(1, 1.13, t))];
        });
        return rod(path, (t) => mix(0.075, 0.23, t ** 1.3) * (1 - t ** 9 * 0.45), 0);
      }),
    ]),
    // Daylight shows through the curl.
    egg(HOLE, [0.27, 0.36, 2], 0.05, { cut: true }),
    // The chest under the chin.
    egg([0.05, 5.35, 0], [1.22, 1.25, 1.02], 0.25),
    // What the mane lies on.
    egg([-0.42, 7.35, 0], [1.08, 1.2, 1.1], 0.1),
    egg([-0.27, 6.1, 0], [1.3, 1.5, 1.17], 0.1),
  ];
}

// --- Mane ---------------------------------------------------------------------------

/** How far the hair reaches back, forwards and sideways at each height, upside down for `look`. */
const HAIR = [[-8.62, 0.5, 0.36, 0], [-8.56, 0.75, 0.46, 0.28], [-8.38, 1.02, 0.55, 0.62], [-8.1, 1.22, 0.62, 0.86], [-7.7, 1.38, 0.78, 1.05], [-7.2, 1.48, 1, 1.16], [-6.6, 1.5, 1.24, 1.2], [-6, 1.5, 1.36, 1.22], [-5.2, 1.48, 1.4, 1.26], [-4.4, 1.47, 1.38, 1.3], [-3.7, 1.46, 1.36, 1.3]] as const;
/** Where the hair starts beside the face, as an angle from straight ahead. */
const EDGE = [[-8.62, 1.35], [-8.2, 1.42], [-7.5, 1.42], [-7, 1.32], [-6.6, 1.12], [-6.2, 0.82], [-5.8, 0.55], [-5.4, 0.42], [-4, 0.4]] as const;
const MIDDLE = -0.15;

function hair(share: number, y: number, lift: number, side: number): V {
  const a = mix(look(EDGE, -y, 1), PI, share);
  const fore = cos(a) > 0 ? look(HAIR, -y, 2) : look(HAIR, -y, 1);
  const [x, z] = [cos(a) * fore, sin(a) * look(HAIR, -y, 3)];
  const l = hypot(x, z) || 1;
  // Near the crown a lock lies flat, so it lifts upwards.
  const flat = clamp((y - 7.9) / 0.6);
  return [MIDDLE + x + (x / l) * lift * (1 - flat * 0.8), y + lift * flat, side * (z + (z / l) * lift * (1 - flat * 0.8))];
}

/** From and to, as shares of the way from face to nape; top and bottom; how many locks it lies over; strands. */
const LOCKS = [
  // Beside the cheek and down to the throat.
  [0, 0.07, 8.5, 5.55, 1.7, 1], [0.05, 0.13, 8.52, 5.1, 1.2, 1], [0.12, 0.33, 8.55, 4.2, 0.6, 2],
  // The short one over the flank, where the scales show below.
  [0.31, 0.42, 8.55, 5.4, 1.1, 2], [0.41, 0.52, 8.55, 5.6, 0.5, 1],
  // Three tiers down the back.
  [0.5, 0.74, 8.3, 4.35, 0.2, 2], [0.72, 1, 8.3, 3.95, 0, 2],
  [0.56, 0.78, 8.56, 5.6, 1.2, 2], [0.76, 1, 8.5, 5.2, 0.9, 2],
  [0.68, 0.86, 8.58, 6.75, 2.1, 2], [0.85, 1, 8.6, 6.45, 1.8, 1],
] as const;

/** Is this spot under the hair? */
function hidden(x: number, y: number, z: number): boolean {
  const a = Math.atan2(abs(z), x - MIDDLE);
  const edge = look(EDGE, -y, 1);
  const share = (a - edge) / (PI - edge);
  if (share < 0) return y > 4.9;
  return LOCKS.some(([from, to, , bottom]) => share >= from && share <= to && y > bottom + 0.3);
}

/** Long straight locks fall from the parting. Each lies on its neighbour and flares out at the cut end. */
function mane(rows: number, across: number): Plates {
  const out = new Plates();
  for (const side of [1, -1]) {
    for (const [from, to, top, bottom, layer, strands] of LOCKS) {
      for (let k = 0; k < strands; k++) {
        const [f0, f1] = [mix(from, to, k / strands), mix(from, to, (k + 1) / strands)];
        const spot = (u: number, v: number, sink = 0, below = 0): V => {
          // The cut end peaks in the middle of the whole lock.
          const w = (k + u) / strands;
          const end = bottom + 0.2 * (1 - abs(w * 2 - 1.1));
          // Corners lie closest together where it bends most, at the crown and the flare.
          const y = mix(top, end, 0.5 * v ** 1.5 + 0.5 * (1 - (1 - v) ** 1.7)) - below;
          const near = clamp(1 - (y - end) / 1.1);
          const wave = 0.012 * sin(v * 4 + from * 20 + k);
          // Hollow between raised rims, higher at the back edge.
          const hollow = 0.035 + 0.075 * u ** 2.2 + 0.035 * (1 - u) ** 5;
          return hair(mix(f0, f1, u) + wave, y, layer * 0.085 + hollow * clamp(v * 5) + 0.17 * near ** 2.4 - sink, side);
        };
        const core: V = [MIDDLE, 6, 0];
        const shade = (u: number, v: number): number => (0.72 + 0.28 * u ** 0.7) * (0.8 + 0.2 * clamp(v * 3));
        const us = Array.from({ length: across + 1 }, (_, i) => i / across);
        const vs = Array.from({ length: rows + 1 }, (_, i) => i / rows);
        // Its raised edge and its cut end are rounded over, and catch the light.
        const lip = 0.028;
        const line = (v: number, sink: number, below: number): (readonly [V, number])[] => [
          ...us.map((u) => [spot(u, v, sink, below), shade(u, v)] as const), [spot(1 + lip / (3.6 * (f1 - f0)), v, sink + lip, below), 0.9] as const,
        ];
        out.sheet([...vs.map((v) => line(v, 0, 0)), line(1, lip, lip * 0.8)], core);
        // Sides and the thick cut end.
        const deep = 0.2 + layer * 0.12;
        for (const u of [0, 1]) {
          const beside = (i: number): V => spot(0.5, vs[i]!, 0.1);
          out.sheet([vs.map((v) => [spot(u, v), 0.85] as const), vs.map((v) => [spot(u, v, deep), 0.4] as const)], beside);
        }
        const above = spot(0.5, 0.9);
        out.sheet([us.map((u) => [spot(u, 1), 0.6] as const), us.map((u) => [spot(u, 1, 0.24 + layer * 0.08), 0.25] as const)], [above[0], above[1] + 1.5, above[2]]);
      }
    }
  }
  return out;
}

/** Four thin folds on each cheek, where whiskers grow. */
function whiskers(field: Field, out: Plates): Plates {
  for (const s of [1, -1]) {
    for (let i = 0; i < 4; i++) {
      const point = (t: number, off: number): V => {
        const [x, y] = [1.62 - 0.4 * t - i * 0.02, 7.47 - i * 0.075 - 0.02 * i * t + 0.03 * sin(t * PI) + off];
        let z = 1;
        while (z > 0 && field.distance(x, y, s * z) > 0) z -= 0.005;
        return [x, y, s * (z + (off ? -0.01 : 0.034 * sin(PI * t)))];
      };
      out.sheet([0.024, 0, -0.024].map((off) => Array.from({ length: 7 }, (_, k) => [point(k / 6, off), off < 0 ? 0.35 : off ? 0.7 : 1] as const)), [1.4, 7.3, 0]);
    }
  }
  return out;
}

// --- Face ---------------------------------------------------------------------------

function face(): Shape[] {
  const line = (p: V[], n: number, r: (t: number) => number, blend: number): Shape => rod(curve(p, n), r, blend);
  return [
    egg([-0.1, 7.45, 0], [1.2, 1.08, 0.98], 0.15),
    // Forehead down to a long, broad nose.
    egg([0.42, 7.75, 0], [0.62, 0.62, 0.7], 0.25),
    line([[0.6, 8.02, 0], [0.95, 7.86, 0], [1.3, 7.72, 0], [1.6, 7.64, 0]], 8, (t) => mix(0.36, 0.27, t), 0.22),
    // Round muzzle with full lips.
    egg([1.12, 7.33, 0], [0.7, 0.42, 0.62], 0.2),
    ...both((s) => [
      egg([1.42, 7.3, s * 0.27], [0.4, 0.33, 0.33], 0.1),
      egg([0.55, 7.2, s * 0.6], [0.55, 0.6, 0.36], 0.25),
      // Upper lip hangs at the front.
      egg([1.6, 7.08, s * 0.16], [0.2, 0.17, 0.17], 0.08),
    ]),
    // Jaw. Then the open mouth is cut out in between.
    egg([0.85, 6.45, 0], [0.75, 0.33, 0.56], 0.16),
    egg([1.32, 6.42, 0], [0.32, 0.27, 0.36], 0.14),
    egg([0.35, 6.5, 0], [0.7, 0.7, 0.84], 0.2),
    egg([1.42, 6.84, 0], [0.88, 0.235, 0.5], 0.05, { lean: -0.06, cut: true }),
    egg([1.02, 6.68, 0], [0.42, 0.08, 0.26], 0.05),
    // Nose.
    egg([1.76, 7.62, 0], [0.16, 0.16, 0.32], 0.07),
    egg([1.86, 7.36, 0], [0.07, 0.16, 0.025], 0.05, { cut: true }),
    ...both((s) => [
      egg([1.88, 7.56, s * 0.17], [0.1, 0.075, 0.085], 0.03, { cut: true }),
      // The eye sits deep under a heavy brow.
      line([[1.02, 8.06, s * 0.2], [0.98, 8.17, s * 0.44], [0.72, 8.14, s * 0.7], [0.45, 7.95, s * 0.86]], 10, (t) => mix(0.15, 0.09, t), 0.1),
      egg([0.95, 7.9, s * 0.55], [0.3, 0.17, 0.26], 0.08, { cut: true }),
      egg([0.76, 7.88, s * 0.52], [0.2, 0.17, 0.2], 0),
      line([[1.02, 7.76, s * 0.36], [0.95, 7.71, s * 0.58], [0.68, 7.76, s * 0.78]], 8, () => 0.055, 0.05),
      // Fangs, with short teeth between.
      line([[1.58, 7.02, s * 0.25], [1.6, 6.78, s * 0.25]], 2, (t) => mix(0.075, 0.025, t), 0.02),
      line([[1.5, 6.6, s * 0.26], [1.5, 6.82, s * 0.27]], 2, (t) => mix(0.07, 0.025, t), 0.02),
      ...[0.06, 0.16].map((z) => egg([1.68, 6.92, s * z], [0.05, 0.08, 0.045], 0.01)),
      // Small upright ears.
      line([[0.28, 8.2, s * 0.78], [0.22, 8.45, s * 0.84], [0.14, 8.64, s * 0.84]], 6, (t) => mix(0.2, 0.03, t ** 1.4), 0.05),
      egg([0.38, 8.42, s * 0.85], [0.12, 0.2, 0.07], 0.03, { cut: true }),
    ]),
    // Locks meet under the chin.
    ...both((s) => [0, 1, 2].map((i) => line([[0.95 - i * 0.12, 6.2, s * (0.34 + i * 0.16)], [1.1 - i * 0.08, 5.7, s * (0.2 + i * 0.16)], [1.2 - i * 0.05, 5.1, s * (0.08 + i * 0.17)]], 8, (t) => mix(0.1, 0.14, t), 0.03))),
  ];
}

/** 0 in deep folds, 1 in the open: how much sky each corner sees. */
function openness(field: Field, skin: Skin): number[] {
  const n = skin.position.length;
  const normal = new Float64Array(n);
  for (let f = 0; f < skin.index.length; f += 3) {
    const [a, b, c] = [0, 1, 2].map((i) => skin.index[f + i]! * 3) as [number, number, number];
    const p = skin.position;
    const u = [0, 1, 2].map((i) => p[b + i]! - p[a + i]!);
    const v = [0, 1, 2].map((i) => p[c + i]! - p[a + i]!);
    const x = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!];
    for (const k of [a, b, c]) for (let i = 0; i < 3; i++) normal[k + i]! += x[i]!;
  }
  const out: number[] = [];
  for (let i = 0; i < n; i += 3) {
    const l = hypot(normal[i]!, normal[i + 1]!, normal[i + 2]!) || 1;
    let shut = 0;
    let full = 0;
    for (const [reach, weight] of [[0.04, 1.2], [0.09, 1], [0.17, 0.8], [0.28, 0.5]] as const) {
      const d = field.distance(
        skin.position[i]! + (normal[i]! / l) * reach, skin.position[i + 1]! + (normal[i + 1]! / l) * reach, skin.position[i + 2]! + (normal[i + 2]! / l) * reach);
      shut += (weight * max(0, reach - d)) / reach;
      full += weight;
    }
    out.push(max(0, 1 - (shut / full) * 1.25));
  }
  return out;
}

/** The face is what people look at, so it keeps more of its triangles. */
const care = (x: number, y: number, z: number): number => (y > 6 && x > 0.5 ? (hypot(x - 0.95, y - 7.9, abs(z) - 0.5) < 0.4 ? 30 : 9) : x > 0.2 && y > 1.5 ? 2.5 : 0.3);
const field = new Field([...body(), ...face()]);
console.time('sculpt');
const raw = wrap(field, [-1.9, 0.5, -1.6], [2.4, 8.9, 1.6], Number(process.argv[2] ?? 0.035));
console.timeEnd('sculpt');
console.log(raw.index.length / 3, 'triangles before simplifying');
/** Which way the field itself faces at each corner, so that few triangles still look round. */
function facing(field: Field, { position }: Skin): number[] {
  const out: number[] = [];
  const e = 0.012;
  for (let i = 0; i < position.length; i += 3) {
    const [x, y, z] = [position[i]!, position[i + 1]!, position[i + 2]!];
    const n = [field.distance(x + e, y, z) - field.distance(x - e, y, z), field.distance(x, y + e, z) - field.distance(x, y - e, z), field.distance(x, y, z + e) - field.distance(x, y, z - e)];
    const l = hypot(...n) || 1;
    out.push(n[0]! / l, n[1]! / l, n[2]! / l);
  }
  return out;
}

const pack = (material: string, { position, normal, skin, open, index }: Pick<Plates, 'position' | 'normal' | 'open' | 'index'> & { skin?: number[] }) => {
  console.log(`${material}: ${index.length / 3} triangles`);
  return {
    material,
    position: { values: position, type: 'i16' as const, scale: 1 / 1024 },
    normal: { values: normal, type: 'i16' as const, scale: 1 / 512 },
    ...(skin?.some(Boolean) ? { uv: { values: skin, type: 'i16' as const, scale: 1 / 128 } } : {}),
    color: { values: open.flatMap((o) => [o, o, o]), type: 'u16' as const, scale: 1 / 255 },
    index: new Uint16Array(index),
  };
};
const skins = ([['statue', 6000], ['cub', 2400]] as const).map(([name, target]) => {
  const skin = simplify(raw, target, care);
  return pack(name, { ...skin, normal: facing(field, skin), open: openness(field, skin) });
});
const meshes = [...skins, pack('mane', whiskers(field, mane(11, 4))), pack('cub-mane', mane(4, 2)), pack('scales', scales(field, true)), pack('cub-scales', scales(field, false))];
const bytes = await packTile({ layer: 'merlion', tx: 0, ty: 0, meshes });
await writeFile(join(import.meta.dirname, 'merlion.bin'), bytes);
console.log(`${Math.round(bytes.length / 1024)} KB`);
