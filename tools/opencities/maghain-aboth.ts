/**
 * Maghain Aboth Synagogue, 24 Waterloo Street (1878, enlarged later): a front with two
 * corner blocks and an arched porch, and a hall behind it under one long gable.
 *
 * Sizes were measured from six openly licensed photographs, with the plan from
 * OpenStreetMap: good to about 0.2 m. The photographs show the front, both of its
 * corners and both long sides. The back is plain, because no photograph shows it.
 * The leaf ornament on the parapet is simplified, and the Hebrew name is left out.
 */
import type { Site } from '../buildings/generic.ts';
import { Face, shade, slope, sweep } from '../buildings/landmarks/civic-district/face.ts';
import { paint } from '../buildings/landmarks/kit.ts';
import type { Paint, V3 } from '../buildings/mesh.ts';
import type { P, Ring } from '../buildings/shape.ts';
import { mix, range } from './bars.ts';

/** The middle of the front wall on its tile, where the map has it, and the way it looks. */
export const MAGHAIN: P = [248.097, 62.743];
const FRONT: P = [0.7807, 0.6249];

const WALL = paint('#e6d2b8');
const TRIM = paint('#f2e7d4');
const PINK = paint('#edd0b6');
const GROOVE = paint('#cfa98a');
const TILES = paint('#bd5a38', 'tiles');
const WHITE = paint('#f1f0ec');
const SLAT = paint('#cbcbc7');
const PANE = paint('#4d565e', 'punched');
const BLUE = paint('#2f5f9e', 'punched');
const WOOD = paint('#4a342b');
const STONE = paint('#d8d2c6');
const GUTTER = paint('#9a8a74');

/** Half the width of the front, the inner edge of the corner blocks, and how far the wall between steps back. */
const WIDE = 10.05;
const INNER = 6.1;
const STEP = 0.54;
/** Half the width of the porch, and how far it stands out. */
const PORCH = 3.45;
const OUT = 4.4;
/** How deep the front part is: the gable stands at its back. */
const DEEP = 4.4;
const BACK = 26.3;
const TOP = 10.39;
const RIDGE = 15.83;
const PITCH = 0.589;
/** The four windows along each side. */
const BAYS = [-7.48, -13.1, -18.2, -23.0];

interface Arch {
  m: number;
  r: number;
  sill: number;
  spring: number;
}

export function maghainAboth(site: Site): void {
  const { mesh, details } = site;
  const p = (u: number, n: number): P => [MAGHAIN[0] + FRONT[1] * u + FRONT[0] * n, MAGHAIN[1] - FRONT[0] * u + FRONT[1] * n];
  const at = (u: number, n: number, y: number): V3 => {
    const [x, z] = p(u, n);
    return [x, y, z];
  };
  const face = (a: P, b: P): Face => new Face(site, p(...a), p(...b));
  /** A path on the left half, or its mirror on the right, always from left to right for someone who looks at it. */
  const mirror = (s: number, path: Ring): Ring => (s < 0 ? path : path.map(([u, n]): P => [-u, n]).reverse());
  const run = (path: Ring, profile: P[], q: Paint): void => sweep(mesh, path.map(([u, n]) => p(u, n)), false, profile, q);

  const curve = (h: Arch, r: number, count = 20): P[] => range(count + 1).map((i): P => {
    const t = Math.PI * (1 - i / count);
    return [h.m + Math.cos(t) * r, h.spring + Math.sin(t) * r];
  });
  /** A stretch of wall round an arched opening, with the sides of the opening. */
  function holed(f: Face, u0: number, u1: number, y0: number, y1: number, h: Arch, depth: number): void {
    f.quad(u0, h.m - h.r, y0, y1, 0, WALL);
    f.quad(h.m + h.r, u1, y0, y1, 0, WALL);
    if (h.sill > y0) f.quad(h.m - h.r, h.m + h.r, y0, h.sill, 0, WALL);
    const top = curve(h, h.r);
    const line: P[] = [[h.m - h.r, h.sill], ...top, [h.m + h.r, h.sill]];
    for (let i = 0; i + 1 < top.length; i++) {
      const [a, b] = [top[i]!, top[i + 1]!];
      mesh.panel(f.at(...a, 0), f.at(...b, 0), f.at(b[0], y1, 0), f.at(a[0], y1, 0), WALL);
    }
    for (let i = 0; i + 1 < line.length; i++) {
      const [a, b] = [line[i]!, line[i + 1]!];
      mesh.panel(f.at(...a, -depth), f.at(...b, -depth), f.at(...b, 0), f.at(...a, 0), shade(WALL, a[0] === b[0] ? 0.86 : 0.78));
    }
  }
  /** A raised moulding round the top of an arch. */
  function moulding(f: Face, h: Arch, r0: number, r1: number, out: number, q = TRIM, from = 0): void {
    const [a, b] = [curve(h, r0), curve(h, r1)];
    for (let i = 0; i + 1 < a.length; i++) {
      details.panel(f.at(...a[i]!, from + out), f.at(...a[i + 1]!, from + out), f.at(...b[i + 1]!, from + out), f.at(...b[i]!, from + out), q);
      details.panel(f.at(...b[i]!, from + out), f.at(...b[i + 1]!, from + out), f.at(...b[i + 1]!, from), f.at(...b[i]!, from), shade(q, 0.9));
      details.panel(f.at(...a[i]!, from), f.at(...a[i + 1]!, from), f.at(...a[i + 1]!, from + out), f.at(...a[i]!, from + out), shade(q, 0.8));
    }
  }
  function halfDisc(f: Face, h: Arch, r: number, n: number, q: Paint): void {
    const top = curve(h, r);
    for (let i = 0; i + 1 < top.length; i++) f.triangle([h.m, h.spring], top[i + 1]!, top[i]!, n, q, details);
  }
  /** A thin strip along a line on a wall. */
  function strip(f: Face, line: P[], wide: number, n: number, q: Paint): void {
    for (let i = 0; i + 1 < line.length; i++) {
      const [a, b] = [line[i]!, line[i + 1]!];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const [dx, dy] = [((a[1] - b[1]) / l) * wide * 0.5, ((b[0] - a[0]) / l) * wide * 0.5];
      details.panel(f.at(a[0] - dx, a[1] - dy, n), f.at(b[0] - dx, b[1] - dy, n), f.at(b[0] + dx, b[1] + dy, n), f.at(a[0] + dx, a[1] + dy, n), q);
    }
  }
  function teeth(f: Face, u0: number, u1: number, y0: number, y1: number, n0: number, n1: number, q = TRIM, step = 0.2): void {
    const count = Math.max(1, Math.round((u1 - u0) / step));
    for (const i of range(count)) {
      const m = mix(u0, u1, (i + 0.5) / count);
      f.box(m - step * 0.28, m + step * 0.28, y0, y1, n0, n1, q, details);
    }
  }
  /** The leafy line on a parapet: a wave with a small flower on every crest. */
  function garland(f: Face, u0: number, u1: number, y: number): void {
    const waves = Math.max(1, Math.round((u1 - u0) / 0.56));
    const k = (u1 - u0) / waves;
    strip(f, range(waves * 8 + 1).map((i): P => [u0 + (i / 8) * k, y - Math.cos((i / 8) * Math.PI * 2) * 0.06]), 0.06, 0.03, TRIM);
    for (const i of range(waves)) f.disc(u0 + (i + 0.5) * k, y + 0.07, 0.09, 0.045, TRIM);
  }
  /** Two triangles woven into a star. */
  function star(f: Face, u: number, y: number, r: number, wide: number, n = 0): void {
    for (const way of [1, -1]) {
      const tip = (i: number, q: number): P => [u + Math.sin((i * 2 * Math.PI) / 3) * q, y + way * Math.cos((i * 2 * Math.PI) / 3) * q];
      for (const i of range(3)) {
        const [a, b, c, d] = [tip(i, r), tip(i + 1, r), tip(i + 1, r - wide * 2), tip(i, r - wide * 2)];
        const four = way > 0 ? [b, a, d, c] : [a, b, c, d];
        const o = n + (way > 0 ? 0.09 : 0.075);
        const [e, g, h, j] = four.map((q) => f.at(...q, o)) as [V3, V3, V3, V3];
        details.panel(e, g, h, j, WHITE);
        const [w, x, y1, z] = four.map((q) => f.at(...q, n)) as [V3, V3, V3, V3];
        details.panel(w, x, g, e, shade(WHITE, 0.86));
        details.panel(y1, z, j, h, shade(WHITE, 0.8));
      }
    }
  }
  /**
   * A shuttered window with `count` leaves. The panes are either a row of their own
   * above the shutters, or the upper part of each leaf.
   */
  function shutters(f: Face, u0: number, u1: number, y0: number, y1: number, count: number, light: number, row: boolean): void {
    const split = y1 - light;
    f.box(u0 - 0.07, u1 + 0.07, y0 - 0.06, y1 + 0.07, 0, 0.05, WHITE, mesh);
    if (row) f.box(u0 - 0.05, u1 + 0.05, split - 0.05, split + 0.02, 0, 0.09, WHITE, details);
    const wide = (u1 - u0) / count;
    for (const i of range(count)) {
      const [a, b] = [u0 + i * wide + 0.02, u0 + (i + 1) * wide - 0.02];
      f.box(a, b, y0, row ? split - 0.06 : y1, 0.05, 0.075, WHITE, details);
      const [c, d] = [a + wide * 0.13, b - wide * 0.13];
      f.quad(c, d, split + 0.06, y1 - 0.06, 0.08, PANE, details);
      f.quad((c + d) / 2 - 0.013, (c + d) / 2 + 0.013, split + 0.06, y1 - 0.06, 0.085, WHITE, details);
      const panes = row ? 2 : 3;
      for (const j of range(panes - 1)) {
        const y = mix(split + 0.06, y1 - 0.06, (j + 1) / panes);
        f.quad(c, d, y - 0.013, y + 0.013, 0.085, WHITE, details);
      }
      const slats = Math.round((split - 0.18 - y0) / 0.075);
      for (const j of range(slats)) {
        const y = mix(y0 + 0.1, split - 0.1, (j + 0.5) / slats);
        f.quad(c, d, y - 0.016, y + 0.016, 0.08, SLAT, details);
      }
    }
  }
  const buttons = (f: Face, us: number[], y = 8.5): void => us.forEach((u) => {
    f.disc(u, y, 0.075, 0.05, TRIM);
  });

  /** Mouldings of a pier, from the foot to the top: a capital on each floor. */
  const PIER: P[] = [
    [0.1, 0], [0.1, 3.72], [0.16, 3.75], [0.16, 3.84], [0.1, 3.87], [0.1, 3.99], [0.14, 4.02], [0.14, 4.17], [0.19, 4.2], [0.23, 4.36], [0.23, 4.45],
    [0.1, 4.48], [0.1, 5.47], [0.16, 5.5], [0.16, 5.58], [0.21, 5.6], [0.21, 5.68], [0.26, 5.7], [0.26, 5.8], [0.1, 5.83],
    [0.1, 8.24], [0.16, 8.27], [0.16, 8.36], [0.1, 8.39], [0.1, 8.71], [0.13, 8.74], [0.13, 8.89], [0.18, 8.92], [0.22, 9.05], [0.22, 9.12],
    [0.1, 9.15], [0.1, 9.58], [0.15, 9.62], [0.15, 9.76], [0.1, 9.8], [0.1, 10.34], [0.19, 10.39], [0.19, 10.54],
  ];
  /** A pier along `path`, whose first and last points lie inside the wall. */
  function pier(s: number, path: Ring, cap: [P, P]): void {
    const way = mirror(s, path);
    run(way, PIER, WALL);
    for (let i = 0; i + 1 < way.length; i++) {
      const f = face(way[i]!, way[i + 1]!);
      if (f.length < 0.4) continue;
      const l = f.length;
      teeth(f, 0, l, 4.05, 4.16, 0.14, 0.2);
      teeth(f, 0, l, 8.77, 8.88, 0.13, 0.19);
      // A small raised gable above the upper capital.
      for (const [a, b] of [[[0.02, 9.16], [l / 2, 9.46]], [[l / 2, 9.46], [l - 0.02, 9.16]]] as [P, P][]) f.rake(...a, ...b, 0.09, 0.1, 0.17, TRIM, details);
      f.disc(l / 2, 10.06, 0.08, 0.13, TRIM);
      strip(f, [[0.08, 9.98], [l / 2, 10.1], [l - 0.08, 9.98]], 0.045, 0.12, TRIM);
    }
    const [[u0, n0], [u1, n1]] = cap;
    const [m, k] = [p(s * -(u0 + u1) / 2, (n0 + n1) / 2), Math.abs(u1 - u0)];
    mesh.box(m[0], m[1], FRONT[1], -FRONT[0], k, Math.abs(n1 - n0), 10.3, 10.54, TRIM, TRIM, true);
  }

  /** The path of the whole front, from the back of one corner block round the porch to the other. */
  const outline: Ring = [
    [-WIDE, -DEEP], [-WIDE, 0], [-INNER, 0], [-INNER, -STEP], [-PORCH, -STEP], [-PORCH, OUT],
    [PORCH, OUT], [PORCH, -STEP], [INNER, -STEP], [INNER, 0], [WIDE, 0], [WIDE, -DEEP],
  ];

  function front(): void {
    outline.slice(0, -1).forEach((a, i) => {
      const b = outline[i + 1]!;
      const f = face(a, b);
      const porch = i >= 4 && i <= 6;
      f.quad(0, f.length, porch ? 5.4 : 0, TOP - 0.1, 0, WALL);
      if (f.length < 1) return;
      garland(f, 0.75, f.length - 0.75, 9.72);
      // Small teeth run round the porch and the outer sides of the corner blocks.
      if (porch || i === 0 || i === 10) {
        f.box(0, f.length, 9.27, 9.37, 0, 0.2, TRIM, mesh);
        f.box(0, f.length, 9.06, 9.12, 0, 0.06, TRIM, mesh);
        teeth(f, 0, f.length, 9.13, 9.27, 0, 0.13);
      }
    });
    run(outline, [[0, TOP - 0.14], [0.08, TOP - 0.1], [0.08, TOP], [-0.3, TOP], [-0.3, 9.85]], TRIM);
    run(outline, [[0, 9.18], [0.05, 9.19], [0.05, 9.25], [0, 9.26]], TRIM);
    run(outline, [[0, 8.7], [0.04, 8.71], [0.04, 8.76], [0, 8.77]], TRIM);
    run(outline, [[0, 6.32], [0.05, 6.33], [0.05, 6.39], [0.09, 6.41], [0.09, 6.48], [0, 6.49]], TRIM);
    run(outline, [[0, 5.5], [0.06, 5.51], [0.06, 5.59], [0.11, 5.61], [0.11, 5.69], [0.16, 5.71], [0.16, 5.8], [0, 5.83]], TRIM);

    for (const s of [-1, 1]) {
      const w = 0.7;
      pier(s, [[-WIDE + 0.15, -w], [-WIDE, -w], [-WIDE, 0], [-WIDE + w, 0], [-WIDE + w, -0.15]], [[-WIDE - 0.21, 0.21], [-WIDE + w + 0.19, -w - 0.19]]);
      pier(s, [[-INNER - w, -0.15], [-INNER - w, 0], [-INNER, 0], [-INNER, -STEP]], [[-INNER - w - 0.19, 0.21], [-INNER + 0.21, -0.45]]);
      pier(s, [[-WIDE + 0.15, -DEEP], [-WIDE, -DEEP], [-WIDE, -DEEP + 0.45], [-WIDE + 0.15, -DEEP + 0.45]], [[-WIDE - 0.21, -DEEP - 0.19], [-WIDE + 0.45, -DEEP + 0.64]]);
      pier(s, [[-PORCH + 0.15, OUT - 0.62], [-PORCH, OUT - 0.62], [-PORCH, OUT], [-PORCH + 0.6, OUT], [-PORCH + 0.6, OUT - 0.15]], [[-PORCH - 0.21, OUT + 0.21], [-PORCH + 0.79, OUT - 0.81]]);
      pier(s, [[-PORCH + 0.15, -STEP], [-PORCH, -STEP], [-PORCH, -STEP + 0.42], [-PORCH + 0.15, -STEP + 0.42]], [[-PORCH - 0.21, -STEP], [-PORCH + 0.45, -STEP + 0.61]]);

      // The corner block: a window over a door with a star between them.
      const f = s < 0 ? face([-WIDE, 0], [-INNER, 0]) : face([INNER, 0], [WIDE, 0]);
      const m = s < 0 ? WIDE - 8.17 : 8.17 - INNER;
      shutters(f, m - 0.53, m + 0.53, 6.56, 8.2, 2, 0.78, false);
      buttons(f, [m - 0.56, m, m + 0.56]);
      star(f, m, 5.0, 0.53, 0.07);
      strip(f, [[0.75, 4.44], [f.length - 0.75, 4.44]], 0.05, 0.02, TRIM);
      door(f, m);
      const side = s < 0 ? face([-WIDE, -DEEP], [-WIDE, 0]) : face([WIDE, 0], [WIDE, -DEEP]);
      const v = s < 0 ? DEEP - 2.42 : 2.42;
      shutters(side, v - 0.5, v + 0.5, 6.56, 8.2, 2, 0.78, false);
      buttons(side, [v - 0.52, v, v + 0.52]);
      shutters(side, v - 0.45, v + 0.45, 1.75, 3.88, 2, 0.55, true);
      // The wall between the corner block and the porch.
      const r = s < 0 ? face([-INNER, -STEP], [-PORCH, -STEP]) : face([PORCH, -STEP], [INNER, -STEP]);
      const mid = s < 0 ? INNER - 4.82 : 4.82 - PORCH;
      shutters(r, mid - 0.55, mid + 0.55, 6.52, 8.22, 2, 0.45, true);
      buttons(r, [mid - 0.56, mid, mid + 0.56]);
      for (const k of [-0.56, 0.56]) shutters(r, mid + k - 0.34, mid + k + 0.34, 1.75, 3.88, 1, 0.55, true);
      // The porch's side window, with six leaves.
      const g = s < 0 ? face([-PORCH, -STEP], [-PORCH, OUT]) : face([PORCH, OUT], [PORCH, -STEP]);
      const h = g.length / 2 + (s < 0 ? -0.05 : 0.05);
      shutters(g, h - 1.62, h + 1.62, 6.54, 8.28, 6, 0.48, true);
      buttons(g, range(6).map((i) => h - 1.5 + i * 0.6), 8.52);
      // Rainwater pipes with their boxes, one at each front corner of the porch and one behind it.
      for (const [u, n] of [[PORCH - 0.28, OUT + 0.2], [PORCH + 0.18, -STEP + 0.14]] as const) {
        const [x, z] = p(s * u, n);
        details.tube([[x, 0.1, z], [x, 9.5, z]], 0.055, 6, TRIM);
        details.turned(x, z, [[0.07, 9.45], [0.13, 9.55], [0.21, 9.7], [0.21, 9.86], [0.25, 9.88], [0.25, 9.96], [0.01, 9.97]], 6, TRIM);
      }
    }
    const f = face([-PORCH, OUT], [PORCH, OUT]);
    for (const k of [-1.84, 0, 1.84]) {
      shutters(f, PORCH + k - 0.55, PORCH + k + 0.55, 6.52, 8.28, 2, 0.45, true);
      buttons(f, [-0.57, 0, 0.57].map((d) => PORCH + k + d));
    }
    star(f, PORCH, 9.83, 0.42, 0.045, 0.03);
  }

  /** A door on three steps, under a flat hood on two brackets, with a fan light in the arch above. */
  function door(f: Face, m: number): void {
    const h: Arch = { m, r: 0.62, sill: 3.3, spring: 3.38 };
    moulding(f, h, 0.66, 0.74, 0.04);
    moulding(f, h, 0.74, 0.82, 0.07);
    moulding(f, h, 0.82, 0.92, 0.1);
    halfDisc(f, h, 0.66, 0.012, shade(WALL, 0.86));
    halfDisc(f, h, 0.46, 0.02, PANE);
    moulding(f, h, 0.42, 0.48, 0.02, WHITE, 0.02);
    for (const t of [0.25, 0.5, 0.75]) strip(f, [[m, 3.4], [m + Math.cos(t * Math.PI) * 0.44, 3.38 + Math.sin(t * Math.PI) * 0.44]], 0.035, 0.05, WHITE);
    f.box(m - 1.5, m + 1.5, 3.14, 3.28, 0, 0.92, TRIM, mesh);
    f.box(m - 0.9, m + 0.9, 0, 3.14, 0, 0.015, shade(WALL, 0.88), mesh);
    f.box(m - 0.68, m + 0.68, 0.6, 2.98, 0.015, 0.07, WHITE, mesh);
    for (const k of [-1, 1]) {
      const [a, b] = [m + Math.min(k * 0.58, k * 0.03), m + Math.max(k * 0.58, k * 0.03)];
      f.quad(a, b, 0.62, 2.9, 0.075, shade(WHITE, 0.95), details);
      for (const [y0, y1] of [[0.75, 1.35], [1.5, 1.85], [2.05, 2.75]] as const) strip(f, [[a + 0.1, y0], [b - 0.1, y0], [b - 0.1, y1], [a + 0.1, y1], [a + 0.1, y0]], 0.035, 0.085, SLAT);
      // A fluted bracket that curls back to the wall.
      const u = m + k * 1.1;
      const line: P[] = [[0.72, 3.14], [0.7, 2.9], [0.5, 2.6], [0.28, 2.3], [0.2, 1.95], [0.24, 1.75], [0, 1.7]];
      for (let i = 0; i + 1 < line.length; i++) {
        const [[n0, y0], [n1, y1]] = [line[i]!, line[i + 1]!];
        mesh.panel(f.at(u - 0.17, y1, n1), f.at(u + 0.17, y1, n1), f.at(u + 0.17, y0, n0), f.at(u - 0.17, y0, n0), TRIM);
        mesh.panel(f.at(u - 0.17, y1, 0), f.at(u - 0.17, y1, n1), f.at(u - 0.17, y0, n0), f.at(u - 0.17, y0, 0), shade(TRIM, 0.9));
        mesh.panel(f.at(u + 0.17, y1, n1), f.at(u + 0.17, y1, 0), f.at(u + 0.17, y0, 0), f.at(u + 0.17, y0, n0), shade(TRIM, 0.9));
      }
      f.box(u - 0.2, u + 0.2, 0, 0.75, 0, 0.62, WALL, mesh);
      f.box(u - 0.24, u + 0.24, 0.75, 0.83, 0, 0.66, TRIM, mesh);
    }
    for (const i of range(4)) f.box(m - 0.86, m + 0.86, i * 0.15, (i + 1) * 0.15, 0, 1.1 - i * 0.27, STONE, mesh);
  }

  /** The porch below its room: three glazed arches in front, and an open arch on each side. */
  function porch(): void {
    const f = face([-PORCH, OUT], [PORCH, OUT]);
    for (const i of range(3)) {
      const h: Arch = { m: PORCH + (i - 1) * 1.88, r: 0.66, sill: 0.75, spring: 3.02 };
      holed(f, i ? h.m - 0.94 : 0, i < 2 ? h.m + 0.94 : 2 * PORCH, 0, 5.4, h, 0.3);
      moulding(f, h, 0.66, 0.74, 0.03);
      moulding(f, h, 0.74, 0.83, 0.07);
      moulding(f, h, 0.83, 0.94, 0.11);
      f.box(h.m - 0.1, h.m + 0.1, 3.72, 4.2, 0, 0.17, TRIM, mesh);
      f.box(h.m - 0.7, h.m + 0.7, 0.66, 0.75, 0, 0.1, TRIM, mesh);
      for (const [n, q] of [[-0.24, 1], [-0.26, -1]] as const) {
        const g = q > 0 ? f : face([PORCH, OUT], [-PORCH, OUT]);
        const m = q > 0 ? h.m : 2 * PORCH - h.m;
        const k = q > 0 ? n : -n;
        g.quad(m - 0.66, m + 0.66, h.sill, h.spring, k, PANE);
        halfDisc(g, { ...h, m }, 0.66, k, BLUE);
      }
      // Glazing bars, with curved ones round a flower at the top.
      const bar = (line: P[], wide = 0.04): void => strip(f, line, wide, -0.215, WHITE);
      for (const u of [-0.62, -0.31, 0, 0.31, 0.62]) bar([[h.m + u, h.sill], [h.m + u, h.spring]]);
      for (const y of [0.78, 1.3, 1.85, 2.4, 2.98]) bar([[h.m - 0.66, y], [h.m + 0.66, y]]);
      bar(curve(h, 0.63), 0.05);
      f.disc(h.m, h.spring + 0.3, 0.13, -0.21, shade(BLUE, 1.5));
      for (const k of [-1, 1]) {
        bar(range(9).map((j): P => [h.m + k * (0.31 - Math.sin((j / 8) * Math.PI) * 0.17), h.spring + (j / 8) * 0.55]));
        bar(range(7).map((j): P => [h.m + k * mix(0, 0.6, j / 6), h.spring + 0.16 * Math.sin((j / 6) * Math.PI)]));
      }
    }
    // Capitals between the arches, where they spring.
    for (const u of [PORCH - 0.94, PORCH + 0.94, PORCH - 2.68, PORCH + 2.68]) {
      const w = Math.abs(u - PORCH) > 2 ? 0.14 : 0.28;
      f.box(u - w - 0.03, u + w + 0.03, 2.72, 2.84, -0.2, 0.17, TRIM, mesh);
      f.box(u - w, u + w, 2.6, 2.72, -0.2, 0.12, TRIM, mesh);
      f.box(u - w, u + w, 2.3, 2.37, -0.2, 0.08, TRIM, mesh);
    }
    for (const s of [-1, 1]) {
      const g = s < 0 ? face([-PORCH, -STEP], [-PORCH, OUT]) : face([PORCH, OUT], [PORCH, -STEP]);
      const h: Arch = { m: s < 0 ? 2.13 + STEP : OUT - 2.13, r: 1.25, sill: 0, spring: 2.55 };
      holed(g, 0, g.length, 0, 5.4, h, 0.38);
      moulding(g, h, 1.25, 1.34, 0.03);
      moulding(g, h, 1.34, 1.43, 0.07);
      moulding(g, h, 1.43, 1.54, 0.11);
      g.box(h.m - 0.12, h.m + 0.12, 3.82, 4.34, 0, 0.17, TRIM, mesh);
      for (const k of [-1, 1]) {
        const [a, b] = [h.m + k * 1.21, h.m + k * 1.56].sort((x, y) => x - y) as [number, number];
        g.box(a, b, 2.42, 2.55, -0.38, 0.17, TRIM, mesh);
        g.box(a, b, 2.3, 2.42, -0.38, 0.12, TRIM, mesh);
        g.box(a, b, 2.02, 2.09, -0.38, 0.08, TRIM, mesh);
      }
      strip(g, [[0.5, 4.44], [g.length - 0.7, 4.44]], 0.05, 0.02, TRIM);
      // Steps up to the porch, inside the arch.
      for (const i of range(4)) g.box(h.m - 1.25, h.m + 1.25, 0, 0.15 * (i + 1), -2, 0.28 - i * 0.28, STONE, mesh);
    }
    strip(f, [[0.7, 4.44], [2 * PORCH - 0.7, 4.44]], 0.05, 0.02, TRIM);

    // Inside: a marble floor, a ceiling, and three wooden doors to the hall.
    const room: Ring = [[-PORCH, -STEP], [-PORCH, OUT], [PORCH, OUT], [PORCH, -STEP]];
    mesh.floor(room.map(([u, n]) => p(u, n)), 0.6, STONE);
    mesh.floor(room.map(([u, n]) => p(u, n)), 4.7, shade(WHITE, 0.72), [], true);
    const w = face([-PORCH, -STEP], [PORCH, -STEP]);
    w.quad(0, w.length, 0, 4.72, 0, shade(WALL, 0.86));
    for (const k of [-1.9, 0, 1.9]) {
      w.box(PORCH + k - 0.62, PORCH + k + 0.62, 0.6, 3.2, 0, 0.06, WOOD, mesh);
      for (const q of [-0.21, 0.21]) for (const [y0, y1] of [[0.8, 1.6], [1.75, 2.9]] as const) strip(w, [[PORCH + k + q - 0.17, y0], [PORCH + k + q + 0.17, y0], [PORCH + k + q + 0.17, y1], [PORCH + k + q - 0.17, y1], [PORCH + k + q - 0.17, y0]], 0.03, 0.07, shade(WOOD, 1.4));
      w.quad(PORCH + k - 0.008, PORCH + k + 0.008, 0.6, 3.2, 0.07, shade(WOOD, 0.5), details);
    }
  }

  /** The tiled roofs behind the parapet: one over the porch and the middle, and a small one on each corner. */
  function lowRoofs(): void {
    const plain = shade({ ...TILES, facade: 'plain' }, 0.9);
    const dir = (a: P, b: P): P => {
      const [q, w] = [p(...a), p(...b)];
      return [w[0] - q[0], w[1] - q[1]];
    };
    /** A slope between two points of an eave and one or two points above it. */
    const side = (a: P, b: P, low: number, high: number, ...top: P[]): void =>
      slope(mesh, [at(...a, low), at(...b, low), ...top.map((q) => at(...q, high))], dir(a, b), TILES);
    const cap = (a: V3, b: V3): void => mesh.tube([a, b], 0.09, 6, plain);
    const [low, high] = [9.95, 12.1];
    const [w, back, near] = [PORCH - 0.25, -DEEP, -STEP - 0.28];
    // The middle, with a ridge along the front, and the porch, with a ridge that runs forward from it.
    side([-INNER, near], [INNER, near], low, high, [2.6, -3.6], [-2.6, -3.6]);
    side([-INNER, back], [-INNER, near], low, high, [-2.6, -3.6], [-2.6, back]);
    side([INNER, near], [INNER, back], low, high, [2.6, back], [2.6, -3.6]);
    mesh.panel(at(-2.6, -3.6, high), at(2.6, -3.6, high), at(2.6, back, high), at(-2.6, back, high), plain);
    side([-w, OUT - 0.28], [w, OUT - 0.28], low, high, [0, 0.4]);
    side([-w, -3.6], [-w, OUT - 0.28], low, high, [0, 0.4], [0, -3.6]);
    side([w, OUT - 0.28], [w, -3.6], low, high, [0, -3.6], [0, 0.4]);
    cap(at(-2.6, -3.6, high), at(2.6, -3.6, high));
    cap(at(0, -3.6, high), at(0, 0.4, high));
    for (const s of [-1, 1]) {
      cap(at(s * w, OUT - 0.28, low), at(0, 0.4, high));
      cap(at(s * INNER, near, low), at(s * 2.6, -3.6, high));
      const box: Ring = [[INNER + 0.05, -0.28], [WIDE - 0.28, -0.28], [WIDE - 0.28, back], [INNER + 0.05, back]];
      const corners = mirror(-s, box.map(([u, n]): P => [u, n]));
      const tip: P = [s * 8.2, -1.95];
      corners.forEach((a, i) => {
        side(a, corners[(i + 1) % 4]!, low, 11.1, tip);
        cap(at(...a, low), at(...tip, 11.1));
      });
    }
  }

  /** A gable: a coping on small teeth, and on the front a fan of grooves round a half-round window. */
  function gable(way: 1 | -1): void {
    const n = way > 0 ? -DEEP : -BACK;
    const reach = WIDE;
    const f = way > 0 ? face([-reach, n], [reach, n]) : face([reach, n], [-reach, n]);
    const foot = RIDGE - PITCH * reach;
    const q = way > 0 ? PINK : WALL;
    f.quad(0, 2 * reach, way > 0 ? 9 : 0, foot - 0.1, 0, q);
    f.triangle([0, foot - 0.1], [2 * reach, foot - 0.1], [reach, RIDGE - 0.1], 0, q, mesh);
    for (const k of [-1, 1]) {
      const bar = (drop: number, thick: number, n0: number, out: number, paintHere: Paint): void => {
        const [low, high]: [P, P] = [[reach + k * (reach + 0.3), foot - 0.3 * PITCH - drop], [reach, RIDGE - drop]];
        const [a, b] = k < 0 ? [low, high] : [high, low];
        f.rake(a[0], a[1], b[0], b[1], thick, n0, out, paintHere, mesh);
      };
      bar(0, 0.14, -0.35, 0.3, WHITE);
      bar(0.14, 0.1, 0, 0.22, PINK);
      if (way < 0) continue;
      bar(0.4, 0.09, 0, 0.09, PINK);
      for (const i of range(29)) {
        const d = 0.2 + i * 0.35;
        const y = RIDGE - d * PITCH - 0.26;
        const u = reach + k * d;
        f.box(u - 0.09, u + 0.09, y - 0.15, y + 0.02, 0, 0.17, TRIM, details);
      }
    }
    if (way < 0) return;
    const h: Arch = { m: reach, r: 0.95, sill: 12, spring: 12.02 };
    halfDisc(f, h, 0.93, 0.02, PANE);
    moulding(f, h, 0.9, 1.0, 0.05, WHITE);
    moulding(f, h, 1.0, 1.1, 0.03, PINK);
    for (const u of [-0.6, -0.3, 0, 0.3, 0.6]) strip(f, [[reach + u, 12.02], [reach + u, 12.02 + Math.sqrt(0.9 ** 2 - u * u)]], 0.035, 0.035, WHITE);
    for (const y of [12.32, 12.62]) strip(f, [[reach - Math.sqrt(0.9 ** 2 - (y - 12.02) ** 2), y], [reach + Math.sqrt(0.9 ** 2 - (y - 12.02) ** 2), y]], 0.035, 0.035, WHITE);
    const under = (d: number): number => RIDGE - PITCH * Math.abs(d) - 0.5;
    const ray = (t: number): P => [Math.cos(t), Math.sin(t)];
    const groove = (line: P[]): void => strip(f, line, 0.035, 0.012, GROOVE);
    // Seven grooves fan up to the coping.
    for (const i of range(7)) {
      const [c, d] = ray(((60 + i * 10) * Math.PI) / 180);
      let r = 1.1;
      while (12.02 + d * r < under(c * r) && r < 4) r += 0.02;
      groove([[reach + c * 1.12, 12.02 + d * 1.12], [reach + c * r, 12.02 + d * r]]);
    }
    // Five on each side start level from the coping and turn down to the window.
    for (const k of [-1, 1]) for (const [y, t] of [[14.05, 52], [13.55, 43], [13.08, 33], [12.62, 22], [12.2, 9]] as const) {
      const [c, d] = ray((t * Math.PI) / 180);
      const end = (RIDGE - 0.5 - y) / PITCH;
      const r = (y - 12.02) / d;
      groove(k < 0 ? [[reach - end, y], [reach - c * r, y], [reach - c * 1.12, 12.02 + d * 1.12]] : [[reach + c * 1.12, 12.02 + d * 1.12], [reach + c * r, y], [reach + end, y]]);
    }
  }

  /** The hall: two floors of wide windows on each side, under a deep eave on brackets. */
  function hall(): void {
    for (const s of [-1, 1]) {
      const [a, b]: [P, P] = s < 0 ? [[-WIDE, -BACK], [-WIDE, -DEEP]] : [[WIDE, -DEEP], [WIDE, -BACK]];
      const f = face(a, b);
      const l = f.length;
      const u = (n: number): number => (s < 0 ? BACK + n : -DEEP - n);
      f.quad(0, l, 0, 9.6, 0, WALL);
      run([a, b], [[0, 5.5], [0.06, 5.51], [0.06, 5.59], [0.11, 5.61], [0.11, 5.69], [0.16, 5.71], [0.16, 5.8], [0, 5.83]], TRIM);
      f.box(0, l, 0.92, 1.0, 0, 0.09, TRIM, mesh);
      for (const n of BAYS) {
        const m = u(n);
        shutters(f, m - 1.42, m + 1.42, 6.6, 8.24, 4, 0.8, false);
        shutters(f, m - 1.42, m + 1.42, 2.15, 4.32, 4, 0.95, false);
        f.box(m - 2.05, m + 2.05, 6.34, 6.42, 0, 0.08, TRIM, mesh);
      }
      for (const n of [-10.35, -15.65, -20.6, -BACK + 0.36]) {
        const [m, w] = [u(n), 0.36];
        f.box(m - w, m + w, 0, 5.5, 0, 0.1, WALL, mesh);
        f.box(m - w - 0.06, m + w + 0.06, 5.5, 5.82, 0, 0.24, TRIM, mesh);
        f.box(m - w, m + w, 5.82, 9.0, 0, 0.1, WALL, mesh);
        f.box(m - w - 0.06, m + w + 0.06, 3.74, 3.83, 0, 0.16, TRIM, details);
        f.box(m - w - 0.02, m + w + 0.02, 4.02, 4.18, 0, 0.14, TRIM, mesh);
        teeth(f, m - w, m + w, 4.05, 4.16, 0.14, 0.2);
        f.box(m - w - 0.16, m + w + 0.16, 4.2, 4.45, 0, 0.28, TRIM, mesh);
        if (n < -25) continue;
        const [x, z] = f.xz(m, 0.17);
details.tube([[x, 0.1, z], [x, 8.9, z], f.at(m, 9.35, 0.62)], 0.055, 6, TRIM);
      }
      // The eave: a boxed gutter on curved brackets.
      f.box(0, l + (s < 0 ? 0 : 0.2), 9.3, 9.44, 0, 0.68, TRIM, mesh);
      f.box(0, l, 9.04, 9.12, 0, 0.07, TRIM, mesh);
      f.box(-0.05, l + 0.05, 9.4, 9.54, 0.62, 0.8, GUTTER, mesh);
      const count = 26;
      const bracket: P[] = [[0.6, 9.3], [0.58, 9.14], [0.44, 9.04], [0.38, 8.82], [0.16, 8.7], [0, 8.5]];
      for (const i of range(count)) {
        const m = ((i + 0.5) / count) * l;
        const [c, d] = [m - 0.17, m + 0.17];
        for (let j = 0; j + 1 < bracket.length; j++) {
          const [[n0, y0], [n1, y1]] = [bracket[j]!, bracket[j + 1]!];
          mesh.panel(f.at(c, y1, n1), f.at(d, y1, n1), f.at(d, y0, n0), f.at(c, y0, n0), TRIM);
          mesh.panel(f.at(c, y1, 0), f.at(c, y1, n1), f.at(c, y0, n0), f.at(c, y0, 0), shade(TRIM, 0.88));
          mesh.panel(f.at(d, y1, n1), f.at(d, y1, 0), f.at(d, y0, 0), f.at(d, y0, n0), shade(TRIM, 0.88));
        }
      }
      // The long roof, just below the copings of the two gables.
      const [e, low] = [WIDE + 0.74, RIDGE - 0.2 - PITCH * (WIDE + 0.74)];
      const [n0, n1] = [-BACK + 0.02, -DEEP - 0.02];
      slope(mesh, s < 0 ? [at(-e, n0, low), at(-e, n1, low), at(0, n1, RIDGE - 0.2), at(0, n0, RIDGE - 0.2)] : [at(e, n1, low), at(e, n0, low), at(0, n0, RIDGE - 0.2), at(0, n1, RIDGE - 0.2)], s < 0 ? FRONT : [-FRONT[0], -FRONT[1]], TILES);
    }
    mesh.tube([at(0, -DEEP - 0.3, RIDGE - 0.16), at(0, -BACK + 0.3, RIDGE - 0.16)], 0.12, 6, shade({ ...TILES, facade: 'plain' }, 0.9));
  }

  front();
  porch();
  lowRoofs();
  hall();
  gable(1);
  gable(-1);
}
