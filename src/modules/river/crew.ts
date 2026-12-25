import { cross, mix, paint, unit, type Paint, type Pen, type V3 } from './pen.ts';

export const SKIN = ['#8d5f44', '#a9775a', '#6b4532', '#b98a6c'].map((c) => paint(c));
export const SHIRTS = ['#b9bdb8', '#3d5f7d', '#a5473c', '#c39a45', '#4b6e56', '#7a5a76', '#cfc6b2', '#2f3a45'].map((c) => paint(c, 'fabric'));
const HAIR = ['#17130f', '#2a1c14', '#6d6a66'].map((c) => paint(c));
const TROUSERS = ['#2b3440', '#4d4a43', '#6d7681', '#1f2023'].map((c) => paint(c, 'fabric'));

export const pick = <T>(list: readonly T[], i: number): T => list[((i % list.length) + list.length) % list.length]!;

/** A round bar that gets thinner, closed at neither end. */
function limb(pen: Pen, a: V3, b: V3, r0: number, r1: number, p: Paint): void {
  pen.tube([a, b], (t) => mix(r0, r1, t), 5, p);
}

function head(pen: Pen, [u, y, v]: V3, n: number, hat?: Paint): void {
  pen.ball([u, y, v], 0.1, pick(SKIN, n), 0.125, 8);
  pen.ball([u - 0.015, y + 0.035, v], 0.112, hat ?? pick(HAIR, n >> 1), 0.105, 8);
  if (hat) pen.box(u + 0.05, u + 0.19, y + 0.035, y + 0.05, v - 0.075, v + 0.075, hat);
}

/** Shoulders to hips, wider across than it is deep. */
function trunk(pen: Pen, hips: V3, neck: V3, p: Paint): void {
  const up = unit([neck[0] - hips[0], neck[1] - hips[1], neck[2] - hips[2]]);
  const front = cross(up, [0, 0, 1]);
  const rows = ([[0, 0.12, 0.15], [0.55, 0.115, 0.17], [0.85, 0.11, 0.21], [1, 0.05, 0.08]] as const).map(([t, deep, wide]) => {
    const c = [0, 1, 2].map((k) => mix(hips[k]!, neck[k]!, t)) as V3;
    return Array.from({ length: 9 }, (_, i): V3 => {
      const a = (i / 8) * Math.PI * 2;
      const [f, s] = [Math.cos(a) * deep, Math.sin(a) * wide];
      return [c[0] + front[0] * f, c[1] + front[1] * f, c[2] + s];
    });
  });
  pen.sheet(rows, p, [0, 1, 2].map((k) => (hips[k]! + neck[k]!) / 2) as V3);
}

/** Someone sitting at the current frame's origin, facing +u, with the seat at y = 0. */
export function sitter(pen: Pen, n: number, shirt = pick(SHIRTS, n)): void {
  const legs = pick(TROUSERS, n);
  trunk(pen, [0, 0.05, 0], [-0.03, 0.6, 0], shirt);
  head(pen, [0.02, 0.73, 0], n, n % 5 === 2 ? pick(SHIRTS, n + 3) : undefined);
  for (const s of [-1, 1]) {
    limb(pen, [0, 0.07, s * 0.09], [0.42, 0.08, s * 0.11], 0.085, 0.06, legs);
    limb(pen, [0.42, 0.08, s * 0.11], [0.4, -0.36, s * 0.11], 0.058, 0.045, legs);
    limb(pen, [-0.02, 0.5, s * 0.21], [0.06, 0.26, s * 0.25], 0.05, 0.04, shirt);
    limb(pen, [0.06, 0.26, s * 0.25], [0.29, 0.17, s * 0.13], 0.036, 0.03, pick(SKIN, n));
  }
}

/** Someone standing at the current frame's origin, facing +u, with one or both hands held out. */
export function stander(pen: Pen, n: number, shirt = pick(SHIRTS, n), hat?: Paint, reach: readonly number[] = [1]): void {
  const legs = pick(TROUSERS, n);
  trunk(pen, [0, 0.86, 0], [0, 1.45, 0], shirt);
  head(pen, [0.03, 1.59, 0], n, hat);
  for (const s of [-1, 1]) {
    limb(pen, [0, 0.9, s * 0.09], [0.02, 0.04, s * 0.13], 0.09, 0.055, legs);
    const out = reach.includes(s);
    const elbow: V3 = out ? [0.16, 1.14, s * 0.27] : [-0.03, 1.12, s * 0.26];
    limb(pen, [0, 1.35, s * 0.21], elbow, 0.052, 0.042, shirt);
    limb(pen, elbow, out ? [0.42, 1.16, s * 0.18] : [0.05, 0.88, s * 0.25], 0.038, 0.03, pick(SKIN, n));
  }
}

/** Head and shoulders in 20 triangles, for boats a hundred metres off. `y` is the seat. */
export function dot(pen: Pen, u: number, v: number, y: number, tall: number, n: number, shirt = pick(SHIRTS, n)): void {
  pen.block(u, v, 0.26, 0.42, y, y + tall - 0.24, shirt, 'bottom');
  pen.block(u, v, 0.2, 0.2, y + tall - 0.24, y + tall, pick(n % 2 ? HAIR : SKIN, n), 'bottom');
}
