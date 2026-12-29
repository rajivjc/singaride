/**
 * Chesed-El Synagogue, 2 Oxley Rise (1905): two square towers, a porch with splayed
 * sides between them, a nave with a gable, and aisles with seven bays.
 *
 * Sizes were measured from seven openly licensed photographs, with the plan from
 * OpenStreetMap: good to about 0.3 m. The photographs show the front, both towers
 * and the south side. The north side repeats the south one. The back wall, the
 * small wing behind it and what lies inside the arcades are plain, because no
 * photograph shows them. The Hebrew name over the porch is left out.
 */
import type { Site } from '../buildings/generic.ts';
import { Face, shade, slope, sweep } from '../buildings/landmarks/civic-district/face.ts';
import { paint } from '../buildings/landmarks/kit.ts';
import type { Paint, V3 } from '../buildings/mesh.ts';
import type { P, Ring } from '../buildings/shape.ts';
import { mix, range } from './bars.ts';

/** The middle of the building on its tile, where the map has it, and the way its front looks. */
export const CHESED: P = [105.151, 162.683];
const FRONT: P = [0.99953, -0.03061];
const ORIGIN: P = [CHESED[0] + 15.9, CHESED[1] - 0.287];

const WALL = paint('#e9e3d6');
const TAN = paint('#dcc6a4');
const BRACKET = paint('#dccfb8');
const PINK = paint('#e8c8b6');
const ROSE = paint('#e6b896');
const LEAD = paint('#79818a');
const TILES = paint('#b65f42', 'tiles');
const GRANITE = paint('#93969d');
const WHITE = paint('#f3f1ec');
const GLASS = paint('#4c5560', 'punched');
const DOOR = paint('#dedbd4');
const DARK = paint('#4b4a48');
const IRON = paint('#d5d8da');

/** Half the width of the front, the inner edge of the towers, and how deep a tower is. */
const WIDE = 10.96;
const INNER = 6.26;
const DEEP = 4.98;
/** Piers of the towers, on the front and on the side. */
const PIER = 1.34;
/** Where the aisles end, and the bays between the towers and that. */
const BACK = 27.4;
const BAYS = 7;
/** Corners of the porch. */
const PORCH: Ring = [[-INNER, 0], [-2.4, 4.1], [2.4, 4.1], [INNER, 0]];
/** Top of the main cornice, which runs round the whole building. */
const MAIN = 9.17;
const NAVE = { front: 4.6, back: 26.2, eave: 12.6, reach: 7.1, ridge: 16.5 };

interface Hole {
  m: number;
  r: number;
  sill: number;
  spring: number;
}

export function chesedEl(site: Site): void {
  const { mesh, details } = site;
  const p = (u: number, n: number): P => [ORIGIN[0] + FRONT[1] * u + FRONT[0] * n, ORIGIN[1] - FRONT[0] * u + FRONT[1] * n];
  const at = (u: number, n: number, y: number): V3 => {
    const [x, z] = p(u, n);
    return [x, y, z];
  };
  const face = (a: P, b: P): Face => new Face(site, p(...a), p(...b));
  /** A path on the left half, or its mirror on the right, always from left to right for someone who looks at it. */
  const mirror = (s: number, path: Ring): Ring => (s < 0 ? path : path.map(([u, n]): P => [-u, n]).reverse());
  const run = (path: Ring, profile: P[], paintHere: Paint, closed = false): void => sweep(mesh, path.map(([u, n]) => p(u, n)), closed, profile, paintHere);

  /** Corners of an arch from left to right, starting and ending at its foot. */
  const arc = (h: Hole, r = h.r, count = 16): P[] => range(count + 1).map((i): P => {
    const t = Math.PI * (1 - i / count);
    return [h.m + Math.cos(t) * r, h.spring + Math.sin(t) * r];
  });
  const outline = (h: Hole, r: number, count = 16): P[] => [[h.m - r, h.sill], ...arc(h, r, count), [h.m + r, h.sill]];

  /** A stretch of wall round one arched hole, and the sides of the hole. */
  function holed(f: Face, u0: number, u1: number, y0: number, y1: number, h: Hole, n: number, depth: number, wall: Paint, floor = true): void {
    f.quad(u0, h.m - h.r, y0, y1, n, wall);
    f.quad(h.m + h.r, u1, y0, y1, n, wall);
    f.quad(h.m - h.r, h.m + h.r, y0, h.sill, n, wall);
    const top = arc(h);
    for (let i = 0; i + 1 < top.length; i++) {
      const [a, b] = [top[i]!, top[i + 1]!];
      mesh.panel(f.at(...a, n), f.at(...b, n), f.at(b[0], y1, n), f.at(a[0], y1, n), wall);
    }
    reveal(f, h, h.r, n, depth, wall, floor);
  }
  function reveal(f: Face, h: Hole, r: number, n: number, depth: number, wall: Paint, floor = true): void {
    const line = outline(h, r);
    for (let i = 0; i + 1 < line.length; i++) {
      const [a, b] = [line[i]!, line[i + 1]!];
      mesh.panel(f.at(...a, n - depth), f.at(...b, n - depth), f.at(...b, n), f.at(...a, n), shade(wall, a[0] === b[0] ? 0.86 : 0.78));
    }
    if (floor) mesh.panel(f.at(h.m - r, h.sill, n), f.at(h.m + r, h.sill, n), f.at(h.m + r, h.sill, n - depth), f.at(h.m - r, h.sill, n - depth), wall);
  }
  /** A flat ring round an arch, standing `out` from the wall at `n`. With `feet` it runs down to the sill. */
  function ring(f: Face, h: Hole, r0: number, r1: number, n: number, out: number, q: Paint, feet = false, into = details): void {
    const [a, b] = [r0, r1].map((r) => (feet ? outline(h, r) : arc(h, r))) as [P[], P[]];
    for (let i = 0; i + 1 < a.length; i++) {
      into.panel(f.at(...a[i]!, n + out), f.at(...a[i + 1]!, n + out), f.at(...b[i + 1]!, n + out), f.at(...b[i]!, n + out), q);
      if (out < 0.02) continue;
      into.panel(f.at(...b[i]!, n + out), f.at(...b[i + 1]!, n + out), f.at(...b[i + 1]!, n), f.at(...b[i]!, n), shade(q, 0.9));
      into.panel(f.at(...a[i]!, n), f.at(...a[i + 1]!, n), f.at(...a[i + 1]!, n + out), f.at(...a[i]!, n + out), shade(q, 0.8));
    }
  }
  /** Fills an arched hole with one flat surface. */
  function fill(f: Face, h: Hole, n: number, q: Paint, r = h.r): void {
    f.quad(h.m - r, h.m + r, h.sill, h.spring, n, q);
    const top = arc(h, r);
    for (let i = 0; i + 1 < top.length; i++) f.triangle([h.m, h.spring], top[i + 1]!, top[i]!, n, q);
  }
  /** A thin strip along a line on a wall. */
  function strip(f: Face, line: P[], wide: number, n: number, q: Paint, into = details): void {
    for (let i = 0; i + 1 < line.length; i++) {
      const [a, b] = [line[i]!, line[i + 1]!];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const [dx, dy] = [((a[1] - b[1]) / l) * wide * 0.5, ((b[0] - a[0]) / l) * wide * 0.5];
      into.panel(f.at(a[0] - dx, a[1] - dy, n), f.at(b[0] - dx, b[1] - dy, n), f.at(b[0] + dx, b[1] + dy, n), f.at(a[0] + dx, a[1] + dy, n), q);
    }
  }
  const frame = (f: Face, u0: number, u1: number, y0: number, y1: number, n: number, wide: number, q: Paint): void =>
    strip(f, [[u0, y0], [u1, y0], [u1, y1], [u0, y1], [u0, y0]], wide, n, q);
  /** A leafy scroll: a wave with a curl in each hollow. */
  function scroll(f: Face, u0: number, u1: number, y: number, tall: number, n: number): void {
    const waves = Math.max(1, Math.round((u1 - u0) / (tall * 2.6)));
    const k = (u1 - u0) / waves;
    strip(f, range(waves * 8 + 1).map((i): P => [u0 + (i / 8) * k, y + Math.sin((i / 8) * Math.PI * 2) * tall * 0.3]), tall * 0.17, n, TAN);
    for (const i of range(waves * 2)) {
      const [m, way] = [u0 + (i / 2 + 0.27) * k, i % 2 ? 1 : -1];
      strip(f, range(6).map((j): P => {
        const [t, r] = [(j / 5) * 4.6, tall * mix(0.34, 0.1, j / 5)];
        return [m + Math.cos(t) * r, y + way * (tall * 0.06 - Math.sin(t) * r * 0.8)];
      }), tall * 0.16, n + 0.004, TAN);
    }
  }
  /** Small blocks in a row. */
  function blocks(f: Face, u0: number, u1: number, step: number, wide: number, y0: number, y1: number, n0: number, n1: number, q: Paint): void {
    const count = Math.max(1, Math.round((u1 - u0) / step));
    for (const i of range(count)) {
      const m = u0 + ((i + 0.5) / count) * (u1 - u0);
      f.box(m - wide / 2, m + wide / 2, y0, y1, n0, n1, q, details);
    }
  }
  /** Bars across a window: panes across and up. */
  function bars(f: Face, u0: number, u1: number, y0: number, y1: number, n: number, across: number, up: number, wide = 0.035): void {
    frame(f, u0 + wide, u1 - wide, y0 + wide, y1 - wide, n, wide * 2, WHITE);
    for (const i of range(across - 1)) f.quad(mix(u0, u1, (i + 1) / across) - wide / 2, mix(u0, u1, (i + 1) / across) + wide / 2, y0, y1, n, WHITE, details);
    for (const i of range(up - 1)) f.quad(u0, u1, mix(y0, y1, (i + 1) / up) - wide / 2, mix(y0, y1, (i + 1) / up) + wide / 2, n, WHITE, details);
  }

  /** The main cornice: a step, small teeth, brackets and a wide lip. */
  const main = (out: number, top = MAIN, k = 1): P[] => [
    [0, top - 0.6 * k], [0.07, top - 0.57 * k], [0.07, top - 0.48 * k], [0.1, top - 0.34 * k], [0.14, top - 0.33 * k], [0.14, top - 0.2 * k],
    [out * 0.86, top - 0.18 * k], [out * 0.86, top - 0.1 * k], [out, top - 0.03 * k], [out, top], [-0.2, top + 0.04],
  ];
  function teeth(f: Face, u0: number, u1: number, out: number, top = MAIN, q = BRACKET, from = 0): void {
    blocks(f, u0, u1, 0.115, 0.06, top - 0.47, top - 0.38, from + 0.07, from + 0.115, WALL);
    blocks(f, u0, u1, 0.42, 0.16, top - 0.29, top - 0.185, from + 0.14, from + out * 0.76, q);
  }

  /** One pier of a tower: ten rough and cut blocks by turns, under a cornice of its own. */
  function pier(f: Face, u0: number, u1: number): void {
    const [low, step] = [1.75, 0.56];
    f.quad(u0, u1, low, MAIN - 0.6, 0, shade(WALL, 0.93));
    for (const i of range(10)) {
      const [y0, y1] = [low + i * step + 0.035, low + (i + 1) * step - 0.035];
      f.box(u0, u1, y0, y1, 0, 0.06, WALL, mesh);
      const [a, b, c, d] = [u0 + 0.13, u1 - 0.13, y0 + 0.07, y1 - 0.07];
      if (i % 2) rough(f, a, b, c, d, 0.06, i);
      else cut(f, a, b, c, d, 0.06);
    }
    scroll(f, u0 + 0.06, u1 - 0.06, 7.67, 0.2, 0.012);
  }
  /** A face with worm-like hollows, as an uneven sheet. */
  function rough(f: Face, u0: number, u1: number, y0: number, y1: number, n: number, seed: number): void {
    const [a, b] = [24, 9];
    const chance = (i: number, j: number): number => {
      const v = Math.sin(i * 12.99 + j * 78.23 + seed * 37.7 + u0) * 43758.55;
      return v - Math.floor(v);
    };
    const rows = range(b + 1).map((j) => range(a + 1).map((i): V3 =>
      f.at(mix(u0, u1, i / a), mix(y0, y1, j / b), n + (i % a && j % b ? 0.008 + chance(i, j) * 0.035 : 0.002))));
    // Each small face keeps its own light, or the hollows would look smooth.
    for (const j of range(b)) for (const i of range(a)) details.panel(rows[j]![i]!, rows[j]![i + 1]!, rows[j + 1]![i + 1]!, rows[j + 1]![i]!, shade(WALL, 0.9 + chance(i + 31, j) * 0.1));
  }
  /** A block cut to a flat ridge. */
  function cut(f: Face, u0: number, u1: number, y0: number, y1: number, n: number): void {
    const [d, k] = [0.075, 0.13];
    const [low, high] = [[[u0, y0], [u1, y0], [u1, y1], [u0, y1]], [[u0 + k * 1.4, y0 + k], [u1 - k * 1.4, y0 + k], [u1 - k * 1.4, y1 - k], [u0 + k * 1.4, y1 - k]]] as P[][];
    for (const i of range(4)) {
      const j = (i + 1) % 4;
      details.panel(f.at(...low![i]!, n), f.at(...low![j]!, n), f.at(...high![j]!, n + d), f.at(...high![i]!, n + d), shade(WALL, [0.84, 0.95, 1.04, 0.95][i]!));
    }
    f.quad(high![0]![0], high![1]![0], high![0]![1], high![2]![1], n + d, WALL, details);
  }

  /** What stands between the two piers of a tower's face. */
  function middle(f: Face, u0: number, u1: number, front: boolean): void {
    const [m, back] = [(u0 + u1) / 2, -0.2];
    for (const [u, k] of [[u0, 1], [u1, -1]] as const) {
      const ends = [f.at(u, 1.2, 0), f.at(u, 1.2, back), f.at(u, MAIN, back), f.at(u, MAIN, 0)] as [V3, V3, V3, V3];
      mesh.panel(...(k > 0 ? ends : [ends[1], ends[0], ends[3], ends[2]] as typeof ends), shade(WALL, 0.88));
    }
    // The lower arch: a door on the front, a tall shuttered window on the side.
    const door: Hole = { m, r: 0.74, sill: front ? 1.25 : 1.98, spring: 3.42 };
    holed(f, u0, u1, 1.2, 4.72, door, back, 0.34, WALL);
    ring(f, door, 0.74, 0.8, back, 0.06, TAN);
    ring(f, door, 0.8, 0.9, back, 0.035, WALL);
    ring(f, door, 0.9, 1.0, back, 0.09, WALL);
    for (const k of [-1, 1]) {
      const [a, b] = [m + k * 0.7, m + k * (u1 - m - 0.01)].sort((x, y) => x - y) as [number, number];
      f.box(a, b, 3.32, 3.42, back, back + 0.12, TAN, details);
      f.box(a, b, 3.12, 3.17, back, back + 0.06, TAN, details);
    }
    const n = back - 0.34;
    fill(f, door, n, DOOR);
    for (const k of [-1, 1]) {
      const [a, b] = [m + Math.min(0, k * 0.7), m + Math.max(0, k * 0.7)];
      const [low, high] = [door.sill, door.spring];
      for (const [y0, y1] of (front ? [[0.04, 0.33], [0.36, 0.64], [0.67, 0.96]] : [[0.05, 0.48], [0.53, 0.95]]) as P[]) frame(f, a + 0.12, b - 0.1, mix(low, high, y0), mix(low, high, y1), n + 0.03, 0.045, shade(DOOR, 0.86));
    }
    f.quad(m - 0.012, m + 0.012, door.sill, door.spring, n + 0.035, DARK, details);
    fill(f, { ...door, sill: door.spring + 0.06, spring: door.spring + 0.07 }, n + 0.02, shade(DARK, 1.35), 0.6);
    for (const i of range(6)) {
      const y = door.spring + 0.1 + i * 0.1;
      const reach = Math.sqrt(Math.max(0, 0.62 ** 2 - (y - door.spring) ** 2));
      f.quad(m - reach, m + reach, y, y + 0.05, n + 0.05, WHITE, details);
    }
    for (const u of [-0.22, 0.22]) f.quad(m + u - 0.03, m + u + 0.03, door.spring, door.spring + 0.62, n + 0.06, WHITE, details);
    f.quad(m - 0.74, m + 0.74, door.spring - 0.03, door.spring + 0.05, n + 0.06, WHITE, details);
    if (!front) {
      f.box(u0, u1, 1.9, 1.98, back, back + 0.2, WALL, mesh);
      scroll(f, u0 + 0.1, u1 - 0.1, 1.78, 0.2, back + 0.02);
      for (const k of [-1, 1]) for (const [y, t] of [[4.5, 0.24], [4.18, 0.2], [3.9, 0.15]] as const) {
        const [a, b] = [m + k * (y > 4.4 ? 0.2 : 0.86), m + k * 1.06].sort((x, w) => x - w) as [number, number];
        if (b - a > 0.15) scroll(f, a, b, y, t, back + 0.02);
      }
    }
    // The floor band and two windows under small arches.
    f.quad(u0, u1, 4.72, 5.4, back, WALL);
    f.box(u0, u1, 4.72, 4.8, back, back + 0.08, WALL, mesh);
    f.box(u0, u1, 5.0, 5.08, back, back + 0.17, WALL, mesh);
    f.box(u0, u1, 5.4, 5.5, back, back + 0.12, WALL, mesh);
    for (const k of [-1, 1]) {
      const w: Hole = { m: m + k * 0.53, r: 0.4, sill: 5.5, spring: 7.4 };
      holed(f, k < 0 ? u0 : m, k < 0 ? m : u1, 5.4, 8.12, w, back, 0.2, WALL);
      ring(f, w, 0.4, 0.47, back, 0.03, WALL);
      ring(f, w, 0.47, 0.55, back, 0.08, WALL);
      frame(f, w.m - 0.36, w.m + 0.36, 5.13, 5.34, back + 0.02, 0.035, TAN);
      fill(f, w, back - 0.2, WALL);
      f.quad(w.m - 0.33, w.m + 0.33, 5.55, 7.28, back - 0.18, GLASS);
      bars(f, w.m - 0.35, w.m + 0.35, 5.53, 7.3, back - 0.15, 3, 5);
      f.disc(w.m, 7.55, 0.13, back - 0.17, TAN);
      scroll(f, w.m - 0.33, w.m + 0.33, 7.5, 0.2, back - 0.175);
    }
    for (const [u, w] of [[u0 + 0.06, 0.12], [m, 0.24], [u1 - 0.06, 0.12]] as const) {
      f.box(u - w / 2, u + w / 2, 5.5, 7.05, back, back + 0.07, WALL, mesh);
      f.box(u - w * 0.62, u + w * 0.62, 7.05, 7.12, back, back + 0.11, TAN, details);
      f.box(u - w * 0.6, u + w * 0.6, 7.12, 7.32, back, back + 0.09, TAN, mesh);
      f.box(u - w * 0.85, u + w * 0.85, 7.32, 7.4, back, back + 0.16, TAN, mesh);
    }
    f.quad(u0, u1, 8.12, MAIN + 0.05, back, WALL);
    f.box(u0, u1, 8.12, 8.24, back, back + 0.08, WALL, mesh);
    frame(f, m - 0.62, m + 0.62, 8.58, 9.02, back + 0.02, 0.06, TAN);
  }

  /** A balcony on two brackets over the door. */
  function balcony(f: Face, m: number): void {
    const [half, out] = [1.2, 1.55];
    f.box(m - half, m + half, 5.1, 5.24, 0, out + 0.06, WALL, mesh);
    const wall = (g: Face): void => {
      g.quad(0, g.length, 5.24, 5.86, 0, WALL);
      frame(g, 0.12, g.length - 0.12, 5.34, 5.76, 0.012, 0.03, TAN);
      scroll(g, 0.18, g.length - 0.18, 5.55, 0.3, 0.014);
      g.quad(0, g.length, 5.24, 5.86, -0.14, WALL);
      mesh.panel(g.at(g.length, 5.24, -0.14), g.at(0, 5.24, -0.14), g.at(0, 5.86, -0.14), g.at(g.length, 5.86, -0.14), WALL);
      g.box(-0.04, g.length + 0.04, 5.86, 5.95, -0.18, 0.05, WALL, mesh);
    };
    const [a, b, c, d] = [f.xz(m - half, 0), f.xz(m - half, out), f.xz(m + half, out), f.xz(m + half, 0)];
    wall(new Face(site, a, b));
    wall(new Face(site, b, c));
    wall(new Face(site, c, d));
    f.box(m - half + 0.05, m + half - 0.05, 4.96, 5.1, 0, 0.62, TAN, mesh);
    f.box(m - 0.98, m + 0.98, 4.7, 4.96, 0, 0.16, WALL, mesh);
    scroll(f, m - 0.75, m + 0.75, 4.82, 0.24, 0.17);
    for (const k of [-1, 1]) {
      // A bracket with a curl at its front.
      const u = m + k * 0.98;
      const side: P[] = [[0, 4.2], [0.14, 4.24], [0.22, 4.5], [0.5, 4.66], [0.58, 4.8], [0.54, 4.96], [0, 4.96]];
      for (const w of [-1, 1]) {
        const pts = side.map(([n, y]) => f.at(u + w * 0.12, y, n));
        for (let i = 1; i + 1 < pts.length; i++) {
          const three = w > 0 ? [pts[0]!, pts[i]!, pts[i + 1]!] : [pts[0]!, pts[i + 1]!, pts[i]!];
          const v = three.map((q) => mesh.vertex(q, [0, 0], TAN));
          mesh.triangle(v[0]!, v[1]!, v[2]!);
        }
      }
      for (let i = 0; i + 2 < side.length; i++) {
        const [[n0, y0], [n1, y1]] = [side[i]!, side[i + 1]!];
        mesh.panel(f.at(u - 0.12, y0, n0), f.at(u + 0.12, y0, n0), f.at(u + 0.12, y1, n1), f.at(u - 0.12, y1, n1), TAN);
      }
    }
  }

  /** A column with four strands twisted round it, at a corner of a tower. */
  function twisted(u: number, n: number): void {
    const [x, z] = p(u, n);
    const [y0, y1, r] = [9.42, 11.72, 0.155];
    const [rows, sides] = [72, 12];
    mesh.sheet(range(rows + 1).map((j) => range(sides + 1).map((i): V3 => {
      const [t, k] = [(-i / sides) * Math.PI * 2, j / rows];
      const q = r * (1 + 0.1 * Math.cos(3 * (t + k * 38)));
      return [x + Math.cos(t) * q, mix(y0, y1, k), z + Math.sin(t) * q];
    })), TAN);
    mesh.turned(x, z, [[0.24, 9.2], [0.24, 9.3], [0.19, 9.33], [0.22, 9.38], [0.18, 9.43]], 12, TAN);
    mesh.turned(x, z, [[0.17, 11.7], [0.2, 11.74], [0.17, 11.78], [0.21, 11.9], [0.3, 12.04]], 12, TAN);
    mesh.box(x, z, FRONT[1], -FRONT[0], 0.56, 0.56, 12.04, 12.12, TAN, TAN, true);
    for (const i of range(8)) {
      const t = (i / 8) * Math.PI * 2;
      details.tube([[x + Math.cos(t) * 0.17, 11.8, z + Math.sin(t) * 0.17], [x + Math.cos(t) * 0.25, 11.95, z + Math.sin(t) * 0.25], [x + Math.cos(t) * 0.31, 11.93, z + Math.sin(t) * 0.31]], 0.028, 4, TAN);
    }
  }

  /** The top storey of a tower: a half-round window in an arch, with leafy corners. */
  function lunette(f: Face): void {
    const m = f.length / 2;
    const h: Hole = { m, r: 1.33, sill: 9.34, spring: 9.72 };
    holed(f, 0, f.length, MAIN, 12.6, h, 0, 0.42, WALL);
    ring(f, h, 1.33, 1.42, 0, 0.05, WALL);
    ring(f, h, 1.42, 1.52, 0, 0.025, WALL);
    ring(f, h, 1.52, 1.66, 0, 0.09, WALL);
    fill(f, h, -0.42, WALL);
    const g: Hole = { ...h, r: 1.2, sill: 9.42 };
    fill(f, g, -0.4, GLASS);
    ring(f, g, 1.12, 1.24, -0.4, 0.05, WHITE, true);
    f.box(m - 1.24, m + 1.24, 9.34, 9.46, -0.42, -0.3, WHITE, details);
    for (const k of [-1, 1]) f.box(m + k * 0.42 - 0.08, m + k * 0.42 + 0.08, 9.4, g.spring + 1.1, -0.42, -0.32, WHITE, mesh);
    for (const u of [-0.95, -0.7, -0.13, 0.13, 0.7, 0.95]) f.quad(m + u - 0.018, m + u + 0.018, 9.44, g.spring + Math.sqrt(1.16 ** 2 - u * u), -0.36, WHITE, details);
    for (const y of [9.72, 10.02, 10.32, 10.62]) {
      const reach = Math.sqrt(Math.max(0, 1.16 ** 2 - (y - g.spring) ** 2));
      f.quad(m - reach, m + reach, y - 0.018, y + 0.018, -0.355, WHITE, details);
    }
    // Leaves in the corners over the arch, inside a raised line.
    for (const k of [-1, 1]) {
      const [far, top, r] = [m - 0.52, 11.88, 1.9];
      const on = (t: number): P => [m + k * Math.cos(t) * r, h.spring + Math.sin(t) * r];
      const first = Math.acos(Math.min(1, far / r));
      const last = Math.PI / 2 - 0.1;
      const edge = range(9).map((i) => on(mix(first, last, i / 8)));
      const line: P[] = [[m + k * far, top], [m + k * far, Math.max(9.8, edge[0]![1])], ...edge, [edge.at(-1)![0], top], [m + k * far, top]];
      strip(f, line, 0.07, 0.03, TAN);
      // A stem from the corner that splits along the wall and along the arch, with a curl at each leaf.
      const corner: P = [m + k * (far - 0.12), top - 0.12];
      const heart: P = [mix(corner[0], on(0.72)[0], 0.42), mix(corner[1], on(0.72)[1], 0.42)];
      for (const [goal, bend] of [[on(first + 0.1), 1], [on(last - 0.12), -1]] as const) {
        const end: P = [mix(goal[0], corner[0], bend > 0 ? 0.62 : 0), mix(goal[1], corner[1], bend > 0 ? 0 : 0.62)];
        const along = (t: number): P => {
          const q = Math.sin(t * Math.PI * 2.5) * 0.06 * (1 - t);
          return [mix(heart[0], end[0], t) + (bend > 0 ? k * q : 0), mix(heart[1], end[1], t) + (bend > 0 ? 0 : q)];
        };
        strip(f, range(13).map((j) => along(j / 12)), 0.055, 0.03, TAN);
        for (const j of range(6)) {
          const [root, side, size] = [along((j + 0.4) / 6), j % 2 ? 1 : -1, 0.21 * (1 - j / 8.5)];
          const c: P = bend > 0 ? [root[0] + side * size * 0.55, root[1]] : [root[0], root[1] + side * size * 0.55];
          strip(f, range(8).map((i): P => {
            const [w, q] = [(i / 7) * 5.2 + j, size * mix(0.62, 0.14, i / 7)];
            return [c[0] + Math.cos(w) * q * k, c[1] + Math.sin(w) * q];
          }), 0.045, 0.028, TAN);
        }
      }
      strip(f, range(9).map((j): P => [heart[0] + Math.cos(j * 0.78) * mix(0.17, 0.05, j / 8), heart[1] + Math.sin(j * 0.78) * mix(0.17, 0.05, j / 8)]), 0.06, 0.032, TAN);
    }
  }

  function tower(s: number): void {
    const front = s < 0 ? face([-WIDE, 0], [-INNER, 0]) : face([INNER, 0], [WIDE, 0]);
    const side = s < 0 ? face([-WIDE, -DEEP], [-WIDE, 0]) : face([WIDE, 0], [WIDE, -DEEP]);
    for (const [f, isFront] of [[front, true], [side, false]] as const) {
      const l = f.length;
      pier(f, 0, PIER);
      pier(f, l - PIER, l);
      middle(f, PIER, l - PIER, isFront);
    }
    balcony(front, front.length / 2);
    const [o, w] = [-0.2, WIDE];
    const corner: Ring = [[-w - o, -PIER], [-w, -PIER], [-w, 0], [-w + PIER, 0], [-w + PIER, o]];
    const rear: Ring = [[-w - o, -DEEP], [-w, -DEEP], [-w, -DEEP + PIER], [-w - o, -DEEP + PIER]];
    const near: Ring = [[-INNER - PIER, o], [-INNER - PIER, 0], [-INNER, 0], [-INNER, o]];
    for (const path of [corner, rear, near]) {
      const way = mirror(s, path);
      run(way, [[0, 7.35], [0.06, 7.37], [0.1, 7.47], [0.1, 7.55], [0, 7.56]], WALL);
      run(way, [[0, 7.78], [0.08, 7.82], [0.12, 7.95], [0.28, 8.03], [0.28, 8.16], [0, 8.24]], WALL);
      run(way, main(0.45), WALL);
      run(way, [[0.06, 1.2], [0.12, 1.24], [0.16, 1.5], [0.2, 1.54], [0.2, 1.64], [0.05, 1.75], [0, 1.76]], WALL);
      way.slice(0, -1).forEach((a, i) => {
        const f = face(a, way[i + 1]!);
        if (f.length > 0.5) teeth(f, 0, f.length, 0.45);
      });
    }
    run(mirror(s, [[-w, -DEEP], [-w, 0], [-INNER, 0]]), [[0.1, 0], [0.1, 1.12], [0.06, 1.2], [-0.24, 1.22]], WALL);

    // The top storey stands a little back.
    const [a, b, c, d] = [-w + 0.16, -INNER - 0.1, -0.16, -DEEP + 0.16];
    const top = mirror(s, [[a, d], [a, c], [b, c], [b, d]]);
    for (const i of range(4)) {
      const f = face(top[i]!, top[(i + 1) % 4]!);
      const inner = s < 0 ? i === 2 : i === 0;
      if (i === 3) f.quad(0, f.length, MAIN - 1.4, 12.6, 0, WALL);
      else if (inner) f.quad(0, f.length, MAIN - 0.4, 12.6, 0, PINK);
      else lunette(f);
      teeth(f, 0, f.length, 0.65, 12.75, inner ? ROSE : BRACKET);
    }
    run(top, main(0.65, 12.75, 0.95), WALL, true);
    const mid: P = [(a + b) / 2, (c + d) / 2];
    const roof = mirror(s, [[a - 0.6, d - 0.6], [a - 0.6, c + 0.6], [b + 0.6, c + 0.6], [b + 0.6, d - 0.6]]).map(([u, n]) => p(u, n));
    mesh.pyramid(roof, 12.76, at(s < 0 ? mid[0] : -mid[0], mid[1], 13.05), LEAD);
    for (const [u, n] of [[a - 0.02, c + 0.02], [b + 0.1, c + 0.02], [a - 0.02, d - 0.02]] as const) twisted(-s * u, n);
  }

  /** Two arched windows with a round one above, set back in one large arch. */
  function pair(f: Face, u0: number, u1: number, y0: number, y1: number, h: Hole, n: number): void {
    const { m } = h;
    const deep = 0.3;
    holed(f, u0, u1, y0, y1, h, n, deep, WALL);
    ring(f, h, h.r, h.r + 0.07, n, 0.04, WALL);
    ring(f, h, h.r + 0.12, h.r + 0.2, n, 0.05, WALL);
    const back = n - deep;
    fill(f, h, back, shade(WALL, 0.97));
    const top = h.spring - 0.16;
    for (const k of [-1, 1]) {
      const w: Hole = { m: m + k * 0.49, r: 0.25, sill: h.sill + 0.06, spring: top + 0.27 };
      f.quad(w.m - 0.25, w.m + 0.25, w.sill, w.spring, back + 0.015, GLASS);
      fill(f, { ...w, sill: w.spring }, back + 0.015, GLASS);
      ring(f, w, 0.22, 0.28, back, 0.05, WHITE, true);
      ring(f, w, 0.3, 0.38, back, 0.06, WALL);
      f.box(w.m - 0.25, w.m + 0.25, w.spring - 0.1, w.spring - 0.02, back, back + 0.06, WHITE, details);
      for (const u of [-0.08, 0.08]) f.quad(w.m + u - 0.013, w.m + u + 0.013, w.sill, w.spring - 0.06, back + 0.04, WHITE, details);
      for (const y of [0.3, 0.72]) f.quad(w.m - 0.25, w.m + 0.25, mix(w.sill, w.spring, y) - 0.013, mix(w.sill, w.spring, y) + 0.013, back + 0.04, WHITE, details);
      for (const t of [0.25, 0.5, 0.75]) strip(f, [[w.m, w.spring], [w.m + Math.cos(t * Math.PI) * 0.24, w.spring + Math.sin(t * Math.PI) * 0.24]], 0.025, back + 0.045, WHITE);
      scroll(f, w.m + k * 0.24 - 0.12, w.m + k * 0.24 + 0.12, h.spring + h.r * 0.56, 0.14, back + 0.012);
    }
    // Small piers between the windows and beside them.
    for (const [u, w] of [[m, 0.3], [m - 0.49 - 0.37, 0.16], [m + 0.49 + 0.37, 0.16]] as const) {
      f.box(u - w / 2, u + w / 2, h.sill, top + 0.05, back, back + 0.1, WALL, mesh);
      f.box(u - w / 2 - 0.04, u + w / 2 + 0.04, top + 0.05, top + 0.2, back, back + 0.15, WALL, details);
    }
    const y = h.spring + h.r * 0.68;
    f.disc(m, y, 0.2, back + 0.02, GLASS);
    range(16).forEach((i) => {
      const [a, b] = [i, i + 1].map((k) => (k / 16) * Math.PI * 2) as [number, number];
      strip(f, [[m + Math.cos(a) * 0.23, y + Math.sin(a) * 0.23], [m + Math.cos(b) * 0.23, y + Math.sin(b) * 0.23]], 0.075, back + 0.05, WHITE);
    });
    for (const i of range(3)) strip(f, [[m - Math.cos((i / 3) * Math.PI) * 0.2, y - Math.sin((i / 3) * Math.PI) * 0.2], [m + Math.cos((i / 3) * Math.PI) * 0.2, y + Math.sin((i / 3) * Math.PI) * 0.2]], 0.024, back + 0.055, WHITE);
  }

  /** The open porch, with a room above it. */
  function porch(): void {
    PORCH.slice(0, -1).forEach((a, i) => {
      const f = face(a, PORCH[i + 1]!);
      const l = f.length;
      const m = l / 2;
      const front = i === 1;
      // Two steps back into each arch, with a granite shaft in each.
      const [r, y] = front ? [1.2, 3.3] : [1.62, 3.08];
      const sizes = [r + 0.45, r + 0.2, r] as const;
      const hole = (q: number): Hole => ({ m, r: q, sill: -0.05, spring: y });
      holed(f, 0, l, 0, 5.4, hole(sizes[0]), 0, 0.22, WALL, false);
      for (const [k, q] of [[1, sizes[1]], [2, sizes[2]]] as const) {
        const n = -0.22 * k;
        const outer = outline(hole(sizes[k - 1]!), sizes[k - 1]!);
        const inner = outline(hole(q), q);
        for (let j = 0; j + 1 < outer.length; j++) mesh.panel(f.at(...inner[j]!, n), f.at(...inner[j + 1]!, n), f.at(...outer[j + 1]!, n), f.at(...outer[j]!, n), WALL);
        reveal(f, hole(q), q, n, k === 1 ? 0.22 : 0.36, WALL, false);
      }
      rope(f, hole(sizes[0]), sizes[0], 0.01);
      rope(f, hole(sizes[1]), sizes[1], -0.21);
      // Short flutes on the step between the two ropes.
      const flutes = front ? 30 : 38;
      for (const j of range(flutes)) {
        const t = ((j + 0.5) / flutes) * Math.PI;
        const [c, d] = [Math.cos(t), Math.sin(t)];
        strip(f, [[m + c * (sizes[1] + 0.05), y + d * (sizes[1] + 0.05)], [m + c * (sizes[0] - 0.05), y + d * (sizes[0] - 0.05)]], 0.055, -0.205, shade(WALL, 0.84));
      }
      ring(f, hole(sizes[0]), sizes[0] + 0.24, sizes[0] + 0.3, 0, 0.04, WALL);
      ring(f, hole(sizes[0]), sizes[0] + 0.34, sizes[0] + 0.4, 0, 0.055, WALL);
      for (const k of [-1, 1]) {
        for (const [q, n] of [[r + 0.33, -0.13], [r + 0.1, -0.35]] as const) {
          const [x, z] = f.xz(m + k * q, n);
          mesh.turned(x, z, [[0.15, 1.6], [0.115, 1.66], [0.115, 2.7], [0.13, 2.74]], 14, GRANITE);
        }
        // The capital and the foot run round the pier's steps.
        const step: P[] = [[m + k * (m + 0.02), 0], [m + k * sizes[0], 0], [m + k * sizes[0], -0.22], [m + k * sizes[1], -0.22], [m + k * sizes[1], -0.44], [m + k * sizes[2], -0.44], [m + k * sizes[2], -0.8]];
        const way = (k < 0 ? step : [...step].reverse()).map(([u, n]) => f.xz(u, n));
        sweep(mesh, way, false, [[0, 2.72], [0.05, 2.75], [0.07, 2.9], [0.12, 2.92], [0.16, 3.0], [0.16, 3.05], [0, 3.09]], WALL);
        sweep(mesh, way, false, [[0.16, 0], [0.16, 0.42], [0.1, 0.5], [0.1, 1.3], [0.18, 1.36], [0.18, 1.5], [0.06, 1.58], [0, 1.6]], WALL);
        const [a0, a1] = [m + k * (m - 0.02), m + k * sizes[0]].sort((v, w) => v - w) as [number, number];
        scroll(f, a0, a1, 2.83, 0.13, 0.075);
        // A small leaf in a corner over the arch.
        const c: P = [m + k * (m - (front ? 0.3 : 0.32)), 4.72];
        strip(f, [[c[0], c[1]], [c[0], c[1] - 0.95], [c[0] - k * 0.32, c[1] - 0.42], [c[0] - k * 0.95, c[1]], [c[0], c[1]]], 0.045, 0.015, WALL);
        for (const t of [0.35, 0.8, 1.25]) strip(f, range(5).map((j): P => [c[0] - k * (0.1 + Math.sin(t + j * 0.35) * j * 0.075), c[1] - 0.12 - Math.cos(t + j * 0.35) * j * 0.075]), 0.045, 0.02, TAN);
      }
      f.quad(0, l, 5.4, 6.0, 0, WALL);
      teeth(f, 0, l, 0.4, 6.02);
      blocks(f, 0, l, 0.12, 0.07, 5.5, 5.58, 0.0, 0.05, TAN);
      // The room above.
      const bays = front ? 1 : 2;
      for (const j of range(bays)) {
        const [u0, u1] = [(l * j) / bays, (l * (j + 1)) / bays];
        const shift = bays === 1 ? 0 : j ? 0.06 : -0.06;
        pair(f, u0, u1, 6.02, MAIN - 0.3, { m: (u0 + u1) / 2 + shift, r: 0.92, sill: 6.1, spring: 7.3 }, 0);
      }
      const posts = front ? [0.32, l - 0.32] : [0.25, m, l - 0.3];
      for (const u of posts) {
        const w = u === m ? 0.56 : 0.5;
        f.box(u - w / 2, u + w / 2, 6.02, MAIN - 0.55, 0, 0.09, WALL, mesh);
        f.box(u - w / 2 - 0.05, u + w / 2 + 0.05, 7.08, 7.16, 0, 0.13, WALL, details);
        f.box(u - w / 2 - 0.07, u + w / 2 + 0.07, 7.22, 7.33, 0, 0.17, WALL, details);
      }
      teeth(f, 0, l, 0.5);
      cresting(f);
    });
    run(PORCH, [[0, 4.92], [0.04, 4.95], [0.04, 5.05], [0.09, 5.1], [0.09, 5.18], [0, 5.24]], WALL);
    run(PORCH, main(0.4, 6.02, 0.85), WALL);
    run(PORCH, main(0.5), WALL);
    run(PORCH, [[0.12, MAIN], [0.1, 9.62], [-0.05, 9.66]], LEAD);

    // The roof: three slopes that meet a short ridge, and a flat part behind it.
    const eave = PORCH.map(([u, n]): P => [u, n]);
    const [y, top] = [9.62, 11.55];
    const ridge: P[] = [[-2.1, 0], [2.1, 0]];
    const v = ([u, n]: P, h: number): V3 => at(u, n, h);
    const [e0, e1, e2, e3] = eave as [P, P, P, P];
    const dir = (a: P, b: P): P => { const [q, w] = [p(...a), p(...b)]; return [w[0] - q[0], w[1] - q[1]]; };
    slope(mesh, [v(e1, y), v(e2, y), v(ridge[1]!, top), v(ridge[0]!, top)], dir(e1, e2), TILES);
    slope(mesh, [v(e0, y), v(e1, y), v(ridge[0]!, top)], dir(e0, e1), TILES);
    slope(mesh, [v(e2, y), v(e3, y), v(ridge[1]!, top)], dir(e2, e3), TILES);
    const b = -NAVE.front;
    slope(mesh, [at(-INNER, b, y), at(-INNER, 0, y), at(-2.1, 0, top), at(-2.1, b, top)], dir([0, b], [0, 0]), TILES);
    slope(mesh, [at(INNER, 0, y), at(INNER, b, y), at(2.1, b, top), at(2.1, 0, top)], dir([0, 0], [0, b]), TILES);
    mesh.panel(at(-2.1, 0, top), at(2.1, 0, top), at(2.1, b, top), at(-2.1, b, top), LEAD);
    for (const line of [[e1, ridge[0]!], [e2, ridge[1]!]] as const) mesh.tube([v(line[0], y + 0.03), v(line[1], top + 0.03)], 0.09, 6, shade({ ...TILES, facade: 'plain' }, 0.9));
    mesh.tube([v(ridge[0]!, top + 0.03), v(ridge[1]!, top + 0.03)], 0.09, 6, shade({ ...TILES, facade: 'plain' }, 0.9));

    // Inside: a floor, a ceiling with beams, steps, and three arches to the hall.
    mesh.floor(PORCH.map(([u, n]) => p(u, n)), 5.0, shade(WALL, 0.62), [], true);
    for (const i of range(7)) {
      const u = (i - 3) * 1.45;
      const reach = Math.abs(u) > 2.4 ? 4.1 * (1 - (Math.abs(u) - 2.4) / 3.86) : 4.1;
      mesh.box(...p(u, reach / 2 - 0.2), FRONT[0], FRONT[1], reach - 0.2, 0.14, 4.82, 5.0, shade(WALL, 0.7), shade(WALL, 0.7), true);
    }
    const wall = face([-INNER, -0.35], [INNER, -0.35]);
    for (const i of range(3)) {
      const [u0, u1] = [i, i + 1].map((k) => (k / 3) * wall.length) as [number, number];
      const h: Hole = { m: (u0 + u1) / 2, r: 1.25, sill: 1.2, spring: 3.35 };
      holed(wall, u0, u1, 0, 5.1, h, 0, 0.5, shade(WALL, 0.88));
      ring(wall, h, 1.25, 1.5, 0, 0.06, shade(WALL, 0.92));
      fill(wall, h, -0.5, shade(DARK, 0.7));
    }
    wall.steps(4.1, 8.4, 0, 1.2, 0, 1.9, paint('#a9a8a4'));
  }
  /** A thin twisted roll along the edge of an arch, as short slanting pieces. */
  function rope(f: Face, h: Hole, r: number, n: number): void {
    const count = Math.round((Math.PI * r) / 0.11);
    const point = (t: number, q: number): P => [h.m - Math.cos(t * Math.PI) * q, h.spring + Math.sin(t * Math.PI) * q];
    ring(f, h, r - 0.035, r + 0.035, n, 0.035, TAN);
    for (const i of range(count)) strip(f, [point((i + 0.1) / count, r - 0.035), point((i + 0.9) / count, r + 0.035)], 0.025, n + 0.045, shade(TAN, 0.84));
  }
  /** The wrought-iron railing on the porch's roof: posts, hoops and curls, simplified. */
  function cresting(f: Face): void {
    const [y, n] = [9.64, 0.02];
    const count = Math.round(f.length / 0.95);
    const gap = f.length / count;
    const wire = (line: P[], r = 0.014): void => details.tube(line.map(([u, h]) => f.at(u, h, n)), r, 4, IRON);
    wire([[0, y + 0.06], [f.length, y + 0.06]], 0.018);
    for (const i of range(count + 1)) {
      const u = i * gap;
      wire([[u, y - 0.05], [u, y + 0.74]], 0.018);
      wire([[u - 0.07, y + 0.64], [u + 0.07, y + 0.64]], 0.014);
      if (i === count) continue;
      const m = u + gap / 2;
      const tall = i % 2 ? 0.8 : 0.55;
      wire([[m, y + 0.06], [m, y + tall]]);
      wire([[m - 0.06, y + tall - 0.08], [m + 0.06, y + tall - 0.08]]);
      for (const k of [-1, 1]) {
        wire(range(7).map((j): P => [m + k * gap * 0.48 * Math.cos((j / 6) * (Math.PI / 2)), y + 0.08 + Math.sin((j / 6) * (Math.PI / 2)) * 0.42]));
        wire(range(8).map((j): P => {
          const [t, q] = [(j / 7) * 5.2, mix(0.13, 0.035, j / 7)];
          return [m + k * (gap * 0.23 + Math.cos(t) * q), y + 0.22 + Math.sin(t) * q];
        }));
      }
    }
  }

  /** The long side: an open arcade below, seven large arches with windows above. */
  function aisle(s: number): void {
    const f = s < 0 ? face([-WIDE, -BACK], [-WIDE, -DEEP]) : face([WIDE, -DEEP], [WIDE, -BACK]);
    const l = f.length;
    const bay = l / BAYS;
    const n = -0.16;
    for (const i of range(BAYS)) {
      const [u0, u1] = [i * bay, (i + 1) * bay];
      const m = (u0 + u1) / 2;
      holed(f, u0, u1, 0, 5.0, { m, r: 1.02, sill: 1.75, spring: 3.42 }, n - 0.14, 0.5, WALL);
      pair(f, u0, u1, 5.0, MAIN - 0.3, { m, r: 1.06, sill: 5.3, spring: 6.88 }, n);
      for (const k of [-1, 1]) f.box(m + k * 1.0 - 0.1, m + k * 1.0 + 0.1, 3.32, 3.46, n - 0.6, n - 0.08, WALL, details);
      strip(f, [[u0, 8.2], [u1, 8.2]], 0.07, n + 0.03, WALL);
    }
    for (const i of range(BAYS + 1)) {
      const u = i * bay;
      const [a, b] = [Math.max(0, u - 0.52), Math.min(l, u + 0.52)];
      f.box(a, b, 1.75, 4.15, n - 0.14, 0, WALL, mesh);
      f.box(a - 0.05, b + 0.05, 4.15, 4.32, n - 0.14, 0.09, WALL, mesh);
      f.box(a + 0.05, b - 0.05, 4.32, 4.95, n - 0.14, 0.02, WALL, mesh);
      f.box(a - 0.06, b + 0.06, 4.95, 5.05, n - 0.14, 0.22, WALL, mesh);
      f.box(a - 0.12, b + 0.12, 5.05, 5.17, n - 0.14, 0.34, WALL, mesh);
      f.box(a, b, 5.17, 6.7, n, -0.04, WALL, mesh);
      f.box(a - 0.04, b + 0.04, 6.7, 6.76, n, 0.0, WALL, details);
      f.box(a - 0.06, b + 0.06, 6.8, 6.9, n, 0.05, WALL, mesh);
    }
    f.box(0, l, 5.0, 5.17, n - 0.14, 0.1, WALL, mesh);
    const line = mirror(s, [[-WIDE, -BACK], [-WIDE, -DEEP]]);
    run(line, [[0.12, 0], [0.12, 0.5], [0.06, 0.56], [0.06, 1.2], [0.12, 1.26], [0.12, 1.4], [0.02, 1.5], [0.02, 1.75], [-0.4, 1.76]], WALL);
    run(line, main(0.45), WALL);
    teeth(f, 0, l, 0.45);
    // Behind the arcade: a plain wall in the shade.
    f.quad(0, l, 1.2, 4.9, -2.2, shade(WALL, 0.55));
    mesh.panel(f.at(0, 1.2, -0.3), f.at(l, 1.2, -0.3), f.at(l, 1.2, -2.2), f.at(0, 1.2, -2.2), shade(WALL, 0.5));

    // The lower roof, with its gutter.
    const [low, high] = [9.3, 11.62];
    const [a, b] = [-BACK - 0.5, -DEEP];
    const edge = WIDE + 0.48;
    run(mirror(s, [[-WIDE, a], [-WIDE, b]]), [[0.45, MAIN], [0.5, MAIN], [0.52, low], [0.4, low + 0.02]], LEAD);
    const roof: V3[] = [at(-edge, a, low), at(-edge, b, low), at(-6.3, b, high), at(-6.3, a, high)];
    const other: V3[] = [at(edge, b, low), at(edge, a, low), at(6.3, a, high), at(6.3, b, high)];
    slope(mesh, s < 0 ? roof : other, s < 0 ? FRONT : [-FRONT[0], -FRONT[1]], TILES);
  }

  function nave(): void {
    const { front, back, eave, reach, ridge } = NAVE;
    const rise = (ridge - eave) / reach;
    for (const s of [-1, 1]) {
      const [a, b]: [P, P] = s < 0 ? [[-6.4, -back], [-6.4, -front]] : [[6.4, -front], [6.4, -back]];
      const f = face(a, b);
      const l = f.length;
      f.quad(0, l, 11.3, eave, 0, PINK);
      run([a, b], [[0, 11.95], [0.06, 11.98], [0.06, 12.08], [0.1, 12.22], [0.3, 12.26], [0.3, 12.36], [0, 12.4]], ROSE);
      blocks(f, 0, l, 0.42, 0.17, 12.08, 12.2, 0.06, 0.24, ROSE);
      f.box(0, l, 12.42, 12.52, 0, 0.5, shade(DARK, 0.9), mesh);
      const [n0, n1] = [-back - 0.35, -front + 0.42];
      const e = s * reach;
      const y = eave;
      const low: V3[] = s < 0 ? [at(e, n0, y), at(e, n1, y), at(0, n1, ridge), at(0, n0, ridge)] : [at(e, n1, y), at(e, n0, y), at(0, n0, ridge), at(0, n1, ridge)];
      slope(mesh, low, s < 0 ? FRONT : [-FRONT[0], -FRONT[1]], TILES);
      mesh.panel(at(e, n0, y - 0.02), at(0, n0, ridge - 0.14), at(0, n1, ridge - 0.14), at(e, n1, y - 0.02), shade(ROSE, 0.7));
      if (s > 0) mesh.panel(at(0, n0, ridge - 0.14), at(e, n0, y - 0.02), at(e, n1, y - 0.02), at(0, n1, ridge - 0.14), shade(ROSE, 0.7));
      // Lead along the gutter and over both gables.
      const g = s < 0 ? face([e, n0], [e, n1]) : face([e, n1], [e, n0]);
      g.box(0, g.length, y - 0.14, y + 0.05, -0.1, 0.1, LEAD, mesh);
    }
    for (const way of [1, -1]) {
      const n = way > 0 ? -front : -back;
      const f = way > 0 ? face([-reach, n], [reach, n]) : face([reach, n], [-reach, n]);
      const m = reach;
      f.quad(m - 6.4, m + 6.4, way > 0 ? 9.2 : 8.8, eave, 0, PINK);
      f.triangle([0, eave - 0.05], [2 * m, eave - 0.05], [m, ridge - 0.05], 0, PINK, mesh);
      for (const k of [-1, 1]) {
        const on = (d: number): P => [m + k * d, ridge - d * rise];
        const [foot, top] = [on(reach + 0.02), on(0)];
        const bar = (drop: number, thick: number, out: number, q: Paint): void => {
          const [a, b] = k < 0 ? [foot, top] : [top, foot];
          f.rake(a[0], a[1] - drop, b[0], b[1] - drop, thick, 0, out, q, mesh);
        };
        bar(0.02, 0.2, 0.42, LEAD);
        bar(0.36, 0.33, 0.34, way > 0 ? ROSE : PINK);
        if (way < 0) continue;
        bar(0.62, 0.14, 0.12, ROSE);
        for (const i of range(17)) {
          const [u, y] = on(0.35 + i * 0.4);
          details.panel(f.at(u - 0.08, y - 0.62, 0.3), f.at(u + 0.08, y - 0.62, 0.3), f.at(u + 0.08, y - 0.4, 0.3), f.at(u - 0.08, y - 0.4, 0.3), shade(ROSE, 0.9));
          details.panel(f.at(u - 0.08, y - 0.62, 0.12), f.at(u + 0.08, y - 0.62, 0.12), f.at(u + 0.08, y - 0.62, 0.3), f.at(u - 0.08, y - 0.62, 0.3), shade(ROSE, 0.6));
        }
      }
      if (way < 0) continue;
      f.box(m - 6.4, m + 6.4, 12.44, 12.56, 0, 0.3, ROSE, mesh);
      f.box(m - 6.4, m + 6.4, 12.1, 12.18, 0, 0.08, ROSE, mesh);
      blocks(f, m - 6.3, m + 6.3, 0.42, 0.17, 12.26, 12.42, 0, 0.22, ROSE);
      // The round window, with a stone at the top, the bottom and each side.
      const y = 14.35;
      f.disc(m, y, 0.55, 0.03, GLASS, false, mesh);
      range(24).forEach((i) => {
        const [a, b] = [i, i + 1].map((k) => (k / 24) * Math.PI * 2) as [number, number];
        for (const [r, w, o, q] of [[0.6, 0.12, 0.1, PINK], [0.71, 0.1, 0.07, shade(PINK, 0.94)]] as const) strip(f, [[m + Math.cos(a) * r, y + Math.sin(a) * r], [m + Math.cos(b) * r, y + Math.sin(b) * r]], w, o, q, mesh);
      });
      for (const [u, h] of [[0, 0.82], [0, -0.82], [0.82, 0], [-0.82, 0]] as const) f.box(m + u - 0.12, m + u + 0.12, y + h - 0.12, y + h + 0.12, 0, 0.1, PINK, details);
      for (const k of [-1, 1]) {
        f.quad(m + k * 3.6 - 0.5, m + k * 3.6 + 0.5, 10.7, 11.75, 0.02, GLASS);
        bars(f, m + k * 3.6 - 0.5, m + k * 3.6 + 0.5, 10.7, 11.75, 0.05, 2, 3);
      }
    }
    const tip = shade({ ...TILES, facade: 'plain' }, 0.9);
    mesh.tube([at(0, -front + 0.3, ridge + 0.02), at(0, -back - 0.3, ridge + 0.02)], 0.11, 6, tip);
    mesh.tube([at(0, -front + 0.3, ridge), at(0, -front + 0.3, ridge + 0.55)], 0.02, 5, LEAD);
  }

  /** The back, which no photograph shows: a plain wall and a plain wing where the map has one. */
  function back(): void {
    const f = face([WIDE, -BACK], [-WIDE, -BACK]);
    const m = WIDE;
    f.quad(0, 2 * m, 0, MAIN, 0, WALL);
    for (const k of [-1, 1]) {
      const pts: P[] = [[m + k * WIDE, MAIN], [m + k * 6.3, MAIN], [m + k * 6.3, 11.55]];
      f.triangle(...((k > 0 ? [pts[1], pts[0], pts[2]] : [pts[0], pts[1], pts[2]]) as [P, P, P]), 0, WALL, mesh);
    }
    f.quad(m - 6.3, m + 6.3, MAIN, 11.3, 0, WALL);
    mesh.panel(at(-6.4, -BACK - 0.02, 11.3), at(6.4, -BACK - 0.02, 11.3), at(6.4, -NAVE.back, 11.5), at(-6.4, -NAVE.back, 11.5), LEAD);
    run([[WIDE, -BACK], [-WIDE, -BACK]], [[0, 8.6], [0.1, 8.7], [0.1, 8.95], [0.4, 9.0], [0.4, MAIN], [0, MAIN + 0.03]], WALL);
    const wing: Ring = [[4.65, -BACK], [4.65, -BACK - 1.45], [2.0, -BACK - 4.55], [-2.0, -BACK - 4.55], [-4.65, -BACK - 1.45], [-4.65, -BACK]];
    wing.slice(0, -1).forEach((a, i) => {
      const g = face(a, wing[i + 1]!);
      g.quad(0, g.length, 0, 8.0, 0, WALL);
    });
    run(wing, [[0, 7.6], [0.08, 7.7], [0.3, 7.85], [0.3, 8.0], [0, 8.04]], WALL);
    mesh.floor(wing.map(([u, n]) => p(u, n)), 8.02, LEAD);
  }

  for (const s of [-1, 1]) {
    tower(s);
    aisle(s);
  }
  porch();
  nave();
  back();
}
