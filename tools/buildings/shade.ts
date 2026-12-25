/**
 * A much plainer copy of a tile's buildings, for the widest shadow map. A pixel of that
 * map is 37 cm across and starts 70 m from the rider, so ledges and pillars don't show.
 */
import { MeshoptSimplifier } from 'meshoptimizer';
import type { TileInput } from '../../src/world/tilefile.ts';
import type { V3 } from './mesh.ts';
import { triangulate, type Ring } from './shape.ts';

await MeshoptSimplifier.ready;

/** How far a simplified shape may stray from the real one, in metres. */
const STRAY = 1;
/** Corners closer than this become one, so that pieces drawn apart join up. */
const JOIN = 0.05;

export class Shade {
  private position: number[] = [];
  private index: number[] = [];

  get triangles(): number {
    return this.index.length / 3;
  }

  /** An outline pulled up to its roof. `raised` closes the bottom too, for parts that start in the air. */
  prism(ring: Ring, holes: Ring[], bottom: number, top: number, raised = false): void {
    if (top - bottom < 0.1) return;
    const base = this.position.length / 3;
    const all = [ring, ...holes];
    const count = all.reduce((n, r) => n + r.length, 0);
    for (const y of [bottom, top]) for (const [x, z] of all.flat()) this.position.push(x, y, z);
    let from = base;
    for (const r of all) {
      r.forEach((_, i) => {
        const [p, q] = [from + i, from + ((i + 1) % r.length)];
        this.index.push(p, q, q + count, p, q + count, p + count);
      });
      from += r.length;
    }
    for (const [a, b, c] of triangulate(ring, holes)) {
      this.index.push(base + count + a, base + count + b, base + count + c);
      if (raised) this.index.push(base + a, base + c, base + b);
    }
  }

  /** Anything else, with as few triangles as its shape allows. */
  shape(triangles: Iterable<[V3, V3, V3]>): void {
    const position: number[] = [];
    const known = new Map<string, number>();
    const corner = (p: V3): number => {
      const key = p.map((v) => Math.round(v / JOIN)).join();
      let id = known.get(key);
      if (id === undefined) {
        known.set(key, id = position.length / 3);
        position.push(...p);
      }
      return id;
    };
    const index: number[] = [];
    for (const [a, b, c] of triangles) {
      const [i, j, k] = [corner(a), corner(b), corner(c)];
      if (i !== j && j !== k && k !== i) index.push(i, j, k);
    }
    if (!index.length) return;
    const [kept] = MeshoptSimplifier.simplify(
      new Uint32Array(index), new Float32Array(position), 3, 0, STRAY, ['ErrorAbsolute', 'Prune', 'Permissive'],
    );
    const moved = new Map<number, number>();
    for (const old of kept) {
      let id = moved.get(old);
      if (id === undefined) {
        moved.set(old, id = this.position.length / 3);
        this.position.push(position[old * 3]!, position[old * 3 + 1]!, position[old * 3 + 2]!);
      }
      this.index.push(id);
    }
  }

  /** Null when nothing was added. */
  out(): NonNullable<TileInput['meshes']>[number] | null {
    if (!this.index.length) return null;
    const corners = this.position.length / 3;
    const fits = this.position.every((v) => Math.abs(v) < 511);
    return {
      material: 'facade',
      shadowOnly: true,
      position: fits ? { values: this.position, type: 'i16', scale: 1 / 64 } : new Float32Array(this.position),
      index: corners <= 65536 ? new Uint16Array(this.index) : new Uint32Array(this.index),
    };
  }
}
