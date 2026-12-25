import { Draw, type Paint } from './draw.ts';
import type { Parts } from './helix.ts';
import { LAND, PIT_GAPS, PIT_LENGTH, STANDS, TRACK, WALLS, mix, pit, pitDepth, type P, type V3 } from './places.ts';

/**
 * The F1 pit building, the pit straight and the grandstands facing it. The
 * outlines and height are from the map, and the three storeys, 36 garages and
 * front from press reports. The mint bands and ribbon windows over the garages,
 * the green roof in stepped lengths, the stair towers and the wrapped nose at the
 * south end follow photographs, by eye. No team or sponsor names.
 */
const WHITE = '#cfd0ca';
const LIGHT = '#b9bcb9';
const GREY = '#8a8f91';
const DARK = '#3d4245';
const CONCRETE = '#a5a29a';
const GLASS: Paint = '#2f3f46';
const MINT = '#6fbf9f';

const ROOFING = '#7f9181';
const CLADDING = '#7b7e80';

const FLOORS = [LAND, LAND + 5.2, LAND + 9.4, LAND + 13.4];
const BAY = PIT_LENGTH / 42;

const at = (a: number, o: number, y: number): V3 => {
  const [x, z] = pit(a, o);
  return [x, y, z];
};
const box = (d: Draw, a0: number, a1: number, o0: number, o1: number, y0: number, y1: number, side: Paint, cap: Paint = side): void =>
  d.block([pit(a0, o0), pit(a1, o0), pit(a1, o1), pit(a0, o1)], y0, y1, side, cap);

/** The nose begins at this bay. South of it the building has its own shape. */
const NOSE_BAY = 34;
const NOSE = NOSE_BAY * BAY;
/** Each length of roof rises to the south and stands a step above the next. */
const LENGTH = NOSE / 4;
const lift = (a: number): number => 1.3 * ((a / LENGTH) % 1);

/** Stair towers on the paddock side, where one length of roof meets the next: along, then out. */
export const TOWERS = [1, 2, 3, 4].map((k) => [k * LENGTH - 4, k * LENGTH + 4, -pitDepth(k * LENGTH - 4) - 1.3, -pitDepth(k * LENGTH - 4) + 8] as const);
/** The green slope from under the nose down to the ground. */
export const SLOPE = { reach: 10, from: -21, to: -2 };

/** The front above the garages: distance out and height at the foot and the head of each band. */
const FRONT: [number, number, number, number, Paint][] = [
  [0.12, 4.6, 0.12, 5.5, '#26292b'], [0.16, 5.5, 0.3, 6.6, MINT], [0.3, 6.6, 0.72, 8.9, GLASS], [0.75, 8.9, 0.8, 10.2, WHITE],
  [0.8, 10.2, 0.92, 11.1, MINT], [0.92, 11.1, 1.3, 13.2, GLASS], [1.32, 13.2, 1.45, 16.25, WHITE],
];

/** Height and reach of the roof across the building, from the paddock up to the front over the pit lane. */
const ROOF: [number, number][] = [[-2.2, 13.9], [0.12, 14.7], [0.4, 15.4], [0.75, 15.9], [1, 16.2], [1.05, 16.2]];

export function pitBuilding(p: Parts, from: number, to: number, close: boolean): void {
  const { paint, glazing } = p;
  if (to > PIT_LENGTH - 1) nose(p, close);
  for (const [a0, a1, o0, o1] of TOWERS) {
    if (a0 < from || a0 >= to) continue;
    box(paint, a0, a1, o0, o1, LAND, LAND + 17.2, CLADDING, GREY);
    for (const y of [FLOORS[1]!, FLOORS[2]!, FLOORS[3]!]) {
      box(paint, a0 + 0.4, a1 - 0.4, o0 - 1.1, o0, y - 0.25, y + 0.35, LIGHT);
      box(paint, a0 + 0.6, a1 - 0.6, o0 - 0.95, o0 - 0.1, y + 0.35, y + 0.95, '#4d6b35');
    }
    if (close) for (let y = LAND + 14.3; y < LAND + 17; y += 0.3) box(paint, a0 - 0.05, a1 + 0.05, o0 - 0.05, o1 + 0.05, y, y + 0.1, DARK);
  }
  const first = Math.round((from / PIT_LENGTH) * 42);
  const last = Math.round((to / PIT_LENGTH) * 42);
  for (let i = first; i < last; i++) {
    const [a, b] = [i * BAY, (i + 1) * BAY];
    const [da, db] = [-pitDepth(a + 0.01), -pitDepth(b - 0.01)];
    const wall = (d: Draw, o: number, oa: number, ob: number, y0: number, y1: number, colour: Paint): void => {
      // Facing the track, or the paddock.
      if (o > 0) d.quad(at(b, ob, y0), at(a, oa, y0), at(a, oa, y1), at(b, ob, y1), colour);
      else d.quad(at(a, oa, y0), at(b, ob, y0), at(b, ob, y1), at(a, oa, y1), colour);
    };
    const slab = (oa: number, ob: number, out: number, y: number, thick: number, colour: Paint, cap: Paint): void =>
      paint.block([pit(a, oa), pit(b, ob), pit(b, out), pit(a, out)], y - thick, y, colour, cap);
    slab(da - 0.6, db - 0.6, 0, FLOORS[1]!, 0.5, WHITE, CONCRETE);
    if (i < NOSE_BAY) slab(da + 0.4, db + 0.4, 0, FLOORS[2]!, 0.45, WHITE, CONCRETE);

    // Ground floor: a garage door in each bay, some of them open, between grey pillars.
    const garage = i >= 3 && i < 39;
    if (garage) {
      const open = (i * 7) % 5 === 0;
      const [g0, g1] = [a + 0.7, b - 0.7];
      paint.quad(at(b, 0, LAND), at(g1, 0, LAND), at(g1, 0, LAND + 4.6), at(b, 0, LAND + 4.6), GREY);
      paint.quad(at(g0, 0, LAND), at(a, 0, LAND), at(a, 0, LAND + 4.6), at(g0, 0, LAND + 4.6), GREY);
      paint.quad(at(g1, 0, LAND + 3.7), at(g0, 0, LAND + 3.7), at(g0, 0, LAND + 4.7), at(g1, 0, LAND + 4.7), GREY);
      const back = open ? -6 : -0.25;
      if (open) {
        paint.quad(at(g1, -6, LAND), at(g0, -6, LAND), at(g0, -6, LAND + 3.7), at(g1, -6, LAND + 3.7), LIGHT);
        paint.quad(at(g0, 0, LAND), at(g0, 0, LAND + 3.7), at(g0, back, LAND + 3.7), at(g0, back, LAND), LIGHT);
        paint.quad(at(g1, 0, LAND), at(g1, back, LAND), at(g1, back, LAND + 3.7), at(g1, 0, LAND + 3.7), LIGHT);
        paint.quad(at(g1, 0, LAND + 0.03), at(g0, 0, LAND + 0.03), at(g0, back, LAND + 0.03), at(g1, back, LAND + 0.03), GREY);
        paint.quad(at(g0, 0, LAND + 3.68), at(g1, 0, LAND + 3.68), at(g1, back, LAND + 3.68), at(g0, back, LAND + 3.68), DARK);
        if (close) for (const k of [0.25, 0.5, 0.75]) box(paint, mix(g0, g1, k) - 0.7, mix(g0, g1, k) + 0.7, -5.9, -5.2, LAND, LAND + 1.3, k === 0.5 ? DARK : '#7f3a33');
      } else {
        for (const g of [g0, g1]) paint.quad(at(g, 0, LAND), at(g, back, LAND), at(g, back, LAND + 3.7), at(g, 0, LAND + 3.7), WHITE);
        const slats = close ? 6 : 1;
        for (let k = 0; k < slats; k++) {
          const [y0, y1] = [LAND + (k / slats) * 3.7, LAND + ((k + 1) / slats) * 3.7];
          paint.quad(at(g1, back, y0), at(g0, back, y0), at(g0, back, y1), at(g1, back, y1), k % 2 ? '#c9cac5' : '#c2c3be');
        }
        if (close) for (const k of [0.2, 0.5, 0.8]) box(paint, mix(g0, g1, k) - 0.35, mix(g0, g1, k) + 0.35, back, back + 0.03, LAND + 1.9, LAND + 2.25, DARK);
      }
    } else {
      wall(glazing, 1, 0, 0, LAND, LAND + 4.7, GLASS);
      if (close) for (let k = 0; k <= 3; k++) paint.beam(at(mix(a, b, k / 3), 0.05, LAND), at(mix(a, b, k / 3), 0.05, LAND + 4.7), 0.1, 0.12, WHITE, at3(1));
    }
    wall(paint, -1, da, db, LAND, FLOORS[1]! - 0.5, i < NOSE_BAY ? LIGHT : CLADDING);
    if (close) {
      // Paddock side: a glass door, a window and air-conditioners.
      const o = (t: number): number => mix(da, db, t) - 0.04;
      const pane = (t0: number, t1: number, y0: number, y1: number): void =>
        glazing.quad(at(mix(a, b, t0), o(t0), y0), at(mix(a, b, t1), o(t1), y0), at(mix(a, b, t1), o(t1), y1), at(mix(a, b, t0), o(t0), y1), GLASS);
      pane(0.12, 0.42, LAND, LAND + 2.6);
      pane(0.52, 0.9, LAND + 1, LAND + 2.6);
      box(paint, mix(a, b, 0.6), mix(a, b, 0.6) + 0.9, o(0.6) - 0.35, o(0.6), LAND + 3.1, LAND + 3.75, '#c4c6c2');
    }

    // The front leans out over the pit lane in bands, lowest first. The last length has its own top.
    for (const [o0, y0, o1, y1, colour] of FRONT) {
      if (i >= NOSE_BAY && y0 > 8.5) break;
      const top0 = y1 > 15 ? lift(a + 0.01) : 0;
      const top1 = y1 > 15 ? lift(b - 0.01) : 0;
      (colour === GLASS ? glazing : paint).quad(at(b, o0, LAND + y0), at(a, o0, LAND + y0), at(a, o1, LAND + y1 + top0), at(b, o1, LAND + y1 + top1), colour);
      if (!close) continue;
      if (colour === GLASS) {
        paint.beam(at(a, o0 + 0.03, LAND + y0), at(a, o1 + 0.03, LAND + y1), 0.3, 0.12, MINT, at3(1));
        for (const k of [1 / 3, 2 / 3]) paint.beam(at(mix(a, b, k), o0 + 0.02, LAND + y0), at(mix(a, b, k), o1 + 0.02, LAND + y1), 0.05, 0.06, DARK, at3(1));
      } else if (colour === WHITE) {
        // Joints between the panels.
        for (let k = 0; k < 4; k++) paint.beam(at(mix(a, b, k / 4), o0 + 0.005, LAND + y0), at(mix(a, b, k / 4), o1 + 0.005, LAND + y1), 0.025, 0.02, LIGHT, at3(1));
      }
    }
    if (close) paint.tube([at(a, 0.75, LAND + 9.75), at(a, 1.25, LAND + 9.75), at(a, 1.25, LAND + 10)], 0.05, 5, GREY);
    // Two glass storeys behind, towards the paddock, the upper one set back.
    for (const [level, inset] of [[1, 0], [2, 1.4]] as const) {
      if (level === 2 && i >= NOSE_BAY) continue;
      const [y0, y1] = [FLOORS[level]!, FLOORS[level + 1]! - (level === 1 ? 0.45 : -0.6 - lift(a))];
      wall(glazing, -1, da + inset, db + inset, y0, y1, GLASS);
      if (!close) continue;
      for (let k = 0; k < 4; k++) {
        const s = mix(a, b, k / 4);
        const w = mix(da, db, k / 4) + inset - 0.05;
        paint.beam(at(s, w, y0), at(s, w, y1), k ? 0.07 : 0.16, 0.16, WHITE, at3(1));
      }
      // Sunshades on the west side, where the afternoon sun is.
      for (const y of [y0 + 1.4, y0 + 2.1, y0 + 2.8]) paint.beam(at(a, da + inset - 0.45, y), at(b, db + inset - 0.45, y), 0.5, 0.05, LIGHT);
    }

    if (i >= NOSE_BAY) continue;
    const [la, lb] = [lift(a + 0.01), lift(b - 0.01)];
    const line = (s: number, d: number, up: number): V3[] => ROOF.map(([k, h]) => at(s, k < 0 ? d + k : mix(d, 0, Math.min(k, 1)) + Math.max(0, k - 1) * 28, LAND + h + up));
    const [ra, rb] = [line(a, da, la), line(b, db, lb)];
    paint.sheet([rb, ra], ROOFING);
    // Raised seams, and the step down to the next length of roof.
    if (close) for (let k = 0; k < 6; k++) {
      const seam = ra.map((v, j): V3 => [mix(v[0], rb[j]![0], k / 6), mix(v[1], rb[j]![1], k / 6) + 0.03, mix(v[2], rb[j]![2], k / 6)]);
      paint.tube(seam, 0.045, 3, '#8c9d8e');
    }
    if (lb > 1.2) paint.sheet([rb, line(b, db, -0.35)], WHITE);
    paint.sheet([ra.map(([x, y, z]): V3 => [x, y - 0.35, z]), rb.map(([x, y, z]): V3 => [x, y - 0.35, z])], LIGHT);
    for (const k of [0, ROOF.length - 1]) {
      const [q, r] = k ? [rb[k]!, ra[k]!] : [ra[k]!, rb[k]!];
      paint.quad([q[0], q[1] - 0.35, q[2]], [r[0], r[1] - 0.35, r[2]], r, q, WHITE);
    }
  }
  for (const [s, end] of [[0, -1]] as const) {
    if (s < from - 1) continue;
    const d = -pitDepth(s);
    const face = (draw: Draw, o0: number, o1: number, y0: number, y1: number, colour: Paint): void => {
      draw.quad(at(s, o1, y0), at(s, o0, y0), at(s, o0, y1), at(s, o1, y1), colour);
    };
    face(paint, d, 0, LAND, FLOORS[1]!, LIGHT);
    face(glazing, d, 0, FLOORS[1]!, FLOORS[2]!, GLASS);
    face(glazing, d + 1.4, -2.6, FLOORS[2]!, LAND + 14.2, GLASS);
    // The wing's open end.
    const line = ROOF.map(([k, h]) => at(s, k < 0 ? d + k : mix(d, 0, Math.min(k, 1)) + Math.max(0, k - 1) * 28, LAND + h));
    const under = line.map(([x, y, z]): V3 => [x, y - 0.35, z]);
    paint.sheet([line, under], WHITE);
    // Stairs in a round glass tower.
    const middle = d / 2;
    const ring = (y: number): V3[] => Array.from({ length: 25 }, (_, i) => at(s + end * (0.2 + Math.sin((i / 24) * Math.PI) * 4.2), middle + end * Math.cos((i / 24) * Math.PI) * 4.6, y));
    glazing.sheet([ring(LAND), ring(LAND + 13.8)], GLASS);
    for (const y of [LAND + 0.2, ...FLOORS.slice(1, 3), LAND + 13.8]) paint.tube(ring(y), 0.18, close ? 8 : 4, WHITE);
    paint.floor(ring(0).map(([x, , z]): P => [x, z]), LAND + 13.9, LIGHT);
  }
}

/**
 * The south end: a green metal skin wraps over the top storey, reaches out past the
 * end of the building and folds back underneath, with a white edge on both sides.
 */
function nose({ paint, glazing }: Parts, close: boolean): void {
  // Pairs of points along the top and the bottom, as distance along the building and height.
  const top: P[] = [[NOSE, 14.4], [300, 16.9], [328, 18.9], [333, 19.1], [336, 18.7], [338, 18], [338.7, 17.1]];
  const bottom: P[] = [[NOSE, 8.9], [300, 8.9], [321, 8.9], [325, 9.5], [330, 12], [335, 15.1], [338.6, 16.8]];
  const [west, east] = [-pitDepth(PIT_LENGTH) - 1, 2.6];
  const line = (points: P[], o: number): V3[] => points.map(([a, h]) => at(a, o, LAND + h));
  for (const points of [top, bottom]) paint.sheet([line(points, west), line(points, east)], points === top ? ROOFING : '#6f8071');
  paint.sheet([line(bottom, west + 0.7), line(top, west + 0.7)], CLADDING);
  paint.sheet([line(bottom, east - 0.7), line(top, east - 0.7)], WHITE);
  glazing.quad(at(326, east - 0.66, LAND + 11), at(268, east - 0.66, LAND + 11), at(268, east - 0.66, LAND + 13.1), at(326, east - 0.66, LAND + 13.1), GLASS);
  paint.quad(at(326, east - 0.66, LAND + 10.1), at(268, east - 0.66, LAND + 10.1), at(268, east - 0.66, LAND + 11), at(326, east - 0.66, LAND + 11), MINT);
  for (const o of [west, east]) {
    const edge = [...line(bottom, o), ...line(top, o).reverse().slice(1)];
    paint.tube([...edge, edge[0]!], 0.38, close ? 8 : 4, WHITE);
  }
  // Joints in the cladding and seams on the roof.
  const n = close ? 26 : 0;
  const height = (points: P[], a: number): number => {
    const i = Math.max(1, points.findIndex(([x]) => x >= a));
    const [p, q] = [points[i - 1]!, points[i]!];
    return LAND + mix(p[1], q[1], (a - p[0]) / (q[0] - p[0]));
  };
  for (let i = 1; i < n; i++) {
    const a = mix(NOSE, 337, i / n);
    paint.beam(at(a, west + 0.68, height(bottom, a)), at(a, west + 0.68, height(top, a)), 0.05, 0.05, DARK, at3(1));
    paint.beam(at(a, east - 0.67, height(bottom, a)), at(a, east - 0.67, height(top, a)), 0.03, 0.03, LIGHT, at3(1));
    paint.tube([at(a, west, height(top, a) + 0.03), at(a, east, height(top, a) + 0.03)], 0.045, 3, '#8c9d8e');
  }
  // The end wall, a slope of the same green down to the ground, and its white sides.
  const deep = -pitDepth(PIT_LENGTH);
  paint.quad(at(PIT_LENGTH, deep, LAND), at(PIT_LENGTH, 0, LAND), at(PIT_LENGTH, 0, LAND + 11.5), at(PIT_LENGTH, deep, LAND + 11.5), CLADDING);
  const { reach, from, to } = SLOPE;
  const [foot, head] = [PIT_LENGTH + reach, LAND + 8.2];
  paint.quad(at(foot, from, LAND), at(foot, to, LAND), at(PIT_LENGTH, to, head), at(PIT_LENGTH, from, head), ROOFING);
  for (const o of [from, to]) {
    paint.quad(at(PIT_LENGTH, o, LAND), at(foot, o, LAND), at(foot, o, LAND + 0.05), at(PIT_LENGTH, o, head), CLADDING);
    paint.tube([at(PIT_LENGTH, o, head), at(foot, o, LAND)], 0.22, close ? 8 : 4, WHITE);
  }
  if (close) for (let i = 1; i < 24; i++) paint.tube([at(PIT_LENGTH, mix(from, to, i / 24), head + 0.03), at(foot, mix(from, to, i / 24), LAND + 0.03)], 0.045, 3, '#8c9d8e');
}

/** The straight pieces of a wall that has openings in it. */
export function wallRuns(from: number, to: number): [number, number][] {
  const out: [number, number][] = [];
  let a = from;
  for (const [g0, g1] of PIT_GAPS) {
    if (g0 <= from || g1 >= to) continue;
    out.push([a, g0]);
    a = g1;
  }
  out.push([a, to]);
  return out;
}

/** The pit wall and the barrier beside the grandstands, with their fences. */
export function pitWalls({ paint, steel, glass }: Parts, close: boolean): void {
  for (const [o, wide, fence] of [[TRACK.wall, 0.5, 0], [TRACK.barrier, 0.4, 2.4]] as const) {
    for (const [a, b] of wallRuns(...WALLS)) {
      box(paint, a, b, o - wide / 2, o + wide / 2, LAND, LAND + 1.05, CONCRETE, WHITE);
      if (!fence) continue;
      glass.sheet([[at(a, o, LAND + 1.05), at(b, o, LAND + 1.05)], [at(a, o, LAND + 1.05 + fence), at(b, o, LAND + 1.05 + fence)]], ['#8b9193', 0.2]);
      if (!close) continue;
      const n = Math.round((b - a) / 4);
      for (let i = 0; i <= n; i++) steel.tube([at(mix(a, b, i / n), o, LAND + 1), at(mix(a, b, i / n), o, LAND + 3.1), at(mix(a, b, i / n), o - 0.5, LAND + 3.7)], 0.05, 6, GREY);
      for (const y of [1.6, 2.2, 2.8, 3.4]) steel.tube([at(a, o, LAND + y), at(b, o, LAND + y)], 0.008, 3, GREY);
    }
  }
  // The start gantry.
  for (const o of [TRACK.inner - 1, TRACK.outer + 0.9]) steel.beam(at(START, o, LAND), at(START, o, LAND + 7), 0.4, 0.4, GREY, at3(1));
  for (const y of [6.2, 7]) steel.beam(at(START, TRACK.inner - 1.2, LAND + y), at(START, TRACK.outer + 1.1, LAND + y), 0.25, 0.25, GREY);
  paint.beam(at(START, 22, LAND + 6.6), at(START, 30, LAND + 6.6), 0.3, 0.75, DARK);
  if (close) for (let i = 0; i < 5; i++) paint.tube([at(START + 0.15, 23.2 + i * 1.4, LAND + 6.6), at(START + 0.2, 23.2 + i * 1.4, LAND + 6.6)], 0.24, 12, '#5a1f1a', true);
}

/** The start line, measured along the building. Cars head north, towards 0. */
export const START = 118;

/** White lines: edges, the start line, grid boxes and the pit lane. */
export function trackPaint(paint: Draw): void {
  const y = LAND + 0.05;
  const line = (a0: number, a1: number, o0: number, o1: number, colour: Paint = '#cfcfc8'): void =>
    paint.quad(at(a0, o0, y), at(a0, o1, y), at(a1, o1, y), at(a1, o0, y), colour);
  for (const o of [TRACK.inner, TRACK.outer - 0.12]) line(-30, PIT_LENGTH + 26, o, o + 0.12);
  for (const o of [TRACK.lane - 0.6]) line(-10, PIT_LENGTH, o, o + 0.12);
  // The apron outside the garages, and the blue strip along the fast lane.
  line(-10, PIT_LENGTH, 0.1, 6.9, '#7f8d90');
  line(-10, PIT_LENGTH, 7.1, 8.9, '#2c4f9a');
  for (const o of [6.95, 8.95]) line(-10, PIT_LENGTH, o, o + 0.12);
  for (let i = 0; i < 36; i++) {
    const a = (i + 3) * BAY + 1.2;
    line(a, a + 5.4, 4.6, 4.72, '#d09a2f');
    for (const s of [a, a + 5.3]) line(s, s + 0.12, 4.6, 5.6, '#d09a2f');
  }
  line(START, START + 0.4, TRACK.inner, TRACK.outer);
  for (let i = 0; i < 22; i++) {
    const a = START + 9 + i * 8;
    const o = i % 2 ? 20.4 : 28.6;
    line(a, a + 0.15, o, o + 3);
    for (const e of [o, o + 2.9]) line(a, a + 1.4, e, e + 0.1);
  }
  // Red and white kerbs.
  for (let i = 0; i < 24; i++) line(-30 + i * 1.2, -28.8 + i * 1.2, TRACK.inner - 0.9, TRACK.inner - 0.05, i % 2 ? '#a5382c' : '#cfcfc8');
}

export function grandstand({ paint, steel }: Parts, stand: (typeof STANDS)[number], close: boolean): void {
  const { from, to, front, back, rows } = stand;
  const tread = (back - front) / rows;
  const riser = 0.5;
  const foot = LAND + 1.9;
  // Blocks of seats with stairs between them.
  const blocks = Math.max(2, Math.round((to - from) / 16));
  const width = (to - from) / blocks;
  for (let r = 0; r < rows; r++) {
    const [o, y] = [front + r * tread, foot + r * riser];
    paint.quad(at(from, o, y), at(from, o + tread, y), at(to, o + tread, y), at(to, o, y), CONCRETE);
    paint.quad(at(from, o, y - riser), at(from, o, y), at(to, o, y), at(to, o, y - riser), '#8f8d86');
    for (let b = 0; b < blocks; b++) {
      const [s, e] = [from + b * width + 0.75, from + (b + 1) * width - 0.75];
      const colour = ['#36587a', '#36587a', '#8d9aa3', '#36587a'][(b * 3 + (r >> 2)) % 4]!;
      if (!close) {
        paint.quad(at(s, o + 0.7, y + 0.1), at(s, o + 0.82, y + 0.75), at(e, o + 0.82, y + 0.75), at(e, o + 0.7, y + 0.1), colour);
        continue;
      }
      const seats = Math.floor((e - s) / 0.56);
      for (let k = 0; k < seats; k++) {
        const [a0, a1] = [s + k * 0.56 + 0.04, s + k * 0.56 + 0.5];
        paint.quad(at(a0, o + 0.3, y + 0.42), at(a0, o + 0.7, y + 0.38), at(a1, o + 0.7, y + 0.38), at(a1, o + 0.3, y + 0.42), colour);
        paint.quad(at(a0, o + 0.7, y + 0.38), at(a0, o + 0.8, y + 0.8), at(a1, o + 0.8, y + 0.8), at(a1, o + 0.7, y + 0.38), colour);
        paint.quad(at(a1, o + 0.72, y + 0.38), at(a1, o + 0.82, y + 0.8), at(a0, o + 0.82, y + 0.8), at(a0, o + 0.72, y + 0.38), colour);
      }
    }
  }
  const top = foot + rows * riser;
  // Front wall, back rail and the frame that holds it up.
  box(paint, from, to, front - 0.25, front, LAND, foot + 0.4, WHITE);
  for (const a of [from, to]) {
    const [l, r] = a === from ? [back, front] : [front, back];
    const h = (o: number): number => foot + ((o - front) / (back - front)) * rows * riser - 0.5;
    paint.quad(at(a, l, h(l) - 0.6), at(a, r, h(r) - 0.6), at(a, r, h(r) + 0.6), at(a, l, h(l) + 0.6), WHITE);
  }
  paint.quad(at(from, front, foot - 0.9), at(to, front, foot - 0.9), at(to, back, top - 0.9), at(from, back, top - 0.9), GREY);
  steel.beam(at(from, back, top + 0.6), at(to, back, top + 0.6), 0.06, 1.1, LIGHT);
  const n = Math.round((to - from) / (close ? 5 : 10));
  for (let i = 0; i <= n; i++) {
    const a = mix(from + 0.2, to - 0.2, i / n);
    for (const k of [0.45, 0.75, 1]) {
      const o = mix(front, back, k) - 0.2;
      steel.beam(at(a, o, LAND), at(a, o, mix(foot, top, k) - 0.9), 0.24, 0.24, GREY, at3(1));
    }
    if (close) {
      steel.tube([at(a, mix(front, back, 0.45), LAND + 0.2), at(a, mix(front, back, 0.75), mix(foot, top, 0.75) - 1)], 0.05, 5, GREY);
      steel.tube([at(a, back - 0.2, LAND + 0.2), at(a, mix(front, back, 0.75), mix(foot, top, 0.75) - 1)], 0.05, 5, GREY);
    }
  }
}

/** The direction along the building, as an `up` for upright bars. */
function at3(k: number): V3 {
  const [p, q] = [pit(0, 0), pit(1, 0)];
  return [(q[0] - p[0]) * k, 0, (q[1] - p[1]) * k];
}
