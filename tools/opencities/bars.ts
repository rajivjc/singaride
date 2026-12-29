/** Blocks, bars and pins for the bridges, placed by a function that turns bridge metres into tile metres. */
import { shade } from '../buildings/landmarks/civic-district/face.ts';
import type { Mesh, Paint, V3 } from '../buildings/mesh.ts';
import type { P } from '../buildings/shape.ts';

export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
export const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i);

interface Bars {
  facet(to: Mesh, points: V3[], inside: V3, p: Paint): void;
  solid(to: Mesh, low: V3[], high: V3[], p: Paint, ends?: boolean): void;
  block(to: Mesh, s: P, v: P, h: P, p: Paint, top?: [P, P]): void;
  bar(to: Mesh, a: P, b: P, v: P, wide: number, tall: number, p: Paint): void;
  pin(to: Mesh, s: number, h: number, v0: number, v1: number, r: number, p: Paint): void;
}

/** `at` takes the metres along the bridge, across it and over the street. */
export function barsAt(at: (s: number, v: number, h: number) => V3): Bars {
  /** A flat piece, turned to face away from `inside`. */
  const facet = (to: Mesh, points: V3[], inside: V3, p: Paint): void => {
    const [a, b, c] = points as [V3, V3, V3];
    const d = points[3] ?? c;
    const [e, f] = [[0, 1, 2].map((k) => c[k]! - a[k]!), [0, 1, 2].map((k) => d[k]! - b[k]!)] as [V3, V3];
    const n: V3 = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
    const out = n[0] * (a[0] + c[0] - 2 * inside[0]) + n[1] * (a[1] + c[1] - 2 * inside[1]) + n[2] * (a[2] + c[2] - 2 * inside[2]);
    if (out >= 0) to.panel(a, b, c, d, p);
    else to.panel(d, c, b, a, p);
  };
  /** A solid between two outlines of four corners each. */
  const solid = (to: Mesh, low: V3[], high: V3[], p: Paint, ends = true): void => {
    const all = [...low, ...high];
    const inside = [0, 1, 2].map((k) => all.reduce((t, q) => t + q[k]!, 0) / 8) as V3;
    for (const i of range(4)) facet(to, [low[i]!, low[(i + 1) % 4]!, high[(i + 1) % 4]!, high[i]!], inside, p);
    if (!ends) return;
    facet(to, high, inside, p);
    facet(to, low, inside, shade(p, 0.8));
  };
  /** An upright block, or one that narrows towards its top. */
  const block = (to: Mesh, s: P, v: P, h: P, p: Paint, top: [P, P] = [s, v]): void => {
    const ring = ([s0, s1]: P, [v0, v1]: P, y: number): V3[] => [at(s0, v0, y), at(s1, v0, y), at(s1, v1, y), at(s0, v1, y)];
    solid(to, ring(s, v, h[0]), ring(...top, h[1]), p);
  };
  /** A bar with a flat section, from one point to another. */
  const bar = (to: Mesh, a: P, b: P, [va, vb]: P, wide: number, tall: number, p: Paint): void => {
    const run = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const [ds, dh] = [(-(b[1] - a[1]) / run) * tall * 0.5, ((b[0] - a[0]) / run) * tall * 0.5];
    const ring = ([s, h]: P, v: number): V3[] => [at(s - ds, v - wide / 2, h - dh), at(s - ds, v + wide / 2, h - dh), at(s + ds, v + wide / 2, h + dh), at(s + ds, v - wide / 2, h + dh)];
    solid(to, ring(a, va), ring(b, vb), p, false);
  };
  /** A round pin across the stays, closed at both ends. */
  const pin = (to: Mesh, s: number, h: number, v0: number, v1: number, r: number, p: Paint): void => {
    const path = [0, 0.001, 0.12, 0.13, 0.87, 0.88, 0.999, 1].map((t) => at(s, mix(v0, v1, t), h));
    const size = [0, 1.25, 1.25, 0.8, 0.8, 1.25, 1.25, 0];
    to.tube(path, (t) => r * size[Math.round(t * 7)]!, 10, p);
  };
  return { facet, solid, block, bar, pin };
}
