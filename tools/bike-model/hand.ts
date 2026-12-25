import { type Matrix4, Vector3 } from 'three';
import { GRIP_RADIUS, GRIP_SWEEP, restPose, WRIST } from '../../src/modules/bike/rig.ts';
import { F } from './finishes.ts';
import type { Finish, Part } from './part.ts';
import {
  cone, ellipsoid, grow, halfSpace, keep, noise, smax, smin, smoothstep, sphere, union, type P3, type Sdf,
} from './sdf.ts';

/**
 * A right hand wrapped around the grip, in the grip's frame: x runs out along
 * the bar, -z is forwards, and the thumb is on the -x side.
 */

/** A point around the bar, in degrees from straight up towards the front. */
const around = (x: number, radius: number, degrees: number): P3 => {
  const a = (degrees * Math.PI) / 180;
  return [x, Math.cos(a) * radius, -Math.sin(a) * radius];
};
const between = (a: P3, b: P3, t: number): P3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const minus = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

interface Finger {
  joints: [P3, P3, P3, P3];
  radius: number;
}

const FINGERS: Finger[] = [
  { x: -0.0315, lean: 0.0015, size: 0.97, radius: 0.0089, start: 4 },
  { x: -0.0105, lean: 0.0006, size: 1.04, radius: 0.0092, start: 0 },
  { x: 0.0105, lean: -0.0006, size: 1.0, radius: 0.0088, start: 4 },
  { x: 0.0295, lean: -0.0022, size: 0.86, radius: 0.0078, start: 14 },
].map(({ x, lean, size, radius, start }) => {
  const hold = GRIP_RADIUS + radius;
  return {
    radius,
    joints: [
      around(x, hold + 0.0088, start),
      around(x + lean, hold + 0.0062, start + 72 * size),
      around(x + lean * 1.6, hold + 0.0012, start + 72 * size + 54 * size),
      around(x + lean * 2, hold - 0.0008, start + 72 * size + 54 * size + 42 * size),
    ],
  };
});

const THUMB: [P3, P3, P3, P3] = [[-0.02, 0.026, 0.066], [-0.043, 0.0245, 0.034], [-0.0475, -0.004, 0.0275], [-0.043, -0.0235, 0.008]];
const wristAt: P3 = [WRIST.x, WRIST.y, WRIST.z];
/** From the wrist up the forearm. The hand is bent back a little, so the cuff has to turn with the arm. */
const armward: P3 = (() => {
  const { elbow, wrist } = restPose(1);
  const { x, y, z } = elbow.sub(wrist).normalize().applyAxisAngle(new Vector3(0, 1, 0), GRIP_SWEEP);
  return [x, y, z];
})();
/** How far the glove reaches past the wrist joint. */
export const CUFF_LENGTH = 0.03;
const upTheArm = (metres: number): P3 => [wristAt[0] + armward[0] * metres, wristAt[1] + armward[1] * metres, wristAt[2] + armward[2] * metres];

const skeleton: Sdf = (() => {
  const palm = FINGERS.map(({ joints }, i) =>
    cone([WRIST.x + (i - 1.5) * 0.0105, 0.034, 0.078], [joints[0][0], joints[0][1] - 0.0015, joints[0][2]], 0.0115, 0.0098));
  const back = union(0.012, ...palm);
  const heel = union(
    0.014,
    ellipsoid([-0.018, 0.0225, 0.046], [0.018, 0.014, 0.026]),
    ellipsoid([0.024, 0.0235, 0.046], [0.014, 0.0125, 0.028]),
  );
  const wrist = union(0.01, ellipsoid(wristAt, [0.0275, 0.0195, 0.026]), cone(wristAt, upTheArm(0.045), 0.0215, 0.0322));
  const knuckles = FINGERS.map(({ joints, radius }) => sphere([joints[0][0], joints[0][1] + 0.0008, joints[0][2] + 0.001], radius + 0.0004));
  const fingers = FINGERS.map(({ joints: [a, b, c, d], radius: r }) => {
    const bones = [cone(a, b, r * 1.04, r * 0.94), cone(b, c, r * 0.95, r * 0.86), cone(c, d, r * 0.87, r * 0.76)];
    const joint = sphere(b, r * 1.02);
    return union(0.004, ...bones, joint);
  });
  const thumb = union(
    0.007,
    cone(THUMB[0], THUMB[1], 0.0125, 0.0112),
    cone(THUMB[1], THUMB[2], 0.0112, 0.0102),
    cone(THUMB[2], THUMB[3], 0.0104, 0.0084),
  );
  const web = cone([-0.022, 0.031, 0.03], [-0.038, 0.026, 0.038], 0.009, 0.008);
  return (x, y, z) => {
    let d = smin(back(x, y, z), heel(x, y, z), 0.014);
    d = smin(d, wrist(x, y, z), 0.022);
    for (const k of knuckles) d = smin(d, k(x, y, z), 0.006);
    d = smin(d, web(x, y, z), 0.012);
    d = smin(d, thumb(x, y, z), 0.011);
    let f = Infinity;
    for (const finger of fingers) f = f === Infinity ? finger(x, y, z) : smin(f, finger(x, y, z), 0.0016);
    d = smin(d, f, 0.0055);
    return d;
  };
})();

const grip: Sdf = (_x, y, z) => Math.hypot(y, z) - GRIP_RADIUS;

/** Creases on the backs of the finger joints. */
const skin: Sdf = (x, y, z) => {
  let d = skeleton(x, y, z);
  for (const { joints: [a, b, c], radius } of FINGERS) {
    for (const [joint, from] of [[b, a], [c, b]] as const) {
      const near = Math.hypot(x - joint[0], y - joint[1], z - joint[2]);
      if (near > radius * 1.7) continue;
      const v = minus(joint, from);
      const n = Math.hypot(...v);
      const along = ((x - joint[0]) * v[0] + (y - joint[1]) * v[1] + (z - joint[2]) * v[2]) / n;
      const outside = Math.hypot(y, z) - (GRIP_RADIUS + radius);
      d += 0.0003 * smoothstep(0, 0.004, outside) * (0.5 + 0.5 * Math.cos(along * 3300)) * smoothstep(0.0042, 0.001, Math.abs(along));
    }
  }
  return Math.max(d, -(grip(x, y, z) - 0.0002));
};

const CUT_AT = 0.7;
/** Where each glove finger stops, and which way the finger points there. */
const ENDS = [
  ...FINGERS.map(({ joints: [a, b], radius }) => ({ at: between(a, b, CUT_AT), along: minus(b, a), radius: radius * 1.02 })),
  { at: between(THUMB[1], THUMB[2], 0.42), along: minus(THUMB[2], THUMB[1]), radius: 0.0112 },
];

/** Distance past the glove's edge: positive on bare fingers. Each end only counts near its own finger. */
const beyond: Sdf = (x, y, z) => {
  let d = -1;
  for (const [i, { at, along }] of ENDS.entries()) {
    const [px, py, pz] = [x - at[0], y - at[1], z - at[2]];
    const n = Math.hypot(...along);
    const past = (px * along[0] + py * along[1] + pz * along[2]) / n;
    const mine = i === 4
      ? x < -0.031 && z > 0.002 && y < 0.03
      : z < 0.004 && ENDS.slice(0, 4).every((other) => Math.abs(x - at[0]) <= Math.abs(x - other.at[0]));
    if (mine) d = Math.max(d, past);
  }
  // Under and around the bar only bare fingers are left.
  if (z < 0.0 && y < 0.0) d = Math.max(d, 0.004);
  return d;
};
const CUFF = halfSpace(upTheArm(CUFF_LENGTH), armward);

const glove: Sdf = (x, y, z) => {
  let d = skeleton(x, y, z) - 0.0017;
  if (d > 0.012) return d;
  // Loose cloth gathers a little across the back of the hand and at the wrist.
  d -= 0.0005 * noise(x * 90, y * 90, z * 160);
  d += 0.0005 * Math.sin(z * 900 + noise(x * 60, y * 60, 3) * 2) * smoothstep(0.07, 0.092, z);
  // Rolled hems.
  const past = beyond(x, y, z);
  d -= 0.0009 * Math.exp(-(((past + 0.0016) / 0.0013) ** 2));
  const cuff = CUFF(x, y, z);
  d -= 0.0011 * Math.exp(-(((cuff + 0.002) / 0.0018) ** 2));
  // Seams where the leather meets the cotton.
  d += 0.0007 * Math.exp(-((seam(x, y, z) / 0.0009) ** 2));
  d = smax(d, past, 0.001);
  d = smax(d, cuff, 0.001);
  return Math.max(d, -(grip(x, y, z) - 0.0002));
};

/** Negative on the back of the hand, where the crochet is; positive on leather. */
function seam(x: number, y: number, z: number): number {
  const edge = 0.034 - 0.003 * smoothstep(0.02, 0.06, z);
  const side = Math.abs(x - 0.002) - edge + 0.004 * smoothstep(0.03, -0.01, z);
  const front = -0.0035 - z + 0.0025 * Math.cos(x * 300);
  const wrist = z - 0.066;
  const under = 0.027 - y;
  return Math.max(side, front, wrist, under);
}

const strap: Sdf = (() => {
  const band: Sdf = (x, y, z) => Math.max(Math.abs(skeleton(x, y, z) - 0.0033) - 0.0011, Math.abs(z - 0.0815 - x * 0.05) - 0.0095);
  // The end of the strap lies over itself, ending in a round tab.
  const tab: Sdf = (x, y, z) => {
    const across = Math.abs(z - 0.0815 - x * 0.05) - 0.0085;
    const end = Math.hypot(Math.max(0, x - 0.004), Math.max(0, across + 0.0085)) - 0.0085;
    return Math.max(Math.abs(skeleton(x, y, z) - 0.0052) - 0.0011, across, x > 0.004 ? end : -0.024 - x, 0.03 - y);
  };
  return (x, y, z) => smin(band(x, y, z), tab(x, y, z), 0.0008);
})();

const gloveFinish = (x: number, y: number, z: number): Finish => {
  const s = seam(x, y, z);
  if (s < -0.0002) return F.crochet;
  return beyond(x, y, z) > -0.0032 || s < 0.0014 ? F.espressoDark : F.espresso;
};
const skinFinish = (x: number, y: number, z: number): Finish => {
  for (const { joints: [, b, c], radius } of FINGERS) {
    if (Math.min(Math.hypot(x - b[0], y - b[1], z - b[2]), Math.hypot(x - c[0], y - c[1], z - c[2])) < radius * 1.15) return F.skinWarm;
  }
  return F.skin;
};

export function addHand(part: Part, matrix: Matrix4): void {
  const bareWrist = keep(skin, halfSpace([0, 0, WRIST.z - 0.012], [0, 0, 1]), 0.001);
  part.sculpt(
    [{ shape: glove, paint: gloveFinish }, { shape: strap, paint: F.espresso }, { shape: bareWrist, paint: skinFinish }],
    [-0.066, -0.04, -0.046], [0.062, 0.086, 0.142], 0.0009, 26000, matrix,
  );
  // Two rows of thread along the leather on the back of the hand.
  const shell = grow(glove, 0.0001);
  const side = (sign: number): P3[] => [0, 0.012, 0.024, 0.036, 0.048, 0.06].map((z) => [0.002 + sign * (0.0375 - 0.003 * smoothstep(0.02, 0.06, z) - 0.004 * smoothstep(0.03, -0.01, z)), 0.046, z]);
  part.stitches(shell, side(1), F.thread, matrix);
  part.stitches(shell, side(-1), F.thread, matrix);
  part.stitches(shell, [-0.03, -0.018, -0.006, 0.006, 0.018, 0.03].map((x) => [x, 0.052, 0.0695]), F.thread, matrix);
  const over = grow(strap, 0.0001);
  part.stitches(over, [-0.016, -0.01, -0.004, 0.002].map((x) => [x, 0.064, 0.0755 + x * 0.05]), F.thread, matrix);
  part.stitches(over, [-0.016, -0.01, -0.004, 0.002].map((x) => [x, 0.064, 0.0875 + x * 0.05]), F.thread, matrix);
}

/** Leather grip with a ribbed palm rest, and a metal ring at each end. */
export function addGrip(part: Part, matrix: Matrix4): void {
  const half = 0.066;
  const body: Sdf = (x, y, z) => {
    const rest = 0.006 * smoothstep(0.0, 0.05, x) * smoothstep(-0.2, 1, z / GRIP_RADIUS);
    const ribs = 0.0004 * Math.cos(x * 1500) * smoothstep(half, half - 0.008, Math.abs(x));
    return smax(Math.hypot(y * (1 + rest * 25), z) - GRIP_RADIUS - rest + 0.0004 + ribs, Math.abs(x) - half, 0.002);
  };
  const ring = (at: number): Sdf => (x, y, z) => smax(Math.hypot(y, z) - GRIP_RADIUS - 0.0022, Math.abs(x - at) - 0.0045, 0.0015);
  const cap: Sdf = (x, y, z) => smax(Math.hypot(y, z) - GRIP_RADIUS - 0.001, Math.abs(x - half - 0.007) - 0.0025, 0.002);
  part.sculpt(
    [
      { shape: body, paint: F.tan },
      { shape: ring(-half - 0.003), paint: F.alloy },
      { shape: ring(half + 0.003), paint: F.alloy },
      { shape: cap, paint: F.black },
    ],
    [-0.08, -0.03, -0.03], [0.084, 0.03, 0.036], 0.0011, 6000, matrix,
  );
}
