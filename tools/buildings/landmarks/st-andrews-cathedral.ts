/**
 * St Andrew's Cathedral: white Gothic, with a tower and spire over the way in at the south end.
 *
 * Measured from six photos on Wikimedia Commons, which agree to about 0.3 m. Lengths come
 * from the mapped outline, and the top of the spire from the height the cathedral gives, 63.1 m.
 * In the frame, u runs from the spire towards the front and away from the nave, and n to the
 * right of that, towards North Bridge Road. The two sides differ a little in the real building.
 */
import type { Site } from '../generic.ts';
import type { Paint, V3 } from '../mesh.ts';
import type { P, Ring } from '../shape.ts';
import { Face, Frame, around, band, shade, slope, sweep } from './civic-district/face.ts';
import type { Landmark } from './index.ts';
import { groundAt, lit, paint, someoneIn } from './kit.ts';

const WHITE = paint('#e5e3dd');
const LEDGE = shade(WHITE, 1.02);
const DIM = shade(WHITE, 0.93);
const SLATE = paint('#4f4c49', 'tiles');
const LEAD = paint('#868a8d');
const EDGE = paint('#6b6c6b');
const GLASS = paint('#2c3135');
const SHUTTER = paint('#d5d3cb');
const FLOOR = paint('#8d8a84');

/** Where the spire stands, and the direction of the front. */
const frame = (): Frame => {
  const old = new Frame([132.1, 224.7], [142.3, 230.3]);
  return new Frame(old.p(5.25, -4.9), old.p(5.25, 5.1));
};

/** Nave: half its width, where it ends, and the heights of its eaves and ridge. */
const [NAVE, LAST, EAVES, RIDGE] = [5.9, -56.3, 14.9, 22.25];
/** The aisles: their walls on either side, the cornice and the balustrade. */
const aisle = (s: number): number => (s > 0 ? 10.45 : 9.3);
const [CORNICE, RAIL] = [8.05, 9.62];
/** The transepts: both long walls, how far they reach, their eaves and ridge. */
const [T0, T1] = [-41.75, -32.35];
const reach = (s: number): number => (s > 0 ? 32.3 : 29.5);
const [LOW, TOP] = [6.95, 14.6];

interface Work {
  site: Site;
  f: Frame;
  y: number;
  fine: boolean;
}

/** A wall seen from outside, on the side `s`, between two places along the church. */
const along = ({ site, f }: Work, s: number, n: number, a: number, b: number): Face =>
  s > 0 ? new Face(site, f.p(a, n), f.p(b, n)) : new Face(site, f.p(b, -n), f.p(a, -n));
/** Where `u` lies on such a wall. */
const spot = (s: number, u: number, a: number, b: number): number => (s > 0 ? u - a : b - u);

/** Eight corners round a point, two of its sides square to the church. */
function eight({ f }: Work, u: number, n: number, r: number): Ring {
  const [x, z] = f.p(u, n);
  const turn = Math.atan2(f.u[1], f.u[0]) + Math.PI / 8;
  return Array.from({ length: 8 }, (_, i): P => {
    const a = turn - (i / 8) * Math.PI * 2;
    return [x + Math.cos(a) * r, z + Math.sin(a) * r];
  });
}

const sides = (site: Site, ring: Ring, draw: (face: Face, i: number) => void): void => ring.forEach((p, i) => draw(new Face(site, p, ring[(i + 1) % ring.length]!), i));

/** A pointed line from (m - w / 2) up to `head` and down again, as points. */
const pointed = (m: number, w: number, head: number, count = 5): P[] => {
  const left = Array.from({ length: count + 1 }, (_, i): P => {
    const t = Math.PI - (i / count) * (Math.PI / 3);
    return [w / 2 + Math.cos(t) * w, head - w * 0.866 + Math.sin(t) * w];
  });
  return [...left, ...left.slice(0, count).reverse().map(([x, h]): P => [-x, h])].map(([x, h]): P => [m + x, h]);
};

function line(face: Face, points: P[], thick: number, n0: number, n1: number, p: Paint = WHITE): void {
  for (let i = 0; i + 1 < points.length; i++) {
    const [a, b] = [points[i]!, points[i + 1]!];
    if (Math.abs(b[0] - a[0]) < 0.01) face.box(a[0] - thick / 2, a[0] + thick / 2, Math.min(a[1], b[1]), Math.max(a[1], b[1]), n0, n1, p, face.work.details);
    else if (b[0] > a[0]) face.rake(a[0], a[1], b[0], b[1], thick, n0, n1, p, face.work.details);
    else face.rake(b[0], b[1], a[0], a[1], thick, n0, n1, p, face.work.details);
  }
}

/** A ring with four lobes, in stone. */
function foil(face: Face, u: number, h: number, r: number, n: number): void {
  const round = (cu: number, ch: number, q: number, count: number): P[] => Array.from({ length: count + 1 }, (_, i): P => [cu + Math.cos((i / count) * Math.PI * 2) * q, ch + Math.sin((i / count) * Math.PI * 2) * q]);
  const ring = (points: P[], cu: number, ch: number, k: number): void => {
    for (let i = 0; i + 1 < points.length; i++) {
      const [a, b] = [points[i]!, points[i + 1]!];
      const inner = ([x, y]: P): V3 => face.at(cu + (x - cu) * k, ch + (y - ch) * k, n);
      face.work.details.panel(inner(b), face.at(...b, n), face.at(...a, n), inner(a), WHITE);
    }
  };
  ring(round(u, h, r, 12), u, h, 0.8);
  for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) ring(round(u + x * r * 0.42, h + z * r * 0.42, r * 0.4, 8), u + x * r * 0.42, h + z * r * 0.42, 0.74);
}

/** Stone bars in a pointed window: lights with pointed heads, and lobed rings above. */
function tracery(face: Face, m: number, w: number, sill: number, head: number, lights: number, n: number, fine: boolean): void {
  const spring = head - w * 0.866;
  const t = 0.09;
  for (let i = 1; i < lights; i++) face.box(m - w / 2 + (w * i) / lights - t / 2, m - w / 2 + (w * i) / lights + t / 2, sill, spring, n, n + 0.09, WHITE, face.work.details);
  if (!fine) return;
  const each = w / lights;
  for (let i = 0; i < lights; i++) line(face, pointed(m - w / 2 + each * (i + 0.5), each, spring + each * 0.866, 3), t * 0.8, n, n + 0.08);
  if (lights === 2) foil(face, m, spring + w * 0.44, w * 0.2, n + 0.08);
  else if (lights === 3) {
    foil(face, m, spring + w * 0.55, w * 0.13, n + 0.08);
    for (const s of [-1, 1]) foil(face, m + s * w * 0.21, spring + w * 0.34, w * 0.1, n + 0.08);
  }
  const bars = Math.max(1, Math.round((spring - sill) / 1.05));
  for (let i = 1; i < bars; i++) face.box(m - w / 2, m + w / 2, sill + ((spring - sill) * i) / bars - 0.02, sill + ((spring - sill) * i) / bars + 0.02, n, n + 0.05, WHITE, face.work.details);
}

/** Sloping boards, as in the belfry. */
function slats(face: Face, a: number, b: number, low: number, high: number, n: number): void {
  const count = Math.round((high - low) / 0.2);
  for (let i = 0; i < count; i++) {
    const h = low + ((high - low) * i) / count;
    face.work.details.panel(face.at(a, h, n + 0.12), face.at(b, h, n + 0.12), face.at(b, h + 0.17, n + 0.02), face.at(a, h + 0.17, n + 0.02), SHUTTER);
  }
}

interface Deep {
  w: number;
  sill: number;
  head: number;
  depth: number;
  /** The window at the back. */
  inner: { w: number; sill: number; head: number; lights: number; boards?: number };
  /** Stone line over the arch. */
  hood?: boolean;
}

/** A wall from `a` to `b` with a deep pointed recess, and the real window at the back of it. */
function deep({ site, y, fine }: Work, face: Face, a: number, b: number, low: number, high: number, m: number, d: Deep): void {
  const { inner } = d;
  const steps = fine ? 2 : 1;
  let [at, middle, from, to]: [Face, number, number, number] = [face, m, a, b];
  for (let i = 0; i < steps; i++) {
    const w = d.w - i * 0.36;
    const head = y + d.head - i * 0.36;
    at.bay(from, to, i ? y + d.sill : low, i ? y + d.head : high, WHITE, { w, sill: y + d.sill, head, arch: 'pointed', fill: 'none', depth: d.depth / steps }, middle);
    at = new Face(site, at.xz(middle - w / 2, -d.depth / steps), at.xz(middle + w / 2, -d.depth / steps));
    [middle, from, to] = [w / 2, 0, w];
  }
  const shade2 = shade(WHITE, 0.97);
  const glass = someoneIn(at.at(middle, y + inner.sill), 0.55) ? lit(GLASS) : GLASS;
  at.bay(from, to, y + d.sill, y + d.head, shade2, { behind: glass, w: inner.w, sill: y + inner.sill, head: y + inner.head, arch: 'pointed', depth: 0.14, fill: 'dark' }, middle);
  at.quad(middle - inner.w / 2, middle + inner.w / 2, y + inner.sill, y + inner.head - inner.w * 0.866, -0.13, glass);
  tracery(at, middle, inner.w, y + inner.sill, y + inner.head, inner.lights, -0.12, fine);
  if (inner.boards) {
    at.quad(middle - inner.w / 2, middle + inner.w / 2, y + inner.sill, y + inner.boards, -0.1, shade(SHUTTER, fine ? 0.7 : 0.88));
    if (fine) slats(at, middle - inner.w / 2, middle + inner.w / 2, y + inner.sill, y + inner.boards, -0.1);
    at.box(middle - 0.06, middle + 0.06, y + inner.sill, y + inner.boards, -0.12, 0.04, WHITE, site.details);
  }
  if (d.hood !== false) {
    const arch = pointed(m, d.w + 0.22, y + d.head + 0.14, 5);
    line(face, arch, 0.13, 0, 0.11, LEDGE);
    for (const s of [0, arch.length - 1]) face.box(arch[s]![0] - 0.14, arch[s]![0] + 0.14, arch[s]![1] - 0.22, arch[s]![1], 0, 0.2, LEDGE, site.details);
  }
}

/** A buttress: each stage has a top, a depth, and the height where the slope above it ends. */
function buttress(face: Face, m: number, wide: number, base: number, stages: [number, number, number][]): void {
  const { mesh } = face.work;
  const [a, b] = [m - wide / 2, m + wide / 2];
  let from = base;
  stages.forEach(([top, d, end], i) => {
    const next = stages[i + 1]?.[1] ?? 0;
    face.box(a, b, from, top, 0, d, WHITE, undefined, false);
    // Two sloping stones, each with a small drip below.
    const mid = (d + next) / 2;
    const half = (top + end) / 2;
    for (const [n0, h0, n1, h1] of [[d, top, mid, half], [mid, half, next, end]] as const) {
      mesh.panel(face.at(a, h0, n0 + 0.07), face.at(b, h0, n0 + 0.07), face.at(b, h1, n1), face.at(a, h1, n1), LEDGE);
      face.quad(a, b, h0 - 0.09, h0, n0 + 0.07, LEDGE, face.work.details);
      for (const [u, out] of [[a, -1], [b, 1]] as const) {
        const [p, q, r, s] = [face.at(u, h0, n0), face.at(u, h0, 0), face.at(u, h1, 0), face.at(u, h1, n1)];
        if (out > 0) mesh.panel(p, q, r, s, WHITE);
        else mesh.panel(q, p, s, r, WHITE);
      }
    }
    from = end;
  });
}

/** Small steep gables on every side of a post, from `low` up. */
function gablets(site: Site, ring: Ring, low: number, high: number, n = 0.05): void {
  sides(site, ring, (face) => {
    const l = face.length;
    face.triangle([0, low], [l, low], [l / 2, high], n, WHITE);
    const back = -l * 0.7;
    const [a, b, t, e] = [face.at(0, low, n), face.at(l, low, n), face.at(l / 2, high, n), face.at(l / 2, high, back)];
    for (const tri of [[a, t, e], [t, b, e]] as V3[][]) {
      const v = site.mesh.vertex(tri[0]!, [0, 0], WHITE);
      site.mesh.vertex(tri[2]!, [1, 0], WHITE);
      site.mesh.vertex(tri[1]!, [1, 1], WHITE);
      site.mesh.triangle(v, v + 2, v + 1);
    }
  });
}

/** Four small leaves and a bud on a point. */
function finial({ site, f }: Work, u: number, n: number, y: number, size: number): void {
  const [x, z] = f.p(u, n);
  site.mesh.turned(x, z, [[size * 0.24, y - size * 0.08], [size * 0.3, y], [size * 0.12, y + size * 0.1], [size * 0.09, y + size * 0.4], [size * 0.2, y + size * 0.68], [0.01, y + size]], 6, LEDGE);
  site.details.box(x, z, ...f.u, size * 0.95, size * 0.16, y + size * 0.4, y + size * 0.58, LEDGE, LEDGE, true);
  site.details.box(x, z, ...f.n, size * 0.95, size * 0.16, y + size * 0.4, y + size * 0.58, LEDGE, LEDGE, true);
}

/** Tall blind panels with pointed heads on the sides of a post, and crossed bars between two rows. */
function panels(site: Site, ring: Ring, low: number, high: number, fine: boolean, crosses: number[] = []): void {
  sides(site, ring, (face) => {
    const l = face.length;
    const w = l * 0.64;
    if (!fine) return face.quad(0, l, low, high, 0, WHITE);
    face.bay(0, l, low, high, WHITE, { w, sill: low + 0.12, head: high - 0.12, arch: 'pointed', depth: 0.05, fill: 'none' });
    face.quad(l / 2 - w / 2, l / 2 + w / 2, low + 0.12, high - 0.12, -0.05, WHITE);
    for (const h of crosses) {
      for (const [down, tall] of [[1, 0.42], [-1, 0.32]] as const) {
        const curve = [-1, -0.75, -0.45, 0, 0.45, 0.75, 1].map((t): P => [l / 2 + (t * w) / 2, h - down * tall * t * t]);
        line(face, curve, 0.06, -0.05, 0.03, LEDGE);
      }
    }
    return undefined;
  });
}

/** A slim eight-sided spike on a shaft. */
function pinnacle(work: Work, u: number, n: number, y: number, r: number, shaft: number, gable: number, spike: number): void {
  const { site, fine } = work;
  const ring = eight(work, u, n, r);
  panels(site, ring, y, y + shaft, fine);
  gablets(site, eight(work, u, n, r * 1.14), y + shaft - gable * 0.12, y + shaft + gable, 0.02);
  site.mesh.loft(eight(work, u, n, r * 0.84), y + shaft, eight(work, u, n, 0.05), y + shaft + spike, WHITE);
  finial(work, u, n, y + shaft + spike - 0.1, r * 1.05);
}

/** A row of small pointed arches that hang from a ledge on brackets. */
function corbels(face: Face, a: number, b: number, low: number, high: number, count: number, out: number, fine: boolean): void {
  const front = new Face(face.work, face.xz(a, out), face.xz(b, out));
  const l = front.length;
  const each = l / count;
  if (!fine) {
    front.quad(0, l, low + (high - low) * 0.5, high, 0, WHITE);
    return;
  }
  front.row(0, l, count, low, high, WHITE, { w: each * 0.76, sill: low, head: high - 0.14, arch: 'pointed', depth: out, fill: 'none' });
  for (let i = 0; i <= count; i++) {
    const u = Math.min(l - each * 0.12, Math.max(each * 0.12, each * i));
    front.box(u - each * 0.14, u + each * 0.14, low - 0.42, low, -out, 0.04, LEDGE, face.work.details);
    front.box(u - each * 0.1, u + each * 0.1, low - 0.62, low - 0.42, -out, -out * 0.35, LEDGE, face.work.details);
  }
}

/** A balustrade of small arches with light between them. */
function balustrade(face: Face, a: number, b: number, low: number, high: number, fine: boolean, n = 0): void {
  face.slab(a, b, low, low + 0.16, n, 0.36, WHITE);
  face.slab(a, b, high - 0.18, high, n, 0.42, LEDGE);
  const count = Math.max(2, Math.round((b - a) / 0.62));
  const each = (b - a) / count;
  for (let i = 0; i <= count; i++) {
    const u = Math.min(b - 0.08, Math.max(a + 0.08, a + each * i));
    face.slab(u - 0.08, u + 0.08, low + 0.16, high - 0.18, n, 0.24, WHITE);
  }
  if (!fine) return;
  for (let i = 0; i < count; i++) {
    const m = a + each * (i + 0.5);
    line(new Face(face.work, face.xz(0, n), face.xz(face.length, n)), pointed(m, each - 0.12, high - 0.2, 2), 0.09, -0.1, 0.1);
  }
}

/** The eight-sided towers at the ends of the transepts. */
function turret(work: Work, u: number, n: number): void {
  const { site, y, fine } = work;
  const { mesh } = site;
  const ring = (r: number): Ring => eight(work, u, n, r);
  sweep(mesh, ring(1.24), true, [[0.26, y - 0.5], [0.26, y + 0.55], [0.1, y + 0.75], [0.1, y + 0.95], [0, y + 1.05]], LEDGE);
  panels(site, ring(1.24), y + 1, y + 7.25, fine, [2.6, 4.7].map((h) => y + h));
  sweep(mesh, ring(1.24), true, [[0, y + 7.15], [0.16, y + 7.3], [0.16, y + 7.45], [0, y + 7.55]], LEDGE);
  sides(site, ring(1.2), (face) => {
    const l = face.length;
    face.quad(0, l, y + 7.4, y + 8.6, 0, WHITE);
    if (!fine) return;
    face.box(l / 2 - 0.36, l / 2 + 0.36, y + 7.68, y + 8.4, 0, 0.04, LEDGE, site.details);
    foil(face, l / 2, y + 8.04, 0.31, 0.09);
  });
  sweep(mesh, ring(1.2), true, [[0, y + 8.45], [0.18, y + 8.6], [0.18, y + 8.72], [0, y + 8.85]], LEDGE);
  panels(site, ring(1.14), y + 8.7, y + 14.6, fine, [10.6, 12.6].map((h) => y + h));
  gablets(site, ring(1.25), y + 14.4, y + 16.1, 0.02);
  mesh.loft(ring(0.98), y + 14.6, ring(0.13), y + 22.5, WHITE);
  const [x, z] = work.f.p(u, n);
  mesh.turned(x, z, [[0.14, y + 22.4], [0.24, y + 22.5], [0.24, y + 22.66], [0.08, y + 22.74]], 8, LEDGE);
  // A wreath of leaves on the tip.
  const face = new Face(site, work.f.p(u, n), work.f.p(u + 1, n));
  const wreath = Array.from({ length: 9 }, (_, i): P => [Math.cos((i / 8) * Math.PI * 2) * 0.24, y + 23.02 + Math.sin((i / 8) * Math.PI * 2) * 0.24]);
  line(face, wreath, 0.1, -0.06, 0.06, LEDGE);
  for (const [a, b] of [[0.33, 0], [-0.33, 0], [0, 0.33]] as const) site.details.box(...work.f.p(u + a, n), ...work.f.u, 0.16, 0.14, y + 22.95 + b, y + 23.1 + b, LEDGE, LEDGE, true);
}

/** Nave, chancel and both aisles. */
function body(work: Work): void {
  const { site, f, y, fine } = work;
  const { mesh, details } = site;
  const base = y - 0.4;
  for (const s of [-1, 1]) {
    // Upper windows, six west of the transept and two east of it, and a wide one by the altar.
    const upper = (a: number, b: number, middles: number[], d: Deep): void => {
      const face = along(work, s, NAVE, a, b);
      const at = middles.map((u) => spot(s, u, a, b)).sort((p, q) => p - q);
      const edges = [0, ...at.slice(1).map((m, i) => (m + at[i]!) / 2), face.length];
      at.forEach((m, i) => deep(work, face, edges[i]!, edges[i + 1]!, y + 8, y + EAVES - 0.3, m, d));
      if (!fine) return;
      for (const e of edges.slice(1, -1)) {
        line(face, [[e - 0.5, y + 13.1], [e, y + 14], [e + 0.5, y + 13.1]], 0.12, 0, 0.1, LEDGE);
        face.box(e - 0.05, e + 0.05, y + 10.2, y + EAVES - 0.4, 0, 0.1, EDGE, details);
      }
    };
    const window: Deep = { w: 2.7, sill: 10.35, head: 13.9, depth: 0.7, inner: { w: 1.55, sill: 10.6, head: 13.1, lights: 3 } };
    upper(T1, -5.4, [-7.6, -11.75, -16.05, -20.4, -24.6, -28.8], window);
    upper(-50.9, T0, [-43.9, -48.2], window);
    upper(-55.6, -50.9, [-53.8], { w: 3.4, sill: 10.35, head: 14.1, depth: 0.5, inner: { w: 2.5, sill: 10.6, head: 13.5, lights: 4 } });
    along(work, s, NAVE, T0, T1).quad(0, T1 - T0, y + 8, y + EAVES, 0, WHITE);
    const eave = along(work, s, NAVE, LAST, -5.4);
    sweep(mesh, [eave.xz(0, 0), eave.xz(eave.length, 0)], false, [[0, y + EAVES - 0.5], [0.12, y + EAVES - 0.42], [0.12, y + EAVES - 0.25], [0.3, y + EAVES - 0.1], [0.36, y + EAVES + 0.02], [-0.3, y + EAVES + 0.06]], LEDGE);
    // Slates, in one slope on each side.
    slope(mesh, [eave.at(0, y + EAVES, 0.4), eave.at(eave.length, y + EAVES, 0.4), eave.at(eave.length, y + RIDGE, -NAVE), eave.at(0, y + RIDGE, -NAVE)], f.u, SLATE);

    // The aisles, with a window in every bay between buttresses.
    const n = aisle(s);
    const west = along(work, s, n, -28.1, -5);
    const x = (u: number): number => spot(s, u, -28.1, -5);
    const posts = [-24.05, -19.65, -15.15, -10.95];
    const bays: [number, number, number][] = [[-28.1, -24.05, -25.95], [-24.05, -19.65, -21.75], [-19.65, -15.15, -17.4], [-15.15, -10.95, -13.05]];
    for (const [p, q, m] of bays) {
      deep(work, west, Math.min(x(p), x(q)), Math.max(x(p), x(q)), base, y + CORNICE, x(m), { w: 2.75, sill: 0.9, head: 7.2, depth: 0.75, inner: { w: 1.4, sill: 1.1, head: 6.3, lights: 2, boards: 2.7 } });
    }
    for (const u of posts) buttress(west, x(u), 0.8, base, [[y + 2.5, 1.6, y + 3.45], [y + 5.9, 1.05, y + 7.15]]);
    // The bay by the tower is blind, with a door under a small arch.
    const [d0, d1, dm] = [Math.min(x(-10.95), x(-5)), Math.max(x(-10.95), x(-5)), x(-8.75)];
    west.bay(d0, d1, base, y + CORNICE, WHITE, { w: 2.7, sill: base, head: y + 7.2, arch: 'pointed', depth: 0.35, fill: 'none' }, dm);
    const blind = new Face(site, west.xz(dm - 1.35, -0.35), west.xz(dm + 1.35, -0.35));
    blind.bay(0, 2.7, base, y + 7.2, WHITE, { w: 1.6, sill: base, head: y + 4.55, arch: 'pointed', depth: 0.2, fill: 'none' });
    blind.quad(0.55, 2.15, base, y + 4.55, -0.18, DIM);
    line(blind, [[1.35, y - 0.3], [1.35, y + 4.3]], 0.04, -0.18, -0.15, EDGE);
    line(west, pointed(dm, 2.9, y + 7.34), 0.13, 0, 0.11, LEDGE);
    foil(blind, 1.35, y + 5.2, 0.42, 0.08);

    // East of the transept, up to the altar.
    const [e0, e1] = [-58.2, -47];
    const east = along(work, s, n, e0, e1);
    const v = (u: number): number => spot(s, u, e0, e1);
    east.quad(Math.min(v(-58.2), v(-56.3)), Math.max(v(-58.2), v(-56.3)), base, y + CORNICE, 0, WHITE);
    deep(work, east, Math.min(v(-51), v(-47)), Math.max(v(-51), v(-47)), base, y + CORNICE, v(-49), { w: 2.3, sill: 0.9, head: 6.9, depth: 0.6, inner: { w: 1.3, sill: 1.1, head: 6.1, lights: 2, boards: 2.7 } });
    if (s > 0) porch(work, east, v(-54.2), Math.min(v(-56.3), v(-51)), Math.max(v(-56.3), v(-51)));
    else deep(work, east, Math.min(v(-56.3), v(-51)), Math.max(v(-56.3), v(-51)), base, y + CORNICE, v(-54.2), { w: 2.6, sill: 0.9, head: 7, depth: 0.6, inner: { w: 1.4, sill: 1.1, head: 6.2, lights: 2, boards: 2.7 } });

    for (const face of [west, east]) {
      const l = face.length;
      sweep(mesh, [face.xz(0, 0), face.xz(l, 0)], false, [[0, y + 7.75], [0.1, y + 7.85], [0.22, y + 8.02], [0.24, y + 8.2], [0.1, y + 8.35], [-0.4, y + 8.42]], LEDGE);
      sweep(mesh, [face.xz(0, 0), face.xz(l, 0)], false, [[0.2, base], [0.2, y + 0.2], [0, y + 0.34]], LEDGE);
      balustrade(face, 0, l, y + 8.36, y + RAIL, fine, -0.16);
      const roof = [face.at(0, y + 8.5, 0), face.at(l, y + 8.5, 0), face.at(l, y + 10.3, NAVE - n), face.at(0, y + 10.3, NAVE - n)] as [V3, V3, V3, V3];
      slope(mesh, roof, f.u, LEAD);
    }
    // Square piers with gables carry the small spikes.
    for (const u of [-6.05, -51.9, -57.3]) pier(work, u, s);
    // End of the aisle.
    const end = s > 0 ? new Face(site, f.p(-58.2, NAVE - 0.6), f.p(-58.2, n)) : new Face(site, f.p(-58.2, -n), f.p(-58.2, 0.6 - NAVE));
    deep(work, end, 0, end.length, base, y + 8.5, s > 0 ? 2.1 : end.length - 2.1, { w: 1.5, sill: 1, head: 6.4, depth: 0.4, inner: { w: 0.9, sill: 1.2, head: 5.9, lights: 2 } });
    end.triangle([0, y + 8.5], [end.length, y + 8.5], s > 0 ? [0, y + 10.4] : [end.length, y + 10.4], 0, WHITE);
    // Sloping props from the two cross walls to the spikes.
    for (const u of [-51.9, -57.1]) {
      const prop = s > 0 ? new Face(site, f.p(u - 0.7, NAVE), f.p(u - 0.7, n - 1.2)) : new Face(site, f.p(u - 0.7, 1.2 - n), f.p(u - 0.7, -NAVE));
      const l = prop.length;
      if (s > 0) prop.rake(0, y + 13.1, l, y + 11.1, 0.5, -1.4, 0, WHITE);
      else prop.rake(0, y + 11.1, l, y + 13.1, 0.5, -1.4, 0, WHITE);
      const [a, b] = s > 0 ? [y + 13.62, y + 11.62] : [y + 11.62, y + 13.62];
      slope(mesh, [prop.at(0, a, 0.1), prop.at(l, b, 0.1), prop.at(l, b, -1.5), prop.at(0, a, -1.5)], f.u, LEAD);
    }
  }
  // A ridge of lead, and two cross walls that rise through the roof.
  mesh.box(...f.p((LAST - 5.4) / 2, 0), ...f.u, -5.4 - LAST, 0.36, y + RIDGE - 0.12, y + RIDGE + 0.14, EDGE, EDGE);
  for (const u of [-51.9, -57.1]) {
    const [w0, w1] = [u - 0.85, u + 0.85];
    const peak = y + RIDGE + 0.95;
    const foot0 = y + EAVES + 0.75;
    for (const [at, other] of [[w1, 1], [w0, -1]] as const) {
      const face = other > 0 ? new Face(site, f.p(at, NAVE + 0.75), f.p(at, -NAVE - 0.75)) : new Face(site, f.p(at, -NAVE - 0.75), f.p(at, NAVE + 0.75));
      const l = face.length;
      face.triangle([0, foot0], [l, foot0], [l / 2, peak - 0.05], 0, WHITE);
      face.quad(0.75, l - 0.75, y + 8, foot0, 0, WHITE);
    }
    for (const s of [-1, 1]) {
      const face = along(work, s, NAVE + 0.75, w0, w1);
      slope(mesh, [face.at(-0.12, foot0, 0.12), face.at(face.length + 0.12, foot0, 0.12), face.at(face.length + 0.12, peak, -NAVE - 0.75), face.at(-0.12, peak, -NAVE - 0.75)], f.u, LEAD);
      // It leans out over the wall on four courses of stone.
      for (let i = 0; i < 4; i++) face.box(0, face.length, foot0 - 0.42 * (i + 1), foot0 - 0.42 * i, -0.8, -0.16 * i, WHITE);
      face.quad(0, face.length, y + 8, foot0 - 1.6, -0.7, WHITE);
    }
    const [x, z] = f.p(u, 0);
    mesh.box(x, z, ...f.n, 0.8, 0.5, peak - 0.25, peak + 0.2, LEAD, LEAD);
    mesh.box(x, z, ...f.n, 0.22, 0.18, peak + 0.2, peak + 1.5, WHITE, WHITE);
    mesh.box(x, z, ...f.n, 0.95, 0.18, peak + 0.8, peak + 1.02, WHITE, WHITE, true);
  }
}

/** The deep door beside the altar. */
function porch(work: Work, face: Face, m: number, a: number, b: number): void {
  const { site, y } = work;
  const base = y - 0.4;
  face.bay(a, b, base, y + CORNICE, WHITE, { w: 2.9, sill: base, head: y + 6.6, arch: 'pointed', depth: 1.1, fill: 'none' }, m);
  const inside = new Face(site, face.xz(m - 1.45, -1.1), face.xz(m + 1.45, -1.1));
  inside.bay(0, 2.9, base, y + 6.6, WHITE, { w: 1.1, sill: y + 0.55, head: y + 3.9, arch: 'pointed', depth: 0.25, fill: 'dark', border: 0.14 });
  inside.quad(0.9, 2, y + 0.55, y + 3.05, -0.2, DIM);
  line(inside, [[1.45, y + 0.55], [1.45, y + 3.05]], 0.03, -0.2, -0.17, EDGE);
  for (const [k, n] of [[0.4, 0.12], [0.3, 0.18]] as const) line(inside, [[k, y + 4.2 - k], [1.45, y + 5.9 - k], [2.9 - k, y + 4.2 - k]], 0.14, 0, n, LEDGE);
  line(face, [[m - 1.95, y + 5], [m, y + 7.75], [m + 1.95, y + 5]], 0.3, 0, 0.34, LEDGE);
  const [x, z] = face.xz(m, 0.2);
  site.mesh.turned(x, z, [[0.12, y + 7.8], [0.2, y + 7.95], [0.12, y + 8.1], [0.15, y + 8.5], [0.26, y + 8.65], [0.24, y + 8.95], [0.05, y + 9.05]], 6, LEDGE);
  face.steps(m - 1.35, m + 1.35, base, y + 0.55, -0.9, 1.2, FLOOR);
}

/** A square pier at the corner of an aisle: stages, gables, a block and a spike. */
function pier(work: Work, u: number, s: number): void {
  const { site, f, y } = work;
  const n = aisle(s);
  const c = n - 0.75;
  const face = along(work, s, n, u - 1, u + 1);
  buttress(face, 1, 2, y - 0.4, [[y + 2.5, 1.3, y + 3.4], [y + 5.85, 0.9, y + 6.95]]);
  const rect = (r: number): Ring => f.rect(u - r, u + r, s * c - r, s * c + r);
  site.mesh.walls(rect(1), y + 6, y + 8.1, WHITE);
  around(site, rect(1), (side) => {
    side.triangle([-0.1, y + 8], [2.1, y + 8], [1, y + 9.6], 0.12, WHITE);
    side.rake(-0.18, y + 7.75, 1, y + 9.55, 0.24, -0.9, 0.24, LEDGE);
    side.rake(1, y + 9.55, 2.18, y + 7.75, 0.24, -0.9, 0.24, LEDGE);
  });
  site.mesh.walls(rect(0.68), y + 8, y + 11.2, WHITE);
  sweep(site.mesh, rect(0.68), true, [[0, y + 11.05], [0.2, y + 11.2], [0.2, y + 11.38], [-0.2, y + 11.6]], LEDGE);
  const ring = (r: number): Ring => eight(work, u, s * c, r);
  sweep(site.mesh, ring(0.56), true, [[0.12, y + 11.4], [0.12, y + 11.6], [0, y + 11.75]], LEDGE);
  panels(site, ring(0.55), y + 11.6, y + 13.6, work.fine);
  sweep(site.mesh, ring(0.55), true, [[0, y + 13.45], [0.16, y + 13.65], [0.16, y + 13.8], [-0.1, y + 13.95]], LEDGE);
  site.mesh.loft(ring(0.5), y + 13.85, ring(0.07), y + 17.5, WHITE);
  finial(work, u, s * c, y + 17.45, 0.6);
}

/** A round window head under a flat arch, as on the transepts. */
function gallery(work: Work, s: number): void {
  const { site, f, y, fine } = work;
  const { mesh, details } = site;
  const base = y - 0.4;
  const end = reach(s);
  const strip = (a: number, b: number): P => (s > 0 ? [a, b] : [-b, -a]);
  const room = s > 0 ? 20.7 : 18.9;
  for (const [u, k] of [[T1, 1], [T0, -1]] as const) {
    // From the room by the aisle to the corner tower.
    const [n0, n1] = strip(room, end);
    const face = k > 0 ? new Face(site, f.p(u, n1), f.p(u, n0)) : new Face(site, f.p(u, n0), f.p(u, n1));
    const l = face.length;
    for (let i = 0; i < 3; i++) {
      const [a, b] = [(l * i) / 3, (l * (i + 1)) / 3];
      const m = (a + b) / 2;
      face.bay(a, b, y + 3.6, y + LOW, WHITE, { w: 1.7, sill: y + 4, head: y + 6.45, arch: 'round', depth: 0.3, bars: [4, 5], frame: LEDGE, border: 0.16 }, m);
      face.bay(a, b, base, y + 2.6, WHITE, { w: 1.9, sill: y + 1, head: y + 2.3, arch: 'flat', depth: 0.25, bars: [4, 3], frame: EDGE }, m);
      if (fine) foil(new Face(site, face.xz(0, 0.95), face.xz(l, 0.95)), m, y + 3.15, 0.16, 0.02);
    }
    face.box(0, l, y + 2.6, y + 3.6, 0, 0.95, WHITE);
    sweep(mesh, [face.xz(0, 0), face.xz(l, 0)], false, band(y + 6.66, 0.18, 0.1), LEDGE);
    // Slates, down to a plain eave.
    const long = k > 0 ? new Face(site, f.p(u, strip(NAVE, end)[1]), f.p(u, strip(NAVE, end)[0])) : new Face(site, f.p(u, strip(NAVE, end)[0]), f.p(u, strip(NAVE, end)[1]));
    const full = long.length;
    sweep(mesh, [long.xz(0, 0), long.xz(full, 0)], false, [[0, y + LOW - 0.25], [0.22, y + LOW - 0.1], [0.25, y + LOW + 0.05], [-0.4, y + LOW + 0.1]], LEDGE);
    const half = (T1 - T0) / 2;
    const inner = 5.9;
    // The slope runs into the roof of the nave.
    const [p, q] = (k > 0) === (s > 0) ? [0, full + inner] : [-inner, full];
    slope(mesh, [long.at(p, y + LOW, 0.3), long.at(q, y + LOW, 0.3), long.at(q, y + TOP, -half), long.at(p, y + TOP, -half)], f.n, SLATE);

    // The low square room beside the aisle, two storeys under a flat roof.
    const [r0, r1] = k > 0 ? [T1, -28.1] : [-47, T0];
    const [m0, m1] = strip(aisle(s) - 0.4, room);
    const ring = f.rect(r0, r1, m0, m1);
    const door = s < 0 && k > 0;
    around(site, ring, (side) => {
      const w = side.length;
      const lights = w > 6 ? 2 : 1;
      for (let i = 0; i < lights; i++) {
        const [a, b] = [(w * i) / lights, (w * (i + 1)) / lights];
        side.bay(a, b, y + 5.4, y + 8.6, WHITE, { w: 1.9, sill: y + 6.2, head: y + 7.35, arch: 'flat', depth: 0.16, bars: [5, 3], frame: LEDGE, border: 0.1, ledge: true });
        side.bay(a, b, y + 3.05, y + 5.4, WHITE, { w: 1.9, sill: y + 3.65, head: y + 5, arch: 'flat', depth: 0.16, bars: [5, 3], frame: LEDGE, border: 0.1, ledge: true });
        side.bay(a, b, base, y + 3.05, WHITE, door ? { w: 2.2, sill: base, head: y + 2.3, arch: 'flat', depth: 0.6, fill: 'dark' } : { w: 1.2, sill: y + 1, head: y + 2.4, arch: 'flat', depth: 0.16, bars: [3, 3], frame: LEDGE });
      }
    });
    if (door) along(work, s, room, r0, r1).box(0.8, 3.6, y + 2.6, y + 3.3, 0, 1.6, WHITE);
    sweep(mesh, ring, true, [[0, y + 8.2], [0.2, y + 8.35], [0.2, y + 8.5], [0.05, y + 8.6], [0.05, y + 8.95], [-0.3, y + 8.95], [-0.3, y + 8.7]], LEDGE);
    mesh.floor(ring, y + 8.7, LEAD);
    // A stepped buttress on the outer corner.
    const flank = k > 0 ? new Face(site, f.p(r1, m1), f.p(r1, m0)) : new Face(site, f.p(r0, m0), f.p(r0, m1));
    buttress(flank, (k > 0) === (s > 0) ? 1.5 : flank.length - 1.5, 1.1, base, [[y + 2.5, 1.4, y + 3.4], [y + 5.6, 0.8, y + 6.8]]);
  }
  mesh.box(...f.p((T0 + T1) / 2, (s * end) / 2), ...f.n, end, 0.3, y + TOP - 0.1, y + TOP + 0.12, EDGE, EDGE);

  // The end wall, with one great window and a barred one below.
  const front = s > 0 ? new Face(site, f.p(T0 + 0.5, end), f.p(T1 - 0.5, end)) : new Face(site, f.p(T1 - 0.5, -end), f.p(T0 + 0.5, -end));
  const [l, m] = [front.length, front.length / 2];
  front.bay(0, l, base, y + 3.1, WHITE, { w: 3.1, sill: y + 1, head: y + 2.5, arch: 'flat', depth: 0.25, bars: [8, 5], frame: LEDGE, border: 0.08 });
  front.bay(0, l, y + 3.1, y + 7.6, WHITE, { w: 3.2, sill: y + 3.8, head: y + 7.6, arch: 'flat', depth: 0.4, fill: 'dark' });
  // The pointed top reaches up into the gable.
  const [top, spring] = [y + 10.6, y + 10.6 - 3.2 * 0.866];
  const arch = pointed(m, 3.2, top, 6);
  const edge = (u: number): number => y + 7.9 + (1 - Math.abs(u - m) / m) * (14.9 - 7.9);
  const strips: P[] = [[0, y + 7.6], ...arch.filter(([, h]) => h >= y + 7.6 - 0.01), [l, y + 7.6]];
  const w0 = strips[1]![0];
  mesh.panel(front.at(0, y + 7.6, 0), front.at(w0, y + 7.6, 0), front.at(w0, edge(w0), 0), front.at(0, y + 7.9, 0), WHITE);
  mesh.panel(front.at(l - w0, y + 7.6, 0), front.at(l, y + 7.6, 0), front.at(l, y + 7.9, 0), front.at(l - w0, edge(w0), 0), WHITE);
  for (let i = 1; i + 2 < strips.length; i++) {
    const [p, q] = [strips[i]!, strips[i + 1]!];
    mesh.panel(front.at(p[0], p[1], 0), front.at(q[0], q[1], 0), front.at(q[0], edge(q[0]), 0), front.at(p[0], edge(p[0]), 0), WHITE);
    mesh.panel(front.at(q[0], q[1], 0), front.at(p[0], p[1], 0), front.at(p[0], p[1], -0.4), front.at(q[0], q[1], -0.4), DIM);
  }
  front.quad(m - 1.6, m + 1.6, y + 7.5, top, -0.4, lit(GLASS));
  tracery5(front, m, 3.2, y + 3.8, spring, fine);
  line(front, pointed(m, 3.7, y + 10.95, 6), 0.16, 0, 0.16, LEDGE);
  front.box(m - 1.85, m + 1.85, y + 3.62, y + 3.8, 0, 0.18, LEDGE);
  // Mouldings up the gable.
  for (const [down, n, t] of [[0, 0.26, 0.22], [0.36, 0.14, 0.14], [0.66, 0.08, 0.1]] as const) {
    front.rake(-0.15, y + 7.95 - down, m, y + 14.98 - down, t, n > 0.2 ? -0.5 : 0, n, LEDGE);
    front.rake(m, y + 14.98 - down, l + 0.15, y + 7.95 - down, t, n > 0.2 ? -0.5 : 0, n, LEDGE);
  }
  // The place of the arms, left plain.
  front.box(m - 0.45, m + 0.45, y + 11.35, y + 12.3, 0, 0.1, LEDGE, details);
  sweep(mesh, [front.xz(0, 0), front.xz(l, 0)], false, [[0.2, base], [0.2, y + 0.45], [0, y + 0.6]], LEDGE);
  for (const u of [-42.2, -31.95]) turret(work, u, s * end);
}

/** The five lights of the great windows. */
function tracery5(face: Face, m: number, w: number, sill: number, spring: number, fine: boolean): void {
  const n = -0.38;
  for (const k of [-0.3, -0.1, 0.1, 0.3]) face.box(m + k * w - 0.05, m + k * w + 0.05, sill, spring + 0.1, n, n + 0.14, WHITE, face.work.details);
  if (!fine) return;
  const each = w / 5;
  for (let i = 0; i < 5; i++) line(face, pointed(m - w / 2 + each * (i + 0.5), each, spring + each * 0.9, 3), 0.08, n, n + 0.12);
  const inside = (u: number): number => {
    const x = Math.abs(u - m) + w / 2;
    return spring + Math.sqrt(Math.max(0, w * w - x * x));
  };
  for (const k of [-0.24, 0, 0.24]) foil(face, m + k * w, spring + 0.75 + (k ? 0 : 0.05), 0.26, n + 0.12);
  for (const k of [-0.31, -0.2, -0.1, 0, 0.1, 0.2, 0.31]) {
    const u = m + k * w;
    face.box(u - 0.035, u + 0.035, spring + 1.05, inside(u), n, n + 0.11, WHITE, face.work.details);
  }
  line(face, [[m - 0.9, spring + 0.9], [m, spring + 2.1], [m + 0.9, spring + 0.9]], 0.08, n, n + 0.12);
  line(face, [[m - 0.55, inside(m - 0.55)], [m, spring + 1.35], [m + 0.55, inside(m - 0.55)]], 0.08, n, n + 0.12);
  for (const h of [0.35, 0.68]) face.box(m - w / 2, m + w / 2, sill + (spring - sill) * h, sill + (spring - sill) * h + 0.05, n, n + 0.06, WHITE, face.work.details);
}

/** The rounded end behind the altar, lower than the nave. */
function apse(work: Work): void {
  const { site, f, y } = work;
  const { mesh } = site;
  const base = y - 0.4;
  const points: Ring = ([[-57, 4.8], [-61.4, 4.8], [-63.9, 1.9], [-63.9, -1.9], [-61.4, -4.8], [-57, -4.8]] as P[]).map(([u, n]) => f.p(u, n + 0.1)).reverse();
  const top = y + 14.05;
  for (let i = 0; i + 1 < points.length; i++) {
    const face = new Face(site, points[i]!, points[i + 1]!);
    const l = face.length;
    deep(work, face, 0, l, base, top - 0.6, i === 0 ? 2.55 : i === 4 ? l - 2.55 : l / 2, { w: 1.95, sill: 2.9, head: 11.7, depth: 0.5, inner: { w: 1.35, sill: 3, head: 11, lights: 2 } });
  }
  // Buttresses point outwards from the four corners.
  for (const i of [1, 2, 3, 4]) {
    const [p, a, b] = [points[i]!, points[i - 1]!, points[i + 1]!];
    const one = new Face(site, a, p);
    const two = new Face(site, p, b);
    const [nx, nz] = [one.nx + two.nx, one.nz + two.nz];
    const k = Math.hypot(nx, nz);
    const [ux, uz] = [-nz / k, nx / k];
    const flip = new Face(site, [p[0] - ux, p[1] - uz], [p[0] + ux, p[1] + uz]);
    const face = flip.nx * nx + flip.nz * nz > 0 ? flip : new Face(site, [p[0] + ux, p[1] + uz], [p[0] - ux, p[1] - uz]);
    buttress(face, 1, 0.8, base, [[y + 3.1, 2.1, y + 3.9], [y + 7.4, 1.5, y + 8.3], [y + 11, 0.85, y + 12.2]]);
  }
  sweep(mesh, points, false, [[0, top - 0.95], [0.14, top - 0.85], [0.14, top - 0.6], [0.34, top - 0.35], [0.42, top - 0.3], [0.42, top], [-0.2, top + 0.08]], LEDGE);
  const [ax, az] = f.p(-59.4, 0.1);
  const [bx, bz] = f.p(-57, 0.1);
  points.slice(0, -1).forEach((p, i) => {
    const q = points[i + 1]!;
    const e: P = [q[0] - p[0], q[1] - p[1]];
    if (i === 0) slope(mesh, [[p[0], top, p[1]], [q[0], top, q[1]], [ax, top + 1.7, az], [bx, top + 1.7, bz]], e, DIM);
    else if (i === 4) slope(mesh, [[p[0], top, p[1]], [q[0], top, q[1]], [bx, top + 1.7, bz], [ax, top + 1.7, az]], e, DIM);
    else slope(mesh, [[p[0], top, p[1]], [q[0], top, q[1]], [ax, top + 1.7, az]], e, DIM);
  });
  sweep(mesh, points, false, [[0.22, base], [0.22, y + 0.25], [0, y + 0.4]], LEDGE);
}

/** Pointed arch over nested orders, into the hall under the tower. */
function portal(work: Work, face: Face, a: number, b: number, high: number, m: number, w: number, head: number, orders: number, step: number): void {
  const { site, y } = work;
  const base = y - 0.4;
  let [at, from, to, middle] = [face, a, b, m];
  for (let i = 0; i < orders; i++) {
    const wide = w - i * step * 2;
    at.bay(from, to, base, i ? y + head : high, WHITE, { w: wide, sill: base, head: y + head - i * step * 1.5, arch: 'pointed', depth: 0.36, fill: 'none' }, middle);
    if (i && orders > 4) {
      const arch = pointed(middle, wide + step, y + head - i * step * 1.5 + step * 0.5, 5);
      line(at, arch, step * 0.6, 0, 0.12, LEDGE);
      for (const s of [-1, 1]) {
        const [x, z] = at.xz(middle + s * (wide / 2 + step * 0.45), 0.1);
        const spring = y + head - i * step * 1.5 - wide * 0.866;
        site.mesh.turned(x, z, [[step * 0.5, base], [step * 0.5, y + 0.25], [step * 0.3, y + 0.35], [step * 0.28, spring - 0.3], [step * 0.5, spring - 0.05], [step * 0.5, spring + 0.05]], 8, LEDGE);
      }
    }
    at = new Face(site, at.xz(middle - wide / 2, -0.36), at.xz(middle + wide / 2, -0.36));
    [from, to, middle] = [0, wide, wide / 2];
  }
}

function tower(work: Work): void {
  const { site, f, y, fine } = work;
  const { mesh, details } = site;
  const base = y - 0.4;
  const [half, pillar] = [5.35, 5.65];
  const square = (r: number): Ring => f.rect(-r, r, -r, r);

  around(site, square(half), (face, i) => {
    // Sides run North Bridge Road, front, the other side, nave.
    const l = face.length;
    const m = l / 2;
    const front = i === 1;
    const nave = i === 3;
    // The hall under the tower opens on three sides.
    if (front) portal(work, face, 0, l, y + 9.1, m, 6.6, 8.6, 6, 0.26);
    else if (nave) face.quad(0, l, y + 6, y + 9.1, 0, WHITE);
    else {
      portal(work, face, 0, l, y + 9.1, m, 5, 8, 3, 0.3);
      line(face, pointed(m, 5.25, y + 8.2, 7), 0.15, 0, 0.13, LEDGE);
    }
    if (!nave) {
      // A sloping ledge on square brackets.
      const span: P = [0, l];
      face.box(...span, y + 9.62, y + 9.95, 0, 0.5, LEDGE);
      mesh.panel(face.at(0, y + 9.95, 0.56), face.at(l, y + 9.95, 0.56), face.at(l, y + 10.45, 0), face.at(0, y + 10.45, 0), EDGE);
      face.quad(0, l, y + 9.1, y + 9.62, 0, WHITE);
      const count = 18;
      for (let j = 0; j < count; j++) face.box(l * ((j + 0.25) / count), l * ((j + 0.75) / count), y + 9.05, y + 9.62, 0, 0.36, WHITE, details);
      if (front) {
        // A steep gable stands over the great door, with a cross.
        const wide = 4.35;
        const [low, peak] = [y + 5.2, y + 12.1];
        for (const [down, n, t] of [[0, 0.95, 0.3], [0.45, 0.8, 0.16]] as const) {
          face.rake(m - wide, low - down, m, peak - down, t, 0, n, LEDGE);
          face.rake(m, peak - down, m + wide, low - down, t, 0, n, LEDGE);
        }
        const out = new Face(site, face.xz(0, 0.7), face.xz(l, 0.7));
        const arch = pointed(m, 6.7, y + 8.7, 6).filter(([, h]) => h > y + 5);
        const cap = (u: number): number => peak - (Math.abs(u - m) / wide) * (peak - low);
        for (let j = 0; j + 1 < arch.length; j++) {
          const [p, q] = [arch[j]!, arch[j + 1]!];
          mesh.panel(out.at(...p, 0), out.at(...q, 0), out.at(q[0], Math.max(q[1], cap(q[0])), 0), out.at(p[0], Math.max(p[1], cap(p[0])), 0), WHITE);
          mesh.panel(out.at(...q, 0), out.at(...p, 0), out.at(p[0], p[1], -0.72), out.at(q[0], q[1], -0.72), DIM);
        }
        foil(out, m, y + 10.05, 0.62, 0.08);
        out.box(m - 0.1, m + 0.1, peak + 0.1, peak + 1.9, -0.2, 0, WHITE);
        out.box(m - 0.55, m + 0.55, peak + 1.05, peak + 1.27, -0.2, 0, WHITE);
        for (const s of [-1, 1]) pinnacle(work, half + 0.5, s * 4.6, base, 0.42, 9.3, 0.7, 1.9);
      }
    }

    // The belfry: two tall openings on the sides, three between columns in front.
    const centres = front ? [-3.05, 0, 3.05] : [-1.68, 1.68];
    const w = front ? 2.6 : 3;
    const edges = [0, ...centres.slice(1).map((c, j) => m + (c + centres[j]!) / 2), l];
    centres.forEach((c, j) => deep(work, face, edges[j]!, edges[j + 1]!, nave ? y + 9.1 : y + 10.4, y + 19.4, m + c, nave
      ? { w: 2, sill: 15.6, head: 18.4, depth: 0.5, inner: { w: 1.2, sill: 15.7, head: 17.6, lights: 2, boards: 16.5 } }
      : { w, sill: 10.5, head: 18.6, depth: 1.1, inner: { w: 1.4, sill: 10.7, head: 16.95, lights: 2, boards: 15.75 } }));
    if (front) for (const c of [-4.4, -1.52, 1.52, 4.4]) {
      const [x, z] = face.xz(m + c, 0.12);
      mesh.turned(x, z, [[0.36, y + 10.4], [0.36, y + 10.8], [0.23, y + 11], [0.21, y + 15.4], [0.25, y + 15.45], [0.36, y + 15.95], [0.42, y + 16], [0.42, y + 16.15]], fine ? 12 : 8, WHITE);
    }
    // A walkway on hanging arches, with a row of roses.
    const [g0, g1] = [m - 3.75, m + 3.75];
    corbels(face, g0, g1, y + 19.15, y + 20.5, 8, 0.3, fine);
    face.box(g0, g1, y + 20.5, y + 20.66, 0, 0.5, LEDGE);
    face.box(g0, g1, y + 20.66, y + 21.5, 0, 0.42, WHITE, undefined, false);
    face.box(g0, g1, y + 21.5, y + 21.64, 0, 0.55, EDGE);
    if (fine) for (let j = 0; j < 7; j++) {
      const u = g0 + ((g1 - g0) * (j + 0.5)) / 7;
      const out = new Face(site, face.xz(0, 0.42), face.xz(l, 0.42));
      out.disc(u, y + 21.08, 0.26, 0.05, LEDGE);
      out.disc(u, y + 21.08, 0.17, 0.07, DIM);
      out.disc(u, y + 21.08, 0.09, 0.09, LEDGE);
      if (j) out.box(g0 + ((g1 - g0) * j) / 7 - 0.05, g0 + ((g1 - g0) * j) / 7 + 0.05, y + 20.66, y + 21.5, 0, 0.05, LEDGE, details);
    }
    face.quad(0, l, y + 19.4, y + 21.6, 0, WHITE);
    // The top storey stands back, with three open arches under flat arches of stone.
    const back = new Face(site, face.xz(0.3, -0.3), face.xz(l - 0.3, -0.3));
    const [bl, bm] = [back.length, back.length / 2];
    for (const [j, c] of [-2.3, 0, 2.3].entries()) {
      const [p, q] = [j === 0 ? 0 : bm + c - 1.15, j === 2 ? bl : bm + c + 1.15];
      back.bay(p, q, y + 21.5, y + 27, WHITE, { w: 1.5, sill: y + 21.55, head: y + 23.75, arch: 'pointed', depth: 0.8, fill: 'none' }, bm + c);
      const room = new Face(site, back.xz(bm + c - 0.75, -0.8), back.xz(bm + c + 0.75, -0.8));
      room.bay(0, 1.5, y + 21.55, y + 23.75, DIM, { w: 0.7, sill: y + 21.6, head: y + 23.1, arch: 'pointed', depth: 0.1, fill: 'louvres', frame: SHUTTER });
      line(back, pointed(bm + c, 1.75, y + 23.95, 4), 0.13, 0, 0.12, LEDGE);
      const flat = Array.from({ length: 7 }, (_, k): P => [bm + c - 1.12 + (k / 6) * 2.24, y + 23.75 + Math.sin((k / 6) * Math.PI) * 0.95]);
      line(back, flat, 0.12, 0, 0.16, LEDGE);
      if (fine) line(back, [[bm + c - 1.12, y + 24.82], [bm + c + 1.12, y + 24.82]], 0.09, 0, 0.12, LEDGE);
    }
    corbels(back, 0.9, bl - 0.9, y + 26.05, y + 26.95, 12, 0.18, fine);
  });
  // The hall inside: floor, vault, and the doors into the nave.
  mesh.floor(square(half - 0.05), y + 0.12, FLOOR);
  mesh.floor(square(half - 0.05), y + 8.95, shade(WHITE, 0.75), [], true);
  const inner = new Face(site, f.p(-half + 0.1, half), f.p(-half + 0.1, -half));
  const wall = new Face(site, inner.xz(0, 0), inner.xz(inner.length, 0));
  const il = wall.length;
  deep({ ...work, y }, wall, 0, il, base, y + 8.95, il / 2, { w: 3.4, sill: 0.15, head: 6.4, depth: 0.5, inner: { w: 2.4, sill: 2.9, head: 5.9, lights: 3 }, hood: true });
  const doors = new Face(site, wall.xz(0, -0.48), wall.xz(il, -0.48));
  doors.quad(il / 2 - 1.2, il / 2 + 1.2, y + 0.15, y + 2.8, 0.02, DIM);
  line(doors, [[il / 2, y + 0.15], [il / 2, y + 2.8]], 0.04, 0, 0.05, EDGE);

  // Corner pillars, with gables over a rose, then eight-sided posts up to the spikes.
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    const c = pillar - 1.05;
    const rect = (r: number): Ring => f.rect(a * c - r, a * c + r, b * c - r, b * c + r);
    around(site, rect(1.05), (face, i) => {
      const outward = [b > 0, a > 0, b < 0, a < 0][i];
      const l = face.length;
      face.quad(0, l, y + 6, y + 10.4, 0, WHITE);
      if (outward && fine) for (const k of [0.27, 0.73]) {
        const [p, q] = k < 0.5 ? [0, l / 2] : [l / 2, l];
        face.bay(p, q, y + 10.4, y + 20.6, WHITE, { w: 0.5, sill: y + 11, head: y + 20.3, arch: 'pointed', depth: 0.1, fill: 'none' }, l * k);
        face.quad(l * k - 0.25, l * k + 0.25, y + 11, y + 20.3, -0.1, WHITE);
      } else face.quad(0, l, y + 10.4, y + 20.6, 0, WHITE);
      face.quad(0, l, y + 20.6, y + 21.9, 0, WHITE);
      face.triangle([-0.15, y + 21.75], [l + 0.15, y + 21.75], [l / 2, y + 23.1], 0.16, WHITE);
      face.rake(-0.3, y + 21.6, l / 2, y + 23.1, 0.18, -0.9, 0.3, LEDGE);
      face.rake(l / 2, y + 23.1, l + 0.3, y + 21.6, 0.18, -0.9, 0.3, LEDGE);
      if (outward && fine) foil(face, l / 2, y + 21.25, 0.44, 0.1);
    });
    const [pu, pn] = [a * 4.72, b * 4.72];
    const post = (r: number): Ring => eight(work, pu, pn, r);
    panels(site, post(0.98), y + 21.6, y + 27, fine);
    pinnacle(work, pu, pn, y + 27.8, 0.8, 3.75, 1.15, 4.5);
    sweep(mesh, post(0.98), true, [[0, y + 26.75], [0.16, y + 26.95], [0.16, y + 27.15], [0.06, y + 27.2], [0.06, y + 27.6], [0.2, y + 27.7], [0.2, y + 27.82], [-0.3, y + 27.95]], LEDGE);
  }
  const roof = square(half - 0.3);
  sweep(mesh, roof, true, [[0.24, y + 26.9], [0.42, y + 27], [0.42, y + 27.15], [0.3, y + 27.2], [0.3, y + 27.5], [0.5, y + 27.6], [0.5, y + 27.72], [-0.4, y + 27.9]], LEDGE);
  mesh.floor(roof, y + 27.8, LEAD);

  // Buttresses. On the front corners they stand at an angle, with gables on two steps.
  for (const b of [-1, 1]) {
    const back = along(work, b, half, -half, half);
    const u = spot(b, -4.75, -half, half);
    buttress(back, u, 1.5, y + 8.5, [[y + 16.4, 0.95, y + 18.6]]);
    buttress(back, u, 1.7, base, [[y + 8, 1.05, y + 9]]);
    const [cu, cn] = [half - 0.6, b * (half - 0.6)];
    const d = Math.SQRT1_2;
    const at = (out: number, side: number): P => f.p(cu + d * out - d * side * b, cn + b * d * out + d * side);
    const flip = new Face(site, at(0, -1), at(0, 1));
    const [ox, oz] = [at(1, 0)[0] - at(0, 0)[0], at(1, 0)[1] - at(0, 0)[1]];
    const face = flip.nx * ox + flip.nz * oz > 0 ? flip : new Face(site, at(0, 1), at(0, -1));
    const wide = 1.25;
    buttress(face, 1, wide, base, [[y + 5.4, 3.1, y + 7.6], [y + 10.4, 2.05, y + 12.2], [y + 15.9, 1.45, y + 17.2]]);
    for (const [h, n] of [[10.5, 2.05], [15.8, 1.45]] as const) {
      // A pointed panel under a sharp little gable.
      const out = new Face(site, face.xz(1 - wide / 2, n), face.xz(1 + wide / 2, n));
      out.triangle([0, y + h], [wide, y + h], [wide / 2, y + h + 1.6], 0.06, WHITE);
      out.rake(-0.1, y + h - 0.15, wide / 2, y + h + 1.65, 0.16, -0.9, 0.18, LEDGE);
      out.rake(wide / 2, y + h + 1.65, wide + 0.1, y + h - 0.15, 0.16, -0.9, 0.18, LEDGE);
      line(out, pointed(wide / 2, 0.7, y + h + 0.5, 3), 0.1, 0, 0.1, LEDGE);
    }
  }
  spire(work);
}

function spire(work: Work): void {
  const { site, f, y, fine } = work;
  const { mesh, details } = site;
  const flat = 1 / Math.cos(Math.PI / 8);
  /** Half its width at a height. */
  const wide = (h: number): number => 0.2 + (60.1 - h) * 0.134;
  const ring = (h: number): Ring => eight(work, 0, 0, wide(h) * flat);
  const levels = [27.8, 39.3, 48.8, 60.1];
  levels.slice(1).forEach((h1, i) => {
    const h0 = levels[i]!;
    mesh.loft(ring(h0), y + h0, ring(h1), y + h1, WHITE);
    if (i < 2) sweep(mesh, ring(h1), true, [[0, y + h1 - 0.28], [0.13, y + h1 - 0.2], [0.13, y + h1 - 0.08], [0.06, y + h1], [0.1, y + h1 + 0.12], [-0.03, y + h1 + 0.24]], LEDGE);
  });
  // A balustrade on every side, with a gable in the middle and two smaller spikes.
  const r = 4.95;
  around(site, f.rect(-r, r, -r, r), (face) => {
    const [l, m] = [face.length, face.length / 2];
    balustrade(face, 1, l - 1, y + 27.85, y + 29.4, fine);
    face.box(m - 0.62, m + 0.62, y + 27.85, y + 29.6, -0.24, 0.12, WHITE);
    face.quad(m - 0.22, m + 0.22, y + 28.15, y + 29.2, 0.14, shade(WHITE, 0.45), details);
    face.triangle([m - 0.62, y + 29.6], [m + 0.62, y + 29.6], [m, y + 31.1], 0.12, WHITE);
    face.rake(m - 0.72, y + 29.45, m, y + 31.15, 0.13, -0.24, 0.2, LEDGE);
    face.rake(m, y + 31.15, m + 0.72, y + 29.45, 0.13, -0.24, 0.2, LEDGE);
    if (fine) foil(face, m, y + 29.95, 0.24, 0.16);
  });
  for (const a of [-1, 1]) for (const k of [-2.5, 2.5]) {
    pinnacle(work, k, a * r, y + 27.8, 0.45, 2.9, 0.8, 2.75);
    pinnacle(work, a * r, k, y + 27.8, 0.45, 2.9, 0.8, 2.75);
  }
  // The tip, with a weather vane.
  const [x, z] = f.p(0, 0);
  mesh.turned(x, z, [[0.2, y + 59.9], [0.36, y + 60.15], [0.32, y + 60.4], [0.12, y + 60.9], [0.07, y + 61.4]], 8, LEDGE);
  mesh.box(x, z, ...f.u, 0.07, 0.07, y + 61.3, y + 63.1, EDGE, EDGE);
  mesh.box(x, z, ...f.u, 0.95, 0.06, y + 61.75, y + 61.82, EDGE, EDGE, true);
  mesh.box(x, z, ...f.n, 0.95, 0.06, y + 61.75, y + 61.82, EDGE, EDGE, true);
  details.box(...f.p(0.2, 0.2), ...f.u, 0.8, 0.05, y + 62.45, y + 62.75, EDGE, EDGE, true);
}

/** The whole church. `fine` draws every small arch and bar, for the export. */
export function cathedral(site: Site, fine = false): void {
  const f = frame();
  const work: Work = { site, f, y: groundAt(site, ...f.p(-25, 0)), fine };
  body(work);
  for (const s of [-1, 1]) gallery(work, s);
  apse(work);
  tower(work);
  solid(work);
}

/** What stops the bike: the walls all round with their buttresses, and the pillars of the tower, which is open below. */
function solid({ site, f, y }: Work): void {
  const block = (line: P[], top = y + 6): void => line.slice(1).forEach((q, i) => site.blockers.walls.push([...f.p(...line[i]!), ...f.p(...q), y - 0.5, top]));
  for (const s of [-1, 1]) {
    const [side, room, end] = [aisle(s) + 1, s > 0 ? 20.7 : 18.9, reach(s) + 0.9];
    block(([[-5.25, 1.9], [-5.25, 7.5], [-6.5, side], [-28.1, side], [-28.1, room], [T1 + 0.6, room], [T1 + 0.6, end], [T0 - 0.6, end], [T0 - 0.6, room], [-47, room], [-47, side], [-58.2, side], [-58.2, 6.5], [-62.6, 6.3], [-65.3, 2.6], [-65.3, 0]] as P[]).map(([u, n]): P => [u, s * n]));
    // Under the tower: the wall beside the doors, and a pillar with its buttress at either front corner.
    block([[-5.25, 0], [-5.25, s * 1.9]]);
    for (const [a, b] of [[-5.35, -2], [2, 5.35]] as P[]) block([[a, s * 5.35], [b, s * 5.35]]);
    block([[5.35, s * 5.35], [5.35, s * 2.1]]);
    block([[4.9, s * 4.9], [7.4, s * 7.4]]);
  }
}

export default {
  models: [{ name: "Saint Andrew's Cathedral", tile: '117_119', build: cathedral }],
  corrections: {
    '555f0f64': { hide: true, ignoreParts: true, why: "St Andrew's Cathedral is modelled by hand" },
    f346c8f6: { hide: true, why: 'A slab on the lawn, mapped 1 m high' },
    '4245a51b': { hide: true, why: 'A slab on the lawn, mapped 1 m high' },
    '0c759b0b': { height: 3.6, look: { kind: 'block', wall: 'lobby', street: null, colour: '#c9c8c0', roof: 'flat' }, why: 'Low glass pavilion in front of the cathedral' },
  },
} satisfies Landmark;
