import { Vector3, type Object3D } from 'three';
import { Bird, PECK } from './bird.ts';
import { angleTo, clamp, smooth } from './pose.ts';
import { Dice, share, type Scene } from './scene.ts';
import { clearFlight, type Spot } from './spots.ts';
import { MYNAH } from './rigs.ts';

/** Top of the bar just inside the brake lever, in the steering's own metres. See src/modules/bike/model.ts. */
const PERCH = new Vector3(0.112, 0.1635, -0.04);
/** The bar climbs this much for each metre outwards. */
const CLIMB = 0.46;
/** Seconds of standing still before it comes. */
const PATIENCE = 3.4;

type Mood = 'away' | 'coming' | 'perched' | 'leaving';

/** The mynah that lands on the handlebar when you stop. */
export class Perch {
  readonly bird: Bird;
  mood: Mood = 'away';
  private readonly dice: Dice;
  private readonly at = new Vector3();
  private readonly right = new Vector3();
  /** When it may come again. */
  private free = 0;
  private stay = 0;
  private next = 0;
  /** Facing against straight back at the rider, now and wanted, and the height of the hop between them. */
  private facing = 0;
  private wanted = 0;
  private hop = 0;
  private chirps = 0;
  private chirp = 0;
  private wobble = 0;
  /** Where the bar was when it set off, so that it can follow a bike that rolls a little. */
  private readonly aim = new Vector3();

  constructor(seed: number) {
    this.dice = new Dice(seed);
    this.bird = new Bird('mynah', { x: 0, y: -50, z: 0 }, 0, this.dice);
    this.bird.shade = 0;
  }
  get here(): boolean {
    return this.mood !== 'away';
  }
  clear(): void {
    this.mood = 'away';
    this.bird.flight = null;
    this.free = 0;
  }

  /** `cat` is true when one is on its way over, which no mynah waits for. */
  update(dt: number, scene: Scene, steering: Object3D | null, cat: boolean): void {
    const { rider, now, world } = scene;
    const { bird, dice } = this;
    const { m } = bird;
    if (!steering) return this.clear();
    if (this.mood === 'away') {
      if (cat || now < this.free || rider.still < PATIENCE) return;
      this.locate(steering);
      this.come(world, rider, dice);
      return;
    }
    this.locate(steering);
    const upset = rider.speed > 2.3 || rider.rang || cat;

    if (this.mood === 'coming') {
      if (upset || rider.speed > 0.8) {
        this.leave(scene);
      } else {
        const f = bird.flight!;
        bird.update(dt, scene);
        // The bar may have moved since it set off.
        const k = smooth(6, 0, f.left);
        m.x += (this.at.x - this.aim.x) * k;
        m.y += (this.at.y - this.aim.y) * k;
        m.z += (this.at.z - this.aim.z) * k;
        m.footL = m.footR = 0;
        if (!bird.flight) {
          this.mood = 'perched';
          this.facing = clamp(angleTo(this.back(), m.yaw), -1, 1);
          this.wanted = dice.between(-0.3, 0.3);
          this.stay = now + dice.between(38, 65);
          this.next = now + 1.3;
          this.chirps = 0;
        }
      }
    } else if (this.mood === 'perched') {
      if (upset || now > this.stay || Math.abs(this.right.y) > 0.4) this.leave(scene);
      else {
        this.sits(dt, scene);
        return;
      }
    }
    if (this.mood === 'leaving') {
      m.footL += -m.footL * share(dt, 12);
      m.footR += -m.footR * share(dt, 12);
      m.grip = 0;
      bird.update(dt, scene);
      if (!bird.flight) {
        this.mood = 'away';
        this.free = now + dice.between(25, 50);
      }
    }
  }

  /** Where the bar is now. */
  private locate(steering: Object3D): void {
    steering.updateWorldMatrix(true, false);
    this.at.copy(PERCH).applyMatrix4(steering.matrixWorld);
    this.right.setFromMatrixColumn(steering.matrixWorld, 0).normalize();
  }
  /** rotation.y for looking straight back at the rider. */
  private back(): number {
    return Math.atan2(-this.right.z, this.right.x) + Math.PI;
  }

  private come(world: Scene['world'], rider: Scene['rider'], dice: Dice): void {
    const { at, bird } = this;
    const { m } = bird;
    const [rx, rz] = [-rider.fz, rider.fx];
    const p = (ahead: number, out: number, up: number): Spot => ({ x: at.x + rider.fx * ahead + rx * out, y: at.y + up, z: at.z + rider.fz * ahead + rz * out });
    const side = dice.chance(0.6) ? 1 : -1;
    const ways = [[p(17, 8 * side, 4.5), p(8, 3.6 * side, 1.7)], [p(17, -8 * side, 4.5), p(8, -3.6 * side, 1.7)], [p(16, 1, 5), p(7, 0.5, 2)], [p(5, 3 * side, 9), p(3.4, 1.4 * side, 3.2)]] as const;
    const way = ways.find(([a, b]) => clearFlight(world, a, b) && clearFlight(world, b, at)) ?? ways[3];
    Object.assign(m, { x: way[0].x, y: way[0].y, z: way[0].z, open: 1, tuck: 1, footL: 0, footR: 0, grip: 0 });
    m.yaw = Math.atan2(-(way[1].x - way[0].x), -(way[1].z - way[0].z));
    bird.fly([way[1], p(2.2, 0.35 * side, 0.42), p(0.5, 0.05 * side, 0.1), { x: at.x, y: at.y, z: at.z }]);
    bird.flight!.speed = 8;
    bird.flight!.gone = 0.01;
    this.aim.copy(at);
    this.mood = 'coming';
  }

  private leave(scene: Scene): void {
    const { bird, dice } = this;
    const { rider } = scene;
    const { m } = bird;
    const side = dice.chance(0.5) ? 1 : -1;
    const [rx, rz] = [-rider.fz * side, rider.fx * side];
    const p = (ahead: number, out: number, up: number): Spot => ({ x: m.x + rider.fx * ahead + rx * out, y: m.y + up, z: m.z + rider.fz * ahead + rz * out });
    const quick = 1 + Math.min(1.5, rider.speed * 0.4);
    const ways = [[p(2.4 * quick, 1.6, 1.1), p(9 * quick, 7, 4), p(20, 26, 8), p(14, 52, 13)], [p(2.4 * quick, -1.6, 1.1), p(9 * quick, -7, 4), p(20, -26, 8), p(14, -52, 13)], [p(2, 1, 2), p(5, 3, 9), p(4, 14, 20), p(-10, 30, 32)]];
    const way = ways.find((w) => w.every((s, i) => clearFlight(scene.world, i ? w[i - 1]! : { x: m.x, y: m.y, z: m.z }, s))) ?? ways[2]!;
    bird.fly(way, false);
    this.mood = 'leaving';
    scene.say('wings-small', m.x, m.y, m.z);
  }

  private sits(dt: number, scene: Scene): void {
    const { rider, now, say } = scene;
    const { bird, dice, at } = this;
    const { m } = bird;
    const eyes = { x: rider.x - rider.fx * 0.15, y: rider.y + 1.55, z: rider.z - rider.fz * 0.15 };
    bird.watch = eyes;

    // Something new every second or three.
    if (now > this.next && !bird.busy) {
      this.next = now + dice.between(0.9, 3.2);
      const roll = dice.roll();
      if (rider.speed > 0.4) this.next = now + 0.2;
      else if (roll < 0.26) {
        this.chirps = 2 + Math.floor(dice.roll() * 3);
        this.next += 1;
      } else if (roll < 0.46) this.wanted = clamp(this.wanted + (dice.chance(0.5) ? 1 : -1) * dice.between(0.3, 0.7), -0.65, 0.65);
      // A closer look at the bar, the bell and the display.
      else if (roll < 0.66) bird.do({ nod: 1.75, tilt: -0.4, crouch: 0.012 }, dice.between(0.14, 0.5), 22);
      else if (roll < 0.78) bird.do({ fluff: 1, crouch: 0.004 }, 1.1, 8);
      else if (roll < 0.87) bird.do({ ...PECK.mynah, nod: 1.2, tilt: 0.25 }, 0.5, 9);
    }
    if (this.chirps > 0 && now > this.chirp) {
      this.chirp = now + dice.between(0.24, 0.42);
      this.chirps--;
      bird.do({ jaw: 1, tilt: 0.14, nod: -0.22, fluff: 0.5 }, 0.13, 22);
      say('myna-chirp', m.x, m.y + 0.18, m.z);
    }
    // Rolling away slowly: half-open wings to keep its balance.
    this.wobble += ((rider.speed > 0.25 ? 1 : 0) - this.wobble) * share(dt, 5);
    if (this.wobble > 0.3) bird.do({ open: 0.42, tilt: 0.12 + Math.sin(now * 5) * 0.14, crouch: 0.012 }, 0.15, 14);

    // It turns with a little hop, never by sliding.
    const far = Math.abs(this.wanted - this.facing);
    if (far > 0.02) {
      if (this.hop <= 0) this.hop = 0.16;
      this.facing += clamp(this.wanted - this.facing, -dt * 5, dt * 5);
    }
    this.hop = Math.max(0, this.hop - dt);

    bird.update(dt, scene);
    const yaw = this.back() + this.facing;
    m.yaw = yaw;
    const { scale } = m;
    // Standing across a bar that climbs outwards, one foot is higher than the other.
    const across = Math.cos(this.facing + Math.PI) * MYNAH.toes[0] * scale;
    m.footR = (across * CLIMB + this.right.y * across) / scale;
    m.footL = -m.footR;
    m.grip += (1 - m.grip) * share(dt, 10);
    const toes = MYNAH.toes[2] * scale;
    m.x = at.x - Math.sin(yaw) * toes;
    m.z = at.z - Math.cos(yaw) * toes;
    m.y = at.y - 0.002 + Math.sin((1 - this.hop / 0.16) * Math.PI) * 0.022 * (this.hop > 0 ? 1 : 0);
    m.pitch = m.roll = 0;
    [bird.x, bird.z, bird.yaw, bird.shade] = [m.x, m.z, yaw, 0];
  }
}
