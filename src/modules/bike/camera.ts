import { type PerspectiveCamera, Vector3 } from 'three';
import type { World } from '../../core/module.ts';
import type { RideMotion } from './motion.ts';
import type { BikePose } from './physics.ts';
import { TUNING } from './tuning.ts';

export type CameraView = 'chase' | 'rider';

const CHASE = {
  distance: 3.7,
  distancePerSpeed: 0.1,
  height: 1.05,
  /** Height on the rider that the camera orbits. */
  pivotHeight: 1.25,
  lookAhead: 2.6,
  turn: 4.2,
  minDistance: 0.9,
};
/**
 * Trunks and posts are thin enough to see past, but not when one is right in
 * front of the lens. The camera drifts sideways to keep its distance, starting
 * early and letting go late so that a row of trees gives one steady offset.
 */
const TRUNKS = {
  clearance: 1.6,
  /** Metres along the view, from the camera: full effect inside, none beyond `fade`. */
  ahead: 5,
  behind: 2,
  fade: 5,
  drift: 4,
  /** Metres a second, so weaving between trunks never whips the view. */
  maxDrift: 1.1,
};
const FOV = { chase: 58, rider: 70, perSpeed: { chase: 1.1, rider: 0.6 } };
/** Kopi opens the view by so many degrees, gently. */
const BURST = { opens: 6, rate: 3 };
/** Share of the bike's lean that the view from behind takes on. The rider's own view leans in `rider`. */
const CHASE_LEAN = 0.16;
/** On a tall phone the rider's view widens until both hands fit, up to this. */
const HANDS = { halfWidth: 0.78, maxFov: 92 };
/** Radians for each pixel dragged. */
export const LOOK_SPEED = 0.005;
/** How far up and down one can look, in radians. */
const LOOK_UP = { chase: -0.5, rider: -0.9 };
const LOOK_DOWN = 1;
/** Looking round, straight down would show that the rider's own head is left out. */
const LOOK_DOWN_ROUND = 0.3;
/** Looking further to the side than this is looking round. The eyes move up and level out on the way. */
const LOOK_ROUND = { from: 0.12, to: 0.55 };
/** The fastest the view swings back, in radians a second. Quicker is hard to follow. */
const SWING = 3.6;
/** Seconds after the last look before the camera swings back behind the bike. */
const LOOK_HOLD = 1.4;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const smoothstep = (from: number, to: number, v: number) => {
  const t = clamp((v - from) / (to - from), 0, 1);
  return t * t * (3 - 2 * t);
};
const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
const approach = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);

export class BikeCamera {
  view: CameraView = 'rider';
  private yaw = 0;
  private pivotY = 0;
  private distance = CHASE.distance;
  private speed = 0;
  private burst = 0;
  private lean = 0;
  /** Metres to the right of straight behind the bike. Null to jump there at once. */
  private sidestep: number | null = null;
  private lookYaw = 0;
  private lookPitch = 0;
  private sinceLook = 10;
  /** On the way back to looking ahead because the rider asked for it. */
  private returning = false;
  /** For the model: where the rider looks, and how much of that is looking round. */
  readonly looking = { yaw: 0, round: 0 };
  private shake = 0;
  private shakeTime = 0;
  private readonly pivot = new Vector3();
  private readonly offset = new Vector3();
  private readonly target = new Vector3();
  private readonly straightBack = new Vector3();
  private readonly sideways = new Vector3();

  private readonly camera: PerspectiveCamera;
  private readonly world: Pick<World, 'groundAt' | 'blockersNear'>;

  constructor(camera: PerspectiveCamera, world: Pick<World, 'groundAt' | 'blockersNear'>) {
    this.camera = camera;
    this.world = world;
  }

  /** Jump straight behind the bike, after a spawn or reset. */
  snap(pose: Readonly<BikePose>): void {
    this.yaw = pose.heading;
    this.pivotY = pose.y;
    this.speed = pose.speed;
    this.burst = this.lean = 0;
    this.lookYaw = 0;
    this.lookPitch = 0;
    this.returning = false;
    this.shake = 0;
    this.distance = CHASE.distance;
    this.sidestep = null;
  }

  look(dx: number, dy: number): void {
    if (dx === 0 && dy === 0) return;
    this.lookYaw += dx * LOOK_SPEED;
    this.lookPitch = clamp(this.lookPitch + dy * LOOK_SPEED, LOOK_UP[this.view], LOOK_DOWN);
    this.sinceLook = 0;
    this.returning = false;
  }

  /** Swings back to the front. */
  lookAhead(): void {
    this.returning = true;
  }

  bump(strength: number): void {
    this.shake = Math.max(this.shake, clamp(strength * 0.012, 0, 0.1));
  }

  /** Turns the rider's head. Call it before the model moves, which puts the eyes where the head is. */
  turnHead(dt: number, pose: Readonly<BikePose>, settingOff: boolean): void {
    this.sinceLook += dt;
    // Standing still, the view stays where it was left. Rolling back, one may want to see where to.
    if (settingOff && Math.abs(pose.speed) < 1 && this.sinceLook > 0.2) this.returning = true;
    if (this.returning || (this.sinceLook > LOOK_HOLD && pose.speed > 1)) this.swingBack(dt);
    this.looking.yaw = this.lookYaw;
    this.looking.round = smoothstep(LOOK_ROUND.from, LOOK_ROUND.to, Math.abs(wrap(this.lookYaw)));
  }

  /** `turn` is how the ride moves the rider's head, or null to keep the view still. Then it neither leans nor opens up with `boost`. */
  update(dt: number, pose: Readonly<BikePose>, head: Readonly<Vector3>, turn: RideMotion['view'] | null = null, boost = 0): void {
    this.burst += ((turn ? boost : 0) - this.burst) * approach(BURST.rate, dt);
    this.lean += ((turn ? pose.lean : 0) - this.lean) * approach(4, dt);
    this.speed += (Math.abs(pose.speed) - this.speed) * approach(3, dt);
    this.shakeTime += dt;
    this.shake *= Math.exp(-7 * dt);

    if (this.view === 'chase') this.chase(dt, pose);
    else this.rider(pose, head, turn);

    if (turn || this.view === 'chase') this.camera.position.y += Math.sin(this.shakeTime * 47) * this.shake;
    let fov = FOV[this.view];
    if (this.view === 'rider') {
      const needed = 2 * Math.atan(HANDS.halfWidth / this.camera.aspect) * (180 / Math.PI);
      fov = Math.max(fov, Math.min(needed, HANDS.maxFov));
    }
    fov += this.speed * FOV.perSpeed[this.view] + this.burst * BURST.opens;
    if (Math.abs(this.camera.fov - fov) > 0.01) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
  }

  private swingBack(dt: number): void {
    this.lookYaw = wrap(this.lookYaw);
    const share = approach(this.returning ? 5 : 2.5, dt);
    this.lookYaw -= clamp(this.lookYaw * share, -SWING * dt, SWING * dt);
    this.lookPitch -= clamp(this.lookPitch * share, -SWING * dt, SWING * dt);
    if (Math.abs(this.lookYaw) + Math.abs(this.lookPitch) > 0.002) return;
    this.lookYaw = this.lookPitch = 0;
    this.returning = false;
  }

  private chase(dt: number, pose: Readonly<BikePose>): void {
    // Aim a little into the turn so the rider sees where they are going.
    this.yaw += (pose.heading + pose.yawRate * 0.3 - this.yaw) * approach(CHASE.turn, dt);
    // The bike's own bumps are felt by the bike, not by the whole screen.
    this.pivotY += (pose.y - this.pivotY) * approach(12, dt);

    const yaw = this.yaw + this.lookYaw;
    const forwardX = Math.sin(yaw);
    const forwardZ = -Math.cos(yaw);
    const mid = TUNING.wheelbase / 2;
    this.pivot.set(
      pose.x + Math.sin(pose.heading) * mid,
      this.pivotY + CHASE.pivotHeight,
      pose.z - Math.cos(pose.heading) * mid,
    );

    const wanted = CHASE.distance + this.speed * CHASE.distancePerSpeed;
    const elevation = Math.atan2(CHASE.height, CHASE.distance) + this.lookPitch * 0.8;
    this.offset.set(-forwardX * Math.cos(elevation), Math.sin(elevation), -forwardZ * Math.cos(elevation));
    const sidestep = this.stepAroundTrunks(dt, forwardX, forwardZ);
    this.offset.x -= (forwardZ * sidestep) / wanted;
    this.offset.z += (forwardX * sidestep) / wanted;
    this.offset.normalize();
    const clear = Math.max(CHASE.minDistance, this.clearAlong(this.pivot, this.offset, wanted));
    // Pull in at once so the view never enters a wall; ease back out.
    this.distance = clear < this.distance ? clear : this.distance + (clear - this.distance) * approach(3, dt);

    const position = this.camera.position.copy(this.pivot).addScaledVector(this.offset, this.distance);
    const ground = this.world.groundAt(position.x, position.z, this.pivotY + 0.5);
    if (ground) position.y = Math.max(position.y, ground.height + 0.35);
    // Look past the bike, but at the bike itself when looking back at it.
    const ahead = CHASE.lookAhead * Math.max(0, Math.cos(this.lookYaw));
    // Shift the aim as well, so stepping aside slides the view more than it turns it.
    const aside = sidestep * 0.5;
    this.target.set(
      this.pivot.x + forwardX * ahead - forwardZ * aside,
      this.pivot.y,
      this.pivot.z + forwardZ * ahead + forwardX * aside,
    );
    this.camera.lookAt(this.target);
    this.camera.rotateZ(-this.lean * CHASE_LEAN);
  }

  private rider(pose: Readonly<BikePose>, head: Readonly<Vector3>, turn: RideMotion['view'] | null): void {
    this.yaw = pose.heading;
    this.pivotY = pose.y;
    this.camera.position.copy(head);
    // What tips the rider forwards tips a view to the side sideways, and one to the back the other way.
    const [cos, sin] = [Math.cos(this.lookYaw), Math.sin(this.lookYaw)];
    // Lean with the bike, but less: a full tilt is uncomfortable to watch.
    const nose = pose.pitch * 0.7 + (turn?.pitch ?? 0);
    const roll = turn ? turn.roll - pose.lean * 0.45 : 0;
    // Ahead, the view points down a little for the handlebar.
    const down = 0.24 - 0.12 * this.looking.round;
    this.camera.rotation.set(
      nose * cos + roll * sin - down - Math.min(this.lookPitch, LOOK_DOWN + (LOOK_DOWN_ROUND - LOOK_DOWN) * this.looking.round),
      -(pose.heading + pose.yawRate * 0.12 + this.lookYaw) + (turn?.yaw ?? 0),
      roll * cos - nose * sin,
      'YXZ',
    );
  }

  private stepAroundTrunks(dt: number, forwardX: number, forwardZ: number): number {
    const { pivot, offset, distance } = this;
    const x = pivot.x + offset.x * distance;
    const y = pivot.y + offset.y * distance;
    const z = pivot.z + offset.z * distance;
    const current = this.sidestep ?? 0;
    let left = 0;
    let right = 0;
    for (const b of this.world.blockersNear(x, z, TRUNKS.ahead + TRUNKS.fade)) {
      if (b.kind !== 'circle' || y < b.bottom || y > b.top) continue;
      const dx = b.x - x;
      const dz = b.z - z;
      const along = dx * forwardX + dz * forwardZ;
      const across = dz * forwardX - dx * forwardZ;
      const beyond = Math.max(along - TRUNKS.ahead, -along - TRUNKS.behind, 0);
      const push = (TRUNKS.clearance + b.radius - Math.abs(across)) * Math.max(0, 1 - beyond / TRUNKS.fade);
      if (push <= 0) continue;
      // Keep to the side already taken when a trunk is nearly dead ahead.
      if (across > clamp(current, -0.3, 0.3)) left = Math.max(left, push);
      else right = Math.max(right, push);
    }
    let wanted = right - left;
    if (wanted !== 0) {
      // Never step into a wall: check level with the bike too, to see corners coming.
      this.sideways.set(-forwardZ * Math.sign(wanted), 0, forwardX * Math.sign(wanted));
      this.straightBack.set(x, y, z);
      const room = Math.min(
        this.clearAlong(this.straightBack, this.sideways, Math.abs(wanted)),
        this.clearAlong(pivot, this.sideways, Math.abs(wanted)),
      );
      wanted = Math.sign(wanted) * Math.max(0, room);
    }
    const limit = TRUNKS.maxDrift * dt;
    const step = clamp((wanted - current) * approach(TRUNKS.drift, dt), -limit, limit);
    this.sidestep = this.sidestep === null ? wanted : current + step;
    return this.sidestep;
  }

  /** How far the camera can go from a point before a wall is in the way. */
  private clearAlong(from: Vector3, direction: Vector3, wanted: number): number {
    let nearest = wanted;
    const mx = from.x + (direction.x * wanted) / 2;
    const mz = from.z + (direction.z * wanted) / 2;
    const margin = 0.3;
    const test = (ax: number, az: number, bx: number, bz: number, bottom: number, top: number) => {
      const ex = bx - ax;
      const ez = bz - az;
      const cross = direction.x * ez - direction.z * ex;
      if (Math.abs(cross) < 1e-9) return;
      const qx = ax - from.x;
      const qz = az - from.z;
      const distance = (qx * ez - qz * ex) / cross;
      const s = (qx * direction.z - qz * direction.x) / cross;
      if (distance <= 0 || distance - margin >= nearest || s < -0.02 || s > 1.02) return;
      const y = from.y + direction.y * distance;
      if (y >= bottom && y <= top + 0.15) nearest = distance - margin;
    };
    for (const b of this.world.blockersNear(mx, mz, wanted / 2 + margin)) {
      if (b.kind === 'wall') {
        test(b.ax, b.az, b.bx, b.bz, b.bottom, b.top);
      } else if (b.kind === 'ring') {
        const { points } = b;
        for (let i = 0, j = points.length - 2; i < points.length; j = i, i += 2) {
          test(points[j], points[j + 1], points[i], points[i + 1], b.bottom, b.top);
        }
      }
      // Circles are handled by stepAroundTrunks.
    }
    return nearest;
  }
}
