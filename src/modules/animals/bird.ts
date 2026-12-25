import type { Sight } from './draw.ts';
import { Flight, type Style } from './flight.ts';
import { angleTo, clamp, mix, smooth, yawTo } from './pose.ts';
import { Dice, share } from './scene.ts';
import { footing, SOFT, type Spot, type Underfoot } from './spots.ts';
import { birdMotion, BirdPoser, type BirdKind, type BirdMotion } from './twolegs.ts';

interface Nature {
  style: Style;
  /** Wing beats a second. */
  beats: number;
  /** Metres covered by a planted foot. */
  stride: number;
  /** Seconds between turns of the head. */
  looks: [number, number];
  long: number;
  wide: number;
}
export const NATURE: Record<BirdKind, Nature> = {
  mynah: { style: { cruise: 9, push: 9, touch: 0.9, brake: 5 }, beats: 9, stride: 0.07, looks: [0.35, 1.5], long: 0.1, wide: 0.05 },
  pigeon: { style: { cruise: 11, push: 9, touch: 1, brake: 5 }, beats: 7, stride: 0.075, looks: [0.4, 1.6], long: 0.13, wide: 0.07 },
  egret: { style: { cruise: 8.5, push: 3.5, touch: 0.8, brake: 2.6 }, beats: 2.7, stride: 0.17, looks: [1.8, 6], long: 0.2, wide: 0.09 },
};
export const POSERS = { mynah: new BirdPoser('mynah'), pigeon: new BirdPoser('pigeon'), egret: new BirdPoser('egret') };

/** What a bird does with its head and body while it stays where it is. */
export interface Act {
  nod: number;
  tilt: number;
  crouch: number;
  jaw: number;
  fluff: number;
  thrust: number;
  open: number;
}
const CALM: Act = { nod: 0, tilt: 0, crouch: 0, jaw: 0, fluff: 0, thrust: 0, open: 0 };
export const PECK: Record<BirdKind, Partial<Act>> = {
  mynah: { nod: 2.1, tilt: -0.35, crouch: 0.012 },
  pigeon: { nod: 2, tilt: -0.3, crouch: 0.012 },
  egret: { nod: 0.9, thrust: 0.09, tilt: -0.12 },
};

/** One bird: it walks, looks about, pecks and flies. Someone else decides when. */
export class Bird implements Sight {
  readonly kind: BirdKind;
  readonly coat: number;
  readonly own: number;
  readonly m: BirdMotion;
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
  flight: Flight | null = null;
  /** Where it is walking to, and how fast. */
  goal: { x: number; z: number } | null = null;
  pace = 0;
  /** What it is doing, until when, and how quickly it gets into it. */
  private act: Act = CALM;
  private until = 0;
  private quick = 12;
  private nextLook = 0;
  private look = { yaw: 0, roll: 0 };
  private nextBlink = 0;
  private speed = 0;
  /** Seconds since the feet touched down. */
  private landed = 9;
  private bank = 0;
  /** Something worth watching. */
  watch: Spot | null = null;

  constructor(kind: BirdKind, at: Spot, yaw: number, dice: Dice, coat = 0) {
    this.kind = kind;
    this.coat = coat;
    this.dice = dice;
    this.own = dice.roll();
    const scale = dice.between(0.94, 1.06);
    this.m = birdMotion(at.x, at.y, at.z, yaw, scale);
    this.m.time = dice.roll() * 50;
    [this.x, this.z, this.yaw, this.ground] = [at.x, at.z, yaw, at.y];
    this.long = NATURE[kind].long * scale;
    this.wide = NATURE[kind].wide * scale;
  }

  get busy(): boolean {
    return this.flight !== null || this.goal !== null || this.m.time < this.until;
  }
  get onGround(): boolean {
    return this.flight === null;
  }

  /** Holds a pose for some seconds, then goes back to standing. */
  do(act: Partial<Act>, seconds: number, quick = 14): void {
    this.act = { ...CALM, ...act };
    this.until = this.m.time + seconds;
    this.quick = quick;
  }
  walk(x: number, z: number, pace: number): void {
    this.goal = { x, z };
    this.pace = pace;
  }
  fly(through: readonly Spot[], lands = true): void {
    this.flight = new Flight([{ x: this.m.x, y: this.m.y, z: this.m.z }, ...through], NATURE[this.kind].style, lands);
    this.goal = null;
    this.speed = 0;
    this.until = 0;
    this.act = CALM;
  }

  update(dt: number, { world }: { world: Underfoot }): void {
    const { m, kind, dice } = this;
    const nature = NATURE[kind];
    m.time += dt;
    if (this.flight) this.fliesOn(dt, world);
    else this.stands(dt, world, nature);

    if (m.time > this.until && this.act !== CALM) this.act = CALM;
    const a = this.act;
    const s = share(dt, this.quick);
    m.nod += (a.nod - m.nod) * s;
    m.jaw += (a.jaw - m.jaw) * share(dt, 30);
    m.fluff += (a.fluff - m.fluff) * share(dt, 7);
    if (!this.flight) {
      m.tilt += (a.tilt - m.tilt) * s;
      m.crouch += (a.crouch + 0.02 * smooth(0.28, 0, Math.abs(this.landed - 0.14)) * (m.scale * (kind === 'egret' ? 2 : 0.6)) - m.crouch) * s;
    }

    // Birds move their heads in quick jerks and hold them still in between.
    if (m.time > this.nextLook) {
      this.nextLook = m.time + dice.between(...nature.looks);
      if (this.watch && dice.chance(0.8)) {
        const side = dice.chance(0.5) ? 1 : -1;
        const to = angleTo(m.yaw, yawTo(this.watch.x - m.x, this.watch.z - m.z));
        // One eye at a time sees best.
        this.look = { yaw: clamp(to + side * dice.between(0.1, 0.75), -1.9, 1.9), roll: dice.between(-0.1, 0.5) * side };
      } else this.look = { yaw: dice.between(-1.1, 1.1) * (kind === 'egret' ? 0.5 : 1), roll: dice.chance(0.3) ? dice.between(-0.4, 0.4) : 0 };
    }
    const calm = this.flight || m.gait > 0.5 ? 0.2 : a === CALM || a.nod < 0.5 ? 1 : 0.1;
    m.lookYaw += (this.look.yaw * calm - m.lookYaw) * share(dt, kind === 'egret' ? 7 : 22);
    m.lookRoll += (this.look.roll * calm - m.lookRoll) * share(dt, 18);
    if (m.time > this.nextBlink) this.nextBlink = m.time + dice.between(2, 7);
    m.blink = this.nextBlink - m.time < 0.12 ? 1 : 0;

    [this.x, this.z, this.yaw] = [m.x, m.z, m.yaw];
    this.shade = 0.5 * smooth(2.5, 0, m.y - this.ground);
  }

  private stands(dt: number, world: Underfoot, nature: Nature): void {
    const { m, goal } = this;
    this.landed += dt;
    let wanted = 0;
    if (goal) {
      const [dx, dz] = [goal.x - m.x, goal.z - m.z];
      const left = Math.hypot(dx, dz);
      if (left < 0.04) this.goal = null;
      else {
        const turn = angleTo(m.yaw, yawTo(dx, dz));
        m.yaw += clamp(turn, -dt * 6, dt * 6);
        wanted = Math.abs(turn) > 0.9 ? 0 : Math.min(this.pace, left * 5);
      }
    }
    this.speed += (wanted - this.speed) * share(dt, 12);
    if (this.speed > 0.01) {
      const d = this.speed * dt;
      const [x, z] = [m.x - Math.sin(m.yaw) * d, m.z - Math.cos(m.yaw) * d];
      const y = footing(world, x, z, m.y + 0.3, SOFT);
      if (y === null) this.goal = null;
      else {
        [m.x, m.z] = [x, z];
        this.ground += (y - this.ground) * share(dt, 20);
        m.y = this.ground;
      }
    }
    m.stride = nature.stride * mix(0.75, 1.15, clamp(this.speed / (nature.stride * 7), 0, 1));
    m.step += ((this.speed * 0.6) / (m.stride * m.scale)) * dt;
    m.gait += ((wanted > 0 || this.speed > 0.03 ? 1 : 0) - m.gait) * share(dt, 12);
    // The head waits while the body passes under it, then shoots forward: twice in each stride.
    const p = (((m.step * 2) % 1) + 1) % 1;
    const reach = (m.stride / 1.2) * 0.72;
    const bob = (p < 0.72 ? 0.5 - p / 0.72 : smooth(0.72, 1, p) - 0.5) * reach * (this.kind === 'mynah' ? 0.55 : 1);
    m.thrust += (bob * m.gait + this.act.thrust * (m.time < this.until ? 1 : 0) - m.thrust) * share(dt, this.act.thrust ? 34 : 60);
    m.open += (this.act.open - m.open) * share(dt, 13);
    if (this.act.open > 0) m.beat += nature.beats * dt * 0.85;
    m.power += ((this.act.open > 0 ? 0.6 : 1) - m.power) * share(dt, 10);
    m.tuck = 0;
    m.pitch += -m.pitch * share(dt, 14);
    m.roll += -m.roll * share(dt, 14);
    m.fan += -m.fan * share(dt, 6);
    m.tail += -m.tail * share(dt, 8);
  }

  private fliesOn(dt: number, world: Underfoot): void {
    const { m, kind } = this;
    const f = this.flight!;
    const nature = NATURE[kind];
    const arrived = f.step(dt);
    m.x = f.at.x;
    m.y = f.at.y;
    m.z = f.at.z;
    const flat = Math.hypot(f.way.x, f.way.z);
    const before = m.yaw;
    if (flat > 0.15) m.yaw += angleTo(m.yaw, yawTo(f.way.x, f.way.z)) * share(dt, 14);
    const turning = angleTo(before, m.yaw) / Math.max(dt, 0.001);
    this.bank += (clamp(turning * f.speed * 0.09, -0.95, 0.95) - this.bank) * share(dt, 6);
    m.roll = this.bank;
    const slow = f.lands ? smooth(kind === 'egret' ? 5 : 3, 0.2, f.left) : 0;
    const start = smooth(3, 0, f.gone);
    m.open += (1 - m.open) * share(dt, 26);
    m.tuck += ((slow > 0.35 || f.gone < 0.35 ? 0 : 1) - m.tuck) * share(dt, 9);
    m.pitch += (Math.atan2(f.way.y, Math.max(flat, 0.2)) * 0.6 * (1 - slow) - m.pitch) * share(dt, 9);
    m.tilt += (slow * 0.95 + start * 0.45 - m.tilt) * share(dt, 11);
    m.crouch += -m.crouch * share(dt, 14);
    m.fan += (Math.max(slow, start * 0.7) - m.fan) * share(dt, 10);
    m.tail += (-slow * 0.4 - m.tail) * share(dt, 9);
    // Hard work going up and slowing down. Between those it may glide.
    const effort = clamp(0.55 + f.way.y * 1.1 + start * 0.6 + slow * 0.5, 0, 1);
    const glides = kind !== 'mynah' && effort < 0.6 && Math.sin(m.time * 0.9 + this.own * 6) > 0.35;
    m.power += ((glides ? 0.04 : 0.55 + effort * 0.45) - m.power) * share(dt, 8);
    m.beat += nature.beats * mix(0.8, 1.2, effort) * dt;
    m.gait += -m.gait * share(dt, 14);
    m.thrust += -m.thrust * share(dt, 14);
    const under = world.groundAt(m.x, m.z, m.y - 0.55);
    if (under) this.ground = under.height;
    if (arrived) {
      this.flight = null;
      this.landed = 0;
      this.ground = m.y;
    }
  }

  get y(): number {
    return this.m.y;
  }
  pose(out: Float32Array, offset: number): void {
    POSERS[this.kind].pose(this.m, out, offset);
  }
}
