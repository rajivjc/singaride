/**
 * Pieces of a South Indian temple: painted figures, lions, little roofed shrines, gold pots
 * and domes. The lamps that light them after dark are in src/modules/night/places.ts. Everything is drawn at a Place, whose front is v > 0.
 */
import { Place } from '../../chinese.ts';
import type { Mesh, Paint, V3 } from '../../mesh.ts';
import { circle, type P } from '../../shape.ts';
import { paint } from '../kit.ts';

export const GOLD = paint('#c99a35');
export const CREAM = paint('#ddd0ae');
export const PINK = paint('#c79490');
export const ROSE = paint('#a5605f');
export const GREEN = paint('#6d9c85');
export const TEAL = paint('#4f8486');
export const BLUE = paint('#6684a3');
export const MAUVE = paint('#7d6c8e');
const HAIR = paint('#2c2726');

const SKINS = ['#cfa27e', '#7d9db5', '#c4906b', '#d3b08e', '#cba084', '#b9835f'].map((c) => paint(c));
const CLOTHS = ['#9c4a40', '#d2c6a6', '#c49a48', '#5a8a70', '#cdb898', '#b97a55', '#786390', '#b8757f', '#527d8c'].map((c) => paint(c));

export const pick = <T>(list: readonly T[], n: number): T => list[((n % list.length) + list.length) % list.length]!;

const spin = (mesh: Mesh, at: Place, u: number, v: number, profile: P[], sides: number, p: Paint): void => {
  const [x, z] = at.p(u, v);
  mesh.turned(x, z, profile.map(([r, h]): P => [r, at.y + h]), sides, p);
};

/** A slim round limb that thins towards its end. */
const limb = (mesh: Mesh, at: Place, points: V3[], r0: number, r1: number, sides: number, p: Paint): void =>
  mesh.tube(points.map(([u, v, h]) => at.at(u, v, h)), (t) => r0 + (r1 - r0) * t, sides, p);

/** A round cap that ends in a point. */
const tip = (mesh: Mesh, at: Place, u: number, v: number, r: number, low: number, high: number, sides: number, p: Paint): void => {
  const [x, z] = at.p(u, v);
  mesh.pyramid(circle(x, z, r, sides), at.y + low, [x, at.y + high, z], p);
};

/** A figure for the crowd on a tower or in a niche, plain enough to have a hundred of them. */
export function small(mesh: Mesh, at: Place, tall: number, n: number, seated = false): void {
  const k = tall / (seated ? 1.45 : 2);
  const [skin, cloth] = [pick(SKINS, n * 5 + 1), pick(CLOTHS, n * 4)];
  const lean = ((n * 7) % 5 - 2) * 0.03 * k;
  const up = (h: number): number => (h - (seated ? 0.55 : 0)) * k;
  // Folded knees reach out to both sides. Standing cloth hangs to the feet.
  if (seated) limb(mesh, at, [[-0.42 * k, 0.1 * k, 0.12 * k], [0, 0.24 * k, 0.2 * k], [0.42 * k, 0.1 * k, 0.12 * k]], 0.17 * k, 0.17 * k, 4, cloth);
  else spin(mesh, at, 0, 0, [[0.24 * k, 0], [0.19 * k, 0.92 * k]], 5, cloth);
  spin(mesh, at, 0, 0, [[0.2 * k, up(seated ? 0.65 : 0.88)], [0.24 * k, up(1.36)], [0.06 * k, up(1.5)]], 5, skin);
  spin(mesh, at, lean, 0.02 * k, [[0.07 * k, up(1.48)], [0.14 * k, up(1.64)], [0.1 * k, up(1.76)]], 5, skin);
  tip(mesh, at, lean, 0, 0.15 * k, up(1.7), up(2), 4, GOLD);
  for (const s of [-1, 1]) {
    const raised = (n + (s > 0 ? 1 : 0)) % 2 === 0;
    limb(mesh, at, [[s * 0.2 * k, 0, up(1.4)], [s * 0.4 * k, 0.1 * k, up(raised ? 1.2 : 1.12)], [s * (raised ? 0.42 : 0.24) * k, 0.24 * k, up(raised ? 1.52 : 0.98)]], 0.075 * k, 0.05 * k, 3, skin);
  }
}

export interface Pose {
  /** Counts up from one figure to the next, and picks its colours and gestures. */
  n: number;
  seated?: boolean;
  /** 5 sides for a figure on the tower, more for one near the street. */
  sides?: number;
  /** A tall staff in the right hand. */
  staff?: boolean;
}

/** A painted figure `tall` metres high, crown included. */
export function figure(mesh: Mesh, at: Place, tall: number, { n, seated = false, sides = 5, staff = false }: Pose): void {
  const k = tall / (seated ? 1.42 : 2);
  const [skin, cloth, sash] = [pick(SKINS, n * 5 + 1), pick(CLOTHS, n * 4), pick(CLOTHS, n * 7 + 3)];
  const near = sides > 5;
  const hip = (seated ? 0.32 : 0.92) * k;
  if (seated) {
    // Folded legs, one shin in front of the other.
    limb(mesh, at, [[-0.4 * k, 0.12 * k, 0.12 * k], [0, 0.3 * k, 0.13 * k], [0.4 * k, 0.12 * k, 0.12 * k]], 0.13 * k, 0.13 * k, sides, cloth);
    spin(mesh, at, 0, 0, [[0.3 * k, 0], [0.31 * k, 0.16 * k], [0.18 * k, hip]], sides, cloth);
  } else if (near) {
    for (const s of [-1, 1]) {
      const [x, turn] = [s * 0.11 * k, s * 0.05 * k];
      limb(mesh, at, [[x + turn, 0.02 * k, 0.05 * k], [x + turn, 0.03 * k, 0.45 * k], [x, 0, 0.98 * k]], 0.09 * k, 0.16 * k, 6, cloth);
      limb(mesh, at, [[x + turn, -0.05 * k, 0.045 * k], [x + turn * 2, 0.17 * k, 0.035 * k]], 0.06 * k, 0.04 * k, 4, skin);
    }
    // The pleats that hang down in front.
    limb(mesh, at, [[0, 0.17 * k, 0.95 * k], [0, 0.17 * k, 0.6 * k], [0, 0.13 * k, 0.24 * k]], 0.075 * k, 0.03 * k, 4, sash);
  } else spin(mesh, at, 0, 0, [[0.2 * k, 0], [0.17 * k, 0.45 * k], [0.21 * k, 0.95 * k]], sides, cloth);
  const up = (h: number): number => hip + h * k;
  spin(mesh, at, 0, 0, [[0.2 * k, up(-0.04)], [0.21 * k, up(0.03)], [0.17 * k, up(0.09)]], sides, sash);
  spin(mesh, at, 0, 0, [[0.16 * k, up(0.06)], [0.15 * k, up(0.2)], [0.215 * k, up(0.42)], [0.17 * k, up(0.52)], [0.07 * k, up(0.57)], [0.062 * k, up(0.63)]], sides, skin);
  spin(mesh, at, 0, 0.012 * k, near
    ? [[0.05 * k, up(0.6)], [0.105 * k, up(0.67)], [0.12 * k, up(0.75)], [0.1 * k, up(0.83)]]
    : [[0.06 * k, up(0.6)], [0.12 * k, up(0.72)], [0.1 * k, up(0.83)]], sides, skin);
  // A tall gold crown over dark hair.
  spin(mesh, at, 0, -0.01 * k, [[0.13 * k, up(0.79)], [0.135 * k, up(0.84)], [0.1 * k, up(0.9)], [0.085 * k, up(1)], [0, up(1.1)]], sides, GOLD);
  if (near) {
    spin(mesh, at, 0, -0.05 * k, [[0.09 * k, up(0.58)], [0.13 * k, up(0.7)], [0.1 * k, up(0.82)]], sides, HAIR);
    // A garland to the waist, and a broad collar.
    for (const s of [-1, 1]) limb(mesh, at, [[s * 0.12 * k, 0.08 * k, up(0.55)], [s * 0.14 * k, 0.2 * k, up(0.36)], [s * 0.02 * k, 0.21 * k, up(0.12)]], 0.03 * k, 0.04 * k, 4, pick(CLOTHS, n + 1));
    spin(mesh, at, 0, 0.01 * k, [[0.2 * k, up(0.46)], [0.13 * k, up(0.57)]], sides, GOLD);
  }
  for (const s of [-1, 1]) {
    // One hand raised in blessing and the other lowered, by turns.
    const raised = staff && s > 0 ? true : (n + (s > 0 ? 1 : 0)) % 2 === 0;
    const elbow: V3 = [s * 0.34 * k, 0.04 * k, up(raised ? 0.3 : 0.26)];
    const hand: V3 = raised ? [s * 0.37 * k, 0.2 * k, up(0.55)] : [s * 0.27 * k, 0.24 * k, up(0.1)];
    limb(mesh, at, [[s * 0.2 * k, 0, up(0.48)], elbow, hand], 0.065 * k, 0.04 * k, near ? 5 : 3, skin);
    if (near) limb(mesh, at, [[s * 0.26 * k, 0.015 * k, up(0.4)], [s * 0.285 * k, 0.022 * k, up(0.36)]], 0.075 * k, 0.075 * k, 6, GOLD);
  }
  if (staff) {
    const base = seated ? -0.02 * k : 0;
    limb(mesh, at, [[0.4 * k, 0.22 * k, base], [0.38 * k, 0.21 * k, up(1.2)]], 0.018 * k, 0.018 * k, 4, GOLD);
    spin(mesh, at, 0.38 * k, 0.21 * k, [[0.02 * k, up(1.16)], [0.06 * k, up(1.24)], [0, up(1.42)]], 4, GOLD);
  }
}

/** A gold water pot with its pointed lid, the finial of every temple roof. */
export function pot(mesh: Mesh, [x, y, z]: V3, tall: number, sides = 6): void {
  const r = tall * 0.24;
  mesh.turned(x, z, [[r * 0.5, y], [r * 0.35, y + tall * 0.12], [r, y + tall * 0.34], [r * 0.8, y + tall * 0.5], [r * 0.3, y + tall * 0.6]], sides, GOLD);
  mesh.pyramid(circle(x, z, r * 0.5, sides), y + tall * 0.6, [x, y + tall, z], GOLD);
}

/** A lion lying with its head up. It looks along +u, or along -u when `flip` is set. */
export function lion(mesh: Mesh, at: Place, long: number, flip = false): void {
  const k = long / 2;
  const d = flip ? -1 : 1;
  const [fur, mane] = [paint('#c9904a'), paint('#8f5228')];
  const go = (points: V3[], r: number[], sides: number, p: Paint): void =>
    mesh.tube(points.map(([u, v, h]) => at.at(u * k * d, v * k * d, h * k)), (t) => {
      const i = Math.min(r.length - 2, Math.floor(t * (r.length - 1)));
      return (r[i]! + (r[i + 1]! - r[i]!) * (t * (r.length - 1) - i)) * k;
    }, sides, p);
  go([[-0.92, 0, 0.2], [-0.8, 0, 0.27], [-0.35, 0, 0.3], [0.1, 0, 0.36], [0.42, 0, 0.46], [0.55, 0, 0.56]], [0.03, 0.24, 0.24, 0.23, 0.27, 0.12], 6, fur);
  go([[0.36, 0, 0.5], [0.44, 0, 0.62], [0.58, 0, 0.72], [0.7, 0, 0.76]], [0.12, 0.33, 0.35, 0.14], 7, mane);
  go([[0.62, 0, 0.77], [0.74, 0, 0.77], [0.84, 0, 0.72], [0.98, 0, 0.67], [1.0, 0, 0.67]], [0.1, 0.19, 0.17, 0.105, 0.02], 6, fur);
  go([[0.985, 0, 0.7], [1.02, 0, 0.695]], [0.045, 0.02], 4, mane);
  for (const s of [-1, 1]) {
    go([[0.4, s * 0.17, 0.2], [0.62, s * 0.18, 0.08], [0.95, s * 0.17, 0.07], [1.02, s * 0.17, 0.06]], [0.13, 0.085, 0.09, 0.03], 4, fur);
    go([[-0.75, s * 0.2, 0.22], [-0.45, s * 0.26, 0.2], [-0.25, s * 0.27, 0.08], [0, s * 0.27, 0.06]], [0.14, 0.17, 0.09, 0.05], 4, fur);
    go([[0.66, s * 0.15, 0.93], [0.64, s * 0.2, 1.02]], [0.07, 0.03], 3, fur);
  }
  go([[-0.9, 0, 0.2], [-1.02, 0.2, 0.1], [-0.82, 0.42, 0.06], [-0.6, 0.46, 0.06]], [0.045, 0.035, 0.035, 0.03], 3, fur);
  go([[-0.62, 0.46, 0.06], [-0.48, 0.47, 0.06], [-0.44, 0.47, 0.06]], [0.03, 0.08, 0.02], 4, mane);
}

/** An arch of `r` metres with a painted band: a horseshoe over a niche. */
export function horseshoe(mesh: Mesh, at: Place, u: number, v: number, h: number, r: number, thick: number, p: Paint, n = 9, sides = 3): void {
  mesh.tube(Array.from({ length: n + 1 }, (_, i): V3 => {
    const a = -0.25 + (i / n) * (Math.PI + 0.5);
    return at.at(u + Math.cos(a) * r, v, h + Math.sin(a) * r);
  }), thick, sides, p);
}

/** A barrel roof along u with rounded ends and gold pots on its ridge. `high` is measured from its eaves. */
export function barrel(mesh: Mesh, at: Place, long: number, deep: number, high: number, roof: Paint, end: Paint, pots: number, arc = 8): void {
  const section = Array.from({ length: arc + 1 }, (_, i): P => {
    const a = (i / arc) * Math.PI;
    // A little wider above the eaves than at them, like a boat upside down.
    return [Math.cos(a) * (deep / 2) * (1 + 0.16 * Math.sin(a * 2) * Math.sign(Math.cos(a) || 1)), Math.sin(a) ** 0.8 * high];
  });
  const line = (u: number): V3[] => section.map(([v, h]) => at.at(u, v, h));
  mesh.sheet([line(-long / 2), line(long / 2)], roof, [1, 1], true);
  for (const s of [-1, 1]) {
    const u = (s * long) / 2;
    const rim = line(u);
    mesh.sheet([rim.map((_, i) => at.at(u, section[i]![0], 0)), rim], end, [1, 1], true);
  }
  for (let i = 0; i < pots; i++) pot(mesh, at.at(((i + 0.5) / pots - 0.5) * long * 0.9, 0, high * 0.97), high * 0.62, 5);
}

const ROOFS = [GREEN, MAUVE, PINK, BLUE];

/**
 * A small shrine on top of a wall, with a figure in its niche. Goes from the wall up.
 * The solid parts go into `mesh` and the rest into `details`.
 */
export function miniature(mesh: Mesh, details: Mesh, at: Place, wide: number, tall: number, n: number): void {
  const [body, roof, trim] = [pick([TEAL, ROSE, BLUE, MAUVE], n), pick(ROOFS, n), pick([PINK, GREEN, CREAM], n)];
  const deep = Math.min(0.9, wide * 0.5);
  const eaves = tall * 0.58;
  at.box(mesh, 0, 0, wide, deep, 0, tall * 0.09, trim);
  at.box(mesh, 0, -deep * 0.3, wide * 0.8, deep * 0.36, tall * 0.09, eaves, body);
  for (const s of [-1, 1]) {
    at.box(mesh, s * wide * 0.4, 0, wide * 0.13, deep * 0.8, tall * 0.09, eaves, trim);
    for (const [h, more] of [[0.09, 0.05], [0.5, 0.04], [0.54, 0.08]] as const) at.box(details, s * wide * 0.4, 0, wide * 0.13 + more, deep * 0.8 + more, tall * h, tall * h + tall * 0.035, GOLD);
  }
  at.box(mesh, 0, 0, wide * 1.06, deep * 1.05, eaves, eaves + tall * 0.05, trim);
  at.box(details, 0, 0, wide * 1.12, deep * 1.2, eaves + tall * 0.05, eaves + tall * 0.075, CREAM);
  barrel(mesh, at.moved(0, 0, eaves + tall * 0.07), wide * 0.98, deep * 0.95, tall * 0.23, roof, trim, 0);
  for (let i = 0; i < 3; i++) pot(details, at.at((i - 1) * wide * 0.3, 0, tall * 0.87), tall * 0.17, 5);
  // The horseshoe in front of the roof, with scrolls at its feet.
  horseshoe(details, at, 0, deep * 0.5, eaves + tall * 0.03, wide * 0.27, wide * 0.045, GOLD);
  horseshoe(details, at, 0, deep * 0.47, eaves + tall * 0.03, wide * 0.2, wide * 0.05, trim, 8);
  for (const s of [-1, 1]) spin(details, at, s * wide * 0.33, deep * 0.5, [[0, eaves - tall * 0.06], [wide * 0.07, eaves], [0, eaves + tall * 0.07]], 5, pick(ROOFS, n + 1));
  small(details, at.moved(0, deep * 0.12, tall * 0.09), tall * (n % 2 ? 0.47 : 0.41), n * 2 + 1, n % 2 === 0);
}

/** A ribbed dome on eight sides, with seated figures round its foot. `y` is where it starts. */
export function dome(mesh: Mesh, details: Mesh, [x, y, z]: V3, r: number, n: number): void {
  const eight = (k: number): ReturnType<typeof circle> => circle(x, z, r * k, 8);
  mesh.prism(eight(1.08), y, y + r * 0.16, CREAM, CREAM);
  mesh.prism(eight(0.86), y + r * 0.16, y + r * 0.72, pick([ROSE, MAUVE, TEAL], n), CREAM);
  mesh.prism(eight(1), y + r * 0.72, y + r * 0.84, GREEN, CREAM, true);
  const profile: P[] = [[0.8, 0.84], [0.96, 1.02], [1, 1.22], [0.93, 1.45], [0.74, 1.68], [0.48, 1.86], [0.26, 1.96]];
  mesh.turned(x, z, profile.map(([k, h]): P => [k * r, y + h * r]), 16, pick([TEAL, ROSE, GREEN], n));
  mesh.turned(x, z, [[r * 0.3, y + r * 1.93], [r * 0.36, y + r * 2], [r * 0.16, y + r * 2.1]], 10, PINK);
  pot(mesh, [x, y + r * 2.06, z], r * 0.85, 8);
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.5) / 12) * Math.PI * 2;
    details.tube(profile.map(([k, h]): V3 => [x + Math.cos(a) * r * k * 1.01, y + h * r, z + Math.sin(a) * r * k * 1.01]), (t) => r * (0.085 - t * 0.05), 3, pick([CREAM, PINK, GOLD, GREEN], i));
  }
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * Math.PI * 2;
    const out = (k: number): P => [x + Math.cos(a) * r * k, z + Math.sin(a) * r * k];
    const spot = new Place(...out(0.95), y + r * 0.16, Math.sin(a), -Math.cos(a));
    if (i % 2) small(details, spot, r * 0.62, i + n, true);
    else horseshoe(details, new Place(...out(0.99), y, Math.sin(a), -Math.cos(a)), 0, 0, r * 1.02, r * 0.24, r * 0.06, GOLD);
  }
}
