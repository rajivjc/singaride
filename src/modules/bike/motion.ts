import { Vector3 } from 'three';
import type { BikePose } from './physics.ts';
import { TUNING } from './tuning.ts';

/**
 * The small movements of a real ride: the push of each pedal stroke, the
 * hands correcting the balance, and the road coming up through the wheels.
 * They only change what is drawn. The bike still goes exactly where the
 * physics puts it.
 *
 * Metres and radians. Right, up and forwards are +x, +y and -z.
 */

/** With normal pedalling, and what a full sprint adds. */
const STROKE = {
  /** The bike tips away from the foot that pushes, and the rider leans over it. */
  rock: [0.0085, 0.013],
  sway: [0.008, 0.006],
  bob: [0.003, 0.0025],
  roll: [0.0042, 0.003],
  nod: [0.0015, 0.001],
  steer: [0.007, 0.012],
} as const;

/** How rough each surface is, next to asphalt. */
const ROUGHNESS: Record<string, number> = {
  road: 1, cyclepath: 0.8, footpath: 1.5, plaza: 1.6, boardwalk: 2.6, land: 4.5, grass: 4.5, sand: 3.5,
};
/** Asphalt: fine bumps and long, low waves. Height each way, and metres from one to the next. */
const FINE = { height: 0.0008, length: 0.55 };
const WAVES = { height: 0.003, length: 3.7 };

/** Balancing takes more steering the slower the bike goes. */
const BALANCE = { slow: 0.04, fast: 0.005, fade: 2.4 };

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const approach = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);

/** A fixed random number from -1 to 1 for each whole number. */
function dice(i: number): number {
  const s = Math.sin(i * 127.1 + 11.7) * 43758.5453;
  return (s - Math.floor(s)) * 2 - 1;
}
/** Smooth from one to the next. */
function wander(at: number): number {
  const i = Math.floor(at);
  const f = at - i;
  const t = f * f * f * (f * (f * 6 - 15) + 10);
  return dice(i) + (dice(i + 1) - dice(i)) * t;
}

/** A weight on a spring, which takes knocks as changes of speed. */
class Spring {
  at = 0;
  private speed = 0;
  private readonly stiffness: number;
  private readonly damping: number;
  private readonly limit: number;

  constructor(perSecond: number, damping: number, limit: number) {
    const turn = perSecond * Math.PI * 2;
    this.stiffness = turn * turn;
    this.damping = 2 * damping * turn;
    this.limit = limit;
  }

  update(dt: number, knock: number): void {
    this.speed += knock;
    for (let left = Math.min(dt, 0.1); left > 1e-6; left -= 1 / 120) {
      const step = Math.min(left, 1 / 120);
      this.speed -= (this.at * this.stiffness + this.speed * this.damping) * step;
      this.at += this.speed * step;
    }
    const held = clamp(this.at, -this.limit, this.limit);
    if (held !== this.at) this.speed = 0;
    this.at = held;
  }

  rest(): void {
    this.at = this.speed = 0;
  }
}

export class RideMotion {
  /** Added to the bike's own pose. */
  lift = 0;
  pitch = 0;
  rock = 0;
  steer = 0;
  /** Where the rider's body goes, next to a rider who sits still on a bike that doesn't rock. */
  readonly body = new Vector3();
  /** How the rider's view turns: up, left and anticlockwise are positive, as in three.js. */
  readonly view = { pitch: 0, yaw: 0, roll: 0 };

  private readonly bounce = new Spring(2, 0.4, 0.028);
  private readonly surge = new Spring(1.1, 0.7, 0.035);
  private travelled = 0;
  private time = 0;
  private roughness = 1;
  /** The last frame's height and speeds, or null after a jump. */
  private last: { y: number; speed: number; lift: number; rising: number; shaking: number } | null = null;

  /** Forget the last frame, because the bike has been put somewhere else. */
  settle(): void {
    this.last = null;
    this.bounce.rest();
    this.surge.rest();
  }

  /** `effort` is 0 coasting, 1 pedalling and 2 sprinting. `crank` is the turn of the cranks, 0 with the left foot in front. */
  update(dt: number, pose: Readonly<BikePose>, effort: number, crank: number, surface: string): void {
    if (dt <= 0) return;
    this.time += dt;
    this.travelled += pose.speed * dt;
    this.roughness += ((ROUGHNESS[surface] ?? 1) - this.roughness) * approach(8, dt);
    const speed = Math.abs(pose.speed);
    const rolling = Math.min(speed / 1.5, 1);

    // Each foot pushes hardest a little after it passes the front.
    const push = Math.cos(crank - 0.25);
    const twice = Math.cos(2 * (crank - 0.25));
    const seated = Math.min(effort, 1);
    const sprint = Math.max(0, effort - 1);
    const stroke = ([base, more]: readonly [number, number]) => base * seated + more * sprint;

    const balance = (BALANCE.slow * Math.exp(-speed / BALANCE.fade) + BALANCE.fast) * rolling;
    const wobble = wander(this.time * 1.3) * balance;
    this.steer = push * stroke(STROKE.steer) * rolling + wobble;
    // Turning the bars under the bike tips it the other way.
    this.rock = push * stroke(STROKE.rock) - wobble * 0.35;

    const rear = this.road(this.travelled);
    const front = this.road(this.travelled + TUNING.wheelbase);
    this.lift = rear;
    this.pitch = (front - rear) / TUNING.wheelbase;

    // Arms, legs and back take up most of what the bike does.
    const last = this.last ?? { y: pose.y, speed: pose.speed, lift: this.lift, rising: 0, shaking: 0 };
    const rising = clamp((pose.y - last.y) / dt, -2, 2);
    const shaking = (this.lift - last.lift) / dt;
    this.bounce.update(dt, -0.12 * (rising - last.rising) - 0.5 * (shaking - last.shaking));
    this.surge.update(dt, clamp((pose.speed - last.speed) * 0.17, -0.4, 0.4));
    this.last = { y: pose.y, speed: pose.speed, lift: this.lift, rising, shaking };

    this.body.set(
      -push * stroke(STROKE.sway) + wander(this.time * 0.45 + 50) * 0.004 * rolling,
      twice * stroke(STROKE.bob) + this.bounce.at,
      this.surge.at,
    );
    this.view.roll = push * stroke(STROKE.roll) + wander(this.time * 0.4 + 90) * 0.004 * rolling;
    this.view.yaw = wander(this.time * 0.5 + 130) * 0.004 * rolling;
    this.view.pitch = this.surge.at * 0.35 + this.bounce.at * 0.25 + this.pitch * 0.12 + twice * stroke(STROKE.nod);
  }

  private road(at: number): number {
    return this.roughness * (wander(at / FINE.length) * FINE.height + wander(at / WAVES.length + 700) * WAVES.height);
  }
}
