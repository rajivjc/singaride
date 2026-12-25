import { BufferAttribute, BufferGeometry, Color } from 'three';

export type V3 = readonly [number, number, number];

/** What makes a part shine. The numbers are read by material.ts. */
export const LIGHT = { none: 0, always: 1, brake: 2, left: 3, right: 4, free: 5, tail: 6 } as const;
/** Which picture a part shows. Plates and boards differ from copy to copy. */
export const PICTURE = { none: 0, frontPlate: 1, rearPlate: 2, board: 3, number: 4, sign: 5 } as const;

export interface Pen {
  /** sRGB hex. Multiplied with the copy's own paint where `tint` is on. */
  color: string;
  tint?: boolean;
  rough?: number;
  metal?: number;
  light?: number;
}

const SIZES = { position: 3, normal: 3, uv: 2, color: 3, surf: 4, wheel: 4 } as const;
type Name = keyof typeof SIZES;

export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (v: V3): V3 => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};

const scratch = new Color();
const mixed = new Map<string, V3>();
/** Reading a colour takes a while, and a vehicle asks for the same few thousands of times. */
function rgbOf(color: string): V3 {
  let rgb = mixed.get(color);
  if (!rgb) {
    scratch.set(color);
    mixed.set(color, (rgb = [scratch.r, scratch.g, scratch.b]));
  }
  return rgb;
}

/** Numbers in a corner, all attributes together. */
const ROW = 19;
const row = new Float64Array(ROW);

/** Builds a vehicle. Front is -z, up is y, right is x. Lengths are metres. */
export class Mesher {
  private data: Record<Name, number[]> = { position: [], normal: [], uv: [], color: [], surf: [], wheel: [] };
  private index: number[] = [];
  /** Corners are the same if all their numbers are, to half a millimetre: rounded, `ROW` for each corner. */
  private rounded = new Int32Array(ROW * 1024);
  /** The newest corner with a hash, and for each corner the one before it with the same. */
  private newest = new Map<number, number>();
  private before: number[] = [];
  private pen: Required<Pen> = { color: '#fff', tint: false, rough: 0.6, metal: 0, light: 0 };
  private rgb: V3 = [1, 1, 1];
  private axle: readonly [number, number, number, number] = [0, 0, 0, 0];

  get triangles(): number {
    return this.index.length / 3;
  }

  use(pen: Pen): this {
    this.pen = { tint: false, rough: 0.6, metal: 0, light: 0, ...pen };
    this.rgb = rgbOf(pen.color);
    return this;
  }

  /** What follows rolls about an axle at (y, z). `steerX` is where a front wheel turns, or 0. */
  roll(y = 0, z = 0, on = false, steerX = 0): this {
    this.axle = [y, z, on ? 1 : 0, steerX];
    return this;
  }

  /** `kind` is one of PICTURE. */
  vertex(p: V3, n: V3, uv: readonly [number, number] = [0, 0], kind = 0): number {
    const { data: d, pen, axle, rgb } = this;
    const [u, v, tint] = [uv[0] + kind * 2, uv[1], pen.tint ? 1 : 0];
    // One by one, because `set` is slow for so few.
    for (let k = 0; k < 3; k++) {
      row[k] = p[k]!;
      row[k + 3] = n[k]!;
      row[k + 8] = rgb[k]!;
    }
    row[6] = u;
    row[7] = v;
    row[11] = tint;
    row[12] = pen.rough;
    row[13] = pen.metal;
    row[14] = pen.light;
    for (let k = 0; k < 4; k++) row[k + 15] = axle[k]!;
    const i = this.before.length;
    if ((i + 1) * ROW > this.rounded.length) {
      const larger = new Int32Array(this.rounded.length * 2);
      larger.set(this.rounded);
      this.rounded = larger;
    }
    const { rounded } = this;
    let hash = 0;
    for (let k = 0; k < ROW; k++) {
      const whole = Math.round(row[k]! * 2000);
      rounded[i * ROW + k] = whole;
      hash = Math.imul(hash ^ whole, 0x9e3779b1);
      hash ^= hash >>> 15;
    }
    const same = this.newest.get(hash);
    search: for (let known = same ?? -1; known >= 0; known = this.before[known]!) {
      for (let k = 0; k < ROW; k++) if (rounded[known * ROW + k] !== rounded[i * ROW + k]) continue search;
      return known;
    }
    this.newest.set(hash, i);
    this.before.push(same ?? -1);
    d.position.push(p[0], p[1], p[2]);
    d.normal.push(n[0], n[1], n[2]);
    d.uv.push(u, v);
    d.color.push(rgb[0], rgb[1], rgb[2]);
    d.surf.push(tint, pen.rough, pen.metal, pen.light);
    d.wheel.push(axle[0], axle[1], axle[2], axle[3]);
    return i;
  }

  private triangle(a: number, b: number, c: number): void {
    if (a !== b && b !== c && c !== a) this.index.push(a, b, c);
  }

  /** Four corners, anticlockwise from the front, starting bottom left. */
  quad(a: V3, b: V3, c: V3, d: V3, kind = 0): this {
    const n = unit(cross(sub(c, a), sub(d, b)));
    const uv = [[0, 0], [1, 0], [1, 1], [0, 1]] as const;
    const [i, j, k, l] = [a, b, c, d].map((p, m) => this.vertex(p, n, kind ? uv[m] : undefined, kind)) as [number, number, number, number];
    this.triangle(i, j, k);
    this.triangle(i, k, l);
    return this;
  }

  /** Two opposite corners. `soft` rounds the light across the edges, which hides how plain a box is. */
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, soft = 0): this {
    const c: V3 = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2];
    const h: V3 = [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2];
    for (const axis of [0, 1, 2] as const) {
      for (const sign of [-1, 1]) {
        const [u, v] = [(axis + 1) % 3, (axis + 2) % 3] as [0 | 1 | 2, 0 | 1 | 2];
        const ids = ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([a, b]) => {
          const p = [0, 0, 0];
          const n = [0, 0, 0];
          p[axis] = c[axis] + h[axis] * sign;
          p[u] = c[u] + h[u] * a;
          p[v] = c[v] + h[v] * b;
          n[axis] = sign;
          n[u] = a * soft;
          n[v] = b * soft;
          return this.vertex(p as unknown as V3, unit(n as unknown as V3));
        }) as [number, number, number, number];
        const [i, j, k, l] = sign > 0 ? ids : ([...ids].reverse() as typeof ids);
        this.triangle(i, j, k);
        this.triangle(i, k, l);
      }
    }
    return this;
  }

  /**
   * A skin over rows of points. Seen from outside, rows go to the right and the
   * points of a row go up. `pen` picks the look of each patch, or null for a gap.
   * Neighbouring patches share their light unless they meet at a sharp angle.
   */
  skin(rows: readonly (readonly V3[])[], pen: (row: number, col: number) => Pen | null, crease = 0.75, closed = false): this {
    const cols = rows[0]!.length;
    const wide = closed ? cols : cols - 1;
    const at = (i: number, j: number): V3 => rows[i]![j % cols]!;
    const faces = rows.slice(1).map((_, i) =>
      Array.from({ length: wide }, (_, j) => {
        const n = cross(sub(at(i + 1, j + 1), at(i, j)), sub(at(i, j + 1), at(i + 1, j)));
        const l = Math.hypot(n[0], n[1], n[2]);
        return { n: unit(n), l };
      }),
    );
    for (let i = 0; i < faces.length; i++) {
      for (let j = 0; j < wide; j++) {
        const own = faces[i]![j]!;
        const look = own.l < 1e-7 ? null : pen(i, j);
        if (!look) continue;
        this.use(look);
        const corner = (row: number, col: number): number => {
          let [x, y, z] = [0, 0, 0];
          for (let di = row - 1; di <= row; di++) {
            for (let dj = col - 1; dj <= col; dj++) {
              const f = faces[di]?.[closed ? (dj + cols) % cols : dj];
              if (!f || f.l <= 1e-7 || dot(f.n, own.n) <= crease) continue;
              x += f.n[0];
              y += f.n[1];
              z += f.n[2];
            }
          }
          return this.vertex(at(row, col), unit([x, y, z]));
        };
        const [a, b, c, d] = [corner(i, j), corner(i + 1, j), corner(i + 1, j + 1), corner(i, j + 1)];
        this.triangle(a, b, c);
        this.triangle(a, c, d);
      }
    }
    return this;
  }

  /** A round bar through the points, with a radius at each. */
  tube(points: readonly V3[], radii: number | readonly number[], sides = 8, flat = 1): this {
    const { pen } = this;
    const radius = (i: number): number => (typeof radii === 'number' ? radii : radii[i]!);
    const rings = points.map((p, i) => {
      const along = unit(sub(points[Math.min(points.length - 1, i + 1)]!, points[Math.max(0, i - 1)]!));
      const side = unit(Math.abs(along[1]) > 0.9 ? cross(along, [0, 0, 1]) : cross(along, [0, 1, 0]));
      const up = cross(side, along);
      return Array.from({ length: sides }, (_, k): V3 => {
        const a = (k / sides) * Math.PI * 2;
        const [c, s] = [Math.cos(a) * radius(i), Math.sin(a) * radius(i) * flat];
        return [p[0] + side[0] * c + up[0] * s, p[1] + side[1] * c + up[1] * s, p[2] + side[2] * c + up[2] * s];
      });
    });
    // Ends close to a point.
    const first = Array.from({ length: sides }, () => points[0]!);
    const last = Array.from({ length: sides }, () => points[points.length - 1]!);
    return this.skin([first, ...rings, last], () => pen, 0.6, true);
  }

  /** An egg shape. */
  ball(c: V3, r: V3, sides = 10, rows = 6): this {
    const { pen } = this;
    const rings = Array.from({ length: rows + 1 }, (_, j) => {
      const t = (Math.PI * j) / rows;
      return Array.from({ length: sides }, (_, k): V3 => {
        const a = (-k / sides) * Math.PI * 2;
        return [c[0] + Math.cos(a) * Math.sin(t) * r[0], c[1] + Math.cos(t) * r[1], c[2] + Math.sin(a) * Math.sin(t) * r[2]];
      });
    });
    return this.skin(rings, () => pen, 0.3, true).use(pen);
  }

  /** Rings about a left-right axle: pairs of x and radius, from the left. */
  lathe(y: number, z: number, outline: readonly (readonly [number, number])[], sides: number, pen: (ring: number, slice: number) => Pen | null, crease = 0.7): this {
    const rows = outline.map(([x, r]) =>
      Array.from({ length: sides }, (_, k): V3 => {
        const a = (k / sides) * Math.PI * 2;
        return [x, y + Math.cos(a) * r, z - Math.sin(a) * r];
      }),
    );
    return this.skin(rows, pen, crease, true);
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
