/**
 * ArtScience Museum: ten fingers opening like a lotus over a lily pond. Two rise
 * high to the north, up to 60 m, and the rest fan out low and wide around a dish
 * that gathers rain. Bearings, widths and the lower heights were judged by eye
 * from photographs; the pond and the 60 m are from the map and the architect.
 */
import type { Site } from '../generic.ts';
import type { V3 } from '../mesh.ts';
import { circle, contains, inset, orient, type P } from '../shape.ts';
import type { Landmark } from './index.ts';
import { groundAt, mix, paint, steps } from './kit.ts';

const SKIN = paint('#dcddda');
const STEEL = paint('#9da3a6', 'metal');
const FRAME = paint('#e0e0dc');
const SLIT = paint('#39464d', 'curtain', 'charcoal', 127);
const SKYLIGHT = paint('#7fa39b', 'greenhouse', 'white', 127);
const GLASS = paint('#7e969f', 'curtain', 'aluminium', 127);
const STEELWORK = paint('#d0d4d4');
const CONCRETE = paint('#a9aba8');

const CENTRE = [174, 92] as const;
/** The bay and the pond, from the ground tiles. */
const WATER_LEVEL = 0.8;
/** Compass bearing of the tallest finger, from photographs. The others follow clockwise, evenly spaced. */
const TALLEST = 15;
/** Height of each fingertip and how far it reaches from the middle. */
const FINGERS: [number, number][] = [[60, 38], [49, 37], [31, 34], [24, 32], [22, 31], [23, 31], [23, 31], [24, 31], [25, 31], [27, 32]];
/** The dish and the bottom of the bowl: radius and height. */
const DISH = { r: 8.5, y: 16 };
const KEEL = { r: 7, y: 6.5 };

const smooth = (a: number, b: number, x: number): number => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function finger(site: Site, bearing: number, tip: number, reach: number, ground: number): void {
  const { mesh } = site;
  const [ux, uz] = [Math.sin(bearing), -Math.cos(bearing)];
  const [sx, sz] = [uz, -ux];
  const [cx, cz] = CENTRE;
  /** 0 for a low, flat finger, 1 for one that sweeps right up. */
  const rears = smooth(24, 58, tip);
  const n = 16;
  /** A curve in the finger's own upright plane: flat at the start, steeper at the end. */
  const sweep = (r0: number, y0: number, r1: number, y1: number, bend: number) => (t: number): [number, number] => [
    mix(r0, r1, Math.sin(t * bend) / Math.sin(bend)),
    mix(y0, y1, (1 - Math.cos(t * bend)) / (1 - Math.cos(bend))),
  ];
  const upper = sweep(DISH.r, DISH.y, reach - rears * 5, tip, mix(0.5, 1.32, rears));
  const lower = sweep(KEEL.r, KEEL.y, reach + rears * 1.5, tip - mix(7, 1.2, rears), mix(1.05, 1.36, rears));
  const at = ([r, y]: [number, number], s: number): V3 => [cx + ux * r + sx * s, ground + y, cz + uz * r + sz * s];
  const rows = steps(n).map((t) => {
    const top = upper(t);
    const low = lower(t);
    // Neighbours touch around the dish. The high ones narrow towards the tip.
    const wedge = Math.tan(Math.PI / 10) * 0.988;
    const half = Math.min(top[0] * wedge, mix(7.6, 7, t) * mix(1, mix(1, 0.6, t), rears));
    const under = Math.min(low[0] * wedge, half * mix(0.96, 0.84, t));
    return { t, top, low, half, under };
  });
  const across = steps(6).map((k) => k * 2 - 1);
  /** How far the underside bulges below its edges. */
  const bulge = (t: number): number => mix(0.3, 1.9, smooth(0, 0.6, t)) * mix(1, 0.55, smooth(0.7, 1, t));
  const skin = rows.map((c, i) => {
    const [a, b] = [rows[Math.max(0, i - 1)]!.low, rows[Math.min(n, i + 1)]!.low];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const out: [number, number] = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
    return across.map((k): V3 => {
      const d = bulge(c.t) * (1 - k * k);
      return at([c.low[0] + out[0] * d, c.low[1] + out[1] * d], k * c.under);
    });
  });
  mesh.sheet(skin, SKIN);
  mesh.sheet(rows.map((c) => [at(c.top, c.half), at(c.top, 0), at(c.top, -c.half)]), SKIN);
  mesh.sheet(rows.map((c) => [at(c.low, c.under), at(c.top, c.half)]), STEEL, [3, 12]);
  mesh.sheet(rows.map((c) => [at(c.top, -c.half), at(c.low, -c.under)]), STEEL, [3, 12]);

  // The cut end: a white frame, with a slit of glass on the low ones and a full skylight on the high ones.
  const e = rows.at(-1)!;
  const face = (k: number, v: number, back = 0): V3 => {
    const half = mix(e.under, e.half, v);
    return at([mix(e.low[0], e.top[0], v) - back * (1 - rears), mix(e.low[1], e.top[1], v) - back * rears], k * half);
  };
  const curve = skin.at(-1)!;
  mesh.sheet([curve, across.map((k) => face(k, 0))], FRAME);
  const [v0, v1] = rears > 0.3 ? [0.1, 0.92] : [0.66, 0.92];
  const k1 = 0.9;
  mesh.quad(face(-1, 0), face(1, 0), face(1, v0), face(-1, v0), FRAME);
  mesh.quad(face(-1, v1), face(1, v1), face(1, 1), face(-1, 1), FRAME);
  mesh.quad(face(-1, v0), face(-k1, v0), face(-k1, v1), face(-1, v1), FRAME);
  mesh.quad(face(k1, v0), face(1, v0), face(1, v1), face(k1, v1), FRAME);
  mesh.quad(face(-k1, v0, 0.6), face(k1, v0, 0.6), face(k1, v1, 0.6), face(-k1, v1, 0.6), rears > 0.3 ? SKYLIGHT : SLIT, [0, 0, 2.4, 1]);
  const edge: [number, number][] = [[-k1, v0], [k1, v0], [k1, v1], [-k1, v1]];
  edge.forEach(([k, v], i) => {
    const [m, w] = edge[(i + 1) % 4]!;
    mesh.quad(face(k, v), face(m, w), face(m, w, 0.6), face(k, v, 0.6), FRAME);
  });

  // A raking column carries each finger.
  const seat = rows[Math.round(n * 0.4)]!;
  const foot = KEEL.r + 4;
  mesh.tube([[cx + ux * foot, ground - 0.4, cz + uz * foot], at([seat.low[0], seat.low[1]], 0)], (t) => mix(0.6, 0.42, t), 10, STEELWORK);
}

/** White slatted shelters that curve along the edge of the water. */
function shelters({ mesh }: Site, ground: number): void {
  const [rx, rz] = [171, 106];
  const [inner, outer] = [52.5, 58.5];
  for (const middle of [343, 28, 52, 245, 269]) {
    const at = (t: number, r: number, h: number): V3 => {
      const a = ((middle + (t - 0.5) * 22) * Math.PI) / 180;
      return [rx + Math.sin(a) * r, ground + h + (r - inner) * 0.06, rz - Math.cos(a) * r];
    };
    const slats = 30;
    for (let i = 0; i < slats; i++) {
      const [a, b] = [i / slats, (i + 0.55) / slats];
      mesh.quad(at(a, inner, 3.5), at(b, inner, 3.5), at(b, outer, 3.5), at(a, outer, 3.5), FRAME);
      mesh.quad(at(b, inner, 3.42), at(a, inner, 3.42), at(a, outer, 3.42), at(b, outer, 3.42), FRAME);
    }
    for (const r of [inner + 0.4, outer - 0.4]) mesh.tube(steps(6).map((t) => at(t, r, 3.3)), 0.11, 4, STEELWORK);
    for (const t of [0.08, 0.5, 0.92]) {
      const [p, q] = [at(t, outer - 1.4, 0), at(t, outer - 1.4, 3.3)];
      mesh.tube([[p[0], ground - 0.2, p[2]], q], 0.14, 6, STEELWORK);
      mesh.tube([at(t, inner, 3.3), at(t, outer, 3.3)], 0.09, 4, STEELWORK);
    }
  }
}

function artScience(site: Site): void {
  const { mesh, details, city } = site;
  const [cx, cz] = CENTRE;
  const ground = groundAt(site, cx, cz);
  FINGERS.forEach(([h, reach], i) => finger(site, ((TALLEST + i * 36) * Math.PI) / 180, h, reach, ground));

  shelters(site, ground);

  // The dish: a flat ring, a round lip, and a funnel that drops the rain to a pool below.
  const d = ground + DISH.y;
  mesh.turned(cx, cz, [[DISH.r + 0.3, d], [7.4, d - 0.1], [7.3, d + 0.35], [6.8, d + 0.35], [5.4, d - 0.3], [3.4, d - 1.5], [2.4, d - 3.2]], 36, SKIN);
  mesh.floor(circle(cx, cz, 2.5, 18), d - 3.1, SLIT);
  // The bottom of the bowl, the glass core under it and a basket of crossing steel.
  mesh.floor(circle(cx, cz, KEEL.r + 0.3, 30), ground + KEEL.y, SKIN, [], true);
  mesh.turned(cx, cz, [[5.2, ground], [5.6, ground + KEEL.y]], 20, GLASS, [6, 1]);
  const bars = 20;
  for (let i = 0; i < bars; i++) {
    for (const way of [-1, 1]) {
      const path = steps(3).map((t): V3 => {
        const a = ((i + way * t * 2.5) / bars) * Math.PI * 2;
        const r = mix(5.9, KEEL.r, t ** 1.6);
        return [cx + Math.cos(a) * r, ground + t * KEEL.y, cz + Math.sin(a) * r];
      });
      mesh.tube(path, 0.13, 4, STEELWORK);
    }
  }

  // The lower floor sits under the fingers, behind glass.
  const floor = inset(city.outline('120_116', '5c753ff3', 0), 2.5);
  mesh.walls(floor, ground, ground + 4, GLASS);
  mesh.prism(inset(floor, -1), ground + 4, ground + 4.6, CONCRETE, CONCRETE, true);

  // The way in: a leaning glass box to the east.
  const box = (k: number, dx = 0): P[] => orient([[-8, -6.5], [7.5, -5], [8.5, 6], [-7, 7]].map(([x, z]): P => [cx + 27 + x! * k + dx, cz - 6 + z! * k]));
  mesh.prism(box(0.95), WATER_LEVEL - 0.5, ground + 0.06, CONCRETE);
  mesh.loft(box(0.9), ground, box(1.02, 0.6), ground + 8.6, paint('#8fa9b0', 'greenhouse', 'white', 127));
  mesh.floor(box(1.02, 0.6), ground + 8.6, paint('#9db3b9', 'greenhouse', 'white', 127));
  const [low, high] = [box(0.9), box(1.02, 0.6)];
  for (let i = 0; i < 4; i++) {
    const v = ([x, z]: P, h: number): V3 => [x, ground + h, z];
    mesh.tube([v(low[i]!, 0), v(high[i]!, 8.6)], 0.16, 5, STEELWORK);
    mesh.tube([v(high[i]!, 8.6), v(high[(i + 1) % 4]!, 8.6)], 0.16, 5, STEELWORK);
  }

  // A white spiral stair down from the bowl, on the south side.
  const [tx, tz] = [cx + 9, cz + 14];
  mesh.turned(tx, tz, [[0.25, ground], [0.25, ground + 8]], 8, STEELWORK);
  const treads = 44;
  for (let i = 0; i < treads; i++) {
    const [a, b] = [i, i + 1].map((k) => (k / treads) * Math.PI * 5);
    const y = ground + 0.2 + (i / treads) * 7.6;
    const v = (turn: number, r: number, h: number): V3 => [tx + Math.cos(turn) * r, y + h, tz + Math.sin(turn) * r];
    mesh.quad(v(b!, 2, 0), v(a!, 2, 0), v(a!, 2, 1.05), v(b!, 2, 1.05), SKIN);
    mesh.quad(v(a!, 1.95, 0), v(b!, 1.95, 0), v(b!, 1.95, 1.05), v(a!, 1.95, 1.05), SKIN);
    mesh.quad(v(a!, 0.2, 0), v(b!, 0.2, 0), v(b!, 2, 0), v(a!, 2, 0), CONCRETE);
    mesh.quad(v(b!, 0.2, 0), v(a!, 0.2, 0), v(a!, 2, 0), v(b!, 2, 0), CONCRETE);
  }

  // Lily pads and lotus flowers wherever the map has pond, close up only.
  const chance = (a: number, b: number): number => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); };
  const pond = circle(166, 100, 41, 24);
  const pads = ['#4f7f45', '#5f8f4c', '#46753f', '#6f9a55'].map((p) => paint(p));
  for (let k = 0; k < 1500; k++) {
    const [x, z] = [mix(122, 212, chance(k, 1)), mix(56, 144, chance(k, 2))];
    // Pads grow in drifts, not evenly.
    if (Math.sin(x * 0.21) + Math.sin(z * 0.27 + x * 0.09) < -0.7 || !contains(pond, x, z)) continue;
    if (!city.isWater(x - site.dx, z - site.dz)) continue;
    const r = 0.3 + chance(k, 3) * 0.55;
    const y = WATER_LEVEL + 0.05 + chance(k, 4) * 0.02;
    const turn = chance(k, 5) * 6;
    const c = details.vertex([x, y, z], [0, 0], pads[k % 4]!);
    for (let i = 0; i <= 8; i++) {
      const a = turn - (i / 8) * 5.9;
      details.vertex([x + Math.cos(a) * r, y + 0.02, z + Math.sin(a) * r], [0, 0], pads[k % 4]!);
    }
    for (let i = 1; i <= 8; i++) details.triangle(c, c + i, c + i + 1);
    if (k % 6) continue;
    const pink = paint(k % 12 ? '#d79ab0' : '#dcd6cf');
    for (let i = 0; i < 6; i++) {
      const a = turn + (i / 6) * Math.PI * 2;
      const [cos, sin] = [Math.cos(a), Math.sin(a)];
      const p = (out: number, up: number, side: number): V3 => [x + cos * out - sin * side, y + up, z + sin * out + cos * side];
      details.quad(p(0.03, 0.12, 0), p(0.13, 0.25, -0.07), p(0.2, 0.42, 0), p(0.13, 0.25, 0.07), pink);
      details.quad(p(0.03, 0.12, 0), p(0.13, 0.25, 0.07), p(0.2, 0.42, 0), p(0.13, 0.25, -0.07), pink);
    }
  }
}

export default {
  models: [{ name: 'ArtScience Museum', tile: '120_116', build: artScience }],
  corrections: {
    '9b2cdf0a': { hide: true, why: 'A shelter beside the museum, modelled by hand' },
    '94cc037a': { hide: true, why: 'A shelter beside the museum, modelled by hand' },
    '5c753ff3': { hide: true, why: 'ArtScience Museum is modelled by hand' },
  },
} satisfies Landmark;
