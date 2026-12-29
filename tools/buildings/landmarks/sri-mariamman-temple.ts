/**
 * Sri Mariamman Temple: the gate tower on South Bridge Road with its five storeys of painted
 * figures, the hall behind it with cows along the parapet, four domed shrines, and the wall
 * along Pagoda Street.
 *
 * Measured from ten photos on Wikimedia Commons, with the mapped outline and people in the
 * photos as the scale. No height is published; about 17 m to the golden tips is good to 1 m.
 * The figures are plain stand-ins for the kind of figure in each spot, not copies of the sculptures.
 */
import { Place } from '../chinese.ts';
import type { Site } from '../generic.ts';
import type { Mesh, Paint, V3 } from '../mesh.ts';
import type { P, Ring } from '../shape.ts';
import { Face, Frame, shade, sweep } from './civic-district/face.ts';
import type { Landmark } from './index.ts';
import { ball, groundAt, mix, paint } from './kit.ts';

const [TILE, ID] = ['114_115', 'bc29b43b'];
const CREAM = paint('#e9dfc6');
const WHITE = paint('#e8e3d8');
const GRANITE = paint('#5a616b');
const PALE = paint('#6b727c');
const PLINTH = paint('#3f454d');
const RED = paint('#9c3d31');
const DEEP = paint('#7d2c26');
const ROOF = paint('#7f9c86');
const GOLD = paint('#d9a93a');
const BRASS = paint('#c8962e', 'metal');
const WOOD = paint('#5e3322');
const DARK = paint('#22272e');
const FLOOR = paint('#8f8b84');
const COW = paint('#e9e7e2');
const HAIR = paint('#25211f');
const LION = paint('#cf9f4e');

const [BLUE, TEAL, GREEN, PINK, ROSE, ORANGE, YELLOW, PURPLE, SKY, SCARLET] = ['#5884bd', '#3f9a90', '#5a9c6a', '#e2a6b4', '#cb5f7a', '#e08a4e', '#e6c05c', '#9474b3', '#a3c3dc', '#c04c40'].map((c) => paint(c)) as [Paint, Paint, Paint, Paint, Paint, Paint, Paint, Paint, Paint, Paint];
const CLOTH = [SCARLET, YELLOW, TEAL, PURPLE, ORANGE, BLUE, ROSE, GREEN, WHITE];
const SKIN = ['#d9a272', '#c98b5f', '#7fa6cf', '#e0b48c', '#c98b5f', '#6fae8f'].map((c) => paint(c));
const TRIM = [GREEN, PINK, SKY, YELLOW, TEAL, ROSE, BLUE, ORANGE];
const pick = <T>(list: T[], n: number): T => list[((n % list.length) + list.length) % list.length]!;

/** A paler version of a paint, as on the petals. */
const pastel = (p: Paint): Paint => {
  const v = parseInt(p.colour.slice(1), 16);
  return { ...p, colour: `#${[v >> 16, (v >> 8) & 255, v & 255].map((c) => Math.round(mix(c, 232, 0.45)).toString(16).padStart(2, '0')).join('')}` };
};

/** How far the middle of the tower stands behind its front line. */
const AXIS = -1.21;
/** Half the width and depth of the shaft. */
const [PW, PD] = [2.78, 1.21];
/** The cornice over each storey: half its width and depth, and the height of its lower edge. */
const TIERS: [number, number, number][] = [[3.2, 1.48, 7.62], [2.89, 1.28, 9.52], [2.56, 1.13, 11.26], [2.27, 1.04, 12.8], [2.04, 0.96, 14.23]];
const SLAB = 5.64;
/** Where each storey's doorway starts. */
const SILLS = [6.42, 8.42, 10.28, 11.98, 13.5];
/** Half the hall, its front, and where its arcades end. */
const [HALL, FRONT, BACK] = [6.43, -1.76, -35.4];
const [LIP, SHOULDER, RAIL, ROOFTOP] = [3.42, 3.95, 4.84, 4.3];

interface Work {
  site: Site;
  f: Frame;
  y: number;
  fine: boolean;
}

const spot = ({ f, y }: Work, u: number, n: number, h: number, turn = 0): Place => {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const [x, z] = f.p(u, n);
  // Turned by a quarter, the front looks along +u.
  return new Place(x, z, y + h, f.u[0] * c - f.n[0] * s, f.u[1] * c - f.n[1] * s);
};

/** A wall seen from outside, from (u0, n0) to (u1, n1). */
const face = ({ site, f }: Work, u0: number, n0: number, u1: number, n1: number): Face => new Face(site, f.p(u0, n0), f.p(u1, n1));

/** The four sides of a block: front, +u, back, -u. */
const sides = (w: Work, u0: number, u1: number, n0: number, n1: number): Face[] => [face(w, u0, n1, u1, n1), face(w, u1, n1, u1, n0), face(w, u1, n0, u0, n0), face(w, u0, n0, u0, n1)];

/** A soft shape through ovals: [height, half width, half depth, how far forward]. `front` leaves out the back. */
function oval(mesh: Mesh, at: Place, rows: [number, number, number, number?][], count: number, p: Paint, k = 1, front = false): void {
  mesh.sheet(rows.map(([h, a, b, v = 0]) => Array.from({ length: count + 1 }, (_, i): V3 => {
    const t = front ? mix(0.9, 2.1, i / count) * Math.PI : (i / count) * Math.PI * 2;
    return at.at(Math.cos(t) * a * k * 1.18, (v - Math.sin(t) * b * 1.12) * k, h * k);
  })), p);
}

interface Pose {
  /** Its height standing. */
  tall: number;
  n: number;
  sit?: boolean;
  /** Hair or a turban instead of a crown. */
  bare?: boolean;
  /** Something long in one hand. */
  staff?: 'mace' | 'trident';
  /** High up or round the back: fewer corners in the ride. */
  plain?: boolean;
  cloth?: Paint;
  skin?: Paint;
}

/** A number that looks random, the same every time. */
const mixed = (n: number): number => Math.floor(Math.abs(Math.sin(n * 12.9898 + 4.1) * 43758.5453)) % 997;

/** A painted figure, standing on its spot or sitting on it with one leg down. The front is v > 0. */
function figure({ site, fine }: Work, at: Place, { tall: k, n, sit = false, bare = false, staff, plain = false, cloth = pick(CLOTH, mixed(n)), skin = pick(SKIN, mixed(n + 50)) }: Pose): void {
  const mesh = site.details;
  // The ride leaves out the backs, which stand against a wall.
  const count = fine ? 8 : plain ? 2 : 3;
  const simple = plain && !fine;
  /** The bends of a limb, without the middle one when simple. */
  const bent = <T,>(path: T[]): T[] => (simple ? [path[0]!, path[path.length - 1]!] : path);
  const top = mixed(n + 9) % 4 ? pick(CLOTH, mixed(n) + 1 + (mixed(n + 20) % 7)) : skin;
  const low = sit ? 0.46 : 0;
  const at2 = (u: number, v: number, h: number): V3 => at.at(u * k * 1.15, v * k, (h - low) * k);
  const limb = (path: [number, number, number][], r: [number, number], p: Paint): void => mesh.tube(path.map(([u, v, h]) => at2(u, v, h)), (t) => mix(r[0], r[1], t) * k, fine ? 5 : 3, p);
  const body = (rows: [number, number, number, number?][], p: Paint): void => oval(mesh, at, rows.map(([h, a, b, v]) => [h - low, a, b, v]), count, p, k, !fine);
  const flip = n % 2 ? 1 : -1;
  if (sit) {
    body(bent([[0.46, 0.16, 0.13], [0.52, 0.165, 0.14], [0.58, 0.1, 0.08]]), cloth);
    limb([[flip * 0.07, 0.03, 0.53], [flip * 0.11, 0.27, 0.54], [flip * 0.1, 0.29, 0.3]], [0.07, 0.05], cloth);
    if (!simple) limb([[flip * 0.1, 0.29, 0.32], [flip * 0.1, 0.28, 0.2]], [0.036, 0.03], skin);
    if (fine) limb([[flip * 0.1, 0.25, 0.2], [flip * 0.1, 0.35, 0.18]], [0.035, 0.02], skin);
    limb([[-flip * 0.08, 0.03, 0.53], [-flip * 0.17, 0.23, 0.55], [flip * 0.02, 0.3, 0.54]], [0.068, 0.035], cloth);
  } else {
    body(fine ? [[0, 0.115, 0.09], [0.03, 0.12, 0.095], [0.28, 0.095, 0.075], [0.46, 0.115, 0.085], [0.55, 0.085, 0.065]] : bent([[0, 0.115, 0.09], [0.3, 0.095, 0.075], [0.55, 0.095, 0.07]]), cloth);
    if (fine) body([[0.03, 0.02, 0.02, 0.095], [0.3, 0.035, 0.02, 0.085], [0.52, 0.045, 0.02, 0.075]], shade(cloth, 1.25));
  }
  if (fine) body([[0.515, 0.1, 0.08], [0.545, 0.1, 0.08]], GOLD);
  body(fine ? [[0.54, 0.083, 0.062], [0.65, 0.115, 0.078, 0.008], [0.725, 0.125, 0.065], [0.765, 0.045, 0.04]] : simple ? [[0.54, 0.083, 0.062], [0.74, 0.125, 0.07]] : [[0.54, 0.083, 0.062], [0.7, 0.125, 0.07], [0.77, 0.04, 0.04]], top);
  if (fine) body([[0.715, 0.075, 0.075, 0.012], [0.745, 0.06, 0.055, 0.01]], GOLD);
  body(fine ? [[0.75, 0.033, 0.033], [0.795, 0.034, 0.036], [0.82, 0.056, 0.064, 0.008], [0.875, 0.062, 0.07, 0.006], [0.925, 0.048, 0.055]] : simple ? [[0.75, 0.045, 0.045], [0.92, 0.06, 0.06]] : [[0.75, 0.036, 0.036], [0.84, 0.06, 0.06], [0.92, 0.05, 0.05]], skin);
  if (fine) body([[0.8, 0.045, 0.03, -0.03], [0.86, 0.066, 0.055, -0.018], [0.925, 0.05, 0.05, -0.008]], HAIR);
  const hat = bare ? (n % 2 ? HAIR : pick([WHITE, SCARLET, TEAL], n)) : GOLD;
  body(bare ? (fine ? [[0.89, 0.06, 0.063], [0.93, 0.072, 0.072], [0.98, 0.03, 0.03], [1, 0, 0]] : bent([[0.89, 0.064, 0.066], [0.94, 0.07, 0.07], [1, 0, 0]])) : fine ? [[0.89, 0.06, 0.064], [0.925, 0.063, 0.066], [0.95, 0.045, 0.045], [1.02, 0.03, 0.03], [1.07, 0, 0]] : bent([[0.89, 0.062, 0.064], [0.96, 0.045, 0.045], [1.07, 0, 0]]), hat);
  // One hand raised and one lowered. Which is which goes by turns.
  for (const s of [-1, 1]) {
    const up = !staff && s === flip;
    const hand: [number, number, number] = up ? [s * 0.15, 0.14, 0.7] : sit ? [s * 0.13, 0.17, 0.56] : [s * 0.17, 0.1, 0.45];
    limb(bent([[s * 0.115, 0, 0.715], [s * 0.175, 0.015, 0.59], hand]), [0.036, 0.024], top === skin ? skin : top);
    if (fine) ball(mesh, at2(...hand), [0.03 * k, 0.035 * k, 0.03 * k], skin, 0, 4);
  }
  if (staff === 'mace') {
    limb([[-flip * 0.18, 0.12, 0.5], [-flip * 0.21, 0.13, 0.12]], [0.014, 0.014], GOLD);
    ball(mesh, at2(-flip * 0.21, 0.13, 0.08), [0.045 * k, 0.07 * k, 0.045 * k], GOLD, 0, fine ? 6 : 4);
  } else if (staff) {
    limb([[-flip * 0.2, 0.17, 0.3], [-flip * 0.2, 0.17, 1]], [0.012, 0.012], BRASS);
    for (const s of [-1, 0, 1]) limb([[-flip * 0.2, 0.17, 0.98], [-flip * 0.2 + s * 0.045, 0.17, 1.02], [-flip * 0.2 + s * 0.04, 0.17, 1.12]], [0.012, 0.003], BRASS);
  }
}

/** A lying cow. Its head points along u. */
function cow({ site, fine }: Work, at: Place, k: number, blanket: Paint): void {
  const mesh = site.details;
  const n = fine ? 8 : 4;
  const line = (list: P[]): V3[] => list.map(([u, h]) => at.at(u * k, 0, h * k));
  const round = (radii: number[]) => (t: number): number => {
    const i = Math.min(radii.length - 2, Math.floor(t * (radii.length - 1)));
    return mix(radii[i]!, radii[i + 1]!, t * (radii.length - 1) - i) * k;
  };
  mesh.tube(line(fine ? [[-0.62, 0.24], [-0.52, 0.27], [-0.15, 0.29], [0.2, 0.33], [0.42, 0.42], [0.5, 0.6], [0.56, 0.76]] : [[-0.62, 0.24], [-0.45, 0.28], [0.3, 0.35], [0.56, 0.76]]), round(fine ? [0.05, 0.25, 0.29, 0.28, 0.22, 0.15, 0.1] : [0.12, 0.29, 0.28, 0.12]), n, COW);
  mesh.tube(line(fine ? [[0.46, 0.84], [0.56, 0.84], [0.74, 0.74], [0.86, 0.67]] : [[0.46, 0.84], [0.6, 0.83], [0.86, 0.67]]), round(fine ? [0.03, 0.14, 0.11, 0.07] : [0.06, 0.14, 0.07]), n, COW);
  if (fine) mesh.tube(line([[0.06, 0.5], [0.16, 0.68], [0.26, 0.56]]), round([0.06, 0.11, 0.05]), 5, COW);
  mesh.tube(line([[-0.28, 0.295], [0.02, 0.31]]), 0.3 * k, n, blanket);
  if (fine) mesh.tube(line([[0.4, 0.47], [0.47, 0.5]]), 0.225 * k, n, pick(TRIM, blanket === PINK ? 0 : 5));
  for (const s of [-1, 1]) {
    mesh.tube([at.at(0.42 * k, s * 0.17 * k, 0.09 * k), at.at(0.74 * k, s * 0.2 * k, 0.07 * k)], 0.07 * k, fine ? 5 : 3, COW);
    mesh.tube([at.at(-0.45 * k, s * 0.24 * k, 0.12 * k), at.at(-0.08 * k, s * 0.3 * k, 0.07 * k)], round([0.13, 0.07]), fine ? 5 : 3, COW);
    mesh.tube([at.at(0.5 * k, s * 0.07 * k, 0.92 * k), ...(fine ? [at.at(0.48 * k, s * 0.12 * k, 1.03 * k)] : []), at.at(0.53 * k, s * 0.1 * k, 1.12 * k)], round(fine ? [0.04, 0.03, 0.006] : [0.045, 0.012]), fine ? 4 : 3, HAIR);
    if (fine) mesh.tube([at.at(0.48 * k, s * 0.1 * k, 0.86 * k), at.at(0.43 * k, s * 0.27 * k, 0.83 * k)], round([0.05, 0.015]), 3, COW);
  }
}

/** A lying lion with a dark mane, its head along u. */
function lion({ site, fine }: Work, at: Place, k: number): void {
  const mesh = site.details;
  const n = fine ? 9 : 5;
  mesh.tube(([[-0.75, 0.2], [-0.6, 0.26], [0, 0.27], [0.35, 0.36]] as P[]).map(([u, h]) => at.at(u * k, 0, h * k)), (t) => mix(0.22, 0.27, t) * k, fine ? n : 4, LION);
  ball(mesh, at.at(0.42 * k, 0, 0.56 * k), [0.32 * k, 0.36 * k, 0.32 * k], paint('#8a5f35'), 0, fine ? 10 : 6);
  ball(mesh, at.at(0.62 * k, 0, 0.58 * k), [0.2 * k, 0.21 * k, 0.2 * k], LION, 0, fine ? 8 : 4);
  ball(mesh, at.at(0.79 * k, 0, 0.51 * k), [0.11 * k, 0.09 * k, 0.11 * k], LION, 0, fine ? 6 : 4);
  for (const s of [-1, 1]) mesh.tube([at.at(0.3 * k, s * 0.18 * k, 0.1 * k), at.at(0.85 * k, s * 0.2 * k, 0.07 * k)], 0.08 * k, fine ? 5 : 3, LION);
}

/** The green face with fangs, horns and a crest that tops every arch. */
function mask({ site, fine }: Work, f: Face, m: number, y: number, n: number, s: number): void {
  const mesh = site.details;
  const yaw = Math.atan2(f.uz, f.ux);
  const count = fine ? 7 : 4;
  ball(mesh, f.at(m, y + 0.2 * s, n + 0.02 * s), [0.2 * s, 0.22 * s, 0.17 * s], TEAL, yaw, count);
  if (s > 0.55) for (const k of [-1, 1]) {
    ball(mesh, f.at(m + k * 0.09 * s, y + 0.27 * s, n + 0.16 * s), [0.05 * s, 0.05 * s, 0.05 * s], WHITE, yaw, 4);
    mesh.tube([f.at(m + k * 0.14 * s, y + 0.3 * s, n), f.at(m + k * 0.25 * s, y + 0.42 * s, n), f.at(m + k * 0.2 * s, y + 0.58 * s, n)], (t) => mix(0.055, 0.01, t) * s, fine ? 4 : 3, SCARLET);
    if (fine) mesh.tube([f.at(m + k * 0.08 * s, y + 0.12 * s, n + 0.15 * s), f.at(m + k * 0.09 * s, y - 0.04 * s, n + 0.15 * s)], (t) => mix(0.025, 0.004, t) * s, 3, WHITE);
  }
  if (fine || s > 0.55) mesh.tube([f.at(m, y + 0.36 * s, n), f.at(m, y + 0.62 * s, n)], (t) => mix(0.1, 0.01, t) * s, 4, YELLOW);
}

/** A horseshoe arch standing on y: rings of colour round a niche, a frill, and the green face on top. */
function arch(w: Work, f: Face, m: number, y: number, half: number, tall: number, n: number, colours: [Paint, Paint, Paint], thick = 0.12, frill = false): void {
  const mesh = w.site.details;
  const steps = w.fine ? (half > 0.5 ? 20 : 12) : half > 0.5 ? 8 : 5;
  const point = (t: number, k: number): P => {
    const a = mix(-0.22, 1.22, t) * Math.PI;
    return [m + Math.cos(a) * half * k, y + tall * 0.42 + Math.sin(a) * tall * 0.56 * k];
  };
  const small = !w.fine && half < 0.3;
  const radii = small ? [1, 0.6, 0] : [1, 0.78, 0.56, 0.34];
  radii.slice(0, small ? 2 : 3).forEach((r, ring) => {
    const [a, b] = [n + thick * (1 - ring * 0.22), radii[ring + 1]!];
    for (let i = 0; i < steps; i++) {
      const [t0, t1] = [i / steps, (i + 1) / steps];
      const [p, q, s, u] = [point(t0, r), point(t1, r), point(t1, b), point(t0, b)];
      mesh.panel(f.at(...p, a), f.at(...q, a), f.at(...s, a - thick * 0.22), f.at(...u, a - thick * 0.22), colours[ring]!);
      if (!ring && (w.fine || half > 0.7)) mesh.panel(f.at(...q, a), f.at(...p, a), f.at(...p, n - 0.02), f.at(...q, n - 0.02), shade(colours[0], 0.8));
    }
  });
  const inner = small ? [] : Array.from({ length: steps + 1 }, (_, i) => point(i / steps, 0.35));
  for (let i = 0; i + 1 < inner.length; i++) f.triangle([m, y + tall * 0.2], inner[i]!, inner[i + 1]!, n + thick * 0.4, DEEP, mesh);
  // The two scrolls at its feet.
  if (w.fine || half > 0.5) for (const s of [-1, 1]) ball(mesh, f.at(m + s * half * 0.8, y + tall * 0.12, n + thick * 0.4), [half * 0.26, tall * 0.13, thick * 0.7], colours[1], Math.atan2(f.uz, f.ux), w.fine ? 8 : 4);
  if (frill) {
    const teeth = w.fine ? 17 : 9;
    for (let i = 0; i < teeth; i++) {
      const [p, q, tip] = [point(i / teeth, 0.98), point((i + 1) / teeth, 0.98), point((i + 0.6) / teeth, 1.2)];
      f.triangle(p, q, tip, n + thick * 0.5, colours[0], mesh);
      if (w.fine) f.triangle(q, p, tip, n + thick * 0.4, shade(colours[0], 0.8), mesh);
    }
  }
  mask(w, f, m, y + tall * 0.94, n + thick * 0.5, half > 0.5 ? 0.75 : half * 1.5);
}

/** Rounded petals in changing colours along a sloping edge, `slant` listing [out, height]. */
function petals(f: Face, from: number, to: number, slant: P[], n: number, wide: number, into: Mesh): void {
  const count = Math.max(1, Math.round((to - from) / wide));
  const step = (to - from) / count;
  for (let i = 0; i < count; i++) for (let k = 0; k + 1 < slant.length; k++) {
    const [[o0, y0], [o1, y1]] = [slant[k]!, slant[k + 1]!];
    const [a, b] = [from + step * (i + 0.12), from + step * (i + 0.88)];
    into.panel(f.at(a, y0, o0 + 0.015), f.at(b, y0, o0 + 0.015), f.at(b, y1, o1 + 0.015), f.at(a, y1, o1 + 0.015), pastel(pick([pick(TRIM, n), WHITE, pick(TRIM, n + 2)], i)));
  }
}

/** A net of small diamonds on a sloping surface given by (along, up) from 0 to 1. */
function net(at: (s: number, t: number) => V3, across: number, up: number, p: Paint, into: Mesh): void {
  for (let i = 0; i < across; i++) for (let k = 0; k < up; k++) {
    const [s, t] = [(i + (k % 2 ? 0.75 : 0.25)) / across, (k + 0.5) / up];
    const [a, b] = [0.36 / across, 0.72 / up];
    const [l, r] = [Math.max(0, s - a), Math.min(1, s + a)];
    into.quad(at(s, Math.max(0, t - b / 2)), at(r, t), at(s, Math.min(1, t + b / 2)), at(l, t), p);
  }
}

const POT: P[] = [[0.13, 0], [0.12, 0.06], [0.06, 0.1], [0.09, 0.14], [0.07, 0.18], [0.17, 0.26], [0.19, 0.33], [0.15, 0.4], [0.06, 0.45], [0.1, 0.5], [0.05, 0.54], [0.085, 0.58], [0.05, 0.62], [0.06, 0.68], [0.035, 0.76], [0, 1]];

/** A golden pot with its pointed lid. */
function pot({ site, f, y, fine }: Work, u: number, n: number, h: number, tall: number, wide = 1): void {
  const [x, z] = f.p(u, n);
  const list = fine ? POT : POT.filter((_, i) => i % 2 === 0 || i > 13);
  site.mesh.turned(x, z, list.map(([r, t]): P => [r * tall * wide, y + h + t * tall]), fine ? 12 : 6, BRASS);
}

/** The grey stone gateway under the tower, open from front to back. */
function gateway(w: Work): void {
  const { site, f, y, fine } = w;
  const { mesh, details } = site;
  const [n0, n1] = [AXIS - PD, AXIS + PD];
  const door = 1.38;
  for (const s of [-1, 1]) {
    const [a, b] = s < 0 ? [-PW, -door] : [door, PW];
    const pier = f.rect(a, b, n0, n1);
    mesh.walls(pier, y - 0.3, y + SLAB - 0.4, GRANITE);
    const foot: P[] = [[0.38, y - 0.3], [0.38, y + 0.95], [0.32, y + 1.02], [0.42, y + 1.1], [0.42, y + 1.2], [0.2, y + 1.36], [0.1, y + 1.44], [0.1, y + 2.25], [0.16, y + 2.31], [0.16, y + 2.4], [0, y + 2.52]];
    // Only the outer sides have the moulded foot; it stops at the doorway.
    const line = s < 0 ? [f.p(a + 1.0, n0), f.p(a, n0), f.p(a, n1), f.p(a + 1.0, n1)] : [f.p(b - 1.0, n1), f.p(b, n1), f.p(b, n0), f.p(b - 1.0, n0)];
    sweep(mesh, line, false, foot, PALE);
    for (const v of [0, 1]) {
      const g = v ? face(w, s < 0 ? -1.95 : door, n1, s < 0 ? -door : 1.95, n1) : face(w, s < 0 ? -door : 1.95, n0, s < 0 ? -1.95 : door, n0);
      // The frame of the doorway stands out from the piers, in two steps.
      g.box(0, g.length, y - 0.3, y + 5.08, 0, 0.42, PALE);
      if (fine) for (let h = 0.55; h < 5; h += 0.46) g.quad(0, g.length, y + h, y + h + 0.02, 0.425, GRANITE, details);
    }
    if (fine) for (const g of [face(w, a, n1, b, n1), face(w, b, n0, a, n0), s < 0 ? face(w, a, n0, a, n1) : face(w, b, n1, b, n0)]) for (let h = 2.95, i = 0; h < 5; h += 0.46, i++) {
      g.quad(0, g.length, y + h, y + h + 0.022, 0.006, PLINTH, details);
      for (let l = i % 2 ? 0.5 : 0.95; l < g.length - 0.1; l += 0.95) g.quad(l, l + 0.02, y + h, y + h + 0.46, 0.006, PLINTH, details);
    }
    // A leaf of the timber door, folded back, with brass bells.
    const leaf = s < 0 ? face(w, -door + 0.05, AXIS + 0.55, -door + 0.3, AXIS - 0.8) : face(w, door - 0.3, AXIS - 0.8, door - 0.05, AXIS + 0.55);
    leaf.box(0, leaf.length, y + 0.05, y + 4.6, -0.09, 0, WOOD);
    leaf.quad(leaf.length, 0, y, y + 4.6, 0, WOOD);
    for (let i = 0; i < 4; i++) for (let k = 0; k < 11; k++) {
      const at = leaf.at(((i + 0.5) / 4) * leaf.length, y + 0.45 + k * 0.38, 0.03);
      if (fine) ball(details, at, [0.05, 0.06, 0.05], BRASS, 0, 4);
      else leaf.quad(((i + 0.35) / 4) * leaf.length, ((i + 0.65) / 4) * leaf.length, at[1] - 0.05, at[1] + 0.05, 0.02, GOLD, details);
    }
  }
  // The lintel, with its underside.
  mesh.walls(f.rect(-PW, PW, n0, n1), y + SLAB - 0.4, y + SLAB - 0.3, GRANITE);
  for (const g of [face(w, -1.95, n1, 1.95, n1), face(w, 1.95, n0, -1.95, n0)]) {
    g.box(0, g.length, y + 4.98, y + 5.32, 0, 0.42, PALE);
    g.quad(1.95 - door, 1.95 + door, y + 4.72, y + 5, 0.1, GRANITE);
  }
  mesh.floor(f.rect(-door, door, n0 - 0.4, n1 + 0.4), y + 4.72, DARK, [], true);
  mesh.floor(f.rect(-door, door, n0 - 0.42, n1 + 0.42), y + 0.06, FLOOR);
  // The stone slab that carries the figures.
  const ring = f.rect(-PW, PW, n0, n1);
  sweep(mesh, ring, true, [[0, y + SLAB - 0.55], [0.08, y + SLAB - 0.5], [0.08, y + SLAB - 0.36], [0.2, y + SLAB - 0.3], [0.5, y + SLAB - 0.08], [0.62, y + SLAB], [0.62, y + SLAB + 0.14], [0.5, y + SLAB + 0.24], [0.2, y + SLAB + 0.42]], paint('#535c68'));
  mesh.floor(f.rect(-PW - 0.2, PW + 0.2, n0 - 0.2, n1 + 0.2), y + SLAB + 0.42, paint('#4c6a86'));
}

/** One storey: walls with a doorway, pillars and painted panels, its cornice, and the people on it. */
function storey(w: Work, t: number): void {
  const { site, f, y, fine } = w;
  const { mesh, details } = site;
  const [wide, deep, lip] = TIERS[t]!;
  const sill = SILLS[t]!;
  const floor = t ? TIERS[t - 1]![2] + 0.5 : SLAB + 0.42;
  const [hw, hd] = [wide - 0.36, deep - 0.3];
  const [L, top] = [y + lip, y + lip - 0.12];
  const door = mix(0.38, 0.3, t / 4);
  const middle = wide * 0.35;
  const panel = pick([DEEP, BLUE, GREEN, SCARLET, BLUE], t);
  const walls = sides(w, -hw, hw, AXIS - hd, AXIS + hd);
  const size = [1.62, 1.16, 1.06, 0.95, 0.86][t]!;
  walls.forEach((g, i) => {
    const m = g.length / 2;
    const long = i % 2 === 0;
    const pillar = (l: number, half: number, out: number, p: Paint): void => {
      g.box(l - half, l + half, y + floor, top, 0, out, p, details, false);
      if (fine) g.quad(l - half * 0.35, l + half * 0.35, y + floor + 0.1, top - 0.08, out + 0.006, WHITE, details);
    };
    for (const [a, b] of long ? [[0, m - middle], [m + middle, g.length]] as P[] : [[0, g.length]] as P[]) g.quad(a, b, y + floor, top, 0, shade(panel, i % 2 ? 0.66 : 0.74));
    if (fine) for (let k = 0; k < (long ? 8 : 4); k++) {
      const l = long ? (k < 4 ? 0.3 + k * 0.28 : g.length - 0.3 - (k - 4) * 0.28) : 0.4 + (k * (g.length - 0.8)) / 3;
      for (const h of [0.35, 0.62]) ball(details, g.at(l, mix(y + sill, top, h), 0.01), [0.09, 0.1, 0.02], shade(panel, 1.15), Math.atan2(g.uz, g.ux), 5);
    }
    pillar(0.08, 0.08, 0.07, pick(TRIM, t + 3));
    pillar(g.length - 0.08, 0.08, 0.07, pick(TRIM, t + 3));
    if (long) {
      // The middle stands forward, with the doorway in it.
      const c = new Face(site, g.xz(m - middle, 0.2), g.xz(m + middle, 0.2));
      const h = Math.min(top - 0.06, y + sill + (lip - sill) * 0.9);
      c.bay(0, c.length, y + floor, top, pick([DEEP, TEAL, BLUE, ORANGE, GREEN], t), { w: door * 2, sill: y + sill, head: h, arch: 'flat', depth: 0.7, fill: 'none' });
      c.quad(middle - door, middle + door, y + sill, h, -0.7, DARK);
      for (const s of [-1, 1]) {
        const end = s < 0 ? new Face(site, g.xz(m - middle, 0), g.xz(m - middle, 0.2)) : new Face(site, g.xz(m + middle, 0.2), g.xz(m + middle, 0));
        end.quad(0, 0.2, y + floor, top, 0, pick(TRIM, t));
        c.box(middle + s * (door + 0.06) - 0.06, middle + s * (door + 0.06) + 0.06, y + sill, top, 0, 0.05, pick(TRIM, t + 2), details, false);
        c.box(middle + s * (middle - 0.07) - 0.07, middle + s * (middle - 0.07) + 0.07, y + floor, top, 0, 0.06, pick(TRIM, t + 6), details, false);
      }
      c.box(0.02, c.length - 0.02, y + sill - 0.14, y + sill, 0, 0.12, pick(TRIM, t + 4), details);
    }
  });

  // The cornice: a painted edge, then petals sloping back to the next storey.
  const ring = f.rect(-wide, wide, AXIS - deep, AXIS + deep);
  sweep(mesh, ring, true, [[-0.38, top - 0.06], [-0.22, top], [-0.12, L - 0.05], [-0.04, L - 0.04], [-0.04, L]], DEEP);
  sweep(mesh, ring, true, [[-0.04, L], [0, L + 0.01], [0, L + 0.13], [-0.03, L + 0.15]], pick([YELLOW, GOLD, PINK, SKY, YELLOW], t));
  const slant: P[] = [[-0.03, L + 0.15], [-0.07, L + 0.27], [-0.17, L + 0.38], [-0.3, L + 0.44]];
  sweep(mesh, ring, true, slant, pick([SKY, CREAM, PINK, CREAM, PINK], t));
  mesh.floor(f.rect(-wide + 0.3, wide - 0.3, AXIS - deep + 0.3, AXIS + deep - 0.3), L + 0.44, pick([TEAL, PURPLE, ROSE, BLUE, YELLOW], t));
  sides(w, -wide, wide, AXIS - deep, AXIS + deep).forEach((g, i) => {
    const m = g.length / 2;
    const long = i % 2 === 0;
    if (fine) {
      petals(g, 0.12, g.length - 0.12, slant.slice(0, 3), t + i, 0.2, details);
      for (let l = 0.1; l < g.length - 0.05; l += 0.16) g.quad(l, l + 0.07, L + 0.04, L + 0.11, 0.008, pick([SCARLET, TEAL, BLUE], t), details);
    }
    const colours = (k: number): [Paint, Paint, Paint] => [pick(TRIM, t * 3 + k), pick(TRIM, t * 3 + k + 2), pick(TRIM, t * 3 + k + 5)];
    if (long && t < 4) {
      // A roof of scales over the doorway, with the largest arch.
      const c = new Face(site, g.xz(m - middle - 0.05, 0), g.xz(m + middle + 0.05, 0));
      const at = (s: number, k: number): V3 => c.at(s * c.length, L + 0.17 + k * 0.4, 0.13 - k * k * 0.3);
      c.box(0, c.length, L + 0.02, L + 0.17, -0.1, 0.13, pick(TRIM, t + 1));
      mesh.sheet([0, 0.35, 0.7, 1].map((k) => [at(0, k), at(1, k)]), pick([GREEN, YELLOW, ORANGE, BLUE], t));
      for (const s of [0, 1]) mesh.sheet(s ? [[c.at(c.length, L + 0.17, 0.13), c.at(c.length, L + 0.17, -0.2)], [at(1, 1), c.at(c.length, L + 0.57, -0.25)]] : [[c.at(0, L + 0.17, -0.2), c.at(0, L + 0.17, 0.13)], [c.at(0, L + 0.57, -0.25), at(0, 1)]], pick(TRIM, t + 5));
      c.box(0, c.length, L + 0.55, L + 0.63, -0.3, -0.12, pick(TRIM, t + 4), details);
      if (fine) net((s, k) => { const [a, b, d] = at(s, k); return [a + g.nx * 0.012, b + 0.012, d + g.nz * 0.012]; }, 13, 4, shade(pick([GREEN, YELLOW, ORANGE, BLUE], t), 0.62), details);
      arch(w, c, c.length / 2, L + 0.02, 0.36, 0.52, 0.16, colours(i));
    }
    const spots = long ? [0.17, 0.83] : t > 3 ? [0.5] : [0.24, 0.76];
    if (t < 4) for (const s of spots) arch(w, g, g.length * s, L, 0.2, 0.42, 0.03, colours(i + 1), 0.08);
  });

  // The people. Everyone looks outwards.
  let n = t * 17 + 3;
  for (const s of [1, -1]) {
    const turn = s > 0 ? 0 : Math.PI;
    const out = AXIS + s * hd;
    const behind = s < 0 && t === 0;
    // The ride shows fewer people on the side towards the hall.
    const few = s < 0 && !w.fine;
    for (const e of [-1, 1]) {
      const u = e * (door + 0.28);
      if (behind) continue;
      // Guards at the doorway.
      figure(w, spot(w, u, out + s * 0.34, t ? sill : sill - 0.12, turn), { tall: size, n: n++, plain: t > 0 || s < 0, staff: 'mace' });
      if (t < 4 && !few) figure(w, spot(w, u + e * (t ? 0.33 : 0.46), out + s * 0.3, t ? sill : sill - 0.12, turn), { tall: size * (t ? 0.98 : 1.08), n: n++, plain: t > 0 || s < 0, bare: t < 3 });
      // Someone seated in each panel.
      const mid = e * mix(middle, hw, 0.58);
      figure(w, spot(w, mid, out + s * (t ? 0.16 : 0.42), sill - (t ? 0.12 : 0.02), turn), { tall: size * 1.12, n: n++, plain: t > 0 || s < 0, sit: true });
      if (t > 0 && t < 3 && !few) figure(w, spot(w, mid - e * 0.36, out + s * 0.14, sill - 0.1, turn), { tall: size * 0.72, n: n++, plain: t > 0 || s < 0 });
      if (!t) {
        // A crowd round the seated pair on the lowest storey.
        for (const [du, dn, k, sit] of [[-0.52, 0.2, 0.92, 0], [0.34, 0.24, 1.02, 0], [-0.1, 0.02, 1.06, 0], [0.62, 0.06, 0.98, 0], [-0.42, 0.72, 0.8, 1], [0.48, 0.7, 0.74, 1]] as const) {
          figure(w, spot(w, mid + e * du, out + s * dn, sill - (sit ? 0.12 : 0.2) + (dn < 0.05 ? 0.2 : 0), turn), { tall: size * k * 0.88, n: n++, plain: t > 0 || s < 0, sit: !!sit, bare: n % 4 === 0 });
        }
      }
    }
  }
  for (const s of [-1, 1]) {
    const turn = (s * Math.PI) / 2;
    const out = s * hw;
    figure(w, spot(w, out + s * 0.22, AXIS, sill - 0.12, turn), { tall: size * (t ? 1.1 : 1), n: n++, plain: t > 0, sit: true });
    if (w.fine || t < 3) for (const e of [-1, 1]) figure(w, spot(w, out + s * 0.2, AXIS + e * Math.min(0.5, hd * 0.62), sill - 0.06, turn), { tall: size * (t ? 0.95 : 0.9), n: n++, plain: t > 0, bare: n % 3 === 0 });
    // A large one sits on every corner, over the edge.
    for (const e of [-1, 1]) figure(w, spot(w, s * (hw + 0.2), AXIS + e * (hd + 0.2), sill - (t ? 0.2 : -0.1), turn * (e > 0 ? 0.42 : 1.58)), { tall: size * (t ? 1.32 : 0.92), n: n++, plain: t > 0, sit: true, bare: true });
  }
}

/** The barrel on top, with a great arch at each end and on both sides, and five golden pots. */
function crown(w: Work): void {
  const { site, f, y, fine } = w;
  const { mesh, details } = site;
  const [base, top, half, depth] = [14.66, 16.1, 1.62, 0.74];
  const [x, z] = f.p(0, AXIS);
  const at = (u: number, a: number, k = 1): V3 => {
    const [px, pz] = f.p(u, AXIS + Math.cos(a) * depth * k * (1 + 0.1 * Math.sin(a)));
    return [px, y + base + Math.sin(a) ** 0.85 * (top - base) * k, pz];
  };
  mesh.box(x, z, f.u[0], f.u[1], half * 2 + 0.2, depth * 2 + 0.2, y + 14.6, y + base + 0.04, GREEN);
  const rows = (from: number, to: number, count: number, u0: number, u1: number, k = 1): V3[][] => Array.from({ length: count + 1 }, (_, i) => {
    const a = mix(from, to, i / count);
    return [at(u0, a, k), at(u1, a, k)];
  });
  const bands: [number, number, Paint, number][] = [[0, 0.62, ORANGE, 1], [0.62, 0.74, SKY, 1.03], [0.74, 1, CREAM, 1.02]];
  for (const [a, b, p, k] of bands) for (const s of [0, 1]) {
    // Up one side and down the other, always seen from outside.
    const quarter = Math.PI / 2;
    const list = s ? rows(Math.PI - a * quarter, Math.PI - b * quarter, 5, half, -half, k) : rows(a * quarter, b * quarter, 5, -half, half, k);
    mesh.sheet(list, k === 1 ? paint('#b0472f') : p);
    if (k === 1) net((i, t) => (s ? at(half - i * half * 2, Math.PI - t * b * quarter, 1.012) : at(-half + i * half * 2, t * b * quarter, 1.012)), fine ? 18 : 9, fine ? 6 : 3, ORANGE, details);
  }
  for (let i = -2; i <= 2; i++) pot(w, i * 0.48, AXIS, top - 0.04, 0.82, 0.95);
  for (const s of [1, -1]) {
    // A small shrine under the arch on the long side.
    const g = s > 0 ? face(w, -0.62, AXIS + 0.86, 0.62, AXIS + 0.86) : face(w, 0.62, AXIS - 0.86, -0.62, AXIS - 0.86);
    for (const [k, h0, h1, p] of [[0.04, 14.5, 14.62, BLUE], [-0.02, 14.62, 14.74, SCARLET], [0.05, 14.74, 14.84, YELLOW]] as const) g.box(-k, g.length + k, y + h0, y + h1, -0.4, 0.08 + k, p);
    arch(w, g, g.length / 2, y + 14.84, 0.6, 1.2, -0.12, [BLUE, CREAM, ROSE], 0.2, true);
    pot(w, 0, AXIS + s * 0.86, 14.95, 0.45);

    const end = s > 0 ? face(w, half + 0.1, AXIS + 0.85, half + 0.1, AXIS - 0.85) : face(w, -half - 0.1, AXIS - 0.85, -half - 0.1, AXIS + 0.85);
    for (const [k, h0, h1, p] of [[0.02, 14.5, 14.64, TEAL], [-0.05, 14.64, 14.78, SCARLET], [0.03, 14.78, 14.88, GOLD]] as const) end.box(0.3 - k, end.length - 0.3 + k, y + h0, y + h1, -0.2, 0.16 + k, p);
    arch(w, end, end.length / 2, y + 14.7, 0.84, 1.62, -0.04, [SKY, ORANGE, TEAL], 0.22, true);
    // Close the barrel behind it.
    const rim = Array.from({ length: 9 }, (_, i) => at(s * half, (i / 8) * Math.PI));
    const heart = end.at(end.length / 2, y + base, -0.1);
    mesh.sheet(s > 0 ? [rim, rim.map((): V3 => heart)] : [rim.map((): V3 => heart), rim], DEEP, [1, 1], true);
    // The curling tails: down both sides of the arch, and back over the ridge.
    for (const e of [-1, 1]) {
      const p = (u: number, n: number, h: number): V3 => { const [a, b] = f.p(s * u, AXIS + e * n); return [a, y + h, b]; };
      details.tube([p(1.72, 0.62, 16.1), p(1.76, 0.82, 15.6), p(1.78, 0.9, 15.1), p(1.92, 0.94, 14.76), p(2.08, 0.96, 14.72), p(2.12, 0.96, 14.9)], (t) => mix(0.1, 0.05, t), fine ? 7 : 4, paint('#7396bb'));
    }
    const p = (u: number, h: number): V3 => { const [a, b] = f.p(s * u, AXIS); return [a, y + h, b]; };
    details.tube([p(1.6, 16.1), p(1.5, 16.45), p(1.36, 16.78), p(1.4, 16.95), p(1.54, 16.93), p(1.57, 16.82)], (t) => mix(0.13, 0.04, t), fine ? 7 : 4, paint('#7396bb'));
    details.tube([p(1.66, 16.1), p(1.78, 16.5), p(1.88, 16.85)], (t) => mix(0.2, 0.03, t), fine ? 7 : 4, SCARLET);
  }
}

/** A red pillar with a wide head, set against a wall. */
function pillar({ site, y, fine }: Work, g: Face, l: number, low: number, high: number): void {
  const d = site.details;
  const list: [number, number, number][] = [[0.13, low, low + 0.3], [0.085, low + 0.3, high - 0.72], [0.14, high - 0.72, high - 0.6], [0.09, high - 0.6, high - 0.46], [0.21, high - 0.46, high - 0.38], [0.11, high - 0.38, high - 0.24], [0.18, high - 0.24, high]];
  for (const [r, a, b] of fine ? list : list.filter((_, i) => [0, 1, 4].includes(i))) g.box(l - r, l + r, y + a, y + b, 0, r * 1.1, RED, d);
}

/** A niche with a red roof over it and someone inside. */
function niche(w: Work, g: Face, l: number, n: number): void {
  const { site, y, fine } = w;
  const d = site.details;
  g.quad(l - 0.34, l + 0.34, y + 1.75, y + 2.72, 0.01, DARK, d);
  for (const s of [-1, 1]) g.box(l + s * 0.42 - 0.09, l + s * 0.42 + 0.09, y + 1.75, y + 2.72, 0, 0.2, RED, d);
  const roof = (a: number, b: number, low: number, high: number, out: number, back: number): void => {
    d.panel(g.at(l - a, y + low, out), g.at(l + a, y + low, out), g.at(l + b, y + high, back), g.at(l - b, y + high, back), RED);
    d.panel(g.at(l + a, y + low, out), g.at(l + a, y + low, 0), g.at(l + b, y + high, 0), g.at(l + b, y + high, back), DEEP);
    d.panel(g.at(l - a, y + low, 0), g.at(l - a, y + low, out), g.at(l - b, y + high, back), g.at(l - b, y + high, 0), DEEP);
    d.panel(g.at(l - a, y + low, 0), g.at(l + a, y + low, 0), g.at(l + a, y + low, out), g.at(l - a, y + low, out), DEEP);
  };
  roof(0.76, 0.6, 2.72, 2.98, 0.5, 0.24);
  g.box(l - 0.52, l + 0.52, y + 2.98, y + 3.16, 0, 0.22, DEEP, d);
  roof(0.62, 0.42, 3.16, 3.46, 0.34, 0.14);
  if (fine) for (let i = 0; i < 6; i++) g.box(l - 0.42 + i * 0.15, l - 0.33 + i * 0.15, y + 3.46, y + 3.62, 0, 0.14, RED, d);
  const [x, z] = g.xz(l, 0.1);
  figure(w, new Place(x, z, y + 1.78, g.ux, g.uz), { tall: 0.86, n });
}

/** A block under a dome: a dark moulded foot, cream walls with red pillars, and a ledge for the figures. */
function shrine(w: Work, [u, n]: P, [u0, u1, n0, n1]: [number, number, number, number], big: boolean, seen: boolean[], seed: number): void {
  const { site, f, y, fine } = w;
  const { mesh, details } = site;
  const ring = f.rect(u0, u1, n0, n1);
  sweep(mesh, ring, true, [[0.8, y - 0.2], [0.8, y + 0.25], [0.66, y + 0.34], [0.66, y + 0.5], [0.74, y + 0.58], [0.74, y + 0.68], [0.56, y + 0.8], [0.4, y + 0.88], [0.4, y + 1.08], [0.5, y + 1.2], [0.5, y + 1.3], [0.28, y + 1.4], [0.24, y + 1.5], [0.36, y + 1.6], [0.36, y + 1.68], [0, y + 1.75]], PLINTH);
  mesh.walls(ring, y + 1.7, y + 3.95, CREAM);
  sweep(mesh, ring, true, [[0, y + 3.72], [0.06, y + 3.74], [0.06, y + 3.84], [0.4, y + 3.98], [0.52, y + 4], [0.52, y + 4.14]], CREAM);
  const slant: P[] = [[0.52, y + 4.14], [0.47, y + 4.32], [0.36, y + 4.46], [0.2, y + 4.54]];
  sweep(mesh, ring, true, slant, SKY);
  sweep(mesh, ring, true, [[0.2, y + 4.54], [0.12, y + 4.6], [0.12, y + 4.72], [0.18, y + 4.78], [0.18, y + 4.86], [-0.3, y + 4.86]], TEAL);
  mesh.floor(f.rect(u0 + 0.3, u1 - 0.3, n0 + 0.3, n1 - 0.3), y + 4.86, paint('#4d6f6a'));

  const names = seed * 31;
  sides(w, u0, u1, n0, n1).forEach((g, i) => {
    if (!seen[i]) return;
    const m = g.length / 2;
    const gap = big ? 0.86 : 0.78;
    for (const l of [0.14, m - gap, m + gap, g.length - 0.14]) pillar(w, g, l, 1.75, 3.72);
    niche(w, g, m, names + i);
    if (fine) {
      for (let l = 0.05; l < g.length; l += 0.21) g.box(l, l + 0.1, y + 3.84, y + 3.95, 0.05, 0.36, CREAM, details);
      petals(g, -0.4, g.length + 0.4, slant.slice(0, 3), seed + i, 0.3, details);
    }
    const count = big ? 4 : 3;
    for (let k = 0; k < count; k++) arch(w, g, mix(-0.25, g.length + 0.25, k / (count - 1)), y + 4.02, 0.24, 0.54, 0.46, [pick(TRIM, k + seed + i), pick(TRIM, k + 2), pick(TRIM, k + 5)], 0.1);
    // The figures on the ledge: one seated in the middle, helpers beside it, and animals.
    const [x, z] = g.xz(m, -0.02);
    const here = new Place(x, z, y + 4.86, g.ux, g.uz);
    figure(w, here.moved(0, 0.1), { tall: big ? 2.15 : 1.75, n: names + i * 5 + 1, sit: true });
    // Helpers in a second row, against the drum.
    if (fine || big) for (const s of [-1, 1]) figure(w, here.moved(s * (big ? 1.15 : 0.36), big ? -0.62 : -0.35, big ? 0.35 : 0.2), { tall: big ? 1.35 : 1.05, n: names + i * 5 + 11 + s, plain: true });
    for (const s of [-1, 1]) {
      figure(w, here.moved(s * (big ? 0.72 : 0.56), 0), { tall: big ? 1.42 : 0.98, n: names + i * 5 + 2 + s });
      if (big) cow(w, s > 0 ? here.moved(1.42, -0.22) : new Place(...here.p(-1.42, -0.22), here.y, -here.ux, -here.uz), 0.78, s > 0 ? PINK : GREEN);
      else lion(w, new Place(...here.p(s * 1.12, -0.1), here.y, -g.uz, g.ux), 0.72);
    }
  });
  // One large figure on every corner that shows.
  const corners: [number, number, number, boolean][] = [[u1, n1, 0.25, seen[0]! && seen[1]!], [u1, n0, 0.75, seen[1]! && seen[2]!], [u0, n0, -0.75, seen[2]! && seen[3]!], [u0, n1, -0.25, seen[3]! && seen[0]!]];
  corners.forEach(([a, b, turn, on], i) => {
    if (!on) return;
    const inward = 0.12;
    figure(w, spot(w, a - Math.sign(a - u) * inward, b - Math.sign(b - n) * inward, 4.95, turn * Math.PI), { tall: big ? 2.35 : 1.7, n: names + i * 3 + 4, sit: true, bare: true, staff: big ? 'trident' : undefined, cloth: i % 2 ? BLUE : PINK, skin: SKIN[3] });
  });

  // The stepped drum, eight arches with the green face, and the dome in strips of coloured tiles.
  const [x, z] = f.p(u, n);
  const k = big ? 1 : 0.86;
  const at = (h: number): number => (big ? 6.97 : 6.27) + (h - 6.97) * k;
  const drum = big ? 6.97 : 6.27;
  const around = fine ? 24 : 12;
  const levels: [P[], Paint][] = [
    [[[1.95, 4.8], [1.95, 5.05], [1.8, 5.1]], DEEP], [[[1.8, 5.1], [1.8, 5.35], [1.92, 5.42], [1.92, 5.5]], TEAL], [[[1.92, 5.5], [1.8, 5.54], [1.8, 5.62]], GOLD], [[[1.8, 5.62], [1.74, 5.66], [1.74, drum - 0.92]], paint('#6a3a35')], [[[1.74, drum - 0.92], [1.84, drum - 0.86], [1.84, drum - 0.78], [1.78, drum - 0.75]], CREAM],
    [[[1.78, drum - 0.75], [2, drum - 0.62], [2, drum - 0.52]], GREEN], [[[2, drum - 0.52], [1.86, drum - 0.34], [1.7, drum - 0.28]], PINK], [[[1.7, drum - 0.28], [1.7, drum - 0.12], [1.66, drum - 0.06], [1.6, drum]], TEAL],
  ];
  for (const [list, p] of levels) mesh.turned(x, z, list.map(([r, h]): P => [r * k, y + h]), around, p);
  const curve: P[] = [[1.6, 6.97], [1.76, 7.2], [1.83, 7.55], [1.78, 7.92], [1.65, 8.28], [1.42, 8.62]];
  const strips = fine ? 60 : 20;
  const tones = ['#a9646e', '#93a9c4', '#cbc3bd', '#7a90b5', '#ab6a6c', '#b4c0cb'].map((c) => paint(c));
  for (let i = 0; i < strips; i++) {
    const [a, b] = [(i / strips) * Math.PI * 2, ((i + 1) / strips) * Math.PI * 2];
    mesh.sheet(curve.map(([r, h]) => [a, b].map((t): V3 => [x + Math.cos(t) * r * k, y + at(h), z - Math.sin(t) * r * k])), pick(tones, i));
    // Lines between the rows of tiles.
    if (fine) for (let q = 0; q < 5; q++) for (const v of [0.3, 0.75]) {
      const [[r0, h0], [r1, h1]] = [curve[q]!, curve[q + 1]!];
      const row = (t: number, o: number): V3[] => [a, b].map((s): V3 => [x + Math.cos(s) * (mix(r0, r1, t) * k + o), y + at(mix(h0, h1, t)), z - Math.sin(s) * (mix(r0, r1, t) * k + o)]);
      details.sheet([row(v, 0.022), row(v + 0.14, 0.004)], shade(pick(tones, i), 0.6));
    }
  }
  const collar: [P[], Paint][] = [[[[1.4, 8.6], [1.47, 8.64], [1.47, 8.72], [1.38, 8.76]], paint('#3d5570')], [[[1.38, 8.76], [1.15, 8.98]], SKY], [[[1.15, 8.98], [1.12, 9.04], [0.98, 9.14], [0.6, 9.36], [0.3, 9.5], [0.24, 9.56]], big ? TEAL : ROSE]];
  for (const [list, p] of collar) mesh.turned(x, z, list.map(([r, h]): P => [r * k, y + at(h)]), around, p);
  const petal = fine ? 16 : 8;
  for (let i = 0; i < petal; i++) {
    const a = (i / petal) * Math.PI * 2;
    const p = (t: number, r: number, h: number): V3 => [x + Math.cos(a + (t * Math.PI) / petal) * r * k, y + at(h), z - Math.sin(a + (t * Math.PI) / petal) * r * k];
    // Lotus petals turned up at the tip, and a round boss under each.
    details.sheet([[p(-1, 1.13, 9), p(0, 1.13, 9), p(1, 1.13, 9)], [p(-0.9, 1.1, 9.13), p(0, 1.14, 9.16), p(0.9, 1.1, 9.13)], [p(-0.3, 1.02, 9.24), p(0, 1.1, 9.34), p(0.3, 1.02, 9.24)]], big ? TEAL : ROSE, [1, 1], true);
    if (fine) ball(details, p(1, 1.28, 8.88), [0.1, 0.09, 0.1], PINK, 0, 6);
  }
  pot({ ...w, y: y + at(9.52) - 9.52 }, u, n, 9.5, 1.28 * k);
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * Math.PI * 2;
    const main = i % 2 === 0;
    const r = 1.98 * k;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const g = new Face(site, [x + c * r + s * 0.6, z + s * r - c * 0.6], [x + c * r - s * 0.6, z + s * r + c * 0.6]);
    const half = (big ? 0.46 : 0.4) * (main ? 1 : 0.85);
    g.box(0.6 - half, 0.6 + half, y + drum - 0.35, y + drum - 0.18, -0.5, 0, pastel(pick([ROSE, BLUE], i)), details);
    arch(w, g, 0.6, y + drum - 0.18, half, big ? 1.12 : 0.94, -0.12, [pick([BLUE, SCARLET, TEAL], i), CREAM, pick([ROSE, SKY], i)], 0.18, fine);
    if (main) figure(w, new Place(...g.xz(0.6, 0.02), y + drum - 0.1, g.ux, g.uz), { tall: 0.8, n: names + i, sit: true });
  }
}

/** A wall with one arch cut in scallops, as in the hall's sides. */
function scalloped(g: Face, from: number, to: number, low: number, high: number, wide: number, spring: number, head: number): void {
  const m = (from + to) / 2;
  const h = wide / 2;
  const bow = (cx: number, cy: number, r: number, a: number, b: number): P[] => Array.from({ length: 5 }, (_, i): P => {
    const t = mix(a, b, i / 4) * Math.PI;
    return [cx + Math.cos(t) * r, cy + Math.sin(t) * r];
  });
  const left: P[] = [[-h, low], [-h, spring], ...bow(-h * 0.68, spring, h * 0.32, 1, 0.35).slice(1), ...bow(-h * 0.36, spring + h * 0.42, h * 0.3, 1.05, 0.4), [-h * 0.1, mix(spring + h * 0.7, head, 0.55)], [0, head]];
  const line = [...left, ...left.slice(0, -1).reverse().map(([u, y]): P => [-u, y])];
  const { mesh } = g.work;
  g.quad(from, m - h, low, high, 0, CREAM);
  g.quad(m + h, to, low, high, 0, CREAM);
  for (let i = 0; i + 1 < line.length; i++) {
    const [p, q] = [line[i]!, line[i + 1]!];
    if (q[0] - p[0] > 0.002) mesh.panel(g.at(m + p[0], p[1]), g.at(m + q[0], q[1]), g.at(m + q[0], high), g.at(m + p[0], high), CREAM);
    mesh.panel(g.at(m + p[0], p[1], -0.4), g.at(m + q[0], q[1], -0.4), g.at(m + q[0], q[1]), g.at(m + p[0], p[1]), shade(CREAM, 0.75));
  }
}

/** The red awning, the pierced parapet over it and the red brackets that carry them. */
function eaves(w: Work, line: P[], brackets: P[]): void {
  const { site, f, y, fine } = w;
  const { mesh, details } = site;
  const ring = line.map(([u, n]) => f.p(u, n));
  sweep(mesh, ring, false, [[0, y + 3.36], [1.1, y + LIP - 0.06], [1.26, y + LIP - 0.04], [1.26, y + LIP + 0.1], [1.14, y + LIP + 0.13]], DEEP);
  sweep(mesh, ring, false, [[1.14, y + LIP + 0.13], [0.7, y + LIP + 0.25], [0.3, y + LIP + 0.41], [0, y + SHOULDER + 0.02]], paint('#9a4037'));
  sweep(mesh, ring, false, [[0, y + 3.7], [0, y + RAIL - 0.26], [0.05, y + RAIL - 0.2], [0.05, y + RAIL - 0.12], [0.14, y + RAIL - 0.08], [0.14, y + RAIL], [-0.3, y + RAIL], [-0.3, y + ROOFTOP]], WHITE);
  for (let i = 0; i + 1 < line.length; i++) {
    const g = new Face(site, ring[i]!, ring[i + 1]!);
    for (let l = 0.2; l < g.length - 0.1; l += fine ? 0.3 : 0.6) {
      const h = y + SHOULDER + 0.12;
      g.quad(l, l + 0.12, h, h + 0.16, 0.008, DARK, details);
      if (fine) g.triangle([l, h + 0.16], [l + 0.12, h + 0.16], [l + 0.06, h + 0.23], 0.008, DARK, details);
    }
    for (const [k, l] of brackets) {
      if (k !== i) continue;
      const steps: [number, number, number][] = [[0.34, 3.2, 3.4], [0.26, 3.02, 3.2], [0.18, 2.6, 3.02], [0.12, 2.46, 2.6], [0.17, 2.36, 2.46], [0.06, 2.2, 2.36]];
      for (const [r, a, b] of fine ? steps : steps.filter((_, j) => j !== 1 && j !== 3 && j !== 5)) g.box(l - r, l + r, y + a, y + b, 0, r * 1.3, RED, details);
    }
  }
}

/** The hall: arcades on both sides, wings beside the gate, and green roofs. */
function hall(w: Work): void {
  const { site, f, y, fine } = w;
  const { mesh, details } = site;
  const START = -9.8;
  const bays = 6;
  const bay = (START - BACK) / bays;
  mesh.floor(f.rect(-HALL - 0.5, HALL + 0.5, -38, FRONT), y + 0.16, FLOOR);
  sweep(mesh, f.rect(-HALL - 0.5, HALL + 0.5, -38, FRONT - 1), true, [[0, y - 0.2], [0, y + 0.16]], WHITE);
  mesh.floor(f.rect(-HALL, HALL, -38, FRONT), y + 3.9, CREAM, [], true);
  mesh.floor(f.rect(-HALL + 0.3, HALL - 0.3, -38, FRONT - 0.3), y + ROOFTOP, ROOF);
  for (const s of [-1, 1]) {
    const wall = (a: number, b: number): Face => (s > 0 ? face(w, HALL, a, HALL, b) : face(w, -HALL, b, -HALL, a));
    // From the wing to the first arch, the arches, and the plain end with its lower coping.
    const near = wall(FRONT, START);
    near.quad(0, near.length, y, y + 3.7, 0, CREAM);
    for (const l of [2.6, 5.4]) near.box(l - 0.6, l + 0.6, y + 0.16, y + 2.9, -0.02, 0.02, DARK, details);
    const brackets: P[] = [];
    for (let i = 0; i < bays; i++) {
      const g = wall(START - bay * i, START - bay * (i + 1));
      scalloped(g, 0, g.length, y + 0.16, y + 3.7, 2.9, y + 1.75, y + 3.25);
      const end = s > 0 ? 0 : g.length;
      g.box(Math.max(0, end - 0.24), Math.min(g.length, end + 0.24), y + 0.16, y + 3.5, 0, 0.12, CREAM);
      g.box(Math.max(0, end - 0.32), Math.min(g.length, end + 0.32), y + 0.1, y + 0.4, 0, 0.2, GRANITE);
    }
    const run = FRONT - BACK;
    for (let i = 0; i <= bays; i++) brackets.push([s > 0 ? 1 : 0, s > 0 ? START * -1 + FRONT + bay * i : run - (-START + FRONT + bay * i)]);
    const wing: P = [s > 0 ? 0 : 1, s > 0 ? HALL - PW - 0.35 : 0.35];
    eaves(w, s > 0 ? [[PW, FRONT], [HALL, FRONT], [HALL, BACK]] : [[-HALL, BACK], [-HALL, FRONT], [-PW, FRONT]], [...brackets.slice(0, -1), wing]);
    const last = wall(BACK, -38);
    last.quad(0, last.length, y, y + 3.6, 0, CREAM);
    last.box(0, last.length, y + 3.5, y + 3.66, 0, 0.35, DEEP);
    last.box(0, last.length, y + 3.66, y + 4.1, -0.3, 0.2, RED);

    // The front of the wing, with a round window.
    const g = s > 0 ? face(w, PW, FRONT, HALL, FRONT) : face(w, -HALL, FRONT, -PW, FRONT);
    g.quad(0, g.length, y - 0.3, y + 3.7, 0, CREAM);
    const m = s > 0 ? 4.42 - PW : HALL - 4.42;
    const disc = (r: number, n: number, p: Paint): void => {
      const count = fine ? 24 : 12;
      for (let i = 0; i < count; i++) {
        const [a, b] = [(i / count) * Math.PI * 2, ((i + 1) / count) * Math.PI * 2];
        g.triangle([m, y + 1.57], [m + Math.cos(a) * r, y + 1.57 + Math.sin(a) * r], [m + Math.cos(b) * r, y + 1.57 + Math.sin(b) * r], n, p, details);
      }
    };
    disc(0.52, 0.03, RED);
    for (let i = -2; i <= 2; i++) for (let k = -2; k <= 2; k++) if (Math.abs(i) + Math.abs(k) < 4) g.quad(m + i * 0.145 - 0.05, m + i * 0.145 + 0.05, y + 1.57 + k * 0.145 - 0.05, y + 1.57 + k * 0.145 + 0.05, 0.04, DARK, details);

    // Over it, three seated under an arch, and a keeper with a cow at the corner.
    const u = s * 4.9;
    const h = RAIL;
    const back = face(w, u - 1, FRONT - 0.15, u + 1, FRONT - 0.15);
    arch(w, back, 1, y + h, 0.86, 1.62, -0.1, [ROSE, SKY, YELLOW], 0.2, true);
    back.quad(2, 0, y + h, y + h + 1, -0.13, BLUE);
    for (const [du, k] of [[0, 1.55], [-0.72, 1.2], [0.72, 1.2]] as const) {
      const [x, z] = f.p(u + du, FRONT + 0.02);
      details.box(x, z, f.u[0], f.u[1], 0.5, 0.36, y + h, y + h + 0.36, BLUE);
      figure(w, spot(w, u + du, FRONT + 0.02, h + 0.36), { tall: k, n: 90 + s * 7 + Math.round(du * 3), sit: true });
    }
    figure(w, spot(w, s * 6.2, FRONT - 0.02, h), { tall: 1.3, n: 71 + s, bare: true });
    cow(w, spot(w, s * 6.35, FRONT - 0.95, h, (s * Math.PI) / 4), 0.8, s > 0 ? PINK : GREEN);
    for (let i = 0; i < 8; i++) {
      const n = -5.6 - i * 4.1;
      const [x, z] = f.p(s * (HALL - 0.08), n);
      details.box(x, z, f.u[0], f.u[1], 0.55, 1.15, y + RAIL, y + RAIL + 0.1, DEEP);
      // They all look towards the street.
      const at = spot(w, s * (HALL - 0.08), n, RAIL + 0.1);
      cow(w, new Place(at.x, at.z, at.y, f.n[0], f.n[1]), 0.72, i % 2 ? PINK : GREEN);
    }
    // Pillars inside.
    for (let i = 0; i < 8; i++) {
      const [x, z] = f.p(s * 2.9, -5.2 - i * bay);
      mesh.box(x, z, f.u[0], f.u[1], 0.5, 0.5, y + 0.16, y + 3.9, WHITE);
      details.box(x, z, f.u[0], f.u[1], 0.72, 0.72, y + 3, y + 3.2, RED);
    }
  }
  // The way into the shrine at the far end.
  const inner = face(w, -5.8, -37.4, 5.8, -37.4);
  inner.quad(0, inner.length, y + 0.16, y + 3.9, 0, paint('#7a5a4a'));
  inner.box(5, 6.6, y + 0.16, y + 2.9, 0, 0.2, GOLD);
  inner.quad(5.3, 6.3, y + 0.16, y + 2.5, 0.22, DARK, details);
  // The raised roof behind the tower.
  const [e0, e1] = [-14.4, -2.5];
  mesh.walls(f.rect(-3, 3, e0, e1), y + ROOFTOP - 0.1, y + 5.8, CREAM);
  const raised = f.rect(-3.55, 3.55, e0 - 0.55, e1);
  sweep(mesh, raised, true, [[-0.6, y + 5.78], [0, y + 5.78], [0, y + 5.92]], DEEP);
  sweep(mesh, raised, true, [[0, y + 5.92], [-0.12, y + 6.06], [-0.4, y + 6.2], [-0.8, y + 6.26]], ROOF);
  mesh.floor(f.rect(-2.75, 2.75, e0 + 0.25, e1 - 0.8), y + 6.26, ROOF);
  // A vault, then a low dome over the shrine.
  const vault = (n: number): V3[] => Array.from({ length: 13 }, (_, i): V3 => {
    const a = (i / 12) * Math.PI;
    const [x, z] = f.p(-Math.cos(a) * 2.6, n);
    return [x, y + ROOFTOP - 0.05 + Math.sin(a) * 1.95, z];
  });
  mesh.sheet([vault(-14.5), vault(-27)], ROOF);
  const [x, z] = f.p(0, -29.6);
  const yaw = Math.atan2(f.u[1], f.u[0]);
  const count = fine ? 28 : 16;
  mesh.sheet(Array.from({ length: 8 }, (_, r) => Array.from({ length: count + 1 }, (_, i): V3 => {
    const [a, b] = [(i / count) * Math.PI * 2, (r / 7) * (Math.PI / 2)];
    const [u, n] = [Math.cos(a) * Math.cos(b) * 5.5, -Math.sin(a) * Math.cos(b) * 5.2];
    return [x + u * Math.cos(yaw) - n * Math.sin(yaw), y + ROOFTOP - 0.05 + Math.sin(b) * 2.3, z + u * Math.sin(yaw) + n * Math.cos(yaw)];
  })), ROOF);
}

/** The cream wall with its red coping along the street, and the flat roof behind it. */
function street(w: Work): void {
  const { site, f, y } = w;
  const { mesh, details } = site;
  const [a, b, c]: P[] = [[6.1, 0.75], [10.4, 2.9], [15.5, -18.2]];
  const coping: P[] = [[0, y + 2.2], [0.1, y + 2.22], [0.16, y + 2.3], [0.16, y + 2.4], [0.26, y + 2.46], [0.26, y + 2.56], [0.02, y + 2.86], [0.02, y + 3.06], [-0.4, y + 3.06]];
  const wall = (line: P[]): void => {
    const ring = line.map(([u, n]) => f.p(u, n));
    sweep(mesh, ring, false, [[0, y - 0.6], [0, y + 2.25]], CREAM);
    sweep(mesh, ring, false, coping.slice(0, 7), RED);
    sweep(mesh, ring, false, coping.slice(6), CREAM);
  };
  wall([[HALL, FRONT + 0.1], a!, b!, c!, [12, -19.3]]);
  wall([[12, -23.4], [16.2, -23.8], [15.8, -38.4], [13.9, -38.4]]);
  // Red strips on the side along Pagoda Street.
  for (const [p, q, count] of [[b!, c!, 7], [[16.2, -23.8], [15.8, -38.4], 5]] as [P, P, number][]) {
    const g = face(w, ...p, ...q);
    for (let i = 0; i < count; i++) {
      const l = ((i + 0.5) / count) * g.length;
      g.box(l - 0.2, l + 0.2, y - 0.4, y + 2.22, 0, 0.08, RED, details);
      if (i % 2) cow(w, new Place(...g.xz(l, -0.3), y + 3.06, -g.ux, -g.uz), 0.85, i % 4 === 1 ? PINK : GREEN);
    }
  }
  // Low rooms behind the wall, open to the courtyard under an awning.
  for (const ring of [[a!, b!, c!, [12, -19.3], [7.7, -1.4]], [[16.2, -23.8], [15.8, -38.4], [14, -38.4], [14.2, -23.6]]] as P[][]) {
    const line: Ring = ring.map(([u, n]) => f.p(u, n));
    mesh.floor(line, y + 3, ROOF);
    mesh.floor(line, y + 2.9, CREAM, [], true);
  }
  const court = [f.p(12, -19.3), f.p(7.9, -1.6)];
  sweep(mesh, court, false, [[0, y + 2.5], [0.8, y + 2.52], [0.8, y + 2.64], [0, y + 2.95], [0, y + 3.35], [-0.25, y + 3.35], [-0.25, y + 3]], RED);
  for (let i = 0; i <= 5; i++) mesh.box(...f.p(mix(11.9, 8, i / 5), mix(-19, -1.9, i / 5)), f.u[0], f.u[1], 0.3, 0.3, y, y + 2.9, WHITE);
  // Two cows lie on the corner and a lion guards the gate.
  const corner = new Place(...f.p(9.95, 2.2), y + 3.06, f.u[0], f.u[1]);
  cow(w, new Place(...corner.p(-0.5, 0), corner.y, f.u[0], f.u[1]), 1.45, PINK);
  cow(w, new Place(...corner.p(0.35, -1), corner.y, f.n[0], f.n[1]), 1.45, TEAL);
  lion(w, new Place(...f.p(7.1, 0.95), y + 3.06, -f.u[0], -f.u[1]), 1.25);
}

/** `fine` adds the small ornament that is only worth its triangles close by. */
export function sriMariamman(site: Site, fine = false): void {
  const f = new Frame([161.165, 244.9], [161.165 + 0.122, 244.9 - 0.9925]);
  const w: Work = { site, f, y: groundAt(site, ...f.p(0, 0)), fine };
  gateway(w);
  TIERS.forEach((_, t) => storey(w, t));
  // On the edge of the slab in front: someone seated between two small elephants.
  figure(w, spot(w, 0, 0.32, SLAB + 0.36), { tall: 0.62, n: 1, sit: true, cloth: ROSE });
  for (const s of [-1, 1]) {
    const at = w.y + SLAB + 0.3;
    const [x, z] = f.p(s * 0.46, 0.26);
    ball(site.details, [x, at + 0.16, z], [0.13, 0.13, 0.1], WHITE, 0, 6);
    ball(site.details, [x, at + 0.32, z], [0.08, 0.09, 0.08], WHITE, 0, 6);
    site.details.tube([[x, at + 0.3, z], [...f.p(s * 0.34, 0.32)].flatMap((v, i) => (i ? [at + 0.36, v] : [v])) as V3, [...f.p(s * 0.32, 0.32)].flatMap((v, i) => (i ? [at + 0.5, v] : [v])) as V3], 0.025, 4, WHITE);
  }
  crown(w);
  hall(w);
  shrine(w, [0.93, -43.95], [0.93 - 2.42, 0.93 + 2.42, -46.4, -38], true, [false, true, true, true], 1);
  shrine(w, [-3.6, -40], [-5.42, -1.4, -41.85, -37.6], false, [false, false, true, true], 2);
  shrine(w, [5.46, -40], [3.26, 7.28, -41.85, -37.6], false, [false, true, true, false], 3);
  shrine(w, [11.9, -40], [10.1, 13.7, -41.8, -38.2], false, [true, true, true, true], 4);
  street(w);

  const { walls } = site.blockers;
  const block = (line: P[]): void => line.slice(1).forEach((q, i) => walls.push([...f.p(...line[i]!), ...f.p(...q), w.y - 0.5, w.y + 5]));
  for (const s of [-1, 1]) block([[s * 1.4, 0.4], [s * 3.1, 0.4], [s * 3.1, FRONT], [s * HALL, FRONT], [s * HALL, -38]]);
  block([[-1.4, 0.4], [1.4, 0.4]]);
  block([[HALL, FRONT], [6.1, 0.9], [10.4, 3.1], [15.7, -18.2], [16.4, -23.8], [16, -38.6], [13.9, -42.6], [4, -42.6], [4, -47.2], [-2.2, -47.2], [-2.2, -42.6], [-6.2, -42.6], [-6.2, -38], [-HALL, -38]]);
}

export default {
  models: [{ name: 'Sri Mariamman Temple', tile: TILE, build: sriMariamman }],
  corrections: { [ID]: { hide: true, why: 'Sri Mariamman Temple is modelled by hand' } },
} satisfies Landmark;
