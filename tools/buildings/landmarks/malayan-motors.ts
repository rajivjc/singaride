/**
 * The former Malayan Motors showroom, 14 and 16 Orchard Road: a stepped front under a big
 * half-round gable with a scalloped edge, a window tower in the middle, and three tiled halls behind.
 *
 * The front is from photos of 2023 and September 2026, after the restoration that uncovered its dark
 * grey plaster. The back is from July 2023, so its colours today are a guess. All heights are estimates.
 */
import type { Site } from '../generic.ts';
import type { Paint, V3 } from '../mesh.ts';
import { Face } from '../relief.ts';
import { orient, type P } from '../shape.ts';
import { lowest } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { paint } from './kit.ts';

const TILE = '115_122';
const ID = 'a8c15077';

const PLASTER = paint('#94928e');
const TRIM = paint('#807e7a');
const SHADE = paint('#666461');
const WHITE = paint('#dad6cb');
const CREAM = paint('#d6cbb2');
const RUST = paint('#a9603f');
const POST = paint('#7d3b33');
const PANES = paint('#93a0a4', 'curtain', 'aluminium', 21);
const SHOP = paint('#4d575b', 'curtain', 'aluminium', 22);
const TOWER_GLASS = paint('#37434e', 'curtain', 'aluminium', 23);
const TILES = paint('#a4583c', 'roof');
const FLAT_ROOF = paint('#9b9890', 'roof');
const GLOBE = paint('#e6e2d6');
const IRON = paint('#8a7f74', 'metal');
const STEEL = paint('#8b8d8c', 'metal');

/** Heights above the ground. */
const GROUND = 5.2;
const LEDGE = 9.6;
const PARAPET = 16;
/** How far back the tall front part reaches, and how thick its gable is. */
const DEEP = 8;
const THICK = 0.5;
/** Half the width of the gable, and its rise above the parapet. */
const HALF = 9;
const RISE = 7;
const LOBES = 9;

/** The edge of the gable from left to right: hollow curves between points that stand on an ellipse. */
function scallops(): P[] {
  const point = (i: number): P => { const a = Math.PI * (1 - i / (2 * LOBES)); return [Math.cos(a) * HALF, Math.sin(a) * RISE]; };
  const edge: P[] = [];
  for (let i = 0; i < 2 * LOBES; i++) {
    const [p, q] = [point(i), point(i + 1)];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    for (let k = i ? 1 : 0; k <= 6; k++) {
      const t = k / 6;
      const dip = Math.sin(t * Math.PI) * l * 0.2;
      edge.push([p[0] + (q[0] - p[0]) * t + ((q[1] - p[1]) / l) * dip, p[1] + (q[1] - p[1]) * t - ((q[0] - p[0]) / l) * dip]);
    }
  }
  return edge.map(([x, y]) => [x, Math.max(0, y)]);
}

/** A half-round wall seen from one side, with a flat middle at (0, 0). */
function halfRound(f: Face, mid: number, y: number, out: number, edge: P[], p: Paint): void {
  const at = ([x, h]: P): V3 => f.at(mid + x, y + h, out);
  for (let i = 0; i + 2 < edge.length; i += 2) f.mesh.quad(at([0, 0]), at(edge[i + 2]!), at(edge[i + 1]!), at(edge[i]!), p);
}

/** Tall windows side by side under one curve. */
function fan(f: Face, mid: number, y: number, bays: P[], wide: number, high: number, out: number): void {
  for (const [x0, x1] of bays) {
    const top = (x: number): number => y + high * Math.sqrt(Math.max(0, 1 - (x / wide) ** 2));
    const n = 4;
    for (let i = 0; i < n; i++) {
      const [a, b] = [x0 + ((x1 - x0) * i) / n, x0 + ((x1 - x0) * (i + 1)) / n];
      const v = (h: number): number => (h - y) / 1.3;
      const [ha, hb] = [top(a), top(b)];
      // Two quads keep the panes level under the slanting top.
      const low = Math.min(ha, hb);
      f.mesh.quad(f.at(mid + a, y, out), f.at(mid + b, y, out), f.at(mid + b, low, out), f.at(mid + a, low, out), PANES, [i / 8, 0, (i + 1) / 8, v(low)]);
      f.mesh.quad(f.at(mid + a, low, out), f.at(mid + b, low, out), f.at(mid + b, hb, out), f.at(mid + a, ha, out), PANES, [i / 8, v(low), (i + 1) / 8, v(low) + 0.05]);
    }
  }
}

/** A square vent with a cross in it. */
function vent(f: Face, u: number, y: number, size = 0.62): void {
  const h = size / 2;
  f.flat(u - h, u + h, y - h, y + h, 0.02, SHADE);
  const w = 0.09;
  for (const s of [1, -1]) {
    f.mesh.quad(f.at(u - h, y - s * h - w, 0.05), f.at(u + h, y + s * h - w, 0.05), f.at(u + h, y + s * h + w, 0.05), f.at(u - h, y - s * h + w, 0.05), PLASTER);
  }
}

/** The front on Orchard Road. Distances are measured from its middle. */
function front(site: Site, f: Face, g: number): void {
  const { mesh, details } = site;
  const m = f.length / 2;
  const fine = f.on(details);

  // Ground floor, painted white: three tall bays with white bars between square piers, and shops outside.
  const set = 0.35;
  f.flat(0, f.length, g + 4.7, g + GROUND, 0, PLASTER);
  f.flat(m - 7.4, m + 7.4, g + 4.35, g + 4.7, 0, WHITE);
  f.flat(m - 7.4, m + 7.4, g - 0.3, g + 0.12, -set, WHITE);
  mesh.panel(f.at(m - 7.4, g + 4.35, -set), f.at(m + 7.4, g + 4.35, -set), f.at(m + 7.4, g + 4.35, 0), f.at(m - 7.4, g + 4.35, 0), WHITE);
  for (const [x0, x1] of [[-6.4, -2.6], [-1.75, 1.75], [2.6, 6.4]] as const) {
    f.glass(m + x0, m + x1, g + 0.12, g + 4.35, -set, SHOP, [1, 1]);
    const bar = (a: number, b: number, y0: number, y1: number): void => fine.block(m + a, m + b, g + y0, g + y1, -set, -set + 0.09, WHITE);
    for (const y of [3.05, 4.27, 0.12]) bar(x0, x1, y, y + 0.13);
    for (const y of [2.85, 3.3, 4.1]) bar(x0, x1, y, y + 0.04);
    const parts = x1 - x0 < 3.6 ? 7 : 3;
    for (let i = 0; i <= parts; i++) { const x = x0 + ((x1 - x0) * i) / parts; bar(x - 0.035, x + 0.035, 0.12, i % (parts === 7 ? 7 : 1) ? 3.05 : 4.35); }
    for (const x of [x0 + 0.33 * (x1 - x0), x0 + 0.67 * (x1 - x0)]) bar(x - 0.03, x + 0.03, 3.05, 4.35);
  }
  for (const [x0, x1] of [[-7.4, -6.4], [-2.6, -1.75], [1.75, 2.6], [6.4, 7.4]] as const) f.block(m + x0, m + x1, g - 0.3, g + 4.7, -set, 0.12, WHITE);
  for (const x of [-0.55, 0, 1.2]) mesh.turned(...f.spot(m + x, 0.75), [[0.02, g + 4.12], [0.17, g + 4.2], [0.2, g + 4.32], [0.17, g + 4.44], [0.02, g + 4.52]], 10, GLOBE);
  for (const s of [-1, 1]) {
    const [o0, o1] = s < 0 ? [0, m - 7.4] : [m + 7.4, f.length];
    const [w0, w1] = [o0 + (s < 0 ? 0.7 : 0.35), o1 - (s < 0 ? 0.35 : 0.7)];
    f.flat(o0, o1, g + 4.4, g + 4.7, 0, WHITE);
    f.glass(w0, w1, g + 3.3, g + 4.4, -0.2, SHOP, [6, 2]);
    f.flat(o0, o1, g + 2.45, g + 3.3, 0, WHITE);
    for (const [a, b] of [[o0, w0], [w1, o1]] as const) f.flat(a, b, g - 0.3, g + 4.7, 0, WHITE);
    f.block(o0, o1, g + 2.45, g + 2.53, 0, 0.07, CREAM);
    // A white door, then a wide window behind a woven screen.
    const [d0, d1] = [w0, w0 + 1.15];
    f.flat(d0, d1, g - 0.3, g + 2.45, -0.06, WHITE);
    fine.block(d1 - 0.22, d1 - 0.18, g + 0.8, g + 1.5, -0.06, 0.02, STEEL);
    f.flat(d1, w1, g - 0.3, g + 0.5, 0, WHITE);
    f.flat(d1, w1, g + 0.5, g + 2.45, -0.15, paint('#5d655c'));
    for (let i = 0; i <= 5; i++) { const u = d1 + ((w1 - d1) * i) / 5; fine.block(u - 0.04, u + 0.04, g + 0.5, g + 2.45, -0.15, 0, WHITE); }
    for (let i = 1; i < 20; i++) fine.flat(d1 + ((w1 - d1) * i) / 20 - 0.012, d1 + ((w1 - d1) * i) / 20 + 0.012, g + 0.5, g + 2.45, -0.1, CREAM);
    for (let i = 1; i < 9; i++) fine.flat(d1, w1, g + 0.5 + i * 0.217, g + 0.53 + i * 0.217, -0.1, CREAM);
    // A light awning of glass over it.
    fine.block(o0 + 0.1, o1 - 0.1, g + 5, g + 5.05, 0, 1.7, paint('#a9b8b0'));
    for (let u = o0 + 0.5; u < o1; u += 1.2) fine.block(u, u + 0.05, g + 4.9, g + 5, 0, 1.7, STEEL);
  }

  // First floor: narrow windows outside, wide ones with small panes behind the balcony.
  const slim = { bays: 3, wide: 1.16, deep: 0.2, wall: PLASTER, glass: PANES } as const;
  for (const s of [-1, 1]) {
    const [z0, z1] = s < 0 ? [m - 12.4, m - 8.2] : [m + 8.2, m + 12.4];
    f.storey(g + GROUND, g + LEDGE, { ...slim, from: z0, to: z1, low: g + 6.5, high: g + 9, panes: [3, 5] });
    f.storey(g + LEDGE, g + 11.6, { ...slim, from: z0, to: z1, low: g + LEDGE + 0.25, high: g + 10.8, panes: [3, 2] });
    f.storey(g + 11.6, g + PARAPET, { ...slim, from: z0, to: z1, low: g + 12.2, high: g + 14, panes: [3, 4] });
    const [e0, e1] = s < 0 ? [0, z0] : [z1, f.length];
    f.flat(e0, e1, g + GROUND, g + PARAPET, 0, PLASTER);
    const [i0, i1] = s < 0 ? [m - 6.9, m - 2.3] : [m + 2.3, m + 6.9];
    f.storey(g + 11.6, g + PARAPET, { ...slim, bays: 4, from: i0, to: i1, wide: 0.94, low: g + 12.2, high: g + 14, panes: [3, 4] });
    const [j0, j1] = s < 0 ? [z1, i0] : [i1, z0];
    f.flat(j0, j1, g + 11.6, g + PARAPET, 0, PLASTER);
    for (let i = 0; i < 3; i++) vent(fine, z0 + 0.7 + i * 1.4, g + 14.8);
    for (let i = 0; i < 4; i++) vent(fine, i0 + 0.575 + i * 1.15, g + 14.8);
    for (const x of [7.55, 13.2]) {
      f.block(m + s * x - 0.6, m + s * x + 0.6, g + 14.2, g + 15.4, 0, 0.12, TRIM);
      fine.block(m + s * x - 0.22, m + s * x + 0.22, g + 14.65, g + 15.05, 0.12, 0.24, TRIM);
    }
  }
  f.flat(m - 2.3, m + 2.3, g + 11.6, g + PARAPET, 0, PLASTER);
  f.flat(m - 8.2, m + 8.2, g + LEDGE, g + 11.6, 0, PLASTER);
  f.storey(g + GROUND, g + LEDGE, { bays: 3, from: m - 8.2, to: m + 8.2, wide: 4.2, low: g + 6.4, high: g + 8.7, deep: 0.3, wall: CREAM, glass: SHOP, panes: [6, 2] });

  // The balcony on four brackets, and the slab over it that swings back into the ledge.
  const half = 7.5;
  f.block(m - half, m + half, g + 5.75, g + 6.35, 0, 2.4, WHITE);
  for (const x of [-7, -2.3, 2.3, 7]) f.block(m + x - 0.25, m + x + 0.25, g + 5.25, g + 5.75, 0, 2.2, PLASTER);
  const slab: P[] = [f.spot(0.02, 0), f.spot(0.02, 0.45), f.spot(m - 9.6, 0.45), f.spot(m - 8.9, 0.75), f.spot(m - 8.2, 2), f.spot(m - 7.4, 2.9), f.spot(m + 7.4, 2.9), f.spot(m + 8.2, 2), f.spot(m + 8.9, 0.75), f.spot(m + 9.6, 0.45), f.spot(f.length - 0.02, 0.45), f.spot(f.length - 0.02, 0)];
  mesh.prism(orient(slab), g + LEDGE - 0.28, g + LEDGE - 0.06, CREAM, CREAM, true);
  mesh.prism(orient(slab), g + LEDGE - 0.06, g + LEDGE + 0.04, RUST, FLAT_ROOF);
  for (const x of [-7.2, -2.9, 2.9, 7.2]) f.block(m + x - 0.06, m + x + 0.06, g + 6.35, g + LEDGE - 0.28, 2.14, 2.26, POST, true);
  mesh.turned(...f.spot(m, 1.9), [[0.38, g + 6.35], [0.38, g + LEDGE - 0.28]], 12, POST);
  // Iron bars that swell in the middle, under a rail.
  const rail = (a: Face, u0: number, u1: number, out: number): void => {
    a.block(u0, u1, g + 7.25, g + 7.31, out - 0.03, out + 0.03, POST, true);
    for (let u = u0 + 0.12; u < u1; u += 0.24) {
      a.mesh.tube([a.at(u, g + 6.35, out), a.at(u, g + 6.65, out + 0.12), a.at(u, g + 7.25, out)], 0.016, 3, IRON);
    }
  };
  rail(fine, m - half + 0.05, m + half - 0.05, 2.28);

  // The flat parapet beside the gable.
  for (const [a, b] of [[0, m - HALF], [m + HALF, f.length]] as const) f.block(a, b, g + PARAPET, g + PARAPET + 0.22, -0.4, 0.16, TRIM, true);

  tower(site, f, g);
}

/** The window tower: three sides with glass, under a cap that reaches out. */
function tower(site: Site, f: Face, g: number): void {
  const { mesh, details } = site;
  const m = f.length / 2;
  const plan = (grow: number): P[] => [f.spot(m - 2.4 - grow, 0), f.spot(m - 1.6 - grow * 0.6, 1.5 + grow), f.spot(m + 1.6 + grow * 0.6, 1.5 + grow), f.spot(m + 2.4 + grow, 0)];
  const [low, high] = [g + LEDGE, g + 20.6];
  const ring = plan(0);
  for (let i = 0; i < 3; i++) {
    const s = new Face(mesh, ring[i]!, ring[i + 1]!);
    const edge = i === 1 ? 0.45 : 0.3;
    const [y0, y1] = [g + 12, g + 19.8];
    s.storey(low, high, { bays: 1, wide: s.length - 2 * edge, low: y0, high: y1, deep: 0.12, wall: PLASTER, glass: i === 1 ? TOWER_GLASS : PANES, panes: i === 1 ? [2, 7] : [3, 14] });
    if (i === 1) {
      const c = s.on(details);
      c.block(s.length / 2 - 0.035, s.length / 2 + 0.035, y0, y1, -0.12, -0.04, WHITE);
      for (let k = 1; k < 7; k++) c.block(edge, s.length - edge, y0 + ((y1 - y0) * k) / 7 - 0.03, y0 + ((y1 - y0) * k) / 7 + 0.03, -0.12, -0.05, WHITE);
      c.block(edge, s.length - edge, g + 10.3, g + 11.6, 0, 0.05, TRIM);
    }
  }
  mesh.prism(orient(plan(0.25)), high, high + 0.3, TRIM, TRIM, true);
  mesh.prism(orient(plan(0.55)), high + 0.3, high + 0.7, TRIM, TRIM, true);
  mesh.loft(orient(plan(0.55)), high + 0.7, orient(plan(-0.4)), high + 1.3, TRIM);
  mesh.floor(orient(plan(-0.4)), high + 1.3, TRIM);
  // A flagpole on a stepped foot.
  const [x, z] = f.spot(m, 0.5);
  mesh.turned(x, z, [[0.75, high + 1.3], [0.7, high + 1.7], [0.3, high + 2.1], [0.24, high + 2.5], [0.34, high + 2.7], [0.1, high + 3]], 10, TRIM);
  mesh.turned(x, z, [[0.07, high + 3], [0.05, high + 9.4]], 6, STEEL);
  mesh.turned(x, z, [[0.02, high + 9.4], [0.12, high + 9.5], [0.02, high + 9.62]], 6, STEEL);
}

/** The big half-round gable, seen from both roads. */
function gable(site: Site, f: Face, g: number): void {
  const { mesh, details } = site;
  const m = f.length / 2;
  const y = g + PARAPET;
  const edge = scallops();
  halfRound(f, m, y, 0, edge, PLASTER);
  const behind = new Face(mesh, f.spot(f.length, -THICK), f.spot(0, -THICK));
  halfRound(behind, m, y, 0, edge, PLASTER);
  const row = (out: number, up: number): V3[] => edge.map(([x, h]) => f.at(m + x, y + h + up, out));
  mesh.sheet([row(0.16, -0.22), row(0.16, 0.06), row(-THICK - 0.16, 0.06), row(-THICK - 0.16, -0.22)], TRIM, [1, 1], true);
  f.block(m - 1.7, m + 1.7, y + RISE - 0.25, y + RISE + 0.25, -THICK - 0.2, 0.3, TRIM, true);

  for (const s of [-1, 1]) {
    const bays = ([[2.6, 3.6], [3.95, 4.95], [5.3, 6.15]] as P[]).map(([a, b]): P => (s < 0 ? [-b, -a] : [a, b]));
    fan(f, m, y + 0.75, bays, 6.4, 4.3, 0.03);
    const [a, b] = s < 0 ? [m - 7.6, m - 2.3] : [m + 2.3, m + 7.6];
    f.on(details).block(a, b, y + 0.38, y + 0.5, 0, 0.14, TRIM);
    for (let i = 0; i < 7; i++) {
      const t = 0.1 + i * 0.19;
      vent(f.on(details), m + s * Math.cos(t) * 7.2, y + 0.45 + Math.sin(t) * 5.35, 0.58);
    }
  }
  // At the back five tall windows stand under one curve.
  fan(behind, m, y + 0.7, [-3.9, -2.2, -0.5, 1.2, 2.9].map((x): P => [x, x + 1]), 4.6, 4.6, 0.03);
}

/** The three halls behind, each with its own tiled roof, ending in gables on Handy Road. */
function halls(site: Site, f: Face, g: number, deep: number): void {
  const { mesh, details } = site;
  const [eaves, ridge] = [g + 7.8, g + 10.5];
  const back = new Face(mesh, f.spot(f.length, -deep), f.spot(0, -deep));
  const fine = back.on(details);
  const wide = back.length / 3;
  back.storey(g - 0.3, g + 2.4, { bays: 9, wide: 2.3, low: g + 0.5, high: g + 1.9, deep: 0.2, wall: WHITE, glass: PANES, panes: [5, 3] });
  back.storey(g + 2.4, eaves, { bays: 3, wide: 7.6, low: g + 4.5, high: g + 7, deep: 0.25, wall: WHITE, glass: PANES, panes: [14, 5] });
  back.block(0, back.length, g + 2.6, g + 3.5, 0, 0.12, PLASTER);
  for (let i = 0; i <= 3; i++) back.block(Math.max(0, i * wide - 0.3), Math.min(back.length, i * wide + 0.3), g - 0.3, eaves, 0, 0.22, WHITE);
  for (let i = 0; i < 3; i++) {
    const [u0, u1] = [i * wide, (i + 1) * wide];
    const mid = (u0 + u1) / 2;
    back.mesh.quad(back.at(u0, eaves, 0), back.at(mid, eaves, 0), back.at(mid, eaves, 0), back.at(mid, ridge, 0), WHITE);
    back.mesh.quad(back.at(mid, eaves, 0), back.at(u1, eaves, 0), back.at(mid, ridge, 0), back.at(mid, ridge, 0), WHITE);
    const inner = -(deep - DEEP);
    mesh.quad(back.at(u0, eaves, 0.45), back.at(mid, ridge, 0.45), back.at(mid, ridge, inner), back.at(u0, eaves, inner), TILES, [0, 0, 5, 1]);
    mesh.quad(back.at(mid, ridge, 0.45), back.at(u1, eaves, 0.45), back.at(u1, eaves, inner), back.at(mid, ridge, inner), TILES, [0, 0, 5, 1]);
    for (const [a, b] of [[u0, mid], [mid, u1]] as const) {
      const [ya, yb] = a === u0 ? [eaves, ridge] : [ridge, eaves];
      mesh.sheet([[back.at(a, ya - 0.3, 0.45), back.at(b, yb - 0.3, 0.45)], [back.at(a, ya + 0.06, 0.45), back.at(b, yb + 0.06, 0.45)]], TILES, [1, 1], true);
      mesh.sheet([[back.at(a, ya - 0.3, 0), back.at(b, yb - 0.3, 0)], [back.at(a, ya - 0.3, 0.45), back.at(b, yb - 0.3, 0.45)]], TRIM, [1, 1], true);
    }
    fine.mesh.tube([back.at(mid, ridge + 0.05, 0.4), back.at(mid, ridge + 0.05, inner)], 0.12, 6, TILES);
  }
}

function malayanMotors(site: Site): void {
  const ring = site.city.outline(TILE, ID);
  const g = lowest(site, ring);
  const f = new Face(site.mesh, [43.5, 235.2], [70.2, 243.8]);
  const deep = 29.9;
  front(site, f, g);
  gable(site, f, g);
  halls(site, f, g, deep);
  // The sides are plain, and mostly hidden by the neighbour and by trees.
  const { mesh } = site;
  const l = f.length;
  mesh.wall(f.spot(l, 0), f.spot(l, -DEEP), g - 0.3, g + PARAPET, PLASTER);
  mesh.wall(f.spot(0, -DEEP), f.spot(0, 0), g - 0.3, g + PARAPET, PLASTER);
  mesh.wall(f.spot(l, -DEEP), f.spot(0, -DEEP), g + 7.5, g + PARAPET, PLASTER);
  mesh.wall(f.spot(l, -DEEP), f.spot(l, -deep), g - 0.3, g + 7.8, WHITE);
  mesh.wall(f.spot(0, -deep), f.spot(0, -DEEP), g - 0.3, g + 7.8, WHITE);
  mesh.floor(orient([f.spot(0, 0), f.spot(l, 0), f.spot(l, -DEEP), f.spot(0, -DEEP)]), g + PARAPET, FLAT_ROOF);
}

export default {
  models: [{ name: 'Former Malayan Motors showroom', tile: TILE, build: malayanMotors }],
  corrections: { [ID]: { hide: true, why: 'Modelled by hand' } },
} satisfies Landmark;
