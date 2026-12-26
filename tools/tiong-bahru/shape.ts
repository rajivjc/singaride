/** Works out, from an outline alone, where a block of flats has its fronts, corners, back and yard. */
import { contains, orient, strip, tidy, type P, type Ring } from '../buildings/shape.ts';
import { sidesOf, type Side } from '../hdb/kit.ts';
import { dot, type Flat } from './blocks.ts';
import { Line } from './line.ts';

/**
 * - `ribbon`: a long front with windows from end to end
 * - `punched`: a front with separate windows, on the short sides
 * - `corner`: the cut-off corner between two fronts, with its own bay
 * - `nook`: a step in the wall, too short for windows
 * - `rear`: looks onto the yard or the court
 * - `gable`: the back end of a wing, on the lane
 * - `party`: joined to another block
 */
export type Kind = 'ribbon' | 'punched' | 'corner' | 'nook' | 'rear' | 'gable' | 'party';

export interface Wall {
  kind: Kind;
  line: Line;
  /** The part with windows, without the rounded ends. */
  from: number;
  to: number;
}

export interface Yard {
  ring: Ring;
  /** The main back wall, left to right seen from the lane. */
  a: P;
  b: P;
  deep: number;
}

export interface Shape {
  /** The outline above the ground floor. */
  upper: Ring;
  walls: Wall[];
  yard: Yard | null;
}

const NE: P = [0.785, -0.62];
const SE: P = [0.62, 0.785];
const turned = ([x, z]: P): P => [-x, -z];
/** Which way the yards look. The fronts are across from them. */
const BACK: Record<string, P> = {
  55: turned(NE), 56: NE, 57: NE, 58: SE, 59: turned(NE), 64: turned(SE), 65: turned(SE), 66: NE, 71: SE, 72: SE, 73: turned(NE),
  74: turned(SE), 75: turned(SE), 76: NE, 77: SE, 79: turned(SE), 80: turned(SE), 81: SE, 82: SE,
};
/**
 * Metres taken off the yard side of two blocks. The map's lane behind them runs through HDB's outline,
 * and nothing tells which of the two is out of place.
 */
const LANE: Record<string, number> = { 81: 3.7, 82: 2 };
const WING = 8.2;
const YARD = 9;
/** Rounded where a front meets the bay on a corner. */
const ROUND = 1.35;

const turn = (p: Side, q: Side): number => Math.atan2(p.nx * q.nz - p.nz * q.nx, p.nx * q.nx + p.nz * q.nz);

/** Cuts the yard out of an outline. */
function split(ring: Ring, back: P): { upper: Ring; yard: Yard | null } {
  const sides = sidesOf(ring);
  const behind = sides.filter((s) => s.length > 8 && dot([s.nx, s.nz], back) > 0.95).sort((p, q) => q.length - p.length);
  const main = behind[0];
  if (!main) return { upper: ring, yard: null };
  const n: P = [main.nx, main.nz];
  const reach = (s: Side): number => dot(s.a, n);
  const heads = behind.find((s) => reach(s) < reach(main) - 2);
  if (heads) {
    // The middle of the block stands further back than its two heads, by the depth of the yard.
    const cut = reach(heads) + 0.02;
    const yard = tidy(orient(strip(ring, n[0], n[1], cut, Infinity)));
    const far = reach(main);
    const u: P = [-n[1], n[0]].map((v) => -v) as P;
    const spans = yard.map((p) => dot(p, u));
    const at = (k: number): P => [u[0] * k + n[0] * cut, u[1] * k + n[1] * cut];
    return { upper: tidy(orient(strip(ring, n[0], n[1], -Infinity, cut))), yard: { ring: yard, a: at(Math.min(...spans)), b: at(Math.max(...spans)), deep: far - cut } };
  }
  const i = sides.indexOf(main);
  const p = (u: number, v: number): P => [main.a[0] + main.nz * u + main.nx * v, main.a[1] - main.nx * u + main.nz * v];
  const [l, r] = [WING, main.length - WING];
  const notch: Ring = [p(l, 0), p(l, -YARD), p(r, -YARD), p(r, 0)];
  return { upper: [...ring.slice(0, i + 1), ...notch, ...ring.slice(i + 1)], yard: { ring: orient([...notch]), a: notch[1]!, b: notch[2]!, deep: YARD } };
}

export function shapeOf(flat: Flat, others: Flat[], court: Ring | null): Shape {
  const back = BACK[flat.number];
  const whole = tidy(flat.ring, 0.16);
  const cut = LANE[flat.number];
  const ring = cut && back ? tidy(orient(strip(whole, ...back, -Infinity, Math.max(...whole.map((p) => dot(p, back))) - cut)), 0.16) : whole;
  const { upper, yard } = back ? split(ring, back) : { upper: ring, yard: null };
  const sides = sidesOf(upper);
  const n = sides.length;
  const kinds = sides.map((s, i): Kind => {
    const off = (d: number): P => [(s.a[0] + s.b[0]) / 2 + s.nx * d, (s.a[1] + s.b[1]) / 2 + s.nz * d];
    if (others.some((o) => o !== flat && contains(o.ring, ...off(0.5)))) return 'party';
    if (yard && contains(yard.ring, ...off(0.4))) return 'rear';
    if (court && contains(court, ...off(1.5))) return 'rear';
    if (back && dot([s.nx, s.nz], back) > 0.9) return 'gable';
    const [before, after] = [turn(sides[(i + n - 1) % n]!, s), turn(s, sides[(i + 1) % n]!)].map(Math.abs) as [number, number];
    if (s.length > 3.4 && s.length < 11.5 && before > 0.5 && before < 1.1 && after > 0.5 && after < 1.1) return 'corner';
    return s.length > 24 ? 'ribbon' : s.length > 3.4 ? 'punched' : 'nook';
  });
  const front = (i: number): boolean => ['ribbon', 'punched', 'corner', 'nook'].includes(kinds[i]!);
  // Sides that turn only a little from one to the next are one wall.
  const joins = (i: number): boolean => {
    const j = (i + 1) % n;
    return Math.abs(turn(sides[i]!, sides[j]!)) < 0.42 && (front(i) ? front(j) : kinds[i] === kinds[j]);
  };
  let start = 0;
  while (start < n && joins((start + n - 1) % n)) start++;
  const groups: number[][] = [];
  for (let k = 0; k < n; k++) {
    const i = (start + k) % n;
    if (k && joins((i + n - 1) % n)) groups.at(-1)!.push(i);
    else groups.push([i]);
  }
  const kindOf = (g: number[]): Kind => {
    const long = g.reduce((sum, i) => sum + sides[i]!.length, 0);
    return g.length === 1 || !front(g[0]!) ? kinds[g[0]!]! : long > 3.4 ? 'ribbon' : 'nook';
  };
  /** A rounded joint between two walls, given to the one that isn't the corner bay. */
  const rounded = (g: number[], h: number[]): boolean => (kindOf(g) === 'corner') !== (kindOf(h) === 'corner') && front(g[0]!) && front(h[0]!);
  const walls = groups.map((g, k): Wall => {
    const kind = kindOf(g);
    const [before, after] = [groups[(k + groups.length - 1) % groups.length]!, groups[(k + 1) % groups.length]!];
    const points = [sides[g[0]!]!.a, ...g.map((i) => sides[i]!.b)];
    const arc = (p: Side, q: Side): Ring => {
      const angle = Math.abs(turn(p, q));
      const t = Math.min(ROUND * Math.tan(angle / 2), p.length * 0.3, q.length * 0.3);
      const v = p.b;
      const [a, c]: [P, P] = [[v[0] - p.nz * t, v[1] + p.nx * t], [v[0] + q.nz * t, v[1] - q.nx * t]];
      return [0, 0.25, 0.5, 0.75, 1].map((s): P => [0, 1].map((d) => (1 - s) ** 2 * a[d]! + 2 * s * (1 - s) * v[d]! + s * s * c[d]!) as P);
    };
    let [head, tail] = [0, 0];
    if (rounded(before, g)) {
      const bend = arc(sides[before.at(-1)!]!, sides[g[0]!]!);
      points.splice(0, 1, ...(kind === 'corner' ? [bend.at(-1)!] : bend));
      if (kind !== 'corner') head = 1;
    }
    if (rounded(g, after)) {
      const bend = arc(sides[g.at(-1)!]!, sides[after[0]!]!);
      points.splice(-1, 1, ...(kind === 'corner' ? [bend[0]!] : bend));
      if (kind !== 'corner') tail = 1;
    }
    const line = new Line(points);
    return { kind, line, from: head ? line.along[4]! : 0, to: tail ? line.along.at(-5)! : line.length };
  });
  return { upper: walls.flatMap(({ line }) => line.points.slice(0, -1)), walls, yard };
}
