import { Draw, type Paint } from './draw.ts';
import type { Finish } from './materials.ts';
import {
  BRIDGE_TOP, DECK_HALF, LAND, LANDING, LINK, OPENING, OVER_WATER, PODS, SPIRAL, mix, podEdge, station, type Pod, type Station, type V3,
} from './places.ts';

/**
 * The Helix: two stainless steel spirals turning opposite ways around a footbridge.
 *
 * The outer spiral has six tubes on a 10.8 m circle and the inner one five on a
 * 9.4 m circle, all 273 mm thick, from Arup's account of the design. They touch
 * only below the deck, so the inner circle sits lower. The distance a tube travels
 * in one turn is measured from photographs: along the outer spiral the tops stand
 * about 9 m apart, against piers 65 m apart. The canopy pattern, the struts, the
 * piers and the railings follow photographs too, by eye.
 */
const OUTER = { tubes: 6, radius: 5.4 - 0.137, pitch: 54, turn: 1, drop: 0 };
const INNER = { tubes: 5, radius: 4.7 - 0.137, pitch: 54, turn: -1, drop: 0.42 };
type Spiral = typeof OUTER;
const TUBE = 0.137;
/** Height of the middle of the outer circle above the deck. */
const CENTRE = 2.95;
const FRAME_GAP = 2.7;
const SLAB = 0.32;
const RAIL = 1.15;

const STEEL = '#9a9995';
const RODS = '#888b8b';
const DARK_STEEL = '#70787c';
const PAVING = ['#777674', '#7e7d7a', '#71706e'];
const EDGE = '#4c4e4e';
const CONCRETE = '#a9a59b';
const FRITTED: Paint = ['#4f9698', 0.42];
const MESHWORK: Paint = ['#57534d', 0.9];
const JOINTS = '#3c4244';
const CLEAR: Paint = ['#cfe0de', 0.2];

export type Parts = Record<Finish, Draw>;
export const parts = (): Parts => ({ steel: new Draw(), wire: new Draw(), paint: new Draw(), stone: new Draw(), glazing: new Draw(), glass: new Draw() });

/** A point across the bridge: `west` metres towards the bay and `up` above the deck. */
const off = (p: Station, west: number, up: number): V3 => [p.x + p.wx * west, p.y + up, p.z + p.wz * west];

const middle = (spiral: Spiral): number => CENTRE - spiral.drop;
const angle = (spiral: Spiral, tube: number, s: number): number =>
  ((s / spiral.pitch) * spiral.turn + tube / spiral.tubes) * Math.PI * 2;
const on = (spiral: Spiral, p: Station, a: number, r = spiral.radius): V3 =>
  off(p, Math.cos(a) * r, middle(spiral) + Math.sin(a) * r);

/** Doorways cut through the spirals: to the pods on the west and the link on the east. */
const DOORS = [...PODS.map(({ s }) => ({ s, side: 1 })), { s: LINK.s, side: -1 }];
const DOOR_HALF = OPENING + 0.35;
const DOOR_TOP = 3.1;

function drawn(spiral: Spiral, s: number, a: number): boolean {
  const up = middle(spiral) + Math.sin(a) * spiral.radius;
  // On land the tubes end at the edge of the deck.
  if ((s < OVER_WATER[0] || s > OVER_WATER[1]) && up < -0.3) return false;
  return !(up > -0.2 && up < DOOR_TOP && DOORS.some((d) => Math.abs(d.s - s) < DOOR_HALF && Math.cos(a) * d.side > 0));
}

/** Splits [from, to] into steps no longer than `size`, on points shared with the neighbours. */
function range(from: number, to: number, size: number): number[] {
  const n = Math.max(1, Math.round((to - from) / size));
  return Array.from({ length: n + 1 }, (_, i) => mix(from, to, i / n));
}

/** Too close together to show which way a tube is going. */
const touching = (a: V3, b: V3): boolean => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 0.05;

function spirals({ steel }: Parts, from: number, to: number, size: number, sides: number): void {
  const steps = range(Math.max(from, SPIRAL[0]), Math.min(to, SPIRAL[1]), size);
  const stations = steps.map(station);
  for (const spiral of [OUTER, INNER]) {
    for (let tube = 0; tube < spiral.tubes; tube++) {
      const shows = (s: number): boolean => drawn(spiral, s, angle(spiral, tube, s));
      /** Where the tube is cut, between a point that shows and one that doesn't. */
      const cut = (shown: number, hidden: number): V3 => {
        for (let k = 0; k < 8; k++) {
          const s = (shown + hidden) / 2;
          if (shows(s)) shown = s;
          else hidden = s;
        }
        return on(spiral, station(shown), angle(spiral, tube, shown));
      };
      let run: V3[] = [];
      steps.forEach((s, i) => {
        const before = steps[i - 1];
        if (shows(s)) {
          if (before !== undefined && !shows(before)) run.push(cut(s, before));
          const next = on(spiral, stations[i]!, angle(spiral, tube, s));
          if (!run.length || !touching(run.at(-1)!, next)) run.push(next);
        } else if (run.length) {
          const end = cut(before!, s);
          if (touching(run.at(-1)!, end)) run.pop();
          run.push(end);
          steel.tube(run, TUBE, sides, STEEL);
          run = [];
        }
      });
      steel.tube(run, TUBE, sides, STEEL);
    }
  }
}

/**
 * A ring of struts every 2.7 m holds the two spirals apart: from each outer tube to
 * the inner tubes on either side of it. Thin rods run on from ring to ring.
 */
function struts({ steel, wire }: Parts, from: number, to: number, close: boolean): void {
  for (const s of frames(Math.max(from, SPIRAL[0]), Math.min(to, SPIRAL[1]))) {
    const p = station(s);
    const next = s + FRAME_GAP < SPIRAL[1] ? station(s + FRAME_GAP) : undefined;
    for (let i = 0; i < OUTER.tubes; i++) {
      const a = angle(OUTER, i, s);
      if (!drawn(OUTER, s, a)) continue;
      const outer = on(OUTER, p, a);
      for (let j = 0; j < INNER.tubes; j++) {
        const b = angle(INNER, j, s);
        const apart = Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
        // Each outer tube holds on to the inner tube on its left and the one on its right.
        if (apart > (Math.PI * 2) / INNER.tubes || !drawn(INNER, s, b)) continue;
        const inner = on(INNER, p, b);
        if (apart > 0.02 && !clear(p, outer, inner)) continue;
        // Thick in the middle and tapered to a pin at both ends.
        const path = close ? [0.02, 0.14, 0.86, 0.98].map((k) => mixed(outer, inner, k)) : [outer, inner];
        steel.tube(path, close ? (k) => (k < 0.1 || k > 0.9 ? 0.03 : 0.058) : 0.055, close ? 5 : 3, RODS);
        if (!next || !close) continue;
        const ahead = angle(INNER, j, s + FRAME_GAP);
        if (drawn(INNER, s + FRAME_GAP, ahead) && apart < 0.9) {
          wire.tube([outer, on(INNER, next, ahead)], 0.013, 3, RODS);
        }
      }
      if (!next || !close) continue;
      const b = angle(OUTER, i + 1, s + FRAME_GAP);
      if (drawn(OUTER, s + FRAME_GAP, b) && Math.sin(a) + Math.sin(b) > 0.2) wire.tube([outer, on(OUTER, next, b)], 0.013, 3, RODS);
    }
  }
}

const mixed = (a: V3, b: V3, t: number): V3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

/** Whether a strut stays out of the space people walk and ride through. */
function clear(p: Station, a: V3, b: V3): boolean {
  return [0.25, 0.5, 0.75].every((t) => {
    const [x, y, z] = mixed(a, b, t);
    const west = (x - p.x) * p.wx + (z - p.z) * p.wz;
    return Math.abs(west) > DECK_HALF + 0.1 || y - p.y < -SLAB || y - p.y > 2.6;
  });
}

/** The cross-frames that fall in [from, to). */
function frames(from: number, to: number): number[] {
  const out = [];
  for (let k = Math.ceil(from / FRAME_GAP); k * FRAME_GAP < to; k++) out.push(k * FRAME_GAP);
  return out;
}

/**
 * Shade overhead: strips stretched between neighbouring inner tubes, so each winds
 * over the deck from side to side. Blue-green glass, open sky and brown steel mesh
 * take turns.
 */
const STRIPS: (Paint | undefined)[] = [FRITTED, undefined, MESHWORK, undefined];
/** Between these angles a strip is overhead: from just above head height, over the top, to the same on the other side. */
const OVERHEAD: [number, number] = [0.05, Math.PI - 0.05];

function canopy({ glass, steel }: Parts, from: number, to: number, bends: number): void {
  const r = INNER.radius - 0.17;
  const turn = Math.PI * 2;
  const wide = turn / INNER.tubes;
  const within = (a: number): number => Math.min(OVERHEAD[1], Math.max(OVERHEAD[0], a));
  for (const s of frames(Math.max(from, SPIRAL[0] + 2), Math.min(to, SPIRAL[1] - 4))) {
    const ends = [s + 0.02, s + FRAME_GAP - 0.02];
    const places = ends.map(station);
    for (let tube = 0; tube < INNER.tubes; tube++) {
      const turns = Math.round((angle(INNER, tube, s + FRAME_GAP / 2) + (wide - Math.PI) / 2) / turn);
      const kind = STRIPS[(((tube - turns * INNER.tubes) % 4) + 4) % 4];
      if (!kind) continue;
      const spans = ends.map((e) => {
        const a = angle(INNER, tube, e) - turns * turn;
        return [within(a), within(a + wide)] as const;
      });
      if (spans.every(([a, b]) => b - a < 0.02)) continue;
      const line = (k: number): V3[] => spans.map(([a, b], e) => on(INNER, places[e]!, mix(a, Math.max(a + 0.004, b), k), r));
      const lines = Array.from({ length: bends + 1 }, (_, i) => line(i / bends));
      glass.sheet(lines, kind);
      if (bends < 4) continue;
      // Joints: around the edge, along the middle and slanting across each pane.
      const half = bends / 2;
      for (const joint of [lines[0]!, lines[half]!, lines[bends]!, lines.map((l) => l[0]!)]) steel.tube(joint, 0.017, 3, JOINTS);
      for (const first of [0, half]) {
        const slant = Array.from({ length: half + 1 }, (_, i) => mixed(lines[first + i]![0]!, lines[first + i]![1]!, i / half));
        steel.tube(slant, 0.012, 3, JOINTS);
      }
    }
  }
}

/** Spotlights hang from the inner spiral wherever a ring of struts meets it overhead. */
function lamps({ steel }: Parts, from: number, to: number): void {
  for (const s of frames(Math.max(from, SPIRAL[0]), Math.min(to, SPIRAL[1]))) {
    const p = station(s);
    for (let j = 0; j < INNER.tubes; j++) {
      const a = angle(INNER, j, s);
      if (Math.sin(a) < 0.45) continue;
      const [x, y, z] = on(INNER, p, a, INNER.radius - TUBE);
      steel.tube([[x, y, z], [x, y - 0.1, z]], 0.03, 3, JOINTS);
      steel.tube([[x, y - 0.1, z], [x, y - 0.36, z]], 0.1, 7, STEEL, true);
    }
  }
}

function deck({ paint, stone, steel }: Parts, from: number, to: number, close: boolean): void {
  // Paving in rows with a dark joint, a drain at each side and a steel edge.
  const rows = range(from, to, close ? 0.9 : 5);
  const across = [-DECK_HALF, -DECK_HALF + 0.35, -1, 1, DECK_HALF - 0.35, DECK_HALF];
  rows.slice(0, -1).forEach((s, i) => {
    const e = rows[i + 1]!;
    const joint = close ? Math.min(0.03, (e - s) / 4) : 0;
    const a = station(s);
    const b = station(e - joint);
    const c = station(e);
    for (let k = 0; k + 1 < across.length; k++) {
      const [w, x] = [across[k]!, across[k + 1]!];
      const side = k === 0 || k === 4;
      const tone = side ? EDGE : PAVING[close ? (Math.round(s / 0.9) * 7 + k * 5) % 3 : 0]!;
      (side || !close ? paint : stone).quad(off(a, w, 0), off(a, x, 0), off(b, x, 0), off(b, w, 0), tone);
      if (joint) paint.quad(off(b, w, 0), off(b, x, 0), off(c, x, 0), off(c, w, 0), '#5d5a55');
    }
    paint.quad(off(a, -DECK_HALF, -SLAB), off(c, -DECK_HALF, -SLAB), off(c, DECK_HALF, -SLAB), off(a, DECK_HALF, -SLAB), DARK_STEEL);
  });
  const edge = range(from, to, close ? 2.5 : 5).map(station);
  for (const w of [-1, 1]) {
    for (let i = 0; i + 1 < edge.length; i++) {
      steel.beam(off(edge[i]!, w * (DECK_HALF + 0.05), -0.14), off(edge[i + 1]!, w * (DECK_HALF + 0.05), -0.14), 0.14, 0.42, STEEL);
    }
  }
  if (!close) return;
  // Slots in the drains along both sides.
  for (const s of range(from, to, 0.14).slice(0, -1)) {
    const [a, b] = [station(s), station(s + 0.04)];
    for (const w of [-1, 1]) {
      const [l, r] = [w * (DECK_HALF - 0.18) - 0.09, w * (DECK_HALF - 0.18) + 0.09];
      paint.quad(off(a, l, 0.004), off(a, r, 0.004), off(b, r, 0.004), off(b, l, 0.004), '#2a2c2c');
    }
  }
  // Beams under the deck, out to the inner spiral.
  for (const s of frames(Math.max(from, OVER_WATER[0]), Math.min(to, OVER_WATER[1]))) {
    const p = station(s);
    steel.beam(off(p, -3.55, -0.5), off(p, 3.55, -0.5), 0.16, 0.3, DARK_STEEL);
    for (const w of [-1, 1]) steel.tube([off(p, w * 2.2, -0.6), off(p, w * 0.9, -1.75)], 0.05, 5, RODS);
    steel.tube([off(p, -0.9, -1.75), off(p, 0.9, -1.75)], 0.05, 5, RODS);
  }
}

/** The ends of each stretch of railing on one side of the bridge. */
export function railRuns(side: 1 | -1): [number, number][] {
  const doors = DOORS.filter((d) => d.side === side).map((d) => d.s).sort((a, b) => a - b);
  const out: [number, number][] = [];
  let from = 1;
  for (const s of doors) {
    out.push([from, s - OPENING]);
    from = s + OPENING;
  }
  out.push([from, LANDING]);
  return out;
}

/** Glass between steel posts, with a handrail on the inside, through `points`, which are at deck level. `out` is where each leans. */
function railing({ steel, glass }: Parts, points: V3[], out: V3[], close: boolean): void {
  const at = (i: number, up: number): V3 => {
    const [p, o] = [points[i]!, out[i]!];
    return [p[0] + o[0] * up * 0.14, p[1] + up, p[2] + o[2] * up * 0.14];
  };
  const line = (up: number): V3[] => points.map((_, i) => at(i, up));
  steel.tube(line(RAIL - 0.12).map((v, i): V3 => [v[0] - out[i]![0] * 0.09, v[1], v[2] - out[i]![2] * 0.09]), 0.03, close ? 6 : 3, STEEL, close);
  glass.sheet([line(0.12), line(RAIL)], CLEAR);
  steel.tube(line(RAIL), close ? 0.012 : 0.02, 3, STEEL);
  if (close) points.forEach((_, i) => steel.beam(at(i, 0), at(i, RAIL), 0.07, 0.035, DARK_STEEL, [out[i]![2], 0, -out[i]![0]]));
}

function railings(p: Parts, from: number, to: number, close: boolean): void {
  for (const side of [1, -1] as const) {
    for (const [a, b] of railRuns(side)) {
      const [s, e] = [Math.max(a, from), Math.min(b, to)];
      if (e - s < 0.3) continue;
      const stations = range(s, e, close ? 1.5 : 5).map(station);
      railing(p, stations.map((q) => off(q, side * (DECK_HALF - 0.05), 0)), stations.map((q): V3 => [q.wx * side, 0, q.wz * side]), close);
    }
  }
}

function pod(p: Parts, pod: Pod, close: boolean): void {
  const { paint, stone, steel, glass } = p;
  const { x, z, wx, wz, y, s } = pod;
  const rim = podEdge(pod, close ? 36 : 16);
  // From the opening in the railing out to the rim, and the oval itself.
  const [a, b] = [station(s - OPENING), station(s + OPENING)];
  const floor: [number, number][] = [
    ...rim,
    [b.x + b.wx * (DECK_HALF - 0.02), b.z + b.wz * (DECK_HALF - 0.02)],
    [a.x + a.wx * (DECK_HALF - 0.02), a.z + a.wz * (DECK_HALF - 0.02)],
  ];
  // The rim starts at the south side, so swap the last two if they cross.
  const last = rim.at(-1)!;
  if (Math.hypot(last[0] - a.x, last[1] - a.z) < Math.hypot(last[0] - b.x, last[1] - b.z)) {
    [floor[floor.length - 1], floor[floor.length - 2]] = [floor.at(-2)!, floor.at(-1)!];
  }
  stone.floor(floor, y, PAVING[1]!);
  paint.walls(floor, y - 0.3, y, DARK_STEEL);
  // A shallow steel dish underneath, resting on the pier's arm.
  const ring = (k: number, down: number): V3[] =>
    Array.from({ length: (close ? 32 : 14) + 1 }, (_, i) => {
      const t = (i / (close ? 32 : 14)) * Math.PI * 2;
      const u = Math.cos(t) * pod.half * k;
      const v = Math.sin(t) * pod.deep * k;
      return [x + wz * u + wx * v, y - down, z - wx * u + wz * v];
    });
  steel.sheet([ring(1, 0.12), ring(1.02, 0.3), ring(1, 0.52), ring(0.9, 0.62), ring(0.12, 0.72)], STEEL);
  if (close) steel.sheet([ring(1.02, 0.3), ring(1.02, 0.02), ring(0.985, 0.0)].reverse(), STEEL);

  // The glass rail runs from the bridge, around the oval and back.
  const line = [floor.at(-1)!, ...rim, floor.at(-2)!];
  const out = line.map((_, i): V3 => {
    const [p, q] = [line[Math.max(0, i - 1)]!, line[Math.min(line.length - 1, i + 1)]!];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const n: V3 = [-(q[1] - p[1]) / l, 0, (q[0] - p[0]) / l];
    const k = (line[i]![0] - x) * n[0] + (line[i]![1] - z) * n[2] < 0 ? -1 : 1;
    return [n[0] * k, 0, n[2] * k];
  });
  const at = (i: number, up: number): V3 => [line[i]![0] - out[i]![0] * 0.08, y + up, line[i]![1] - out[i]![2] * 0.08];
  glass.sheet([line.map((_, i) => at(i, 0.08)), line.map((_, i) => at(i, RAIL))], CLEAR);
  steel.tube(line.map((_, i) => at(i, RAIL + 0.02)), 0.032, close ? 6 : 3, STEEL, close);
  if (close) for (let i = 1; i < line.length; i += 3) steel.beam(at(i, 0), at(i, RAIL), 0.06, 0.03, DARK_STEEL, [out[i]![2], 0, -out[i]![0]]);
  doorway(p, s, 1, close);
}

/** The ring of steel that the cut spiral tubes end on. */
function doorway({ steel }: Parts, s: number, side: 1 | -1, close: boolean): void {
  for (const spiral of [OUTER, INNER]) {
    const foot = Math.asin((-0.15 - middle(spiral)) / spiral.radius);
    const head = Math.asin((DOOR_TOP - middle(spiral)) / spiral.radius);
    const bends = close ? 10 : 4;
    const at = (d: number, a: number): V3 => {
      const q = station(s + d);
      return off(q, Math.cos(a) * spiral.radius * side, middle(spiral) + Math.sin(a) * spiral.radius);
    };
    const path: V3[] = [];
    for (let i = 0; i <= bends; i++) path.push(at(-DOOR_HALF, mix(foot, head, i / bends)));
    for (let i = 1; i < 4; i++) path.push(at(mix(-DOOR_HALF, DOOR_HALF, i / 4), head + 0.03));
    for (let i = bends; i >= 0; i--) path.push(at(DOOR_HALF, mix(foot, head, i / bends)));
    steel.tube(path, 0.07, close ? 8 : 4, STEEL);
  }
}

/** The walkway east to the Bayfront Avenue bridge. */
function link(p: Parts, close: boolean): void {
  const q = station(LINK.s);
  const [ex, ez] = LINK.end;
  const start: V3 = off(q, -(DECK_HALF - 0.02), 0);
  const l = Math.hypot(ex - start[0], ez - start[2]);
  const n: V3 = [-(ez - start[2]) / l, 0, (ex - start[0]) / l];
  const end: V3 = [ex, BRIDGE_TOP, ez];
  const side = (v: V3, k: number): V3 => [v[0] + n[0] * k, v[1], v[2] + n[2] * k];
  const h = LINK.half + 0.15;
  p.stone.quad(side(start, h), side(end, h), side(end, -h), side(start, -h), PAVING[1]!);
  p.steel.beam([start[0], start[1] - 0.18, start[2]], [ex, end[1] - 0.18, ez], h * 2, 0.32, DARK_STEEL);
  for (const k of [-1, 1]) {
    const points = range(0.3, l, close ? 1.2 : 3).map((d): V3 => side([mix(start[0], ex, d / l), mix(start[1], end[1], d / l), mix(start[2], ez, d / l)], k * (h - 0.06)));
    railing(p, points, points.map((): V3 => [n[0] * k, 0, n[2] * k]), close);
  }
  doorway(p, LINK.s, -1, close);
}

/** A pier stands at each pod: a pale concrete base in the water with two feet, and steel legs splayed from them. */
function pier({ paint, steel }: Parts, pod: Pod, close: boolean): void {
  const p = station(pod.s);
  const sides = close ? 12 : 6;
  const [ax, az] = [p.wz, -p.wx];
  const at = (along: number, west: number, y: number): V3 =>
    [p.x + p.wx * west + ax * along, y, p.z + p.wz * west + az * along];
  const outline = (grow: number): [number, number][] =>
    ([[2.4, -2.6], [1.5, -4], [-1.5, -4], [-2.4, -2.6], [-2.4, 5.2], [-1.5, 6.6], [1.5, 6.6], [2.4, 5.2]] as const).map(([a, w]) => {
      const v = at(a + Math.sign(a) * grow, w + (w < 0 ? -grow : grow), 0);
      return [v[0], v[2]];
    });
  const top = 1.75;
  paint.block(outline(0), -1, top - 0.18, CONCRETE, CONCRETE);
  paint.block(outline(-0.16), top - 0.18, top, CONCRETE, '#c3bfb4');
  const under = p.y - SLAB - 1.9;
  if (under < top + 1) {
    // Too low for legs: the base carries on up to the deck.
    paint.block(outline(-0.4), top, p.y - SLAB, CONCRETE, CONCRETE);
    return;
  }
  const leg = (from: V3, to: V3): void => steel.tube([from, to], 0.17, sides, STEEL);
  for (const west of [-2.1, 2.6]) {
    const foot = at(0, west, top);
    steel.tube([foot, [foot[0], top + 0.16, foot[2]]], 0.52, sides, DARK_STEEL, close);
    for (const k of [-1, 1]) leg(at(k * 0.22, west, top), at(k * 3.4, west < 0 ? -1.9 : 1.7, under + 0.35));
  }
  leg(at(0, -2.1, top), at(0, -1.9, under + 0.3));
  leg(at(0, 2.9, top), at(0, pod.out - 0.6, pod.y - 0.55));
}

/** Solid sides and columns where the ramps come down on land. */
function abutments({ paint }: Parts, from: number, to: number): void {
  for (const s of range(from, to, 4).slice(0, -1)) {
    const e = Math.min(to, s + 4);
    const [a, b] = [station(s), station(e)];
    if (s > OVER_WATER[0] - 2 && e < OVER_WATER[1] + 2) continue;
    if (Math.max(a.y, b.y) - LAND < 3.1) {
      for (const w of [-1, 1]) {
        const [p, q] = w > 0 ? [a, b] : [b, a];
        const x = w * (DECK_HALF - 0.12);
        const low = (v: Station): V3 => [v.x + v.wx * x, LAND - 0.2, v.z + v.wz * x];
        paint.quad(low(p), low(q), off(q, x, -0.05), off(p, x, -0.05), CONCRETE);
      }
    }
  }
}

/** Everything between two points along the bridge. `close` adds what only shows up close. */
export function helixPiece(from: number, to: number, close: boolean): Parts {
  const p = parts();
  spirals(p, from, to, close ? 1.4 : 2.2, close ? 10 : 5);
  canopy(p, from, to, close ? 6 : 3);
  deck(p, from, to, close);
  railings(p, from, to, close);
  abutments(p, from, to);
  struts(p, from, to, close);
  if (close) lamps(p, from, to);
  const here = (s: number): boolean => s >= from && s < to;
  for (const each of PODS) {
    if (!here(each.s)) continue;
    pod(p, each, close);
    pier(p, each, close);
  }
  if (here(LINK.s)) link(p, close);
  return p;
}

/** Where the lit letters are set into the deck: c with g and a with t, the pairs in DNA. */
export const LETTERS = frames(SPIRAL[0] + 6, SPIRAL[1] - 6).filter((_, i) => i % 3 === 0).map((s, i) => ({ s: s + 0.45, pair: i % 2 }));

/** Where lamps run along the outer spiral after dark: x, y, z, and how far along the bridge from 0 to 1. */
export function helixLights(): [number, number, number, number][] {
  const out: [number, number, number, number][] = [];
  for (const s of range(SPIRAL[0], SPIRAL[1], 1.5)) {
    const p = station(s);
    for (let tube = 0; tube < OUTER.tubes; tube++) {
      const a = angle(OUTER, tube, s);
      if (drawn(OUTER, s, a)) out.push([...on(OUTER, p, a, OUTER.radius + TUBE), (s - SPIRAL[0]) / (SPIRAL[1] - SPIRAL[0])]);
    }
  }
  return out;
}
