/**
 * Cavenagh Bridge over the Singapore River, 1869: four stone towers, straight iron stays, plate girders
 * and railings of iron wheels. Made for OpenCities; the ride draws its own lighter one in tools/river.
 *
 * Measured from five photos on Wikimedia Commons, which agree to about 0.2 m. The scale is the span
 * between the towers, 200 feet. Both ends and both sides are drawn alike. The wording on the
 * name plate and the arms in the crest are left out.
 */
import { paint } from '../buildings/landmarks/kit.ts';
import { shade } from '../buildings/landmarks/civic-district/face.ts';
import type { Mesh, Paint, V3 } from '../buildings/mesh.ts';
import type { P } from '../buildings/shape.ts';
import type { Site } from '../buildings/generic.ts';
import { barsAt, mix, range } from './bars.ts';

const IRON = paint('#d2cec3');
const RAIL = paint('#d9d6cd');
const GIRDER = paint('#c9c4b8');
const DARK = paint('#3e4242');
const GRANITE = paint('#9a9387');
const JOINT = paint('#6d675d');
const DRESSED = paint('#c6c0b2');
const HOLE = paint('#4a463f');
const ROAD = paint('#8d8a83');
const LAMP: Paint = { facade: 'plain', colour: '#ffe9bf', accent: 'lamp' };
const FRAME = paint('#33383a');

/** Ends of the deck on the map, from the north bank to the south bank. */
const NORTH: P = [150.601, 36.997];
const SOUTH: P = [181.274, 90.902];
/** From one beam under the deck to the next, with a post of the railing over each: 30 from tower to tower, counted in a photo. */
const BAY = 2.032;
/** Half the distance between the towers, and how far the towers, the girders and the railings stand from the middle line. */
const HALF = 30.48;
const TOWER = 3.25;
const SIDE = 2.97;
const EDGE = 4.72;
/** Rise of the deck in the middle, over the street at both ends. */
const RISE = 1.15;
/** Pins of the stays: how far from the tower, and the heights of the long stay, the lighter one under it and the short one. */
const PINS: [number, number, number, number?][] = [
  [4.74, 6.48, 6.19, 5.59], [8.13, 5.82, 5.23, 4.08], [11.53, 5.09, 4.42, 2.7], [14.98, 4.41, 3.76], [18.6, 3.72, 3.17], [22.3, 3.0, 2.68],
];

export function cavenaghBridge(site: Site): void {
  const { mesh, details } = site;
  const l = Math.hypot(SOUTH[0] - NORTH[0], SOUTH[1] - NORTH[1]);
  const [ux, uz] = [(NORTH[0] - SOUTH[0]) / l, (NORTH[1] - SOUTH[1]) / l];
  const [mx, mz] = [(NORTH[0] + SOUTH[0]) / 2, (NORTH[1] + SOUTH[1]) / 2];
  /** A point `s` metres north of the middle, `v` to the east of the middle line and `h` over the street. */
  const at = (s: number, v: number, h: number): V3 => [mx + ux * s - uz * v, h, mz + uz * s + ux * v];
  const deck = (s: number): number => RISE * Math.max(0, 1 - (s / HALF) ** 2);

  const { facet, solid, block, bar, pin } = barsAt(at);

  floorAndGirders();
  for (const side of [-1, 1]) {
    railing(side);
    for (const end of [-1, 1]) {
      tower(end, side);
      stays(end, side);
      anchor(end, side);
    }
  }
  for (const end of [-1, 1]) portal(end);

  function floorAndGirders(): void {
    const steps = 32;
    const points = range(steps + 1).map((i) => mix(-HALF - 0.6, HALF + 0.6, i / steps));
    for (const [i, a] of points.slice(0, -1).entries()) {
      const b = points[i + 1]!;
      const [ha, hb] = [deck(a), deck(b)];
      const sheet = (v0: number, v1: number, up: number, p: Paint): void => mesh.panel(at(a, v0, ha + up), at(a, v1, ha + up), at(b, v1, hb + up), at(b, v0, hb + up), p);
      sheet(-SIDE, SIDE, 0.03, ROAD);
      for (const s of [-1, 1]) {
        sheet(s < 0 ? -EDGE : SIDE, s < 0 ? -SIDE : EDGE, 0.02, shade(ROAD, 0.92));
        // The girder: a plate with a flange on its top, and the dark beam under the railing.
        const plate = (v: number, wide: number, y0: number, y1: number, p: Paint): void => solid(mesh,
          [at(a, v - wide / 2, ha + y0), at(a, v + wide / 2, ha + y0), at(b, v + wide / 2, hb + y0), at(b, v - wide / 2, hb + y0)],
          [at(a, v - wide / 2, ha + y1), at(a, v + wide / 2, ha + y1), at(b, v + wide / 2, hb + y1), at(b, v - wide / 2, hb + y1)], p);
        if (Math.abs((a + b) / 2) < HALF - 1) {
          plate(s * SIDE, 0.05, 0, 0.66, GIRDER);
          plate(s * SIDE, 0.3, 0.66, 0.72, GIRDER);
          plate(s * SIDE, 0.24, 0, 0.05, shade(GIRDER, 0.85));
        }
        plate(s * EDGE, 0.22, -0.55, 0.05, DARK);
      }
      mesh.panel(at(b, -EDGE, hb - 0.3), at(b, EDGE, hb - 0.3), at(a, EDGE, ha - 0.3), at(a, -EDGE, ha - 0.3), DARK);
    }
    // Ribs on the girders, and the beams across under the deck.
    const ribs = 52;
    for (const i of range(ribs + 1)) {
      const s = mix(-HALF + 1.3, HALF - 1.3, i / ribs);
      for (const side of [-1, 1]) for (const k of [-1, 1]) {
        const v = side * SIDE;
        details.panel(at(s, v + k * 0.02, deck(s)), at(s, v + k * 0.13, deck(s)), at(s, v + k * 0.13, deck(s) + 0.66), at(s, v + k * 0.02, deck(s) + 0.66), shade(GIRDER, 0.82));
      }
    }
    for (const i of range(29)) {
      const s = (i - 14) * BAY;
      block(mesh, [s - 0.13, s + 0.13], [-EDGE - 0.02, EDGE + 0.02], [deck(s) - 0.87, deck(s) - 0.3], DARK);
    }
    // Stone heads of the banks under both ends.
    for (const end of [-1, 1]) block(mesh, [Math.min(end * 29.4, end * 33), Math.max(end * 29.4, end * 33)], [-6, 6], [-8, 0.01], GRANITE);
  }

  /** Iron wheels between posts, under a round rail. The last metres turn outwards round the tower. */
  function railing(side: number): void {
    const path: P[] = range(33).map((i): P => [mix(-14 * BAY, 14 * BAY, i / 32), EDGE]);
    const turn = range(4).map((i): P => [14 * BAY + Math.sin(((i + 1) / 4) * 1.2) * 2.6, EDGE + (1 - Math.cos(((i + 1) / 4) * 1.2)) * 1.6]);
    path.push(...turn);
    path.unshift(...turn.map(([s, v]): P => [-s, v]).reverse());
    const line = (h: number): V3[] => path.map(([s, v]) => at(s, side * v, deck(s) + h));
    mesh.tube(line(1.09), 0.05, 6, RAIL);
    details.tube(line(0.09), 0.035, 4, RAIL);
    // The paving reaches out to the turned ends.
    for (const end of [-1, 1]) for (const [i, a] of [[14 * BAY, EDGE] as P, ...turn].slice(0, -1).entries()) {
      const b = turn[i]!;
      const quad = [at(end * a[0], side * EDGE * 0.9, 0.09), at(end * a[0], side * a[1], 0.09), at(end * b[0], side * b[1], 0.03), at(end * b[0], side * EDGE * 0.9, 0.03)];
      facet(mesh, quad, at(end * a[0], side * EDGE, -5), shade(ROAD, 0.92));
    }
    // Along the path, two wheels between posts, and a post over every beam.
    const pitch = BAY / 2;
    const bend = turn.reduce((sum, q, i) => sum + Math.hypot(q[0] - (turn[i - 1]?.[0] ?? 14 * BAY), q[1] - (turn[i - 1]?.[1] ?? EDGE)), 0);
    const early = Math.floor((bend + pitch / 2) / pitch);
    const spots: { s: number; v: number; ds: number; dv: number }[] = [];
    let left = bend + pitch / 2 - early * pitch;
    for (const [i, a] of path.slice(0, -1).entries()) {
      const b = path[i + 1]!;
      const run = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (; left < run; left += pitch) spots.push({ s: mix(a[0], b[0], left / run), v: mix(a[1], b[1], left / run), ds: (b[0] - a[0]) / run, dv: (b[1] - a[1]) / run });
      left -= run;
    }
    for (const [i, { s, v, ds, dv }] of spots.entries()) {
      const h = deck(s) + 0.59;
      const spot = (x: number, y: number, out = 0): V3 => at(s + ds * x - dv * out, side * (v + dv * x + ds * out), h + y);
      const ring = (r: number, thick: number, n: number): void => details.tube(range(n + 1).map((k) => spot(Math.cos((k / n) * Math.PI * 2) * r, Math.sin((k / n) * Math.PI * 2) * r)), thick, 4, RAIL);
      ring(0.48, 0.028, 16);
      ring(0.25, 0.022, 12);
      for (const k of [1, 3]) {
        const [c, d] = [Math.cos((k * Math.PI) / 4) * 0.54, Math.sin((k * Math.PI) / 4) * 0.54];
        details.tube([spot(-c, -d), spot(c, d)], 0.02, 4, RAIL);
      }
      details.tube([spot(0, 0, -0.05), spot(0, 0, -0.045), spot(0, 0, 0.045), spot(0, 0, 0.05)], (t) => (t > 0.1 && t < 0.9 ? 0.06 : 0), 6, RAIL);
      if ((i - early) % 2 === 0) details.tube([spot(-pitch / 2, -0.62), spot(-pitch / 2, 0.5)], 0.04, 5, RAIL);
    }
  }

  function tower(end: number, side: number): void {
    const [s, v] = [end * HALF, side * TOWER];
    const part = (to: Mesh, ds: number, dv: number, h: P, p: Paint, top?: P): void =>
      block(to, [s - ds, s + ds], [v - dv, v + dv], h, p, top && [[s - top[0], s + top[0]], [v - top[1], v + top[1]]]);
    part(mesh, 1.34, 0.96, [-0.3, 0.8], GRANITE);
    part(mesh, 1.34, 0.96, [0.8, 0.92], GRANITE, [1.16, 0.8]);
    part(mesh, 1.13, 0.76, [0.88, 4.8], GRANITE);
    part(mesh, 1.13, 0.76, [4.8, 5.2], GRANITE, [0.8, 0.66]);
    part(mesh, 0.8, 0.66, [5.18, 6.58], GRANITE);
    // Joints between the stones.
    for (const [ds, dv, from, to, n] of [[1.13, 0.76, 0.92, 4.8, 6], [0.8, 0.66, 5.2, 6.56, 2]] as const) for (const i of range(n).slice(1)) {
      const h = mix(from, to, i / n);
      part(details, ds + 0.006, dv + 0.006, [h - 0.018, h + 0.018], JOINT);
    }
    // A narrower pillar runs up the middle of the two long faces.
    for (const k of [-1, 1]) block(mesh, [s - 0.55, s + 0.55], [v + k * 0.7 - 0.12, v + k * 0.7 + 0.12], [0.8, 5], GRANITE);
    part(mesh, 0.86, 0.72, [6.56, 6.68], DRESSED);
    part(mesh, 0.98, 0.83, [6.68, 6.8], DRESSED);
    part(mesh, 0.92, 0.77, [6.8, 6.9], DRESSED);
    // The pale head, open from front to back for the stays.
    const [ds, dv] = [0.82, 0.68];
    for (const k of [-1, 1]) {
      block(mesh, [s - ds, s + ds], [v + k * (dv + 0.37) / 2 - (dv - 0.37) / 2, v + k * (dv + 0.37) / 2 + (dv - 0.37) / 2], [6.9, 8.5], DRESSED);
      // Its closed sides have a raised frame.
      const w = v + k * dv;
      for (const [a, b, c, d] of [[-0.55, 0.55, 7.08, 7.14], [-0.55, 0.55, 8.2, 8.26], [-0.55, -0.49, 7.14, 8.2], [0.49, 0.55, 7.14, 8.2]] as const) block(details, [s + a, s + b], [w - 0.03, w + 0.03], [c, d], DRESSED);
    }
    block(mesh, [s - ds, s + ds], [v - 0.39, v + 0.39], [6.9, 7.04], DRESSED);
    block(mesh, [s - ds, s + ds], [v - 0.39, v + 0.39], [8.3, 8.5], DRESSED);
    block(mesh, [s - 0.05, s + 0.05], [v - 0.38, v + 0.38], [7.04, 8.3], HOLE);
    part(mesh, 0.88, 0.74, [8.46, 8.56], DRESSED);
    part(mesh, 1, 0.86, [8.56, 8.72], DRESSED);
    part(mesh, 1, 0.86, [8.72, 8.92], DRESSED, [0.2, 0.18]);
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      const [x, , z] = at(s + a * 0.84, v + b * 0.7, 0);
      details.turned(x, z, [[0.1, 8.7], [0.1, 8.82], [0.05, 8.86], [0.11, 8.98], [0.09, 9.08], [0.03, 9.2], [0, 9.36]], 8, DRESSED);
    }
    const [x, , z] = at(s, v, 0);
    mesh.turned(x, z, [[0.16, 8.88], [0.12, 9], [0.06, 9.1], [0.05, 9.6], [0.1, 9.64], [0.1, 9.72], [0.035, 9.78], [0.03, 10.4], [0, 10.96]], 8, DRESSED);
    details.tube([at(s, v - 0.16, 10.45), at(s, v + 0.16, 10.45)], 0.012, 4, DRESSED);
    details.tube([at(s - 0.16, v, 10.45), at(s + 0.16, v, 10.45)], 0.012, 4, DRESSED);
  }

  /** From each tower two long stays that meet in the middle of the bridge, a short heavy one, and thin rods between their pins. */
  function stays(end: number, side: number): void {
    const s = (d: number): number => end * (HALF - d);
    const v = (d: number): number => side * mix(TOWER, SIDE, Math.min(1, d / 11.5));
    const chain = (points: P[], gap: number, wide: number, tall: number, r: number): void => {
      for (const [i, a] of points.slice(0, -1).entries()) {
        const b = points[i + 1]!;
        for (const k of [-1, 1]) bar(mesh, [s(a[0]), a[1]], [s(b[0]), b[1]], [v(a[0]) + k * gap, v(b[0]) + k * gap], wide, tall, IRON);
        if (i) pin(details, s(a[0]), a[1], v(a[0]) - gap - 0.09, v(a[0]) + gap + 0.09, r, IRON);
      }
    };
    const foot = 15.8;
    chain([[0.2, 7.42], ...PINS.map(([d, h]): P => [d, h]), [25.7, 2.39], [HALF, 1.8]], 0.15, 0.06, 0.12, 0.13);
    chain([[0.2, 7.4], ...PINS.map(([d, , h]): P => [d, h]), [25.7, 2.36]], 0.1, 0.05, 0.08, 0.09);
    chain([[0.2, 7.6], ...PINS.filter((p) => p[3]).map((p): P => [p[0], p[3]!]), [foot, deck(HALF - foot) + 0.1]], 0.17, 0.075, 0.15, 0.17);
    pin(details, s(foot), deck(HALF - foot) + 0.12, v(foot) - 0.26, v(foot) + 0.26, 0.1, IRON);
    for (const [d, high, low, short] of PINS) details.tube([at(s(d), v(d), short ? short - 0.25 : low - 0.1), at(s(d), v(d), high)], 0.022, 5, IRON);
  }

  /** Ten flat bars side by side go down behind the tower into the paving. */
  function anchor(end: number, side: number): void {
    const s = (d: number): number => end * (HALF + d);
    const [top, low]: [P, P] = [[0.3, 7.35], [12.25, 0]];
    const on = (t: number): P => [mix(top[0], low[0], t), mix(top[1], low[1], t)];
    const v = (t: number): number => side * mix(TOWER, 3.16, t);
    const go = (from: number, to: number, offs: number[], wide: number, tall: number, p = IRON): void => {
      const [a, b] = [on(from), on(to)];
      for (const o of offs) bar(mesh, [s(a[0]), a[1]], [s(b[0]), b[1]], [v(from) + o, v(to) + o], wide, tall, p);
    };
    const five = range(5).flatMap((i) => [-1, 1].map((k) => k * (0.085 + i * 0.075)));
    go(0, 0.88, five.map((o) => o * 0.8), 0.04, 0.1);
    go(0.37, 0.385, [-0.2, 0.2], 0.38, 0.2);
    go(0.86, 0.94, [-0.23, 0.23], 0.43, 0.3);
    go(0.93, 1.02, range(6).flatMap((i) => [-1, 1].map((k) => k * (0.035 + i * 0.053))), 0.03, 0.16);
    const [d, h] = on(0.915);
    pin(details, s(d), h - 0.04, v(0.915) - 0.5, v(0.915) + 0.5, 0.12, IRON);
    // The caps on the bars are ribbed.
    for (const i of range(9)) go(0.862, 0.938, [(i - 4) * 0.095], 0.03, 0.34, shade(IRON, 0.9));
  }

  /** The iron beam between a pair of towers, with holes of eight sides, a crest and a lantern. */
  function portal(end: number): void {
    const s = end * HALF;
    const [y0, y1, reach] = [5.94, 6.68, TOWER - 0.6];
    block(mesh, [s - 0.17, s + 0.17], [-reach, reach], [y1, y1 + 0.07], IRON);
    block(mesh, [s - 0.1, s + 0.1], [-reach, reach], [y1 + 0.07, 6.85], IRON);
    block(mesh, [s - 0.2, s + 0.2], [-reach, reach], [6.85, 6.92], IRON);
    block(mesh, [s - 0.15, s + 0.15], [-reach, reach], [5.86, y0], IRON);
    const t = 0.08;
    const cells: [number, number, boolean][] = [[-0.6, 0.6, false]];
    for (const k of [0, 1, 2]) for (const m of [-1, 1]) {
      const [a, b] = [0.6 + k * 0.62, 0.6 + (k + 1) * 0.62];
      cells.push(m < 0 ? [-b, -a, true] : [a, b, true]);
    }
    for (const [a, b, open] of cells) {
      const [m, h] = [(a + b) / 2, (y0 + y1) / 2 + 0.01];
      if (!open) {
        block(mesh, [s - t, s + t], [a, b], [y0, y1], IRON);
        block(details, [s - t - 0.03, s + t + 0.03], [m - 0.5, m + 0.5], [h - 0.26, h + 0.26], FRAME);
        block(details, [s - t - 0.045, s + t + 0.045], [m - 0.46, m + 0.46], [h - 0.22, h + 0.22], IRON);
        continue;
      }
      const [r, c] = [0.255, 0.15];
      const inner: P[] = [[c, r], [r, c], [r, -c], [c, -r], [-c, -r], [-r, -c], [-r, c], [-c, r]].map(([p, q]): P => [m + p!, h + q!]);
      const outer: P[] = [[b, y1], [b, y1], [b, y0], [b, y0], [a, y0], [a, y0], [a, y1], [a, y1]];
      for (const i of range(8)) {
        const j = (i + 1) % 8;
        for (const k of [-1, 1]) facet(mesh, [at(s + k * t, ...inner[i]!), at(s + k * t, ...inner[j]!), at(s + k * t, ...outer[j]!), at(s + k * t, ...outer[i]!)], at(s, m, h), IRON);
        // The inside of the hole, which looks towards its middle.
        const [p, q] = [inner[i]!, inner[j]!];
        const beyond = at(s, m + (p[0] + q[0] - 2 * m) * 2, h + (p[1] + q[1] - 2 * h) * 2);
        facet(details, [at(s - t, ...p), at(s + t, ...p), at(s + t, ...q), at(s - t, ...q)], beyond, shade(IRON, 0.8));
        for (const k of [-1, 1]) {
          const big = (n: P): P => [m + (n[0] - m) * 1.14, h + (n[1] - h) * 1.14];
          facet(details, [at(s + k * (t + 0.02), ...p), at(s + k * (t + 0.02), ...q), at(s + k * (t + 0.02), ...big(q)), at(s + k * (t + 0.02), ...big(p))], at(s, m, h), shade(IRON, 1.05));
        }
      }
    }
    // Small bosses along the frieze.
    for (const i of range(7)) for (const k of [-1, 1]) block(details, [s + k * 0.11 - 0.02, s + k * 0.11 + 0.02], [(i - 3) * 0.72 - 0.035, (i - 3) * 0.72 + 0.035], [6.765, 6.835], shade(IRON, 0.85));
    // The crest, as an outline.
    const crest: P[] = [[0.56, 0], [0.56, 0.06], [0.48, 0.08], [0.5, 0.2], [0.4, 0.3], [0.37, 0.42], [0.25, 0.5], [0.22, 0.6], [0.09, 0.62], [0.06, 0.66]];
    const shape = [...crest, ...crest.map(([p, q]): P => [-p, q]).reverse()].map(([p, q]): P => [p, 6.92 + q]);
    const inside = at(s, 0, 7.2);
    for (const i of range(crest.length - 1)) {
      const [p, q] = [shape[i]!, shape[i + 1]!];
      for (const k of [-1, 1]) facet(mesh, [at(s + k * 0.06, ...p), at(s + k * 0.06, ...q), at(s + k * 0.06, -q[0], q[1]), at(s + k * 0.06, -p[0], p[1])], inside, IRON);
      for (const k of [-1, 1]) facet(mesh, [at(s - 0.06, k * p[0], p[1]), at(s + 0.06, k * p[0], p[1]), at(s + 0.06, k * q[0], q[1]), at(s - 0.06, k * q[0], q[1])], inside, shade(IRON, 0.9));
    }
    for (const k of [-1, 1]) {
      block(details, [s + k * 0.07 - 0.02, s + k * 0.07 + 0.02], [-0.17, 0.17], [7.08, 7.42], shade(IRON, 1.05));
      for (const m of [-1, 1]) pin(details, s, 7.02, m * 0.42 - 0.06, m * 0.42 + 0.06, 0.09, IRON);
    }
    const [x, , z] = at(s, 0, 0);
    mesh.turned(x, z, [[0.09, 7.56], [0.05, 7.6], [0.05, 7.64], [0.1, 7.69], [0.11, 7.75], [0.07, 7.82], [0, 7.85]], 8, IRON);
    // Struts under both ends of the beam.
    for (const k of [-1, 1]) {
      bar(mesh, [s, 5.02], [s, 5.9], [k * 2.5, k * 1.62], 0.12, 0.14, IRON);
      bar(details, [s, 5.45], [s, 5.9], [k * 2.5, k * 2.12], 0.05, 0.08, IRON);
    }
    // The lantern on its rod.
    details.tube([at(s, 0, 5.88), at(s, 0, 5.36)], 0.018, 5, FRAME);
    const rows: P[] = [[0.03, 5.38], [0.08, 5.3], [0.23, 5.16], [0.25, 5.12]];
    details.turned(x, z, [...rows].reverse(), 6, FRAME);
    mesh.turned(x, z, [[0.13, 4.7], [0.22, 5.12]], 6, LAMP);
    details.turned(x, z, [[0, 4.55], [0.03, 4.6], [0.06, 4.64], [0.14, 4.7]], 6, FRAME);
    for (const i of range(6)) {
      const a = (i / 6) * Math.PI * 2;
      details.tube([[x + Math.cos(a) * 0.135, 4.69, z - Math.sin(a) * 0.135], [x + Math.cos(a) * 0.23, 5.13, z - Math.sin(a) * 0.23]], 0.014, 4, FRAME);
    }
  }
}
