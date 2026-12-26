/**
 * The wide footbridge from the mall over Sentosa Gateway to the old power station: a white deck
 * with a rounded underside, planters along both edges with red-leaved shrubs and creepers, a thin
 * roof that rises and falls on red-brown posts, and a glass house over the escalator at its east
 * end. From street photos of April 2023. Guessed: exact widths, the inside of the glass house,
 * and the order of the plants. The plants themselves come from data/transit/planters.json.
 */
import { svy21ToWorld } from '../../../src/world/grid.ts';
import type { Site } from '../generic.ts';
import type { Mesh, V3 } from '../mesh.ts';
import type { P } from '../shape.ts';
import { lettering } from '../../hdb/kit.ts';
import type { Landmark } from './index.ts';
import { paint } from './kit.ts';
import { DEEP } from './sentosa-gateway-beds.ts';

/** Easting and northing of the two ends, on the line of the bridge on the map. */
const WEST = [26911.3, 27422.6] as const;
const EAST = [26988, 27461.5] as const;
const WHITE = paint('#d3d4d0');
const UNDER = paint('#b4b6b4');
const PIER = paint('#c6c5bf');
const DARK = paint('#55585a');
const FLOOR = paint('#9d9a94', 'roof');
const ROOF = paint('#a9adac', 'metal');
const POST = paint('#7c4038');
const FRAME = paint('#3b4144', 'metal');
const PANE = paint('#4c5f63', 'curtain', 'aluminium', 21);
const TOP = paint('#3d4a47', 'metal');
const STEEL = paint('#a4a7a7', 'metal');

/** Metres above the street: the lowest part of the deck, its edge, the top of the planters and the floor. */
const [LOW, EDGE, RIM, WALK] = [4.95, 5.3, 6.2, 5.95];
const HALF = 3.15;
/** Metres from the west end to each pier, clear of the lanes and of the tunnel below. */
const PIERS = [31, 49.5, 65.6, 78];
/** The glass house over the escalator, along the steps on the map: the middle of its top and of its foot. */
const HOUSE = { top: [26979.2, 27454.4], foot: [26987.3, 27436.6], half: 2.3 } as const;

interface Line { at: (d: number, out: number, up: number) => V3; t: P; length: number }

function line(site: Site): Line {
  const [a, b] = [svy21ToWorld(...WEST), svy21ToWorld(...EAST)];
  const length = Math.hypot(b.x - a.x, b.z - a.z);
  const t: P = [(b.x - a.x) / length, (b.z - a.z) / length];
  const y = site.city.groundAt((a.x + b.x) / 2, (a.z + b.z) / 2 - 12);
  return { t, length, at: (d, out, up) => [a.x + t[0] * d - t[1] * out + site.dx, y + up, a.z + t[1] * d + t[0] * out + site.dz] };
}

/** How high the roof is above the planters: long, uneven waves. */
const crest = (d: number): number => 2.55 + Math.sin(d / 5.6 + 0.6) * 0.32 + Math.sin(d / 11.5 + 2) * 0.2;
/** Its edge also swings out and in. */
const reach = (d: number, side: number): number => side * (HALF - 0.15 + Math.sin(d / 7.4 + side) * 0.35);

/** Bands between neighbours of a row of points, along the whole bridge. The points go round the outside, from the right over the top. */
function loft(mesh: Mesh, l: Line, stops: number[], ring: (d: number) => P[], p: ReturnType<typeof paint>): void {
  for (let i = 0; i + 1 < stops.length; i++) {
    const [d, e] = [stops[i]!, stops[i + 1]!];
    const [a, b] = [ring(d), ring(e)];
    for (let k = 0; k + 1 < a.length; k++) {
      mesh.quad(l.at(d, ...a[k]!), l.at(e, ...b[k]!), l.at(e, ...b[k + 1]!), l.at(d, ...a[k + 1]!), p, [d / 4, k / 4, e / 4, (k + 1) / 4]);
    }
  }
}

const every = (length: number, step: number): number[] => {
  const n = Math.round(length / step);
  return Array.from({ length: n + 1 }, (_, i) => (i / n) * length);
};

function deck(site: Site): void {
  const { mesh, details } = site;
  const l = line(site);
  const stops = every(l.length, 3.2);
  loft(mesh, l, stops, () => [[HALF - 0.1, EDGE], [HALF, RIM]], WHITE);
  loft(mesh, l, stops, () => [[-HALF, RIM], [-HALF + 0.1, EDGE]], WHITE);
  loft(mesh, l, stops, () => [[-HALF + 0.1, EDGE], [-HALF * 0.55, LOW + 0.08], [0, LOW], [HALF * 0.55, LOW + 0.08], [HALF - 0.1, EDGE]], UNDER);
  // The soil of the planters, their inner walls, and the floor between them.
  for (const s of [1, -1]) {
    const inner = s * (HALF - 0.75);
    const edge = [[s * HALF, RIM], [inner, RIM]] as P[];
    loft(mesh, l, stops, () => (s > 0 ? edge : edge.reverse().slice()), WHITE);
    loft(mesh, l, stops, () => (s > 0 ? [[inner, RIM], [inner, WALK]] : [[inner, WALK], [inner, RIM]]), WHITE);
  }
  loft(mesh, l, stops, () => [[HALF - 0.75, WALK], [-HALF + 0.75, WALK]], FLOOR);
  mesh.quad(l.at(l.length, HALF, EDGE), l.at(l.length, -HALF, EDGE), l.at(l.length, -HALF, RIM), l.at(l.length, HALF, RIM), WHITE);

  // The roof, thin at its edges.
  const fine = every(l.length + 0.6, 1.6);
  const h = (d: number): number => RIM + crest(d);
  loft(mesh, l, fine, (d) => [[reach(d, 1), h(d)], [reach(d, 1), h(d) + 0.14], [0, h(d) + 0.3], [reach(d, -1), h(d) + 0.14], [reach(d, -1), h(d)]], ROOF);
  loft(mesh, l, fine, (d) => [[reach(d, -1), h(d)], [0, h(d) + 0.08], [reach(d, 1), h(d)]], UNDER);
  for (let d = 3; d < l.length; d += 6.2) for (const s of [1, -1]) {
    details.tube([l.at(d, s * (HALF - 0.85), WALK), l.at(d, s * (HALF - 0.85), h(d) + 0.05)], 0.13, 8, POST);
  }

  for (const s of [1, -1]) {
    // Single creepers that hang below the deck.
    for (const [d, long] of [[12, 1.1], [44, 1.6], [45.2, 1], [58, 0.8], [70, 1.7], [73, 1.2]] as const) {
      details.tube([l.at(d, s * (HALF + 0.05), RIM), l.at(d, s * (HALF + 0.08), EDGE - long)], 0.022, 3, DEEP);
    }
  }
}

/** White boards on the north edge with the height limit in a red ring. */
function limits(site: Site): void {
  const { details } = site;
  const l = line(site);
  const board = paint('#e6e6e2', 'plain', 'charcoal');
  const ring = paint('#c0272d');
  for (const d of [22, 57.5]) {
    const middle = (EDGE + RIM) / 2 + 0.05;
    const at = (u: number, v: number, out: number): V3 => l.at(d - u, -HALF - out, middle + v);
    const plate = (points: P[], out: number, p: typeof board): void => {
      const hub = details.vertex(at(0, 0, out), [0, 0], p);
      const rim = points.map(([u, v]) => details.vertex(at(u, v, out), [0, 0], p));
      rim.forEach((a, i) => details.triangle(hub, a, rim[(i + 1) % rim.length]!));
    };
    const disc = (r: number): P[] => Array.from({ length: 20 }, (_, i): P => [Math.cos((i / 20) * Math.PI * 2) * r, Math.sin((i / 20) * Math.PI * 2) * r]);
    plate([[-0.55, -0.55], [0.55, -0.55], [0.55, 0.55], [-0.55, 0.55]], 0.06, board);
    plate(disc(0.48), 0.075, ring);
    plate(disc(0.37), 0.09, board);
    const [x, , z] = at(0, 0, 0.1);
    lettering(details, '4.5m', x, z, { nx: l.t[1], nz: -l.t[0] }, l.at(d, 0, middle - 0.12)[1], 0.24, board, 0.66);
  }
}

function piers(site: Site): void {
  const { mesh } = site;
  const l = line(site);
  PIERS.forEach((d, i) => {
    const p = i === PIERS.length - 1 ? DARK : PIER;
    const [x, y, z] = l.at(d, 0, 0);
    const across: P = [-l.t[1], l.t[0]];
    // A beam across the bridge that gets deeper towards the pier, and a pier with flat sides.
    const half = 0.75;
    for (const e of [1, -1]) {
      const side = (out: number, up: number): V3 => l.at(d + e * half, out, up);
      const face: V3[] = [side(HALF - 0.1, EDGE), side(HALF - 0.1, 4.75), side(0.7, 4.25), side(-0.7, 4.25), side(-HALF + 0.1, 4.75), side(-HALF + 0.1, EDGE)];
      const [a, b, c, f, g, k] = e > 0 ? face : [...face].reverse();
      mesh.quad(c!, b!, a!, a!, p);
      mesh.quad(f!, c!, a!, k!, p);
      mesh.quad(g!, f!, k!, k!, p);
    }
    const under: P[] = [[-HALF + 0.1, EDGE], [-HALF + 0.1, 4.75], [-0.7, 4.25], [0.7, 4.25], [HALF - 0.1, 4.75], [HALF - 0.1, EDGE]];
    for (let k = 0; k + 1 < under.length; k++) {
      const [a, b] = [under[k]!, under[k + 1]!];
      mesh.quad(l.at(d - half, ...a), l.at(d + half, ...a), l.at(d + half, ...b), l.at(d - half, ...b), p);
    }
    mesh.box(x, z, ...across, 1.35, 0.85, y - 0.4, y + 4.3, p);
  });
}

/** Dark frames and glass round an escalator, under a roof that slopes down with it. */
function house(site: Site): void {
  const { mesh, details, city } = site;
  const [n, s] = [svy21ToWorld(...HOUSE.top), svy21ToWorld(...HOUSE.foot)];
  const y = city.groundAt(s.x, s.z);
  const long = Math.hypot(s.x - n.x, s.z - n.z);
  /** The way down, and across it towards the east. */
  const t: P = [(s.x - n.x) / long, (s.z - n.z) / long];
  const at = (d: number, out: number, up: number): V3 => [n.x + t[0] * d + t[1] * out + site.dx, y + up, n.z + t[1] * d - t[0] * out + site.dz];
  const w = HOUSE.half;
  /** Roof line: level over the landing, then down to a porch at the foot. */
  const roofAt = (d: number): number => (d < 3 ? 9 : 9 - ((d - 3) / (long - 3)) * 5.8);
  const bays = every(long, 3.2);
  for (const e of [1, -1]) {
    for (let i = 0; i + 1 < bays.length; i++) {
      const [a, b] = [bays[i]!, bays[i + 1]!];
      const [p, q] = e > 0 ? [b, a] : [a, b];
      mesh.quad(at(p, e * w, 0), at(q, e * w, 0), at(q, e * w, roofAt(q)), at(p, e * w, roofAt(p)), PANE);
    }
    for (const d of bays) details.box(...flat(at(d, e * (w + 0.03), 0)), ...t, 0.14, 0.14, y - 0.2, y + roofAt(d), FRAME);
    for (const up of [0.12, 2.6, 5.2]) {
      const end = up < 3 ? long : 3 + ((9 - up - 0.15) / 5.8) * (long - 3);
      details.tube([at(0, e * (w + 0.04), up), at(end, e * (w + 0.04), up)], 0.06, 4, FRAME);
    }
  }
  mesh.quad(at(long, -w, 0), at(long, w, 0), at(long, w, roofAt(long)), at(long, -w, roofAt(long)), PANE);
  mesh.quad(at(0, w, 0), at(0, -w, 0), at(0, -w, WALK), at(0, w, WALK), PANE);
  details.box(...flat(at(long + 0.04, 0, 0)), ...t, 0.1, 0.1, y, y + roofAt(long), FRAME);
  // The roof, with eaves on every side.
  const o = w + 0.55;
  const lines: P[] = [[-0.6, roofAt(0)], [3, roofAt(3)], [long + 1.2, roofAt(long + 1.2)]];
  for (let i = 0; i + 1 < lines.length; i++) {
    const [[a, ha], [b, hb]] = [lines[i]!, lines[i + 1]!];
    mesh.quad(at(b, -o, hb + 0.2), at(b, o, hb + 0.2), at(a, o, ha + 0.2), at(a, -o, ha + 0.2), TOP);
    mesh.quad(at(a, -o, ha), at(a, o, ha), at(b, o, hb), at(b, -o, hb), FRAME);
    mesh.quad(at(b, o, hb), at(a, o, ha), at(a, o, ha + 0.2), at(b, o, hb + 0.2), TOP);
    mesh.quad(at(a, -o, ha), at(b, -o, hb), at(b, -o, hb + 0.2), at(a, -o, ha + 0.2), TOP);
  }
  const [, end] = [lines[0]!, lines[2]!];
  mesh.quad(at(end[0], -o, end[1]), at(end[0], o, end[1]), at(end[0], o, end[1] + 0.2), at(end[0], -o, end[1] + 0.2), TOP);
  mesh.quad(at(-0.6, o, 9), at(-0.6, -o, 9), at(-0.6, -o, 9.2), at(-0.6, o, 9.2), TOP);
  // The escalator behind the glass: a sloping box with pale sides.
  for (const out of [-1, 0.9]) {
    const [a, b, half] = [3, long - 3, 0.75];
    for (const e of [1, -1]) {
      const [p, q] = e > 0 ? [b, a] : [a, b];
      const up = (d: number): number => (d === a ? WALK : 0.1);
      details.quad(at(p, out + e * half, up(p) - 0.6), at(q, out + e * half, up(q) - 0.6), at(q, out + e * half, up(q) + 0.95), at(p, out + e * half, up(p) + 0.95), STEEL);
    }
    details.quad(at(b, out - half, 0.1), at(b, out + half, 0.1), at(a, out + half, WALK), at(a, out - half, WALK), FRAME);
  }
}

const flat = ([x, , z]: V3): P => [x, z];

export default {
  models: [{ name: 'Footbridge over Sentosa Gateway', tile: '105_107', build: (site: Site) => { deck(site); limits(site); piers(site); house(site); } }],
} satisfies Landmark;
