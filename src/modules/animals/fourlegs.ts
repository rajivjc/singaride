import { mix, Poser, smooth, type Stand } from './pose.ts';
import { CAT, OTTER, RIGS, type FourLegs, type P3 } from './rigs.ts';

type V = [number, number, number];
/**
 * How a cat or an otter holds itself. Everything is a plain number, so one
 * attitude can melt into another. Angles are radians, nose up and left positive.
 */
export interface Attitude {
  /** Height of the hips against standing, how far back they go, and the slope of the back from there. */
  hipsUp: number;
  hipsBack: number;
  hips: number;
  spine: number;
  chest: number;
  neck: number;
  head: number;
  /** Bend of the whole body to the left. */
  curl: number;
  /** Lying over on one side: the lean, and how far everything sinks. */
  over: number;
  sink: number;
  /** Paws against where they stand at rest: forward, up and in towards the middle. Right, then left. */
  frontR: V;
  frontL: V;
  backR: V;
  backL: V;
  /** Which way the soles tip. Positive lifts the heel. */
  frontPaw: number;
  backPaw: number;
  /** Lift at the root of the tail, bend along it, and curl to the side. */
  tail: number;
  /** Bend at the second joint, to lay the tail flat. */
  tailFlat: number;
  tailBend: number;
  tailSide: number;
}
const REST: Attitude = {
  hipsUp: 0, hipsBack: 0, hips: 0, spine: 0, chest: 0, neck: 0, head: 0, curl: 0, over: 0, sink: 0,
  frontR: [0, 0, 0], frontL: [0, 0, 0], backR: [0, 0, 0], backL: [0, 0, 0], frontPaw: 0, backPaw: 0, tail: 0, tailFlat: 0, tailBend: 0, tailSide: 0,
};
const hold = (more: Partial<Attitude>): Attitude => ({ ...REST, ...more });

export const CAT_HOLDS = {
  stand: hold({ tail: -0.5, tailBend: -0.12 }),
  walk: hold({ tail: -0.35, tailBend: 0.1, neck: -0.12, head: 0.1 }),
  /** Tail straight up with a hook at the tip: a cat that is pleased to see you. */
  greet: hold({ tail: -1.2, tailBend: -0.06, neck: 0.1 }),
  sit: hold({
    hipsUp: -0.143, hipsBack: -0.02, hips: 0.66, spine: 0.06, chest: -0.02, neck: 0.1, head: -0.74,
    frontR: [-0.072, 0, 0.014], frontL: [-0.066, 0, 0.014], backR: [0.012, 0, -0.016], backL: [0.012, 0, -0.016], backPaw: -0.8, tail: -0.36, tailFlat: -0.3, tailSide: 0.62,
  }),
  loaf: hold({
    hipsUp: -0.146, hips: 0.03, spine: 0.03, chest: 0.05, neck: 0.18, head: -0.24,
    frontR: [0.012, 0, 0.018], frontL: [0.006, 0, 0.018], backR: [0.03, 0, 0.0], backL: [0.03, 0, 0.0], backPaw: -0.85, tail: 0.55, tailFlat: -0.6, tailSide: 0.62,
  }),
  /** Flat out on one side, as cats lie on warm tiles. */
  sprawl: hold({
    over: 1.42, sink: -0.158, spine: -0.05, chest: -0.05, neck: -0.12, head: -0.1, curl: 0.12,
    frontR: [0.09, 0.03, 0.0], frontL: [0.06, 0.05, 0.02], backR: [-0.03, 0.03, 0.01], backL: [0.02, 0.05, 0.0], frontPaw: 0.9, backPaw: 0.8, tail: -0.1, tailBend: 0.04, tailSide: 0.12,
  }),
  stretch: hold({ hipsUp: 0.012, hips: -0.34, spine: -0.12, chest: 0.05, neck: 0.75, head: 0.05, frontR: [0.125, 0, 0], frontL: [0.115, 0, 0], tail: -0.95, tailBend: -0.12 }),
} satisfies Record<string, Attitude>;

export const OTTER_HOLDS = {
  stand: hold({ neck: 0.12, head: -0.08, tail: 0.02 }),
  walk: hold({ hipsUp: 0.01, neck: 0.02, head: 0 }),
  /** Up on the hind legs to look around, propped on the tail. */
  tall: hold({
    hipsUp: -0.06, hipsBack: 0.0, hips: 1.02, spine: 0.16, chest: 0.12, neck: -0.42, head: -0.72,
    frontR: [-0.13, 0.27, 0.03], frontL: [-0.12, 0.25, 0.03], backR: [0.02, 0, 0], backL: [0.02, 0, 0], frontPaw: 0.9, tail: -0.72, tailFlat: -0.35, tailBend: 0,
  }),
  lie: hold({
    hipsUp: -0.135, hips: 0, neck: 0.16, head: -0.1, backPaw: -0.7, frontR: [0.05, 0, 0.0], frontL: [0.02, 0, 0.0], backR: [-0.04, 0, -0.02], backL: [-0.05, 0, -0.02], tail: 0.1, tailFlat: -0.2, tailBend: 0, tailSide: 0.14,
  }),
  /** On the back, wriggling to dry off. */
  roll: hold({
    over: 2.75, sink: -0.155, spine: 0.06, chest: -0.08, neck: -0.18, head: -0.1,
    frontR: [0.0, 0.07, 0.01], frontL: [0.02, 0.09, 0.01], backR: [-0.02, 0.05, 0], backL: [0.02, 0.07, 0], frontPaw: 0.6, backPaw: 0.5, tail: 0.08,
  }),
  /** Eating: the front paws hold something to the mouth. */
  eat: hold({
    hipsUp: -0.135, hips: 0.1, spine: 0.08, chest: 0.12, neck: 0.12, head: -0.42, frontR: [0.055, 0.05, 0.05], frontL: [0.055, 0.05, 0.05], frontPaw: 0.4,
    backR: [-0.04, 0, -0.02], backL: [-0.05, 0, -0.02], backPaw: -0.7, tail: 0.0, tailFlat: -0.2,
  }),
  swim: hold({ spine: 0.02, chest: 0.02, neck: 0.2, head: -0.12, frontR: [-0.12, 0.06, 0.01], frontL: [-0.12, 0.06, 0.01], backR: [-0.12, 0.07, 0.01], backL: [-0.12, 0.07, 0.01], frontPaw: 1.6, backPaw: 1.4, tail: 0.24 }),
} satisfies Record<string, Attitude>;

/** What moves on top of an attitude. */
export interface FourMotion extends Stand {
  hold: Attitude;
  /** Turns of a full stride, and how much of a stride is being taken, 0 to 1. */
  step: number;
  gait: number;
  /** 0 walks, 1 trots or bounds. */
  haste: number;
  /** Metres covered by each foot while it is on the ground. */
  stride: number;
  lookYaw: number;
  lookPitch: number;
  headRoll: number;
  jaw: number;
  /** 0 open, 1 shut. */
  blink: number;
  earL: number;
  earR: number;
  /** Seconds, for breathing and the tail. */
  time: number;
  /** How far the tail swings, and how fast. */
  wag: number;
  wagSpeed: number;
  breath: number;
  /** A cat washing: the right paw comes up to the mouth. 0 to 1. */
  wash: number;
  /** Bend of the body to the left while turning. */
  bend: number;
}

/** Cat and otter bodies. One of these poses every animal of its kind in turn. */
export class FourPoser {
  readonly poser: Poser;
  private readonly legs: FourLegs;
  private readonly cat: boolean;
  private readonly at: Record<string, number>;

  constructor(kind: 'cat' | 'otter') {
    this.cat = kind === 'cat';
    this.legs = this.cat ? CAT : OTTER;
    const poser = new Poser(RIGS[kind]);
    this.poser = poser;
    this.at = Object.fromEntries(RIGS[kind].map((b, i) => [b.name, i]));
  }

  pose(m: Readonly<FourMotion>, out: Float32Array, offset: number): void {
    const { poser, at, cat, legs } = this;
    const { hold: h } = m;
    const size = cat ? 1 : 1.35;
    poser.start();
    const breathe = Math.sin(m.time * m.breath * Math.PI * 2);
    const bound = m.gait * m.haste * (cat ? 0.45 : 1);
    const cycle = m.step * Math.PI * 2;
    // The back swings with the legs: side to side in a walk, up and down when bounding.
    const sway = Math.sin(cycle) * m.gait * (1 - m.haste) * (cat ? 0.05 : 0.11);
    const arch = Math.sin(cycle + 0.6) * bound * 0.34;
    const bob = Math.abs(Math.sin(cycle)) * m.gait * 0.006 * size + Math.max(0, Math.sin(cycle + 2.2)) * bound * 0.045 * size;
    const turn = h.curl + m.bend;
    poser.shift(at.hips!, 0, h.hipsUp + bob, -h.hipsBack);
    poser.turn(at.hips!, h.hips - arch, turn * -0.1 + sway, 0);
    poser.turn(at.spine!, h.spine + arch * 1.1 + breathe * 0.006, turn * 0.5 - sway, 0);
    poser.turn(at.chest!, h.chest + arch * 0.4, turn * 0.6 - sway, 0);
    // Heads stay steady while the body moves.
    poser.turn(at.neck!, h.neck - arch * 0.3 + m.lookPitch * 0.4, m.lookYaw * 0.42 + sway * 0.5, m.headRoll * 0.3);
    poser.turn(at.head!, h.head - arch * 0.2 + m.lookPitch * 0.6, m.lookYaw * 0.58 + sway * 0.5, m.headRoll * 0.7);
    poser.turn(at.jaw!, -m.jaw * 0.6);
    poser.shift(at.eyes!, 0, 0, m.blink * 0.005 * size);
    poser.turn(at.earL!, 0, m.earL, m.earL * -0.35);
    poser.turn(at.earR!, 0, -m.earR, m.earR * 0.35);
    for (let i = 0; i < 4; i++) {
      const lag = m.time * m.wagSpeed - i * 0.75;
      const swing = Math.sin(lag) * m.wag * (0.35 + i * 0.32);
      const [side, lift] = cat ? [h.tailSide + swing, h.tailBend] : [h.tailSide + swing * 0.7 - turn * 0.2, h.tailBend - arch * 0.25];
      poser.turn(at[`tail${i + 1}`]!, (i === 0 ? h.tail + arch * 0.5 : i === 1 ? h.tailFlat : 0) + lift, side, 0);
    }
    poser.settle();

    const foot = (front: boolean, right: boolean): void => {
      const s = right ? 'R' : 'L';
      const rest: P3 = front ? legs.fingers : legs.toes;
      const ankle: P3 = front ? legs.wrist : legs.hock;
      const [ahead, up, inward] = front ? (right ? h.frontR : h.frontL) : right ? h.backR : h.backL;
      const side = right ? 1 : -1;
      // Walking lifts one paw at a time, hind before fore. Bounding uses them in pairs.
      const walk = (front ? 0.25 : 0) + (right ? 0 : 0.5);
      const leap = (front ? 0.45 : 0) + (right ? 0 : 0.07);
      const phase = (((m.step + mix(walk, leap, Math.round(m.haste))) % 1) + 1) % 1;
      const down = mix(0.64, cat ? 0.5 : 0.42, m.haste);
      let [along, lift, tip] = [0, 0, 0];
      if (m.gait > 0.001) {
        if (phase < down) {
          along = m.stride * (0.5 - phase / down);
          // Rolling off the toes.
          tip = smooth(down * 0.7, down, phase) * 0.55;
        } else {
          const t = (phase - down) / (1 - down);
          along = m.stride * (smooth(0, 1, t) - 0.5);
          lift = Math.sin(t * Math.PI) * mix(0.034, 0.055, m.haste) * size;
          tip = 0.55 * (1 - t) + 0.9 * Math.sin(t * Math.PI) - 0.15 * Math.sin(t * Math.PI * 2);
        }
      }
      let x = side * (rest[0] - inward);
      let y = rest[1] + up + lift * m.gait;
      let z = rest[2] - ahead - along * m.gait;
      let paw = -((front ? h.frontPaw : h.backPaw) + tip * m.gait);
      if (m.wash > 0 && front && right) {
        // Up to the mouth and back over the cheek.
        const lick = Math.sin(m.time * 7.5);
        const over = smooth(0.2, 0.9, Math.sin(m.time * 0.9));
        const mouth = poser.point(at.head!, [0.006 + over * 0.03, 0.274 + over * 0.03, -0.298 + over * 0.028]);
        x = mix(x, mouth[0], m.wash);
        y = mix(y, mouth[1] - 0.012 + lick * 0.006, m.wash);
        z = mix(z, mouth[2], m.wash);
        paw = mix(paw, 1.1 - over * 0.5, m.wash);
      }
      const [c, d] = [Math.cos(paw), Math.sin(paw)];
      const [ay, az] = [ankle[1] - rest[1], ankle[2] - rest[2]];
      const tip3 = (front ? at[`upperF${s}`]! : at[`thighB${s}`]!) + 2;
      poser.turn(tip3, paw);
      poser.reach(tip3 - 2, [x + side * (ankle[0] - rest[0]), y + ay * c - az * d, z + ay * d + az * c], front ? [side * 0.25, 0, 1] : [side * 0.3, 0.15, -1]);
    };
    for (const front of [true, false]) for (const right of [true, false]) foot(front, right);

    if (h.over !== 0 || h.sink !== 0) {
      // Rolls about the middle of the trunk, not about the feet.
      const middle = 0.2 * m.scale;
      const roll = m.roll + h.over;
      const [dx, dy] = [Math.sin(roll) * middle, middle - Math.cos(roll) * middle];
      const [c, s] = [Math.cos(m.yaw), Math.sin(m.yaw)];
      poser.write({ ...m, x: m.x + dx * c, y: m.y + dy + h.sink * m.scale, z: m.z - dx * s, roll }, out, offset);
    } else poser.write(m, out, offset);
  }
}

const NUMBERS = Object.keys(REST).filter((k) => typeof REST[k as keyof Attitude] === 'number') as (keyof Attitude)[];
const FEET = ['frontR', 'frontL', 'backR', 'backL'] as const;
export const copyHold = (a: Readonly<Attitude>): Attitude => ({ ...a, frontR: [...a.frontR], frontL: [...a.frontL], backR: [...a.backR], backL: [...a.backL] });
/** Moves `now` a share of the way to `to`. */
export function ease(now: Attitude, to: Readonly<Attitude>, share: number): void {
  const n = now as unknown as Record<string, number>;
  const t = to as unknown as Record<string, number>;
  for (const k of NUMBERS) n[k] = n[k]! + (t[k]! - n[k]!) * share;
  for (const f of FEET) for (let i = 0; i < 3; i++) now[f][i] = now[f][i]! + (to[f][i]! - now[f][i]!) * share;
}
export const fourMotion = (x: number, y: number, z: number, yaw: number, scale: number, at: Attitude): FourMotion => ({
  x, y, z, yaw, pitch: 0, roll: 0, scale, hold: copyHold(at), step: 0, gait: 0, haste: 0, stride: 0.1, lookYaw: 0, lookPitch: 0, headRoll: 0, jaw: 0,
  blink: 0, earL: 0, earR: 0, time: 0, wag: 0, wagSpeed: 1.2, breath: 0.45, wash: 0, bend: 0,
});
