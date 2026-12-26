/** When each monorail train is where. Knows nothing about drawing. */
import { STOPS, north, south, type Line } from './course.ts';

/** Metres a second at full speed, and how fast it gets there. */
const TOP = 11;
const GAIN = 0.75;
const WAIT = 22;

/** Seconds from one stop to the next. */
function driving(metres: number): number {
  const reach = (TOP * TOP) / GAIN;
  return metres > reach ? metres / TOP + TOP / GAIN : 2 * Math.sqrt(metres / GAIN);
}

/** Metres covered after t seconds of a run between two stops. */
function covered(metres: number, t: number): number {
  const whole = driving(metres);
  if (t >= whole) return metres;
  const ramp = Math.min(TOP / GAIN, whole / 2);
  if (t < ramp) return (GAIN * t * t) / 2;
  if (t > whole - ramp) return metres - (GAIN * (whole - t) ** 2) / 2;
  return (GAIN * ramp * ramp) / 2 + GAIN * ramp * (t - ramp);
}

interface Run { line: Line; from: number; to: number; start: number; end: number }
const runs: Run[] = [];
let clock = 0;
for (const [line, stops] of [[north, STOPS.north], [south, STOPS.south]] as const) {
  for (let i = 0; i + 1 < stops.length; i++) {
    clock += WAIT;
    const [from, to] = [stops[i]!, stops[i + 1]!];
    runs.push({ line, from, to, start: clock, end: (clock += driving(to - from)) });
  }
}
/** Seconds for a train to go to the mall and back to the beach. */
export const ROUND = clock;

export interface Place {
  line: Line;
  /** Metres along the line, middle of the train. */
  s: number;
  /** While a train changes over from one line to the other at the end: the share of the way it has moved across. */
  over: number;
  next: Line;
  /** Where on the other line it will be. */
  t: number;
}

const place: Place = { line: north, s: 0, over: 0, next: north, t: 0 };

/** Where a train is at a time. The same object is filled in again at each call. */
export function placeAt(time: number): Place {
  const t = ((time % ROUND) + ROUND) % ROUND;
  const i = runs.findIndex((r) => t < r.end);
  const run = runs[i]!;
  if (t >= run.start) {
    place.line = place.next = run.line;
    place.s = place.t = run.from + covered(run.to - run.from, t - run.start);
    place.over = 0;
    return place;
  }
  const before = runs[(i + runs.length - 1) % runs.length]!;
  place.line = before.line;
  place.s = before.to;
  place.next = run.line;
  place.t = run.from;
  place.over = before.line === run.line ? 0 : 1 - (run.start - t) / WAIT;
  return place;
}
