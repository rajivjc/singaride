import { Color, ShapeUtils, Vector2 } from 'three';
import type { TileMesh } from '../../src/world/tilefile.ts';

type V3 = readonly [number, number, number];

/** Collects flat faces for one material of a tile. */
export class Faces {
  private position: number[] = [];
  private uv: number[] = [];
  private color: number[] = [];
  private index: number[] = [];
  private rgb: number[] = [1, 1, 1];

  get empty(): boolean {
    return this.index.length === 0;
  }

  paint(hex: string): this {
    this.rgb = new Color(hex).toArray();
    return this;
  }

  private vertex(p: V3, u: number, v: number): number {
    this.position.push(...p);
    this.uv.push(u, v);
    this.color.push(...this.rgb);
    return this.position.length / 3 - 1;
  }

  /** Anticlockwise from the front. `uv` runs from (u0, v0) to (u1, v1). */
  quad(a: V3, b: V3, c: V3, d: V3, u0 = 0, v0 = 0, u1 = 1, v1 = 1): this {
    const i = this.vertex(a, u0, v0);
    this.vertex(b, u1, v0);
    this.vertex(c, u1, v1);
    this.vertex(d, u0, v1);
    this.index.push(i, i + 1, i + 2, i, i + 2, i + 3);
    return this;
  }

  /** An upright bar from (ax, az) to (bx, bz), `half` metres thick to each side. */
  beam(ax: number, az: number, bx: number, bz: number, half: number, ya: number, yb: number, height: number, ends = true, under = true): this {
    const l = Math.hypot(bx - ax, bz - az) || 1;
    const [nx, nz] = [(-(bz - az) / l) * half, ((bx - ax) / l) * half];
    const low = (x: number, z: number, y: number): V3 => [x, y, z];
    const [a0, a1, b0, b1] = [low(ax - nx, az - nz, ya), low(ax + nx, az + nz, ya), low(bx - nx, bz - nz, yb), low(bx + nx, bz + nz, yb)];
    const up = (p: V3): V3 => [p[0], p[1] + height, p[2]];
    this.quad(a1, b1, up(b1), up(a1));
    this.quad(b0, a0, up(a0), up(b0));
    this.quad(up(a1), up(b1), up(b0), up(a0));
    if (under) this.quad(a0, b0, b1, a1);
    if (ends) {
      this.quad(b1, b0, up(b0), up(b1));
      this.quad(a0, a1, up(a1), up(a0));
    }
    return this;
  }

  /** A flat slab over an outline of x, z pairs. */
  slab(ring: readonly number[], bottom: number, top: number, edge: string, face: string, under: string): this {
    const points: Vector2[] = [];
    for (let i = 0; i < ring.length; i += 2) points.push(new Vector2(ring[i], ring[i + 1]));
    if (points.length > 3 && points[0]!.distanceTo(points[points.length - 1]!) < 0.01) points.pop();
    if (points.length < 3) return this;
    // Clockwise in x, z is anticlockwise seen from above.
    if (ShapeUtils.area(points) > 0) points.reverse();
    const n = points.length;
    this.paint(edge);
    points.forEach((p, i) => {
      const q = points[(i + 1) % n]!;
      this.quad([p.x, bottom, p.y], [q.x, bottom, q.y], [q.x, top, q.y], [p.x, top, p.y]);
    });
    const triangles = ShapeUtils.triangulateShape(points, []);
    for (const [y, colour, flip] of [[top, face, false], [bottom, under, true]] as const) {
      this.paint(colour);
      const at = points.map((p) => this.vertex([p.x, y, p.y], 0, 0));
      for (const [a, b, c] of triangles as [number, number, number][]) {
        const [i, j, k] = [at[a]!, at[b]!, at[c]!];
        this.index.push(i, ...(flip ? [k, j] : [j, k]));
      }
    }
    return this;
  }

  move(x: number, z: number): void {
    for (let i = 0; i < this.position.length; i += 3) {
      this.position[i]! += x;
      this.position[i + 2]! += z;
    }
  }

  mesh(material: string): TileMesh<{ values: number[]; type: 'i16' | 'u8'; scale: number }, Uint32Array<ArrayBuffer>> {
    return {
      material,
      position: { values: this.position, type: 'i16', scale: 1 / 64 },
      uv: { values: this.uv, type: 'i16', scale: 1 / 64 },
      color: { values: this.color, type: 'u8', scale: 1 / 255 },
      index: new Uint32Array(this.index),
    };
  }
}
