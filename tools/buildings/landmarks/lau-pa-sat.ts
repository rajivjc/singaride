/** Lau Pa Sat: a Victorian market hall of green cast iron, open on all eight sides, with a clock tower in the middle. */
import { lettering } from '../../hdb/kit.ts';
import type { Site } from '../generic.ts';
import { cross, unit, type Mesh, type Paint, type V3 } from '../mesh.ts';
import { circle, orient, scaled, type P, type Ring } from '../shape.ts';
import { lowest, sides, spot, type Side } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { DARK, along, clocks, mast, paint } from './kit.ts';

/** Cast iron, painted dark green. */
const IRON = paint('#2b4a3e');
const CREAM = paint('#e4e1d8');
const TILES = paint('#a98270', 'tiles');
const TIMBER = paint('#57483c', 'metal');
const LACE = paint('#e2ddcd');
const SIGN = paint('#2b4a3e');
const CENTRE: P = [214, 210.4];
/** The boards in SIGNS that sell something to eat. */
const FOOD = [0, 1, 2, 4, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15, 30, 31];
/** Heights above the ground: the eaves outside and inside, the flat roofs between the naves, and the ridges. */
const EAVES = 5.4;
const INNER = 7.7;
const COURT = 6.7;
const RIDGE = 10.7;
/** Eaves and ridge of the roof that runs all the way round, as fractions of the way out from the middle. */
const OUTER = 1.05;
const TOP = 0.84;
const HEEL = 0.66;
/** Half the width of the eight naves that run in to the middle. */
const NAVE = 4;

/** Where two lines cross, each given by a point and a direction. */
function meet(p: P, u: P, q: P, v: P): P {
  const k = ((q[0] - p[0]) * v[1] - (q[1] - p[1]) * v[0]) / (u[0] * v[1] - u[1] * v[0]);
  return [p[0] + u[0] * k, p[1] + u[1] * k];
}
const step = (p: P, u: P, k: number): P => [p[0] + u[0] * k, p[1] + u[1] * k];

/** One flat piece of roof, seen from above and, boarded, from below. The first two corners lie along the ridge or the eaves. */
function plane(mesh: Mesh, points: V3[], top: Paint, under: Paint = CREAM): void {
  const [a, b, c] = points as [V3, V3, V3];
  const u = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
  let n = unit(cross(u, [c[0] - a[0], c[1] - a[1], c[2] - a[2]]));
  const flip = n[1] < 0;
  if (flip) n = [-n[0], -n[1], -n[2]];
  const v = cross(n, u);
  for (const [paint, down] of [[top, false], [under, true]] as const) {
    let first = 0;
    points.forEach(([x, y, z], i) => {
      const d = [x - a[0], y - a[1], z - a[2]];
      const k = mesh.vertex([x, down ? y - 0.1 : y, z], [(d[0]! * u[0] + d[1]! * u[1] + d[2]! * u[2]) / 2.4, (d[0]! * v[0] + d[1]! * v[1] + d[2]! * v[2]) / 2.4], paint);
      if (!i) first = k;
    });
    for (let i = 1; i + 1 < points.length; i++) {
      if (flip === down) mesh.triangle(first, first + i, first + i + 1);
      else mesh.triangle(first, first + i + 1, first + i);
    }
  }
}

const column = (mesh: Mesh, [x, z]: P, y: number, top: number): void =>
  mesh.turned(x, z, [[0.27, y - 0.4], [0.27, y + 0.8], [0.17, y + 0.95], [0.13, y + top - 0.5], [0.27, y + top]], 6, IRON);

/** A curved bracket from a column out to the beam: a quarter ring with a smaller ring and a scroll inside it. */
function bracket({ details }: Site, [x, z]: P, [ux, uz]: P, y: number, top: number, reach: number): void {
  const at = (out: number, h: number): V3 => [x + ux * out, y + h, z + uz * out];
  details.tube(Array.from({ length: 6 }, (_, i): V3 => {
    const a = (i / 5) * (Math.PI / 2);
    return at(0.14 + reach * (1 - Math.cos(a)), top - reach + Math.sin(a) * reach);
  }), 0.08, 3, IRON);
  const loop = (cx: number, cy: number, r: number): void =>
    details.tube(Array.from({ length: 7 }, (_, i): V3 => at(cx + Math.cos((i / 6) * Math.PI * 2) * r, cy + Math.sin((i / 6) * Math.PI * 2) * r)), 0.045, 2, IRON);
  loop(0.14 + reach * 0.24, top - reach * 0.24, reach * 0.2);
  if (reach > 1.6) loop(0.14 + reach * 0.6, top - reach * 0.11, reach * 0.1);
}

/** Half the width of a gabled way in, its height above the eaves, and how far it stands out. */
const PORCH = 6.6;
const RISE = 4.1;
const OUT = 1.8;
/** How far in the ridge of a gable runs before it meets the roof behind. */
const meets = (s: Side): number => {
  const run = Math.abs((s.a[0] - CENTRE[0]) * s.n[0] + (s.a[1] - CENTRE[1]) * s.n[1]) * (1 - TOP / OUTER);
  return (run * RISE) / (RIDGE - EAVES);
};

/** A gabled way in, with a half-round window of radiating bars and a lacy white edge. Its roof is `s`, the eaves. */
function gable(site: Site, s: Side, y: number): void {
  const { mesh, details } = site;
  const [half, rise, out] = [PORCH, RISE, OUT];
  const p = (l: number, o: number): P => spot(s, s.length / 2 + l, o);
  const at = (l: number, h: number, o: number): V3 => {
    const [x, z] = p(l, o);
    return [x, y + EAVES + h, z];
  };
  for (const side of [-1, 1]) plane(mesh, [at(0, rise, out + 0.4), at(0, rise, -meets(s)), at(side * half, 0, 0), at(side * half, 0, out + 0.4)], TILES);
  // The wall of the gable, seen from the street and from the hall.
  for (const side of [1, -1]) {
    const wall = mesh.vertex(at(-half * side, 0, out), [0, 0], IRON);
    mesh.vertex(at(half * side, 0, out), [0, 0], IRON);
    mesh.vertex(at(0, rise, out), [0, 0], IRON);
    mesh.triangle(wall, wall + 1, wall + 2);
  }

  // The window: pale glass, then bars like the ribs of a fan.
  const r = 2.9;
  const base = 0.2;
  const n = 14;
  const pane = paint('#c9c9bd');
  for (const o of [out + 0.03, out - 0.03]) {
    const middle = mesh.vertex(at(0, base, o), [0, 0], pane);
    for (let i = 0; i <= n; i++) mesh.vertex(at(-Math.cos((i / n) * Math.PI) * r, base + Math.sin((i / n) * Math.PI) * r, o), [0, 0], pane);
    for (let i = 1; i <= n; i++) {
      if (o > out) mesh.triangle(middle, middle + i + 1, middle + i);
      else mesh.triangle(middle, middle + i, middle + i + 1);
    }
  }
  for (let i = 0; i <= 10; i++) {
    const a = (i / 10) * Math.PI;
    details.tube([at(-Math.cos(a) * 0.7, base + Math.sin(a) * 0.7, out + 0.06), at(-Math.cos(a) * r, base + Math.sin(a) * r, out + 0.06)], 0.05, 3, IRON);
  }
  for (const [k, wide] of [[0.7, 0.06], [1.9, 0.045], [r, 0.12]] as P[]) {
    details.tube(Array.from({ length: 15 }, (_, i): V3 => at(-Math.cos((i / 14) * Math.PI) * k, base + Math.sin((i / 14) * Math.PI) * k, out + 0.07)), wide, 3, k === r ? LACE : IRON);
  }
  // Bargeboards, with a row of points hanging from them like lace.
  for (const side of [-1, 1]) {
    mesh.tube([at(side * (half + 0.3), -0.1, out + 0.42), at(0, rise + 0.1, out + 0.42)], 0.16, 4, LACE);
    const teeth = 22;
    for (let i = 0; i < teeth; i++) {
      const on = (t: number, drop: number): V3 => at(side * half * (1 - t), rise * t - drop, out + 0.4);
      const [a, b, tip] = [on(i / teeth, 0.05), on((i + 1) / teeth, 0.05), on((i + 0.5) / teeth, 0.6)];
      const v = details.vertex(side < 0 ? a : b, [0, 0], LACE);
      details.vertex(tip, [0, 0], LACE);
      details.vertex(side < 0 ? b : a, [0, 0], LACE);
      details.triangle(v, v + 1, v + 2);
    }
  }
  const [fx, , fz] = at(0, 0, out + 0.5);
  mast(mesh, fx, fz, y + EAVES + rise, 1.6, 0.08, LACE);
  for (const l of [-half + 0.5, -2.4, 2.4, half - 0.5]) column(mesh, p(l, out - 0.3), y, EAVES);
  mesh.box(...p(0, out - 0.3), s.t[0], s.t[1], half * 2, 0.3, y + EAVES - 0.3, y + EAVES + 0.02, IRON, IRON, true);
  const [lx, lz] = p(0, out - 0.12);
  mesh.box(...p(0, out - 0.18), s.t[0], s.t[1], 4.4, 0.1, y + EAVES - 0.98, y + EAVES - 0.28, SIGN, SIGN, true);
  lettering(details, 'Lau Pa Sat', lx, lz, { nx: s.n[0], nz: s.n[1] }, y + EAVES - 0.91, 0.56, SIGN);
}

/** A row of stalls under one long lit sign, open to the front. */
function stalls(site: Site, s: Side, y: number, n: number, middle: number, wide: number, units: number): void {
  const { mesh, details } = site;
  const [x, z] = spot(s, middle);
  mesh.box(x, z, s.t[0], s.t[1], wide, 2.6, y, y + 2.5, paint('#4a3b30', 'shopfront', 'timber', n * 9), DARK);
  mesh.box(x, z, s.t[0], s.t[1], wide + 0.3, 2.9, y + 2.5, y + 3.6, DARK);
  const face = (l: number, o: number): P => spot(s, middle - wide / 2 + l, 1.3 + o);
  for (let i = 0; i < units; i++) {
    const at = (t: number, o: number): P => face((wide * (i + t)) / units, o);
    const [p, q] = [at(0.05, 0.18), at(0.95, 0.18)];
    const colour = ['#d8a437', '#b8432f', '#c9c2ae', '#2f6f62', '#d0703a', '#8f3f55'][(n * 5 + i) % 6]!;
    details.sign([p[0], y + 2.6, p[1]], [q[0], y + 2.6, q[1]], [q[0], y + 3.5, q[1]], [p[0], y + 3.5, p[1]], colour, FOOD[(n * 3 + i) % FOOD.length]!);
    // A counter with a warm lit display over it.
    const [cx, cz] = at(0.5, 0.35);
    mesh.box(cx, cz, s.t[0], s.t[1], (wide / units) * 0.9, 0.6, y, y + 1.05, paint('#7a5a40'), paint('#c9ccca', 'metal'));
    // Pictures of the dishes along the top.
    for (let k = 0; k < 4; k++) {
      const [a, b] = [at(0.1 + k * 0.2, 0.12), at(0.27 + k * 0.2, 0.12)];
      details.quad([a[0], y + 1.95, a[1]], [b[0], y + 1.95, b[1]], [b[0], y + 2.4, b[1]], [a[0], y + 2.4, a[1]], paint(['#e0c48a', '#b9603a', '#d9d2bf', '#8f9a4a', '#c98a3a'][(n + i * 3 + k) % 5]!));
    }
  }
}

/** A dark table for four with stools, and what people are eating at it. */
function table({ details, blockers, seats }: Site, [x, z]: P, [ux, uz]: P, y: number, n: number): void {
  const wood = paint('#4a3426');
  const black = paint('#2e2d2c');
  const at = (a: number, b: number): P => [x + ux * a - uz * b, z + uz * a + ux * b];
  details.box(x, z, ux, uz, 1.5, 0.75, y + 0.7, y + 0.77, wood, wood, true);
  details.box(x, z, ux, uz, 0.9, 0.12, y, y + 0.7, black);
  // Only drawn close up, so it has to say itself that it stops the bike.
  for (const k of [-0.4, 0.4]) blockers.circles.push([...at(k, 0), 0.4, y, y + 0.77]);
  const busy = n % 5 < 2;
  [[-0.4, 0.7], [0.4, 0.7], [-0.4, -0.7], [0.4, -0.7]].forEach(([a, b], i) => {
    const [sx, sz] = at(a!, b!);
    details.prism(circle(sx, sz, 0.17, 5), y, y + 0.47, black);
    if (!busy) return;
    seats?.push(sx, y + 0.47, sz, Math.atan2(-uz * b!, ux * b!));
    if ((n + i) % 2) return;
    // A tray with a plate or bowl, and a cup beside it.
    const top = y + 0.77;
    const side = Math.sign(b!);
    const [tx, tz] = at(a!, 0.18 * side);
    details.floor(orient([at(a! - 0.2, 0.05 * side), at(a! + 0.2, 0.05 * side), at(a! + 0.2, 0.33 * side), at(a! - 0.2, 0.33 * side)]), top + 0.012, paint(i % 3 ? '#6b615c' : '#7a4a35'));
    const dish = circle(tx, tz, 0.11, 6);
    details.prism(dish, top, top + 0.045, paint(['#d8a437', '#e6e2d6', '#8fb8c9'][(n + i) % 3]!), paint(['#c9a25e', '#8f4a2c', '#d9cda6', '#6f7a3a'][(n * 3 + i) % 4]!));
    details.prism(circle(...at(a! + 0.27, 0.2 * side), 0.035, 4), top, top + 0.12, paint(['#5a3522', '#d98a3a', '#c9d3d0'][(n + i * 2) % 3]!));
  });
}

function lauPaSat(site: Site): void {
  const { mesh, details } = site;
  const [cx, cz] = CENTRE;
  const eight: Ring = orient([[177.2, 204.6], [184.9, 232], [212.4, 247.2], [236.9, 237.5], [249.9, 216.2], [246, 189.6], [221.1, 174.6], [191.3, 181]]);
  const y = lowest(site, eight);
  const ring = (k: number): Ring => scaled(eight, k, CENTRE);
  const v = ([x, z]: P, h: number): V3 => [x, y + h, z];
  const louvres = paint('#3d4a42', 'louvred', 'charcoal', 3);
  mesh.floor(eight, y + 0.1, TIMBER);

  const [eaves, ridge, heel] = [sides(ring(OUTER)), sides(ring(TOP)), sides(ring(HEEL))];
  /** One nave for each side: the way it runs in, its left and right, and its eaves. */
  const naves = ridge.map((s, i) => {
    const m = along(s.a, s.b, 0.5);
    const d = unit([cx - m[0], 0, cz - m[1]]);
    const run: P = [d[0], d[2]];
    const across: P = [d[2], -d[0]];
    const flip = across[0] * s.t[0] + across[1] * s.t[1] < 0 ? -1 : 1;
    const right: P = [across[0] * flip, across[1] * flip];
    const foot = (side: number): P => meet(step(m, right, side * NAVE), run, heel[i]!.a, heel[i]!.t);
    return { m, run, right, feet: [foot(-1), foot(1)] as [P, P] };
  });
  /** Where the eaves of nave i and the next one meet, near the middle. */
  const crotch = naves.map((nave, i) => {
    const next = naves[(i + 1) % 8]!;
    return meet(nave.feet[1], nave.run, next.feet[0], next.run);
  });

  naves.forEach((nave, i) => {
    const [out, top, low] = [eaves[i]!, ridge[i]!, heel[i]!];
    const middle = out.length / 2;
    const valley = spot(out, middle, -meets(out));
    for (const side of [0, 1] as const) {
      const [corner, high, inner] = side ? [out.b, top.b, low.b] : [out.a, top.a, low.a];
      const inside = side ? crotch[i]! : crotch[(i + 7) % 8]!;
      const foot = nave.feet[side];
      plane(mesh, [v(corner, EAVES), v(spot(out, middle + (side ? PORCH : -PORCH)), EAVES), v(valley, EAVES + RISE), v(nave.m, RIDGE), v(high, RIDGE)], TILES);
      plane(mesh, [v(high, RIDGE), v(nave.m, RIDGE), v(foot, INNER), v(inner, INNER)], TILES);
      plane(mesh, [v(nave.m, RIDGE), v(CENTRE, RIDGE), v(inside, INNER), v(foot, INNER)], TILES);
      // Louvres under the inner eaves, above the flat roofs.
      for (const [p, q] of [[foot, inner], [foot, inside]] as [P, P][]) {
        mesh.wall(p, q, y + COURT, y + INNER, louvres);
        mesh.wall(q, p, y + COURT, y + INNER, louvres);
        mesh.tube([v(p, INNER), v(q, INNER)], 0.14, 4, LACE);
        mesh.tube([v(p, COURT - 0.15), v(q, COURT - 0.15)], 0.14, 4, IRON);
      }
      mesh.tube([v(corner, EAVES), v(spot(out, middle + (side ? PORCH : -PORCH)), EAVES)], 0.16, 4, LACE);
      mesh.tube([v(high, RIDGE + 0.05), v(nave.m, RIDGE + 0.05)], 0.2, 4, LACE);
      for (const t of [0, 0.3, 0.6]) {
        details.tube([v(along(corner, spot(out, middle), t), EAVES - 0.2), v(along(high, nave.m, t), RIDGE - 0.22)], 0.08, 3, IRON);
        details.tube([v(along(foot, inside, t), INNER - 0.2), v(along(nave.m, CENTRE, t * 0.62), RIDGE - 0.22)], 0.07, 3, IRON);
      }
    }
    mesh.tube([v(nave.m, RIDGE + 0.05), v(CENTRE, RIDGE + 0.05)], 0.2, 4, LACE);
    // A flat, pale roof fills the wedge between this nave and the next.
    const next = naves[(i + 1) % 8]!;
    plane(mesh, [v(nave.feet[1], COURT), v(low.b, COURT), v(next.feet[0], COURT), v(crotch[i]!, COURT)], paint('#c4c1b8', 'roof'));
  });

  // Columns in rings and down the naves, with brackets springing from each.
  const posts = (p: P, top: number, reach: number, ways: P[]): void => {
    column(mesh, p, y, top);
    for (const d of ways) bracket(site, p, d, y, top - 0.15, reach);
  };
  const minus = ([a, b]: P): P => [-a, -b];
  for (const s of sides(ring(0.985))) {
    // Five to a side, so that none stands in the middle of a way in.
    for (let i = 0; i < 5; i++) {
      const p = spot(s, (s.length * i) / 5);
      posts(p, EAVES + 0.7, 1.5, i ? [s.t, minus(s.t)] : [s.t, minus(s.n)]);
    }
  }
  naves.forEach((nave, i) => {
    const [a, b] = nave.feet;
    const [ia, ib] = [crotch[(i + 7) % 8]!, crotch[i]!];
    posts(ib, COURT, 2, [minus(nave.run), minus(nave.right), minus(naves[(i + 1) % 8]!.run)]);
    posts(heel[i]!.b, COURT, 1.8, [minus(heel[i]!.t), heel[(i + 1) % 8]!.t]);
    for (const t of [0, 0.5]) {
      posts(along(a, ia, t), COURT, 1.9, [nave.run, minus(nave.run), nave.right]);
      posts(along(b, ib, t), COURT, 1.9, [nave.run, minus(nave.run), minus(nave.right)]);
    }
    // Iron arches with lattice above them carry the high roof.
    for (const t of [0, 0.5, 1]) {
      const [p, q] = [along(a, ia, t), along(b, ib, t)];
      const arc = (k: number, less: number): V3 => v(along(p, q, (1 - Math.cos(k * Math.PI)) / 2), COURT - 0.2 + Math.sin(k * Math.PI) * (2.8 - less));
      mesh.tube(Array.from({ length: 13 }, (_, k) => arc(k / 12, 0)), 0.1, 4, IRON);
      details.tube(Array.from({ length: 13 }, (_, k) => arc(k / 12, 0.75)), 0.06, 3, IRON);
      for (let k = 1; k < 12; k++) details.tube([arc(k / 12, k % 2 ? 0 : 0.75), arc((k + 1) / 12, k % 2 ? 0.75 : 0)], 0.045, 2, IRON);
      mesh.tube([v(p, COURT - 0.1), v(q, COURT - 0.1)], 0.07, 4, IRON);
    }
    // Stalls line both sides of the nave, with tables down it and a clear way through.
    const long = Math.hypot(b[0] - ib[0], b[1] - ib[1]);
    for (const side of [0, 1] as const) {
      const [from, to] = side ? [b, ib] : [a, ia];
      const away = side ? nave.right : minus(nave.right);
      const [p, q] = [step(from, away, 1.6), step(to, away, 1.6)];
      const row = sides([p, q])[0]!;
      const facing = row.n[0] * away[0] + row.n[1] * away[1] < 0;
      stalls(site, facing ? row : sides([q, p])[0]!, y + 0.1, i * 2 + side, facing ? 3.4 : long - 3.4, 6.4, 3);
      for (let k = 0; k < 5; k++) table(site, step(step(from, away, -1.15), nave.run, k * 2.6 - 1.4), nave.run, y + 0.1, i * 3 + k);
    }
    // One more row at each corner faces out to the street.
    const o = heel[i]!.b;
    const d = unit([o[0] - cx, 0, o[1] - cz]);
    const middle = step(o, [d[0], d[2]], 1.9);
    const chord: P = [d[2], -d[0]];
    stalls(site, sides([step(middle, chord, -4), step(middle, chord, 4)])[0]!, y + 0.1, i * 5 + 3, 4, 8, 4);
    // Slow fans hang from the ridge.
    for (const t of [0.25, 0.55]) {
      const [x, z] = along(nave.m, CENTRE, t);
      const h = y + 7.4;
      details.turned(x, z, [[0.03, h], [0.03, y + RIDGE - 0.2]], 5, DARK);
      details.turned(x, z, [[0, h - 0.12], [0.16, h - 0.1], [0, h + 0.1]], 6, DARK);
      for (let j = 0; j < 5; j++) {
        const w = (j / 5) * Math.PI * 2 + i;
        details.box(x + Math.cos(w) * 0.9, z + Math.sin(w) * 0.9, Math.cos(w), Math.sin(w), 1.5, 0.2, h - 0.02, h + 0.02, DARK, DARK, true);
      }
    }
  });
  for (const s of eaves) gable(site, s, y);
  // More tables under the outer roof.
  sides(ring(0.86)).forEach((s, i) => {
    for (let j = 0; j < 6; j++) {
      const l = (s.length * (j + 0.5)) / 6;
      if (Math.abs(l - s.length / 2) > 2) for (const o of [-1.3, 1.3]) table(site, spot(s, l, o), s.n, y + 0.1, i * 3 + j);
    }
  });

  // The clock tower stands on eight columns in the middle.
  const hub = (r: number): P[] => circle(cx, cz, r, 8);
  mesh.prism(hub(4.2), y, y + 1.1, paint('#5d3a2a', 'metal'), paint('#4a3426'));
  for (const p of hub(3)) column(mesh, p, y, RIDGE - 1.6);
  const lantern = paint('#d9d5c9', 'arcade');
  mesh.floor(hub(4.5), y + RIDGE - 1.8, CREAM, [], true);
  mesh.walls(hub(4.5), y + RIDGE - 1.8, y + RIDGE - 1.3, IRON);
  mesh.prism(hub(4.4), y + RIDGE - 1.6, y + RIDGE + 2.6, lantern, CREAM);
  mesh.loft(hub(5.2), y + RIDGE + 2.4, hub(3), y + RIDGE + 5.2, TILES);
  mesh.prism(hub(2.9), y + RIDGE + 4.6, y + RIDGE + 11.6, CREAM);
  clocks(mesh, cx, cz, 1, 0, 2.75, y + RIDGE + 8.8, 1.2);
  mesh.prism(hub(3.6), y + RIDGE + 11.3, y + RIDGE + 11.9, CREAM, CREAM, true);
  mesh.prism(hub(2.1), y + RIDGE + 11.9, y + RIDGE + 14.2, lantern, CREAM);
  mesh.pyramid(hub(2.8), y + RIDGE + 14.2, [cx, y + RIDGE + 18.4, cz], TILES);
  mast(mesh, cx, cz, y + RIDGE + 18, 3.2, 0.09, CREAM);
}

export default {
  models: [{ name: 'Lau Pa Sat', tile: '116_114', build: lauPaSat }],
  corrections: {
    '70dd61f4': { hide: true, why: 'Lau Pa Sat is modelled by hand. The map guesses 78 m from the towers around it' },
    a4105eab: { height: 8, why: 'Lau Pa Sat annexe, height guessed from towers' },
    '1b2c96ae': { height: 4.6, look: { kind: 'block', wall: 'arcade', street: null, colour: '#e6e0d0', roofColour: '#a98270' }, why: 'A single-storey kitchen beside Lau Pa Sat. The map guesses 8 m, which cuts through the hall roof' },
    '7a76bb56': { height: 4.6, look: { kind: 'block', wall: 'shopfront', street: null, colour: '#e6e0d0', roofColour: '#a98270' }, why: 'A single-storey grill beside Lau Pa Sat, not a shophouse' },
  },
} satisfies Landmark;
