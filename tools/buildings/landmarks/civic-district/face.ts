/** The drawing tools behind the Civic District: walls with real openings, mouldings, columns and roofs. */
import type { Stone } from '../../../../src/modules/civic-district/models.ts';
import { STONES } from '../../../../src/modules/civic-district/models.ts';
import type { Site } from '../../generic.ts';
import type { Mesh, Paint, V3 } from '../../mesh.ts';
import type { P, Ring } from '../../shape.ts';
import { paint } from '../kit.ts';

/** What the tools draw into. */
export type Work = Site;

export const stone = (name: Stone): Paint => paint(STONES[name]);

export const shade = (p: Paint, k: number): Paint => {
  const n = parseInt(p.colour.slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(Math.min(255, v * k)).toString(16).padStart(2, '0'));
  return { ...p, colour: `#${c.join('')}` };
};

/**
 * How much of the sky a surface sees, for places the lighting treats as open:
 * undersides, window reveals and the backs of galleries. This is not sunlight.
 */
export const DIM = { under: 0.6, reveal: 0.78, gallery: 0.74, ceiling: 0.58 } as const;

export function put(work: Work, model: string, colour: Stone, x: number, y: number, z: number, yaw: number, size: number): void {
  const key = `civic-${model}-${colour}`;
  const list = work.copies.get(key) ?? [];
  work.copies.set(key, list);
  list.push(x, y, z, yaw, size);
}

/** A building's own axes: u to the right seen from the front, n towards the viewer. */
export class Frame {
  readonly o: P;
  readonly u: P;
  readonly n: P;

  constructor(o: P, towards: P) {
    const l = Math.hypot(towards[0] - o[0], towards[1] - o[1]);
    this.o = o;
    this.u = [(towards[0] - o[0]) / l, (towards[1] - o[1]) / l];
    this.n = [-this.u[1], this.u[0]];
  }

  p(u: number, n: number): P {
    return [this.o[0] + this.u[0] * u + this.n[0] * n, this.o[1] + this.u[1] * u + this.n[1] * n];
  }

  /** Corners of a box, in the order walls need. */
  rect(u0: number, u1: number, n0: number, n1: number): Ring {
    return [this.p(u0, n1), this.p(u1, n1), this.p(u1, n0), this.p(u0, n0)];
  }

  /** Reverse of `p`. */
  uv([x, z]: P): P {
    const [dx, dz] = [x - this.o[0], z - this.o[1]];
    return [dx * this.u[0] + dz * this.u[1], dx * this.n[0] + dz * this.n[1]];
  }

  get yaw(): number {
    return Math.atan2(-this.u[1], this.u[0]);
  }
}

export interface Opening {
  /** Width of the hole. */
  w: number;
  sill: number;
  /** Top of the hole, at the crown if it is arched. */
  head: number;
  /** `round`, or `pointed` for Gothic. */
  arch?: 'round' | 'pointed' | 'flat';
  depth?: number;
  /** What fills it. `none` leaves it open. */
  fill?: 'glass' | 'louvres' | 'door' | 'dark' | 'none';
  /** What shows behind a `dark` one, if not plain grey. */
  behind?: Paint;
  /** Glazing bars: panes across and up. */
  bars?: P;
  frame?: Paint;
  /** Width of a raised border. */
  border?: number;
  /** What sits over it. */
  hood?: 'triangle' | 'segment' | 'shelf' | 'key';
  /** A projecting window sill. */
  ledge?: boolean;
  /** Height of the grooved courses in the wall around it. */
  courses?: number;
  trim?: Paint;
}

/** Strokes on a grid 4 wide and 6 tall. */
const LETTERS: Record<string, number[][]> = {
  A: [[0, 0, 2, 6, 4, 0], [0.8, 2.2, 3.2, 2.2]], C: [[4, 5, 3, 6, 1, 6, 0, 5, 0, 1, 1, 0, 3, 0, 4, 1]], E: [[4, 0, 0, 0, 0, 6, 4, 6], [0, 3, 3, 3]],
  H: [[0, 0, 0, 6], [4, 0, 4, 6], [0, 3, 4, 3]], I: [[2, 0, 2, 6]], L: [[0, 6, 0, 0, 4, 0]], M: [[0, 0, 0.3, 6, 2, 1.5, 3.7, 6, 4, 0]],
  O: [[1, 0, 0, 1, 0, 5, 1, 6, 3, 6, 4, 5, 4, 1, 3, 0, 1, 0]], R: [[0, 0, 0, 6, 3, 6, 4, 5, 4, 4, 3, 3, 0, 3], [2, 3, 4, 0]], T: [[2, 0, 2, 6], [0, 6, 4, 6]], V: [[0, 6, 2, 0, 4, 6]],
  S: [[4, 5, 3, 6, 1, 6, 0, 5, 0, 4, 1, 3.3, 3, 2.7, 4, 2, 4, 1, 3, 0, 1, 0, 0, 1]],
};

let serial = 0;
const GLASS = '#5f6b6c';
export const DOOR = paint('#4d3a2c');

/** An upright plane from a to b, with the outside on the viewer's side. */
export class Face {
  readonly length: number;
  readonly ux: number;
  readonly uz: number;
  readonly nx: number;
  readonly nz: number;
  readonly work: Work;
  readonly a: P;

  constructor(work: Work, a: P, b: P) {
    this.work = work;
    this.a = a;
    this.length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    this.ux = (b[0] - a[0]) / this.length;
    this.uz = (b[1] - a[1]) / this.length;
    this.nx = -this.uz;
    this.nz = this.ux;
  }

  get yaw(): number {
    return Math.atan2(-this.uz, this.ux);
  }

  xz(u: number, n: number): P {
    return [this.a[0] + this.ux * u + this.nx * n, this.a[1] + this.uz * u + this.nz * n];
  }

  at(u: number, y: number, n = 0): V3 {
    const [x, z] = this.xz(u, n);
    return [x, y, z];
  }

  quad(u0: number, u1: number, y0: number, y1: number, n: number, p: Paint, into = this.work.mesh): void {
    if (u1 - u0 < 0.01 || y1 - y0 < 0.01) return;
    into.panel(this.at(u0, y0, n), this.at(u1, y0, n), this.at(u1, y1, n), this.at(u0, y1, n), p);
  }

  /** A block standing out from the wall. Its back is left open. */
  box(u0: number, u1: number, y0: number, y1: number, n0: number, n1: number, p: Paint, into = this.work.mesh, under = true): void {
    this.quad(u0, u1, y0, y1, n1, p, into);
    const end = shade(p, 0.86);
    into.panel(this.at(u1, y0, n1), this.at(u1, y0, n0), this.at(u1, y1, n0), this.at(u1, y1, n1), end);
    into.panel(this.at(u0, y0, n0), this.at(u0, y0, n1), this.at(u0, y1, n1), this.at(u0, y1, n0), end);
    into.panel(this.at(u0, y1, n1), this.at(u1, y1, n1), this.at(u1, y1, n0), this.at(u0, y1, n0), p);
    if (under) into.panel(this.at(u0, y0, n0), this.at(u1, y0, n0), this.at(u1, y0, n1), this.at(u0, y0, n1), shade(p, DIM.under));
  }

  /** A bar leaning across the wall from one point to another, `thick` upwards. */
  rake(u0: number, y0: number, u1: number, y1: number, thick: number, n0: number, n1: number, p: Paint, into = this.work.mesh): void {
    into.panel(this.at(u0, y0, n1), this.at(u1, y1, n1), this.at(u1, y1 + thick, n1), this.at(u0, y0 + thick, n1), p);
    into.panel(this.at(u0, y0 + thick, n1), this.at(u1, y1 + thick, n1), this.at(u1, y1 + thick, n0), this.at(u0, y0 + thick, n0), p);
    into.panel(this.at(u0, y0, n0), this.at(u1, y1, n0), this.at(u1, y1, n1), this.at(u0, y0, n1), shade(p, DIM.under));
    // The lower end shows at the eaves.
    if (y0 < y1) into.panel(this.at(u0, y0, n0), this.at(u0, y0, n1), this.at(u0, y0 + thick, n1), this.at(u0, y0 + thick, n0), p);
    else into.panel(this.at(u1, y1, n1), this.at(u1, y1, n0), this.at(u1, y1 + thick, n0), this.at(u1, y1 + thick, n1), p);
  }

  triangle(a: P, b: P, c: P, n: number, p: Paint, into = this.work.mesh): void {
    const i = into.vertex(this.at(a[0], a[1], n), [a[0] / 4, a[1] / 4], p);
    into.vertex(this.at(b[0], b[1], n), [b[0] / 4, b[1] / 4], p);
    into.vertex(this.at(c[0], c[1], n), [c[0] / 4, c[1] / 4], p);
    into.triangle(i, i + 1, i + 2);
  }

  /** The upper edge of an opening, left to right, as [offset from its middle, height]. */
  private crown({ w, head, arch }: Opening): P[] {
    const h = w / 2;
    if (arch === 'round') {
      return Array.from({ length: 9 }, (_, i): P => {
        const t = Math.PI * (1 - i / 8);
        return [Math.cos(t) * h, head - h + Math.sin(t) * h];
      });
    }
    if (arch === 'pointed') {
      // Two arcs, each centred on the far side.
      const rise = w * 0.866;
      const left = Array.from({ length: 6 }, (_, i): P => {
        const t = Math.PI - (i / 5) * (Math.PI / 3);
        return [h + Math.cos(t) * w, head - rise + Math.sin(t) * w];
      });
      return [...left, ...left.slice(0, 5).reverse().map(([x, y]): P => [-x, y])];
    }
    return [[-h, head], [h, head]];
  }

  /** A stretch of wall with one opening in the middle of it, or none. */
  bay(u0: number, u1: number, y0: number, y1: number, wall: Paint, o?: Opening, middle = (u0 + u1) / 2): void {
    const { mesh, details } = this.work;
    if (!o) {
      this.quad(u0, u1, y0, y1, 0, wall);
      return;
    }
    const depth = o.depth ?? 0.35;
    const trim = o.trim ?? wall;
    const [l, r] = [middle - o.w / 2, middle + o.w / 2];
    const reveal = shade(wall, DIM.reveal);
    const crown = this.crown(o).map(([x, y]): P => [x + middle, y]);
    const spring = crown[0]![1];
    this.quad(u0, l, y0, y1, 0, wall);
    this.quad(r, u1, y0, y1, 0, wall);
    this.quad(l, r, y0, o.sill, 0, wall);
    for (let i = 0; i + 1 < crown.length; i++) {
      const [p, q] = [crown[i]!, crown[i + 1]!];
      mesh.panel(this.at(p[0], p[1]), this.at(q[0], q[1]), this.at(q[0], y1), this.at(p[0], y1), wall);
      // The underside of the arch.
      mesh.panel(this.at(p[0], p[1], -depth), this.at(q[0], q[1], -depth), this.at(q[0], q[1]), this.at(p[0], p[1]), shade(wall, DIM.under));
    }
    mesh.panel(this.at(l, o.sill, 0), this.at(l, o.sill, -depth), this.at(l, spring, -depth), this.at(l, spring, 0), reveal);
    mesh.panel(this.at(r, o.sill, -depth), this.at(r, o.sill, 0), this.at(r, spring, 0), this.at(r, spring, -depth), reveal);
    mesh.panel(this.at(l, o.sill, 0), this.at(r, o.sill, 0), this.at(r, o.sill, -depth), this.at(l, o.sill, -depth), trim);

    const fill = o.fill ?? 'glass';
    if (fill !== 'none') this.fill(o, l, r, spring, crown, -depth, fill);
    if (o.border) this.border(o, l, r, spring, crown, o.border, trim);
    if (o.ledge) this.box(l - 0.2, r + 0.2, o.sill - 0.18, o.sill, 0, 0.2, trim, details);
    const top = o.head + (o.border ?? 0);
    const reach = o.w / 2 + (o.border ?? 0) + 0.18;
    if (o.hood === 'shelf' || o.hood === 'triangle' || o.hood === 'segment') this.box(middle - reach, middle + reach, top, top + 0.2, 0, 0.34, trim, details);
    if (o.hood === 'triangle') {
      const rise = reach * 0.42;
      this.triangle([middle - reach, top + 0.2], [middle + reach, top + 0.2], [middle, top + 0.2 + rise], 0.12, trim, details);
      this.rake(middle - reach, top + 0.2, middle, top + 0.2 + rise, 0.14, 0, 0.34, trim, details);
      this.rake(middle, top + 0.2 + rise, middle + reach, top + 0.2, 0.14, 0, 0.34, trim, details);
    } else if (o.hood === 'segment') {
      const n = 6;
      const y = (i: number): number => top + 0.2 + Math.sin((i / n) * Math.PI) * reach * 0.34;
      for (let i = 0; i < n; i++) {
        const [a, b] = [middle - reach + (i / n) * reach * 2, middle - reach + ((i + 1) / n) * reach * 2];
        this.rake(a, y(i), b, y(i + 1), 0.14, 0, 0.32, trim, details);
        details.panel(this.at(a, top + 0.2, 0.12), this.at(b, top + 0.2, 0.12), this.at(b, y(i + 1) + 0.02, 0.12), this.at(a, y(i) + 0.02, 0.12), trim);
      }
    } else if (o.hood === 'key') this.box(middle - 0.2, middle + 0.2, o.head - 0.12, o.head + 0.5, 0, 0.18, trim, details);

    if (o.courses) {
      const line = shade(wall, 0.62);
      const edge = o.border ?? 0;
      for (let y = y0 + o.courses; y < y1 - 0.1; y += o.courses) {
        let half = 0;
        if (y > o.sill - 0.15 && y < o.head + edge) {
          half = o.w / 2 + edge;
          if (y > spring && o.arch === 'round') half = Math.sqrt(Math.max(0, half * half - (y - spring) ** 2));
        }
        if (half) {
          this.quad(u0, middle - half, y, y + 0.05, 0.045, line, details);
          this.quad(middle + half, u1, y, y + 0.05, 0.045, line, details);
        } else this.quad(u0, u1, y, y + 0.05, 0.045, line, details);
      }
    }
  }

  private fill(o: Opening, l: number, r: number, spring: number, crown: P[], n: number, kind: string): void {
    const { mesh, details } = this.work;
    const seed = (serial = (serial * 73 + 41) % 128);
    const frame = o.frame ?? paint('#d9d6cb');
    const p: Paint = kind === 'glass' ? paint(GLASS, 'punched', 'white', seed)
      : kind === 'louvres' ? { ...frame, facade: 'shutters' } : kind === 'door' ? DOOR : o.behind ?? paint('#3a3a37');
    // For glass, keep to a clean part of the pattern, away from its own window frame.
    const uv = (x: number, y: number): P => kind === 'glass'
      ? [0.125 + ((x - l) / (r - l)) * 0.105, 0.14 + ((y - o.sill) / (o.head - o.sill)) * 0.14]
      // One slatted leaf of the shophouse shutters, in the frame's second colour.
      : kind === 'louvres' ? [0.13 + ((x - l) / (r - l)) * 0.07, 0.26 + ((y - o.sill) / (o.head - o.sill)) * 0.35] : [x / 4, y / 4];
    const v = (x: number, y: number): number => mesh.vertex(this.at(x, y, n), uv(x, y), p);
    const [a, b, c, d] = [v(l, o.sill), v(r, o.sill), v(r, spring), v(l, spring)];
    mesh.triangle(a, b, c);
    mesh.triangle(a, c, d);
    if (o.arch && o.arch !== 'flat') {
      const m = v((l + r) / 2, spring);
      const top = crown.map(([x, y]) => v(x, y));
      for (let i = 0; i + 1 < top.length; i++) mesh.triangle(m, top[i + 1]!, top[i]!);
    }
    if (kind === 'louvres') {
      this.quad((l + r) / 2 - 0.03, (l + r) / 2 + 0.03, o.sill, spring, n + 0.05, shade(frame, 0.45), details);
      return;
    }
    if (kind === 'dark') return;
    const [across, up] = o.bars ?? [2, 3];
    const bar = kind === 'door' ? shade(DOOR, 0.6) : frame;
    const t = 0.045;
    for (let i = 1; i < across; i++) {
      const x = l + ((r - l) * i) / across;
      const reach = !o.arch || o.arch === 'flat' ? spring : crown.reduce((best, [cx, cy]) => (Math.abs(cx - x) < Math.abs(best[0] - x) ? [cx, cy] : best), crown[0]!)[1];
      this.quad(x - t, x + t, o.sill, reach, n + 0.07, bar, details);
    }
    for (let j = 1; j <= (spring < o.head ? up : up - 1); j++) {
      const y = o.sill + ((spring - o.sill) * j) / up;
      this.quad(l, r, y - t, y + t, n + 0.07, bar, details);
    }
  }

  private border({ sill, arch }: Opening, l: number, r: number, spring: number, crown: P[], t: number, p: Paint): void {
    const { details } = this.work;
    const edge = shade(p, 0.86);
    const out0 = 0.1;
    // Only the faces that show: the front and the outer edges.
    for (const [a, b] of [[l - t, l], [r, r + t]] as const) this.quad(a, b, sill, spring, out0, p, details);
    details.panel(this.at(l - t, sill), this.at(l - t, sill, out0), this.at(l - t, spring, out0), this.at(l - t, spring), edge);
    details.panel(this.at(r + t, sill, out0), this.at(r + t, sill), this.at(r + t, spring), this.at(r + t, spring, out0), edge);
    if (!arch || arch === 'flat') {
      this.quad(l - t, r + t, spring, spring + t, out0, p, details);
      details.panel(this.at(l, spring), this.at(r, spring), this.at(r, spring, out0), this.at(l, spring, out0), shade(p, DIM.under));
      return;
    }
    const m = (l + r) / 2;
    const middle = arch === 'pointed' ? spring - 0.3 : spring;
    const out = crown.map(([x, y]): P => {
      const d = Math.hypot(x - m, y - middle) || 1;
      return [x + ((x - m) / d) * t, y + ((y - middle) / d) * t];
    });
    for (let i = 0; i + 1 < crown.length; i++) {
      const [a, b, c, d] = [crown[i]!, crown[i + 1]!, out[i + 1]!, out[i]!];
      details.panel(this.at(...a, out0), this.at(...b, out0), this.at(...c, out0), this.at(...d, out0), p);
      details.panel(this.at(...d, out0), this.at(...c, out0), this.at(...c, 0), this.at(...d, 0), edge);
    }
  }

  /** Dressed stones up both sides of an opening, long and short by turns. */
  quoins(l: number, r: number, y0: number, y1: number, p: Paint): void {
    const count = Math.max(2, Math.round((y1 - y0) / 0.56));
    const gap = (y1 - y0) / count;
    for (let i = 0; i < count; i++) {
      const w = i % 2 ? 0.24 : 0.44;
      this.box(l - w, l, y0 + gap * i, y0 + gap * (i + 1) - 0.03, 0, 0.12, p, this.work.details, false);
      this.box(r, r + w, y0 + gap * i, y0 + gap * (i + 1) - 0.03, 0, 0.12, p, this.work.details, false);
    }
  }

  /** Wedge stones fanned round an arch. Each second one is longer. */
  voussoirs(u: number, y: number, r: number, wide: number, p: Paint, count = 11): void {
    const { details } = this.work;
    for (let i = 0; i < count; i++) {
      const [a, b] = [(Math.PI * i) / count + 0.02, (Math.PI * (i + 1)) / count - 0.02];
      const q = r + (i % 2 ? wide * 0.6 : wide);
      const at = (t: number, k: number, n: number): V3 => this.at(u + Math.cos(t) * k, y + Math.sin(t) * k, n);
      details.panel(at(a, r, 0.14), at(a, q, 0.14), at(b, q, 0.14), at(b, r, 0.14), p);
      details.panel(at(a, q, 0.14), at(a, q, 0), at(b, q, 0), at(b, q, 0.14), shade(p, 0.85));
    }
  }

  /** A flat disc or half disc on the wall. */
  disc(u: number, y: number, r: number, n: number, p: Paint, half = false, into = this.work.details): void {
    const c = into.vertex(this.at(u, y, n), [0.1, 0.1], p);
    const k = half ? 10 : 18;
    for (let i = 0; i <= k; i++) {
      const a = (i / k) * Math.PI * (half ? 1 : 2);
      into.vertex(this.at(u + Math.cos(a) * r, y + Math.sin(a) * r, n), [0.1 + Math.cos(a) * 0.1, 0.1 + Math.sin(a) * 0.1], p);
    }
    for (let i = 1; i <= k; i++) into.triangle(c, c + i, c + i + 1);
  }

  /** Raised capital letters, centred on u. */
  letters(words: string, u: number, y: number, tall: number, n: number, p: Paint): void {
    const w = tall * 0.62;
    const step = tall * 0.98;
    let x = u - (words.length * step) / 2 + (step - w) / 2;
    const t = tall * 0.075;
    for (const letter of words) {
      for (const line of LETTERS[letter] ?? []) {
        for (let i = 0; i + 3 < line.length; i += 2) {
          const [ax, ay, bx, by] = [x + (line[i]! / 4) * w, y + (line[i + 1]! / 6) * tall, x + (line[i + 2]! / 4) * w, y + (line[i + 3]! / 6) * tall];
          const l = Math.hypot(bx - ax, by - ay);
          const [dx, dy] = [((bx - ax) / l) * t, ((by - ay) / l) * t];
          this.work.details.panel(this.at(ax - dx + dy, ay - dy - dx, n), this.at(bx + dx + dy, by + dy - dx, n), this.at(bx + dx - dy, by + dy + dx, n), this.at(ax - dx - dy, ay - dy + dx, n), p);
        }
      }
      x += step;
    }
  }

  /** Equal bays side by side. */
  row(u0: number, u1: number, n: number, y0: number, y1: number, wall: Paint, o: Opening | undefined | ((i: number) => Opening | undefined)): void {
    for (let i = 0; i < n; i++) {
      this.bay(u0 + ((u1 - u0) * i) / n, u0 + ((u1 - u0) * (i + 1)) / n, y0, y1, wall, typeof o === 'function' ? o(i) : o);
    }
  }

  /** Flat columns against the wall, with a base and capital. */
  pilaster(u: number, y0: number, y1: number, w: number, p: Paint, leafy?: Stone): void {
    const { mesh, details } = this.work;
    const cap = leafy ? w * 1.15 : w * 0.5;
    this.box(u - w * 0.62, u + w * 0.62, y0, y0 + w * 0.45, 0, 0.3, p, details);
    // Only the shaft shows from afar: three sides, with its ends hidden by the mouldings.
    const side = shade(p, 0.8);
    this.quad(u - w / 2, u + w / 2, y0, y1, 0.2, p);
    mesh.panel(this.at(u + w / 2, y0, 0.2), this.at(u + w / 2, y0), this.at(u + w / 2, y1), this.at(u + w / 2, y1, 0.2), side);
    mesh.panel(this.at(u - w / 2, y0), this.at(u - w / 2, y0, 0.2), this.at(u - w / 2, y1, 0.2), this.at(u - w / 2, y1), side);
    this.box(u - w * 0.56, u + w * 0.56, y1 - cap, y1 - cap * 0.18, 0, leafy ? 0.24 : 0.27, p, details);
    this.box(u - w * 0.68, u + w * 0.68, y1 - cap * 0.18, y1, 0, 0.36, p, details);
    if (leafy) {
      const [x, z] = this.xz(u, -w * 0.12);
      put(this.work, 'acanthus', leafy, x, y1 - cap, z, this.yaw, cap);
    }
  }

  /** Free-standing columns. The plain shaft shows from afar, and the carved one covers it close by. */
  column(u: number, n: number, y: number, h: number, kind: 'corinthian' | 'ionic' | 'tuscan', colour: Stone): void {
    const [x, z] = this.xz(u, n);
    column(this.work, x, z, y, h, kind, colour, this.yaw);
  }

  /** Small teeth under a cornice. */
  dentils(u0: number, u1: number, y: number, h: number, n0: number, n1: number, p: Paint, step = h * 1.7): void {
    const count = Math.floor((u1 - u0) / step);
    const gap = (u1 - u0) / count;
    for (let i = 0; i < count; i++) {
      const u = u0 + gap * (i + 0.2);
      this.box(u, u + gap * 0.6, y, y + h, n0, n1, p, this.work.details);
    }
  }

  /** A balustrade: posts, a rail, and balusters close by. */
  balustrade(u0: number, u1: number, y: number, h: number, n: number, colour: Stone, posts = 4.5): void {
    const p = stone(colour);
    const count = Math.max(1, Math.round((u1 - u0) / posts));
    const gap = (u1 - u0) / count;
    this.slab(u0, u1, y, y + h * 0.18, n, 0.32, p);
    this.slab(u0, u1, y + h * 0.84, y + h, n, 0.36, p);
    for (let i = 0; i <= count; i++) this.slab(u0 + gap * i - 0.22, u0 + gap * i + 0.22, y, y + h * 1.04, n, 0.44, p);
    // From afar the balusters read as a half-shaded band.
    for (let i = 0; i < count; i++) {
      const from = u0 + gap * i + 0.24;
      const to = u0 + gap * (i + 1) - 0.24;
      const k = Math.max(1, Math.round((to - from) / (h * 0.3)));
      for (let j = 0; j < k; j++) {
        const [x, z] = this.xz(from + ((to - from) * (j + 0.5)) / k, n);
        put(this.work, 'baluster', colour, x, y + h * 0.18, z, this.yaw, h * 0.66);
      }
    }
  }

  /** A free-standing block, closed all round. `n` is its middle. */
  slab(u0: number, u1: number, y0: number, y1: number, n: number, thick: number, p: Paint, into = this.work.mesh): void {
    const [x, z] = this.xz((u0 + u1) / 2, n);
    into.box(x, z, this.ux, this.uz, u1 - u0, thick, y0, y1, p, p, true);
  }

  /** Steps climbing towards the wall from n1 in to n0. */
  steps(u0: number, u1: number, y0: number, y1: number, n0: number, n1: number, p: Paint): void {
    const count = Math.max(1, Math.round((y1 - y0) / 0.165));
    for (let i = 0; i < count; i++) {
      const [ya, yb] = [y0 + ((y1 - y0) * i) / count, y0 + ((y1 - y0) * (i + 1)) / count];
      const [na, nb] = [n1 + ((n0 - n1) * i) / count, n1 + ((n0 - n1) * (i + 1)) / count];
      this.quad(u0, u1, ya, yb, na, shade(p, 0.82));
      this.work.mesh.panel(this.at(u0, yb, na), this.at(u1, yb, na), this.at(u1, yb, nb), this.at(u0, yb, nb), shade(p, 1.06));
      for (const [u, s] of [[u0, -1], [u1, 1]] as const) {
        const [f, b] = s > 0 ? [na, n0] : [n0, na];
        this.work.mesh.panel(this.at(u, ya, f), this.at(u, ya, b), this.at(u, yb, b), this.at(u, yb, f), p);
      }
    }
  }

  /** Stops the bike along this wall. */
  stop(u0: number, u1: number, n: number, y0: number, y1: number): void {
    this.work.blockers.walls.push([...this.xz(u0, n), ...this.xz(u1, n), y0, y1]);
  }
}

export function column(work: Work, x: number, z: number, y: number, h: number, kind: 'corinthian' | 'ionic' | 'tuscan', colour: Stone, yaw = 0): void {
  const p = stone(colour);
  const r = h * { corinthian: 0.05, ionic: 0.0555, tuscan: 0.066 }[kind];
  const cap = h * { corinthian: 0.115, ionic: 0.055, tuscan: 0.05 }[kind];
  const [ux, uz] = [Math.cos(yaw), -Math.sin(yaw)];
  work.mesh.turned(x, z, [[r * 1.15, y], [r * 1.15, y + h * 0.045], [r * 0.84, y + h * 0.05], [r * 0.74, y + h - cap], [r * (kind === 'corinthian' ? 1 : 0.8), y + h - cap * 0.15]], h > 8 ? 10 : 7, p);
  work.mesh.box(x, z, ux, uz, r * 2.2, r * 2.2, y + h - cap * 0.16, y + h - 0.02, p, p, true);
  // Flutes on a short column are too fine to see from the road.
  put(work, kind === 'ionic' && h < 9 ? 'ionic-small' : kind, colour, x, y, z, yaw, h);
}

/** Moves each corner of an outline or path straight out from its walls. */
function outset(path: Ring, closed: boolean, by: number): Ring {
  return path.map((p, i) => {
    const before = i > 0 ? path[i - 1]! : closed ? path.at(-1)! : null;
    const after = i + 1 < path.length ? path[i + 1]! : closed ? path[0]! : null;
    const normal = (a: P, b: P): P => {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
    };
    const n1 = before ? normal(before, p) : normal(p, after!);
    const n2 = after ? normal(p, after) : n1;
    const k = Math.max(0.3, 1 + n1[0] * n2[0] + n1[1] * n2[1]);
    return [p[0] + ((n1[0] + n2[0]) * by) / k, p[1] + ((n1[1] + n2[1]) * by) / k];
  });
}

/** Runs a moulding along a wall line and round its corners. The profile lists [out, height] upwards. */
export function sweep(mesh: Mesh, path: Ring, closed: boolean, profile: P[], p: Paint): void {
  const lines = profile.map(([out]) => outset(path, closed, out));
  for (let k = 0; k + 1 < profile.length; k++) {
    const [low, high] = [lines[k]!, lines[k + 1]!];
    const [y0, y1] = [profile[k]![1], profile[k + 1]![1]];
    const [run, up] = [profile[k + 1]![0] - profile[k]![0], y1 - y0];
    // Undersides see the ground, not the sky, and ledges collect light.
    const paintHere = run > Math.abs(up) ? shade(p, DIM.under) : run < -Math.abs(up) ? shade(p, 1.06) : run > 0.02 ? shade(p, 0.86) : p;
    for (let i = 0; i < path.length - (closed ? 0 : 1); i++) {
      const j = (i + 1) % path.length;
      mesh.panel([low[i]![0], y0, low[i]![1]], [low[j]![0], y0, low[j]![1]], [high[j]![0], y1, high[j]![1]], [high[i]![0], y1, high[i]![1]], paintHere);
    }
  }
}

/** Beam, frieze and cornice, as [out, height]. */
export const entablature = (y: number, h: number, out: number): P[] => [
  [-0.6, y], [0, y], [0, y + h * 0.14], [0.05, y + h * 0.14], [0.05, y + h * 0.29], [0.14, y + h * 0.31], [0.14, y + h * 0.36],
  [0.02, y + h * 0.37], [0.02, y + h * 0.63], [out * 0.3, y + h * 0.66], [out * 0.3, y + h * 0.76], [out * 0.85, y + h * 0.77],
  [out * 0.85, y + h * 0.89], [out, y + h * 0.99], [out, y + h], [-0.5, y + h + 0.03],
];

/** A simple projecting band. */
export const band = (y: number, h: number, out: number): P[] => [
  [0, y], [out * 0.4, y + h * 0.1], [out * 0.4, y + h * 0.45], [out, y + h * 0.55], [out, y + h * 0.95], [0, y + h],
];

/** A flat sloping piece of roof. Tiles run square to `eave`, the direction of its lower edge. */
export function slope(mesh: Mesh, points: V3[], eave: P, p: Paint): void {
  const l = Math.hypot(...eave);
  const [ex, ez] = [eave[0] / l, eave[1] / l];
  const o = points[0]!;
  const first = points.map(([x, y, z]) => {
    const u = (x - o[0]) * ex + (z - o[2]) * ez;
    const v = Math.hypot(y - o[1], (x - o[0]) * -ez + (z - o[2]) * ex);
    return mesh.vertex([x, y, z], [u / 2.4, v / 2.4], p);
  })[0]!;
  for (let i = 1; i + 1 < points.length; i++) mesh.triangle(first, first + i, first + i + 1);
}

/** Pitched roof on a rectangle of a frame. Each end is hipped, or a gable closed with `gable` paint. */
export function pitched(work: Work, f: Frame, [u0, u1]: P, [n0, n1]: P, y: number, rise: number, tiles: Paint, options: { over?: number; hip?: [boolean, boolean]; gable?: Paint; soffit?: Paint } = {}): void {
  const { mesh } = work;
  const { over = 0.6, hip = [true, true], gable = stone('cream'), soffit = stone('white') } = options;
  const long = u1 - u0 >= n1 - n0;
  // Work along the ridge: s runs with it and t across it.
  const [s0, s1, t0, t1] = long ? [u0, u1, n0, n1] : [n0, n1, u0, u1];
  const half = (t1 - t0) / 2;
  const drop = (rise / half) * over;
  const at = (s: number, t: number, h: number): V3 => {
    const [x, z] = long ? f.p(s, t) : f.p(t, s);
    return [x, h, z];
  };
  const m = (t0 + t1) / 2;
  const top = y + rise;
  const low = y - drop;
  const [a, b] = [s0 - over, s1 + over];
  const ra = hip[0] ? Math.min(s0 + half, (s0 + s1) / 2) : a;
  const rb = hip[1] ? Math.max(s1 - half, (s0 + s1) / 2) : b;
  const dir: P = long ? f.u : f.n;
  const across: P = long ? f.n : f.u;
  const face = (points: V3[], eave: P): void => {
    // Swapping the axes mirrors the shape, so turn the corners round.
    slope(mesh, long ? points : [points[1]!, points[0]!, ...points.slice(2).reverse()], eave, tiles);
  };
  face([at(a, t1 + over, low), at(b, t1 + over, low), at(rb, m, top), at(ra, m, top)], dir);
  face([at(b, t0 - over, low), at(a, t0 - over, low), at(ra, m, top), at(rb, m, top)], dir);
  const end = (s: number, r: number, wall: number, flip: boolean, hipped: boolean): void => {
    const [p, q] = flip ? [t1 + over, t0 - over] : [t0 - over, t1 + over];
    if (hipped) face([at(s, p, low), at(s, q, low), at(r, m, top)], across);
    else {
      const [g, h] = flip ? [t1, t0] : [t0, t1];
      const tri = [at(wall, g, y), at(wall, h, y), at(wall, m, top)];
      const i = mesh.vertex(tri[long ? 0 : 1]!, [0, 0], gable);
      mesh.vertex(tri[long ? 1 : 0]!, [1, 0], gable);
      mesh.vertex(tri[2]!, [0.5, 0.4], gable);
      mesh.triangle(i, i + 1, i + 2);
    }
  };
  end(a, ra, s0, false, hip[0]);
  end(b, rb, s1, true, hip[1]);
  const eaves = f.rect(u0 - over, u1 + over, n0 - over, n1 + over);
  mesh.floor(eaves, low, shade(soffit, DIM.ceiling), [], true);
  // Ridge tiles, close by only.
  const cap = shade(tiles, 0.85);
  if (rb - ra > 0.5) work.details.tube([at(ra, m, top), at(rb, m, top)], 0.14, 5, { ...cap, facade: 'plain' });
}

/** A gable over columns: the panel, its sloping cornices, and the roof behind. */
export function temple(face: Face, u0: number, u1: number, y: number, rise: number, n: number, deep: number, wall: Paint, tiles: Paint): void {
  const m = (u0 + u1) / 2;
  const { mesh } = face.work;
  const k = 0.55;
  face.triangle([u0 - k, y - 0.05], [u1 + k, y - 0.05], [m, y + rise + 0.05], n - 0.7, wall);
  for (const [a, ya, b, yb] of [[u0 - k, y - 0.05, m, y + rise], [m, y + rise, u1 + k, y - 0.05]] as const) {
    face.rake(a, ya, b, yb, 0.3, n - 0.75, n + 0.25, wall);
    face.rake(a, ya + 0.3, b, yb + 0.3, 0.28, n - 0.75, n + 0.6, wall);
  }
  const t = 0.58;
  const e: P = [face.nx, face.nz];
  slope(mesh, [face.at(u1 + k, y - 0.05 + t, n + 0.4), face.at(u1 + k, y - 0.05 + t, n - deep), face.at(m, y + rise + t, n - deep), face.at(m, y + rise + t, n + 0.4)], e, tiles);
  slope(mesh, [face.at(u0 - k, y - 0.05 + t, n - deep), face.at(u0 - k, y - 0.05 + t, n + 0.4), face.at(m, y + rise + t, n + 0.4), face.at(m, y + rise + t, n - deep)], e, tiles);
}

/** Closed walls with the same opening repeated, plus stops for the bike. */
export function around(work: Work, ring: Ring, draw: (face: Face, i: number) => void, stop?: [number, number]): void {
  ring.forEach((a, i) => {
    const face = new Face(work, a, ring[(i + 1) % ring.length]!);
    draw(face, i);
    if (stop) face.stop(0, face.length, 0, ...stop);
  });
}

/** A person in stone, for reliefs and statues. `lean` is 0 standing, 1 seated, 2 lying. */
export function figure(work: Work, face: Face, u: number, y: number, n: number, h: number, lean: number, side: number, p: Paint): void {
  const m = work.details;
  const limb = (path: [number, number, number][], r: number, r1 = r * 0.7): void =>
    m.tube(path.map(([a, b, c]) => face.at(u + a * side * h, y + b * h, n + c * h)), (t) => (r + (r1 - r) * t) * h, 7, p);
  const head = (a: number, b: number, c: number): void =>
    m.turned(...face.xz(u + a * side * h, n + c * h), [[0.01, y + (b - 0.07) * h], [0.05 * h, y + (b - 0.035) * h], [0.06 * h, y + b * h], [0.045 * h, y + (b + 0.045) * h], [0.005, y + (b + 0.07) * h]], 8, p);
  if (lean === 0) {
    limb([[0, 0, 0], [0.01, 0.3, 0.02], [0, 0.52, 0], [0, 0.72, 0], [0, 0.84, 0]], 0.16, 0.07);
    limb([[-0.12, 0.8, 0], [-0.2, 0.6, 0.05], [-0.12, 0.45, 0.14]], 0.045);
    limb([[0.12, 0.8, 0], [0.24, 0.68, 0.06], [0.3, 0.82, 0.1]], 0.045);
    head(0, 0.94, 0.01);
  } else if (lean === 1) {
    limb([[0, 0.28, -0.02], [0, 0.45, 0], [0, 0.62, 0], [0, 0.72, 0]], 0.13, 0.08);
    limb([[-0.02, 0.34, 0], [0.16, 0.34, 0.14], [0.2, 0.02, 0.18]], 0.1);
    limb([[0.02, 0.32, 0.02], [0.24, 0.28, 0.06], [0.3, 0, 0.08]], 0.09);
    limb([[0.1, 0.68, 0], [0.26, 0.56, 0.08], [0.36, 0.7, 0.1]], 0.04);
    head(0.02, 0.83, 0.03);
  } else {
    limb([[0.02, 0.3, 0], [0.16, 0.2, 0.04], [0.32, 0.14, 0.05]], 0.12, 0.12);
    limb([[0.3, 0.13, 0.06], [0.56, 0.2, 0.08], [0.76, 0.04, 0.08]], 0.1, 0.05);
    limb([[0.32, 0.1, 0.02], [0.6, 0.08, 0.02], [0.92, 0.04, 0.04]], 0.09, 0.04);
    limb([[0.02, 0.32, 0.04], [-0.08, 0.14, 0.06], [0.04, 0.03, 0.1]], 0.045);
    head(-0.03, 0.43, 0.02);
  }
}
