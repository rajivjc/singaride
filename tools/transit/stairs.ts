/**
 * Stairs from a deck down to the ground. They are ridden as a slope through the
 * noses of the steps. Used by bridges, and by stations for the way down to the trains.
 */
import { mix, paint, range, type Paint, type V3 } from '../../src/modules/river/pen.ts';
import type { P } from './ground.ts';
import type { Scene } from './scene.ts';

const STEP = 0.155;
/** Steepest slope with a landing half way. Shorter stairs go without one. */
const EASY = 0.6;
const LANDING = 1.3;
/** Thickness of a flight, straight down. */
const THICK = 0.34;
const HEADROOM = 2.05;
/** Walls under the stairs end this far below the steps, or they catch the front of a bike that climbs. */
const UNDER = THICK + 0.5;

const CONCRETE = paint('#a8a49a', 'plaster');
const SOLE = paint('#8f8b82', 'plaster');
const TREAD = paint('#9d998f', 'plaster');
const RISER = paint('#87837a', 'plaster');
const NOSE = paint('#d3a521');
export const RAIL = paint('#6f7a78', 'metal');

/** A flight, or a landing when both ends are at the same height. Points are on the middle line. */
export interface Part {
  a: P;
  b: P;
  ya: number;
  yb: number;
  width: number;
  /** Sides of a landing that lead on, as unit directions. The rest get a railing. */
  open: P[];
}

const add = (p: P, d: P, s: number): P => [p[0] + d[0] * s, p[1] + d[1] * s];
const heading = (a: P, b: P): P => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
};
const length = (a: P, b: P): number => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** Splits a path from the top into flights and landings. */
export function parts(path: P[], width: number, top: number, bottom: number): Part[] {
  const legs = path.slice(1).map((q, i) => {
    const p = path[i]!;
    const d = heading(p, q);
    const from = i > 0 ? add(p, d, width / 2) : p;
    const to = i + 2 < path.length ? add(q, d, -width / 2) : q;
    return { d, from, to, run: Math.max(0, length(p, q) - (i > 0 ? width / 2 : 0) - (i + 2 < path.length ? width / 2 : 0)) };
  });
  const flights = legs.filter((l) => l.run > 0.6);
  let run = flights.reduce((s, l) => s + l.run, 0);
  const drop = top - bottom;
  // A single long flight gets a landing half way, as the building code asks.
  const single = flights.length === 1 && drop / (run - LANDING) <= EASY && drop > 2.5;
  if (single) run -= LANDING;
  const out: Part[] = [];
  let y = top;
  const fly = (a: P, b: P): void => {
    const yb = y - (length(a, b) / run) * drop;
    out.push({ a, b, ya: y, yb, width, open: [] });
    y = yb;
  };
  legs.forEach((leg, i) => {
    const back: P = [-leg.d[0], -leg.d[1]];
    if (leg.run > 0.6) {
      if (single) {
        const half = (leg.run - LANDING) / 2;
        const [m, n] = [add(leg.from, leg.d, half), add(leg.from, leg.d, half + LANDING)];
        fly(leg.from, m);
        out.push({ a: m, b: n, ya: y, yb: y, width, open: [leg.d, back] });
        fly(n, leg.to);
      } else fly(leg.from, leg.to);
    } else if (leg.run > 0.01) out.push({ a: leg.from, b: leg.to, ya: y, yb: y, width, open: [leg.d, back] });
    const next = legs[i + 1];
    if (next) {
      const corner = path[i + 1]!;
      out.push({ a: add(corner, leg.d, -width / 2), b: add(corner, leg.d, width / 2), ya: y, yb: y, width, open: [back, next.d] });
    }
  });
  return out;
}

/** A ramp that follows a path at one even slope. */
export function slopes(path: P[], width: number, top: number, bottom: number): Part[] {
  const run = path.slice(1).reduce((s, q, i) => s + length(path[i]!, q), 0);
  let y = top;
  return path.slice(1).map((q, i) => {
    const p = path[i]!;
    const [ya, yb] = [y, y - (length(p, q) / run) * (top - bottom)];
    y = yb;
    // A little longer at the bends, so that no gap opens on the outside.
    const d = heading(p, q);
    const more = i + 2 < path.length ? 0.15 : 0;
    return { a: p, b: add(q, d, more), ya, yb: yb - (more / run) * (top - bottom), width, open: [] };
  });
}

const lift = (p: P, y: number): V3 => [p[0], y, p[1]];
const right = (d: P): P => [-d[1], d[0]];

interface Look { tread?: Paint; side?: Paint; sole?: Paint | null; surface?: string; railings?: boolean; /** Off for a ramp. */ steps?: boolean }

/** Draws the parts, with railings, and lets the bike ride them. `ground` is the height at the foot. */
export function drawStairs(scene: Scene, list: Part[], ground: (x: number, z: number) => number, look: Look = {}): void {
  const { far, near } = scene;
  const { tread = TREAD, side = CONCRETE, sole = SOLE, surface = 'plaza', railings = true, steps = true } = look;
  for (const part of list) {
    const { a, b, ya, yb, width } = part;
    const d = heading(a, b);
    const r = right(d);
    const run = length(a, b);
    const half = width / 2;
    const at = (s: number, across: number, up: number): V3 => {
      const p = add(add(a, d, s), r, across);
      return [p[0], mix(ya, yb, s / run) + up, p[1]];
    };
    const flight = ya - yb > 0.01;
    scene.ride(surface, [at(0, -half, 0), at(run, -half, 0), at(run, half, 0), at(0, half, 0)]);
    // The slope behind the steps, or the landing itself.
    const sunk = flight && steps ? -STEP : 0;
    far.face([at(0, -half, sunk), at(run, -half, sunk), at(run, half, sunk), at(0, half, sunk)], tread, at(run / 2, 0, -1));
    if (sole) far.face([at(0, -half, -THICK), at(run, -half, -THICK), at(run, half, -THICK), at(0, half, -THICK)], sole, at(run / 2, 0, 1));
    if (flight && steps) {
      const n = Math.max(1, Math.round((ya - yb) / STEP));
      const rise = (ya - yb) / n;
      const go = run / n;
      const w = half - 0.1;
      range(n).forEach((i) => {
        // Each tread is level with the slope at its front edge, the lower end.
        const y = ya - rise * (i + 1);
        const [s0, s1] = [go * i, go * (i + 1)];
        const c = (s: number, across: number, h: number): V3 => {
          const p = add(add(a, d, s), r, across);
          return [p[0], h, p[1]];
        };
        const under = c((s0 + s1) / 2, 0, y - 1);
        near.face([c(s0, -w, y), c(s1 - 0.05, -w, y), c(s1 - 0.05, w, y), c(s0, w, y)], tread, under);
        near.face([c(s1 - 0.05, -w, y), c(s1, -w, y), c(s1, w, y), c(s1 - 0.05, w, y)], NOSE, under);
        near.face([c(s1, -w, y - rise), c(s1, w, y - rise), c(s1, w, y), c(s1, -w, y)], RISER, c(s0, 0, y));
      });
    }

    // Everything below head height is closed in, so nobody rides into the underside.
    const clear = (s: number): number => at(s, 0, -THICK)[1] - ground(at(s, 0, 0)[0], at(s, 0, 0)[2]);
    let low = run;
    if (clear(0) > HEADROOM && clear(run) > HEADROOM) low = Infinity;
    else if (clear(0) <= HEADROOM) low = 0;
    else {
      let [p, q] = [0, run];
      for (let k = 0; k < 12; k++) {
        const m = (p + q) / 2;
        if (clear(m) > HEADROOM) p = m;
        else q = m;
      }
      low = p;
    }
    const sides: { from: (s: number, up: number) => V3; along: boolean; shut: boolean; long: number }[] = [
      { from: (s, up) => at(s, -half, up), along: true, long: run, shut: !part.open.some((o) => o[0] * -r[0] + o[1] * -r[1] > 0.7) },
      { from: (s, up) => at(s, half, up), along: true, long: run, shut: !part.open.some((o) => o[0] * r[0] + o[1] * r[1] > 0.7) },
    ];
    if (!flight) {
      const cross = (s: number) => (t: number, up: number): V3 => at(s, t - half, up);
      sides.push({ from: cross(0), along: false, long: width, shut: !part.open.some((o) => o[0] * d[0] + o[1] * d[1] < -0.7) });
      sides.push({ from: cross(run), along: false, long: width, shut: !part.open.some((o) => o[0] * d[0] + o[1] * d[1] > 0.7) });
    }
    for (const { from, along, long, shut } of sides) {
      const middle = at(run / 2, 0, 0);
      if (!shut) {
        // Under a landing's way on, the drop below the next flight is still a wall when it is low.
        if (low === 0) scene.wall([from(0, 0)[0], from(0, 0)[2]], [from(long, 0)[0], from(long, 0)[2]], from(0, -4)[1], from(0, -UNDER)[1]);
        continue;
      }
      far.face([from(0, -THICK), from(long, -THICK), from(long, 0.12), from(0, 0.12)], side, middle);
      const inner = (s: number, up: number): V3 => {
        const p = from(s, up);
        const e = along ? r : d;
        const sign = Math.sign((middle[0] - p[0]) * e[0] + (middle[2] - p[2]) * e[1]) || 1;
        return [p[0] + e[0] * sign * 0.1, p[1], p[2] + e[1] * sign * 0.1];
      };
      far.face([from(0, 0.12), from(long, 0.12), inner(long, 0.12), inner(0, 0.12)], side, middle);
      near.face([inner(0, -STEP), inner(long, -STEP), inner(long, 0.12), inner(0, 0.12)], side, from(long / 2, 0));
      if (railings) {
        scene.railing(from(0, 0.1), from(long, 0.1), 1.0);
        far.bar(from(0, 1.12), from(long, 1.12), 0.06, 0.05, RAIL, true);
        const posts = Math.max(1, Math.round(long / 1.8));
        for (let i = 0; i <= posts; i++) {
          const s = Math.min(long - 0.03, Math.max(0.03, (long * i) / posts));
          near.bar(from(s, 0.1), from(s, 1.1), 0.05, 0.05, RAIL);
        }
        // A second rail for the hand, inside.
        if (along && flight) near.tube([inner(0, 0.92), inner(long, 0.92)], 0.022, 6, RAIL);
      }
      // Walls that stop the bike follow the slope in short pieces, down to the ground where it is closed in.
      const pieces = Math.max(1, Math.ceil(flight ? long / 1.1 : 1));
      for (let i = 0; i < pieces; i++) {
        const [s0, s1] = [(long * i) / pieces, (long * (i + 1)) / pieces];
        const [p, q] = [from(s0, 0), from(s1, 0)];
        const closed = along ? s1 > low : low === 0;
        const bottom = closed ? ground(p[0], p[2]) - 0.5 : Math.min(p[1], q[1]) - THICK;
        scene.wall([p[0], p[2]], [q[0], q[2]], bottom, Math.max(p[1], q[1]) + 1.2);
      }
      const start = along ? low : low === 0 ? 0 : Infinity;
      if (start < long) {
        const [p, q] = [from(start, -THICK), from(long, -THICK)];
        const foot = (v: V3): V3 => [v[0], Math.min(v[1], ground(v[0], v[2]) - 0.1), v[2]];
        far.face([foot(p), foot(q), q, p], side, middle);
      }
    }
    // The back of the closed-in part.
    if (low < run) {
      const [p, q] = [at(low, -half, -THICK), at(low, half, -THICK)];
      const y = ground(p[0], p[2]);
      if (p[1] > y + 0.1) {
        far.face([[p[0], y - 0.1, p[2]], [q[0], y - 0.1, q[2]], q, p], side, at(low + 0.5, 0, -THICK - 0.5));
        scene.wall([p[0], p[2]], [q[0], q[2]], y - 0.5, at(low, 0, -UNDER)[1]);
      }
    }
    // A prop under a landing that hangs free.
    if (!flight && low === Infinity && run > 1) {
      // In the middle, or to one side when a path runs under it.
      const spots = [0, half - 0.35, 0.35 - half].map((across) => at(run / 2, across, 0));
      const [x, , z] = spots.find((p) => scene.ground.toPath(p[0], p[2]) > -0.4) ?? spots.reduce((p, q) => (scene.ground.toPath(p[0], p[2]) > scene.ground.toPath(q[0], q[2]) ? p : q));
      const y = ground(x, z);
      far.turned(x, z, [[0.2, y - 0.1], [0.2, ya - THICK]], 10, side);
      scene.post(x, z, 0.24, y - 0.5, ya - THICK);
    }
  }
}

export { add, heading, length, lift, right };
