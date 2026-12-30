import { type PerspectiveCamera, Vector3 } from 'three';
import { steadyView } from '../../core/steady.ts';
import type { SwingPhysics } from './physics.ts';
import type { Hit, Solid } from './solid.ts';

const DISTANCE = 4.8;
/** How fast the view turns to where one is going: a spring that doesn't swing past. */
const TURN = 26;
/** On the ground it follows slowly, so that walking sideways or towards it doesn't spin the world. */
const STROLL = 5;
const LOOK_SPEED = 0.005;
/** Closer than this, the view looks for more room from above. */
const ROOM = 3.2;
/** Seconds after the last look before the view goes back behind. */
const LOOK_HOLD = 1.6;
/** The same for someone who flies, and has to see where to. */
const LOOK_FLYING = 0.7;
/** On a ride there is time to look around. */
const LOOK_RIDING = 6;
/** On a ride one sees what one rides on: how far above, how many metres further back, and past the hanger of a cable car. */
const RIDING = { pitch: { bus: 0.16, boat: 0.3, cabin: 0.38, animal: 0.3 }, back: 2.6, aside: 0.5 };
/** Seconds of standing still before the view shows the way on, and since the last look. */
const REST = 0.3;
const LOOK_RESTING = 0.8;
/** How far it leans into a turn in the air: for each radian a second, and at most. */
const LEAN = 0.06;
const MOST_LEAN = 0.1;
const damp = (rate: number, dt: number): number => 1 - Math.exp(-rate * dt);
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
const hit: Hit = { x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, distance: 0 };

/** Follows from behind and a little above, leans into the swing and opens up with speed. */
export class SwingCamera {
  yaw = 0;
  private pitch = 0.12;
  private turning = 0;
  private roll = 0;
  private distance = DISTANCE;
  /** Extra tilt, to look over whatever is right behind. */
  private lift = 0;
  private sinceLift = 0;
  private over = 0;
  private around: number | null = null;
  private speed = 0;
  /** Follows the kopi, so that the view opens and closes gently. */
  private burst = 0;
  /** Somewhere new: the next picture has to be a good one, not on its way there. */
  private fresh = true;
  /** 0 to 1: up in the open air, with the city below. */
  private wide = 0;
  /** 0 to 1: on a ride. */
  private aboard = 0;
  private sinceLook = 10;
  /** Seconds of standing still. */
  private rest = 0;
  private readonly at = new Vector3();
  private readonly offset = new Vector3();
  private readonly target = new Vector3();
  private readonly camera: PerspectiveCamera;
  private readonly solid: Solid;

  constructor(camera: PerspectiveCamera, solid: Solid) {
    this.camera = camera;
    this.solid = solid;
  }

  snap(physics: Readonly<SwingPhysics>): void {
    this.yaw = physics.heading;
    this.pitch = 0.12;
    this.roll = this.turning = this.lift = this.over = this.aboard = 0;
    this.speed = this.burst = 0;
    this.at.copy(physics.position);
    this.sinceLook = 10;
    this.fresh = true;
  }

  /** With a wall right behind there is only the otter's back to see, so it is better not drawn. */
  get cramped(): boolean {
    return this.distance < 1.7;
  }

  /** Metres that are free behind the otter, seen from so far above. */
  private room(pitch: number, sin: number, cos: number, wanted: number): number {
    const { at, offset } = this;
    offset.set(-sin * Math.cos(pitch), Math.sin(pitch) + 0.14, cos * Math.cos(pitch)).normalize();
    return this.solid.ray(at.x, at.y + 0.5, at.z, offset.x, offset.y, offset.z, wanted + 0.5, hit) ? Math.max(0.9, hit.distance - 0.5) : wanted;
  }

  /** The same a little to both sides as well, so that no pillar comes in between. */
  private broad(yaw: number, wanted: number): number {
    return Math.min(...[-0.17, 0, 0.17].map((off) => this.room(this.pitch, Math.sin(yaw + off), Math.cos(yaw + off), wanted)));
  }

  /** Someone drags the view round, or did so a moment ago. */
  get turned(): boolean {
    return this.sinceLook < LOOK_FLYING;
  }

  look(dx: number, dy: number): void {
    this.yaw = wrap(this.yaw + dx * LOOK_SPEED);
    this.pitch = clamp(this.pitch + dy * LOOK_SPEED, -1.1, 1.2);
    this.sinceLook = 0;
  }

  update(dt: number, physics: Readonly<SwingPhysics>, floor: number, goal?: Readonly<{ x: number; z: number }>): void {
    const { position: p, velocity: v, mode, rope } = physics;
    const { camera, at, offset, target } = this;
    this.sinceLook += dt;
    const flat = Math.hypot(v.x, v.z);
    this.wide += ((physics.aloft || physics.riding || (mode === 'air' && physics.height > 12) ? 1 : 0) - this.wide) * damp(mode === 'air' ? 1.6 : 1, dt);
    this.speed += (v.length() - this.speed) * damp(2.5, dt);
    this.aboard += ((physics.riding ? 1 : 0) - this.aboard) * damp(2, dt);
    this.burst += (physics.boost - this.burst) * damp(3, dt);
    const looked = this.sinceLook < (physics.riding ? LOOK_RIDING : mode === 'air' || mode === 'rope' ? LOOK_FLYING : LOOK_HOLD);
    this.rest = mode === 'ground' && flat < 1 && !physics.riding ? this.rest + dt : 0;
    if (!looked && flat > 2) {
      const strolls = mode === 'ground' || mode === 'swim';
      const stiff = strolls ? STROLL : TURN;
      const way = wrap(Math.atan2(v.x, -v.z) - this.yaw);
      const off = strolls ? Math.sin(way) * 0.5 : clamp(way, -1.2, 1.2);
      const h = Math.min(dt, 0.05);
      this.turning += (off * stiff - this.turning * 2 * Math.sqrt(stiff)) * h;
      this.yaw = wrap(this.yaw + this.turning * h);
      // Up on the way up, down on the way down, though much less than the flight itself.
      const wanted = clamp(0.13 - Math.atan2(v.y, flat) * (v.y > 0 ? 0.18 : 0.3), -0.35, 0.6) + 0.17 * this.wide;
      this.pitch += (wanted - this.pitch) * damp(2.2, dt);
    } else if (physics.riding && !looked) {
      // Ahead over the roof, round the bends too.
      this.turning = 0;
      this.yaw = wrap(this.yaw + wrap(physics.carrier!.heading + (physics.carrier!.ride === 'cabin' ? RIDING.aside : 0) - this.yaw) * damp(2, dt));
      this.pitch += (RIDING.pitch[physics.carrier!.ride ?? 'bus'] - this.pitch) * damp(2, dt);
    } else this.turning = 0;
    let finds = false;
    if (this.rest > REST && this.sinceLook > LOOK_RESTING) {
      // Nobody has to look around for the next kopi.
      this.pitch += (0.15 - this.pitch) * damp(3, dt);
      const way = goal ? Math.atan2(goal.x - p.x, p.z - goal.z) : 0;
      finds = goal !== undefined && this.broad(way, ROOM) >= ROOM;
      if (finds) this.yaw = wrap(this.yaw + wrap(way - this.yaw) * damp(3.2, dt));
    }
    if (mode === 'wall' && this.sinceLook > LOOK_HOLD) {
      this.yaw = wrap(this.yaw + wrap(Math.atan2(-physics.wall.x, physics.wall.z) - this.yaw) * damp(2, dt));
      this.pitch += (-0.2 - this.pitch) * damp(2, dt);
    }
    // Lags a little behind, so that speed can be seen.
    at.addScaledVector(v, dt);
    at.lerp(p, damp(9, dt));
    at.y += (p.y - at.y) * damp(6, dt);
    if (at.distanceTo(p) > 4) at.copy(p);

    const lean = mode === 'rope' && rope ? clamp((p.x - rope.pivot.x) * Math.cos(this.yaw) + (p.z - rope.pivot.z) * Math.sin(this.yaw), -12, 12) * -0.008 : mode === 'air' ? clamp(this.turning * -LEAN, -MOST_LEAN, MOST_LEAN) : 0;
    const calm = steadyView.on;
    this.roll += ((calm ? 0 : lean) - this.roll) * damp(2, dt);

    // A phone held upright sees little to the sides.
    const tall = camera.aspect < 0.8;
    let [sin, cos] = [Math.sin(this.yaw), Math.cos(this.yaw)];
    const wanted = DISTANCE + Math.min(1.8, this.speed * 0.045) + (tall ? 0.7 : 0) + 1.6 * this.wide + RIDING.back * this.aboard;
    let free = this.room(this.lift + this.pitch, sin, cos, wanted);
    this.sinceLift += dt;
    if (this.fresh || this.sinceLift > 0.1) {
      this.sinceLift = 0;
      this.over = 0;
      let most = this.room(this.pitch, sin, cos, wanted);
      for (const more of [0.45, 0.85, 1.2]) {
        if (most > ROOM || this.pitch + more > 1.45) break;
        const there = this.room(this.pitch + more, sin, cos, wanted);
        if (there < most + 0.5 || there < 2.2) continue;
        most = there;
        this.over = more;
      }
      // Standing with the back to a wall: round to the side, along the wall.
      this.around = null;
      if (!finds && flat < 2 && !physics.riding && this.sinceLook > 0.6 && Math.min(most, this.broad(this.yaw, wanted)) < ROOM) {
        for (const turn of [0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.6, -1.6, 2.1, -2.1]) {
          const yaw = this.yaw + turn;
          if (this.broad(yaw, wanted) < ROOM) continue;
          this.around = wrap(yaw + Math.sign(turn) * 0.15);
          break;
        }
      }
    }
    if (this.fresh) {
      this.fresh = false;
      this.lift = this.over;
      this.yaw = this.around ?? this.yaw;
      this.around = null;
      [sin, cos] = [Math.sin(this.yaw), Math.cos(this.yaw)];
      this.distance = free = this.room(this.lift + this.pitch, sin, cos, wanted);
    }
    if (this.around !== null) this.yaw = wrap(this.yaw + wrap(this.around - this.yaw) * damp(5, dt));
    this.lift += (this.over - this.lift) * damp(4, dt);
    const pitch = this.pitch + this.lift;
    offset.set(-sin * Math.cos(pitch), Math.sin(pitch) + 0.14, cos * Math.cos(pitch)).normalize();
    this.distance = free < this.distance ? free : this.distance + (free - this.distance) * damp(3, dt);
    camera.position.copy(at).addScaledVector(offset, this.distance);
    camera.position.y = Math.max(camera.position.y + 0.5, floor + 0.4);
    target.copy(at);
    target.y += 0.75;
    target.x += sin * 3;
    target.z -= cos * 3;
    camera.lookAt(target);
    camera.rotateZ(this.roll);
    const fov = (tall ? 70 : 55) + (calm ? 0 : Math.min(15, this.speed * 0.45) + 5 * this.burst);
    if (Math.abs(camera.fov - fov) > 0.01) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
  }
}
