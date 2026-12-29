/**
 * Anderson Bridge over the Singapore River, 1910: three steel trusses joined by arches, a gateway over
 * each end of the two footways and a fluted pillar at each end of the middle truss. Made for OpenCities;
 * the ride draws its own lighter one in tools/river.
 *
 * Measured from five photos on Wikimedia Commons, two of them from above. Three more show details.
 * The scale is the span of the trusses, 204 feet, which is 20 panels. Both ends and both sides are drawn
 * alike. What lies under the deck is dark in every photo, so it is plain. The name plate is left out.
 */
import { paint } from '../buildings/landmarks/kit.ts';
import { shade } from '../buildings/landmarks/civic-district/face.ts';
import type { Paint, V3 } from '../buildings/mesh.ts';
import type { P } from '../buildings/shape.ts';
import type { Site } from '../buildings/generic.ts';
import { barsAt, mix, range } from './bars.ts';

const STEEL = paint('#dcddd8');
const INNER = paint('#c6c8c4');
const RAIL = paint('#c9d6d5');
const UNDER = paint('#33373a');
const STONE = paint('#e4e2da');
const JOINT = paint('#bbb9b0');
const ROAD = paint('#8b8b88');
const PAVED = paint('#98958f');
const BLACK = paint('#2b2b2b');
const WHITE = paint('#e9e9e4');
const IRON = paint('#2f3436');
const LAMP: Paint = { facade: 'plain', colour: '#ffe9bf', accent: 'lamp' };

/** The middle of the bridge in the tile, and the direction along it to the north bank. */
export const MIDDLE: P = [238.488, 241.258];
const [UX, UZ] = [-0.7814, -0.6241];

const PANEL = 62.18 / 20;
/** From one truss to the next, and from the middle line to the railings. */
const APART = 10.8;
const EDGE = 14.05;
/** Height of the trusses at each upright, from the middle to the end. */
const TOP = [5.98, 5.94, 5.84, 5.65, 5.39, 5.04, 4.59, 4.06, 3.32, 2.62, 1.99];
/** Half the width of a truss. */
const HALF = 0.39;

const top = (s: number): number => {
  const t = Math.min(9.999, Math.abs(s) / PANEL);
  return mix(TOP[Math.floor(t)]!, TOP[Math.floor(t) + 1]!, t % 1);
};

export function andersonBridge(site: Site): void {
  const { mesh, details } = site;
  const at = (s: number, v: number, h: number): V3 => [MIDDLE[0] + UX * s - UZ * v, h, MIDDLE[1] + UZ * s + UX * v];
  const { facet, solid, block, bar } = barsAt(at);
  /** The same piece at both ends, or on both sides. */
  const both = (f: (k: number) => void): void => [-1, 1].forEach(f);
  const span = (a: number, b: number): P => [Math.min(a, b), Math.max(a, b)];

  floor();
  for (const v of [-APART, 0, APART]) truss(v);
  both((side) => {
    for (const i of [-4, -2, 0, 2, 4]) arch(i * PANEL, side);
    railing(side);
    both((end) => {
      gateway(end, side);
      flank(end, side);
    });
  });
  both(pillar);

  function floor(): void {
    const end = 10 * PANEL + 0.4;
    // The footways widen towards the gateways, as the railings do.
    block(mesh, [-end, end], [-APART, APART], [-0.35, 0.02], ROAD);
    both((side) => {
      const out: P[] = [[-29.4, 14.9], [-24.5, EDGE], [24.5, EDGE], [29.4, 14.9]];
      out.slice(0, -1).forEach(([a, va], i) => {
        const [b, vb] = out[i + 1]!;
        const low = (h: number): V3[] => [at(a, side * APART, h), at(b, side * APART, h), at(b, side * vb, h), at(a, side * va, h)];
        solid(mesh, low(-0.35), low(0.03), PAVED);
      });
      both((k) => block(mesh, span(k * 29.3, k * 36.5), span(side * (APART - 0.4), side * 15.4), [-0.35, 0.03], PAVED));
    });
    // Between the end of the trusses and the street.
    both((k) => block(mesh, span(k * end, k * 36.5), [-APART, APART], [-0.35, 0.02], ROAD));
    // A dark beam under every upright, and two along each roadway.
    for (const i of range(21)) {
      const s = (i - 10) * PANEL;
      block(mesh, [s - 0.15, s + 0.15], [-APART, APART], [-1.5, -0.35], UNDER);
      both((side) => solid(mesh,
        [at(s - 0.1, side * APART, -1.5), at(s + 0.1, side * APART, -1.5), at(s + 0.1, side * 13.9, -0.6), at(s - 0.1, side * 13.9, -0.6)],
        [at(s - 0.1, side * APART, -0.35), at(s + 0.1, side * APART, -0.35), at(s + 0.1, side * 13.9, -0.35), at(s - 0.1, side * 13.9, -0.35)], UNDER));
    }
    for (const v of [-7.2, -3.6, 3.6, 7.2]) block(mesh, [-end, end], [v - 0.12, v + 0.12], [-1, -0.35], UNDER);
    // The banks under both ends.
    both((k) => block(mesh, span(k * 30.4, k * 36.4), [-15.2, 15.2], [-7, -0.3], paint('#a39d90')));
  }

  function truss(v: number): void {
    const end = 10 * PANEL;
    // The top: a box with a plate that lies over it, and the box at the foot, most of it below the street.
    for (const i of range(20)) {
      const [a, b] = [(i - 10) * PANEL, (i - 9) * PANEL];
      const [ha, hb] = [top(a), top(b)];
      const run = (wide: number, low: number, high: number, p: Paint): void => solid(mesh,
        [at(a, v - wide, ha + low), at(b, v - wide, hb + low), at(b, v + wide, hb + low), at(a, v + wide, ha + low)],
        [at(a, v - wide, ha + high), at(b, v - wide, hb + high), at(b, v + wide, hb + high), at(a, v + wide, ha + high)], p, true);
      run(HALF - 0.05, -0.78, -0.05, STEEL);
      run(HALF + 0.08, -0.06, 0, STEEL);
    }
    block(mesh, [-end, end], [v - HALF, v + HALF], [-1.9, -0.05], UNDER);
    block(mesh, [-end, end], [v - HALF, v + HALF], [-0.05, 0.32], STEEL);
    // The black and white kerb along the roadways.
    for (const k of v === 0 ? [-1, 1] : [-Math.sign(v)]) for (const i of range(74)) {
      const s = (i - 37) * 0.85;
      block(details, [Math.max(-end, s), Math.min(end, s + 0.85)], span(v + k * HALF, v + k * (HALF + 0.24)), [0, 0.22], i % 2 ? BLACK : WHITE);
    }
    // Uprights: two plates with a zigzag of thin bars on both faces.
    for (const i of range(17)) {
      const s = (i - 8) * PANEL;
      const high = top(s) - 0.75;
      both((k) => {
        block(mesh, span(s + k * 0.24, s + k * 0.3), [v - 0.27, v + 0.27], [0.3, high], INNER);
        both((f) => {
          block(details, span(s + k * 0.19, s + k * 0.31), span(v + f * 0.27, v + f * 0.31), [0.3, high], STEEL);
        });
      });
      const n = Math.round((high - 0.4) / 0.42);
      for (const f of [-1, 1]) for (const j of range(n)) {
        const side = j % 2 ? 1 : -1;
        const h = (x: number): number => mix(0.4, high - 0.05, x / n);
        bar(details, [s - side * 0.21, h(j)], [s + side * 0.21, h(j + 1)], [v + f * 0.28, v + f * 0.28], 0.025, 0.075, STEEL);
      }
      // Wide plates join it to the top and the foot.
      both((f) => {
        block(mesh, [s - 0.42, s + 0.42], span(v + f * 0.31, v + f * 0.35), [high - 0.3, high + 0.3], STEEL);
        block(mesh, [s - 0.42, s + 0.42], span(v + f * 0.31, v + f * 0.35), [0.28, 0.62], STEEL);
      });
    }
    // Pairs of slanting bars. They lean towards the middle, and cross in the four panels there.
    both((k) => {
      for (const i of range(10)) {
        const from = (i - 8) * PANEL;
        both((f) => bar(mesh, [k * from, top(from) - 0.3], [k * (from + PANEL), 0.25], [v + f * 0.3, v + f * 0.3], 0.05, 0.4, STEEL));
      }
      // The last one before the closed end, with a rib beside it.
      const [high, low] = [9 * PANEL + 0.1, 8 * PANEL + 0.35];
      both((f) => {
        bar(mesh, [k * high, top(high) - 0.2], [k * low, 0.25], [v + f * 0.3, v + f * 0.3], 0.05, 0.34, STEEL);
        // The closed end: a plate with ribs.
        const w = v + f * 0.25;
        const quad: P[] = [[high - 0.35, top(high - 0.35) - 0.5], [end, top(end) - 0.1], [end, 0.2], [low + 0.95, 0.2]];
        facet(mesh, quad.map(([s, h]) => at(k * s, w, h)), at(k * end, v, 1), STEEL);
        for (const s of [9.05, 9.3, 9.42, 9.62, 9.74, 9.97].map((q) => q * PANEL)) block(details, span(k * (s - 0.035), k * (s + 0.035)), span(w, w + f * 0.12), [0.3, top(s) - 0.1], STEEL);
      });
      block(mesh, span(k * (end - 0.06), k * end), [v - 0.35, v + 0.35], [0, top(end)], STEEL);
      // Handrails on both faces.
      for (const h of [0.62, 1.05]) details.tube([at(-end + 0.5, v + k * 0.42, h), at(end - 0.5, v + k * 0.42, h)], 0.035, 5, STEEL);
    });
    // Small spotlights on the outer edge.
    if (v) for (const i of range(19)) {
      const s = (i - 9) * PANEL;
      const [x, , z] = at(s, v + Math.sign(v) * 0.52, 0);
      details.turned(x, z, [[0.07, top(s) - 0.02], [0.07, top(s) + 0.24], [0, top(s) + 0.26]], 6, STEEL);
    }
  }

  /** An arch over a roadway: two bands with a lattice between them, on legs that stand inside the trusses. */
  function arch(s: number, side: number): void {
    const [reach, foot, rise] = [APART / 2 - 0.5, 3.5, 3.5];
    const n = 20;
    const line = (inset: number): P[] => range(n + 1).map((i): P => {
      const a = (i / n) * Math.PI;
      return [side * (APART / 2) - Math.cos(a) * (reach - inset), foot + Math.sin(a) * (rise - inset)];
    });
    const [outer, inner] = [line(0), line(0.5)];
    const band = (a: P[], thick: number, wide: number): void => {
      for (const i of range(n)) {
        const ring = ([v, h]: P, [w, y]: P): V3[] => [at(s - wide, v, h), at(s + wide, v, h), at(s + wide, w, y), at(s - wide, w, y)];
        const inwards = (q: P): P => [q[0] + (side * (APART / 2) - q[0]) * thick * 0.2, q[1] - thick * Math.max(0.15, (q[1] - foot) / rise)];
        solid(mesh, ring(a[i]!, inwards(a[i]!)), ring(a[i + 1]!, inwards(a[i + 1]!)), STEEL, false);
      }
    };
    band(outer, 0.07, 0.2);
    band(inner, 0.07, 0.2);
    for (const i of range(n)) for (const f of [-0.15, 0.15]) {
      const [a, b] = i % 2 ? [outer[i]!, inner[i + 1]!] : [inner[i]!, outer[i + 1]!];
      const [c, d] = i % 2 ? [inner[i]!, outer[i + 1]!] : [outer[i]!, inner[i + 1]!];
      details.tube([at(s + f, ...a), at(s + f, ...b)], 0.03, 4, STEEL);
      details.tube([at(s + f, ...c), at(s + f, ...d)], 0.03, 4, STEEL);
    }
    both((k) => {
      const v = side * (APART / 2) + k * (reach - 0.25);
      block(mesh, [s - 0.2, s + 0.2], [v - 0.25, v + 0.25], [0.02, foot + 0.05], STEEL);
    });
  }

  /** The railing of a footway: posts, two rails and a lattice. Its ends turn outwards. */
  function railing(side: number): void {
    const path: P[] = [[-29.1, 14.85], [-24.5, EDGE], [24.5, EDGE], [29.1, 14.85]];
    path.slice(0, -1).forEach(([a, va], leg) => {
      const [b, vb] = path[leg + 1]!;
      const spot = (t: number, h: number): V3 => at(mix(a, b, t), side * mix(va, vb, t), h);
      for (const [h, r] of [[0.9, 0.05], [0.74, 0.022], [0.28, 0.022], [-0.16, 0.035]] as const) (h > 0.8 ? mesh : details).tube([spot(0, h), spot(1, h)], r, h > 0.8 ? 6 : 4, RAIL);
      const cells = Math.round((b - a) / (PANEL / 9));
      for (const i of range(cells)) for (const [h0, h1] of [[-0.14, 0.27], [0.29, 0.73]] as const) {
        const [p, q] = [i / cells, (i + 1) / cells];
        details.tube([spot(p, h0), spot(q, h1)], 0.016, 3, RAIL);
        details.tube([spot(p, h1), spot(q, h0)], 0.016, 3, RAIL);
      }
      if (leg !== 1) for (const i of range(5)) details.tube([spot(i / 4, -0.3), spot(i / 4, 0.9)], 0.035, 5, RAIL);
    });
    for (const i of range(47)) {
      const s = ((i - 23) * PANEL) / 3;
      const main = (i - 23) % 3 === 0;
      const v = side * EDGE;
      details.tube([at(s, v, main ? -0.55 : -0.3), at(s, v, 0.9)], main ? 0.05 : 0.032, 5, RAIL);
      if (main) block(details, [s - 0.11, s + 0.11], [v - 0.1, v + 0.1], [-0.78, -0.55], UNDER);
    }
    block(mesh, [-24.5, 24.5], [side * EDGE - 0.08, side * EDGE + 0.08], [-0.36, -0.2], RAIL);
  }

  /** A block of masonry with joints drawn round it. */
  function masonry(s: P, v: P, h: P, courses: number): void {
    block(mesh, s, v, h, STONE);
    for (const i of range(courses).slice(1)) {
      const y = mix(h[0], h[1], i / courses);
      block(details, [s[0] - 0.006, s[1] + 0.006], [v[0] - 0.006, v[1] + 0.006], [y - 0.02, y + 0.02], JOINT);
    }
  }

  function gateway(end: number, side: number): void {
    const [cs, cv] = [end * 33.76, side * 12.96];
    const [ds, dv] = [1.43, 2.91];
    const [plinth, wall, cornice] = [1.32, 5.12, 5.98];
    const [open, spring] = [1.3, 3.2];
    // Two piers, each with a shallow projection on both faces, and the arch between them.
    both((k) => {
      const v = (a: number, b: number): P => span(cv + k * a, cv + k * b);
      masonry([cs - ds, cs + ds], v(open, dv), [plinth, wall], 11);
      block(mesh, [cs - ds - 0.12, cs + ds + 0.12], v(dv - 1.3, dv + 0.06), [plinth, wall], STONE);
      for (const i of range(11).slice(1)) block(details, [cs - ds - 0.126, cs + ds + 0.126], v(dv - 1.306, dv + 0.066), [mix(plinth, wall, i / 11) - 0.02, mix(plinth, wall, i / 11) + 0.02], JOINT);
      block(mesh, [cs - ds - 0.18, cs + ds + 0.18], v(open - 0.02, dv + 0.12), [-0.3, plinth - 0.14], STONE);
      block(mesh, [cs - ds - 0.24, cs + ds + 0.24], v(open - 0.05, dv + 0.18), [plinth - 0.14, plinth], STONE);
    });
    const n = 12;
    const round = (r: number): P[] => range(n + 1).map((i): P => [cv - Math.cos((i / n) * Math.PI) * r, spring + Math.sin((i / n) * Math.PI) * r]);
    const [hole, rim] = [round(open), round(open + 0.36)];
    for (const i of range(n)) {
      const [a, b] = [hole[i]!, hole[i + 1]!];
      const far = at(cs, 2 * a[0] - cv, 2 * a[1] - spring);
      facet(mesh, [at(cs - ds, ...a), at(cs + ds, ...a), at(cs + ds, ...b), at(cs - ds, ...b)], far, shade(STONE, 0.92));
      both((k) => {
        const s = cs + k * ds;
        facet(mesh, [at(s, ...a), at(s, ...b), at(s, b[0], wall), at(s, a[0], wall)], at(cs, cv, spring), STONE);
        // The ring of stones round the arch.
        const o = s + k * 0.05;
        const [c, d] = [rim[i]!, rim[i + 1]!];
        const gap = 0.05;
        facet(details, [at(o, ...a), at(o, mix(a[0], b[0], 1 - gap), mix(a[1], b[1], 1 - gap)), at(o, mix(c[0], d[0], 1 - gap), mix(c[1], d[1], 1 - gap)), at(o, ...c)], at(cs, cv, spring), STONE);
      });
    }
    // A keystone on both faces.
    both((k) => block(mesh, span(cs + k * ds, cs + k * (ds + 0.18)), [cv - 0.2, cv + 0.2], [spring + open - 0.04, spring + open + 0.55], STONE));
    const slab = (over: number, h: P): void => block(mesh, [cs - ds - over, cs + ds + over], [cv - dv - over, cv + dv + over], h, STONE);
    slab(0.1, [wall - 0.04, wall + 0.1]);
    slab(0.04, [wall + 0.1, wall + 0.52]);
    slab(0.2, [wall + 0.52, wall + 0.62]);
    slab(0.4, [wall + 0.62, cornice]);
    // Teeth under the cornice.
    both((k) => {
      for (const i of range(17)) block(details, span(cs + k * (ds + 0.04), cs + k * (ds + 0.2)), [cv + (i - 8) * 0.34 - 0.08, cv + (i - 8) * 0.34 + 0.08], [wall + 0.38, wall + 0.52], STONE);
      for (const i of range(8)) block(details, [cs + (i - 3.5) * 0.34 - 0.08, cs + (i - 3.5) * 0.34 + 0.08], span(cv + k * (dv + 0.04), cv + k * (dv + 0.2)), [wall + 0.38, wall + 0.52], STONE);
    });
    // The roof: a low slope, a step and a hipped block.
    block(mesh, [cs - ds - 0.4, cs + ds + 0.4], [cv - dv - 0.4, cv + dv + 0.4], [cornice, cornice + 0.12], STONE, [[cs - ds, cs + ds], [cv - dv, cv + dv]]);
    block(mesh, [cs - ds + 0.25, cs + ds - 0.25], [cv - dv + 0.3, cv + dv - 0.3], [cornice + 0.1, cornice + 0.3], STONE);
    block(mesh, [cs - ds + 0.25, cs + ds - 0.25], [cv - dv + 0.3, cv + dv - 0.3], [cornice + 0.3, cornice + 0.75], STONE, [[cs - 0.25, cs + 0.25], [cv - dv + 1.4, cv + dv - 1.4]]);
  }

  /** The low wall from a gateway to the railing, which ends in a post that stands in the river. */
  function flank(end: number, side: number): void {
    const s = (a: number, b: number): P => span(end * a, end * b);
    const v = (a: number, b: number): P => span(side * a, side * b);
    block(mesh, s(30.1, 32.4), v(14.75, 15.75), [-0.3, 1.25], STONE);
    block(mesh, s(30.05, 32.4), v(14.65, 15.85), [1.25, 1.4], STONE);
    block(mesh, s(28.9, 30.1), v(14.5, 15.7), [-7, 1.05], STONE);
    block(mesh, s(28.78, 30.22), v(14.38, 15.82), [1.05, 1.18], STONE);
    block(mesh, s(28.78, 30.22), v(14.38, 15.82), [1.18, 1.32], STONE, [s(29.3, 29.7), v(14.9, 15.3)]);
    // A short post beyond the gateway.
    block(mesh, s(37.6, 39), v(14.6, 15.7), [-5, 1.5], STONE);
    block(mesh, s(37.5, 39.1), v(14.5, 15.8), [1.5, 1.65], STONE);
    const [x, , z] = at(end * 29.5, side * 15.1, 0);
    details.turned(x, z, [[0.12, 1.28], [0.1, 1.36], [0.2, 1.46], [0.2, 1.58], [0.1, 1.68], [0, 1.7]], 8, STONE);
  }

  /** The fluted pillar at the end of the middle truss, with two lanterns on top. */
  function pillar(end: number): void {
    const [cs, ds, dv] = [end * 33.44, 0.97, 0.7];
    const slab = (over: number, h: P): void => block(mesh, [cs - ds - over, cs + ds + over], [-dv - over, dv + over], h, STONE);
    slab(0.12, [-0.3, 1.62]);
    slab(0.18, [1.62, 1.78]);
    slab(0, [1.78, 5.7]);
    // Grooves on all four faces.
    both((k) => {
      for (const i of range(6)) block(details, [cs + (i - 2.5) * 0.28 - 0.05, cs + (i - 2.5) * 0.28 + 0.05], span(k * dv, k * (dv + 0.008)), [2, 5.45], JOINT);
      for (const i of range(4)) block(details, span(cs + k * ds, cs + k * (ds + 0.008)), [(i - 1.5) * 0.28 - 0.05, (i - 1.5) * 0.28 + 0.05], [2, 5.45], JOINT);
    });
    slab(0.08, [5.62, 5.72]);
    slab(0.24, [5.8, 5.98]);
    slab(0.12, [5.72, 5.8]);
    slab(0.46, [5.98, 6.2]);
    block(mesh, [cs - ds - 0.46, cs + ds + 0.46], [-dv - 0.46, dv + 0.46], [6.2, 6.5], STONE, [[cs - 0.35, cs + 0.35], [-0.3, 0.3]]);
    const [x, , z] = at(cs, 0, 0);
    details.turned(x, z, [[0.3, 6.45], [0.26, 6.65], [0.12, 6.8], [0.07, 7], [0.06, 8.5], [0.1, 8.6], [0, 8.9]], 8, IRON);
    both((k) => {
      details.tube(range(9).map((i) => at(cs, k * (0.05 + Math.sin((i / 8) * 1.9) * 0.72), 7.9 + Math.sin((i / 8) * Math.PI) * 0.42)), 0.035, 5, IRON);
      const [lx, , lz] = at(cs, k * 0.73, 0);
      details.turned(lx, lz, [[0.03, 7.62], [0.05, 7.72], [0.02, 7.9]], 6, IRON);
      details.turned(lx, lz, [[0.24, 7.42], [0.2, 7.5], [0.05, 7.64]], 8, IRON);
      mesh.turned(lx, lz, [[0.02, 7.04], [0.14, 7.12], [0.2, 7.42]], 8, LAMP);
    });
  }
}
