/**
 * The dragon itself: two heads of cement and mosaic that meet at the snout, a slide behind each,
 * a tunnel of steel rings on six legs, and a tail to climb in by.
 *
 * Flat parts are drawn as outlines: metres forwards along the part, then metres above the sand.
 */
import { MOSAIC_STEP, Pen, inset, mix, unit } from './pen.ts';
import { PIT, type P, type V3 } from './place.ts';

const DEG = Math.PI / 180;
export const ORANGE = '#b9511f';
export const BLUE = '#18255f';
const WHITE = '#d2d5d4';
export const CEMENT = '#cfccc0';
const { sand: SAND } = PIT;
/** Slabs go on below the sand. */
const DEEP = -0.15;

/** East and north on the plan the dragon was measured on, to metres from the middle of the pit. */
const place = (east: number, up: number, north: number): V3 => [east + 0.895, SAND + up, 0.5 - north];

/** A slab standing on the sand: where its outline starts, and which way it runs. `inner` is 1 if its inner face is on the left of that. */
interface Stand {
  at: P;
  yaw: number;
  inner: 1 | -1;
}
type Put = (s: number, up: number, deep: number) => V3;
const stand = ({ at, yaw, inner }: Stand): { put: Put; along: V3; inwards: V3 } => {
  const [c, s] = [Math.cos(yaw * DEG), Math.sin(yaw * DEG)];
  return {
    put: (f, up, deep) => place(at[0] + c * f - s * inner * deep, up, at[1] + s * f + c * inner * deep),
    along: [c, 0, -s],
    inwards: [-s * inner, 0, -c * inner],
  };
};

/** Small square tiles with a single row that follows the edge. */
function mosaic(pen: Pen, region: readonly P[], to: (p: P) => V3, normal: V3, colour: string): void {
  const inside = inset(region, MOSAIC_STEP);
  let along = 0;
  region.forEach((p, i) => {
    const j = (i + 1) % region.length;
    const [q, r, s] = [region[j]!, inside[j]!, inside[i]!];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (l < 1e-3) return;
    const u = (x: P): number => along + ((x[0] - p[0]) * (q[0] - p[0]) + (x[1] - p[1]) * (q[1] - p[1])) / l;
    pen.quad([to(p), to(q), to(r), to(s)], colour, 'mosaic', normal, [[u(p), 0], [u(q), 0], [u(r), MOSAIC_STEP], [u(s), MOSAIC_STEP]]);
    along += Math.ceil(l / MOSAIC_STEP) * MOSAIC_STEP;
  });
  pen.flat(inside, [], to, normal, colour, 'mosaic');
}

interface Slab {
  outline: P[];
  thick: number;
  /** Orange on the outside. */
  outside: P[] | null;
  /** Blue on the inside. */
  inside: P[] | null;
  eye?: { at: P; radius: number };
  /** Leaves out the edges that start at these corners. */
  bare?: number[];
}

const octagon = ([x, y]: P, r: number): P[] => Array.from({ length: 8 }, (_, i) => {
  const a = (i + 0.5) * 45 * DEG;
  return [x + Math.cos(a) * r, y + Math.sin(a) * r];
});

function slab(pen: Pen, where: Stand, { outline, thick, outside, inside, eye, bare = [] }: Slab): void {
  const { put, along, inwards } = stand(where);
  const out: V3 = [-inwards[0], 0, -inwards[2]];
  for (const [deep, normal, region, colour] of [[0, out, outside, ORANGE], [thick, inwards, inside, BLUE]] as const) {
    const to = ([s, up]: P): V3 => put(s, up, deep);
    const pupil = eye ? octagon(eye.at, eye.radius) : null;
    if (!region) {
      pen.flat(outline, pupil ? [pupil] : [], to, normal, CEMENT, 'cement');
      continue;
    }
    pen.flat(outline, [region], to, normal, CEMENT, 'cement');
    if (!eye) {
      mosaic(pen, region, to, normal, colour);
      continue;
    }
    // A dark line, a cement ring, then the hole.
    const rim = octagon(eye.at, eye.radius + 0.085);
    const line = octagon(eye.at, eye.radius + 0.107);
    let u = 0;
    const edge = inset(region, MOSAIC_STEP);
    pen.flat(edge, [line], to, normal, colour, 'mosaic');
    region.forEach((p, i) => {
      const j = (i + 1) % region.length;
      const l = Math.hypot(region[j]![0] - p[0], region[j]![1] - p[1]);
      pen.quad([to(p), to(region[j]!), to(edge[j]!), to(edge[i]!)], colour, 'mosaic', normal, [[u, 0], [u + l, 0], [u + l, MOSAIC_STEP], [u, MOSAIC_STEP]]);
      u += Math.ceil(l / MOSAIC_STEP) * MOSAIC_STEP;
    });
    pen.flat(line, [rim], to, normal, '#23272f', 'mosaic');
    pen.flat(rim, [pupil!], to, normal, CEMENT, 'cement');
  }
  const edge = (ring: P[], hole: boolean): void => ring.forEach((p, i) => {
    if (!hole && bare.includes(i)) return;
    const q = ring[(i + 1) % ring.length]!;
    if (!hole && p[1] < 0 && q[1] < 0) return;
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const middle: P = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    let n: P = [(q[1] - p[1]) / l, -(q[0] - p[0]) / l];
    if (!hole && within(ring, [middle[0] + n[0] * 0.004, middle[1] + n[1] * 0.004])) n = [-n[0], -n[1]];
    if (hole) {
      const [x, y] = [eye!.at[0] - middle[0], eye!.at[1] - middle[1]];
      if (n[0] * x + n[1] * y < 0) n = [-n[0], -n[1]];
    }
    pen.quad([put(...p, 0), put(...q, 0), put(...q, thick), put(...p, thick)], CEMENT, 'cement', [along[0] * n[0], n[1], along[2] * n[0]]);
  });
  edge(outline, false);
  if (eye) edge(octagon(eye.at, eye.radius), true);
}

export function within(ring: readonly P[], [x, y]: P): boolean {
  let inside = false;
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
  });
  return inside;
}

// --- Outlines, as measured -----------------------------------------------------

export const HEAD: P[] = [
  [-0.75, 1.68], [0, 1.06], [0, DEEP], [1.11, DEEP], [1.11, 0.98], [1.18, 0.94], [1.5, 0.92], [1.82, 0.62], [2.23, 0.62], [2.78, 1.68], [2.72, 2.27], [2.42, 2.4],
  [1.68, 2.38], [0.89, 3.13], [0.53, 3.11], [0.45, 2.85], [0.16, 2.87], [-0.81, 3.83], [-1.24, 3.81], [-1.25, 3.32], [-0.72, 2.74],
];
export const HEAD_FACE: P[] = [
  [2.2, 2.34], [2.17, 2.22], [1.74, 2.21], [1.62, 2.33], [0.84, 3.04], [0.78, 3.04], [0.78, 2.76], [0.72, 2.76], [0.72, 3.04], [0.63, 3.03], [0.55, 2.77], [0.12, 2.78],
  [-0.17, 3.08], [-0.3, 3.1], [-0.84, 3.7], [-1.17, 3.71], [-1.17, 3.36], [-0.6, 2.77], [-0.45, 2.72], [-0.12, 2.43], [-0.19, 2.34], [-0.51, 2.33], [-0.62, 2.17], [-0.47, 2],
  [-0.64, 1.79], [-0.35, 1.5], [-0.21, 1.49], [-0.21, 1.38], [0.05, 1.37], [0.05, 1.1], [0.11, 1.09], [0.11, 0.44], [0.23, 0.26], [0.57, 0.25], [0.68, 0.64], [0.83, 0.49],
  [1.02, 0.47], [1.05, 1.05], [1.5, 1.03], [1.6, 1], [1.85, 0.97], [2.03, 0.73], [2.26, 0.73], [2.37, 1.11], [1.85, 1.32], [1.66, 1.33], [1.47, 1.5], [1.46, 1.72], [1.8, 1.72],
  [2.1, 1.43], [2.57, 1.44], [2.69, 1.72], [2.65, 2.14], [2.44, 2.31],
];
/** The top edge of a slide's walls, from the sand up. */
const RUN: P[] = [[-3.62, 0.34], [-3.42, 0.37], [-3.2, 0.47], [-2.9, 0.62], [-2.12, 1.02], [-1, 1.62], [-0.24, 2.01], [0.12, 2.04]];
export const SLIDE: P[] = [[-3.62, DEEP], ...RUN, [0.12, 1.78], [-0.1, 1.74], [-0.57, 1.22], [-1.03, 0.68], [-1.4, 0.68], [-1.55, 0.55], [-1.53, DEEP]];
export const SLIDE_FACE: P[] = [
  [-0.4, 1.53], [-0.55, 1.62], [-0.85, 1.46], [-1.02, 1.33], [-1.29, 1.31], [-1.5, 1.08], [-1.76, 1.06], [-3.5, 0.2], [-3.5, -0.1], [-1.61, -0.1], [-1.62, 0.58], [-1.43, 0.76], [-1.06, 0.76], [-0.63, 1.27],
];
const SLIDE_BACK: P[] = [[-0.8, 1.38], [-2.12, 0.7], [-2.9, 0.3], [-3.3, -0.1], [-1.62, -0.1], [-1.62, 0.58], [-1.43, 0.76], [-1.06, 0.76], [-0.72, 1.16]];
export const TAIL: P[] = [[0, DEEP], [0, 1], [-1.03, 1.57], [-1.45, 1.36], [-1.89, 1.14], [-1.89, DEEP]];
export const TAIL_FACE: P[] = [
  [-0.07, 0.96], [-0.98, 1.45], [-1.29, 1.29], [-1.889, 1.05], [-1.889, -0.1], [-0.95, -0.1], [-1.1, 0.57], [-0.67, 0.34], [-0.08, 0.36], [-0.43, 0.58], [-0.09, 0.62], [-0.23, 0.76], [-0.07, 0.82],
];
/** Behind the fold it ends in a beam that carries the first rings. */
export const BEAM: P[] = [[0, DEEP], [0, 1.14], [-0.35, 1.2], [-1, 1.27], [-1, 0.99], [-0.54, 0.99], [-0.33, DEEP]];
export const BEAM_FACE: P[] = [[-0.001, 1.05], [-0.48, 1.13], [-0.3, 0.88], [-0.4, 0.83], [-0.2, 0.3], [-0.2, -0.1], [-0.001, -0.1]];

const HEADS: Stand[] = [{ at: [3, -0.33], yaw: -77.1, inner: -1 }, { at: [0.66, -2.65], yaw: -12.9, inner: 1 }];
const SLIDES: Stand[] = [{ at: [2.82, -0.76], yaw: -77.1, inner: -1 }, { at: [1.15, -2.44], yaw: -11, inner: 1 }];
const TAILS: Stand[] = [{ at: [0.61, 1.84], yaw: -61.5, inner: -1 }, { at: [-0.23, 1.38], yaw: -61.5, inner: 1 }];
const FOLD = 32.6;
const SLIDE_WIDE = 0.52;

/** Whether a spot is lower than the top of the tail wall on its side, so that a ring ends there. */
function insideTail([x, y, z]: V3): boolean {
  const [east, up, north] = [x - 0.895, y - SAND, 0.5 - z];
  const seen = TAILS.map(({ at, yaw }) => {
    const local = (corner: P, turn: number): P => {
      const [c, s] = [Math.cos(turn * DEG), Math.sin(turn * DEG)];
      return [(east - corner[0]) * c + (north - corner[1]) * s, (north - corner[1]) * c - (east - corner[0]) * s];
    };
    const onTail = local(at, yaw);
    if (onTail[0] > -1.89) return { off: Math.abs(onTail[1]), top: onTail[0] > 0 ? DEEP : heightAt([[-1.89, 1.14], [-1.03, 1.57], [0, 1]], onTail[0]) };
    const onBeam = local([at[0] - 1.89 * Math.cos(yaw * DEG), at[1] - 1.89 * Math.sin(yaw * DEG)], yaw + FOLD);
    return { off: Math.abs(onBeam[1]), top: onBeam[0] < -1 ? DEEP : heightAt([[-1, 1.27], [-0.35, 1.2], [0, 1.14]], onBeam[0]) };
  });
  const near = seen[0]!.off < seen[1]!.off ? seen[0]! : seen[1]!;
  return up < near.top;
}
/** The spot between an open one and a hidden one where the wall begins, a little way in. */
function footOf(open: V3, hidden: V3): V3 {
  let [a, b] = [0, 1];
  const at = (t: number): V3 => [mix(open[0], hidden[0], t), mix(open[1], hidden[1], t), mix(open[2], hidden[2], t)];
  for (let i = 0; i < 6; i++) insideTail(at((a + b) / 2)) ? (b = (a + b) / 2) : (a = (a + b) / 2);
  return at(Math.min(1, b + 0.1));
}
function heightAt(edge: P[], s: number): number {
  const i = Math.max(1, edge.findIndex(([x]) => x >= s));
  const [a, b] = [edge[i - 1]!, edge[i]!];
  return mix(a[1], b[1], Math.min(1, Math.max(0, (s - a[0]) / (b[0] - a[0]))));
}

function slide(pen: Pen, where: Stand): void {
  const { put, along } = stand(where);
  const wall = 0.1;
  slab(pen, where, { outline: SLIDE, thick: wall, outside: SLIDE_FACE, inside: null });
  // The other wall shows its blue face to the inside.
  const other = { ...where, at: [where.at[0] - Math.sin(where.yaw * DEG) * where.inner * (SLIDE_WIDE - wall), where.at[1] + Math.cos(where.yaw * DEG) * where.inner * (SLIDE_WIDE - wall)] as P };
  slab(pen, other, { outline: SLIDE, thick: wall, outside: null, inside: SLIDE_BACK });
  // The bed: level at the foot, then up in a curve.
  const bed = RUN.map(([s, up], i): P => [s, i === 0 ? 0.2 : i === 1 ? 0.205 : i === RUN.length - 1 ? 1.95 : up - 0.17]);
  for (let i = 1; i < bed.length; i++) {
    const [p, q] = [bed[i - 1]!, bed[i]!];
    pen.quad([put(...p, wall), put(...p, SLIDE_WIDE - wall), put(...q, SLIDE_WIDE - wall), put(...q, wall)], '#c4b9ae', 'chute', [0, 1, 0]);
    if (i > 1) pen.quad([put(p[0], p[1] - 0.12, wall), put(p[0], p[1] - 0.12, SLIDE_WIDE - wall), put(q[0], q[1] - 0.12, SLIDE_WIDE - wall), put(q[0], q[1] - 0.12, wall)], CEMENT, 'cement', [0, -1, 0]);
  }
  const foot = bed[0]!;
  pen.quad([put(foot[0], DEEP, wall), put(foot[0], DEEP, SLIDE_WIDE - wall), put(...foot, SLIDE_WIDE - wall), put(...foot, wall)], CEMENT, 'cement', [-along[0], 0, -along[2]]);
}

/** Where the slides start, and the ladder that goes up to it. */
const DECK: Stand = { at: [1.83, -1.49], yaw: -45, inner: 1 };
const DECK_TOP = 1.95;
function deck(pen: Pen): void {
  const { put } = stand(DECK);
  const [back, front, half, thick] = [-0.42, 0.5, 1.1, 0.3];
  const ring = (up: number): [V3, V3, V3, V3] => [put(back, up, -half), put(front, up, -half * 0.9), put(front, up, half * 0.9), put(back, up, half)];
  const [low, high] = [ring(DECK_TOP - thick), ring(DECK_TOP)];
  pen.quad(high, CEMENT, 'cement', [0, 1, 0]);
  pen.quad(low, CEMENT, 'cement', [0, -1, 0]);
  const middle = put(0, 0, 0);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    const away: V3 = [(low[i]![0] + low[j]![0]) / 2 - middle[0], 0, (low[i]![2] + low[j]![2]) / 2 - middle[2]];
    pen.quad([low[i]!, low[j]!, high[j]!, high[i]!], CEMENT, 'cement', away);
  }
}

const LADDER = { left: 0.68, right: 0.16, back: -0.46, foot: -1.23 };
export function ladder(pen: Pen, sides: number): void {
  const { put } = stand(DECK);
  const { left, right, back, foot } = LADDER;
  const on = (up: number): number => mix(foot, back, up / DECK_TOP);
  const steps: [number, number, string][] = [[DEEP, 0.95, '#6d1f2a'], [0.95, 1.8, '#23447c'], [1.8, 2.14, WHITE]];
  for (const side of [left, right]) {
    for (const [from, to, colour] of steps) pen.pipe([put(on(from), from, side), put(on(to), to, side)], 0.022, sides, colour);
    // It bends over at the top and comes down on the deck.
    const top = on(2.14);
    pen.pipe([put(top, 2.14, side), put(top + 0.04, 2.21, side), put(top + 0.11, 2.24, side), put(top + 0.24, 2.24, side), put(top + 0.31, 2.2, side), put(top + 0.34, 2.12, side), put(top + 0.34, DECK_TOP, side)], 0.022, sides, WHITE);
  }
  for (let i = 1; i <= 7; i++) {
    const up = i * 0.25;
    pen.pipe([put(on(up), up, left), put(on(up), up, right)], 0.018, sides, up < 0.95 ? '#6d1f2a' : '#23447c');
  }
}

// --- The tunnel ------------------------------------------------------------------

export const RING_RADIUS = 0.45;
/** East, middle above the sand, north. From the deck to the tail. */
const WAY: V3[] = [
  [1.19, 2.42, -1.42], [0.05, 2.38, -0.6], [-1.5, 2.18, -0.42], [-3.02, 2.58, -0.4], [-3.95, 2.79, 0.98], [-3.6, 2.45, 2.65], [-2.4, 1.8, 3.72], [-1.5, 1.45, 3.75], [-0.72, 1.14, 3.24], [-0.3, 0.88, 2.5],
];
/** A smooth curve through the points of WAY. `i` counts points. */
function wayAt(i: number): V3 {
  const k = Math.min(WAY.length - 2, Math.max(0, Math.floor(i)));
  const f = i - k;
  const p = (j: number): V3 => {
    if (j < 0) return [0, 1, 2].map((x) => 2 * WAY[0]![x]! - WAY[1]![x]!) as V3;
    if (j >= WAY.length) return [0, 1, 2].map((x) => 2 * WAY.at(-1)![x]! - WAY.at(-2)![x]!) as V3;
    return WAY[j]!;
  };
  const [a, b, c, d] = [p(k - 1), p(k), p(k + 1), p(k + 2)];
  return [0, 1, 2].map((x) => 0.5 * (2 * b[x]! + (c[x]! - a[x]!) * f + (2 * a[x]! - 5 * b[x]! + 4 * c[x]! - d[x]!) * f * f + (3 * b[x]! - a[x]! - 3 * c[x]! + d[x]!) * f ** 3)) as V3;
}
/** Evenly spaced spots along the tunnel: where, and which way it runs. */
export function rings(gap: number): { at: V3; along: V3; far: number }[] {
  const fine = Array.from({ length: (WAY.length - 1) * 60 + 1 }, (_, i) => place(...wayAt(i / 60)));
  const out: { at: V3; along: V3; far: number }[] = [];
  let far = 0;
  let next = 0;
  for (let i = 0; i + 1 < fine.length; i++) {
    const [a, b] = [fine[i]!, fine[i + 1]!];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    while (next <= far + l) {
      const t = (next - far) / l;
      const [e, f] = [fine[Math.max(0, i - 4)]!, fine[Math.min(fine.length - 1, i + 5)]!];
      out.push({ at: [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)], along: unit([f[0] - e[0], f[1] - e[1], f[2] - e[2]]), far: next });
      // Set wider where it comes down to the tail.
      next += far > 10 ? gap * 1.3 : gap;
    }
    far += l;
  }
  return out;
}

const PAINTS = { grey: '#6f757a', white: WHITE, navy: '#25427c', green: '#50705a', red: '#6d1f2a', blue: '#2f6791', sky: '#4d8dbb' } as const;
/** Colour and where it ends, as a share of the whole length. */
const BANDS: [keyof typeof PAINTS, number][] = [
  ['grey', 0.06], ['white', 0.133], ['navy', 0.205], ['green', 0.275], ['red', 0.345], ['blue', 0.41], ['white', 0.465], ['grey', 0.515], ['white', 0.62], ['navy', 0.69], ['green', 0.745], ['red', 0.82],
  ['sky', 0.925], ['white', 1.01],
];
export const paintAt = (share: number): string => PAINTS[BANDS.find(([, end]) => share < end)![0]];

const round = ({ at, along }: { at: V3; along: V3 }, angle: number, radius = RING_RADIUS): V3 => {
  // Across, level; and up, square to the tunnel.
  const side = unit([-along[2], 0, along[0]]);
  const up: V3 = [side[1] * along[2] - side[2] * along[1], side[2] * along[0] - side[0] * along[2], side[0] * along[1] - side[1] * along[0]];
  const k = up[1] < 0 ? -1 : 1;
  const [c, s] = [Math.sin(angle) * radius, Math.cos(angle) * radius * k];
  return [at[0] + side[0] * c + up[0] * s, at[1] + side[1] * c + up[1] * s, at[2] + side[2] * c + up[2] * s];
};

/** Rails at the shoulders and the feet of the rings, each in the colour of the rings it holds. */
const RAILS = [-0.62, 0.62, Math.PI - 0.5, Math.PI + 0.5];

export function tunnel(pen: Pen, detail: 'near' | 'middle' | 'far'): void {
  const list = rings(detail === 'far' ? 0.34 : 0.086);
  const end = list.at(-1)!.far;
  if (detail === 'far') {
    // Too thin to see one by one from here: a plain tube.
    list.slice(1).forEach((b, i) => {
      const a = list[i]!;
      const colour = paintAt((a.far + b.far) / 2 / end);
      for (let k = 0; k < 10; k++) {
        const [g, h] = [(k / 10) * Math.PI * 2, ((k + 1) / 10) * Math.PI * 2];
        const m = round(a, (g + h) / 2, 1);
        pen.quad([round(a, g), round(b, g), round(b, h), round(a, h)], colour, 'paint', [m[0] - a.at[0], m[1] - a.at[1], m[2] - a.at[2]]);
      }
    });
    return;
  }
  const [corners, sides] = detail === 'near' ? [26, 6] : [14, 3];
  for (const ring of list) {
    const hoop = Array.from({ length: corners }, (_, i) => round(ring, (i / corners) * Math.PI * 2));
    const colour = paintAt(ring.far / end);
    const hidden = hoop.map(insideTail);
    if (!hidden.includes(true)) {
      pen.pipe(hoop, 0.019, sides, colour, true);
      continue;
    }
    // At the tail a ring is an arch that stands on the two walls.
    const first = hidden.findIndex((h, i) => h && !hidden[(i + 1) % corners]);
    if (first < 0) continue;
    const arch: V3[] = [];
    for (let i = 0; i <= corners; i++) {
      const at = (first + i) % corners;
      arch.push(hoop[at]!);
      if (i && hidden[at]) break;
    }
    arch[0] = footOf(arch[1]!, arch[0]!);
    arch[arch.length - 1] = footOf(arch.at(-2)!, arch.at(-1)!);
    if (arch.length > 3) pen.pipe(arch, 0.019, sides, colour);
  }
  const every = detail === 'near' ? 3 : 6;
  for (const rail of RAILS) {
    let from = 0;
    while (from < list.length - 1) {
      const colour = paintAt(list[from]!.far / end);
      let to = from + 1;
      while (to < list.length - 1 && paintAt(list[to]!.far / end) === colour) to++;
      const path: V3[] = [];
      for (let i = from; i < to; i += every) path.push(round(list[i]!, rail, RING_RADIUS + 0.012));
      path.push(round(list[to]!, rail, RING_RADIUS + 0.012));
      const buried = path.findIndex(insideTail);
      if (buried >= 0) path.length = buried + 1;
      if (path.length > 1) pen.pipe(path, 0.021, sides, colour);
      if (buried >= 0) break;
      from = to;
    }
  }
}

/** How much each leg is turned from square to the tunnel, in degrees. */
const TURNS = [0, 0, 14, 0, -6, 12, -12];

/** Legs: which point of WAY each stands under. Orange towards the tail, blue towards the heads. */
function legs(pen: Pen): void {
  for (let i = 1; i <= 6; i++) {
    const [east, middle, north] = WAY[i]!;
    const [a, b] = [wayAt(i - 0.05), wayAt(i + 0.05)];
    const l = Math.hypot(b[0] - a[0], b[2] - a[2]);
    const [c, d] = [Math.cos(TURNS[i]! * DEG), Math.sin(TURNS[i]! * DEG)];
    const [x, y] = [(b[0] - a[0]) / l, (b[2] - a[2]) / l];
    const t: P = [x * c - y * d, x * d + y * c];
    const top = middle - RING_RADIUS - 0.03;
    const [foot, head, thick] = [0.42, 0.25, 0.2];
    const put = (across: number, up: number, on: number): V3 => place(east + t[0] * on - t[1] * across, up, north + t[1] * on + t[0] * across);
    const at = (up: number): number => mix(foot, head, up / top);
    for (const [on, colour] of [[thick / 2, ORANGE], [-thick / 2, BLUE]] as const) {
      const normal: V3 = [t[0] * Math.sign(on), 0, -t[1] * Math.sign(on)];
      const outline: P[] = [[-at(DEEP), DEEP], [at(DEEP), DEEP], [head, top], [-head, top]];
      const region: P[] = [[-at(-0.1) + 0.035, -0.1], [at(-0.1) - 0.035, -0.1], [head - 0.035, top - 0.03], [-head + 0.035, top - 0.03]];
      pen.flat(outline, [region], ([u, up]) => put(u, up, on), normal, CEMENT, 'cement');
      mosaic(pen, region, ([u, up]) => put(u, up, on), normal, colour);
    }
    for (const s of [-1, 1]) {
      pen.quad([put(s * at(DEEP), DEEP, -thick / 2), put(s * at(DEEP), DEEP, thick / 2), put(s * head, top, thick / 2), put(s * head, top, -thick / 2)], CEMENT, 'cement', [-t[1] * s, 0, -t[0] * s]);
    }
    // A rough cement seat under the rails.
    const seat: V3 = put(0, top - 0.02, 0);
    pen.box(seat, Math.atan2(-t[0], -t[1]), [head * 2 - 0.06, 0.07, thick - 0.03], CEMENT, 'cement');
  }
}

function tail(pen: Pen): void {
  for (const where of TAILS) {
    const c = Math.cos(where.yaw * DEG) * -1.89;
    const s = Math.sin(where.yaw * DEG) * -1.89;
    slab(pen, where, { outline: TAIL, thick: 0.16, outside: TAIL_FACE, inside: inset(TAIL, 0.07).map(([x, y]): P => [x, Math.max(-0.1, y)]), bare: [4] });
    slab(pen, { ...where, at: [where.at[0] + c, where.at[1] + s], yaw: where.yaw + FOLD }, {
      outline: BEAM, thick: 0.16, outside: BEAM_FACE, inside: [[-0.06, 1.02], [-0.42, 0.93], [-0.25, -0.1], [-0.06, -0.1]], bare: [0],
    });
  }
}

/** Everything that is cement and mosaic. */
export function body(pen: Pen): void {
  const inside = inset(HEAD, 0.065).map(([s, up]): P => [s, Math.max(-0.1, up)]);
  for (const where of HEADS) slab(pen, where, { outline: HEAD, thick: 0.16, outside: HEAD_FACE, inside, eye: { at: [0.74, 2.24], radius: 0.215 } });
  for (const where of SLIDES) slide(pen, where);
  deck(pen);
  legs(pen);
  tail(pen);
}
