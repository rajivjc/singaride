import { BufferAttribute, BufferGeometry, Color, Vector3 } from 'three';

/** How the shared "frame" material paints a surface. Only Jewel's version knows stonework. */
export const PAINT = { plain: 0, planted: 1, metal: 2, paving: 3, glow: 4, setts: 5, stonework: 6 } as const;
export type PaintKind = (typeof PAINT)[keyof typeof PAINT];

type V3 = [number, number, number];

/**
 * Collects solid shapes into one mesh for the "frame" material. Colours are real
 * paint colours. Rods remember their radius, so the shader can keep them from
 * shimmering when they are thinner than a pixel.
 */
export class Shape {
  private position: number[] = [];
  private normal: number[] = [];
  private color: number[] = [];
  /** Rod radius, and which of PAINT to use. */
  private kind: number[] = [];
  private index: number[] = [];
  private paint = new Color();
  private painted: PaintKind = PAINT.plain;

  get triangles(): number {
    return this.index.length / 3;
  }

  use(colour: string | Color, kind: PaintKind = PAINT.plain): this {
    this.paint.set(colour);
    this.painted = kind;
    return this;
  }

  vertex(x: number, y: number, z: number, nx: number, ny: number, nz: number, thin = 0, shade = 1): number {
    this.position.push(x, y, z);
    this.normal.push(nx, ny, nz);
    this.color.push(this.paint.r * shade, this.paint.g * shade, this.paint.b * shade);
    this.kind.push(thin, this.painted);
    return this.position.length / 3 - 1;
  }

  triangle(a: number, b: number, c: number): void {
    this.index.push(a, b, c);
  }

  /** Four corners, anticlockwise seen from the front. */
  quad(a: V3, b: V3, c: V3, d: V3, both = false): void {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const;
    const w = [d[0] - a[0], d[1] - a[1], d[2] - a[2]] as const;
    let [nx, ny, nz] = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const l = Math.hypot(nx, ny, nz) || 1;
    [nx, ny, nz] = [nx / l, ny / l, nz / l];
    const i = this.vertex(...a, nx, ny, nz);
    for (const p of [b, c, d]) this.vertex(...p, nx, ny, nz);
    this.index.push(i, i + 1, i + 2, i, i + 2, i + 3);
    if (both) this.quad(d, c, b, a);
  }

  /** A rod along a path. `radius` may change along it. */
  rod(path: Vector3[], radius: number | ((t: number) => number), sides: number, shade: (t: number) => number = () => 1): void {
    const along = new Vector3();
    const side = new Vector3();
    const other = new Vector3();
    const n = new Vector3();
    const start = this.position.length / 3;
    path.forEach((p, i) => {
      along.subVectors(path[Math.min(i + 1, path.length - 1)]!, path[Math.max(i - 1, 0)]!).normalize();
      side.set(0, 1, 0);
      if (Math.abs(along.y) > 0.92) side.set(1, 0, 0);
      side.addScaledVector(along, -side.dot(along)).normalize();
      other.crossVectors(along, side);
      const t = i / (path.length - 1);
      const r = typeof radius === 'number' ? radius : radius(t);
      for (let s = 0; s < sides; s++) {
        const a = (s / sides) * Math.PI * 2;
        n.copy(side).multiplyScalar(Math.cos(a)).addScaledVector(other, Math.sin(a));
        this.vertex(p.x + n.x * r, p.y + n.y * r, p.z + n.z * r, n.x, n.y, n.z, r, shade(t));
      }
    });
    for (let i = 0; i + 1 < path.length; i++) {
      for (let s = 0; s < sides; s++) {
        const a = start + i * sides + s;
        const b = start + i * sides + ((s + 1) % sides);
        this.index.push(a, b, b + sides, a, b + sides, a + sides);
      }
    }
  }

  /** A closed hoop round an upright axis. */
  hoop(x: number, y: number, z: number, r: number, thick: number, count: number, sides: number): void {
    this.rod(Array.from({ length: count + 1 }, (_, i) => new Vector3(x + Math.cos((i / count) * Math.PI * 2) * r, y, z + Math.sin((i / count) * Math.PI * 2) * r)), thick, sides);
  }

  /**
   * A round shape turned about an upright line. The profile lists [radius, height]
   * upwards for an outside surface. `shade` darkens each row.
   */
  turned(x: number, z: number, profile: [number, number, number?][], sides: number, wobble?: (a: number, y: number) => number): void {
    const start = this.position.length / 3;
    profile.forEach(([r, y, shade = 1], i) => {
      const [r0, y0] = profile[Math.max(0, i - 1)]!;
      const [r1, y1] = profile[Math.min(profile.length - 1, i + 1)]!;
      const l = Math.hypot(r1 - r0, y1 - y0) || 1;
      const [out, up] = [(y1 - y0) / l, -(r1 - r0) / l];
      for (let s = 0; s <= sides; s++) {
        const a = (s / sides) * Math.PI * 2;
        const far = r * (wobble ? wobble(a, y) : 1);
        this.vertex(x + Math.cos(a) * far, y, z + Math.sin(a) * far, Math.cos(a) * out, up, Math.sin(a) * out, 0, shade);
      }
    });
    const row = sides + 1;
    for (let i = 0; i + 1 < profile.length; i++) {
      for (let s = 0; s < sides; s++) {
        const a = start + i * row + s;
        this.index.push(a, a + row, a + 1, a + 1, a + row, a + row + 1);
      }
    }
  }

  /** A box about an upright axis. (ux, uz) points along its long side. */
  box(x: number, z: number, ux: number, uz: number, along: number, across: number, bottom: number, top: number, under = false): void {
    const [a, b] = [along / 2, across / 2];
    const p = (i: number, j: number, y: number): V3 => [x + ux * i * a - uz * j * b, y, z + uz * i * a + ux * j * b];
    const c: [number, number][] = [[-1, 1], [1, 1], [1, -1], [-1, -1]];
    c.forEach(([i, j], k) => {
      const [m, n] = c[(k + 1) % 4]!;
      this.quad(p(i, j, bottom), p(m, n, bottom), p(m, n, top), p(i, j, top));
    });
    this.quad(p(-1, 1, top), p(1, 1, top), p(1, -1, top), p(-1, -1, top));
    if (under) this.quad(p(-1, -1, bottom), p(1, -1, bottom), p(1, 1, bottom), p(-1, 1, bottom));
  }

  geometry(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.position), 3));
    g.setAttribute('normal', new BufferAttribute(new Int8Array(this.normal.map((n) => Math.round(n * 127))), 3, true));
    g.setAttribute('color', new BufferAttribute(new Float32Array(this.color), 3));
    g.setAttribute('kind', new BufferAttribute(new Float32Array(this.kind), 2));
    const corners = this.position.length / 3;
    g.setIndex(new BufferAttribute(corners > 65535 ? new Uint32Array(this.index) : new Uint16Array(this.index), 1));
    g.computeBoundingSphere();
    return g;
  }
}
