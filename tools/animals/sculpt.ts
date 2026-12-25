import { MeshoptSimplifier } from 'meshoptimizer';
import { type BufferGeometry, Color, SphereGeometry, Vector3 } from 'three';
import type { PartData } from '../../src/modules/bike/modelfile.ts';
import { TEXTURES, type Rig, type Texture } from '../../src/modules/animals/rigs.ts';
import { clamp, cone, gradient, mesh, type P3, type Sdf, smax, smin } from '../bike-model/sdf.ts';

/** `dyed` skin takes the colours of each animal's own coat. */
export interface Skin { colour: string; rough?: number; texture?: Texture; dyed?: boolean }
export type Paint = Skin | ((x: number, y: number, z: number) => Skin);

const STRIDE = 9;
const colours = new Map<string, number[]>();
function rgb(hex: string): number[] {
  let c = colours.get(hex);
  if (!c) colours.set(hex, c = new Color(hex).convertLinearToSRGB().toArray());
  return c;
}
/** One colour part of the way to another. */
export const blend = (a: string, b: string, t: number): string => {
  const [p, q] = [rgb(a), rgb(b)];
  return `#${p.map((v, i) => Math.round((v + (q[i]! - v) * clamp(t, 0, 1)) * 255).toString(16).padStart(2, '0')).join('')}`;
};

/** A run of rounded cones that melt together: x, y, z, radius. */
export function limb(points: readonly (readonly [number, number, number, number])[], k = 0.01): Sdf {
  const parts = points.slice(1).map((b, i) => {
    const a = points[i]!;
    return cone([a[0], a[1], a[2]], [b[0], b[1], b[2]], a[3], b[3]);
  });
  return (x, y, z) => {
    let d = parts[0]!(x, y, z);
    for (let i = 1; i < parts.length; i++) d = smin(d, parts[i]!(x, y, z), k);
    return d;
  };
}
/** The same on both sides. */
export const both = (s: Sdf): Sdf => (x, y, z) => s(Math.abs(x), y, z);
/** An ellipsoid with its long axis pitched up at the front by `pitch` radians. */
export function egg(c: P3, r: P3, pitch: number, taper = 0): Sdf {
  const [cos, sin] = [Math.cos(pitch), Math.sin(pitch)];
  return (x, y, z) => {
    const [py, pz] = [y - c[1], z - c[2]];
    const v = py * cos + pz * sin;
    const w = -py * sin + pz * cos;
    const slim = 1 - taper * clamp(w / r[2], -1, 1);
    const [a, b] = [r[0] * slim, r[1] * slim];
    const px = x - c[0];
    const k0 = Math.hypot(px / a, v / b, w / r[2]);
    const k1 = Math.hypot(px / a ** 2, v / b ** 2, w / r[2] ** 2);
    return k1 < 1e-9 ? -Math.min(a, b, r[2]) : (k0 * (k0 - 1)) / k1;
  };
}
export const carve = (a: Sdf, b: Sdf, k: number): Sdf => (x, y, z) => smax(a(x, y, z), -b(x, y, z), k);

function toSegment(p: P3, a: P3, b: P3): number {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const q = [p[0] - a[0], p[1] - a[1], p[2] - a[2]];
  const l = d[0]! ** 2 + d[1]! ** 2 + d[2]! ** 2;
  const t = l ? clamp((q[0]! * d[0]! + q[1]! * d[1]! + q[2]! * d[2]!) / l, 0, 1) : 0;
  return Math.hypot(q[0]! - d[0]! * t, q[1]! - d[1]! * t, q[2]! - d[2]! * t);
}

/** Which bones move the skin at a point, and how much. */
export type Holds = (p: P3) => [bone: number, weight: number][];

/** Shares skin between the bones it lies nearest to. `only` limits which, and `soft` is how wide the joints are. */
export function nearestBones(rig: Rig, only: (name: string) => boolean, soft: number): Holds {
  const bones = rig.map((b, i) => ({ ...b, i })).filter((b) => only(b.name));
  return (p) => {
    const away = bones.map(({ i, at, to, girth, name }) => {
      // A left leg never holds skin on the right.
      const side = name.endsWith('R') ? 1 : name.endsWith('L') ? -1 : 0;
      const wrong = side ? Math.max(0, -side * p[0]) * 3 : 0;
      return { i, d: toSegment(p, at, to) - girth + wrong };
    });
    const least = Math.min(...away.map((a) => a.d));
    return away.map(({ i, d }): [number, number] => [i, Math.exp(-(((d - least) / soft) ** 1.4))]);
  };
}
export const oneBone = (rig: Rig, name: string): Holds => {
  const i = rig.findIndex((b) => b.name === name);
  if (i < 0) throw new Error(`No bone called ${name}`);
  return () => [[i, 1]];
};

/** Collects the pieces of one animal. */
export class Model {
  readonly position: number[] = [];
  /** Normal, colour, roughness, dyed, texture. */
  readonly extra: number[] = [];
  readonly open: number[] = [];
  readonly skin: number[] = [];
  readonly weight: number[] = [];
  readonly index: number[] = [];
  /** Where whiskers and the like start. They are only drawn close up. */
  fine = Infinity;
  /** Shades whatever is added. */
  around: Sdf | null = null;
  /** For the model seen from across the street: each feather is a single flat piece. */
  readonly coarse: boolean;

  constructor(coarse = false) {
    this.coarse = coarse;
  }

  get count(): number {
    return this.position.length / 3;
  }

  private vertex(p: P3, n: readonly number[], skin: Skin, holds: Holds, reach: number): number {
    this.position.push(...p);
    this.extra.push(n[0]!, n[1]!, n[2]!, ...rgb(skin.colour), skin.rough ?? 0.8, skin.dyed ? 1 : 0, TEXTURES.indexOf(skin.texture ?? 'plain'));
    this.open.push(this.openness(p, n, reach));
    const top = holds(p).filter(([, w]) => w > 0.01).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const total = top.reduce((sum, [, w]) => sum + w, 0);
    let left = 255;
    const row = [0, 0, 0, 0];
    const share = [0, 0, 0, 0];
    for (let i = top.length - 1; i >= 0; i--) {
      row[i] = top[i]![0];
      share[i] = i === 0 ? left : Math.round((top[i]![1] / total) * 17) * 15;
      left -= share[i]!;
    }
    this.skin.push(...row);
    this.weight.push(...share);
    return this.count - 1;
  }

  /** How much of the sky a point sees: steps away from the surface and looks how much closer the rest of the animal is. */
  private openness(p: P3, n: readonly number[], reach: number): number {
    if (!this.around) return 1;
    let hidden = 0;
    let total = 0;
    for (let i = 1; i <= 5; i++) {
      const h = (reach * i) / 5;
      const share = 0.7 ** i;
      const d = this.around(p[0] + n[0]! * h, p[1] + n[1]! * h, p[2] + n[2]! * h);
      hidden += share * clamp((h - Math.max(d, 0)) / h, 0, 1);
      total += share;
    }
    return clamp(1 - (1.15 * hidden) / total, 0.12, 1);
  }

  sculpt(shape: Sdf, paint: Paint, holds: Holds, { min, max, cell, triangles, reach = 0.04, whole }: { min: P3; max: P3; cell: number; triangles: number; reach?: number; whole?: Sdf }): this {
    const made = mesh(shape, min, max, cell);
    const { positions, normals } = made;
    let { index } = made;
    if (whole) {
      // Half of a larger shape: leave out the face where it was cut, and shade it as if it weren't.
      const inside = Array.from({ length: positions.length / 3 }, (_, i) => whole(positions[i * 3]!, positions[i * 3 + 1]!, positions[i * 3 + 2]!) < -cell * 0.25);
      index = index.filter((_, i) => ![0, 1, 2].some((k) => inside[index[i - (i % 3) + k]!]));
      for (let i = 0; i < positions.length; i += 3) normals.set(gradient(whole, positions[i]!, positions[i + 1]!, positions[i + 2]!, cell * 0.45), i);
    }
    if (!positions.length) throw new Error('Nothing to sculpt inside these bounds');
    const n = positions.length / 3;
    const at = (i: number): P3 => [positions[i * 3]!, positions[i * 3 + 1]!, positions[i * 3 + 2]!];
    const skins = Array.from({ length: n }, (_, i) => (typeof paint === 'function' ? paint(...at(i)) : paint));
    const extra = new Float32Array(n * STRIDE);
    skins.forEach((s, i) => extra.set([normals[i * 3]!, normals[i * 3 + 1]!, normals[i * 3 + 2]!, ...rgb(s.colour), s.rough ?? 0.8, s.dyed ? 1 : 0, TEXTURES.indexOf(s.texture ?? 'plain')], i * STRIDE));
    // Flat errors would treat a mynah like an otter, so the limit goes by size.
    const [reduced] = MeshoptSimplifier.simplifyWithAttributes(index, positions, 3, extra, STRIDE, [0.3, 0.3, 0.3, 1.2, 1.2, 1.2, 0.2, 0.2, 0.2], null, triangles * 3, 0.03);
    const ids = new Map<number, number>();
    for (const old of reduced) {
      let id = ids.get(old);
      if (id === undefined) ids.set(old, id = this.vertex(at(old), [normals[old * 3]!, normals[old * 3 + 1]!, normals[old * 3 + 2]!], skins[old]!, holds, reach));
      this.index.push(id);
    }
    return this;
  }

  /** Plain three.js shapes. */
  solid(geometry: BufferGeometry, paint: Paint, holds: Holds): this {
    const p = geometry.getAttribute('position');
    const n = geometry.getAttribute('normal');
    const base = this.count;
    for (let i = 0; i < p.count; i++) {
      const at: P3 = [p.getX(i), p.getY(i), p.getZ(i)];
      this.vertex(at, [n.getX(i), n.getY(i), n.getZ(i)], typeof paint === 'function' ? paint(...at) : paint, holds, 0.01);
    }
    for (const i of geometry.index!.array) this.index.push(base + i);
    return this;
  }

  /**
   * A flight feather: a thin blade along `path`, cupped a little, with a raised shaft.
   * `up` gives the side that shows. `colour` gets 0 to 1 along it, and -1 to 1 across.
   */
  blade(path: P3[], up: (p: P3) => readonly number[], width: number, colour: (along: number, across: number) => string, holds: Holds, { round = 0.5, under = true, rough = 0.62, cup = 0.12 } = {}): this {
    const ACROSS = this.coarse ? [-1, 1] : [-1, -0.45, 0, 0.45, 1];
    if (this.coarse) {
      path = [path[0]!, path.at(-1)!];
      round = 0.01;
    }
    const base = this.count;
    path.forEach((p, i) => {
      const [a, b] = [path[Math.max(0, i - 1)]!, path[Math.min(path.length - 1, i + 1)]!];
      const along = new Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      const n = new Vector3(...(up(p) as P3));
      const side = along.clone().cross(n).normalize();
      n.crossVectors(side, along).normalize();
      const t = i / (path.length - 1);
      const wide = (width / 2) * Math.min(1, 0.55 + t * 3) * (t > 1 - round ? Math.sqrt(Math.max(0.03, 1 - ((t - 1 + round) / round) ** 2)) : 1);
      for (const v of ACROSS) {
        const lift = -cup * wide * v * v + (v === 0 ? 0.00025 : 0);
        const lean = n.clone().addScaledVector(side, v * cup * 2).normalize();
        this.vertex(
          [p[0] + side.x * wide * v + n.x * lift, p[1] + side.y * wide * v + n.y * lift, p[2] + side.z * wide * v + n.z * lift],
          lean.toArray(), { colour: this.coarse ? colour(0.25 + t * 0.6, 0.5) : colour(t, v), rough, texture: 'blade' }, holds, 0.02,
        );
      }
    });
    const w = ACROSS.length;
    for (let i = 0; i < path.length - 1; i++) {
      for (let j = 0; j < w - 1; j++) {
        const [a, b, c, d] = [base + i * w + j, base + i * w + j + 1, base + (i + 1) * w + j, base + (i + 1) * w + j + 1];
        this.index.push(a, b, d, a, d, c);
      }
    }
    if (under) {
      // The same blade seen from below needs its own normals.
      const back = this.count;
      for (let i = base; i < back; i++) {
        this.position.push(...this.position.slice(i * 3, i * 3 + 3));
        const e = this.extra.slice(i * STRIDE, i * STRIDE + STRIDE);
        this.extra.push(-e[0]!, -e[1]!, -e[2]!, ...e.slice(3));
        this.open.push(this.open[i]!);
        this.skin.push(...this.skin.slice(i * 4, i * 4 + 4));
        this.weight.push(...this.weight.slice(i * 4, i * 4 + 4));
      }
      for (let i = 0; i < path.length - 1; i++) {
        for (let j = 0; j < w - 1; j++) {
          const [a, b, c, d] = [back + i * w + j, back + i * w + j + 1, back + (i + 1) * w + j, back + (i + 1) * w + j + 1];
          this.index.push(a, d, b, a, c, d);
        }
      }
    }
    return this;
  }

  /** An eyeball looking along `gaze`. `iris` gets the angle from the middle, and the direction across it. */
  eye(at: P3, radius: number, gaze: P3, iris: (angle: number, x: number, y: number) => string, holds: Holds, rings = 14): this {
    const z = new Vector3(...gaze).normalize();
    const x = new Vector3(0, 1, 0).cross(z).normalize();
    const y = new Vector3().crossVectors(z, x);
    const g = new SphereGeometry(radius, 24, rings, 0, Math.PI * 2, 0, Math.PI * 0.62);
    const p = g.getAttribute('position');
    const n = g.getAttribute('normal');
    const paints: string[] = [];
    const v = new Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(n, i);
      const angle = Math.acos(clamp(v.y, -1, 1));
      const flat = Math.hypot(v.x, v.z) || 1;
      paints.push(iris(angle, (v.x / flat) * angle, (v.z / flat) * angle));
      // The sphere's pole looks along the gaze.
      const w = new Vector3().addScaledVector(x, v.x).addScaledVector(z, v.y).addScaledVector(y, -v.z);
      n.setXYZ(i, w.x, w.y, w.z);
      p.setXYZ(i, at[0] + w.x * radius, at[1] + w.y * radius, at[2] + w.z * radius);
    }
    let i = 0;
    return this.solid(g, () => ({ colour: paints[i++]!, rough: 0.06, texture: 'eye' }), holds);
  }

  /** A whisker: a long thin triangle that both sides show. */
  hair(from: P3, to: P3, sag: number, width: number, colour: string, holds: Holds): this {
    this.fine = Math.min(this.fine, this.index.length);
    const base = this.count;
    const n = [0, 1, 0];
    for (const t of [0, 0.35, 0.7, 1]) {
      const p: P3 = [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t - sag * t * t, from[2] + (to[2] - from[2]) * t];
      const w = (width / 2) * (1 - t * 0.8);
      this.vertex([p[0], p[1] + w, p[2]], n, { colour, rough: 0.4 }, holds, 0.001);
      this.vertex([p[0], p[1] - w, p[2]], n, { colour, rough: 0.4 }, holds, 0.001);
    }
    for (let i = 0; i < 3; i++) {
      const [a, b, c, d] = [0, 1, 2, 3].map((k) => base + i * 2 + k) as [number, number, number, number];
      this.index.push(a, b, d, a, d, c, a, d, b, a, c, d);
    }
    return this;
  }

  /** `error` is in metres. */
  private simplify(triangles: number, error: number, care = 1): Uint32Array {
    const index = Uint32Array.from(this.index.slice(0, this.fine));
    if (index.length / 3 <= triangles) return index;
    const extra = new Float32Array(this.count * (STRIDE + 1));
    for (let i = 0; i < this.count; i++) extra.set([...this.extra.slice(i * STRIDE, i * STRIDE + STRIDE), this.open[i]!], i * (STRIDE + 1));
    return MeshoptSimplifier.simplifyWithAttributes(
      index, Float32Array.from(this.position), 3, extra, STRIDE + 1, [0.3, 0.3, 0.3, 1.2, 1.2, 1.2, 0.2, 0.2, 0.2, 0.5].map((v) => v * care), null, triangles * 3, error, ['ErrorAbsolute', 'Prune'],
    )[0];
  }

  private data(index: Uint32Array, mid?: Uint32Array): PartData {
    const used = new Map<number, number>();
    const renumber = (list: Uint32Array): Uint32Array<ArrayBuffer> => Uint32Array.from(list, (old) => {
      let id = used.get(old);
      if (id === undefined) used.set(old, id = used.size);
      return id;
    });
    const full = renumber(index);
    const half = mid && renumber(mid);
    const keep = [...used.keys()];
    // Rounder numbers pack smaller. This is a tenth of a millimetre for an otter and less for a bird.
    const scale = Math.max(...this.position.map(Math.abs)) / 8000;
    const pack = (values: number[], size: number, map: (v: number) => number): number[] => keep.flatMap((i) => {
      const row = values.slice(i * size, i * size + size).map(map);
      return row.length < 4 ? [...row, 0] : row;
    });
    const tint = keep.flatMap((i) => [...this.extra.slice(i * STRIDE + 3, i * STRIDE + 6), this.open[i]!].map((v, k) => (k === 3 ? Math.round(clamp(v, 0, 1) * 51) * 5 : Math.round(clamp(v, 0, 1) * 255))));
    const finish = keep.flatMap((i) => {
      const [rough, dyed, texture] = this.extra.slice(i * STRIDE + 6, i * STRIDE + 9) as [number, number, number];
      return [Math.round(rough * 50) * 5, dyed * 255, texture, 0];
    });
    const normals = keep.flatMap((i) => [...this.extra.slice(i * STRIDE, i * STRIDE + 3).map((v) => Math.round(v * 127)), 0]);
    return {
      scale, position: Int16Array.from(pack(this.position, 3, (v) => Math.round(v / scale))), normal: Int8Array.from(normals),
      tint: Uint8Array.from(tint), finish: Uint8Array.from(finish),
      skinIndex: Uint8Array.from(pack(this.skin, 4, (v) => v)), skinWeight: Uint8Array.from(pack(this.weight, 4, (v) => v)),
      index: full, ...(half && { mid: half }),
    };
  }

  /** Close up, and with fewer triangles from a few metres. */
  near(mid: number, size: number): PartData {
    return this.data(Uint32Array.from(this.index), this.simplify(mid, size * 0.012));
  }
  /** From across the street. It has corners of its own, so it is cheap to move. */
  far(triangles: number, size: number): PartData {
    return this.data(this.simplify(triangles, size * 0.07, 0.15));
  }
}

/** Pushes a point to `height` above a shape. */
export function drape(on: Sdf, p: P3, height: number, step = 0.0006): P3 {
  let [x, y, z] = p;
  for (let i = 0; i < 8; i++) {
    const g = gradient(on, x, y, z, step);
    const d = on(x, y, z) - height;
    [x, y, z] = [x - g[0] * d, y - g[1] * d, z - g[2] * d];
  }
  return [x, y, z];
}
export const mixed = (a: P3, b: P3, t: number): P3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
