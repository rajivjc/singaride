import type { P3, Rig } from './rigs.ts';

/** Three rows of four: the top of a usual 4 by 4 matrix. */
type Grid = Float32Array;
type V = [number, number, number];

/** Where an animal stands: its place and turn in the world. */
export interface Stand {
  x: number;
  y: number;
  z: number;
  /** rotation.y. An animal faces -z. */
  yaw: number;
  /** Nose up is positive. */
  pitch: number;
  /** Leaning onto its right side is negative. */
  roll: number;
  scale: number;
}

function multiply(a: Grid, i: number, b: Grid, j: number, out: Grid, k: number): void {
  const b0 = b[j]!;
  const b1 = b[j + 1]!;
  const b2 = b[j + 2]!;
  const b3 = b[j + 3]!;
  const b4 = b[j + 4]!;
  const b5 = b[j + 5]!;
  const b6 = b[j + 6]!;
  const b7 = b[j + 7]!;
  const b8 = b[j + 8]!;
  const b9 = b[j + 9]!;
  const b10 = b[j + 10]!;
  const b11 = b[j + 11]!;
  for (let r = 0; r < 12; r += 4) {
    const p = a[i + r]!;
    const q = a[i + r + 1]!;
    const s = a[i + r + 2]!;
    const t = a[i + r + 3]!;
    out[k + r] = p * b0 + q * b4 + s * b8;
    out[k + r + 1] = p * b1 + q * b5 + s * b9;
    out[k + r + 2] = p * b2 + q * b6 + s * b10;
    out[k + r + 3] = p * b3 + q * b7 + s * b11 + t;
  }
}
/** Pitch, then roll, then yaw, as three.js does for the order YXZ. */
function turned(pitch: number, yaw: number, roll: number, scale: number, out: Grid): void {
  if (pitch === 0 && yaw === 0 && roll === 0) {
    out[0] = out[5] = out[10] = scale;
    out[1] = out[2] = out[4] = out[6] = out[8] = out[9] = 0;
    return;
  }
  const a = Math.cos(pitch);
  const b = Math.sin(pitch);
  const c = Math.cos(yaw);
  const d = Math.sin(yaw);
  const e = Math.cos(roll);
  const f = Math.sin(roll);
  out[0] = (c * e + d * f * b) * scale;
  out[1] = (d * e * b - c * f) * scale;
  out[2] = a * d * scale;
  out[4] = a * f * scale;
  out[5] = a * e * scale;
  out[6] = -b * scale;
  out[8] = (c * f * b - d * e) * scale;
  out[9] = (d * f + c * e * b) * scale;
  out[10] = a * c * scale;
}
/** Math.hypot takes several times as long. */
const size = (v: P3): number => Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]);
const unit = (v: V): V => {
  const l = size(v) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const less = (a: P3, b: P3): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
/** Three axes with the first along `along` and the second as near `side` as it can be. */
function axes(along: V, side: V): [V, V, V] {
  const a = unit(along);
  const n = unit(cross(a, side));
  return [a, cross(n, a), n];
}

/** Bends a rig and works out one matrix for each bone. Angles are in radians and from the rest pose. */
export class Poser {
  readonly rig: Rig;
  /** For each bone: nose up, turn left, roll; then a shift, then a size. */
  private readonly local: Float32Array;
  private readonly world: Grid;
  /** Six numbers for each bone: its joint, and the same from its parent's. */
  private readonly joints: Float32Array;
  private readonly aimed: Uint8Array;
  private readonly names: Map<string, number>;
  /** The rest pose's axes of each aimed bone, which never change. */
  private readonly rest: [V, V, V][] = [];
  private readonly scratch: Grid = new Float32Array(12);
  private readonly place: Grid = new Float32Array(12);
  private readonly moved: Grid = new Float32Array(12);

  constructor(rig: Rig) {
    this.rig = rig;
    this.local = new Float32Array(rig.length * 7);
    this.world = new Float32Array(rig.length * 12);
    this.joints = new Float32Array(rig.flatMap(({ at, parent }) => [...at, ...(parent < 0 ? at : less(at, rig[parent]!.at))]));
    this.aimed = new Uint8Array(rig.length);
    this.names = new Map(rig.map((b, i) => [b.name, i]));
    this.start();
  }

  bone(name: string): number {
    const i = this.names.get(name);
    if (i === undefined) throw new Error(`No bone called ${name}`);
    return i;
  }

  /** Back to the rest pose. */
  start(): void {
    this.local.fill(0);
    this.aimed.fill(0);
    for (let i = 0; i < this.rig.length; i++) this.local[i * 7 + 6] = 1;
  }

  turn(bone: number, pitch: number, yaw = 0, roll = 0): void {
    this.local[bone * 7] = pitch;
    this.local[bone * 7 + 1] = yaw;
    this.local[bone * 7 + 2] = roll;
  }
  shift(bone: number, x: number, y: number, z: number): void {
    this.local[bone * 7 + 3] = x;
    this.local[bone * 7 + 4] = y;
    this.local[bone * 7 + 5] = z;
  }
  size(bone: number, scale: number): void {
    this.local[bone * 7 + 6] = scale;
  }

  /** Works out every bone that hasn't been aimed. Call it before `reach`. */
  settle(): void {
    const { rig, local, world, scratch, joints } = this;
    for (let i = 0; i < rig.length; i++) {
      if (this.aimed[i]) continue;
      const { parent } = rig[i]!;
      const l = i * 7;
      const j = i * 6;
      turned(local[l]!, local[l + 1]!, local[l + 2]!, local[l + 6]!, scratch);
      scratch[3] = joints[j + 3]! + local[l + 3]!;
      scratch[7] = joints[j + 4]! + local[l + 4]!;
      scratch[11] = joints[j + 5]! + local[l + 5]!;
      if (parent < 0) world.set(scratch, i * 12);
      else multiply(world, parent * 12, scratch, 0, world, i * 12);
    }
  }

  /** Where a point that rests at `p` is now, if it moves with `bone`. */
  point(bone: number, p: P3): V {
    const { at } = this.rig[bone]!;
    const w = this.world;
    const k = bone * 12;
    const [x, y, z] = less(p, at);
    return [0, 4, 8].map((r) => w[k + r]! * x + w[k + r + 1]! * y + w[k + r + 2]! * z + w[k + r + 3]!) as V;
  }

  /**
   * Bends two bones so that the far end of the second is at `target`. `hint` is the way
   * the joint between them points, and is the same way in the rest pose.
   */
  reach(upper: number, target: V, hint: V, restHint: V = hint): void {
    const lower = upper + 1;
    const [u, l] = [this.rig[upper]!, this.rig[lower]!];
    const from = this.point(u.parent, u.at);
    const [a, b] = [size(less(l.at, u.at)), size(less(l.to, l.at))];
    const line = less(target, from);
    const far = size(line);
    const d = Math.min(Math.max(far, Math.abs(a - b) + 0.001), a + b - 0.0005);
    const [along, side] = axes(line, hint);
    const p = (a * a - b * b + d * d) / (2 * d);
    const q = Math.sqrt(Math.max(0, a * a - p * p));
    const joint: V = [0, 1, 2].map((i) => from[i]! + along[i]! * p + side[i]! * q) as V;
    const end: V = [0, 1, 2].map((i) => from[i]! + along[i]! * d) as V;
    this.aim(upper, from, less(joint, from), hint, less(l.at, u.at), restHint);
    this.aim(lower, joint, less(end, joint), hint, less(l.to, l.at), restHint);
    // Whatever hangs on the end keeps its own turn, and goes where the limb ends.
    const tip = lower + 1;
    const t = tip * 7;
    turned(this.local[t]!, this.local[t + 1]!, this.local[t + 2]!, 1, this.scratch);
    this.scratch[3] = end[0];
    this.scratch[7] = end[1];
    this.scratch[11] = end[2];
    this.world.set(this.scratch, tip * 12);
    this.aimed[tip] = 1;
  }

  private aim(bone: number, at: V, along: V, side: V, restAlong: V, restSide: V): void {
    const now = axes(along, side);
    const rest = (this.rest[bone] ??= axes(restAlong, restSide));
    const k = bone * 12;
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) this.world[k + r * 4 + c] = now[0][r]! * rest[0][c]! + now[1][r]! * rest[1][c]! + now[2][r]! * rest[2][c]!;
      this.world[k + r * 4 + 3] = at[r]!;
    }
    this.aimed[bone] = 1;
  }

  /** Writes the matrices that carry the skin from rest to where the animal is now. */
  write(stand: Readonly<Stand>, out: Float32Array, offset: number): void {
    const { place } = this;
    turned(stand.pitch, stand.yaw, stand.roll, stand.scale, place);
    place[3] = stand.x;
    place[7] = stand.y;
    place[11] = stand.z;
    this.writeAt(place, out, offset);
  }

  writeAt(place: Grid, out: Float32Array, offset: number): void {
    const { rig, world, moved, joints } = this;
    for (let i = 0; i < rig.length; i++) {
      multiply(place, 0, world, i * 12, moved, 0);
      const x = joints[i * 6]!;
      const y = joints[i * 6 + 1]!;
      const z = joints[i * 6 + 2]!;
      const k = offset + i * 12;
      for (let r = 0; r < 12; r += 4) {
        const a = moved[r]!;
        const b = moved[r + 1]!;
        const c = moved[r + 2]!;
        out[k + r] = a;
        out[k + r + 1] = b;
        out[k + r + 2] = c;
        out[k + r + 3] = moved[r + 3]! - a * x - b * y - c * z;
      }
    }
  }
}

export const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
export const smooth = (lo: number, hi: number, v: number): number => {
  const t = clamp((v - lo) / (hi - lo), 0, 1);
  return t * t * (3 - 2 * t);
};
const TAU = Math.PI * 2;
/** The shortest way round from one angle to another. */
export const angleTo = (from: number, to: number): number => ((((to - from) % TAU) + TAU * 1.5) % TAU) - Math.PI;
/** rotation.y for something facing (dx, dz). */
export const yawTo = (dx: number, dz: number): number => Math.atan2(-dx, -dz);
