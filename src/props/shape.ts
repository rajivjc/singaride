import { BufferAttribute, BufferGeometry, Color } from 'three';

/** Where a vertex samples the shared picture sheet: left, bottom, right, top, from 0 to 1. */
export type UvRect = readonly [number, number, number, number];
type V3 = readonly [number, number, number];

export interface Pen {
  /** sRGB hex. Multiplied with the copy's own colour where `tint` is on. */
  color: string;
  /** Takes the colour of each copy, such as car paint or a shirt. */
  tint?: boolean;
  rough?: number;
  metal?: number;
  /** Light given off, as a multiple of the colour. */
  glow?: number;
  /** Only glows while the copy's flag is on. Used for brake lights. */
  signal?: boolean;
}

/**
 * A moving part. It turns about a left-right axle through (y, z).
 * `swing` is in radians, and `at` is where in the cycle it starts, 0 to 1.
 */
export interface Joint { y: number; z: number; swing: number; at: number }
/** Give as `swing` for a part that goes all the way round, such as a wheel. */
export const SPIN = 10;
const STILL: Joint = { y: 0, z: 0, swing: 0, at: 0 };

/** Every model has these, so that all of them can share one batch and one material. */
const SIZES = { position: 3, normal: 3, uv: 2, color: 3, surf: 4, joint: 4, knee: 4 } as const;
type Name = keyof typeof SIZES;

const scratch = new Color();

/** Builds a model from simple solids. Front is -z, up is y, right is x. Lengths are metres. */
export class Shape {
  private data: Record<Name, number[]> = { position: [], normal: [], uv: [], color: [], surf: [], joint: [], knee: [] };
  private index: number[] = [];
  private pen: Required<Pen> = { color: '#fff', tint: false, rough: 0.8, metal: 0, glow: 0, signal: false };
  private rgb: V3 = [1, 1, 1];
  private limb = STILL;
  private shin = STILL;
  private readonly blank: readonly [number, number];

  /** `blank` is a white spot on the picture sheet, for parts without a picture. */
  constructor(blank: readonly [number, number]) {
    this.blank = blank;
  }

  get triangles(): number {
    return this.index.length / 3;
  }

  use(pen: Pen): this {
    this.pen = { tint: false, rough: 0.8, metal: 0, glow: 0, signal: false, ...pen };
    scratch.set(pen.color);
    this.rgb = [scratch.r, scratch.g, scratch.b];
    return this;
  }

  /** What follows swings about `limb`, after first bending about `shin`. */
  swing(limb: Joint = STILL, shin: Joint = STILL): this {
    this.limb = limb;
    this.shin = shin;
    return this;
  }

  private vertex(p: V3, n: V3, uv: readonly [number, number] = this.blank): number {
    const { data: d, pen, limb, shin } = this;
    d.position.push(...p);
    d.normal.push(...n);
    d.uv.push(...uv);
    d.color.push(...this.rgb);
    d.surf.push(pen.tint ? 1 : 0, pen.rough, pen.metal, pen.signal ? -pen.glow : pen.glow);
    d.joint.push(limb.y, limb.z, limb.swing, limb.at);
    d.knee.push(shin.y, shin.z, shin.swing, shin.at);
    return d.position.length / 3 - 1;
  }

  /** Four corners, anticlockwise from the front, starting bottom left. */
  quad(a: V3, b: V3, c: V3, d: V3, uv?: UvRect): this {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const;
    const v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]] as const;
    const n = unit([u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]);
    const at = uv && ([[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]] as const);
    const [i, j, k, l] = [a, b, c, d].map((p, m) => this.vertex(p, n, at?.[m])) as [number, number, number, number];
    this.index.push(i, j, k, i, k, l);
    return this;
  }

  /** Two opposite corners. `bottom: false` leaves out a face that nobody sees. */
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, bottom = true): this {
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]);
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]);
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]);
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]);
    this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]);
    if (bottom) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]);
    return this;
  }

  /** A round bar through the points, with a radius at each. */
  tube(points: readonly V3[], radii: number | readonly number[], sides = 8, caps = true): this {
    const rings = points.map((p, i) => {
      const from = points[Math.max(0, i - 1)]!;
      const to = points[Math.min(points.length - 1, i + 1)]!;
      const along = unit([to[0] - from[0], to[1] - from[1], to[2] - from[2]]);
      const side = unit(Math.abs(along[1]) > 0.9 ? cross(along, [0, 0, 1]) : cross(along, [0, 1, 0]));
      const up = cross(side, along);
      const r = typeof radii === 'number' ? radii : radii[i]!;
      return Array.from({ length: sides }, (_, k): V3 => {
        const a = (-k / sides) * Math.PI * 2;
        const [c, s] = [Math.cos(a) * r, Math.sin(a) * r];
        return [p[0] + side[0] * c + up[0] * s, p[1] + side[1] * c + up[1] * s, p[2] + side[2] * c + up[2] * s];
      });
    });
    return this.loft(rings, caps);
  }

  /** A disc facing `axis` x or z. `uv` puts a picture on it. */
  disc(centre: V3, radius: number, axis: 'x' | '-x' | 'z' | '-z', sides = 16, uv?: UvRect): this {
    const sign = axis.startsWith('-') ? -1 : 1;
    const flat = axis.endsWith('x');
    const n: V3 = flat ? [sign, 0, 0] : [0, 0, sign];
    const ids = Array.from({ length: sides }, (_, k) => {
      const a = (k / sides) * Math.PI * 2;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const p: V3 = flat
        ? [centre[0], centre[1] + s * radius, centre[2] - c * radius * sign]
        : [centre[0] + c * radius * sign, centre[1] + s * radius, centre[2]];
      const at = uv && ([uv[0] + ((c + 1) / 2) * (uv[2] - uv[0]), uv[1] + ((s + 1) / 2) * (uv[3] - uv[1])] as const);
      return this.vertex(p, n, at);
    });
    for (let k = 2; k < sides; k++) this.index.push(ids[0]!, ids[k - 1]!, ids[k]!);
    return this;
  }

  /** An egg shape, or part of one from the bottom (0) to the top (1). */
  ball(c: V3, r: V3, sides = 10, rows = 6, from = 0, to = 1): this {
    const rings = Array.from({ length: rows + 1 }, (_, j) => {
      const t = Math.PI * (from + ((to - from) * j) / rows);
      const [w, y] = [Math.max(Math.sin(t), 1e-3), -Math.cos(t)];
      return Array.from({ length: sides }, (_, k): V3 => {
        const a = (-k / sides) * Math.PI * 2;
        return [c[0] + Math.cos(a) * w * r[0], c[1] + y * r[1], c[2] + Math.sin(a) * w * r[2]];
      });
    });
    return this.loft(rings, false);
  }

  /**
   * A skin over rings of the same number of points. Seen from the last ring
   * looking back at the first, the points run anticlockwise. Corners sharper
   * than `crease` stay sharp.
   */
  loft(rings: readonly (readonly V3[])[], caps = true, crease = 0.6): this {
    const count = rings[0]!.length;
    const face = (j: number, k: number): V3 => {
      const [a, b] = [rings[j]![k]!, rings[j]![(k + 1) % count]!];
      const [c, d] = [rings[j + 1]![(k + 1) % count]!, rings[j + 1]![k]!];
      // Across both diagonals, so a side that shrinks to a point still has a direction.
      return unit(cross(sub(c, a), sub(d, b)));
    };
    const faces = rings.slice(1).map((_, j) => Array.from({ length: count }, (_, k) => face(j, k)));
    for (let j = 0; j + 1 < rings.length; j++) {
      for (let k = 0; k < count; k++) {
        const own = faces[j]![k]!;
        const corner = (row: number, col: number): number => {
          let n: V3 = [0, 0, 0];
          for (const dj of [row - 1, row]) {
            for (const dk of [col - 1, col]) {
              const f = faces[dj]?.[(dk + count) % count];
              if (f && dot(f, own) > crease) n = [n[0] + f[0], n[1] + f[1], n[2] + f[2]];
            }
          }
          return this.vertex(rings[row]![col % count]!, dot(n, n) > 1e-9 ? unit(n) : own);
        };
        const [a, b, c, d] = [corner(j, k), corner(j, k + 1), corner(j + 1, k + 1), corner(j + 1, k)];
        this.index.push(a, b, c, a, c, d);
      }
    }
    if (caps) {
      this.fan([...rings[0]!].reverse());
      this.fan(rings[rings.length - 1]!);
    }
    return this;
  }

  /** A flat outline with no dents, anticlockwise from the front. */
  fan(points: readonly V3[], uv?: readonly (readonly [number, number])[]): this {
    let n: V3 = [0, 0, 0];
    for (let i = 2; i < points.length; i++) {
      const c = cross(sub(points[i - 1]!, points[0]!), sub(points[i]!, points[0]!));
      n = [n[0] + c[0], n[1] + c[1], n[2] + c[2]];
    }
    n = unit(n);
    const ids = points.map((p, i) => this.vertex(p, n, uv?.[i]));
    for (let i = 2; i < ids.length; i++) this.index.push(ids[0]!, ids[i - 1]!, ids[i]!);
    return this;
  }

  build(): BufferGeometry {
    const g = new BufferGeometry();
    for (const [name, size] of Object.entries(SIZES)) {
      g.setAttribute(name, new BufferAttribute(new Float32Array(this.data[name as Name]), size));
    }
    g.setIndex(new BufferAttribute(new Uint32Array(this.index), 1));
    return g;
  }
}

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (v: V3): V3 => {
  const l = Math.hypot(...v) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
