/**
 * Masjid Jamae (Chulia) on South Bridge Road: a green gate under a thick rounded cornice, two slim
 * square minarets of seven storeys with ribbed domes, a pierced screen between them, a wall with oval
 * lattice windows, and prayer halls with tiled roofs that are turned away from the street.
 *
 * The gate, the wall and the height of the roofs are measured from three openly licensed photos, with
 * the mapped front of the gate and its neighbour as the scale. They agree to about 0.2 m. The halls
 * stand on the mapped outline. No photo shows their walls or their far end, so these are plain.
 * The wall has its real four bays, a little narrower than in the photos, to fit the map.
 */
import { type Hole, cutWall } from '../cutwall.ts';
import type { Site } from '../generic.ts';
import type { Mesh, Paint, V3 } from '../mesh.ts';
import { Face } from '../relief.ts';
import { type P, type Ring, circle, inset, orient } from '../shape.ts';
import { lowest } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { mix, paint } from './kit.ts';

const [TILE, ID] = ['114_115', 'bee0f115'];
const GREEN = paint('#86ab8c');
const DEEP = paint('#7a9f82');
const TRIM = paint('#dde3d5');
const PANEL = paint('#d3dccb');
const REVEAL = paint('#d8cfc6');
const SCREEN = paint('#c3d8c4');
const DARK = paint('#33403a');
const DOOR = paint('#2c3532');
const LEAF = paint('#4a5752');
const WALL = paint('#c5d0bd');
const ROOF = paint('#a9573a', 'tiles');
const FLAT = paint('#a9aba0', 'roof');

/** The middle of the gate's front, and the street to the right as you face the gate. */
const [X, Z, UX, UZ] = [195.7, 190.75, 0.479, -0.878];
/** From right along the street and out towards it to the tile. */
const spot = ([u, v]: P): P => [X + UX * u - UZ * v, Z + UZ * u + UX * v];
const ringOf = (points: P[]): Ring => orient(points.map(spot));
const face = (mesh: Mesh, a: P, b: P): Face => new Face(mesh, spot(a), spot(b));

/** The top of the gate, and the white bands of a minaret, from the lowest to the top of its lattice. */
const TOP = 5.1;
const BANDS = [6.12, 7.14, 8.17, 9.2, 10.23, 11.27, 12.27, 12.64, 13.2];
/** How far the minarets stand from the middle and behind the front. */
const [ASIDE, BEHIND] = [2.55, -0.85];

/** The gate's plan along its front, from left to right: a pier with cut corners at each end. */
const PLAN: P[] = (() => {
  const half: P[] = [[-3.6, -2.2], [-3.6, -0.65], [-3.1, -0.1], [-2.35, -0.1], [-1.95, -0.5], [-1.8, -0.62], [-1.62, -0.58], [-1.45, -0.42]];
  return [...half, ...[...half].reverse().map(([u, v]): P => [-u, v])];
})();

/** A line moved out by `by` metres, with its corners kept sharp. */
function moved(line: P[], by: number): P[] {
  const normal = (a: P, b: P): P => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
  };
  return line.map((p, i): P => {
    const before = normal(line[Math.max(0, i - 1)]!, line[Math.max(1, i)]!);
    const after = normal(line[Math.min(line.length - 2, i)]!, line[Math.min(line.length - 1, i + 1)]!);
    const k = Math.max(0.6, 1 + before[0] * after[0] + before[1] * after[1]);
    return [p[0] + ((before[0] + after[0]) / k) * by, p[1] + ((before[1] + after[1]) / k) * by];
  });
}

const at = (p: P, y: number): V3 => {
  const [x, z] = spot(p);
  return [x, y, z];
};

/** The outline of an arched opening as a fan of flat pieces. */
function arched(f: Face, u: number, half: number, foot: number, spring: number, out: number, p: Paint, n: number): void {
  f.flat(u - half, u + half, foot, spring, out, p);
  const i = f.mesh.vertex(f.at(u, spring, out), [0.5, 0], p);
  for (let k = 0; k <= n; k++) f.mesh.vertex(f.at(u + Math.cos((k / n) * Math.PI) * half, spring + Math.sin((k / n) * Math.PI) * half, out), [k / n, 1], p);
  for (let k = 1; k <= n; k++) f.mesh.triangle(i, i + k, i + k + 1);
}

function diamond(f: Face, u: number, y: number, w: number, h: number, out: number, p: Paint): void {
  f.mesh.panel(f.at(u, y - h, out), f.at(u + w, y, out), f.at(u, y + h, out), f.at(u - w, y, out), p);
}

function lattice(f: Face, [u0, u1]: P, [y0, y1]: P, step: P, out: number, p: Paint): void {
  const n = Math.round((u1 - u0) / step[0]);
  const rows = Math.round((y1 - y0) / step[1]) * 2 - 1;
  for (let r = 0; r < rows; r++) {
    const odd = r % 2;
    for (let i = 0; i < n - odd; i++) diamond(f, u0 + ((i + 0.5 + odd / 2) / n) * (u1 - u0), y0 + ((r + 1) / (rows + 1)) * (y1 - y0), step[0] * 0.36, step[1] * 0.38, out, p);
  }
}

function minaret({ mesh, details }: Site, s: number, g: number, fine: boolean): void {
  const middle: P = [s * ASIDE, BEHIND];
  const [x, z] = spot(middle);
  /** Half the width at a height: the shaft gets a little thinner towards its top. */
  const half = (h: number): number => mix(0.76, 0.49, (h - TOP) / (BANDS[8]! - TOP));
  const square = (r: number): Ring => ringOf([[middle[0] - r, middle[1] - r], [middle[0] + r, middle[1] - r], [middle[0] + r, middle[1] + r], [middle[0] - r, middle[1] + r]]);
  const band = (h: number, out: number, tall: number): void => mesh.prism(square(half(h) + out), g + h - tall / 2, g + h + tall / 2, TRIM, TRIM, true);
  mesh.loft(square(half(TOP)), g + TOP - 0.1, square(half(BANDS[8]!)), g + BANDS[8]!, GREEN);
  BANDS.forEach((h, i) => {
    band(h, i === 8 ? 0.11 : 0.07, 0.07);
    if (fine) band(h - 0.07, i === 8 ? 0.06 : 0.035, 0.05);
  });
  mesh.floor(square(half(BANDS[8]!) + 0.08), g + BANDS[8]! + 0.04, TRIM);

  const corners: P[] = [[-1, 1], [1, 1], [1, -1], [-1, -1]];
  corners.forEach((a, k) => {
    const b = corners[(k + 1) % 4]!;
    /** One side at a height, as wide as the shaft is there. */
    const side = (h: number): Face => face(details, [middle[0] + a[0] * half(h), middle[1] + a[1] * half(h)], [middle[0] + b[0] * half(h), middle[1] + b[1] * half(h)]);
    [TOP - 0.12, ...BANDS.slice(0, 6)].forEach((h) => {
      // Two arched openings, each in a square hollow.
      const f = side(h + 0.3);
      for (const q of [-1, 1]) {
        const u = f.length / 2 + q * f.length * 0.205;
        if (fine) f.flat(u - 0.15, u + 0.15, g + h + 0.27, g + h + 0.83, 0.012, DEEP);
        arched(f, u, 0.075, g + h + 0.32, g + h + 0.6, 0.022, DARK, fine ? 6 : 2);
      }
    });
    const f = side(BANDS[7]! + 0.05);
    f.flat(0.12, f.length - 0.12, g + BANDS[7]! + 0.08, g + BANDS[8]! - 0.08, 0.01, TRIM);
    lattice(f, [0.13, f.length - 0.13], [g + BANDS[7]! + 0.09, g + BANDS[8]! - 0.09], fine ? [0.115, 0.13] : [0.24, 0.26], 0.022, DARK);
  });

  // A dome like a ribbed bulb, with a small urn and a spike.
  const foot = g + BANDS[8]! + 0.04;
  const profile: P[] = [[0.48, 0], [0.54, 0.08], [0.57, 0.2], [0.56, 0.33], [0.49, 0.5], [0.36, 0.67], [0.2, 0.82], [0.09, 0.93]];
  const ribs = fine ? 20 : 0;
  const n = ribs ? ribs * 2 : 12;
  mesh.sheet(profile.map(([r, h]) => Array.from({ length: n + 1 }, (_, i): V3 => {
    const angle = (i / n) * Math.PI * 2;
    const q = r * (ribs && i % 2 ? 0.93 : 1);
    return [x + Math.cos(angle) * q, foot + h, z - Math.sin(angle) * q];
  })), GREEN);
  mesh.turned(x, z, [[0.09, foot + 0.92], [0.12, foot + 0.98], [0.06, foot + 1.02], [0.11, foot + 1.11], [0.05, foot + 1.17], [0.08, foot + 1.23], [0.025, foot + 1.3], [0.015, foot + 1.66], [0, foot + 1.68]], fine ? 12 : 6, GREEN);
}

/** The gate: two piers with cut corners and white bands, a pale wall with an arch, and the rounded cornice. */
function gate(site: Site, g: number, fine: boolean): void {
  const { mesh, details } = site;
  const NECK = 4.12;
  for (const s of [-1, 1]) {
    const pier: P[] = [[-3.6, -2.2], [-3.6, -0.65], [-3.1, -0.1], [-2.35, -0.1], [-1.9, -0.55], [-1.9, -2.2]].map(([u, v]): P => [u! * s, v!]);
    const ring = ringOf(pier);
    mesh.walls(ring, g - 0.3, g + NECK, GREEN);
    for (const h of [0.1, 1.1, 2.08, 3.04, 4]) mesh.prism(inset(ring, -0.045), g + h - 0.035, g + h + 0.035, TRIM, TRIM, true);
  }
  const f = face(mesh, [-1.95, -0.6], [1.95, -0.6]);
  const m = f.length / 2;
  const arch: Hole = { at: m, wide: 3.15, low: 0, high: 3.66, arch: true, deep: 0.55 };
  cutWall(f, g, [0, f.length], [0, NECK + 0.1], PANEL, [arch], { side: REVEAL, steps: fine ? 24 : 10 });
  const inner = face(mesh, [-1.95, -1.15], [1.95, -1.15]);
  cutWall(inner, g, [0, inner.length], [0, NECK + 0.1], REVEAL, [{ at: m, wide: 2.5, low: 0, high: 3.3, arch: true, deep: 0.3, fill: DOOR }], { side: REVEAL, steps: fine ? 24 : 10 });
  f.block(m - 1.6, m + 1.6, g - 0.1, g + 0.06, -0.85, 0.12, REVEAL);
  // The two leaves of the door, with their upright bars.
  const door = inner.on(details);
  const bars = fine ? 16 : 8;
  for (let i = 0; i <= bars; i++) {
    const u = (i / bars - 0.5) * 2.4;
    door.flat(m + u - 0.02, m + u + 0.02, g + 0.1, g + 2.05 + Math.sqrt(Math.max(0, 1.5 - u * u)) * 0.95, -0.28, LEAF);
  }
  for (const h of [0.15, 1.05, 2.05]) door.flat(m - 1.24, m + 1.24, g + h, g + h + 0.06, -0.27, LEAF);

  // The cornice: a neck, two small steps and a thick rounded roll.
  const profile: P[] = fine
    ? [[0, 4.08], [0.07, 4.12], [0.07, 4.2], [0.13, 4.24], [0.2, 4.3], [0.2, 4.38], [0.31, 4.42], [0.36, 4.5], [0.385, 4.6], [0.38, 4.72], [0.34, 4.84], [0.26, 4.95], [0.14, 5.04], [0, 5.08], [-0.1, TOP]]
    : [[0, 4.08], [0.07, 4.2], [0.2, 4.38], [0.36, 4.48], [0.385, 4.66], [0.3, 4.9], [0.1, 5.06], [-0.1, TOP]];
  mesh.sheet(profile.map(([out, h]) => moved(PLAN, out).map((p) => at(p, g + h))), GREEN);
  mesh.floor(ringOf(moved(PLAN, -0.08)), g + TOP - 0.005, FLAT);
  const back = face(mesh, [3.6, -2.2], [-3.6, -2.2]);
  back.flat(0, back.length, g, g + TOP, 0, GREEN);
}

/** The pierced screen between the minarets: small columns, two round turrets with domes, and lattice at the sides. */
function screen({ mesh, details }: Site, g: number, fine: boolean): void {
  const v = -0.95;
  const [y0, y1, y2] = [g + TOP, g + 6.18, g + 6.98];
  const f = face(mesh, [-1.9, v], [1.9, v]);
  const d = f.on(details);
  const m = f.length / 2;
  f.block(0, f.length, y0, y2, -0.24, 0, SCREEN, true);
  for (const y of [y0 + 0.22, y0 + 0.62, y1 - 0.03, y2 - 0.05]) f.block(0, f.length, y, y + 0.06, 0, 0.06, TRIM);
  for (const s of [-1, 1]) {
    const [u0, u1] = s < 0 ? [0.02, m - 0.95] : [m + 0.95, f.length - 0.02];
    lattice(d, [u0, u1], [y1 + 0.06, y2 - 0.07], fine ? [0.145, 0.19] : [0.23, 0.3], 0.012, DARK);
    // Small arched openings in two rows below the lattice, and between the turrets.
    const row = (a: number, b: number, foot: number, spring: number, step: number, wide: number): void => {
      const n = Math.max(1, Math.round((b - a) / step));
      for (let i = 0; i < n; i++) arched(d, a + ((i + 0.5) / n) * (b - a), wide / 2, foot, spring, 0.014, DARK, fine ? 5 : 2);
    };
    row(u0, u1, y0 + 0.31, y0 + 0.53, 0.2, 0.09);
    row(u0, u1, y0 + 0.72, y0 + 0.96, 0.2, 0.1);
    if (fine) row(u0, u1, y0 + 0.05, y0 + 0.17, 0.2, 0.07);
    const u = m + s * 0.62;
    const [x, z] = f.spot(u, 0);
    mesh.walls(circle(x, z, 0.29, fine ? 12 : 8), y0, y2 + 0.12, SCREEN);
    for (const y of [y0 + 0.22, y0 + 0.62, y1 - 0.03, y2 + 0.1]) mesh.prism(circle(x, z, 0.33, fine ? 12 : 8), y, y + 0.06, TRIM, TRIM, true);
    mesh.turned(x, z, [[0.24, y2 + 0.16], [0.29, y2 + 0.24], [0.28, y2 + 0.34], [0.2, y2 + 0.45], [0.07, y2 + 0.53], [0.05, y2 + 0.6], [0, y2 + 0.66]], fine ? 14 : 7, SCREEN);
    const turret = face(details, [s * 0.62 - 0.12, v + 0.285], [s * 0.62 + 0.12, v + 0.285]);
    for (const [a, b] of [[y0 + 0.33, y0 + 0.52], [y0 + 0.74, y0 + 0.95], [y1 + 0.2, y1 + 0.5]] as const) arched(turret, 0.12, 0.05, a, b, 0.012, DARK, 4);
  }
  for (let i = -1; i <= 1; i++) arched(d, m + i * 0.16, 0.045, y1 + 0.3, y1 + 0.48, 0.014, DARK, fine ? 5 : 2);
  // The arched niche in the middle.
  arched(f, m, 0.24, y0, y0 + 0.62, 0.05, TRIM, fine ? 12 : 6);
  arched(d, m, 0.16, y0 + 0.02, y0 + 0.6, 0.06, DEEP, fine ? 12 : 6);
}

/** What stands to the left of the gate: a strip of wall, its end that sweeps down to the street wall, and the block behind. */
function shoulder(site: Site, g: number): void {
  const { mesh, details } = site;
  const strip = face(mesh, [-4.95, -0.6], [-3.55, -0.6]);
  strip.block(0, strip.length, g - 0.3, g + 5.15, -0.3, 0, GREEN, true);
  const hole = (f: Face, u: number, y: number, out: number): void => {
    f.flat(u - 0.17, u + 0.17, y - 0.2, y + 0.2, out, DARK);
    lattice(f, [u - 0.16, u + 0.16], [y - 0.19, y + 0.19], [0.11, 0.13], out + 0.01, GREEN);
  };
  hole(strip.on(details), 0.72, g + 4.85, 0.012);
  // From the back to the street. The profile lists how far back, and how high.
  const sweep: P[] = [[3.6, 2.5], [3.45, 2.7], [3.05, 3.12], [2.62, 3.62], [2.3, 4.05], [2.08, 4.45], [2, 4.8], [1.92, 5.05], [1.75, 5.15], [0.6, 5.15]];
  const [outer, inside] = [-4.95, -4.65];
  sweep.slice(1).forEach(([v1, h1], i) => {
    const [v0, h0] = sweep[i]!;
    mesh.panel(at([outer, -v0], g), at([outer, -v1], g), at([outer, -v1], g + h1), at([outer, -v0], g + h0), GREEN);
    mesh.panel(at([inside, -v1], g), at([inside, -v0], g), at([inside, -v0], g + h0), at([inside, -v1], g + h1), GREEN);
    mesh.panel(at([outer, -v0], g + h0), at([outer, -v1], g + h1), at([inside, -v1], g + h1), at([inside, -v0], g + h0), TRIM);
  });
  hole(face(details, [outer, -3.6], [outer, -0.6]), 2.45, g + 4.85, 0.012);
  // The block behind the gate, with a pierced parapet.
  const block = ringOf([[-4.35, -4.1], [2.9, -4.1], [2.9, -2.2], [-4.35, -2.2]]);
  mesh.prism(block, g, g + 5.7, GREEN, FLAT);
  for (const h of [4.5, 4.92, 5.7]) mesh.prism(inset(block, -0.06), g + h - 0.04, g + h + 0.04, TRIM, TRIM, true);
  const side = face(details, [-4.35, -4.1], [-4.35, -2.2]);
  side.flat(0.25, 1.65, g + 5.05, g + 5.55, 0.01, DARK);
  lattice(side, [0.27, 1.63], [g + 5.06, g + 5.54], [0.17, 0.16], 0.02, TRIM);
}

/** The wall along the street: four bays with two oval lattice windows each. */
function streetWall({ mesh, details }: Site, g: number, fine: boolean): void {
  const [from, to, v] = [-19.2, -4.95, -0.75];
  const f = face(mesh, [from, v], [to, v]);
  const HIGH = 2.45;
  f.block(0, f.length, g - 0.3, g + HIGH, -0.22, 0, GREEN, true);
  mesh.tube([f.at(-0.05, g + HIGH, -0.11), f.at(f.length + 0.05, g + HIGH, -0.11)], 0.13, fine ? 8 : 5, SCREEN);
  const bay = f.length / 4;
  for (let i = 0; i <= 4; i++) {
    const u = Math.min(f.length - 0.2, Math.max(0.2, i * bay));
    for (const [d0, d1] of [[0, 0.05], [-0.27, -0.22]] as const) f.block(u - 0.2, u + 0.2, g - 0.3, g + HIGH - 0.06, d0, d1, GREEN, true);
  }
  const back = face(details, [to, v - 0.22], [from, v - 0.22]);
  for (let i = 0; i < 8; i++) for (const w of fine ? [f.on(details), back] : [f.on(details)]) {
    const u = (Math.floor(i / 2) + 0.5 + (i % 2 ? 0.2 : -0.2)) * bay;
    const n = fine ? 28 : 12;
    const oval = (k: number, out: number): V3[] => Array.from({ length: n + 1 }, (_, j) => w.at(u + Math.cos((j / n) * Math.PI * 2) * 0.42 * k, g + 1.4 + Math.sin((j / n) * Math.PI * 2) * 0.52 * k, out));
    details.sheet([oval(1, 0.012), oval(0, 0.012)], TRIM);
    details.tube(oval(1.03, 0.01), 0.045, fine ? 4 : 3, TRIM);
    // Holes of the lattice.
    const [dx, dy] = fine ? [0.15, 0.2] : [0.25, 0.34];
    for (let r = -5; r <= 5; r++) for (let q = -4; q <= 4; q++) {
      const [a, b] = [(q + (r % 2 ? 0.5 : 0)) * dx, (r * dy) / 2];
      if (Math.hypot(a / 0.37, b / 0.47) < 0.9) diamond(w, u + a, g + 1.4 + b, dx * 0.34, dy * 0.36, 0.022, DARK);
    }
  }
}

/** The prayer halls. They face Mecca, so they stand askew behind the street. */
function halls(site: Site, g: number, fine: boolean): void {
  const { mesh, details } = site;
  const [SE, NE, NW, SW]: P[] = [[-15.5, -12.5], [9.7, -20.6], [-3.1, -64.9], [-28.3, -58]] as P[] as [P, P, P, P];
  const between = (a: P, b: P, t: number): P => [mix(a[0], b[0], t), mix(a[1], b[1], t)];
  const EAVES = 4.35;
  const RIDGE = 10.6;
  const PORCH = 0.117;
  const [front, right] = [between(SE!, SW!, PORCH), between(NE!, NW!, PORCH)];
  const columns = (a: P, b: P, high: number, gap: number): void => {
    const f = face(mesh, a, b);
    const n = Math.round(f.length / gap);
    for (let i = 0; i <= n; i++) {
      const [x, z] = f.spot((i / n) * (f.length - 0.6) + 0.3, -0.3);
      mesh.box(x, z, f.ux, f.uz, 0.62, 0.62, g, g + 0.2, TRIM);
      mesh.turned(x, z, [[0.27, g + 0.2], [0.24, g + 0.3], [0.21, g + high - 0.45], [0.27, g + high - 0.38], [0.3, g + high - 0.26]], fine ? 16 : 8, TRIM);
      mesh.box(x, z, f.ux, f.uz, 0.66, 0.66, g + high - 0.26, g + high - 0.12, TRIM, TRIM, true);
    }
    f.block(0, f.length, g + high - 0.12, g + high + 0.12, -0.55, -0.05, TRIM, true);
  };
  // The big hipped roof over the main hall.
  const body: P[] = [front, right, NW!, SW!];
  mesh.walls(ringOf(body), g, g + EAVES, WALL);
  const mid = (a: P, b: P): P => between(a, b, 0.5);
  const [m0, m1] = [mid(front, right), mid(NW!, SW!)];
  const long = Math.hypot(m1[0] - m0[0], m1[1] - m0[1]);
  const ends = [between(m0, m1, 10.6 / long), between(m0, m1, 1 - 10.6 / long)];
  const eave = moved([...body, front, right], 0.65).slice(1, 5);
  const [a, b, c, d] = [eave[3]!, eave[0]!, eave[1]!, eave[2]!];
  const low = g + EAVES - 0.1;
  const high = g + RIDGE;
  const slope = (p: P, q: P, r: P, s: P): void => mesh.panel(at(p, low), at(q, low), at(r, high), at(s, high), ROOF);
  slope(b, c, ends[1]!, ends[0]!);
  slope(d, a, ends[0]!, ends[1]!);
  slope(a, b, ends[0]!, ends[0]!);
  slope(c, d, ends[1]!, ends[1]!);
  mesh.floor(ringOf([a, b, c, d]), low - 0.02, TRIM, [], true);
  const ridge = (p: V3, q: V3): void => details.tube([p, q], 0.13, 5, ROOF);
  ridge(at(ends[0]!, high), at(ends[1]!, high));
  for (const [p, q] of [[a, 0], [b, 0], [c, 1], [d, 1]] as const) ridge(at(p, low), at(ends[q]!, high));

  // What the outline shows in front of it and beside it. No photo shows these parts, so they are plain blocks.
  const wings: P[][] = [
    [SE!, NE!, right, front],
    [[-23.4, -31.5], [-32.9, -28.7], [-35.4, -35.3], [-35.5, -38.7], [-23.9, -42.7]],
    [[6.3, -31.9], [9.9, -32.7], [9.9, -46.3], [2.4, -46.3]],
  ];
  for (const wing of wings) mesh.prism(ringOf(wing), g, g + 3.6, WALL, FLAT);

  // The way from the gate to the hall, open towards the court, with a ridged roof. Its other side is plain.
  const go: P = [-0.328, -0.945];
  const over: P = [0.945, -0.328];
  const way = (t: number, w: number): P => [-2.7 + go[0] * t + over[0] * w, -3.6 + go[1] * t + over[1] * w];
  const [t0, t1, wide] = [0.6, 21, 8.4];
  const [foot, top] = [g + 4.05, g + 6.05];
  columns(way(16.4, 0), way(0.9, 0), 4, 3.8);
  const plain = face(mesh, way(4.9, wide), way(12.4, wide));
  plain.block(0, plain.length, g, g + 4, -0.3, 0, WALL, true);
  mesh.panel(at(way(t1, -0.5), foot), at(way(t0, -0.5), foot), at(way(t0, wide / 2), top), at(way(t1, wide / 2), top), ROOF);
  mesh.panel(at(way(t0, wide + 0.5), foot), at(way(t1, wide + 0.5), foot), at(way(t1, wide / 2), top), at(way(t0, wide / 2), top), ROOF);
  mesh.floor(ringOf([way(t0, -0.5), way(t0, wide + 0.5), way(t1, wide + 0.5), way(t1, -0.5)]), foot - 0.02, TRIM, [], true);
  ridge(at(way(t0, wide / 2), top), at(way(t1, wide / 2), top));
  const i = mesh.vertex(at(way(t0, wide + 0.5), foot), [1, 0], WALL);
  mesh.vertex(at(way(t0, wide / 2), top), [0.5, 1], WALL);
  mesh.vertex(at(way(t0, -0.5), foot), [0, 0], WALL);
  mesh.triangle(i, i + 1, i + 2);
}

export function masjidJamae(site: Site, fine = false, ground?: number): void {
  const g = ground ?? lowest(site, ringOf([[-19, 0], [3.5, 0], [3.5, -10], [-19, -10]]));
  gate(site, g, fine);
  for (const s of [-1, 1]) minaret(site, s, g, fine);
  screen(site, g, fine);
  shoulder(site, g);
  streetWall(site, g, fine);
  halls(site, g, fine);
}

export default {
  models: [{ name: 'Masjid Jamae', tile: TILE, build: (site) => masjidJamae(site) }],
  corrections: { [ID]: { hide: true, why: 'Masjid Jamae is modelled by hand. The map has only its gate as a part' } },
} satisfies Landmark;
