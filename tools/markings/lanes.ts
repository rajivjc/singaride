/** Works out where the lanes are from the lines between them, to know where wheels run. */
import type { PaintedLine } from './survey.ts';
import { Path } from './line.ts';
import type { Point } from './road.ts';

export interface Lane {
  level: number;
  width: number;
  path: Path;
}

const CELL = 8;
const STEP = 4;
const NARROWEST = 2.5;
const WIDEST = 4.6;
/** Distance from the middle of a lane to where the wheels on each side run. */
export const TRACK = 0.8;

/** Lines that run along a road. A lane has one of these on each side. */
const ALONG = new Set(['A', 'A1', 'A2', 'A6', 'B', 'B1', 'B2', 'C', 'C1', 'E', 'F', 'G', 'H', 'I', 'J', 'L', 'M', 'O', 'P', 'Q', 'R']);
/** Those with a lane on both sides. The rest are at the edge of the road. */
const BETWEEN = new Set(['B', 'B1', 'B2', 'C', 'E', 'F', 'H', 'A1', 'L', 'A6', 'Q']);

interface Piece {
  a: Point;
  b: Point;
  way: Point;
  long: number;
  line: PaintedLine;
}

class Cells<T> {
  private readonly cells = new Map<string, T[]>();
  put(x: number, z: number, item: T): void {
    const key = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
    const cell = this.cells.get(key);
    if (cell) cell.push(item);
    else this.cells.set(key, [item]);
  }
  *near(x: number, z: number): Generator<T> {
    const i = Math.floor(x / CELL);
    const j = Math.floor(z / CELL);
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) yield* this.cells.get(`${i + di},${j + dj}`) ?? [];
  }
}

function pieces(lines: PaintedLine[]): Cells<Piece> {
  const cells = new Cells<Piece>();
  for (const line of lines) {
    if (!ALONG.has(line.code) || line.path.length < 5) continue;
    const { points } = line.path;
    for (let i = 1; i < points.length; i++) {
      const [a, b] = [points[i - 1]!, points[i]!];
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const n = Math.ceil(long / CELL);
      const way: Point = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n;
        const p: Piece = {
          line, way, long: long / n,
          a: [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n],
          b: [a[0] + ((b[0] - a[0]) * (k + 1)) / n, a[1] + ((b[1] - a[1]) * (k + 1)) / n],
        };
        cells.put(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, p);
      }
    }
  }
  return cells;
}

/** The nearest line running the same way, `out` being the direction to look in. */
function across(cells: Cells<Piece>, from: Point, way: Point, out: Point, line: PaintedLine): { gap: number; line: PaintedLine } | null {
  let best: { gap: number; line: PaintedLine } | null = null;
  for (const p of cells.near(from[0], from[1])) {
    if (p.line === line || p.line.level !== line.level) continue;
    if (Math.abs(p.way[0] * way[0] + p.way[1] * way[1]) < 0.985) continue;
    const dx = from[0] - p.a[0];
    const dz = from[1] - p.a[1];
    const along = dx * p.way[0] + dz * p.way[1];
    if (along < -0.2 || along > p.long + 0.2) continue;
    const gap = (p.a[0] + p.way[0] * along - from[0]) * out[0] + (p.a[1] + p.way[1] * along - from[1]) * out[1];
    if (gap > 0.6 && gap < WIDEST && (!best || gap < best.gap)) best = { gap, line: p.line };
  }
  return best && best.gap >= NARROWEST ? best : null;
}

/** A lane may be picked up again this far on, where its lines have a gap. */
const GAP = 12;
/** Past its last line, a lane goes on this far into the junction. */
const RUN_OUT = 7;
/** Bends smaller than this are left out of a lane. */
const WANDER = 0.2;

/** Joins lanes that carry on from each other, and lets the rest run out a little way. */
function join(lanes: Lane[]): Lane[] {
  const cells = new Cells<{ lane: number; last: boolean; at: Point; out: Point }>();
  const end = (lane: number, last: boolean) => {
    const { path } = lanes[lane]!;
    const { way } = path.spot(last ? path.length : 0);
    return { lane, last, at: path.points.at(last ? -1 : 0)!, out: last ? way : ([-way[0], -way[1]] as Point) };
  };
  const ends = lanes.flatMap((_, n) => [end(n, false), end(n, true)]);
  for (const e of ends) cells.put(e.at[0], e.at[1], e);
  const pairs: { gap: number; a: number; b: number }[] = [];
  for (const [n, e] of ends.entries()) {
    for (const o of cells.near(e.at[0], e.at[1])) {
      const m = o.lane * 2 + (o.last ? 1 : 0);
      if (m <= n || o.lane === e.lane || lanes[o.lane]!.level !== lanes[e.lane]!.level) continue;
      const [dx, dz] = [o.at[0] - e.at[0], o.at[1] - e.at[1]];
      const along = dx * e.out[0] + dz * e.out[1];
      const off = Math.abs(dx * e.out[1] - dz * e.out[0]);
      if (e.out[0] * o.out[0] + e.out[1] * o.out[1] < -0.96 && along > -0.5 && along < GAP && off < 0.35 + along * 0.06) pairs.push({ gap: Math.hypot(dx, dz), a: n, b: m });
    }
  }
  const next = new Map<number, number>();
  for (const { a, b } of pairs.sort((p, q) => p.gap - q.gap)) if (!next.has(a) && !next.has(b)) next.set(a, b).set(b, a);

  const out: Lane[] = [];
  const done = new Set<number>();
  // Chains from their free ends first. What is left after them goes round in rings.
  for (const first of [...ends.keys()].sort((a, b) => Number(next.has(a)) - Number(next.has(b)))) {
    if (done.has(first >> 1)) continue;
    const points: Point[] = [];
    let [sum, long] = [0, 0];
    let from: number | undefined = first;
    while (from !== undefined && !done.has(from >> 1)) {
      const { path, width } = lanes[from >> 1]!;
      done.add(from >> 1);
      points.push(...(from % 2 ? [...path.points].reverse() : path.points));
      sum += width * path.length;
      long += path.length;
      from = next.get(from ^ 1);
    }
    const on = (e: { at: Point; out: Point }): Point => [e.at[0] + e.out[0] * RUN_OUT, e.at[1] + e.out[1] * RUN_OUT];
    if (!next.has(first)) points.unshift(on(ends[first]!));
    const path = new Path(straighten(points));
    const { way } = path.spot(path.length);
    if (from === undefined) points.push(on({ at: points.at(-1)!, out: way }));
    out.push({ level: lanes[first >> 1]!.level, width: sum / long, path: new Path(from === undefined ? straighten(points) : points) });
  }
  return out;
}

/** Drops points that lie near the line between their neighbours. Drivers hold a straighter line than the paint does. */
function straighten(points: Point[]): Point[] {
  const [a, b] = [points[0]!, points.at(-1)!];
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  let [worst, at] = [WANDER, 0];
  points.forEach((p, i) => {
    const off = Math.abs((p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0])) / long;
    if (off > worst) [worst, at] = [off, i];
  });
  return at ? [...straighten(points.slice(0, at + 1)), ...straighten(points.slice(at)).slice(1)] : [a, b];
}

export function findLanes(lines: PaintedLine[]): Lane[] {
  const cells = pieces(lines);
  const lanes: Lane[] = [];
  const order = new Map(lines.map((line, n) => [line, n]));
  for (const line of lines) {
    if (!BETWEEN.has(line.code) || line.path.length < 8) continue;
    for (const side of [1, -1]) {
      let run: { point: Point; width: number }[] = [];
      const end = () => {
        if (run.length > 1) {
          const path = new Path(straighten(run.map((r) => r.point)));
          lanes.push({ path, level: line.level, width: run.reduce((s, r) => s + r.width, 0) / run.length });
        }
        run = [];
      };
      const n = Math.max(1, Math.round(line.path.length / STEP));
      for (let k = 0; k <= n; k++) {
        const { point, way } = line.path.spot((line.path.length * k) / n);
        const out: Point = [-way[1] * side, way[0] * side];
        const hit = across(cells, point, way, out, line);
        // Two such lines beside each other would both find this lane, so only one keeps it.
        const mine = hit && (!BETWEEN.has(hit.line.code) || hit.line.path.length < 8 || order.get(hit.line)! > order.get(line)!);
        if (hit && mine) run.push({ point: [point[0] + (out[0] * hit.gap) / 2, point[1] + (out[1] * hit.gap) / 2], width: hit.gap });
        else end();
      }
      end();
    }
  }
  return join(lanes);
}

/** Says how much wheels have rubbed the paint at a point: 1 in a wheel track, 0 away from one. */
export class Tracks {
  private readonly cells = new Cells<{ a: Point; way: Point; long: number; level: number }>();

  constructor(lanes: Lane[]) {
    for (const { path, level } of lanes) {
      for (let i = 1; i < path.points.length; i++) {
        const [a, b] = [path.points[i - 1]!, path.points[i]!];
        const whole = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const way: Point = [(b[0] - a[0]) / whole, (b[1] - a[1]) / whole];
        // In pieces no longer than a cell, so that looking in the cells around a point finds them all.
        const n = Math.ceil(whole / CELL);
        const long = whole / n;
        for (let k = 0; k < n; k++) {
          const start: Point = [a[0] + way[0] * long * k, a[1] + way[1] * long * k];
          this.cells.put(start[0] + (way[0] * long) / 2, start[1] + (way[1] * long) / 2, { a: start, long, level, way });
        }
      }
    }
  }

  /** Degrees clockwise from north of the lane around a point, whichever way its traffic goes. */
  bearing([x, z]: Point, level: number): number | null {
    let best: Point | null = null;
    let near = 2;
    for (const p of this.cells.near(x, z)) {
      const along = (x - p.a[0]) * p.way[0] + (z - p.a[1]) * p.way[1];
      const off = Math.abs((x - p.a[0]) * p.way[1] - (z - p.a[1]) * p.way[0]);
      if (p.level === level && along > -4 && along < p.long + 4 && off < near) [near, best] = [off, p.way];
    }
    return best && (Math.atan2(best[0], -best[1]) * 180) / Math.PI;
  }

  /** `reach` is how far past the end of a lane still counts. Drivers keep straight over a stop line. */
  at(x: number, z: number, level: number, reach = 7): number {
    let near = Infinity;
    for (const p of this.cells.near(x, z)) {
      if (p.level !== level) continue;
      const along = (x - p.a[0]) * p.way[0] + (z - p.a[1]) * p.way[1];
      if (along < -reach || along > p.long + reach) continue;
      const off = Math.abs((x - p.a[0]) * p.way[1] - (z - p.a[1]) * p.way[0]);
      if (off < 2) near = Math.min(near, Math.abs(off - TRACK));
    }
    return Math.exp(-((near / 0.32) ** 2));
  }
}
