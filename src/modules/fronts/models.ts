import { BufferAttribute, BufferGeometry } from 'three';

/**
 * The parts a shophouse front is put together from. Each is about one unit in
 * size and gets stretched into place: x runs along the wall, y up, and z out
 * towards the street, with the wall at z = 0. Colours here only shade the
 * paint, which comes with each copy.
 */
type V = [number, number, number];

/** The way a quad faces, from its diagonals, because two corners can be one. Null when it has no size. */
function facing(a: V, b: V, c: V, d: V): V | null {
  const u = [c[0] - a[0], c[1] - a[1], c[2] - a[2]] as V;
  const v = [d[0] - b[0], d[1] - b[1], d[2] - b[2]] as V;
  const n: V = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const l = Math.hypot(...n);
  return l > 1e-9 ? [n[0] / l, n[1] / l, n[2] / l] : null;
}

/** Pulls a point of a circle in to where a shape with `sides` corners has its edge. The first corner is at angle 0. */
function squash(x: number, y: number, sides: number): [number, number] {
  const step = (Math.PI * 2) / sides;
  const a = Math.atan2(y, x);
  const off = a - Math.floor(a / step + 1e-6) * step - step / 2;
  const k = Math.cos(step / 2) / Math.cos(off);
  return [x * k, y * k];
}

class Shape {
  private position: number[] = [];
  private normal: number[] = [];
  private colour: number[] = [];
  private blend: number[] = [];
  private rest: number[] = [];
  private restNormal: number[] = [];
  private fineness: [V, number] = [[1, 1, 1], 0];
  private plain: { at: ((p: V, corners: V[]) => V) | null; shade: V | null } = { at: null, shade: null };

  /**
   * How what follows looks in the plain model. A fine model starts from there and grows into its own
   * shape, so that nothing changes in one step. `at` says where a corner of a quad starts, `shade` which shade it has.
   */
  grown(at: ((p: V, corners: V[]) => V) | null, shade: number | V | null, fn: () => void): void {
    const before = this.plain;
    this.plain = { at, shade: typeof shade === 'number' ? [shade, shade, shade] : shade };
    fn();
    this.plain = before;
  }

  /**
   * What follows is detail about `size` metres across, and `mean` is its average shade.
   * Where a pixel covers more than that, the average is drawn, or it would sparkle.
   */
  fine(size: number, mean: number | V, fn: () => void): void {
    this.fineness = [typeof mean === 'number' ? [mean, mean, mean] : mean, size];
    fn();
    this.fineness = [[1, 1, 1], 0];
  }

  /** Slats with a dark gap under each. The paint draws them, because real ones are too thin to hold still in the picture. */
  slats(x0: number, x1: number, y0: number, y1: number, z: number, count: number): void {
    this.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]);
    this.blend.splice(-24, 24, ...[0, 0, count, 0, count, count].flatMap((n) => [n, 0, 0, -1]));
  }

  /** Corners anticlockwise from the front. */
  quad(a: V, b: V, c: V, d: V, shade: number | V = 1): void {
    const n = facing(a, b, c, d) ?? [0, 0, 0];
    const s: V = typeof shade === 'number' ? [shade, shade, shade] : shade;
    const { at, shade: before } = this.plain;
    const from = at ? ([a, b, c, d].map((p, _, all) => at(p, all)) as [V, V, V, V]) : null;
    // What starts without any size has no side to face.
    const old = (from && facing(...from)) ?? n;
    const mean = this.fineness[1] ? this.fineness[0] : (before ?? s);
    for (const i of [0, 1, 2, 0, 2, 3]) {
      const p = [a, b, c, d][i]!;
      this.position.push(...p);
      this.normal.push(...n);
      this.colour.push(...s);
      this.blend.push(...mean, this.fineness[1]);
      this.rest.push(...(from ? from[i]! : p));
      this.restNormal.push(...old);
    }
  }

  /** A block without the back, which is against the wall. */
  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, shade: number | V = 1, back = false): void {
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], shade);
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], shade);
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], shade);
    this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], shade);
    this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], shade);
    if (back) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], shade);
  }

  /** A cheap block for far off: only its front and underside. */
  plate(x0: number, x1: number, y0: number, y1: number, z: number, shade: number | V = 1): void {
    this.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], shade);
    this.quad([x0, y0, 0], [x1, y0, 0], [x1, y0, z], [x0, y0, z], shade);
  }

  /** A moulding: an outline of [z, y] steps, bottom to top, run along x. */
  run(profile: [number, number][], x0: number, x1: number, shade = 1): void {
    for (let i = 0; i + 1 < profile.length; i++) {
      const [z0, y0] = profile[i]!;
      const [z1, y1] = profile[i + 1]!;
      this.quad([x0, y0, z0], [x1, y0, z0], [x1, y1, z1], [x0, y1, z1], shade);
    }
    // The ends, as strips back to the wall.
    for (let i = 0; i + 1 < profile.length; i++) {
      const [z0, y0] = profile[i]!;
      const [z1, y1] = profile[i + 1]!;
      if (y1 - y0 < 1e-4) continue;
      this.quad([x0, y0, 0], [x0, y0, z0], [x0, y1, z1], [x0, y1, 0], shade);
      this.quad([x1, y0, z0], [x1, y0, 0], [x1, y1, 0], [x1, y1, z1], shade);
    }
  }

  /** Part of a ring in the plane of the wall, from angle a0 to a1. */
  arc(cx: number, cy: number, r0: number, r1: number, z: number, a0: number, a1: number, n: number, shade: number | V = 1, edge = 0): void {
    for (let i = 0; i < n; i++) {
      const [p, q] = [a0 + ((a1 - a0) * i) / n, a0 + ((a1 - a0) * (i + 1)) / n];
      const at = (r: number, a: number, depth = z): V => [cx + Math.cos(a) * r, cy + Math.sin(a) * r, depth];
      this.quad(at(r0, p), at(r1, p), at(r1, q), at(r0, q), shade);
      if (edge) {
        this.quad(at(r1, p), at(r1, p, z - edge), at(r1, q, z - edge), at(r1, q), shade);
        if (r0 > 0) this.quad(at(r0, q), at(r0, q, z - edge), at(r0, p, z - edge), at(r0, p), shade);
      }
    }
  }

  /** Turned about an upright line: [radius, height] upwards. */
  turned(cx: number, cz: number, profile: [number, number][], sides: number, shade: number | V = 1): void {
    for (let i = 0; i + 1 < profile.length; i++) {
      for (let k = 0; k < sides; k++) {
        const at = ([r, y]: [number, number], j: number): V => {
          const a = (j / sides) * Math.PI * 2;
          return [cx + Math.sin(a) * r, y, cz + Math.cos(a) * r];
        };
        this.quad(at(profile[i]!, k), at(profile[i]!, k + 1), at(profile[i + 1]!, k + 1), at(profile[i + 1]!, k), shade);
      }
    }
  }

  done(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.position), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(this.normal), 3));
    g.setAttribute('color', new BufferAttribute(new Float32Array(this.colour), 3));
    g.setAttribute('blend', new BufferAttribute(new Float32Array(this.blend), 4));
    g.setAttribute('rest', new BufferAttribute(new Float32Array(this.rest), 3));
    g.setAttribute('restNormal', new BufferAttribute(new Float32Array(this.restNormal), 3));
    return g;
  }
}

const draw = (fn: (s: Shape) => void): BufferGeometry => {
  const s = new Shape();
  fn(s);
  return s.done();
};

export interface Part {
  /** Up close. */
  near: BufferGeometry;
  /** Further off. Null leaves it out. */
  far: BufferGeometry | null;
}

const DARK = 0.16;

/** All parts, by name. */
export function createParts() {
  const slab = draw((s) => s.box(-0.5, 0.5, 0, 1, 0, 1));
  /** Hinged on the left at x = 0, one wide and one tall, facing z. */
  const leaf = draw((s) => {
    // Flat, with a front and a back.
    s.grown(([x, y], all) => [x, y, all.some((p) => p[2] > 0.01) ? 0.045 : 0], 0.86, () => {
      const t = 0.045;
      s.box(0, 0.13, 0, 1, 0, t, 1, true);
      s.box(0.87, 1, 0, 1, 0, t, 1, true);
      for (const [a, b] of [[0, 0.05], [0.3, 0.345], [0.95, 1]] as const) s.box(0.13, 0.87, a, b, 0, t, 0.96, true);
      // A solid panel below and slats above.
      s.quad([0.13, 0.05, 0.02], [0.87, 0.05, 0.02], [0.87, 0.3, 0.02], [0.13, 0.3, 0.02], 0.8);
      s.box(0.24, 0.76, 0.09, 0.26, 0.02, 0.032, 0.95);
      s.slats(0.13, 0.87, 0.345, 0.95, 0.03, 13);
    });
    // The back, seen when a leaf stands open.
    s.quad([0.87, 0.05, 0.008], [0.13, 0.05, 0.008], [0.13, 0.95, 0.008], [0.87, 0.95, 0.008], 0.62);
  });
  const leafFar = draw((s) => {
    s.quad([0, 0, 0.045], [1, 0, 0.045], [1, 1, 0.045], [0, 1, 0.045], 0.86);
    s.quad([0.99, 0, 0], [0, 0, 0], [0, 1, 0], [0.99, 1, 0], 0.62);
  });
  /** A frame around an opening one wide and one tall, with its sill and a hood. */
  const frame = draw((s) => {
    for (const x of [-0.59, 0.5]) s.grown(([u, y]) => [u, y, 0.09], null, () => s.box(x, x + 0.09, 0, 1, 0, 0.09));
    const [head, sill] = [0.12, 0.16];
    s.grown(([x, y, z]) => [Math.sign(x) * 0.62, y > 1.05 ? 1.06 : y > 1.01 ? y : 1, z && head], null, () => {
      s.run([[0, 1], [0.09, 1], [0.09, 1.025], [0.13, 1.04], [0.13, 1.06], [0, 1.065]], -0.64, 0.64);
    });
    s.grown(([x, y, z]) => [Math.sign(x) * 0.64, y > -0.02 ? 0 : -0.05, z && sill], null, () => {
      s.run([[0, -0.055], [0.1, -0.045], [0.17, -0.035], [0.17, -0.005], [0, 0.005]], -0.66, 0.66);
    });
    s.grown(([x, , z]) => [x, -0.05, z], null, () => {
      for (const x of [-0.52, 0.52]) s.box(x - 0.045, x + 0.045, -0.12, -0.05, 0, 0.09, 0.95);
    });
  });
  const frameFar = draw((s) => {
    for (const x of [-0.59, 0.5]) s.quad([x, 0, 0.09], [x + 0.09, 0, 0.09], [x + 0.09, 1, 0.09], [x, 1, 0.09]);
    s.plate(-0.62, 0.62, 1, 1.06, 0.12);
    s.plate(-0.64, 0.64, -0.05, 0, 0.16);
  });
  /** What is behind the shutters: dark glass with glazing bars, and a shadow under the head. */
  const pane = draw((s) => {
    s.quad([-0.5, 0, 0.03], [0.5, 0, 0.03], [0.5, 0.72, 0.03], [-0.5, 0.72, 0.03], 1);
    s.quad([-0.5, 0.72, 0.03], [0.5, 0.72, 0.03], [0.5, 1, 0.03], [-0.5, 1, 0.03], 0.55);
  });
  const bars = draw((s) => {
    s.grown(([, y, z]) => [0, y, z], null, () => s.box(-0.03, 0.03, 0, 1, 0.03, 0.055));
    for (const y of [0.33, 0.66]) s.grown(([x, , z]) => [x, y, z], null, () => s.box(-0.5, 0.5, y - 0.01, y + 0.01, 0.03, 0.048));
  });
  /** The strip of small panes over a rectangular window. */
  const transom = draw((s) => {
    s.grown(([x, y]) => [x, y, 0.08], null, () => s.box(-0.5, 0.5, 0, 0.09, 0.02, 0.08));
    s.fine(0.05, [0.36, 0.47, 0.45], () => {
      for (let i = 0; i < 3; i++) {
        const x = -0.5 + i / 3;
        s.quad([x + 0.02, 0.09, 0.035], [x + 0.313, 0.09, 0.035], [x + 0.313, 1, 0.035], [x + 0.02, 1, 0.035], [0.3, 0.42, 0.4]);
        s.box(x, x + 0.02, 0.09, 1, 0.03, 0.06);
      }
    });
  });
  const transomFar = draw((s) => {
    s.quad([-0.5, 0, 0.08], [0.5, 0, 0.08], [0.5, 0.09, 0.08], [-0.5, 0.09, 0.08]);
    s.fine(0.05, [0.33, 0.45, 0.43], () => {
      s.quad([-0.5, 0.09, 0.035], [0.5, 0.09, 0.035], [0.5, 1, 0.035], [-0.5, 1, 0.035], [0.3, 0.42, 0.4]);
      for (const x of [-0.17, 0.17]) s.quad([x - 0.012, 0.09, 0.055], [x + 0.012, 0.09, 0.055], [x + 0.012, 1, 0.055], [x - 0.012, 1, 0.055]);
    });
  });
  /** A half-round fanlight, one wide and half as tall, with coloured glass and a moulded arch. */
  const fan = (n: number, rich: boolean): BufferGeometry => draw((s) => {
    const glass: V[] = [[0.2, 0.36, 0.34], [0.52, 0.34, 0.1], [0.2, 0.36, 0.34], [0.16, 0.26, 0.36], [0.52, 0.34, 0.1]];
    /** Onto the arch of the plain model, which has five straight sides. */
    const angular = (x: number, y: number, z: number): V => {
      const [u, v] = squash(x, y - 0.03, 10);
      return [u, v + 0.03, z];
    };
    if (rich) {
      s.grown(([x, y]) => angular(x, y, 0.035), null, () => s.fine(0.06, [0.4, 0.42, 0.34], () => {
        for (let i = 0; i < 5; i++) {
          const [a, b] = [(i / 5) * Math.PI, ((i + 1) / 5) * Math.PI];
          s.arc(0, 0.03, 0.15, 0.47, 0.035, a + 0.03, b - 0.03, 2, glass[i]!);
          if (i) s.arc(0, 0.03, 0.12, 0.47, 0.06, a - 0.04, a + 0.04, 1);
        }
        s.arc(0, 0.03, 0, 0.15, 0.06, 0, Math.PI, 6);
      }));
    } else s.fine(0.06, [0.4, 0.42, 0.34], () => s.arc(0, 0.03, 0, 0.47, 0.035, 0, Math.PI, n, [0.4, 0.42, 0.34]));
    s.grown(([x, y]) => angular(x, y, 0.1), null, () => s.arc(0, 0.03, 0.46, 0.56, 0.1, 0, Math.PI, n, 1, rich ? 0.1 : 0));
    if (rich) {
      s.grown(([x, y, z]) => {
        const k = 0.56 / Math.hypot(x, y - 0.03);
        return angular(x * k, (y - 0.03) * k + 0.03, z);
      }, null, () => s.fine(0.05, 1, () => s.arc(0, 0.03, 0.56, 0.62, 0.05, 0, Math.PI, n, 0.95, 0.05)));
      // Keystone
      s.grown(() => [0, 0.5, 0.1], null, () => {
        s.quad([-0.055, 0.46, 0.13], [0.055, 0.46, 0.13], [0.08, 0.68, 0.13], [-0.08, 0.68, 0.13]);
        s.quad([-0.055, 0.46, 0], [-0.055, 0.46, 0.13], [-0.08, 0.68, 0.13], [-0.08, 0.68, 0]);
        s.quad([0.055, 0.46, 0.13], [0.055, 0.46, 0], [0.08, 0.68, 0], [0.08, 0.68, 0.13]);
      });
    }
    s.box(-0.5, 0.5, -0.03, 0.03, 0, 0.1);
  });
  /** A flat pillar on the wall: base, fluted shaft and a leafy capital. One wide, one tall, one deep. */
  const pilaster = draw((s) => {
    // Base, flutes and leaves all start as one square shaft.
    s.grown(([x, y, z]) => [Math.max(-0.5, Math.min(0.5, x)), y, z && 1], 1, () => {
      s.box(-0.62, 0.62, 0, 0.035, 0, 1.25);
      s.box(-0.56, 0.56, 0.035, 0.055, 0, 1.12);
      s.box(-0.5, 0.5, 0.055, 0.87, 0, 0.75, 0.94);
      s.fine(0.03, 0.98, () => {
        for (const x of [-0.5, -0.17, 0.16]) s.box(x + 0.02, x + 0.32, 0.075, 0.855, 0.75, 1, 1);
      });
      s.box(-0.55, 0.55, 0.87, 0.885, 0, 1.15);
      s.fine(0.05, 0.93, () => {
        for (let i = 0; i < 5; i++) {
          const x = -0.5 + i * 0.2;
          const tall = i % 2 ? 0.945 : 0.925;
          s.quad([x, 0.885, 0.95], [x + 0.2, 0.885, 0.95], [x + 0.19, tall, 1.45], [x + 0.01, tall, 1.45], i % 2 ? 1 : 0.88);
          s.quad([x + 0.01, tall, 1.45], [x + 0.19, tall, 1.45], [x + 0.17, 0.95, 1], [x + 0.03, 0.95, 1], 0.9);
        }
      });
      s.box(-0.5, 0.5, 0.885, 0.955, 0, 0.94, 0.82);
    });
    s.grown(([x, y, z]) => [Math.sign(x) * 0.62, y < 1 ? 0.9 : 1, z && 1.4], null, () => s.box(-0.66, 0.66, 0.955, 1, 0, 1.5));
  });
  /** Without the flutes: for far off, and for strips too narrow to have any. */
  const pilasterFar = draw((s) => {
    s.box(-0.5, 0.5, 0, 0.9, 0, 1);
    s.plate(-0.62, 0.62, 0.9, 1, 1.4);
  });
  /** Mouldings between floors and under the eaves. One long, with a height and depth of one. */
  const course = draw((s) => {
    const slope = (y: number): number => 0.42 + ((y - 0.3) / 0.4) * 0.58;
    const plain = ([x, y, z]: V): V => (!z || y > 0.9 ? [x, y, z] : y > 0.7 ? [x, 0.7, 1] : [x, y, y > 0.3 ? slope(y) : 0.42]);
    s.grown(plain, null, () => s.run([[0.3, 0], [0.42, 0.12], [0.42, 0.3], [0.72, 0.52], [0.9, 0.66], [1, 0.72], [1, 0.95], [0, 1]], -0.5, 0.5));
  });
  const courseFar = draw((s) => s.run([[0.42, 0], [0.42, 0.3], [1, 0.7], [1, 0.95], [0, 1]], -0.5, 0.5));
  const dentil = draw((s) => s.grown(([x, , z]) => [x, 1, z], null, () => s.box(-0.5, 0.5, 0, 1, 0, 1, 0.97)));
  /** A plaster swag of flowers hung between two rosettes. */
  const swag = draw((s) => {
    const n = 8;
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) / n - 0.5;
      const y = -(1 - (2 * x) ** 2) * 0.62 + 0.75;
      const r = 0.05 + (1 - (2 * x) ** 2) * 0.06;
      for (let k = 0; k < 6; k++) {
        const [a, b] = [(k / 6) * Math.PI * 2, ((k + 1) / 6) * Math.PI * 2];
        const p = (t: number): V => [x + Math.cos(t) * r, y + Math.sin(t) * r * 2.4, 0.02];
        s.grown(() => [x, y, 0], null, () => s.fine(0.08, 0.93, () => s.quad(p(a), p(b), [x, y, 0.09], [x, y, 0.09], i % 2 ? 1 : 0.86)));
      }
    }
    for (const x of [-0.46, 0.46]) s.grown(() => [x, 0.8, 0], null, () => s.arc(x, 0.8, 0, 0.055, 0.08, 0, Math.PI * 2, 6, 1, 0.08));
  });
  /** An air vent: a dark slot shaped like a bat, for luck, with a plaster edge. */
  const vent = draw((s) => {
    s.grown(([, , z]) => [0, 0, z], null, () => s.fine(0.16, 0.63, () => {
      s.arc(0, 0, 0.2, 0.3, 0.05, 0, Math.PI * 2, 8, 1, 0.05);
      s.arc(0, 0, 0, 0.2, 0.025, 0, Math.PI * 2, 8, DARK);
    }));
    s.fine(0.08, 0.67, () => {
      for (const side of [-1, 1]) {
        s.grown(([, , z]) => [side * 0.36, 0.02, z], null, () => {
          s.arc(side * 0.36, 0.02, 0.1, 0.16, 0.05, 0, Math.PI * 2, 6, 1, 0.05);
          s.arc(side * 0.36, 0.02, 0, 0.1, 0.025, 0, Math.PI * 2, 6, DARK);
        });
      }
    });
  });
  const TILED: V = [0.8, 0.79, 0.77];
  const tilesFar = draw((s) => s.quad([-0.5, 0.02, 0.02], [0.5, 0.02, 0.02], [0.5, 0.98, 0.02], [-0.5, 0.98, 0.02], TILED));
  /** Glazed tiles: a row of flowers in pink, green and cream. One long and one tall. */
  const tiles = draw((s) => {
    const n = 8;
    for (let i = 0; i < n; i++) {
      const [x0, x1] = [-0.5 + i / n + 0.004, -0.5 + (i + 1) / n - 0.004];
      const [xm, w] = [(x0 + x1) / 2, (x1 - x0) / 2];
      const petal: V = i % 2 ? [0.62, 0.2, 0.24] : [0.2, 0.42, 0.34];
      s.fine(0.1, TILED, () => {
        s.quad([x0, 0.02, 0.012], [x1, 0.02, 0.012], [x1, 0.98, 0.012], [x0, 0.98, 0.012], 1);
        s.quad([xm, 0.12, 0.018], [xm + w * 0.78, 0.5, 0.018], [xm, 0.88, 0.018], [xm - w * 0.78, 0.5, 0.018], petal);
        s.quad([xm, 0.34, 0.024], [xm + w * 0.34, 0.5, 0.024], [xm, 0.66, 0.024], [xm - w * 0.34, 0.5, 0.024], [0.8, 0.62, 0.25]);
      });
    }
  });
  /** Glass and its bars seen from so far away that they run together. */
  const GLAZED: V = [0.29, 0.32, 0.34];
  /** Steel windows of the thirties: a grid of small panes, with a concrete hood over them. */
  const steel = draw((s) => {
    s.fine(0.06, GLAZED, () => {
      s.quad([-0.5, 0, 0.03], [0.5, 0, 0.03], [0.5, 1, 0.03], [-0.5, 1, 0.03], [0.13, 0.17, 0.19]);
      for (let i = 0; i <= 4; i++) s.box(-0.5 + i * 0.2445, -0.478 + i * 0.2445, 0, 1, 0.03, i % 2 ? 0.054 : 0.07);
      for (const y of [0, 0.27, 0.54, 0.74, 0.97]) s.box(-0.5, 0.5, y, y + 0.018, 0.03, y === 0.74 ? 0.07 : 0.054);
    });
  });
  const steelFar = draw((s) => {
    s.fine(0.06, GLAZED, () => {
      s.quad([-0.5, 0, 0.03], [0.5, 0, 0.03], [0.5, 1, 0.03], [-0.5, 1, 0.03], [0.13, 0.17, 0.19]);
      for (let i = 0; i <= 4; i++) s.quad([-0.5 + i * 0.2445, 0, 0.06], [-0.478 + i * 0.2445, 0, 0.06], [-0.478 + i * 0.2445, 1, 0.06], [-0.5 + i * 0.2445, 1, 0.06]);
      for (const y of [0, 0.74, 0.97]) s.quad([-0.5, y, 0.06], [0.5, y, 0.06], [0.5, y + 0.02, 0.06], [-0.5, y + 0.02, 0.06]);
    });
  });
  const hood = draw((s) => s.box(-0.5, 0.5, 0, 1, 0, 1));
  /** An outdoor cooling unit on its bracket: 0.85 m wide, with a round grille. */
  const cooler = draw((s) => {
    s.box(-0.42, 0.42, 0.06, 0.64, 0.1, 0.42, 0.98, true);
    // The plain one has a square for the fan.
    const square = ([x, y]: V): V => {
      const k = Math.hypot(x + 0.1, y - 0.35) / Math.max(Math.abs(x + 0.1), Math.abs(y - 0.35), 1e-6);
      return [-0.1 + (x + 0.1) * k, 0.35 + (y - 0.35) * k, 0.45];
    };
    s.grown(square, 0.3, () => {
      s.arc(-0.1, 0.35, 0, 0.23, 0.425, 0, Math.PI * 2, 12, 0.18);
      for (const r of [0.09, 0.225]) s.arc(-0.1, 0.35, r, r + 0.014, 0.435, 0, Math.PI * 2, 12, 0.75);
    });
    s.grown(([, y, z]) => [0.2, y, z], null, () => {
      for (let i = 0; i < 6; i++) s.box(0.2, 0.37, 0.14 + i * 0.075, 0.165 + i * 0.075, 0.42, 0.428, 0.5);
    });
    for (const x of [-0.32, 0.32]) {
      s.grown(([, , z]) => [x, 0.06, z], null, () => {
        s.box(x - 0.02, x + 0.02, 0.02, 0.06, 0, 0.46, 0.4);
        s.quad([x, -0.24, 0], [x, 0.02, 0.42], [x, 0.06, 0.42], [x, -0.18, 0], 0.4);
        s.quad([x, -0.18, 0], [x, 0.06, 0.42], [x, 0.02, 0.42], [x, -0.24, 0], 0.4);
      });
    }
    // Wrapped pipes going back into the wall.
    s.grown(([, y, z]) => [0.42, y, z], null, () => {
      s.box(0.42, 0.47, 0.12, 0.17, 0.02, 0.3, 0.86, true);
      s.box(0.42, 0.47, 0.12, 0.95, 0, 0.05, 0.86);
    });
  });
  const coolerFar = draw((s) => {
    s.box(-0.42, 0.42, 0.06, 0.64, 0.1, 0.42, 0.98, true);
    s.quad([-0.33, 0.13, 0.45], [0.13, 0.13, 0.45], [0.13, 0.57, 0.45], [-0.33, 0.57, 0.45], 0.3);
  });
  /** A rainwater pipe, one tall. */
  const pipe = draw((s) => s.turned(0, 0.1, [[0.05, 0], [0.05, 1]], 6));
  /** One turn of a cast-iron spiral stair, one metre across the treads' reach and one tall. */
  const stair = draw((s) => {
    const n = 14;
    s.turned(0, 0, [[0.06, 0], [0.06, 1]], 6);
    for (let i = 0; i < n; i++) {
      const [a, b] = [(i / n) * Math.PI * 2, ((i + 1) / n) * Math.PI * 2];
      const [y, up] = [i / n, (i + 1) / n];
      const at = (r: number, t: number, h: number): V => [Math.sin(t) * r, h, Math.cos(t) * r];
      s.quad(at(0.05, a, y), at(0.75, a, y), at(0.75, b, y), at(0.05, b, y), 0.95);
      s.quad(at(0.05, b, y), at(0.75, b, y), at(0.75, a, y), at(0.05, a, y), 0.6);
      s.quad(at(0.05, b, y), at(0.75, b, y), at(0.75, b, up), at(0.05, b, up), 0.8);
      s.quad(at(0.75, b, y), at(0.05, b, y), at(0.05, b, up), at(0.75, b, up), 0.7);
      // The handrail and one baluster a step. A turn is 2.9 m tall, so 0.31 of it is a waist-high rail.
      const rail = 0.31;
      for (const [r0, r1] of [[0.74, 0.76], [0.76, 0.74]] as const) {
        s.quad(at(r0, a, y + rail), at(r0, b, up + rail), at(r1, b, up + rail + 0.014), at(r1, a, y + rail + 0.014), 0.95);
        s.quad(at(r0, a, y), at(r0, a + 0.03, y), at(r1, a + 0.03, y + rail), at(r1, a, y + rail), 0.95);
      }
      s.quad(at(0.75, b, up + rail), at(0.75, a, y + rail), at(0.75, a, y + rail + 0.014), at(0.75, b, up + rail + 0.014), 0.95);
    }
  });
  /** A wheeled bin, 1.05 m tall, with its lid hinged at the wall. */
  const bin = draw((s) => {
    const [w, d, foot] = [0.29, 0.6, 0.23];
    const ring = (x: number, z0: number, z1: number, y: number): V[] => [[-x, y, z1], [x, y, z1], [x, y, z0], [-x, y, z0]];
    const [low, high] = [ring(foot, 0.14, d - 0.08, 0.08), ring(w, 0.06, d, 0.92)];
    for (let i = 0; i < 4; i++) s.quad(low[i]!, low[(i + 1) % 4]!, high[(i + 1) % 4]!, high[i]!, i % 2 ? 0.8 : 0.95);
    s.box(-w - 0.03, w + 0.03, 0.9, 0.95, 0.03, d + 0.03, 1.1, true);
    s.box(-w, w, 0.95, 1.02, 0.05, d - 0.06, 0.85, true);
    s.box(-w + 0.04, w - 0.04, 0.88, 0.92, 0, 0.05, 0.4);
    for (const x of [-foot, foot]) s.box(x - 0.03, x + 0.03, 0, 0.2, 0.06, 0.26, 0.15);
  });
  /** The little tiled roof over the five-foot way. One long, one tall at the wall and one deep. */
  const ledge = draw((s) => {
    const n = 20;
    // Rows and hollows start as one smooth slope.
    s.grown(([x, , z]) => [x, 1 - 0.94 * Math.min(z, 1), Math.min(z, 1)], 0.8, () => {
      for (let i = 0; i < n; i++) {
        const [x0, x1, x2, x3] = [i / n - 0.5, (i + 0.32) / n - 0.5, (i + 0.64) / n - 0.5, (i + 1) / n - 0.5];
        const shade = 0.86 + ((i * 7) % 5) * 0.06;
        // A round tile, a lit side and a darker one, with the hollow of the next row beside it.
        s.quad([x0, 0.04, 1], [x1, 0.24, 1], [x1, 1.1, 0], [x0, 0.92, 0], shade * 1.15);
        s.quad([x1, 0.24, 1], [x2, 0.04, 1], [x2, 0.92, 0], [x1, 1.1, 0], shade * 0.8);
        s.quad([x2, 0.04, 1], [x3, 0.04, 1], [x3, 0.92, 0], [x2, 0.92, 0], shade * 0.45);
        // The glazed cap at its end.
        s.quad([x0, -0.12, 1.01], [x2, -0.12, 1.01], [x1 + 0.1 / n, 0.24, 1.01], [x1 - 0.1 / n, 0.24, 1.01], shade);
      }
    });
    s.grown(([x, , z]) => [x, z ? 0.06 : -0.1, z], 0.5, () => {
      s.quad([-0.5, -0.08, 1], [0.5, -0.08, 1], [0.5, 0.06, 1], [-0.5, 0.06, 1], 0.4);
      s.quad([-0.5, 0, 0], [0.5, 0, 0], [0.5, -0.08, 1], [-0.5, -0.08, 1], 0.4);
    });
  });
  const ledgeFar = draw((s) => {
    s.quad([-0.5, 0.06, 1], [0.5, 0.06, 1], [0.5, 1, 0], [-0.5, 1, 0], 0.8);
    s.quad([-0.5, -0.1, 0], [0.5, -0.1, 0], [0.5, 0.06, 1], [-0.5, 0.06, 1], 0.5);
  });
  /** A red lantern half a metre across, hung from its top at y = 0. Its ribs and gold rims are shades of the paint. */
  const lantern = (sides: number, rich: boolean): BufferGeometry => draw((s) => {
    const gold: V = [1.25, 3.4, 1.7];
    const round = (rich ? [0, 1, 2, 3, 4, 5, 6] : [0, 2, 4, 6]).map((i): [number, number] => [0.12 + Math.sin((i / 6) * Math.PI) * 0.16, -0.52 + (i / 6) * 0.4]);
    s.turned(0, 0, round, sides, 0.95);
    for (const y of [-0.55, -0.13]) s.turned(0, 0, [[0, y], [0.125, y], [0.125, y + 0.045], [0, y + 0.045]], sides, gold);
    s.turned(0, 0, [[0.012, -0.1], [0.012, 0]], 3, 0.3);
    s.turned(0, 0, [[0.05, -0.85], [0.028, -0.62], [0.01, -0.55]], 4, gold);
  });
  return {
    slab: { near: slab, far: slab },
    leaf: { near: leaf, far: leafFar },
    frame: { near: frame, far: frameFar },
    pane: { near: pane, far: pane },
    bars: { near: bars, far: null },
    transom: { near: transom, far: transomFar },
    fan: { near: fan(10, true), far: fan(5, false) },
    pilaster: { near: pilaster, far: pilasterFar },
    strip: { near: pilasterFar, far: pilasterFar },
    course: { near: course, far: courseFar },
    dentil: { near: dentil, far: null },
    swag: { near: swag, far: null },
    vent: { near: vent, far: null },
    tiles: { near: tiles, far: tilesFar },
    steel: { near: steel, far: steelFar },
    hood: { near: hood, far: hood },
    cooler: { near: cooler, far: coolerFar },
    pipe: { near: pipe, far: pipe },
    stair: { near: stair, far: stair },
    ledge: { near: ledge, far: ledgeFar },
    lantern: { near: lantern(10, true), far: lantern(5, false) },
    bin: { near: bin, far: bin },
  } satisfies Record<string, Part>;
}

export type PartName = keyof ReturnType<typeof createParts>;
