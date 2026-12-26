import { ACCENT, COLOUR_STEP, SEEDS, SIGNS, facade, facadeId, type FacadeName } from '../../src/modules/buildings/facades.ts';
import type { TileInput } from '../../src/world/tilefile.ts';
import { triangulate, type P, type Ring } from './shape.ts';

export type V3 = [number, number, number];

export interface Paint {
  facade: FacadeName;
  /** Hex colour, sRGB. */
  colour: string;
  accent?: keyof typeof ACCENT;
  /** 0 to 127. Varies the windows from one building to the next. */
  seed?: number;
}

const UV_STEP = 1 / 256;
/** Real white paint is far from pure white, and brighter walls would burn out in the sun. */
const WHITEST = 224;

const shares = new Map<string, V3>();
/** Red, green and blue of a colour such as "#d8c8a0", as shares of the whitest a wall may be. */
function shareOf(colour: string): V3 {
  let share = shares.get(colour);
  if (!share) {
    if (!/^#[0-9a-f]{6}$/i.test(colour)) throw new Error(`Bad colour "${colour}"`);
    const n = parseInt(colour.slice(1), 16);
    const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255];
    const k = Math.min(1, WHITEST / Math.max(r, g, b, 1)) / 255;
    shares.set(colour, (share = [r * k, g * k, b * k]));
  }
  return share;
}

/** Collects the triangles of one tile. Positions are tile metres with y above sea level. */
export class Mesh {
  readonly position: number[] = [];
  private uv: number[] = [];
  readonly colour: number[] = [];
  readonly index: number[] = [];

  get triangles(): number {
    return this.index.length / 3;
  }

  /** The triangles drawn since there were `from` of them. */
  *drawn(from: number): Generator<[V3, V3, V3]> {
    const at = (i: number): V3 => [this.position[i * 3]!, this.position[i * 3 + 1]!, this.position[i * 3 + 2]!];
    for (let i = from * 3; i < this.index.length; i += 3) yield [at(this.index[i]!), at(this.index[i + 1]!), at(this.index[i + 2]!)];
  }

  vertex(p: V3, uv: P, paint: Paint): number {
    const [r, g, b] = shareOf(paint.colour);
    this.position.push(p[0], p[1], p[2]);
    this.uv.push(uv[0], uv[1]);
    this.colour.push(
      r + COLOUR_STEP * facadeId(paint.facade),
      g + COLOUR_STEP * ((paint.seed ?? 0) % SEEDS),
      b + COLOUR_STEP * ACCENT[paint.accent ?? 'white'],
    );
    return this.position.length / 3 - 1;
  }

  /** Draws something, then grows or shrinks it about a point. */
  resized([x, y, z]: V3, scale: number, draw: () => void): void {
    const from = this.position.length;
    draw();
    const centre = [x, y, z];
    for (let i = from; i < this.position.length; i++) {
      const c = centre[i % 3]!;
      this.position[i] = c + (this.position[i]! - c) * scale;
    }
  }

  triangle(a: number, b: number, c: number): void {
    this.index.push(a, b, c);
  }

  /** Four corners, anticlockwise seen from the front. Texture runs a to b, then a to d. */
  quad(a: V3, b: V3, c: V3, d: V3, paint: Paint, uv: [number, number, number, number] = [0, 0, 1, 1]): void {
    const [u0, v0, u1, v1] = uv;
    const i = this.vertex(a, [u0, v0], paint);
    this.vertex(b, [u1, v0], paint);
    this.vertex(c, [u1, v1], paint);
    this.vertex(d, [u0, v1], paint);
    this.index.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }

  /** A quad whose pattern is laid out in metres. */
  panel(a: V3, b: V3, c: V3, d: V3, paint: Paint): void {
    const { width, height } = facade(paint.facade);
    const w = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / width;
    const h = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]) / height;
    this.quad(a, b, c, d, paint, [0, 0, w, h]);
  }

  /**
   * An upright wall from p to q, facing left of travel seen on a map with north
   * up (outwards for an outer ring). The pattern is stretched to a whole number
   * of bays and storeys, so windows are never cut. `rise` lets the top slope.
   */
  wall(p: P, q: P, bottom: number, top: number, paint: Paint, options: { rise?: [number, number]; storeys?: number } = {}): void {
    const { width, height, cells } = facade(paint.facade);
    const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const [ra, rb] = options.rise ?? [0, 0];
    if (length < 0.02 || top + Math.max(ra, rb) - bottom < 0.02) return;
    const bay = width / cells[0];
    const u = Math.max(1, Math.round(length / bay)) / cells[0];
    const storey = height / cells[1];
    const v = (options.storeys ?? Math.max(1, Math.round((top - bottom) / storey))) / cells[1];
    const k = v / (top - bottom > 0.5 ? top - bottom : top + Math.max(ra, rb) - bottom);
    const i = this.vertex([p[0], bottom, p[1]], [0, 0], paint);
    this.vertex([q[0], bottom, q[1]], [u, 0], paint);
    this.vertex([q[0], top + rb, q[1]], [u, (top + rb - bottom) * k], paint);
    this.vertex([p[0], top + ra, p[1]], [0, (top + ra - bottom) * k], paint);
    this.index.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }

  walls(ring: Ring, bottom: number, top: number, paint: Paint): void {
    ring.forEach((p, i) => this.wall(p, ring[(i + 1) % ring.length]!, bottom, top, paint));
  }

  /** A shop sign. `n` picks its name from SIGNS. */
  sign(a: V3, b: V3, c: V3, d: V3, colour: string, n: number): void {
    const x = (n % SIGNS.across) / SIGNS.across;
    const y = (Math.floor(n / SIGNS.across) % SIGNS.up) / SIGNS.up;
    this.quad(a, b, c, d, { facade: 'signs', colour }, [x, y, x + 1 / SIGNS.across, y + 1 / SIGNS.up]);
  }

  /** A flat surface. `height` may instead give the level at each point. The pattern runs along `along`. */
  floor(outer: Ring, height: number | ((x: number, z: number) => number), paint: Paint, holes: Ring[] = [], down = false, along: P = [1, 0]): void {
    if (outer.length < 3) return;
    const { width, height: tall } = facade(paint.facade);
    const y = typeof height === 'number' ? () => height : height;
    const points = [outer, ...holes].flat();
    const first = this.position.length / 3;
    const [ux, uz] = along;
    const [ox, oz] = ux === 1 ? [0, 0] : outer[0]!;
    for (const [x, z] of points) this.vertex([x, y(x, z), z], [((x - ox) * ux + (z - oz) * uz) / width, ((x - ox) * uz - (z - oz) * ux) / tall], paint);
    for (const [a, b, c] of triangulate(outer, holes)) {
      if (down) this.triangle(first + a, first + c, first + b);
      else this.triangle(first + a, first + b, first + c);
    }
  }

  /** A solid with straight sides. */
  prism(ring: Ring, bottom: number, top: number, side: Paint, cap: Paint = side, underside = false): void {
    this.walls(ring, bottom, top, side);
    this.floor(ring, top, cap);
    if (underside) this.floor(ring, bottom, cap, [], true);
  }

  /** Sides joining two outlines with the same number of corners. */
  loft(lower: Ring, y0: number, upper: Ring, y1: number, paint: Paint): void {
    lower.forEach((p, i) => {
      const j = (i + 1) % lower.length;
      const q = lower[j]!;
      const r = upper[j]!;
      const s = upper[i]!;
      this.panel([p[0], y0, p[1]], [q[0], y0, q[1]], [r[0], y1, r[1]], [s[0], y1, s[1]], paint);
    });
  }

  /** Sides sloping up to a point. */
  pyramid(ring: Ring, bottom: number, apex: V3, paint: Paint): void {
    const { width, height } = facade(paint.facade);
    ring.forEach((p, i) => {
      const q = ring[(i + 1) % ring.length]!;
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]) / width;
      const h = Math.hypot(apex[0] - (p[0] + q[0]) / 2, apex[1] - bottom, apex[2] - (p[1] + q[1]) / 2) / height;
      const a = this.vertex([p[0], bottom, p[1]], [0, 0], paint);
      const b = this.vertex([q[0], bottom, q[1]], [l, 0], paint);
      this.triangle(a, b, this.vertex(apex, [l / 2, h], paint));
    });
  }

  /**
   * A smooth sheet through a grid of points. Rows go up and points along a row go
   * anticlockwise seen from above when the outside is what shows.
   */
  sheet(rows: V3[][], paint: Paint, repeat: P = [1, 1], both = false): void {
    const n = rows[0]!.length;
    const first = this.position.length / 3;
    rows.forEach((row, r) => row.forEach((p, i) => {
      this.vertex(p, [(i / (n - 1)) * repeat[0], (r / (rows.length - 1)) * repeat[1]], paint);
    }));
    const faces: [number, number, number][] = [];
    // Where a row shrinks to a point, as at the tip of a cone, one of the two triangles has no area.
    const same = (p: V3, q: V3): boolean => p[0] === q[0] && p[1] === q[1] && p[2] === q[2];
    for (let r = 0; r + 1 < rows.length; r++) {
      const [low, high] = [rows[r]!, rows[r + 1]!];
      for (let i = 0; i + 1 < n; i++) {
        const a = r * n + i;
        if (!same(low[i]!, low[i + 1]!)) faces.push([a, a + 1, a + n + 1]);
        if (!same(high[i]!, high[i + 1]!)) faces.push([a, a + n + 1, a + n]);
      }
    }
    for (const [a, b, c] of faces) this.triangle(first + a, first + b, first + c);
    if (!both) return;
    const back = this.position.length / 3;
    rows.forEach((row, r) => row.forEach((p, i) => {
      this.vertex(p, [(i / (n - 1)) * repeat[0], (r / (rows.length - 1)) * repeat[1]], paint);
    }));
    for (const [a, b, c] of faces) this.triangle(back + a, back + c, back + b);
  }

  /** A round shape turned about an upright line. The profile lists [radius, height] upwards. */
  turned(cx: number, cz: number, profile: P[], sides: number, paint: Paint, repeat: P = [1, 1]): void {
    this.sheet(
      profile.map(([r, y]) => Array.from({ length: sides + 1 }, (_, i): V3 => {
        const a = (i / sides) * Math.PI * 2;
        return [cx + Math.cos(a) * r, y, cz - Math.sin(a) * r];
      })),
      paint,
      repeat,
    );
  }

  /** A rod along a path. */
  tube(path: V3[], radius: number | ((t: number) => number), sides: number, paint: Paint): void {
    const rows = path.map((p, i): V3[] => {
      const a = path[Math.max(0, i - 1)]!;
      const b = path[Math.min(path.length - 1, i + 1)]!;
      const d = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
      const side = unit(cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
      const up = cross(side, d);
      const r = typeof radius === 'number' ? radius : radius(i / (path.length - 1));
      return Array.from({ length: sides + 1 }, (_, k): V3 => {
        const t = (k / sides) * Math.PI * 2;
        const c = Math.cos(t) * r;
        const s = -Math.sin(t) * r;
        return [p[0] + side[0] * c + up[0] * s, p[1] + side[1] * c + up[1] * s, p[2] + side[2] * c + up[2] * s];
      });
    });
    this.sheet(rows, paint);
  }

  /** A box standing on `bottom`, with its long side along (ux, uz). */
  box(cx: number, cz: number, ux: number, uz: number, along: number, across: number, bottom: number, top: number, paint: Paint, cap: Paint = paint, underside = false): void {
    const a: P = [cx - (ux * along) / 2 - (uz * across) / 2, cz - (uz * along) / 2 + (ux * across) / 2];
    const b: P = [cx + (ux * along) / 2 - (uz * across) / 2, cz + (uz * along) / 2 + (ux * across) / 2];
    const c: P = [cx + (ux * along) / 2 + (uz * across) / 2, cz + (uz * along) / 2 - (ux * across) / 2];
    const d: P = [cx - (ux * along) / 2 + (uz * across) / 2, cz - (uz * along) / 2 - (ux * across) / 2];
    this.prism([a, b, c, d], bottom, top, paint, cap, underside);
  }

  /** Null when nothing was drawn. */
  out(): NonNullable<TileInput['meshes']>[number] | null {
    if (!this.index.length) return null;
    const corners = this.position.length / 3;
    const fits = this.position.every((v) => Math.abs(v) < 511);
    return {
      material: 'facade',
      position: fits ? { values: this.position, type: 'i16', scale: 1 / 64 } : new Float32Array(this.position),
      uv: { values: this.uv.map((v) => Math.max(-127.9, Math.min(127.9, v))), type: 'i16', scale: UV_STEP },
      color: { values: this.colour, type: 'u16', scale: 1 / 255 },
      index: corners <= 65536 ? new Uint16Array(this.index) : new Uint32Array(this.index),
    };
  }
}

export const cross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

export function unit(v: V3): V3 {
  const l = Math.hypot(...v) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}
