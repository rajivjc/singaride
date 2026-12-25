import { Vector3 } from 'three';
import { TUNING } from './tuning.ts';

/**
 * Where things are on the bike and rider, shared by the sculptor in
 * tools/bike-model and the code that animates the result. Change a number here
 * and run `npm run bike:model`.
 *
 * Metres. The origin is where the rear tyre touches the ground, facing -z.
 */
export const WHEEL_RADIUS = TUNING.wheelRadius;
export const REAR_AXLE = new Vector3(0, WHEEL_RADIUS, 0);
export const FRONT_AXLE = new Vector3(0, WHEEL_RADIUS, -TUNING.wheelbase);
export const BOTTOM_BRACKET = new Vector3(0, 0.29, -0.43);
export const SEAT_CLUSTER = new Vector3(0, 0.76, -0.25);
export const SADDLE = new Vector3(0, 0.93, -0.19);
export const HEAD_TOP = new Vector3(0, 0.87, -0.81);
export const HEAD_BOTTOM = new Vector3(0, 0.74, -0.855);
export const STEERING_AXIS = HEAD_TOP.clone().sub(HEAD_BOTTOM).normalize();
export const CRANK_LENGTH = 0.17;
export const PEDAL_X = 0.135;

// Relative to HEAD_TOP, because they turn with the handlebar.
/** Middle of the right-hand grip. The left is its mirror image. */
export const GRIP = new Vector3(0.262, 0.172, 0.02);
/** Turns the grip's own x axis from straight out to swept back. */
export const GRIP_SWEEP = 0.3;
export const GRIP_RADIUS = 0.0165;
/** Wrist joint of the right hand, in the grip's frame. */
export const WRIST = new Vector3(0.006, 0.035, 0.088);
export const DISPLAY = { centre: new Vector3(0, 0.187, -0.012), radius: 0.036, tilt: 0.72 };
/** Where the drink bag hangs from the handlebar. */
export const HOOK = new Vector3(-0.08, 0.137, -0.047);

export const HIP = new Vector3(0.09, 0.98, -0.2);
export const SHOULDER = new Vector3(0.168, 1.425, -0.465);
export const SHOULDER_BLADE = new Vector3(0, 1.4, -0.42);
export const NECK = new Vector3(0, 1.485, -0.505);
export const HEAD = new Vector3(0, 1.618, -0.572);
export const THIGH = 0.45;
export const SHIN = 0.44;
export const UPPER_ARM = 0.285;
export const FOREARM = 0.262;
/** Ankle above and behind the pedal axle. */
export const ANKLE = new Vector3(0, 0.105, 0.085);

/**
 * The camera in the rider's own view. Lower and further back than real eyes,
 * which would have to look down to see the handlebar. From here the hands and
 * speedometer stay in every frame.
 */
export const EYES = new Vector3(0, 1.345, -0.405);

/**
 * Where the rider's view turns when they look well to the side or behind: real
 * eyes, a little in front of the neck, from which one's own shoulders look right.
 */
export const TURNING_EYES = { neck: new Vector3(0, 1.67, -0.56), forward: 0.1 };

/**
 * The order is the bone index in the model file. The first twelve bend the
 * rider, who is sculpted in the rest pose. Each of the others carries a whole
 * part, which keeps its own coordinates.
 */
export const BONES = [
  'torso', 'head',
  'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR',
  'upperArmL', 'forearmL', 'upperArmR', 'forearmR',
  'frame', 'rearWheel', 'frontWheel', 'cranks', 'pedalL', 'pedalR', 'steering', 'handL', 'handR', 'kopi', 'skull',
] as const;
export type BoneName = (typeof BONES)[number];
export const BENDING = 12;

/** Which way knees and elbows point, for the right side. Mirror x for the left. */
export const KNEE_HINT = new Vector3(0.12, 0.35, -1);
export const ELBOW_HINT = new Vector3(0.75, -1, 0.35);

/** The right grip's frame: position and turn relative to HEAD_TOP. */
export function gripToSteering(point: Vector3, side: number): Vector3 {
  const { x, y, z } = point;
  const cos = Math.cos(GRIP_SWEEP);
  const sin = Math.sin(GRIP_SWEEP);
  return point.set(side * (GRIP.x + x * cos - z * sin), GRIP.y + y, GRIP.z + x * sin + z * cos);
}

/** Where a pedal's axle is. `turn` is that of the cranks, which go down at the front. The left foot is in front at 0. */
export function pedalAt(turn: number, side: number, out: Vector3): Vector3 {
  const a = side < 0 ? turn : turn + Math.PI;
  return out.set(side * PEDAL_X, BOTTOM_BRACKET.y - Math.sin(a) * CRANK_LENGTH, BOTTOM_BRACKET.z - Math.cos(a) * CRANK_LENGTH);
}

/** Two-bone reach: where the middle joint goes. */
export function bendJoint(from: Vector3, to: Vector3, a: number, b: number, hint: Vector3, out: Vector3): Vector3 {
  const direction = to.clone().sub(from);
  const distance = Math.min(Math.max(direction.length(), Math.abs(a - b) + 0.01), a + b - 0.001);
  direction.normalize();
  const along = (a * a - b * b + distance * distance) / (2 * distance);
  const aside = Math.sqrt(Math.max(0, a * a - along * along));
  const bend = hint.clone().addScaledVector(direction, -hint.dot(direction)).normalize();
  return out.copy(from).addScaledVector(direction, along).addScaledVector(bend, aside);
}

/** The pose the rider is sculpted in: both legs halfway round, hands on the grips. */
export function restPose(side: number) {
  const s = (v: Vector3) => new Vector3(v.x * side, v.y, v.z);
  const hip = s(HIP);
  const ankle = new Vector3(side * PEDAL_X, BOTTOM_BRACKET.y, BOTTOM_BRACKET.z).add(ANKLE);
  const knee = bendJoint(hip, ankle, THIGH, SHIN, s(KNEE_HINT), new Vector3());
  const shoulder = s(SHOULDER);
  const wrist = gripToSteering(WRIST.clone(), side).add(HEAD_TOP);
  const elbow = bendJoint(shoulder, wrist, UPPER_ARM, FOREARM, s(ELBOW_HINT), new Vector3());
  return { hip, knee, ankle, shoulder, elbow, wrist };
}
