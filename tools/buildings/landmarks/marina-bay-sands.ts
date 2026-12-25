/**
 * Marina Bay Sands: the three hotel towers, the SkyPark across them and the glass
 * halls between them. Footprints, the SkyPark's outline and the heights are from
 * the map. The lean follows published figures: the eastern leg of each tower
 * slopes 26 degrees at the foot and meets the western leg at the 23rd floor.
 */
import { nearestOn } from '../city.ts';
import type { Site } from '../generic.ts';
import type { Mesh, Paint, V3 } from '../mesh.ts';
import { circle, inset, type P } from '../shape.ts';
import type { Landmark } from './index.ts';
import { groundAt, mix, paint, steps } from './kit.ts';

const FLOORS = 55;
const STOREY = 3.4;
const ROOF = FLOORS * STOREY;
/** Where the legs meet. */
const JOIN = 23 * STOREY;
const LEG = 12.1;
/** Judged from photographs. */
const NORTH_LEAN = 5;
const DECK = 200;
/** The seed that keeps glass even, without blinds and lamps. See material.ts. */
const CALM = 127;

const GLASS = paint('#93a5a6', 'curtain', 'aluminium', CALM);
const RECESS = paint('#43535c', 'curtain', 'charcoal', CALM);
const ROOMS = paint('#4c5a60', 'curtain', 'charcoal', 77);
const FRAME = paint('#cdcfcb');
/** The blank end walls, with fine joints. */
const PANEL = paint('#cbcdc8', 'tiles');
const SLOT = paint('#2f4d62', 'curtain', 'aluminium', CALM);
const FIN = paint('#87949a');
const CROWN = paint('#c4c8ba');
const VENT = paint('#2f383c');
const TRAY = paint('#d9dad6');
const TRAY_UNDER = paint('#a9aba7');
const HULL = paint('#a3a8ab', 'tiles');
const LIP = paint('#dadcda');
const STEELWORK = paint('#cdd2d3');
const ATRIUM = paint('#8fafa8', 'greenhouse', 'white', CALM);
const GREENS = ['#47703a', '#557f40', '#3d6334', '#668a48', '#8a5c7d'].map((c) => paint(c, 'planting', 'planting'));

const scatter = (a: number, b: number): number => {
  const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
  return x - Math.floor(x);
};
const lerp = (a: P, b: P, t: number): P => [mix(a[0], b[0], t), mix(a[1], b[1], t)];

interface Tower {
  /** Corners at the ground, north then south. */
  west: [P, P];
  east: [P, P];
  /** Metres from the west edge to the outer faces, at the ground and above the join. */
  foot: [number, number];
  head: [number, number];
  seed: number;
}

const TOWERS: Tower[] = [
  { west: [[9.16, 200.5], [-24.28, 248.31]], east: [[52, 230.06], [18.55, 277.87]], foot: [0, 52], head: [9, 35], seed: 1 },
  { west: [[60.4, 99.74], [34.49, 154.55]], east: [[106.3, 120.86], [80.4, 175.69]], foot: [0, 50.5], head: [10.5, 36.5], seed: 2 },
  { west: [[92, 15.51], [79.35, 59.94]], east: [[124.21, 15.89], [109.26, 68.35]], foot: [0, 39], head: [7, 33], seed: 3 },
];

/** Metres from the west edge of the two outer and two inner faces, at a height. */
function section(t: Tower, h: number): { ow: number; iw: number; ie: number; oe: number } {
  const ow = mix(t.head[0], t.foot[0], (1 - h / ROOF) ** 1.7);
  const oe = t.head[1] + (t.foot[1] - t.head[1]) * Math.max(0, 1 - h / JOIN) ** 2;
  return { ow, iw: ow + LEG, ie: oe - LEG, oe };
}

type Place = (s: number, m: number, h: number) => V3;

/** s runs 0 to 1 from north to south, m is metres eastwards, h is height above the ground. */
function placer(t: Tower, ground: number): { at: Place; long: number } {
  const long = Math.hypot(t.west[1][0] - t.west[0][0], t.west[1][1] - t.west[0][1]);
  // The bay front is a parallelogram: its north edge leans out as it rises.
  const [nx, nz] = [(t.west[0][0] - t.west[1][0]) / long, (t.west[0][1] - t.west[1][1]) / long];
  const at: Place = (s, m, h) => {
    const lean = NORTH_LEAN * (1 - s) * (h / ROOF);
    const w = lerp(t.west[0], t.west[1], s);
    const e = lerp(t.east[0], t.east[1], s);
    const l = Math.hypot(e[0] - w[0], e[1] - w[1]);
    return [w[0] + ((e[0] - w[0]) / l) * m + nx * lean, ground + h, w[1] + ((e[1] - w[1]) / l) * m + nz * lean];
  };
  return { at, long };
}

function tower(site: Site, t: Tower): void {
  const { mesh, details } = site;
  const ground = groundAt(site, ...t.west[0]);
  const { at, long } = placer(t, ground);
  const levels = steps(16).map((k) => k * ROOF);

  // West: glass from edge to edge, with a rail at every floor and upright fins.
  mesh.sheet(levels.map((h) => [0, 0.5, 1].map((s) => at(s, section(t, h).ow, h))), GLASS, [Math.round(long / 6), FLOORS / 2]);
  for (let f = 3; f <= FLOORS; f++) {
    const h = f * STOREY;
    const m = section(t, h).ow;
    mesh.quad(at(0, m - 0.28, h - 0.42), at(1, m - 0.28, h - 0.42), at(1, m - 0.28, h), at(0, m - 0.28, h), FIN);
    details.quad(at(0, m, h - 0.42), at(1, m, h - 0.42), at(1, m - 0.28, h - 0.42), at(0, m - 0.28, h - 0.42), TRAY_UNDER);
  }
  const fins = Math.round(long / 3);
  const tall = steps(6).map((k) => mix(2.5 * STOREY, ROOF, k));
  for (let i = 0; i <= fins; i++) {
    const s = i / fins;
    const [a, b] = [s - 0.05 / long, s + 0.05 / long];
    for (let k = 0; k + 1 < tall.length; k++) {
      const [h0, h1] = [tall[k]!, tall[k + 1]!];
      const [m0, m1] = [section(t, h0).ow, section(t, h1).ow];
      details.quad(at(a, m0, h0), at(a, m0 - 0.6, h0), at(a, m1 - 0.6, h1), at(a, m1, h1), FIN);
      details.quad(at(b, m0 - 0.6, h0), at(b, m0, h0), at(b, m1, h1), at(b, m1 - 0.6, h1), FIN);
      mesh.quad(at(a, m0 - 0.6, h0), at(b, m0 - 0.6, h0), at(b, m1 - 0.6, h1), at(a, m1 - 0.6, h1), FIN);
    }
  }

  // Dark vents of the plant floor, a third of the way up.
  for (const [a, b] of [[0.07, 0.3], [0.43, 0.52], [0.63, 0.92]] as const) {
    const h = 20 * STOREY;
    const m = section(t, h).ow - 0.34;
    mesh.quad(at(a, m, h), at(b, m, h), at(b, m, h + 1.5), at(a, m, h + 1.5), VENT);
  }

  // East: deep white balconies with dark rooms behind and patches of planting.
  // The top floors are suites, two storeys high.
  mesh.sheet(levels.map((h) => [1, 0.5, 0].map((s) => at(s, section(t, h).oe - 1.9, h))), ROOMS, [Math.round(long / 6), FLOORS / 2]);
  const bays = Math.round(long / 4.2);
  for (let f = 1; f <= FLOORS; f++) {
    const h = f * STOREY;
    const m = section(t, h).oe;
    const back = section(t, h).oe - 1.9;
    if (f === FLOORS - 1 || f === FLOORS - 3 || f === FLOORS - 5) continue;
    mesh.quad(at(1, m, h - 0.3), at(0, m, h - 0.3), at(0, m, h + 0.8), at(1, m, h + 0.8), TRAY);
    mesh.quad(at(1, m, h + 0.8), at(0, m, h + 0.8), at(0, m - 0.7, h + 0.8), at(1, m - 0.7, h + 0.8), TRAY);
    mesh.quad(at(0, m, h - 0.3), at(1, m, h - 0.3), at(1, back, h - 0.3), at(0, back, h - 0.3), TRAY_UNDER);
    if (f === FLOORS) continue;
    for (let i = 0; i < bays; i++) {
      const r = scatter(f * 71 + t.seed, i);
      if (r < 0.52) continue;
      // Shrubs spill over the edge by different amounts.
      const wide = (0.4 + scatter(i, f) * 0.5) / bays;
      const s = (i + scatter(f, i + 9) * 0.35) / bays;
      const [n, e] = [Math.max(0.004, s), Math.min(0.996, s + wide)];
      const up = 0.85 + r * 0.5;
      const down = scatter(i + 3, f * 3) * 0.4;
      const green = GREENS[r > 0.9 ? 4 : Math.floor(scatter(i * 7, f) * 4)]!;
      const mid = (n + e) / 2;
      mesh.quad(at(e, m + 0.08, h + 0.8 - down), at(n, m + 0.08, h + 0.7 - down * 0.5), at(mid - wide * 0.3, m - 0.15, h + up), at(mid + wide * 0.32, m - 0.15, h + up * 0.93), green, [0, 0, 0.5, 0.2]);
    }
  }
  for (let i = 0; i <= bays; i++) {
    const s = i / bays;
    const [a, b] = [Math.max(0, s - 0.12 / long), Math.min(1, s + 0.12 / long)];
    for (let k = 0; k + 1 < levels.length; k++) {
      const [h0, h1] = [levels[k]!, levels[k + 1]!];
      const [m0, m1] = [section(t, h0).oe - 0.25, section(t, h1).oe - 0.25];
      mesh.quad(at(a, m0 - 1.65, h0), at(a, m1 - 1.65, h1), at(a, m1, h1), at(a, m0, h0), TRAY_UNDER);
      mesh.quad(at(b, m0, h0), at(b, m1, h1), at(b, m1 - 1.65, h1), at(b, m0 - 1.65, h0), TRAY_UNDER);
      mesh.quad(at(b, m0, h0), at(a, m0, h0), at(a, m1, h1), at(b, m1, h1), TRAY);
    }
  }

  // The two ends: blank panels on each leg, and blue glass set back between them.
  for (const north of [true, false]) {
    const inwards = (d: number): number => (north ? d / long : 1 - d / long);
    const face = (d: number, m0: [number, number], m1: [number, number], h0: number, h1: number, p: Paint, uv?: [number, number, number, number]): void => {
      const s = inwards(d);
      const q: V3[] = [at(s, m0[0], h0), at(s, m0[1], h0), at(s, m1[1], h1), at(s, m1[0], h1)];
      if (north) mesh.quad(q[1]!, q[0]!, q[3]!, q[2]!, p, uv);
      else mesh.quad(q[0]!, q[1]!, q[2]!, q[3]!, p, uv);
    };
    /** A wall running into the building, seen from the west (+1) or the east (-1). */
    const reveal = (d1: number, m0: number, m1: number, h0: number, h1: number, faces: 1 | -1, p: Paint): void => {
      const [a, b] = [inwards(0), inwards(d1)];
      const [n, s] = a < b ? [a, b] : [b, a];
      if (faces === 1) mesh.quad(at(n, m0, h0), at(s, m0, h0), at(s, m1, h1), at(n, m1, h1), p);
      else mesh.quad(at(s, m0, h0), at(n, m0, h0), at(n, m1, h1), at(s, m1, h1), p);
    };
    const deep = 2.4;
    for (let k = 0; k + 1 < levels.length; k++) {
      const [h0, h1] = [levels[k]!, levels[k + 1]!];
      const [a, b] = [section(t, h0), section(t, h1)];
      for (const [from, up] of [[a.ow, b.ow], [a.ie, b.ie]] as const) {
        face(0, [from, from + LEG], [up, up + LEG], h0, h1, PANEL, [0, h0 / 2.4, LEG / 2.4, h1 / 2.4]);
      }
      const v: [number, number] = [h0 / STOREY / 2, h1 / STOREY / 2];
      face(deep, [a.iw, a.ie], [b.iw, b.ie], h0, h1, SLOT, [0, v[0], (a.ie - a.iw) / 6, v[1]]);
      reveal(deep, a.iw, b.iw, h0, h1, -1, FRAME);
      reveal(deep, a.ie, b.ie, h0, h1, 1, FRAME);
    }
    brace(mesh, t, (m, h) => at(inwards(deep - 0.5), m, h));
  }
  if (t.seed === 1) porch(site, t, at, long);

  // The crown: a pale band, then a dark gap under the SkyPark's hull.
  const { ow, oe } = section(t, ROOF);
  const roof: P[] = [[0, ow], [1, ow], [1, oe], [0, oe]].map(([s, m]) => { const q = at(s!, m!, ROOF); return [q[0], q[2]]; });
  mesh.floor(roof, ground + ROOF, paint('#8f9492'));
  const crown: P[] = [[0.03, ow + 1.5], [0.97, ow + 1.5], [0.97, oe - 1.5], [0.03, oe - 1.5]].map(([s, m]) => { const q = at(s!, m!, ROOF); return [q[0], q[2]]; });
  mesh.walls(crown, ground + ROOF, ground + ROOF + 2.6, CROWN);
  mesh.walls(inset(crown, 5), ground + ROOF + 2.6, ground + DECK - 4, RECESS);
  mesh.floor(crown, ground + ROOF + 2.6, CROWN);
  // White struts in pairs hold the SkyPark clear of each end. Their tops are inside the hull.
  for (const s of [0.035, 0.965]) {
    for (const m of [ow + LEG * 0.5, oe - LEG * 0.5]) {
      for (const lean of [-3.4, 3.4]) mesh.tube([at(s, m + lean * 0.12, ROOF), at(s, m + lean, DECK - 2.5)], 0.6, 6, FRAME);
    }
  }

  lobby(site, at, long);

  // Close up only: handrails on the lower balconies.
  for (let f = 1; f <= 14; f++) {
    const h = f * STOREY + 1.15;
    const m = section(t, f * STOREY).oe - 0.72;
    details.tube([at(0.002, m, h), at(0.998, m, h)], 0.04, 4, STEELWORK);
  }
}

/** The white zigzag of steel behind the glass, where the legs part. */
function brace(mesh: Mesh, t: Tower, at: (m: number, h: number) => V3): void {
  const rise = 4 * STOREY;
  for (let k = 0, h = 2 * STOREY; h + rise < JOIN - 4 * STOREY; k++, h += rise) {
    const [a, b] = [section(t, h), section(t, h + rise)];
    mesh.tube([at(a.iw, h), at(a.ie, h)], 0.45, 5, STEELWORK);
    mesh.tube(k % 2 ? [at(a.iw, h), at(b.ie, h + rise)] : [at(a.ie, h), at(b.iw, h + rise)], 0.6, 5, STEELWORK);
  }
}

/** The south end of the southern tower: a flat canopy over a tall glass wall, with an open steel frame beside it. */
function porch(site: Site, t: Tower, at: Place, long: number): void {
  const { mesh } = site;
  const high = 11 * STOREY;
  const { iw, ie } = section(t, high);
  const out = (d: number): number => 1 + d / long;
  const slab = (d0: number, d1: number, m0: number, m1: number, h0: number, h1: number, p: Paint): void => {
    const q = (h: number): V3[] => [at(out(d0), m0, h), at(out(d1), m0, h), at(out(d1), m1, h), at(out(d0), m1, h)];
    const [low, up] = [q(h0), q(h1)];
    mesh.quad(up[0]!, up[1]!, up[2]!, up[3]!, p);
    mesh.quad(low[3]!, low[2]!, low[1]!, low[0]!, p);
    mesh.quad(low[1]!, low[2]!, up[2]!, up[1]!, p);
    mesh.quad(low[0]!, low[1]!, up[1]!, up[0]!, p);
    mesh.quad(low[2]!, low[3]!, up[3]!, up[2]!, p);
  };
  slab(-2.4, 6, iw - 6, ie + 1.5, high, high + 1.6, FRAME);
  slab(-2.4, 5.4, iw - 5.4, ie + 0.9, high - 0.7, high, TRAY_UNDER);
  // Floors showing behind the glass.
  for (let f = 3; f < 11; f++) {
    const c = section(t, f * STOREY);
    slab(-2.4, -2, c.iw, c.ie, f * STOREY - 0.35, f * STOREY, TRAY);
  }
  // The frame leans in towards the canopy.
  const foot = section(t, 0);
  const post = (m: number, d: number, k: number): V3 => at(out(mix(d, 5, k)), mix(m, iw - 5, k * 0.6), high * k);
  for (const m of [foot.iw - 7, foot.iw - 2]) mesh.tube([post(m, 5, 0), post(m, 5, 1)], 0.28, 6, STEELWORK);
  for (let k = 1; k < 11; k++) mesh.tube([post(foot.iw - 7, 5, k / 11), post(foot.iw - 2, 5, k / 11)], 0.13, 5, STEELWORK);
}

/** The way in along Bayfront Avenue: tall glass, a long canopy, and columns holding it. */
function lobby(site: Site, at: Place, long: number): void {
  const { mesh, details } = site;
  const high = 2.35 * STOREY;
  const bays = Math.round(long / 8.4);
  const canopy = (m: number): number => high - 0.5 - Math.max(0, -m) * 0.09;
  const edge = -5.2;
  const strip = (m0: number, m1: number, drop: number, p: Paint, up: boolean): void => {
    const q: V3[] = [at(0.01, m0, canopy(m0) - drop), at(0.99, m0, canopy(m0) - drop), at(0.99, m1, canopy(m1) - drop), at(0.01, m1, canopy(m1) - drop)];
    if (up) mesh.quad(q[0]!, q[1]!, q[2]!, q[3]!, p, [0, 0, long / 6, 0.8]);
    else mesh.quad(q[1]!, q[0]!, q[3]!, q[2]!, p, [0, 0, long / 6, 0.8]);
  };
  strip(edge, 0.6, 0, paint('#b8c8cc', 'greenhouse', 'white', 5), true);
  strip(edge, 0.6, 0.12, paint('#b8c8cc', 'greenhouse', 'white', 5), false);
  mesh.quad(at(0.01, edge, canopy(edge) - 0.35), at(0.99, edge, canopy(edge) - 0.35), at(0.99, edge, canopy(edge) + 0.12), at(0.01, edge, canopy(edge) + 0.12), LIP);
  for (let i = 0; i <= bays; i++) {
    const s = mix(0.02, 0.98, i / bays);
    mesh.tube([at(s, -3.4, 0), at(s, -3.4, canopy(-3.4) - 0.3)], 0.2, 8, STEELWORK);
    mesh.tube([at(s, edge, canopy(edge) - 0.2), at(s, 0.8, canopy(0) - 0.35)], 0.13, 5, STEELWORK);
    if (i === bays) continue;
    // Beds of ferns between the columns, leaving a way through every other bay.
    if (i % 2) continue;
    const m = at(s + 0.5 * (0.96 / bays), -3.4, 0);
    const n = at(s + 0.6 * (0.96 / bays), -3.4, 0);
    const l = Math.hypot(n[0] - m[0], n[2] - m[2]);
    const [ux, uz] = [(n[0] - m[0]) / l, (n[2] - m[2]) / l];
    mesh.box(m[0], m[2], ux, uz, 4.6, 1.1, m[1] - 0.2, m[1] + 0.55, paint('#8d8a83'), paint('#5b4a38'));
    for (let k = 0; k < 26; k++) {
      const [a, b] = [(scatter(k, i) - 0.5) * 4.2, (scatter(i, k + 5) - 0.5) * 0.8];
      const turn = scatter(k, 3) * Math.PI;
      const [c, d] = [Math.cos(turn) * 0.34, Math.sin(turn) * 0.34];
      const [x, z] = [m[0] + ux * a - uz * b, m[2] + uz * a + ux * b];
      const top = m[1] + 0.95 + scatter(k, 8) * 0.5;
      const leaf = GREENS[k % 4]!;
      details.quad([x - c * 0.4, m[1] + 0.5, z - d * 0.4], [x + c * 0.4, m[1] + 0.5, z + d * 0.4], [x + c * 1.4, top, z + d * 1.4], [x - c, top, z - d], leaf, [0, 0, 0.1, 0.1]);
      details.quad([x + c * 0.4, m[1] + 0.5, z + d * 0.4], [x - c * 0.4, m[1] + 0.5, z - d * 0.4], [x - c, top, z - d], [x + c * 1.4, top, z + d * 1.4], leaf, [0, 0, 0.1, 0.1]);
    }
  }
}

// --- SkyPark ------------------------------------------------------------------

/** Evenly spaced points along a line. */
function spaced(line: P[], n: number): P[] {
  const at = [0];
  for (let i = 1; i < line.length; i++) at.push(at[i - 1]! + Math.hypot(line[i]![0] - line[i - 1]![0], line[i]![1] - line[i - 1]![1]));
  let k = 1;
  return steps(n).map((t) => {
    const d = t * at.at(-1)!;
    while (k < line.length - 1 && at[k]! < d) k++;
    return lerp(line[k - 1]!, line[k]!, (d - at[k - 1]!) / (at[k]! - at[k - 1]!));
  });
}

/** Rounds off the corners of a line, keeping its ends. */
function soften(line: P[], times: number): P[] {
  let out = line;
  for (let i = 0; i < times; i++) {
    out = out.flatMap((p, k): P[] => (k === 0 ? [p, lerp(p, out[1]!, 0.5)] : k === out.length - 1 ? [p] : [lerp(out[k - 1]!, p, 0.75), lerp(p, out[k + 1]!, 0.25)]));
  }
  return out;
}

function skyPark(site: Site): void {
  const { mesh, city } = site;
  const ground = groundAt(site, 60, 100);
  const outline = city.outline('121_115', '16fbc88a');
  // Split the outline at its two tips into a west and an east side, south to north.
  const nearest = (x: number, z: number): number => outline.reduce((b, p, i) => (Math.hypot(p[0] - x, p[1] - z) < Math.hypot(outline[b]![0] - x, outline[b]![1] - z) ? i : b), 0);
  const [south, north] = [nearest(-20.5, 268.8), nearest(119.8, -35.7)];
  const walk = (from: number, to: number): P[] => {
    const out: P[] = [];
    for (let i = from; ; i = (i + 1) % outline.length) {
      out.push(outline[i]!);
      if (i === to) return out;
    }
  };
  const one = walk(south, north);
  const two = walk(north, south).reverse();
  const n = 80;
  const [west, east] = (one[1]![0] < two[1]![0] ? [one, two] : [two, one]).map((l) => spaced(soften(l, 2), n)) as [P[], P[]];
  const deck = ground + DECK;
  /** t from the south tip to the north tip, u from -1 at the west edge to 1 at the east. */
  const at = (t: number, u: number, y: number): V3 => {
    const i = Math.min(n - 1, Math.floor(t * n));
    const f = t * n - i;
    const p = lerp(lerp(west[i]!, west[i + 1]!, f), lerp(east[i]!, east[i + 1]!, f), (u + 1) / 2);
    return [p[0], y, p[1]];
  };
  const wide = (t: number): number => { const [a, b] = [at(t, -1, 0), at(t, 1, 0)]; return Math.hypot(a[0] - b[0], a[2] - b[2]); };

  // The hull is fullest over the towers and thins towards the north tip.
  const depth = (t: number): number => 9 * Math.min(1, (t / 0.07) ** 0.5) * mix(1, 0.3, Math.max(0, (t - 0.8) / 0.2) ** 1.3);
  const across = steps(12).map((k) => Math.sin((k * 2 - 1) * Math.PI * 0.5));
  const belly = (t: number, u: number): number => deck - 1.3 - depth(t) * Math.max(0, 1 - Math.abs(u) ** 2.3) ** 0.8;
  mesh.sheet(steps(56).reverse().map((t) => across.map((u) => at(t, u, belly(t, u)))), HULL, [18, 140]);
  for (const [u, order] of [[-1, 1], [1, -1]] as const) {
    const line = steps(n).map((t) => t);
    if (order === 1) line.reverse();
    mesh.sheet([deck - 1.3, deck + 0.15].map((y) => line.map((t) => at(t, u, y))), LIP);
    // A glass balustrade with a steel rail.
    mesh.sheet([deck + 0.15, deck + 1.35].map((y) => line.map((t) => at(t, u * 0.985, y))), paint('#c3d3d7', 'greenhouse', 'white', 2), [80, 0.2], true);
    mesh.tube(line.map((t) => at(t, u * 0.985, deck + 1.4)), 0.06, 4, STEELWORK);
  }
  mesh.sheet(steps(56).map((t) => [-1, 1].map((u) => at(t, u, deck))), paint('#b59c78', 'tiles'), [15, 130]);

  // The pool runs along the west edge in three basins, and spills over the rim.
  const pools: [number, number][] = [[0.13, 0.285], [0.292, 0.45], [0.457, 0.6]];
  for (const [t0, t1] of pools) {
    const run = steps(12).map((k) => mix(t0, t1, k));
    const u = (t: number, m: number): number => -1 + (2 * m) / wide(t);
    const y = deck + 1.25;
    mesh.sheet([deck - 0.2, y].map((h) => [...run].reverse().map((t) => at(t, u(t, 0.5), h))), paint('#86b9c4'));
    mesh.sheet([deck, y + 0.1].map((h) => run.map((t) => at(t, u(t, 10.6), h))), paint('#cfc6b4'));
    mesh.sheet(run.map((t) => [at(t, u(t, 0.5), y), at(t, u(t, 9.8), y)]), paint('#3f9fb8'), [1, 1]);
    mesh.sheet(run.map((t) => [at(t, u(t, 9.8), y + 0.1), at(t, u(t, 10.6), y + 0.1)]), paint('#cfc6b4'));
    for (const t of [t0, t1]) {
      const [a, b] = [at(t, u(t, 0.5), 0), at(t, u(t, 10.6), 0)];
      const flip = t === t0;
      const q: V3[] = [[a[0], deck, a[2]], [b[0], deck, b[2]], [b[0], y, b[2]], [a[0], y, a[2]]];
      if (flip) mesh.quad(q[0]!, q[1]!, q[2]!, q[3]!, paint('#cfc6b4'));
      else mesh.quad(q[1]!, q[0]!, q[3]!, q[2]!, paint('#cfc6b4'));
    }
    // Sunbeds and parasols behind it.
    for (let i = 0; i < 16; i++) {
      const t = mix(t0, t1, (i + 0.5) / 16);
      const p = at(t, u(t, 13), deck);
      if (i % 2) {
        mesh.turned(p[0], p[2], [[1.5, deck + 2.4], [0, deck + 3]], 8, paint('#d8cfbd'));
      } else mesh.box(p[0], p[2], 1, 0, 1.9, 0.7, deck, deck + 0.4, paint('#dedbd1'));
    }
  }

  // Palms in two rows, thicker around the restaurants.
  for (let i = 0; i < 90; i++) {
    const t = mix(0.05, 0.8, (i + scatter(i, 1) * 0.7) / 90);
    const u = i % 2 ? mix(0.02, 0.2, scatter(i, 2)) : mix(0.62, 0.88, scatter(i, 3));
    palm(mesh, at(t, u, deck), 4.6 + scatter(i, 4) * 3, scatter(i, 5) * 6);
  }
  for (let i = 0; i < 40; i++) {
    const [t0, u] = [mix(0.03, 0.82, scatter(i, 21)), scatter(i, 22) < 0.5 ? 0.93 : 0.42];
    const p = at(t0, u, deck);
    mesh.turned(p[0], p[2], [[0.9, deck], [1.1, deck + 0.7], [0, deck + 1.5]], 6, GREENS[i % 4]!);
  }

  // Lift halls over each tower, and the round roofs of the restaurants.
  const hall = (t0: number, t1: number, u0: number, u1: number, height: number): void => {
    const ring = (grow: number): P[] => {
      const g = grow / 300;
      const k = grow / 19;
      return [at(t0 - g, u1 + k, 0), at(t1 + g, u1 + k, 0), at(t1 + g, u0 - k, 0), at(t0 - g, u0 - k, 0)].map((q): P => [q[0], q[2]]);
    };
    mesh.walls(ring(0), deck, deck + height, paint('#9fb0b6', 'curtain', 'aluminium', 14));
    mesh.prism(ring(1.4), deck + height, deck + height + 0.55, LIP, LIP, true);
  };
  // White plant rooms stand above everything else, over the first and third towers.
  const plant = (t0: number, t1: number, u0: number, u1: number): void => {
    const ring = [at(t0, u1, 0), at(t1, u1, 0), at(t1, u0, 0), at(t0, u0, 0)].map((q): P => [q[0], q[2]]);
    mesh.prism(ring, deck, deck + 10.5, paint('#d5d6d3', 'metal'), LIP);
  };
  plant(0.115, 0.175, -0.1, 0.24);
  plant(0.655, 0.715, -0.34, 0);
  hall(0.1, 0.19, 0.26, 0.6, 5.2);
  hall(0.35, 0.44, 0.26, 0.6, 5.2);
  hall(0.62, 0.69, 0.05, 0.5, 5.2);
  const disc = (t: number, u: number, r: number, height: number): void => {
    const [x, , z] = at(t, u, 0);
    mesh.walls(circle(x, z, r * 0.68, 20), deck, deck + height, paint('#9fb0b6', 'curtain', 'aluminium', 21));
    mesh.turned(x, z, [[r * 0.5, deck + height - 0.1], [r, deck + height + 0.35], [r, deck + height + 0.7], [0, deck + height + 1.2]], 32, LIP);
  };
  disc(0.745, 0, 11, 4.4);
  disc(0.5, 0.42, 6.5, 4);
  disc(0.245, 0.45, 6.5, 4);
  // Lookout deck at the north end: a raised step and a mast.
  const [mx, , mz] = at(0.79, 0, 0);
  mesh.turned(mx, mz, [[0.25, deck], [0.1, deck + 12]], 6, STEELWORK);
}

function palm(mesh: Mesh, [x, y, z]: V3, height: number, turn: number): void {
  mesh.turned(x, z, [[0.18, y], [0.13, y + height]], 3, paint('#8a7760'));
  const leaf = GREENS[Math.floor(turn) % 4]!;
  for (let k = 0; k < 8; k++) {
    const a = turn + (k / 8) * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const up = k % 2 ? 0.95 : 0.35;
    const q = (r: number, h: number, w: number): V3 => [x + c * r - s * w, y + height + h, z + s * r + c * w];
    const [root, one, tip, two] = [q(0, 0, 0), q(1.3, up, 0.45), q(2.6, up - 1.2, 0), q(1.3, up, -0.45)];
    mesh.quad(root, one, tip, two, leaf, [0, 0, 0.2, 0.1]);
    mesh.quad(root, two, tip, one, leaf, [0, 0, 0.2, 0.1]);
  }
}

// --- The halls between the towers ---------------------------------------------

/** Height of the open porches in front of the halls. A footbridge comes in under the higher one. */
const PORCH = 9.6;

/**
 * A glass roof between two towers, curving down from west to east on white ribs.
 * The glass front stands back at `doors`, where the footpaths across the avenue end.
 */
function hall(site: Site, west: P[], doors: P[], east: P[], high: number, low: number): void {
  const { mesh, details, city } = site;
  const ground = groundAt(site, ...west[0]!);
  const n = 10;
  const [w, d, e] = [spaced(west, n), spaced(doors, n), spaced(east, n)];
  const roof = (i: number, k: number, lift = 0): V3 => {
    const p = lerp(w[i]!, e[i]!, k);
    return [p[0], ground + mix(high, low, k) + Math.sin(k * Math.PI) * 2.6 + lift, p[1]];
  };
  const run = steps(8);
  const reach = Math.hypot(e[0]![0] - w[0]![0], e[0]![1] - w[0]![1]) / 6;
  const length = Math.hypot(w[n]![0] - w[0]![0], w[n]![1] - w[0]![1]) / 6;
  mesh.sheet([...w.keys()].reverse().map((i) => run.map((k) => roof(i, k))), ATRIUM, [reach, length]);
  for (let i = 0; i <= n; i++) mesh.tube(run.map((k) => roof(i, k, 0.2)), 0.22, 5, STEELWORK);

  // West: thousands of small aluminium plates that stir in the wind, over an open porch.
  const plates = paint('#b4bcc0', 'tiles', 'aluminium');
  const soffit = paint('#c9cbc7', 'tiles');
  const lamp = paint('#fff1d2');
  const v = (p: P, h: number): V3 => [p[0], ground + h, p[1]];
  for (let i = 0; i < n; i++) {
    const [a, b, p, q] = [w[i]!, w[i + 1]!, d[i]!, d[i + 1]!];
    mesh.wall(a, b, ground + PORCH, ground + high, plates);
    mesh.quad(v(a, PORCH - 0.5), v(b, PORCH - 0.5), v(b, PORCH), v(a, PORCH), LIP);
    mesh.quad(v(p, PORCH - 0.5), v(q, PORCH - 0.5), v(b, PORCH - 0.5), v(a, PORCH - 0.5), soffit, [0, 0, 3, 4]);
    // Paving, just under the footpaths that cross it.
    mesh.quad(v(a, 0.05), v(b, 0.05), v(q, 0.05), v(p, 0.05), paint('#b9b4a8', 'tiles'), [0, 0, 1.6, 4]);
    for (const k of [0.3, 0.7]) {
      const c = lerp(lerp(a, b, 0.5), lerp(p, q, 0.5), k);
      details.turned(c[0], c[1], [[0, ground + PORCH - 0.53], [0.26, ground + PORCH - 0.52], [0.26, ground + PORCH - 0.5]], 10, lamp);
    }
    mesh.wall(p, q, ground, ground + PORCH - 0.5, paint('#aebbbf', 'foyer', 'aluminium', i), { storeys: 1 });
    mesh.wall(e[i + 1]!, e[i]!, ground, ground + low, paint('#c6c3ba', 'lobby', 'aluminium', i), { storeys: 2 });
  }
  // Slim columns along the edge, kept off every path.
  for (const i of [0.6, 3, 5, 7, 9.4]) {
    const c = lerp(w[Math.floor(i)]!, w[Math.ceil(i)]!, i % 1);
    const [x, z] = [c[0] - site.dx, c[1] - site.dz];
    if (city.streetsNear(x, z, 12).some((s) => nearestOn(s, x, z).distance < s.width / 2 + 1.2)) continue;
    mesh.turned(...c, [[0.34, ground - 0.2], [0.34, ground + PORCH - 0.5]], 12, LIP);
  }
}

function marinaBaySands(site: Site): void {
  for (const t of TOWERS) tower(site, t);
  skyPark(site);
  hall(site, [[79.35, 59.94], [60.4, 99.74]], [[89, 62.6], [69.5, 103.9]], [[109.26, 68.35], [97.6, 116.9]], 22, 12);
  hall(site, [[34.49, 154.55], [31.39, 161.18], [24.58, 179.78], [9.16, 200.5]], [[42.7, 158.3], [40, 166], [34, 184], [18.6, 207]], [[80.4, 175.69], [46.87, 226.52]], 24, 12);
}

export default {
  models: [{ name: 'Marina Bay Sands', tile: '121_115', build: marinaBaySands }],
  corrections: {
    '16fbc88a': { hide: true, why: 'SkyPark is modelled by hand' },
    '7d232bb7': { hide: true, why: 'Marina Bay Sands Tower 1 is modelled by hand' },
    '72e4fc04': { hide: true, why: 'Marina Bay Sands Tower 2 is modelled by hand' },
    '719402a8': { hide: true, why: 'Marina Bay Sands Tower 3 is modelled by hand' },
    '32bc3ee0': { hide: true, why: 'The hall between towers 2 and 3 is modelled by hand' },
    f3c0fddc: { hide: true, why: 'The hall between towers 1 and 2 is modelled by hand' },
  },
} satisfies Landmark;
