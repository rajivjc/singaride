import type { Sight } from './draw.ts';
import { copyHold, ease, FourPoser, fourMotion, type Attitude, type FourMotion } from './fourlegs.ts';
import { angleTo, clamp, mix, yawTo } from './pose.ts';
import { Dice, share } from './scene.ts';
import { footing, SOFT, type Spot, type Underfoot } from './spots.ts';

export const FOUR = { cat: new FourPoser('cat'), otter: new FourPoser('otter') };
const GAITS = {
  // Metres covered by a planted foot when walking and when running, and the pace where one becomes the other.
  cat: { walk: 0.17, run: 0.34, change: 1.7, down: [0.64, 0.5], turn: 4.2 },
  otter: { walk: 0.16, run: 0.4, change: 1.2, down: [0.64, 0.42], turn: 4.5 },
} as const;

/** A cat or an otter: it holds an attitude, walks along a path and looks at things. Someone else decides when. */
export class Walker implements Sight {
  readonly kind: 'cat' | 'otter';
  readonly coat: number;
  readonly own: number;
  readonly m: FourMotion;
  readonly dice: Dice;
  wet = 0;
  away = 0;
  x: number;
  z: number;
  yaw: number;
  ground: number;
  long: number;
  wide: number;
  shade = 0.5;
  swim = 0;
  path: { x: number; z: number }[] = [];
  pace = 0.5;
  speed = 0;
  /** Turns this many times as quickly as usual. */
  nimble = 1;
  hold: Attitude;
  /** How quickly it moves into a new attitude. */
  quick = 4;
  /** Where to look, or null to gaze about. */
  watch: Spot | null = null;
  /** Yaw to settle at once it stands still, or null. */
  face: number | null = null;
  /** On its way to the rider, or with them. */
  visiting = false;
  /** Shuts the eyes for a while: seconds left. */
  doze = 0;
  /** Opens the mouth: seconds left. */
  call = 0;
  private nextLook = 0;
  private look = { yaw: 0, pitch: 0 };
  private nextBlink = 2;
  private nextEar = 1;

  constructor(kind: 'cat' | 'otter', at: Spot, yaw: number, scale: number, hold: Attitude, dice: Dice, coat = 0) {
    this.kind = kind;
    this.coat = coat;
    this.dice = dice;
    this.own = dice.roll();
    this.hold = hold;
    this.m = fourMotion(at.x, at.y, at.z, yaw, scale, copyHold(hold));
    this.m.time = dice.roll() * 60;
    [this.x, this.z, this.yaw, this.ground] = [at.x, at.z, yaw, at.y];
    this.long = (kind === 'cat' ? 0.2 : 0.36) * scale;
    this.wide = (kind === 'cat' ? 0.1 : 0.15) * scale;
  }

  get moving(): boolean {
    return this.path.length > 0;
  }
  walk(pace: number, ...path: { x: number; z: number }[]): void {
    this.path = path;
    this.pace = pace;
    this.face = null;
    this.nimble = pace > 1.2 ? 2.4 : 1;
  }

  update(dt: number, scene: { world: Underfoot }): void {
    const { m, dice } = this;
    m.time += dt;
    this.steps(dt, scene.world);
    ease(m.hold, this.hold, share(dt, this.quick));

    // Look.
    if (m.time > this.nextLook) {
      this.nextLook = m.time + dice.between(1.5, 5);
      this.look = { yaw: dice.between(-0.8, 0.8), pitch: dice.between(-0.2, 0.15) };
    }
    let { yaw, pitch } = this.look;
    if (this.watch) {
      const [dx, dy, dz] = [this.watch.x - m.x, this.watch.y - (m.y + 0.28 * m.scale), this.watch.z - m.z];
      const to = angleTo(m.yaw, yawTo(dx, dz));
      if (Math.abs(to) < 2.1) {
        yaw = clamp(to, -1.25, 1.25);
        pitch = clamp(Math.atan2(dy, Math.hypot(dx, dz)), -0.6, 0.85);
      }
    } else if (this.moving) [yaw, pitch] = [yaw * 0.25, pitch * 0.4];
    if (this.doze > 0) [yaw, pitch] = [0, -0.12];
    m.lookYaw += (yaw - m.lookYaw) * share(dt, 5);
    m.lookPitch += (pitch - m.lookPitch) * share(dt, 5);
    m.headRoll += (clamp(yaw * 0.12, -0.12, 0.12) - m.headRoll) * share(dt, 4);

    // Blink, call and twitch an ear.
    this.doze = Math.max(0, this.doze - dt);
    this.call = Math.max(0, this.call - dt);
    if (m.time > this.nextBlink) this.nextBlink = m.time + dice.between(2.5, 8);
    const shut = this.doze > 0 || this.nextBlink - m.time < 0.14 ? 1 : 0;
    m.blink += (shut - m.blink) * share(dt, this.doze > 0 ? 3.5 : 28);
    m.jaw += ((this.call > 0 ? 0.75 : 0) - m.jaw) * share(dt, 12);
    if (m.time > this.nextEar) {
      this.nextEar = m.time + dice.between(1, 6);
      if (dice.chance(0.5)) m.earL = dice.between(0.3, 0.8);
      else m.earR = dice.between(0.3, 0.8);
    }
    m.earL += -m.earL * share(dt, 6);
    m.earR += -m.earR * share(dt, 6);
    [this.x, this.z, this.yaw] = [m.x, m.z, m.yaw];
  }

  private steps(dt: number, world: Underfoot): void {
    const { m, path } = this;
    const gait = GAITS[this.kind];
    let wanted = 0;
    let turn = 0;
    const next = path[0];
    if (next) {
      const [dx, dz] = [next.x - m.x, next.z - m.z];
      const left = Math.hypot(dx, dz);
      if (left < (path.length > 1 ? 0.35 : 0.06)) path.shift();
      else {
        turn = angleTo(m.yaw, yawTo(dx, dz));
        wanted = this.pace * (Math.abs(turn) > 1.2 ? 0.35 : 1) * (path.length > 1 ? 1 : clamp(left * 3.5, 0.15, 1));
        // A tight turn at a run would circle its goal for ever.
        if (left < 0.6 && Math.abs(turn) > 1) wanted *= 0.4;
      }
    } else if (this.face !== null) {
      turn = angleTo(m.yaw, this.face);
      if (Math.abs(turn) > 0.12) wanted = 0.09;
      else this.face = null;
    }
    this.speed += (wanted - this.speed) * share(dt, wanted > this.speed ? 7 : 9);
    const spin = clamp(turn * 5, -gait.turn * this.nimble, gait.turn * this.nimble) * clamp(this.speed * 3, 0, 1);
    m.yaw += spin * dt;
    m.bend += (clamp(spin * 0.16, -0.4, 0.4) - m.bend) * share(dt, 7);
    const haste = clamp((this.speed - gait.change) / 0.7, 0, 1);
    m.haste += (haste - m.haste) * share(dt, 8);
    const walk = clamp(this.speed / 0.7, 0.35, 1);
    m.stride = mix(gait.walk * walk, gait.run, m.haste) * m.scale;
    m.step += ((this.speed * mix(gait.down[0], gait.down[1], m.haste)) / m.stride) * dt;
    m.gait += ((this.speed > 0.04 ? 1 : 0) - m.gait) * share(dt, 9);
    // The poser multiplies by the scale again.
    m.stride /= m.scale;
    if (this.speed > 0.004) {
      const d = this.speed * dt;
      const [x, z] = [m.x - Math.sin(m.yaw) * d, m.z - Math.cos(m.yaw) * d];
      const y = footing(world, x, z, this.ground + 0.4, SOFT);
      if (y !== null) this.ground += (y - this.ground) * share(dt, 16);
      [m.x, m.z] = [x, z];
      m.y = this.ground;
    }
  }

  get y(): number {
    return this.m.y;
  }
  pose(out: Float32Array, offset: number): void {
    FOUR[this.kind].pose(this.m, out, offset);
  }
}
