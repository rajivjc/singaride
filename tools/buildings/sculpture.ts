/**
 * Carved things with a surface of their own: rounded shapes that keep exact normals,
 * so that few triangles look smooth, drawn with the `carved` material of src/modules/merlion.
 */
import type { TileInput } from '../../src/world/tilefile.ts';
import { cross, type V3 } from './mesh.ts';
import type { P } from './shape.ts';

export class Sculpture {
  private readonly position: number[] = [];
  private readonly normal: number[] = [];
  private readonly uv: number[] = [];
  private readonly colour: number[] = [];
  private readonly index: number[] = [];

  get triangles(): number {
    return this.index.length / 3;
  }

  /** `uv` says what the surface is made of: see src/modules/merlion/surface.ts. `paint` is sRGB, 0 to 1. */
  corner(at: V3, normal: V3, uv: P, paint: V3): number {
    this.position.push(...at);
    this.normal.push(...normal);
    this.uv.push(...uv);
    this.colour.push(...paint);
    return this.position.length / 3 - 1;
  }

  triangle(a: number, b: number, c: number): void {
    this.index.push(a, b, c);
  }

  /** A curved sheet in rows, shaded smoothly. Seen from its front, rows run upwards and columns to the right. `round` joins its two ends. */
  sheet(rows: { at: V3; uv: P; paint: V3 }[][], round = false): void {
    const wide = rows[0]!.length;
    const normals = rows.map((row) => row.map((): V3 => [0, 0, 0]));
    const faces: [P, P, P][] = [];
    for (let r = 0; r + 1 < rows.length; r++) {
      for (let c = 0; c + 1 < wide; c++) faces.push([[r, c], [r, c + 1], [r + 1, c + 1]], [[r, c], [r + 1, c + 1], [r + 1, c]]);
    }
    for (const face of faces) {
      const [a, b, c] = face.map(([r, k]) => rows[r]![k]!.at) as [V3, V3, V3];
      const n = cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]);
      for (const [r, k] of face) {
        const ends = round && (k === 0 || k === wide - 1) ? [0, wide - 1] : [k];
        for (const e of ends) for (let i = 0; i < 3; i++) normals[r]![e]![i]! += n[i]!;
      }
    }
    const ids = rows.map((row, r) => row.map(({ at, uv, paint }, c) => {
      const n = normals[r]![c]!;
      const l = Math.hypot(...n) || 1;
      return this.corner(at, [n[0] / l, n[1] / l, n[2] / l], uv, paint);
    }));
    for (const [[ar, ac], [br, bc], [cr, cc]] of faces) this.triangle(ids[ar]![ac]!, ids[br]![bc]!, ids[cr]![cc]!);
  }

  /** The triangles drawn since there were `from` of them. */
  *drawn(from: number): Generator<[V3, V3, V3]> {
    const at = (i: number): V3 => [this.position[i * 3]!, this.position[i * 3 + 1]!, this.position[i * 3 + 2]!];
    for (let i = from * 3; i < this.index.length; i += 3) yield [at(this.index[i]!), at(this.index[i + 1]!), at(this.index[i + 2]!)];
  }

  out(): NonNullable<TileInput['meshes']>[number] | null {
    if (!this.index.length) return null;
    return {
      material: 'carved',
      position: { values: this.position, type: 'i16', scale: 1 / 128 },
      normal: { values: this.normal, type: 'i16', scale: 1 / 512 },
      uv: { values: this.uv, type: 'i16', scale: 1 / 128 },
      color: { values: this.colour, type: 'u8', scale: 1 / 255 },
      index: this.position.length / 3 <= 65536 ? new Uint16Array(this.index) : new Uint32Array(this.index),
    };
  }
}
