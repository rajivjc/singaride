/**
 * Paint at Sentosa and HarbourFront that LTA's survey leaves out. Read from street photos by eye, so
 * every place is within a metre or two: on the junction at Palawan Beach Walk the zebra crossings with
 * yellow chequers, arrows, the lines of the island's three arms and the marked triangle between the
 * lanes, and the parking places behind HarbourFront station and beside Seah Im Road.
 */
import { GROUND, type Point } from './road.ts';
import { Path } from './line.ts';
import type { Survey } from './survey.ts';

/** From metres east and north on the national grid to world metres. */
const at = ([e, n]: readonly [number, number]): Point => [e - 29952, 29952 - n];

const LINES: [code: string, ...points: [number, number][]][] = [
  // The marked triangle where Tanjong Beach Walk meets the round island.
  ['U', [27069.2, 25531.4], [27074, 25535], [27077, 25531], [27078.6, 25524.6], [27069.2, 25531.4]],
  ['U', [27072.2, 25533.6], [27074.6, 25527.6]],
  ['U', [27075.4, 25533.2], [27077, 25525.8]],
  // Yellow box for the bus beside the shelter.
  ['S', [27054.9, 25534.7], [27057.4, 25537], [27068.6, 25528.1], [27067, 25525.6]],
  // Give way at each arm of the island.
  ['D1', [27050.2, 25550.8], [27049.6, 25542.6]],
  ['D1', [27066.2, 25561.8], [27069.2, 25556.2]],
  ['D1', [27074.6, 25536], [27077.2, 25538.6]],
  // The middle of the roads that lead away.
  ['C', [27084, 25564.6], [27092.6, 25571.4], [27106, 25582.2]],
  ['C', [27083.4, 25514.6], [27092, 25502.4]],
  ['C', [27031, 25554.4], [27012, 25566]],
];

const ARROWS: [code: string, bearing: number, e: number, n: number][] = [
  ['C', 305, 27060.4, 25533.9],
  ['A', 238, 27073.6, 25564.4],
  ['D', 52, 27079, 25559.4],
];

/** Both ends of a crossing, and on which sides of it the yellow chequers lie. */
const ZEBRAS: { a: [number, number]; b: [number, number]; chequers: (-1 | 1)[]; stop?: boolean }[] = [
  { a: [27040.8, 25545.3], b: [27045.2, 25550.7], chequers: [1], stop: true },
  { a: [27077, 25517.2], b: [27088.4, 25523], chequers: [-1, 1] },
];
/** Half the depth of a zebra, and the size of a square beside it. */
const DEEP = 1.5;
const SQUARE = 0.5;

/** Rows of parking places by the middles of the first and the last, and how many metres long each place is. */
const PARKING: { from: [number, number]; to: [number, number] }[] = [
  { from: [26512, 27648], to: [26574.5, 27645.4] },
  { from: [26549, 27651.6], to: [26574, 27652.5] },
  { from: [26524, 27660.7], to: [26574, 27662.4] },
  { from: [26583, 27662.7], to: [26603, 27663.3] },
  { from: [26524, 27668.3], to: [26574, 27668.3] },
  { from: [26583, 27668.3], to: [26603, 27668.3] },
  { from: [26524, 27678.2], to: [26574, 27678.2] },
  { from: [26524, 27684.5], to: [26574, 27684.5] },
  { from: [26552, 27694.6], to: [26604.5, 27694.6] },
  { from: [26271.3, 27821.4], to: [26324.3, 27787.9] },
  { from: [26289.6, 27824.2], to: [26346.6, 27788.1] },
];
const PLACE = { wide: 2.5, long: 4.8 };

/** Adds to the survey what stands here. */
export function sentosaPaint(survey: Survey): void {
  for (const [code, ...points] of LINES) survey.lines.push({ code, level: GROUND, path: new Path(points.map(at)) });
  for (const [code, bearing, e, n] of ARROWS) survey.arrows.push({ code, bearing, level: GROUND, at: at([e, n]) });
  for (const { a, b, chequers, stop } of ZEBRAS) {
    const [p, q] = [at(a), at(b)];
    survey.crossings.push({ signal: false, a: p, b: q });
    const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const way: Point = [(q[0] - p[0]) / long, (q[1] - p[1]) / long];
    const spot = (d: number, o: number): Point => [p[0] + way[0] * d - way[1] * o, p[1] + way[1] * d + way[0] * o];
    for (const side of chequers) {
      for (const row of [0, 1]) for (let d = row; d + 1 <= long; d += 2) {
        const o = side * (DEEP + 0.35 + (row + 0.5) * SQUARE);
        survey.lines.push({ code: 'YELLOW SQUARE', level: GROUND, path: new Path([spot(d, o), spot(d + 1, o)]) });
      }
    }
    if (stop) survey.lines.push({ code: 'M', level: GROUND, path: new Path([spot(0.3, DEEP + 2), spot(long - 0.3, DEEP + 2)]) });
  }
  for (const { from, to } of PARKING) {
    const [p, q] = [at(from), at(to)];
    const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const way: Point = [(q[0] - p[0]) / long, (q[1] - p[1]) / long];
    const n = Math.round(long / PLACE.wide) + 1;
    for (let i = 0; i <= n; i++) {
      const d = (i - 0.5) * PLACE.wide;
      const end = (o: number): Point => [p[0] + way[0] * d - way[1] * o, p[1] + way[1] * d + way[0] * o];
      survey.lines.push({ code: 'T', level: GROUND, path: new Path([end(-PLACE.long / 2), end(PLACE.long / 2)]) });
    }
  }
}
