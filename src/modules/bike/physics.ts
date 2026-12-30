import type { Blocker, World } from '../../core/module.ts';
import { SURFACES, type Surface } from '../../world/surfaces.ts';
import { TUNING as T } from './tuning.ts';

export interface BikeInput {
  /** -1 left to 1 right. */
  steer: number;
  /** 0 to 1. */
  pedal: number;
  /** 0 to 1. Brakes only. */
  brake: number;
  /** Brakes, then walks the bike backwards once it has stopped. */
  back: boolean;
  sprint: boolean;
}

export const NO_INPUT: Readonly<BikeInput> = { steer: 0, pedal: 0, brake: 0, back: false, sprint: false };

/** The rear tyre's contact point plus everything needed to draw the bike. */
export interface BikePose {
  x: number;
  y: number;
  z: number;
  /** Clockwise from north (-z), like a compass. */
  heading: number;
  /** Nose up is positive. */
  pitch: number;
  /** Leaning right is positive. */
  lean: number;
  /** Handlebar angle, right is positive. */
  steer: number;
  /** Signed: negative when walking backwards. */
  speed: number;
  yawRate: number;
}

interface Contact {
  nx: number;
  nz: number;
}

interface Overlap extends Contact {
  depth: number;
}

interface Footing {
  y: number;
  surface: Surface;
}

const ASPHALT = SURFACES.find((s) => s.name === 'road')!;

const STEP = 1 / 120;
/** Longer stalls (a background tab) are dropped rather than simulated. */
const MAX_FRAME = 0.1;
/** How far from the asked-for spot a spawn may end up, in metres. */
const SPAWN_SEARCH = 200;
/** How fast the bike settles after a change of slope, per second. */
const SETTLE = 25;
/** How hard a car's shove feels, as the speed of a knock against a wall. */
const SHOVE = 3;
const POSE_KEYS = ['x', 'y', 'z', 'heading', 'pitch', 'lean', 'steer', 'speed', 'yawRate'] as const;

interface BodyCircle {
  /** Along the bike, from rear axle (0) to front axle (1). */
  t: number;
  radius: number;
  /** Heights above the rear tyre. */
  bottom: number;
  top: number;
  /** Height of the part that has to stay clear, which swings sideways as the bike leans. */
  leansAt: number;
}

const low = { radius: T.bodyRadius, bottom: T.bodyBottom, top: T.bodyTop, leansAt: 0 };
const high = { radius: T.armRadius, bottom: T.armBottom, top: T.bodyTop, leansAt: T.armBottom };
/** Seen from above: the two wheels to the edge of their tyres, the rider, elbows, handlebar and head. */
const BODY: readonly BodyCircle[] = [
  { ...low, t: -T.wheelOverhang },
  { ...low, t: 0.5 },
  { ...low, t: 1 + T.wheelOverhang },
  { ...high, t: T.elbowsAt },
  { ...high, t: T.handlebarAt },
  // Only matters in a lean, when the head is further out than the hands.
  { t: 0.5, radius: T.headRadius, bottom: T.headBottom, top: T.bodyTop, leansAt: T.headHeight },
];

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const approach = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);

export class BikePhysics {
  /** Latest simulated pose. Draw `renderPose()` instead, which is smooth between steps. */
  readonly pose: BikePose = {
    x: 0, y: 0, z: 0, heading: 0, pitch: 0, lean: 0, steer: 0, speed: 0, yawRate: 0,
  };
  surface: Surface = ASPHALT;
  airborne = false;
  /** Faster than this, the bike eases down. Pedalling can't take it higher. */
  pace = Infinity;
  /** From 0 to 1: a burst of speed for whoever pedals. */
  boost = 0;
  /** Speed of the hardest knock since the last `takeImpact()`. */
  private impact = 0;

  private readonly previous: BikePose = { ...this.pose };
  private readonly rendered: BikePose = { ...this.pose };
  private accumulator = 0;
  /** Smoothed steering input, -1 to 1. */
  private steerInput = 0;
  private reverseHold = 0;
  private sinceContact = 1;
  private sinceShove = 1;
  private fallSpeed = 0;
  /** Decaying height error that turns kerbs into bumps instead of jumps. */
  private bump = 0;
  private previousBump = 0;
  /**
   * How far the bike rides above the ground where the slope has just changed. Tyres and knees round off such a
   * break: the bike keeps its climb for a moment, and then settles.
   */
  private float = 0;
  private floatSpeed = 0;
  /** Metres a second up, along the ground. */
  private climb = 0;
  private groundRear = 0;
  private groundFront = 0;

  /** Everything solid within reach of the current step. */
  private nearby: Blocker[] = [];

  private trail: { x: number; y: number; z: number; heading: number }[] = [];
  private sinceTrail = 0;

  private readonly world: Pick<World, 'groundAt' | 'blockersNear'>;

  constructor(world: Pick<World, 'groundAt' | 'blockersNear'>) {
    this.world = world;
  }

  /** Puts the bike at the nearest rideable spot. False, and nothing moves, if there is none. */
  spawn(x: number, y: number, z: number, heading: number): boolean {
    const spot = this.findFreeSpot(x, y, z, heading);
    if (!spot) return false;
    this.place(spot.x, spot.y, spot.z, heading);
    this.trail = [{ ...spot, heading }];
    return true;
  }

  /** Back along the way you came. Repeated calls go further back. */
  reset(): void {
    // The newest point may be right where the rider got stuck.
    if (this.trail.length > 1) this.trail.pop();
    const spot = this.trail[this.trail.length - 1];
    if (spot) this.place(spot.x, spot.y, spot.z, spot.heading);
  }

  update(dt: number, input: Readonly<BikeInput>): void {
    this.accumulator += Math.min(dt, MAX_FRAME);
    while (this.accumulator >= STEP) {
      this.accumulator -= STEP;
      copyPose(this.previous, this.pose);
      this.previousBump = this.bump + this.float;
      this.step(STEP, input);
    }
  }

  renderPose(): Readonly<BikePose> {
    const t = this.accumulator / STEP;
    for (const key of POSE_KEYS) {
      this.rendered[key] = this.previous[key] + (this.pose[key] - this.previous[key]) * t;
    }
    // Between two steps like the height itself, or the bike would leap by the whole kerb for one frame.
    this.rendered.y += this.previousBump + (this.bump + this.float - this.previousBump) * t;
    return this.rendered;
  }

  /** Rubs along something, or did so a moment ago. */
  get touches(): boolean {
    return this.sinceContact < 0.1;
  }

  takeImpact(): number {
    const impact = this.impact;
    this.impact = 0;
    return impact;
  }

  private step(dt: number, input: Readonly<BikeInput>): void {
    const p = this.pose;
    this.sinceContact += dt;
    this.sinceShove += dt;
    if (!this.airborne) {
      this.updateSpeed(dt, input);
      this.updateSteering(dt, input);
    }

    const fromX = p.x;
    const fromZ = p.z;
    const fromHeading = p.heading;
    const travel = p.speed * Math.cos(p.pitch) * dt;
    const midHeading = p.heading + (p.yawRate * dt) / 2;
    p.x += Math.sin(midHeading) * travel;
    p.z -= Math.cos(midHeading) * travel;
    p.heading += p.yawRate * dt;

    this.findNearby();
    const contact = this.pushOutOfObstacles() ?? this.pushOffEdges();
    if (contact) this.applyContact(contact, fromX, fromZ, fromHeading, travel, dt);

    const rear = this.rideable(p.x, p.z, this.groundRear);
    const front = this.rideable(...this.along(1), this.groundFront);
    if (rear && front && !this.overlapsObstacle()) {
      this.followGround(rear, front, dt);
    } else {
      // Wedged. The last pose was fine, so stay there.
      p.x = fromX;
      p.z = fromZ;
      p.heading = fromHeading;
      p.speed = 0;
    }

    this.leaveTrail(dt);
  }

  private updateSpeed(dt: number, input: Readonly<BikeInput>): void {
    const p = this.pose;
    const braking = input.back ? 1 : clamp(input.brake, 0, 1);

    this.reverseHold = input.back && p.speed <= 0.05 ? this.reverseHold + dt : 0;
    if (this.reverseHold > T.reverseDelay) {
      p.speed = Math.max(-T.reverseSpeed, p.speed - 3 * dt);
      return;
    }

    let force = 0;
    if (braking === 0 && input.pedal > 0 && p.speed <= this.pace) {
      const power = (input.sprint ? T.sprintPower : T.cruisePower) * clamp(input.pedal, 0, 1);
      force = Math.min(T.maxAccel, power / Math.max(p.speed, 0.5));
      if (this.pace === Infinity) force += T.boostAccel * this.boost * clamp((T.boostSpeed - p.speed) / T.boostEase, 0, 1);
    }
    force -= T.gravity * T.slopeEffect * Math.sin(p.pitch);

    const drag = T.rollingDrag * this.surface.drag + T.airDrag * p.speed * p.speed + braking * T.brakeDecel * this.surface.grip;
    // Feet are down at a standstill, so a slope alone never rolls the bike away.
    if (Math.abs(p.speed) < 0.05 && !(input.pedal > 0 && braking === 0)) {
      p.speed = 0;
      return;
    }
    const before = p.speed;
    p.speed += force * dt;
    // Drag slows the bike but never reverses it. Rolling backwards is always braked.
    const resist = (p.speed < 0 ? drag + 4 : drag) * dt;
    p.speed = Math.abs(p.speed) <= resist ? 0 : p.speed - Math.sign(p.speed) * resist;
    p.speed = Math.min(p.speed, T.maxSpeed, Math.max(this.pace, before - T.walkingDecel * dt));
  }

  private updateSteering(dt: number, input: Readonly<BikeInput>): void {
    const p = this.pose;
    const target = clamp(input.steer, -1, 1);
    const releasing = Math.abs(target) < Math.abs(this.steerInput) || target * this.steerInput < 0;
    this.steerInput += (target - this.steerInput) * approach(releasing ? T.steerOut : T.steerIn, dt);

    const v = Math.max(Math.abs(p.speed), 0.01);
    const curvature = this.steerInput * Math.min(
      Math.tan(T.maxSteer) / T.wheelbase,
      T.maxYawRate / v,
      (T.maxLateralAccel * this.surface.grip) / (v * v),
    );
    p.yawRate = p.speed * curvature;
    p.steer = Math.atan(curvature * T.wheelbase);
    const lean = Math.atan((p.speed * p.yawRate) / T.gravity);
    p.lean += (lean - p.lean) * approach(T.leanResponse, dt);
  }

  /** A point on the bike's centre line: 0 is the rear axle, 1 the front. */
  private along(t: number): [number, number] {
    const p = this.pose;
    return [
      p.x + Math.sin(p.heading) * T.wheelbase * t,
      p.z - Math.cos(p.heading) * T.wheelbase * t,
    ];
  }

  /**
   * Moves one point of the bike. A push at one end mostly turns the bike,
   * which is what makes it line up with a wall and slide instead of sticking.
   */
  private pushPoint(t: number, dx: number, dz: number): void {
    const p = this.pose;
    const [fx, fz] = this.along(1);
    const rearShare = t < 0.5 ? 1 : Math.max(0, 1 - t) * 2;
    const frontShare = t > 0.5 ? 1 : Math.max(0, t) * 2;
    const rx = p.x + dx * rearShare;
    const rz = p.z + dz * rearShare;
    const nx = fx + dx * frontShare;
    const nz = fz + dz * frontShare;
    const heading = Math.atan2(nx - rx, -(nz - rz));
    p.heading += wrapAngle(heading - p.heading);
    // Keep the wheelbase, centred on where the two ends ended up.
    const cx = (rx + nx) / 2;
    const cz = (rz + nz) / 2;
    p.x = cx - (Math.sin(p.heading) * T.wheelbase) / 2;
    p.z = cz + (Math.cos(p.heading) * T.wheelbase) / 2;
  }

  /** One query a step, with slack for being pushed around, rather than one per contact test. */
  private findNearby(): void {
    const sway = T.headHeight * Math.abs(Math.sin(this.pose.lean));
    this.nearby = this.world.blockersNear(...this.along(0.5), T.wheelbase / 2 + T.armRadius + sway + 0.5);
  }

  private pushOutOfObstacles(): Contact | null {
    let nx = 0;
    let nz = 0;
    for (let pass = 0; pass < 6; pass++) {
      let touched = false;
      for (const part of BODY) {
        const hit = this.deepestOverlap(part);
        if (!hit) continue;
        touched = true;
        nx += hit.nx * hit.depth;
        nz += hit.nz * hit.depth;
        this.pushPoint(part.t, hit.nx * (hit.depth + 1e-4), hit.nz * (hit.depth + 1e-4));
      }
      if (!touched) break;
    }
    const length = Math.hypot(nx, nz);
    return length > 0 ? { nx: nx / length, nz: nz / length } : null;
  }

  private overlapsObstacle(): boolean {
    return BODY.some((part) => (this.deepestOverlap(part)?.depth ?? 0) > 0.01);
  }

  private deepestOverlap({ t, radius, bottom, top, leansAt }: BodyCircle): Overlap | null {
    const p = this.pose;
    const aside = Math.sin(p.lean) * leansAt;
    let [x, z] = this.along(t);
    x += Math.cos(p.heading) * aside;
    z += Math.sin(p.heading) * aside;
    let best: Overlap | null = null;
    for (const b of this.nearby) {
      if (b.bottom > p.y + top || b.top < p.y + bottom) continue;
      let overlap: Overlap | null;
      if (b.kind === 'circle') overlap = this.overlapPoint(x, z, b.x, b.z, radius + b.radius);
      else if (b.kind === 'wall') overlap = this.overlapPoint(x, z, ...nearestOnSegment(x, z, b.ax, b.az, b.bx, b.bz), radius);
      else overlap = this.overlapRing(x, z, b.points, radius);
      if (overlap && (!best || overlap.depth > best.depth)) best = overlap;
    }
    return best;
  }

  private overlapPoint(x: number, z: number, cx: number, cz: number, reach: number): Overlap | null {
    const dx = x - cx;
    const dz = z - cz;
    const distance = Math.hypot(dx, dz);
    if (distance >= reach) return null;
    if (distance > 1e-6) return { nx: dx / distance, nz: dz / distance, depth: reach - distance };
    const { heading } = this.pose;
    return { nx: -Math.sin(heading), nz: Math.cos(heading), depth: reach };
  }

  /** Rings are solid, so a point inside is pushed out through the nearest side. */
  private overlapRing(x: number, z: number, points: Float32Array, radius: number): Overlap | null {
    let nearest = Infinity;
    let cx = 0;
    let cz = 0;
    let inside = false;
    const n = points.length;
    for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
      const [ax, az, bx, bz] = [points[j], points[j + 1], points[i], points[i + 1]];
      const [px, pz] = nearestOnSegment(x, z, ax, az, bx, bz);
      const distance = Math.hypot(x - px, z - pz);
      if (distance < nearest) {
        nearest = distance;
        cx = px;
        cz = pz;
      }
      if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
    }
    if (!inside || nearest < 1e-6) return this.overlapPoint(x, z, cx, cz, radius);
    return { nx: (cx - x) / nearest, nz: (cz - z) / nearest, depth: nearest + radius };
  }

  /** Water, unloaded ground, high ledges and deep drops all behave like a wall. */
  private pushOffEdges(): Contact | null {
    const p = this.pose;
    for (const t of p.speed >= 0 ? [1, 0] : [0, 1]) {
      const nearY = t === 1 ? this.groundFront : this.groundRear;
      const [x, z] = this.along(t);
      if (this.rideable(x, z, nearY)) continue;
      let nx = 0;
      let nz = 0;
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const sx = Math.sin(a);
        const sz = -Math.cos(a);
        if (!this.rideable(x + sx * 0.5, z + sz * 0.5, nearY)) continue;
        nx += sx;
        nz += sz;
      }
      const length = Math.hypot(nx, nz);
      if (length < 1e-3) return null;
      nx /= length;
      nz /= length;
      for (let i = 0; i < 6 && !this.rideable(...this.along(t), nearY); i++) {
        this.pushPoint(t, nx * 0.03, nz * 0.03);
      }
      return { nx, nz };
    }
    return null;
  }

  /** Copied, because the world may reuse the object it returns. */
  private footing(x: number, z: number, nearY: number): Footing | null {
    const hit = this.world.groundAt(x, z, nearY);
    return hit?.surface.rideable ? { y: hit.height, surface: hit.surface } : null;
  }

  private rideable(x: number, z: number, nearY: number): Footing | null {
    const ground = this.footing(x, z, nearY);
    if (!ground) return null;
    const rise = ground.y - nearY;
    return rise <= T.maxStepUp && rise >= -T.maxDrop ? ground : null;
  }

  private applyContact(
    contact: Contact, fromX: number, fromZ: number, fromHeading: number, travel: number, dt: number,
  ): void {
    const p = this.pose;
    const dx = Math.sin(fromHeading);
    const dz = -Math.cos(fromHeading);
    const headOn = Math.max(0, -(dx * contact.nx + dz * contact.nz) * Math.sign(p.speed));
    // Moved further than its own speed explains, so something drove into the bike.
    const pushed = (p.x - fromX) * contact.nx + (p.z - fromZ) * contact.nz;
    if (pushed > 0.015 + Math.abs(travel) * 1.5) {
      if (this.sinceShove > 0.8) this.impact = Math.max(this.impact, SHOVE);
      this.sinceShove = 0;
    }
    if (this.sinceContact > 0.15) {
      const knock = Math.abs(p.speed) * headOn;
      this.impact = Math.max(this.impact, knock);
      if (headOn > 0.8) {
        p.speed *= -0.18;
      } else {
        // A glancing touch keeps the speed that runs along the wall.
        p.speed *= Math.sqrt(1 - headOn * headOn);
      }
    } else if (travel !== 0) {
      // Still rubbing: bleed off whatever speed the wall is not letting through.
      const moved = (p.x - fromX) * dx + (p.z - fromZ) * dz;
      const lost = clamp(1 - moved / travel, 0, 1);
      p.speed -= p.speed * lost * approach(8, dt);
    }
    this.sinceContact = 0;
  }

  private followGround(rear: Footing, front: Footing, dt: number): void {
    const p = this.pose;
    const ground = rear.y;
    if (this.airborne || p.y - ground > T.fallDrop) {
      this.airborne = true;
      this.climb = 0;
      this.fallSpeed += T.gravity * dt;
      p.y -= this.fallSpeed * dt;
      if (p.y <= ground) {
        p.y = ground;
        this.impact = Math.max(this.impact, this.fallSpeed * 0.6);
        this.airborne = false;
        this.fallSpeed = 0;
      }
    } else {
      const change = ground - p.y;
      // More than the slope under the wheels accounts for, so it is a kerb: ease over it.
      const step = change - p.speed * dt * Math.sin(p.pitch);
      if (Math.abs(step) > 0.03) this.bump = clamp(this.bump - step, -T.maxStepUp, T.fallDrop);
      else {
        this.floatSpeed += this.climb - change / dt;
        this.climb = change / dt;
      }
      p.y = ground;
    }
    this.floatSpeed -= (SETTLE * SETTLE * this.float + 2 * SETTLE * this.floatSpeed) * dt;
    this.float = clamp(this.float + this.floatSpeed * dt, -0.04, 0.04);
    this.bump *= Math.exp(-16 * dt);
    this.groundRear = p.y;
    this.groundFront = front.y;
    const slope = Math.atan2(front.y - rear.y, T.wheelbase);
    p.pitch += (slope - p.pitch) * approach(18, dt);
    this.surface = rear.surface;
  }

  private leaveTrail(dt: number): void {
    const p = this.pose;
    this.sinceTrail += dt;
    if (this.sinceTrail < 1 || this.sinceContact < 1 || this.airborne || p.speed < 1) return;
    this.sinceTrail = 0;
    this.trail.push({ x: p.x, y: p.y, z: p.z, heading: p.heading });
    if (this.trail.length > 30) this.trail.shift();
  }

  private findFreeSpot(x: number, y: number, z: number, heading: number) {
    const before = { ...this.pose };
    for (let radius = 0; radius < SPAWN_SEARCH; radius += Math.max(0.5, radius * 0.1)) {
      const count = radius === 0 ? 1 : Math.min(48, Math.ceil(radius * 12));
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        const sx = x + Math.sin(a) * radius;
        const sz = z - Math.cos(a) * radius;
        // On a bridge, `y` may be the water below. The deck is the highest surface.
        for (const nearY of [y, Infinity]) {
          const ground = this.footing(sx, sz, nearY);
          if (!ground) continue;
          this.place(sx, ground.y, sz, heading);
          this.findNearby();
          if (this.rideable(...this.along(1), ground.y) && !this.overlapsObstacle()) {
            return { x: sx, y: ground.y, z: sz };
          }
        }
      }
    }
    this.place(before.x, before.y, before.z, before.heading);
    return null;
  }

  private place(x: number, y: number, z: number, heading: number): void {
    const p = this.pose;
    Object.assign(p, { x, y, z, heading, pitch: 0, lean: 0, steer: 0, speed: 0, yawRate: 0 });
    this.steerInput = 0;
    this.fallSpeed = 0;
    this.airborne = false;
    this.bump = this.previousBump = this.float = this.floatSpeed = this.climb = 0;
    this.sinceTrail = 0;
    const [fx, fz] = this.along(1);
    this.groundRear = y;
    this.groundFront = this.footing(fx, fz, y)?.y ?? y;
    p.pitch = Math.atan2(this.groundFront - y, T.wheelbase);
    copyPose(this.previous, p);
  }
}

function copyPose(to: BikePose, from: Readonly<BikePose>): void {
  for (const key of POSE_KEYS) to[key] = from[key];
}

function wrapAngle(a: number): number {
  return Math.atan2(Math.sin(a), Math.cos(a));
}

function nearestOnSegment(x: number, z: number, ax: number, az: number, bx: number, bz: number): [number, number] {
  const ex = bx - ax;
  const ez = bz - az;
  const lengthSq = ex * ex + ez * ez;
  const s = lengthSq > 0 ? clamp(((x - ax) * ex + (z - az) * ez) / lengthSq, 0, 1) : 0;
  return [ax + ex * s, az + ez * s];
}
