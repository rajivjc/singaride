import { MeshoptSimplifier } from 'meshoptimizer';
import { Box3, type BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, Matrix4, Quaternion, TubeGeometry, Vector3 } from 'three';
import { BONES, type BoneName } from '../../src/modules/bike/rig.ts';
import type { PartData } from '../../src/modules/bike/modelfile.ts';
import { PATTERNS, type Pattern } from '../../src/modules/bike/patterns.ts';
import { gradient, mesh, type P3, type Sdf } from './sdf.ts';

export interface Finish {
  colour: string;
  rough: number;
  metal?: number;
  pattern?: Pattern;
}
export type Paint = Finish | ((x: number, y: number, z: number) => Finish);
export interface Layer {
  shape: Sdf;
  paint: Paint;
}
export type Weights = (x: number, y: number, z: number) => Partial<Record<BoneName, number>>;

const UP = new Vector3(0, 1, 0);
const colours = new Map<string, [number, number, number]>();
function rgb(hex: string): [number, number, number] {
  let c = colours.get(hex);
  if (!c) {
    const parsed = new Color(hex).convertLinearToSRGB();
    c = [parsed.r, parsed.g, parsed.b];
    colours.set(hex, c);
  }
  return c;
}

/** One moving piece of the bike or rider, collected from sculpted and turned shapes. */
export class Part {
  readonly position: number[] = [];
  readonly normal: number[] = [];
  readonly colour: number[] = [];
  readonly finish: number[] = [];
  readonly index: number[] = [];
  readonly skin: number[] = [];
  readonly skinWeight: number[] = [];
  open: Float32Array | null = null;
  /** Can be changed between shapes, for one that follows a single bone. */
  weights: Weights | undefined;

  constructor(weights?: Weights) {
    this.weights = weights;
  }

  /** Picks up a part that another worker made. `skin` is empty when nothing bends. */
  static from(raw: Pick<Part, 'position' | 'normal' | 'colour' | 'finish' | 'index' | 'skin' | 'skinWeight'>): Part {
    const part = new Part();
    return Object.assign(part, raw);
  }

  get count(): number {
    return this.position.length / 3;
  }

  /** Smooth, organic shapes. Layers sit against each other; each keeps its own paint. */
  sculpt(layers: Layer[], min: P3, max: P3, cell: number, triangles: number, matrix?: Matrix4): this {
    const all: Sdf = (x, y, z) => {
      let d = Infinity;
      for (const l of layers) d = Math.min(d, l.shape(x, y, z));
      return d;
    };
    const { positions, normals, index } = mesh(all, min, max, cell);
    if (positions.length === 0) throw new Error('Nothing to sculpt inside these bounds');
    const count = positions.length / 3;
    const extra = new Float32Array(count * 9);
    for (let i = 0; i < count; i++) {
      const [x, y, z] = [positions[i * 3]!, positions[i * 3 + 1]!, positions[i * 3 + 2]!];
      let nearest = layers[0]!;
      let best = Infinity;
      for (const l of layers) {
        const d = l.shape(x, y, z);
        if (d < best) [best, nearest] = [d, l];
      }
      const f = typeof nearest.paint === 'function' ? nearest.paint(x, y, z) : nearest.paint;
      extra.set([normals[i * 3]!, normals[i * 3 + 1]!, normals[i * 3 + 2]!, ...rgb(f.colour), f.rough, f.metal ?? 0, PATTERNS.indexOf(f.pattern ?? 'plain')], i * 9);
    }
    const [reduced] = MeshoptSimplifier.simplifyWithAttributes(
      index, positions, 3, extra, 9, [0.6, 0.6, 0.6, 2, 2, 2, 0.4, 0.4, 0.4], null, triangles * 3, 0.02,
    );
    const renumber = new Map<number, number>();
    const flip = matrix !== undefined && matrix.determinant() < 0;
    for (let i = 0; i < reduced.length; i++) {
      const old = reduced[flip ? i - (i % 3) + [0, 2, 1][i % 3]! : i]!;
      let id = renumber.get(old);
      if (id === undefined) {
        id = this.vertex(
          new Vector3().fromArray(positions, old * 3), new Vector3().fromArray(extra, old * 9),
          [extra[old * 9 + 3]!, extra[old * 9 + 4]!, extra[old * 9 + 5]!],
          extra[old * 9 + 6]!, extra[old * 9 + 7]!, extra[old * 9 + 8]!, matrix,
        );
        renumber.set(old, id);
      }
      this.index.push(id);
    }
    return this;
  }

  /** Turned, drawn or machined shapes, straight from three.js geometry. */
  solid(geometry: BufferGeometry, finish: Finish, matrix?: Matrix4): this {
    const p = geometry.getAttribute('position');
    const n = geometry.getAttribute('normal');
    const base = this.count;
    for (let i = 0; i < p.count; i++) {
      this.vertex(
        new Vector3().fromBufferAttribute(p, i), new Vector3().fromBufferAttribute(n, i),
        rgb(finish.colour), finish.rough, finish.metal ?? 0, PATTERNS.indexOf(finish.pattern ?? 'plain'), matrix,
      );
    }
    const flip = matrix !== undefined && matrix.determinant() < 0;
    const order = geometry.index ? [...geometry.index.array] : Array.from({ length: p.count }, (_, i) => i);
    for (let i = 0; i < order.length; i += 3) {
      const [a, b, c] = [order[i]!, order[i + 1]!, order[i + 2]!];
      this.index.push(base + a, base + (flip ? c : b), base + (flip ? b : c));
    }
    return this;
  }

  tube(from: Vector3, to: Vector3, r0: number, r1: number, finish: Finish, sides = 20): this {
    const along = to.clone().sub(from);
    const geometry = new CylinderGeometry(r1, r0, along.length(), sides).translate(0, along.length() / 2, 0);
    const turn = new Quaternion().setFromUnitVectors(UP, along.normalize());
    return this.solid(geometry, finish, new Matrix4().compose(from, turn, new Vector3(1, 1, 1)));
  }

  cable(points: Vector3[], radius: number, finish: Finish, segments = 40, sides = 8, matrix?: Matrix4): this {
    return this.solid(new TubeGeometry(new CatmullRomCurve3(points, false, 'centripetal'), segments, radius, sides), finish, matrix);
  }

  /** A row of thread lying on a sculpted surface, following a line drawn near it. */
  stitches(on: Sdf, line: P3[], finish: Finish, matrix?: Matrix4, length = 0.0022, gap = 0.0016, radius = 0.00036): this {
    const curve = new CatmullRomCurve3(line.map((p) => new Vector3(...p)), false, 'centripetal');
    const steps = Math.floor(curve.getLength() / (length + gap));
    const drop = (p: Vector3): [Vector3, Vector3] => {
      let normal = new Vector3();
      for (let i = 0; i < 6; i++) {
        normal = new Vector3(...gradient(on, p.x, p.y, p.z, 0.0004));
        p.addScaledVector(normal, -on(p.x, p.y, p.z));
      }
      return [p, normal];
    };
    for (let i = 0; i < steps; i++) {
      const start = (i * (length + gap)) / curve.getLength();
      const end = start + length / curve.getLength();
      if (end > 1) break;
      const [a, na] = drop(curve.getPointAt(start));
      const [b, nb] = drop(curve.getPointAt(end));
      const mid = drop(a.clone().lerp(b, 0.5))[0].addScaledVector(na, radius * 1.5);
      const path = new CatmullRomCurve3([a.addScaledVector(na, -radius * 0.4), mid, b.addScaledVector(nb, -radius * 0.4)]);
      this.solid(new TubeGeometry(path, 4, radius, 5), finish, matrix);
    }
    return this;
  }

  /** Fewer triangles over the whole part, dropping vertices nobody uses. */
  trim(triangles: number): this {
    if (this.index.length / 3 <= triangles) return this;
    const order = this.simplify(this.index, triangles, 0.0025);
    const renumber = new Map<number, number>();
    const index = order.map((old) => {
      if (!renumber.has(old)) renumber.set(old, renumber.size);
      return renumber.get(old)!;
    });
    const keep = [...renumber.keys()];
    const pick = (values: number[], size: number) => {
      const next = keep.flatMap((old) => values.slice(old * size, old * size + size));
      values.length = 0;
      for (const v of next) values.push(v);
    };
    pick(this.position, 3);
    pick(this.normal, 3);
    pick(this.colour, 3);
    pick(this.finish, 3);
    if (this.skin.length > 0) {
      pick(this.skin, 4);
      pick(this.skinWeight, 4);
    }
    this.index.length = 0;
    for (const i of index) this.index.push(i);
    return this;
  }

  /** A coarse copy that only has to look right as a shadow. */
  shade(triangles: number): number[] {
    const index = this.solidPieces();
    const positions = Float32Array.from(this.position);
    const [tidy] = MeshoptSimplifier.simplify(index, positions, 3, triangles * 3, 0.015, ['ErrorAbsolute', 'Prune']);
    if (tidy.length <= triangles * 4) return [...tidy];
    // Gear teeth and the like can't be thinned out tidily. A shadow doesn't mind.
    const [rough] = MeshoptSimplifier.simplifySloppy(index, positions, 3, null, triangles * 3, 1);
    return [...rough];
  }

  /** Triangles of the pieces thick enough to cast a shadow of their own: no spokes, screws or stitches. */
  private solidPieces(): Uint32Array {
    const at = MeshoptSimplifier.generatePositionRemap(Float32Array.from(this.position), 3);
    const piece = Uint32Array.from(at);
    const root = (i: number): number => {
      while (piece[i] !== i) i = piece[i] = piece[piece[i]!]!;
      return i;
    };
    const { index } = this;
    for (let i = 0; i < index.length; i += 3) {
      for (const k of [1, 2]) piece[root(at[index[i + k]!]!)] = root(at[index[i]!]!);
    }
    const area = new Map<number, number>();
    const bounds = new Map<number, Box3>();
    const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
    for (let i = 0; i < index.length; i += 3) {
      const id = root(at[index[i]!]!);
      [a, b, c].forEach((v, k) => v.fromArray(this.position, index[i + k]! * 3));
      const box = bounds.get(id) ?? new Box3();
      bounds.set(id, box.expandByPoint(a).expandByPoint(b).expandByPoint(c));
      area.set(id, (area.get(id) ?? 0) + b.sub(a).cross(c.sub(a)).length() / 2);
    }
    const thick = (id: number): boolean => {
      const length = bounds.get(id)!.getSize(a).length();
      return length > 0.03 && area.get(id)! / length > 0.0125;
    };
    const kept = index.filter((_, i) => thick(root(at[index[i - (i % 3)]!]!)));
    return Uint32Array.from(kept);
  }

  /** `error` is in metres. Colours, finishes and normals hold their edges. */
  simplify(list: ArrayLike<number>, triangles: number, error: number): number[] {
    const index = Uint32Array.from(list);
    const positions = Float32Array.from(this.position);
    const target = Math.floor(triangles) * 3;
    // Openness too, or a dark vertex hidden under a strap would smear across the cloth beside it.
    const extra = new Float32Array(this.count * 10);
    for (let i = 0; i < this.count; i++) {
      extra[i * 10 + 9] = this.open?.[i] ?? 1;
      for (let k = 0; k < 3; k++) {
        extra[i * 10 + k] = this.normal[i * 3 + k]!;
        extra[i * 10 + 3 + k] = this.colour[i * 3 + k]!;
        extra[i * 10 + 6 + k] = this.finish[i * 3 + k]!;
      }
    }
    return [...MeshoptSimplifier.simplifyWithAttributes(
      index, positions, 3, extra, 10, [0.6, 0.6, 0.6, 2, 2, 2, 0.4, 0.4, 0.4, 1.5], null, target, error, ['ErrorAbsolute', 'Prune'],
    )[0]];
  }

  toData(lists: Pick<PartData, 'index' | 'mid' | 'seat'>): PartData {
    let far = 0;
    for (const v of this.position) far = Math.max(far, Math.abs(v));
    // A twentieth of a millimetre is plenty, and rounder numbers pack smaller.
    const scale = Math.max(far / 32767, 0.00005);
    const count = this.count;
    const position = new Int16Array(count * 4);
    const normal = new Int8Array(count * 4);
    const tint = new Uint8Array(count * 4);
    const finish = new Uint8Array(count * 4);
    for (let i = 0; i < count; i++) {
      for (let k = 0; k < 3; k++) {
        position[i * 4 + k] = Math.round(this.position[i * 3 + k]! / scale);
        normal[i * 4 + k] = Math.round(this.normal[i * 3 + k]! * 127);
        tint[i * 4 + k] = Math.round(this.colour[i * 3 + k]! * 255);
      }
      tint[i * 4 + 3] = Math.round((this.open?.[i] ?? 1) * 255);
      finish[i * 4] = Math.round(this.finish[i * 3]! * 255);
      finish[i * 4 + 1] = Math.round(this.finish[i * 3 + 1]! * 255);
      finish[i * 4 + 2] = this.finish[i * 3 + 2]!;
    }
    return {
      scale,
      position,
      normal,
      tint,
      finish,
      ...(this.skin.length > 0 && { skinIndex: Uint8Array.from(this.skin), skinWeight: Uint8Array.from(this.skinWeight) }),
      ...lists,
    };
  }

  private vertex(
    p: Vector3, n: Vector3, colour: readonly number[], rough: number, metal: number, pattern: number, matrix?: Matrix4,
  ): number {
    if (matrix) {
      p.applyMatrix4(matrix);
      n.transformDirection(matrix);
    }
    this.position.push(p.x, p.y, p.z);
    this.normal.push(n.x, n.y, n.z);
    this.colour.push(...colour);
    this.finish.push(rough, metal, pattern);
    if (this.weights) {
      const top = Object.entries(this.weights(p.x, p.y, p.z)).filter(([, w]) => w > 0.004).sort((a, b) => b[1] - a[1]).slice(0, 4);
      const total = top.reduce((sum, [, w]) => sum + w, 0);
      let left = 255;
      for (let i = 3; i >= 0; i--) {
        const [bone, w] = top[i] ?? ['torso', 0];
        const share = i === 0 ? left : Math.round((w / total) * 255);
        left -= share;
        this.skin[(this.count - 1) * 4 + i] = BONES.indexOf(bone as BoneName);
        this.skinWeight[(this.count - 1) * 4 + i] = share;
      }
    }
    return this.count - 1;
  }
}
