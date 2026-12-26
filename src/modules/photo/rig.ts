import { Euler, Vector3, type PerspectiveCamera } from 'three';
import type { Blocker, Rider, World } from '../../core/module.ts';
import { WIDEST, type Shot } from './link.ts';

/** Metres from the rider. The streets, people and shadows with the most detail are the ones around them. */
const REACH = 60;
const HIGHEST = 60;
/** Above the ground, so that the picture never dips into it. */
const LOWEST = 0.25;
/** Metres kept clear of buildings. */
const ROOM = 0.35;
/** Metres a second. */
const SPEED = 4.5;
const FASTER = 3.5;
/** How quickly a push gets the camera going, and how quickly it stops. */
const EASE = 7;
const STEEPEST = 1.5;
/**
 * The camera is either at the rider's eyes or outside their body, never in between: from there
 * one sees arms cut off, or the inside of a shirt. More than OUTSIDE in the bike's index.ts, so
 * that the whole rider is drawn by then. In metres.
 */
const BODY = {
  room: 0.72,
  /** From the eyes down to the hips. */
  length: 0.8,
  /** The eyes from the back wheel, as in the bike's model.ts. */
  eyes: { up: 1.345, forward: 0.405 },
  /** How far a lean or a bump can move them from there. */
  sway: 0.4,
};
/** Degrees. A long lens at one end, a wide one at the other. */
export const LENS = { longest: 12, widest: WIDEST } as const;
/** Radians for each pixel dragged, at the ride's own lens. */
const TURN = 0.0042;
const USUAL_FOV = 65;

/** Each from -1 to 1. */
export interface Push {
  right: number;
  up: number;
  forward: number;
  fast: boolean;
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** Whether a point is inside a building. With `solid`, inside a person, a trunk or a post counts too. */
export function inTheWay(blockers: Iterable<Blocker>, x: number, y: number, z: number, solid: boolean): boolean {
  for (const b of blockers) {
    if (y < b.bottom - ROOM || y > b.top + ROOM) continue;
    if (solid && b.kind === 'circle' && Math.hypot(b.x - x, b.z - z) < b.radius + ROOM) return true;
    if (b.kind !== 'ring') continue;
    const { points } = b;
    let inside = false;
    for (let i = 0, j = points.length - 2; i < points.length; j = i, i += 2) {
      const [ax, az, bx, bz] = [points[i]!, points[i + 1]!, points[j]!, points[j + 1]!];
      if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
      // Right up against a wall, the lens would look through it.
      const [ex, ez] = [bx - ax, bz - az];
      const t = clamp(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1), 0, 1);
      if (Math.hypot(ax + ex * t - x, az + ez * t - z) < ROOM) return true;
    }
    if (inside) return true;
  }
  return false;
}

/** A camera held in the hand: it looks and walks anywhere near the rider, and stays out of buildings. */
export class CameraRig {
  readonly position = new Vector3();
  heading = 0;
  pitch = 0;
  fov = USUAL_FOV;
  private roll = 0;
  private readonly home = new Vector3();
  private readonly eyes = new Vector3();
  private readonly from = new Vector3();
  private readonly body = new Vector3();
  private readonly speed = new Vector3();
  private readonly wanted = new Vector3();
  private readonly angles = new Euler(0, 0, 0, 'YXZ');
  private readonly world: Pick<World, 'groundAt' | 'blockersNear'>;

  constructor(world: Pick<World, 'groundAt' | 'blockersNear'>) {
    this.world = world;
  }

  /** Takes over from where the ride's camera is. */
  pickUp(camera: PerspectiveCamera, rider: Pick<Rider, 'position' | 'heading'>): void {
    this.start(rider);
    this.position.copy(camera.position);
    // Closer than the sum above can be.
    if (this.position.distanceTo(this.eyes) < BODY.sway) this.eyes.copy(this.position);
    this.angles.setFromQuaternion(camera.quaternion);
    this.heading = -this.angles.y;
    this.pitch = this.angles.x;
    this.roll = this.angles.z;
    this.fov = clamp(camera.fov, LENS.longest, LENS.widest);
  }

  /** Goes to a view that someone sent. */
  goTo(shot: Shot, fov: number, rider: Pick<Rider, 'position' | 'heading'>): void {
    this.start(rider);
    this.position.copy(rider.position);
    // One axis at a time, as when walking there: a made-up address can't get inside a building.
    // People stand somewhere else each time, so they don't count.
    this.step(0, clamp(shot.up, 0, HIGHEST), 0, false);
    this.step(shot.east, 0, shot.south, false);
    if (this.toBody(this.position) < BODY.room) this.position.copy(this.eyes);
    this.heading = shot.heading;
    this.pitch = clamp(shot.pitch, -STEEPEST, STEEPEST);
    this.roll = 0;
    this.fov = clamp(fov, LENS.longest, LENS.widest);
  }

  /** The view as it is now, for a link. */
  shot(fov: number, aspect: number): Shot {
    const { position: p, home } = this;
    return { east: p.x - home.x, up: p.y - home.y, south: p.z - home.z, heading: this.heading, pitch: this.pitch, fov, aspect };
  }

  /** To the right and down, in pixels. A long lens turns more slowly. */
  look(dx: number, dy: number): void {
    const turn = (TURN * this.fov) / USUAL_FOV;
    this.heading += dx * turn;
    this.pitch = clamp(this.pitch - dy * turn, -STEEPEST, STEEPEST);
  }

  /** Above 1 brings things closer. */
  zoom(times: number): void {
    const half = Math.tan((this.fov * Math.PI) / 360) / times;
    this.fov = clamp((Math.atan(half) * 360) / Math.PI, LENS.longest, LENS.widest);
  }

  private start({ position, heading }: Pick<Rider, 'position' | 'heading'>): void {
    const { up, forward } = BODY.eyes;
    this.home.copy(position);
    this.eyes.set(position.x + Math.sin(heading) * forward, position.y + up, position.z - Math.cos(heading) * forward);
    this.speed.set(0, 0, 0);
  }

  update(dt: number, push: Push): void {
    const [sin, cos] = [Math.sin(this.heading), Math.cos(this.heading)];
    this.wanted.set(push.right * cos + push.forward * sin, push.up, push.right * sin - push.forward * cos);
    if (this.wanted.lengthSq() > 1) this.wanted.normalize();
    this.wanted.multiplyScalar(SPEED * (push.fast ? FASTER : 1));
    const ease = 1 - Math.exp(-EASE * dt);
    this.speed.lerp(this.wanted, ease);
    this.roll -= this.roll * ease;
    if (this.speed.lengthSq() < 1e-6) return;
    this.from.copy(this.position);
    this.step(this.speed.x * dt, this.speed.y * dt, this.speed.z * dt);
    this.keepOutOfBody();
  }

  apply(camera: PerspectiveCamera): void {
    camera.position.copy(this.position);
    camera.quaternion.setFromEuler(this.angles.set(this.pitch, -this.heading, this.roll, 'YXZ'));
    if (camera.fov === this.fov) return;
    camera.fov = this.fov;
    camera.updateProjectionMatrix();
  }

  /** Metres from the line between the rider's eyes and hips. Leaves the nearest point of it in `body`. */
  private toBody(p: Readonly<Vector3>): number {
    const { eyes, body } = this;
    body.set(eyes.x, clamp(p.y, eyes.y - BODY.length, eyes.y), eyes.z);
    return body.distanceTo(p);
  }

  /** Jumps from the eyes to just outside the body, and slides round it from there. */
  private keepOutOfBody(): void {
    const { position: p, body, from } = this;
    const away = this.toBody(p);
    if (away >= BODY.room) return;
    // Straight down from the eyes there is no way out.
    if (away > 1e-4) {
      p.sub(body).multiplyScalar(BODY.room / away).add(body);
      const floor = this.world.groundAt(p.x, p.z, p.y);
      const free = !inTheWay(this.world.blockersNear(p.x, p.z, ROOM), p.x, p.y, p.z, true);
      if (free && (!floor || p.y >= floor.height + LOWEST)) return;
    }
    p.copy(from);
  }

  /** Slides along walls: each direction that is free is taken. */
  private step(dx: number, dy: number, dz: number, solid = true): void {
    const p = this.position;
    const { home, world } = this;
    const blocked = (x: number, y: number, z: number): boolean => inTheWay(world.blockersNear(x, z, ROOM), x, y, z, solid);
    const stuck = blocked(p.x, p.y, p.z);
    const pieces = Math.max(1, Math.ceil(Math.hypot(dx, dz) / ROOM));
    for (let i = 0; i < pieces; i++) {
      const x = p.x + dx / pieces;
      if (stuck || !blocked(x, p.y, p.z)) p.x = x;
      const z = p.z + dz / pieces;
      if (stuck || !blocked(p.x, p.y, z)) p.z = z;
    }
    const away = Math.hypot(p.x - home.x, p.z - home.z);
    if (away > REACH) {
      p.x = home.x + ((p.x - home.x) * REACH) / away;
      p.z = home.z + ((p.z - home.z) * REACH) / away;
    }
    const y = Math.min(p.y + dy, home.y + HIGHEST);
    if (stuck || !blocked(p.x, y, p.z)) p.y = y;
    // Kerbs, slopes and bridges lift the camera over them.
    const floor = world.groundAt(p.x, p.z, p.y);
    if (floor) p.y = Math.max(p.y, floor.height + LOWEST);
  }
}
