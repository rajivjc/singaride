import { mix, Poser, type Stand } from './pose.ts';
import { EGRET, MYNAH, PIGEON, RIGS, type P3, type TwoLegs } from './rigs.ts';

export type BirdKind = 'mynah' | 'pigeon' | 'egret';
const LEGS: Record<BirdKind, TwoLegs> = { mynah: MYNAH, pigeon: PIGEON, egret: EGRET };
/** How far the body is pitched up at rest, taken away in flight. */
const UPRIGHT: Record<BirdKind, number> = { mynah: 0.6, pigeon: 0.32, egret: 0.42 };

export interface BirdMotion extends Stand {
  /** 0 with the wings closed, 1 in the air. */
  open: number;
  /** Legs drawn up for flight, 0 to 1. */
  tuck: number;
  /** Turns of a wing beat, and how deep the beats are, 0 to 1. */
  beat: number;
  power: number;
  /** Body: nose up from the usual, and crouch in metres. */
  tilt: number;
  crouch: number;
  /** Head turn, tilt towards a shoulder, nod, and how far it is pushed forward, in metres. */
  lookYaw: number;
  lookRoll: number;
  nod: number;
  thrust: number;
  jaw: number;
  blink: number;
  /** Tail up, and spread. */
  tail: number;
  fan: number;
  step: number;
  gait: number;
  stride: number;
  /** Feet closed round a branch or a handlebar, 0 to 1. */
  grip: number;
  /** How far each foot is above the level the bird stands at, in metres: right, then left. For sloping perches. */
  footR: number;
  footL: number;
  /** How puffed up it is, 0 to 1. */
  fluff: number;
  time: number;
}
export const birdMotion = (x: number, y: number, z: number, yaw: number, scale: number): BirdMotion => ({
  x, y, z, yaw, pitch: 0, roll: 0, scale, open: 0, tuck: 0, beat: 0, power: 1, tilt: 0, crouch: 0, lookYaw: 0, lookRoll: 0, nod: 0, thrust: 0, jaw: 0, blink: 0,
  tail: 0, fan: 0, step: 0, gait: 0, stride: 0.05, grip: 0, footR: 0, footL: 0, fluff: 0, time: 0,
});

export class BirdPoser {
  readonly poser: Poser;
  private readonly kind: BirdKind;
  private readonly legs: TwoLegs;
  private readonly at: Record<string, number>;

  constructor(kind: BirdKind) {
    this.kind = kind;
    this.legs = LEGS[kind];
    this.poser = new Poser(RIGS[kind]);
    this.at = Object.fromEntries(RIGS[kind].map((b, i) => [b.name, i]));
  }

  pose(m: Readonly<BirdMotion>, out: Float32Array, offset: number, place?: Float32Array): void {
    const { poser, at, kind, legs } = this;
    const egret = kind === 'egret';
    poser.start();
    const { open } = m;
    const level = UPRIGHT[kind] * open;
    const size = legs.shoulder[1];
    const cycle = m.beat * Math.PI * 2;
    // Every down beat lifts the body a little.
    const heave = -Math.cos(cycle) * 0.05 * size * open * m.power;
    const waddle = Math.sin(m.step * Math.PI * 2) * m.gait * 0.07;
    poser.shift(at.body!, waddle * size * 0.12, heave - m.crouch, 0);
    poser.turn(at.body!, m.tilt - level, 0, waddle + Math.sin(m.time * 23) * 0.012 * m.fluff);
    const breathe = 1 + Math.sin(m.time * 5) * 0.004 + m.fluff * 0.055;
    poser.size(at.body!, breathe);

    // The body's tilt is taken out again at the neck, so the head stays level.
    const undo = level - m.tilt;
    if (egret) {
      // Folded back in flight. Otherwise it stretches out to strike.
      const reach = m.thrust * 9;
      poser.turn(at.neck1!, undo * 0.2 + open * 0.75 - reach * 0.55 - m.nod * 0.3, m.lookYaw * 0.1);
      poser.turn(at.neck2!, open * 1.35 - reach * 0.2 - m.nod * 0.35, m.lookYaw * 0.2);
      poser.turn(at.neck3!, undo * 0.2 - open * 1.5 + reach * 0.3 - m.nod * 0.2, m.lookYaw * 0.3);
      poser.turn(at.head!, undo * 0.6 - open * 0.6 + reach * 0.35 + m.nod * 0.25, m.lookYaw * 0.4, m.lookRoll);
    } else {
      poser.shift(at.neck1!, 0, -Math.abs(m.thrust) * 0.1, -m.thrust * 0.5);
      poser.shift(at.neck3!, 0, 0, -m.thrust * 0.5);
      const down = m.nod;
      poser.turn(at.neck1!, undo * 0.3 - open * 0.35 - down * 0.3, m.lookYaw * 0.12);
      poser.turn(at.neck2!, undo * 0.2 - open * 0.15 - down * 0.22, m.lookYaw * 0.2);
      poser.turn(at.neck3!, undo * 0.2 + open * 0.1 - down * 0.18, m.lookYaw * 0.24);
      poser.turn(at.head!, undo * 0.3 + open * 0.35 - down * 0.3, m.lookYaw * 0.44, m.lookRoll);
    }
    poser.turn(at.jaw!, -m.jaw * 0.5);
    poser.shift(at.eyes!, 0, 0, m.blink * 0.0042);
    poser.turn(at.tail!, m.tail - m.tilt * 0.3 + open * 0.12, 0, waddle * -0.5);
    poser.size(at.tail!, 1 + 0.12 * m.fan);

    // The closed wing shrinks into the body as the open one grows out of it, too quickly to see.
    const wing = open < 0.12 ? 0.001 : Math.min(1, 0.45 + open * 0.55);
    const flap = Math.sin(cycle);
    const lag = Math.sin(cycle - 0.95);
    const deep = m.power * (egret ? 0.62 : 0.85);
    for (const side of [-1, 1]) {
      const s = side < 0 ? 'L' : 'R';
      poser.size(at[`fold${s}`]!, wing > 0.01 ? 0.001 : 1);
      poser.size(at[`wing${s}`]!, wing);
      if (wing > 0.01) {
        const lift = 0.12 + flap * deep;
        // On the way up the hand folds in and trails behind.
        const up = Math.max(0, Math.cos(cycle));
        poser.turn(at[`wing${s}`]!, level * 0.75 + 0.1 - Math.cos(cycle) * -0.16 * m.power, side * (1 - open) * -0.9 - side * up * 0.12 * m.power, side * lift);
        poser.turn(at[`hand${s}`]!, 0, side * ((1 - open) * -1.1 - up * 0.42 * m.power), side * (lag * deep * 0.75 - 0.1));
      }
    }
    poser.settle();

    for (const right of [true, false]) {
      const side = right ? 1 : -1;
      const s = right ? 'R' : 'L';
      const phase = (((m.step + (right ? 0 : 0.5)) % 1) + 1) % 1;
      const long = Math.hypot(legs.ankle[1], legs.ankle[2] - legs.toes[2]);
      let along = 0;
      let lift = 0;
      let curl = 0;
      if (phase < 0.6) along = m.stride * (0.5 - phase / 0.6);
      else {
        const t = (phase - 0.6) / 0.4;
        along = m.stride * (t - 0.5);
        lift = Math.sin(t * Math.PI) * long * 0.42;
        curl = Math.sin(t * Math.PI) * 0.9;
      }
      const stand: P3 = [side * legs.toes[0], legs.toes[1] + lift * m.gait + (right ? m.footR : m.footL), legs.toes[2] - along * m.gait];
      // In flight a songbird tucks its feet up, and an egret trails them behind.
      const flown: P3 = egret ? [side * 0.02, legs.hip[1] - 0.02, legs.hip[2] + 0.235] : [side * legs.toes[0] * 0.8, legs.hip[1] * 0.56, legs.hip[2] + legs.hip[1] * 0.2];
      const t = m.tuck;
      const target: [number, number, number] = [0, 1, 2].map((i) => mix(stand[i]!, flown[i]!, t)) as [number, number, number];
      const leg = at[`thigh${s}`]!;
      poser.turn(leg + 2, mix(-curl * m.gait - m.grip * 0.12, egret ? -1.5 : -1.1, t), side * -0.06 * (1 - t));
      poser.reach(leg, target, [side * 0.06, 0, 1]);
    }
    if (place) poser.writeAt(place, out, offset);
    else poser.write(m, out, offset);
  }
}
