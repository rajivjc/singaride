export interface Pose {
  /** Metres from the ground to its middle. */
  lift: number;
  /** Radians round the upright. */
  turn: number;
  /** 0 standing on a corner, like the diamond on the small map. 1 lying flat and square, with its face up. */
  flat: number;
}

/** Metres along one side. */
export const SIDE = 0.78;
/** Of one side. */
export const THICK = 0.07;
/** Seconds from standing to lying in the ground. */
export const SETTLE = 1.1;

const STANDS = 1.3;
/** Its face ends up this far above the ground, so that the two don't flicker. */
const PROUD = 0.014;
const LIES = PROUD - (THICK * SIDE) / 2;
/** How far it sways to either side of facing the rider. Never edge-on, or nobody would see it. */
const SWAY = 0.6;

/** Waiting to be found. `facing` turns it to the rider. `phase` keeps tiles in sight of each other from moving together. */
export function standing(seconds: number, phase: number, facing: number, out: Pose): Pose {
  out.lift = STANDS + 0.05 * Math.sin(seconds * 1.7 + phase);
  out.turn = facing + SWAY * Math.sin(seconds * 1.1 + phase);
  out.flat = 0;
  return out;
}

/** From `from` to lying in line with the path. `along` runs from 0 to 1. */
export function settling(from: Pose, rest: number, along: number, out: Pose): Pose {
  const t = Math.min(1, Math.max(0, along));
  const ease = t * t * (3 - 2 * t);
  // Up a little, and then down. It lands softly.
  out.lift = from.lift + (LIES - from.lift) * ease + 0.3 * Math.sin(Math.PI * t) * (1 - t);
  // It looks the same every quarter turn, so it goes to the next one that lines up.
  const quarter = Math.PI / 2;
  const goal = rest + Math.ceil((from.turn + quarter - rest) / quarter) * quarter;
  out.turn = from.turn + (goal - from.turn) * ease;
  out.flat = ease;
  return out;
}
