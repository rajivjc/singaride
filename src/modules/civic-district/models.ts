import { BufferAttribute, BufferGeometry } from 'three';
import { ACCENT, COLOUR_STEP, facadeId } from '../buildings/facades.ts';

/**
 * Ornament that repeats many times across the Civic District. It is made here
 * when the app starts, so that the tiles only carry where each copy goes.
 *
 * Every model stands on y = 0 and is one metre tall, so a copy's scale is its height.
 */
type V3 = [number, number, number];
type P = [number, number];

/** Collects triangles painted with the plain wall pattern. */
class Shape {
  private position: number[] = [];
  private light: number[] = [];
  private index: number[] = [];
  /** Less in hollows, which see less of the sky. */
  open = 1;

  point(p: V3, open = this.open): number {
    this.position.push(...p);
    this.light.push(open);
    return this.position.length / 3 - 1;
  }

  quad(a: V3, b: V3, c: V3, d: V3): void {
    const i = this.point(a);
    this.point(b);
    this.point(c);
    this.point(d);
    this.index.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }

  /** Smooth surface through rows of points: rows go up, points anticlockwise from above. */
  sheet(rows: V3[][], both = false, open: (row: number, i: number) => number = () => this.open): void {
    for (const back of both ? [false, true] : [false]) {
      const n = rows[0]!.length;
      const first = this.position.length / 3;
      rows.forEach((row, r) => row.forEach((p, i) => this.point(p, open(r, i) * (back ? 0.75 : 1))));
      for (let r = 0; r + 1 < rows.length; r++) {
        for (let i = 0; i + 1 < n; i++) {
          const a = first + r * n + i;
          if (back) this.index.push(a, a + n + 1, a + 1, a, a + n, a + n + 1);
          else this.index.push(a, a + 1, a + n + 1, a, a + n + 1, a + n);
        }
      }
    }
  }

  /** Turned on a lathe. The profile lists [radius, height] upwards. */
  turned(profile: P[], sides: number): void {
    this.sheet(profile.map(([r, y]) => Array.from({ length: sides + 1 }, (_, i): V3 => {
      const a = (i / sides) * Math.PI * 2;
      return [Math.cos(a) * r, y, -Math.sin(a) * r];
    })));
  }

  box(x: number, z: number, wide: number, deep: number, y0: number, y1: number): void {
    const [a, b, c, d] = [[x - wide / 2, z + deep / 2], [x + wide / 2, z + deep / 2], [x + wide / 2, z - deep / 2], [x - wide / 2, z - deep / 2]] as [P, P, P, P];
    const v = (p: P, y: number): V3 => [p[0], y, p[1]];
    for (const [p, q] of [[a, b], [b, c], [c, d], [d, a]] as const) this.quad(v(p, y0), v(q, y0), v(q, y1), v(p, y1));
    this.quad(v(a, y1), v(b, y1), v(c, y1), v(d, y1));
    this.quad(v(d, y0), v(c, y0), v(b, y0), v(a, y0));
  }

  /** A slab whose outline is a ring of [x, z], anticlockwise from above. */
  slab(ring: P[], y0: number, y1: number, grow = 1): void {
    const low = ring.map(([x, z]): V3 => [x, y0, z]);
    const high = ring.map(([x, z]): V3 => [x * grow, y1, z * grow]);
    ring.forEach((_, i) => {
      const j = (i + 1) % ring.length;
      this.quad(low[i]!, low[j]!, high[j]!, high[i]!);
    });
    for (const [face, up] of [[high, true], [low, false]] as const) {
      const c = this.point([0, face[0]![1], 0]);
      const first = this.position.length / 3;
      for (const p of face) this.point(p);
      face.forEach((_, i) => {
        const j = (i + 1) % face.length;
        this.index.push(c, first + (up ? i : j), first + (up ? j : i));
      });
    }
  }

  geometry(colour: string): BufferGeometry {
    const n = parseInt(colour.slice(1), 16);
    const paint = [
      (n >> 16) / 255 + COLOUR_STEP * facadeId('plain'),
      ((n >> 8) & 255) / 255,
      (n & 255) / 255 + COLOUR_STEP * ACCENT.white,
    ];
    const count = this.position.length / 3;
    const tint = (i: number): number => {
      const [k, whole] = [paint[i % 3]!, Math.floor(paint[i % 3]! / COLOUR_STEP) * COLOUR_STEP];
      return whole + (k - whole) * this.light[Math.floor(i / 3)]!;
    };
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.position), 3));
    g.setAttribute('uv', new BufferAttribute(new Float32Array(count * 2).fill(0.4), 2));
    g.setAttribute('color', new BufferAttribute(new Float32Array(Array.from({ length: count * 3 }, (_, i) => tint(i))), 3));
    g.setIndex(this.index);
    g.computeVertexNormals();
    return g;
  }
}

/** A shaft with 20 hollow flutes, slightly swollen like a real one. */
function shaft(s: Shape, radius: number, top: number, y0: number, y1: number): void {
  const flutes = 20;
  const rows = [0, 0.33, 1].map((t): V3[] => {
    const r = radius + (top - radius) * t ** 1.7;
    const row: V3[] = [];
    for (let i = 0; i <= flutes * 3; i++) {
      const a = (i / (flutes * 3)) * Math.PI * 2;
      const k = i % 3 === 1 ? 0.925 : 1;
      row.push([Math.cos(a) * r * k, y0 + (y1 - y0) * t, -Math.sin(a) * r * k]);
    }
    return row;
  });
  s.sheet(rows, false, (_, i) => (i % 3 === 1 ? 0.7 : 1));
}

/** Two rolls and a hollow on a square block. */
function base(s: Shape, r: number, y: number, tall: number): void {
  s.box(0, 0, r * 2.7, r * 2.7, y, y + tall * 0.34);
  const h = tall * 0.66;
  const y0 = y + tall * 0.34;
  s.turned([[1.28, 0], [1.36, 0.18], [1.28, 0.36], [1.1, 0.52], [1.2, 0.78], [1, 1]].map(([k, t]): P => [k! * r, y0 + t! * h]), 14);
}

/** The square block on top of a capital, with its sides curved in. */
function abacus(r: number): P[] {
  const ring: P[] = [];
  for (let side = 0; side < 4; side++) {
    for (let i = 0; i < 4; i++) {
      const t = i / 4;
      const along = 1 - 2 * t;
      const out = 1 - 0.2 * (1 - along * along);
      const [x, z] = [out * r, along * r];
      const a = (side * Math.PI) / 2;
      ring.push([x * Math.cos(a) + z * Math.sin(a), -x * Math.sin(a) + z * Math.cos(a)]);
    }
  }
  return ring;
}

/** Two rows of acanthus leaves around a bell, with scrolls at the corners. */
function acanthus(s: Shape, r: number, y: number, tall: number): void {
  s.open = 0.55;
  s.turned([[r * 1.06, y], [r * 1.1, y + tall * 0.04], [r, y + tall * 0.08], [r * 0.96, y + tall * 0.5], [r * 1.25, y + tall * 0.86]], 14);
  s.open = 1;
  const leaf = (angle: number, foot: number, high: number, wide: number, lean: number): void => {
    const [c, n] = [Math.cos(angle), Math.sin(angle)];
    const at = (out: number, side: number, up: number): V3 => [c * out + n * side, up, -n * out + c * side];
    const spine: [number, number, number][] = [[1.02, 0, 0.85], [1.08, 0.6, 1], [1.12 + lean * 0.7, 1, 0.6], [1.12 + lean, 0.84, 0.18]];
    s.sheet(spine.map(([out, up, w]) => [1, 0, -1].map((k): V3 => at(r * (out + (k ? -0.05 : 0.05)), -k * wide * w, y + tall * (foot + (high - foot) * up)))), true, (row) => 0.7 + row * 0.1);
  };
  for (let i = 0; i < 8; i++) {
    leaf((i / 8) * Math.PI * 2, 0.06, 0.4, r * 0.4, 0.34);
    leaf(((i + 0.5) / 8) * Math.PI * 2, 0.1, 0.68, r * 0.38, 0.4);
  }
  for (let i = 0; i < 4; i++) {
    const a = ((i + 0.5) / 4) * Math.PI * 2;
    leaf(a, 0.42, 0.95, r * 0.26, 0.62);
    const [c, n] = [Math.cos(a), Math.sin(a)];
    // A scroll: a short roll lying across the corner.
    const rows = [-1, 1].map((k) => Array.from({ length: 9 }, (_, j): V3 => {
      const t = (j / 8) * Math.PI * 2;
      const out = r * 1.58 + Math.cos(t) * r * 0.2;
      return [c * out + n * k * r * 0.12, y + tall * 0.78 + Math.sin(t) * r * 0.2, -n * out + c * k * r * 0.12];
    }));
    s.sheet(rows, true);
  }
  s.slab(abacus(r * 1.42), y + tall * 0.88, y + tall, 1.03);
}

/** A cushion with a pair of scrolls on the front and back. */
function scrolls(s: Shape, r: number, y: number, tall: number, sides = 10): void {
  s.turned([[r * 1.02, y], [r * 1.1, y + tall * 0.12], [r * 1.02, y + tall * 0.22], [r * 1.22, y + tall * 0.6]], sides);
  for (const side of [-1, 1]) {
    const x = side * r * 1.22;
    const cy = y + tall * 0.34;
    // Rolls run front to back; their ends carry the spiral.
    const rows = [1, 0, -1].map((k) => Array.from({ length: sides + 1 }, (_, j): V3 => {
      const t = (j / sides) * Math.PI * 2;
      const q = k ? 0.46 : 0.34;
      return [x + Math.cos(t) * r * q, cy + Math.sin(t) * r * q, k * r * 1.12];
    }));
    s.sheet(rows, true);
    for (const face of [-1, 1]) {
      for (const [size, out] of [[0.46, 1.12], [0.2, 1.19]] as const) {
        const disc = [size, 0].map((q) => Array.from({ length: sides + 1 }, (_, j): V3 => {
          const t = (j / sides) * Math.PI * 2;
          return [x + Math.cos(t) * r * q, cy + Math.sin(t) * r * q, face * r * out];
        }));
        s.sheet(disc, true);
      }
    }
  }
  s.box(0, 0, r * 3, r * 2.2, y + tall * 0.56, y + tall * 0.76);
  s.box(0, 0, r * 2.75, r * 2.5, y + tall * 0.76, y + tall);
}

type Maker = (s: Shape) => void;

/** Column heights are 10, 9 and 7.5 times their width, as the old rule books have it. */
const MAKERS: Record<string, Maker> = {
  corinthian(s) {
    base(s, 0.05, 0, 0.05);
    shaft(s, 0.05, 0.043, 0.05, 0.885);
    acanthus(s, 0.043, 0.885, 0.115);
  },
  ionic(s) {
    base(s, 0.0555, 0, 0.055);
    shaft(s, 0.0555, 0.048, 0.055, 0.945);
    scrolls(s, 0.048, 0.945, 0.055);
  },
  'ionic-small'(s) {
    s.box(0, 0, 0.15, 0.15, 0, 0.02);
    s.turned([[0.074, 0.02], [0.076, 0.034], [0.066, 0.046], [0.0555, 0.055], [0.0555, 0.35], [0.048, 0.945]], 14);
    scrolls(s, 0.048, 0.945, 0.055, 8);
  },
  tuscan(s) {
    s.box(0, 0, 0.178, 0.178, 0, 0.022);
    s.turned([[0.084, 0.022], [0.086, 0.045], [0.066, 0.066], [0.065, 0.35], [0.055, 0.93], [0.063, 0.94], [0.055, 0.95], [0.072, 0.98]], 12);
    s.box(0, 0, 0.152, 0.152, 0.98, 1);
  },
  /** Capital alone, for flat columns set against a wall. */
  acanthus(s) {
    acanthus(s, 0.36, 0, 1);
  },
  baluster(s) {
    s.turned([[0.11, 0], [0.06, 0.1], [0.13, 0.32], [0.05, 0.76], [0.11, 1]], 6);
  },
  urn(s) {
    s.box(0, 0, 0.34, 0.34, 0, 0.16);
    s.turned([[0.12, 0.16], [0.08, 0.24], [0.2, 0.38], [0.27, 0.56], [0.27, 0.64], [0.14, 0.72], [0.2, 0.76], [0.13, 0.84], [0.05, 0.9], [0.06, 0.95], [0, 1]], 12);
  },
  /** A Gothic finial: a slim spike with leafy knobs. */
  finial(s) {
    s.turned([[0.16, 0], [0.06, 0.62], [0.05, 0.64], [0.17, 0.74], [0.07, 0.82], [0.12, 0.88], [0, 1]], 6);
    for (let row = 0; row < 3; row++) {
      for (let i = 0; i < 4; i++) {
        const a = ((i + 0.5) / 4) * Math.PI * 2;
        const out = 0.15 - row * 0.03;
        s.box(Math.cos(a) * out, -Math.sin(a) * out, 0.07, 0.07, 0.12 + row * 0.16, 0.19 + row * 0.16);
      }
    }
  },
};

/** Stone colours. Models are painted when made, so each colour is its own model. */
export const STONES = { stone: '#b3b3ae', cream: '#dfd9c9', white: '#d6d2c7' } as const;
/** Columns pick up warm light from the ground, so grey ones are painted a little cooler than the walls behind them. */
const GREY = '#adb2ba';
export type Stone = keyof typeof STONES;
export const MODELS = Object.keys(MAKERS);

export const makeModel = (name: string, stone: Stone): BufferGeometry => {
  const s = new Shape();
  MAKERS[name]!(s);
  return s.geometry(stone === 'stone' ? GREY : STONES[stone]);
};
