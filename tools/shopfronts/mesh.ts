/** Collects the triangles of the shops in one tile, painted as atlas.ts describes. */
import {
  COLOUR_SCALE, FINISH, FINISHES, INKS, KIND, ROOM_SPAN, SHEET, STEP, UV_SCALE, roomId, type Cell, type RoomName,
} from '../../src/modules/shopfronts/atlas.ts';
import type { TileInput } from '../../src/world/tilefile.ts';

export type V3 = [number, number, number];
export type P = [number, number];
export type Finish = keyof typeof FINISH;
export interface Coat {
  colour: string;
  finish?: Finish;
  /** A picture instead of plain paint. `colour` then tints it. */
  art?: Cell;
  /** The picture is a sign: `colour` is the board and this the lettering. */
  ink?: keyof typeof INKS;
  /** Light of its own, in tenths of its colour. */
  glow?: number;
}

export const art = (cell: Cell, more: Partial<Coat> = {}): Coat => ({ colour: '#ffffff', art: cell, ...more });
/** A part of a picture, from 0 to 1 across and down. */
export const cut = ([x, y, w, h]: Cell, x0: number, y0: number, x1: number, y1: number): Cell =>
  [x + w * x0, y + h * y0, w * (x1 - x0), h * (y1 - y0)];

/** Whole steps hold the kind of face, so a part may never reach the next step. */
const part = (v: number): number => Math.max(0, Math.min(1.5, v));
/** Real white paint is far from pure white. */
const WHITEST = 224;

export class ShopMesh {
  private position: number[] = [];
  private uv: number[] = [];
  private colour: number[] = [];
  private index: number[] = [];

  get triangles(): number {
    return this.index.length / 3;
  }

  /** How dark a point is for lack of open sky, from 0 to 1. For places under a roof. */
  shade: ((p: V3) => number) | null = null;

  private corner(p: V3, u: number, v: number, c: V3): number {
    this.position.push(...p);
    this.uv.push(u, v);
    // Rooms work out their own light, and so do lamps.
    if (this.shade && c[0] < STEP * KIND.room && c[2] < STEP) {
      const k = this.shade(p);
      this.colour.push(...c.map((v) => { const step = Math.floor(v / STEP) * STEP; return step + (v - step) * k; }));
    } else this.colour.push(...c);
    return this.position.length / 3 - 1;
  }

  private coat({ colour, finish = 'matt', art, ink, glow = 0 }: Coat): V3 {
    if (!/^#[0-9a-f]{6}$/i.test(colour)) throw new Error(`Bad colour "${colour}"`);
    const n = parseInt(colour.slice(1), 16);
    const rgb = [n >> 16, (n >> 8) & 255, n & 255];
    // Pictures already have real-world colours, so white leaves them as they are.
    const k = art ? 1 / 255 : Math.min(1, WHITEST / Math.max(...rgb, 1)) / 255;
    return [
      rgb[0]! * k + STEP * (art ? KIND.art : KIND.paint),
      rgb[1]! * k + STEP * (FINISH[finish] + (ink ? FINISHES * (1 + Object.keys(INKS).indexOf(ink)) : 0)),
      rgb[2]! * k + STEP * Math.round(glow),
    ];
  }

  /** Four corners, anticlockwise from the bottom left as seen from the front. */
  quad(a: V3, b: V3, c: V3, d: V3, coat: Coat): void {
    const paint = this.coat(coat);
    const [x, y, w, h] = coat.art ?? [0, 0, 0, 0];
    const [u0, u1, v0, v1] = [x / SHEET, (x + w) / SHEET, 1 - (y + h) / SHEET, 1 - y / SHEET];
    const i = this.corner(a, u0, v0, paint);
    this.corner(b, u1, v0, paint);
    this.corner(c, u1, v1, paint);
    this.corner(d, u0, v1, paint);
    this.index.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }

  /** One corner in plain paint, for shapes that share corners. Returns its number, for `face`. */
  point(p: V3, coat: Coat): number {
    return this.corner(p, 0, 0, this.coat(coat));
  }

  face(a: number, b: number, c: number): void {
    this.index.push(a, b, c);
  }

  /** An opening with a painted room behind it. The corners must stand upright. */
  room(a: V3, b: V3, height: number, name: RoomName, depth: number, glazed: boolean, variant = 0): void {
    const width = Math.hypot(b[0] - a[0], b[2] - a[2]);
    const c: V3 = [
      part(width / ROOM_SPAN) + STEP * (glazed ? KIND.glazedRoom : KIND.room),
      part(height / ROOM_SPAN) + STEP * roomId(name),
      part(depth / ROOM_SPAN) + STEP * variant,
    ];
    const i = this.corner(a, 0, 0, c);
    this.corner(b, width, 0, c);
    this.corner([b[0], b[1] + height, b[2]], width, height, c);
    this.corner([a[0], a[1] + height, a[2]], 0, height, c);
    this.index.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }

  /** A round shape turned about an upright line. The profile lists [radius, height] upwards. */
  turned(x: number, z: number, profile: P[], sides: number, coat: Coat, squash = 1): void {
    const paint = this.coat(coat);
    const first = this.position.length / 3;
    const [ax, ay, aw, ah] = coat.art ?? [0, 0, 0, 0];
    profile.forEach(([r, y], row) => {
      for (let i = 0; i <= sides; i++) {
        const a = (i / sides) * Math.PI * 2;
        const v = 1 - (ay + ah * (1 - row / Math.max(1, profile.length - 1))) / SHEET;
        this.corner([x + Math.cos(a) * r, y, z - Math.sin(a) * r * squash], (ax + (aw * i) / sides) / SHEET, v, paint);
      }
    });
    for (let r = 0; r + 1 < profile.length; r++) {
      for (let i = 0; i < sides; i++) {
        const a = first + r * (sides + 1) + i;
        const up = a + sides + 1;
        if (profile[r]![0] > 0) this.index.push(a, a + 1, up + 1);
        if (profile[r + 1]![0] > 0) this.index.push(a, up + 1, up);
      }
    }
  }

  /** A flat disc facing up, showing the middle of a picture. */
  disc(x: number, z: number, y: number, r: number, sides: number, coat: Coat): void {
    const paint = this.coat(coat);
    const [ax, ay, aw, ah] = coat.art ?? [0, 0, 0, 0];
    const at = (px: number, pz: number): [number, number] => [(ax + aw * (0.5 + px * 0.5)) / SHEET, 1 - (ay + ah * (0.5 + pz * 0.5)) / SHEET];
    const middle = this.corner([x, y, z], ...at(0, 0), paint);
    for (let i = 0; i <= sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      this.corner([x + Math.cos(a) * r, y, z - Math.sin(a) * r], ...at(Math.cos(a), -Math.sin(a)), paint);
    }
    for (let i = 0; i < sides; i++) this.index.push(middle, middle + 1 + i, middle + 2 + i);
  }

  /** A disc standing upright, facing the way that has `right` on its right-hand side. */
  dial([x, y, z]: V3, right: P, r: number, sides: number, coat: Coat): void {
    const paint = this.coat(coat);
    const [ax, ay, aw, ah] = coat.art ?? [0, 0, 0, 0];
    const at = (px: number, py: number): [number, number] => [(ax + aw * (0.5 + px * 0.5)) / SHEET, 1 - (ay + ah * (0.5 - py * 0.5)) / SHEET];
    const middle = this.corner([x, y, z], ...at(0, 0), paint);
    for (let i = 0; i <= sides; i++) {
      const [c, s] = [Math.cos((i / sides) * Math.PI * 2), Math.sin((i / sides) * Math.PI * 2)];
      this.corner([x + right[0] * c * r, y + s * r, z + right[1] * c * r], ...at(c, s), paint);
    }
    for (let i = 0; i < sides; i++) this.index.push(middle, middle + 1 + i, middle + 2 + i);
  }

  /**
   * One mesh for each square of `size` metres that has something in it, so that the
   * app can leave out the ones behind the rider or too far off to matter.
   */
  out(size: number): NonNullable<TileInput['meshes']> {
    const squares = new Map<number, { mesh: ShopMesh; moved: Map<number, number> }>();
    for (let i = 0; i < this.index.length; i += 3) {
      const first = this.index[i]! * 3;
      const key = Math.floor(this.position[first]! / size) * 65536 + Math.floor(this.position[first + 2]! / size);
      let square = squares.get(key);
      if (!square) squares.set(key, (square = { mesh: new ShopMesh(), moved: new Map() }));
      const { mesh, moved } = square;
      for (let k = i; k < i + 3; k++) {
        const c = this.index[k]!;
        let to = moved.get(c);
        if (to === undefined) {
          to = mesh.position.length / 3;
          mesh.position.push(this.position[c * 3]!, this.position[c * 3 + 1]!, this.position[c * 3 + 2]!);
          mesh.uv.push(this.uv[c * 2]!, this.uv[c * 2 + 1]!);
          mesh.colour.push(this.colour[c * 3]!, this.colour[c * 3 + 1]!, this.colour[c * 3 + 2]!);
          moved.set(c, to);
        }
        mesh.index.push(to);
      }
    }
    return [...squares.values()].map(({ mesh }) => mesh.whole());
  }

  private whole(): NonNullable<TileInput['meshes']>[number] {
    // Steps of 1 cm, fine enough for signs and window bars.
    const fits = this.position.every((v) => Math.abs(v) < 327);
    return {
      material: 'shopfront',
      position: fits ? { values: this.position, type: 'i16', scale: 1 / 100 } : new Float32Array(this.position),
      uv: { values: this.uv, type: 'u16', scale: UV_SCALE },
      color: { values: this.colour, type: 'u16', scale: COLOUR_SCALE },
      index: this.position.length / 3 <= 65536 ? new Uint16Array(this.index) : new Uint32Array(this.index),
    };
  }
}

/** Draws in metres from a line on the ground: `s` along it, `o` out towards the street, `y` above sea level. */
export class Frame {
  readonly length: number;
  readonly mesh: ShopMesh;
  private a: P;
  private ux: number;
  private uz: number;

  /** From a to b is left to right, seen from the street. */
  constructor(mesh: ShopMesh, a: P, b: P) {
    this.mesh = mesh;
    this.a = a;
    this.length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-6;
    this.ux = (b[0] - a[0]) / this.length;
    this.uz = (b[1] - a[1]) / this.length;
  }

  on(mesh: ShopMesh): Frame {
    const f = Object.create(this) as Frame;
    Object.defineProperty(f, 'mesh', { value: mesh });
    return f;
  }

  at(s: number, o: number, y: number): V3 {
    return [this.a[0] + this.ux * s - this.uz * o, y, this.a[1] + this.uz * s + this.ux * o];
  }

  /** The way along the wall, to the right. */
  get right(): P {
    return [this.ux, this.uz];
  }

  /** Faces the street. */
  front(s0: number, s1: number, y0: number, y1: number, o: number, coat: Coat): void {
    this.mesh.quad(this.at(s0, o, y0), this.at(s1, o, y0), this.at(s1, o, y1), this.at(s0, o, y1), coat);
  }
  /** Faces along the street: to the right, or to the left. */
  side(s: number, o0: number, o1: number, y0: number, y1: number, right: boolean, coat: Coat): void {
    const [p, q] = right ? [o1, o0] : [o0, o1];
    this.mesh.quad(this.at(s, p, y0), this.at(s, q, y0), this.at(s, q, y1), this.at(s, p, y1), coat);
  }
  /** Faces up. `drop` lowers the street edge, for goods tipped towards the customer. */
  top(s0: number, s1: number, o0: number, o1: number, y: number, coat: Coat, drop = 0): void {
    this.mesh.quad(this.at(s0, o1, y - drop), this.at(s1, o1, y - drop), this.at(s1, o0, y), this.at(s0, o0, y), coat);
  }
  under(s0: number, s1: number, o0: number, o1: number, y: number, coat: Coat): void {
    this.mesh.quad(this.at(s0, o0, y), this.at(s1, o0, y), this.at(s1, o1, y), this.at(s0, o1, y), coat);
  }
  /** A thin upright. Its ends are never seen. */
  bar(s: number, half: number, o0: number, o1: number, y0: number, y1: number, coat: Coat): void {
    this.front(s - half, s + half, y0, y1, o1, coat);
    this.side(s + half, o0, o1, y0, y1, true, coat);
    this.side(s - half, o0, o1, y0, y1, false, coat);
  }
  /** The sides that can be seen of a box against a wall. */
  box(s0: number, s1: number, o0: number, o1: number, y0: number, y1: number, coat: Coat, more: { face?: Coat; top?: Coat; bottom?: boolean; back?: boolean } = {}): void {
    this.front(s0, s1, y0, y1, o1, more.face ?? coat);
    this.side(s1, o0, o1, y0, y1, true, coat);
    this.side(s0, o0, o1, y0, y1, false, coat);
    this.top(s0, s1, o0, o1, y1, more.top ?? coat);
    if (more.bottom) this.under(s0, s1, o0, o1, y0, coat);
    if (more.back) this.mesh.quad(this.at(s1, o0, y0), this.at(s0, o0, y0), this.at(s0, o0, y1), this.at(s1, o0, y1), coat);
  }
}
