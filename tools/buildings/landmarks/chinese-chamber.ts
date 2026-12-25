/** The gate and the dragon wall in front of the Singapore Chinese Chamber of Commerce and Industry on Hill Street. */
import { Place, curvedRoof, type RoofStyle } from '../chinese.ts';
import type { Site } from '../generic.ts';
import type { Mesh, Paint, V3 } from '../mesh.ts';
import { circle, type P } from '../shape.ts';
import type { Landmark } from './index.ts';
import { ball, groundAt, paint } from './kit.ts';

const ROOF: RoofStyle = { tiles: '#1f5f49', ridge: '#2a7058', under: '#8f3a28', gable: '#d8cfb6', edge: '#c79a3a', level: true };
const WHITE = paint('#dcdbd4');
const GRANITE = paint('#5d5759');
const RED = paint('#b5342a');
const GOLD = paint('#c99a35');
const TEAL = paint('#1f7f8c');
const IRON = paint('#24282a');
const LION = paint('#b3a08c');
const PLANTS = paint('#4f7a3c', 'planting', 'planting');
const FOAM = paint('#e2e6d8');
const WAVE = paint('#5f9f74');
const MOUTH = paint('#8e2f2a');
const WATER = ['#176472', '#2790a0', '#125563', '#4bb3b6'].map((colour) => paint(colour));
const DRAGONS = ['#d29a3a', '#e3ddc6', '#3f4f78', '#d8b765', '#c9742f', '#e0d9c0', '#d6a640', '#44546f', '#d08c35'].map((colour) => paint(colour));

/** Two ways a dragon coils, from its neck to its tail, in a square of one by one. */
const COILS: P[][] = [
  [[-0.12, 0.27], [0.08, 0.38], [0.29, 0.3], [0.29, 0.1], [0.04, 0], [-0.24, -0.08], [-0.32, -0.27], [-0.1, -0.38], [0.14, -0.3], [0.34, -0.42]],
  [[0.1, 0.24], [-0.1, 0.36], [-0.32, 0.26], [-0.26, 0.06], [0.02, 0.02], [0.28, -0.06], [0.31, -0.24], [0.08, -0.33], [-0.16, -0.27], [-0.37, -0.4]],
];

/** A dragon in relief on a wall whose front is at v: tapering and scaled, with a maned head, jaws open, and four clawed feet. */
function dragon(mesh: Mesh, at: Place, u: number, h: number, v: number, n: number): void {
  const [p, other] = [DRAGONS[n % DRAGONS.length]!, DRAGONS[(n + 4) % DRAGONS.length]!];
  const [across, up] = [0.98, 1.62];
  const spot = (s: number, t: number, out = 0): V3 => at.at(u + s * across, v + out, h + t * up);
  const coil = COILS[n % 2]!;
  // Halfway points on a smooth curve through the coil.
  const body = coil.flatMap(([s, t], i): P[] => {
    const [a, b, c] = [coil[Math.max(0, i - 1)]!, coil[i + 1], coil[Math.min(coil.length - 1, i + 2)]!];
    return b ? [[s, t], [(-a[0] + 9 * s + 9 * b[0] - c[0]) / 16, (-a[1] + 9 * t + 9 * b[1] - c[1]) / 16]] : [[s, t]];
  });
  const thick = (t: number): number => 0.085 * Math.sin(Math.PI * (0.2 + 0.8 * t)) ** 0.6 * (1 - 0.55 * t) + 0.012;
  mesh.tube(body.map(([s, t], i) => spot(s, t, 0.09 + 0.03 * Math.sin(i * 1.3))), thick, 6, p);
  // A ridge of spines on the outer side of the back.
  body.forEach(([s, t], i) => {
    if (i % 2 === 0 || i > body.length - 3) return;
    const [a, b] = [body[i - 1]!, body[i + 1]!];
    const [dx, dy] = [(b[0] - a[0]) * across, (b[1] - a[1]) * up];
    const long = Math.hypot(dx, dy) || 1;
    const side = n % 2 ? -1 : 1;
    const r = thick(i / (body.length - 1));
    const tip = (k: number, lean: number): V3 => at.at(u + s * across + (side * -dy * k - dx * lean) / long, v + 0.12, h + t * up + (side * dx * k - dy * lean) / long);
    mesh.tube([tip(r * 0.7, 0), tip(r + 0.06, -0.05)], (q) => 0.032 * (1 - q) + 0.003, 3, other);
  });
  // Feet with three claws each.
  for (const [k, ds, dt] of [[2, 0.17, 0.05], [4, -0.02, 0.13], [5, -0.12, 0.09], [7, 0.04, -0.09]] as const) {
    const [s, t] = coil[k]!;
    const f = n % 2 ? -1 : 1;
    const [ks, kt] = [s + ds * f * 0.6, t + dt * 0.4];
    const [fs, ft] = [s + ds * f, t + dt];
    mesh.tube([spot(s, t, 0.1), spot(ks, kt, 0.14), spot(fs, ft, 0.12)], (q) => 0.045 - 0.018 * q, 5, p);
    for (const c of [-1, 0, 1]) mesh.tube([spot(fs, ft, 0.12), spot(fs + f * Math.sign(ds) * (0.05 - Math.abs(c) * 0.015), ft + c * 0.028 + Math.sign(dt) * 0.015, 0.13)], (q) => 0.014 * (1 - q) + 0.003, 3, FOAM);
  }
  // The head looks away from the neck. x runs from the nape to the nose.
  const [s0, t0] = coil[0]!;
  const f = n % 2 ? 1 : -1;
  const head = (x: number, y: number, out: number): V3 => at.at(u + s0 * across + f * x, v + out, h + t0 * up + y);
  const yaw = Math.atan2(at.uz, at.ux);
  const lump = (x: number, y: number, out: number, size: V3, paint: Paint, sides = 6): void => ball(mesh, head(x, y, out), size, paint, yaw, sides);
  lump(0.04, 0.02, 0.13, [0.1, 0.085, 0.085], p);
  lump(0.15, 0.035, 0.14, [0.1, 0.042, 0.06], p);
  lump(0.225, 0.065, 0.15, [0.035, 0.032, 0.04], other, 4);
  lump(0.11, -0.065, 0.13, [0.095, 0.026, 0.05], p);
  lump(0.12, -0.02, 0.13, [0.08, 0.03, 0.035], MOUTH, 4);
  lump(0.07, 0.075, 0.2, [0.026, 0.026, 0.02], FOAM, 4);
  for (const d of [0, 1]) {
    mesh.tube([head(0.02, 0.08, 0.14 + d * 0.05), head(-0.07, 0.17 + d * 0.02, 0.15), head(-0.1, 0.26 + d * 0.03, 0.13)], (q) => 0.02 * (1 - q) + 0.004, 4, FOAM);
    mesh.tube([head(0.2, 0.05, 0.16 + d * 0.03), head(0.3, 0.09 - d * 0.1, 0.15), head(0.27, 0.17 - d * 0.24, 0.12)], (q) => 0.012 * (1 - q) + 0.003, 3, other);
  }
  for (let k = 0; k < 5; k++) mesh.tube([head(-0.01, 0.06 - k * 0.04, 0.13), head(-0.12, 0.1 - k * 0.055, 0.15), head(-0.2, 0.07 - k * 0.06, 0.1)], (q) => 0.026 * (1 - q) + 0.003, 3, other);
}

/** Water in relief behind the dragons, and two rows of round waves with foam at their feet. */
function sea(mesh: Mesh, at: Place, u0: number, u1: number, h0: number, h1: number, v: number): void {
  const [nu, nh] = [Math.round((u1 - u0) / 0.17), 11];
  const swell = (i: number, j: number): number => Math.sin(i * 0.9 + Math.sin(j * 0.8) * 2.2) * Math.cos(j * 1.1 + i * 0.35);
  const rows = Array.from({ length: nh + 1 }, (_, j) => Array.from({ length: nu + 1 }, (_, i) =>
    mesh.vertex(at.at(u0 + ((u1 - u0) * i) / nu, v + 0.03 + 0.028 * swell(i, j), h0 + ((h1 - h0) * j) / nh), [0, 0], WATER[Math.min(3, Math.floor((swell(i, j) + 1) * 2))]!)));
  for (let j = 0; j < nh; j++) for (let i = 0; i < nu; i++) {
    const [a, b, c, d] = [rows[j]![i]!, rows[j]![i + 1]!, rows[j + 1]![i + 1]!, rows[j + 1]![i]!];
    mesh.triangle(a, b, c);
    mesh.triangle(a, c, d);
  }
  for (const [row, r] of [[0, 0.24], [1, 0.2]] as const) {
    const n = Math.round((u1 - u0) / 0.36);
    const step = (u1 - u0) / n;
    for (let i = row; i < n + 1 - row; i++) {
      const [c, y, out] = [u0 + (i + (row ? 0 : 0.5)) * step, h0 + (row ? 0 : 0.13), v + 0.09 + row * 0.05];
      if (c - r < u0 || c + r > u1) continue;
      const rim = Array.from({ length: 7 }, (_, k): V3 => at.at(c - r * Math.cos((k / 6) * Math.PI), out, y + r * Math.sin((k / 6) * Math.PI)));
      for (let k = 0; k < 6; k++) mesh.triangle(mesh.vertex(at.at(c, out + 0.03, y), [0, 0], WAVE), mesh.vertex(rim[k + 1]!, [0, 0], WAVE), mesh.vertex(rim[k]!, [0, 0], WAVE));
      mesh.tube(rim, 0.022, 3, FOAM);
    }
  }
}

/** A length of wall from u0 to u1: a planted foot, a white wall under a small tiled roof, and perhaps a panel of dragons. */
function wall(site: Site, at: Place, u0: number, u1: number, dragons: number): void {
  const { mesh, details } = site;
  const [mid, long] = [(u0 + u1) / 2, u1 - u0];
  at.box(mesh, mid, 0, long, 0.36, -0.2, 2.95, WHITE);
  at.box(mesh, mid, 0.42, long, 0.5, -0.2, 0.32, paint('#cfccc2'));
  at.box(mesh, mid, 0.42, long - 0.1, 0.4, 0.3, 0.62, PLANTS);
  at.box(details, mid, 0, long, 0.6, 2.82, 2.94, WHITE);
  for (const v of [-0.6, 0.6]) {
    const [a, b] = v > 0 ? [u0 - 0.1, u1 + 0.1] : [u1 + 0.1, u0 - 0.1];
    mesh.panel(at.at(a, v, 2.92), at.at(b, v, 2.92), at.at(b, 0, 3.4), at.at(a, 0, 3.4), paint(ROOF.tiles, 'tiles'));
    mesh.panel(at.at(b, v, 2.92), at.at(a, v, 2.92), at.at(a, 0, 2.94), at.at(b, 0, 2.94), paint(ROOF.under));
  }
  at.box(mesh, mid, 0, long + 0.3, 0.2, 3.32, 3.58, paint(ROOF.ridge));
  // Round tiles down the front slope.
  for (let u = u0 + 0.2; u < u1; u += 0.34) details.tube([at.at(u, 0.58, 2.96), at.at(u, 0.1, 3.36)], 0.05, 3, paint('#2a7058'));
  if (!dragons) return;
  at.box(mesh, mid, 0.2, long - 0.5, 0.06, 0.78, 2.72, GOLD);
  at.box(mesh, mid, 0.22, long - 0.7, 0.08, 0.86, 2.64, TEAL);
  const step = (long - 0.9) / dragons;
  sea(details, at, u0 + 0.36, u1 - 0.36, 0.87, 2.63, 0.34);
  for (let i = 0; i < dragons; i++) dragon(details, at, u0 + 0.45 + (i + 0.5) * step, 1.8, 0.37, i);
}

function lion(site: Site, at: Place, u: number, turn: number): void {
  const { mesh, details } = site;
  at.box(mesh, u, 1.15, 0.95, 1.15, -0.2, 0.55, GRANITE);
  at.box(mesh, u, 1.15, 0.8, 1.0, 0.55, 1.05, LION);
  const p = at.moved(u, 1.15, 1.05);
  const yaw = Math.atan2(at.uz, at.ux);
  const lump = (m: Mesh, s: number, v: number, h: number, size: V3): void => ball(m, p.at(s * turn, v, h), size, LION, yaw, 8);
  lump(mesh, 0, -0.22, 0.38, [0.3, 0.4, 0.36]);
  lump(mesh, 0, 0.1, 0.68, [0.28, 0.46, 0.27]);
  lump(mesh, 0.06, 0.24, 1.2, [0.31, 0.32, 0.3]);
  lump(details, 0.08, 0.5, 1.12, [0.18, 0.15, 0.14]);
  for (const s of [-1, 1]) {
    p.box(mesh, s * 0.18, 0.32, 0.15, 0.17, 0, 0.62, LION);
    lump(details, s * 0.18, 0.4, 0.08, [0.12, 0.1, 0.16]);
    lump(details, s * 0.27, 0.12, 1.36, [0.1, 0.12, 0.08]);
  }
  for (let i = 0; i < 9; i++) lump(details, Math.cos((i / 8) * Math.PI) * 0.31, 0.06, 1.12 + Math.sin((i / 8) * Math.PI) * 0.32, [0.09, 0.09, 0.09]);
  lump(details, 0, -0.55, 0.75, [0.12, 0.3, 0.1]);
}

function chamber(site: Site): void {
  const { mesh, details } = site;
  // The middle of the gate's front on Hill Street. u runs along the pavement, to the right for somebody who faces the gate.
  const [x, z] = [-81.2 + site.dx, -681 + site.dz];
  const at = new Place(x, z, groundAt(site, x, z), -0.478, 0.878);

  // The gate: granite piers with red posts between them, a painted beam and a sweeping roof.
  for (const s of [-1, 1]) {
    at.box(mesh, s * 2.75, -0.9, 1.9, 2.2, -0.2, 3.5, GRANITE);
    at.box(mesh, s * 1.65, 0.05, 0.28, 0.28, -0.2, 3.3, RED);
    at.box(mesh, s * 1.65, -1.9, 0.28, 0.28, -0.2, 3.3, RED);
    lion(site, at, s * 2.45, -s);
    at.box(details, s * 2.75, 0.32, 0.2, 0.24, 2.3, 2.75, IRON);
  }
  at.box(mesh, 0, -0.9, 7.4, 2.3, 3.5, 4.15, paint('#3f8f8f'));
  at.box(mesh, 0, -0.9, 3.6, 2.0, 3.0, 3.5, paint('#2f6f68'));
  for (let i = -5; i <= 5; i++) at.box(details, i * 0.62, 0.27, 0.42, 0.05, 3.65, 4.0, i % 2 ? GOLD : paint('#b9dcd2'));
  at.box(details, 0, 0.12, 2.3, 0.06, 3.08, 3.42, IRON);
  // Brackets in two steps under the eaves.
  at.box(mesh, 0, -0.9, 7.9, 2.9, 4.15, 4.4, paint('#c78a33'));
  at.box(mesh, 0, -0.9, 8.5, 3.6, 4.4, 4.62, RED);
  curvedRoof(mesh, at.moved(0, -0.9, 4.62), 11, 5.4, 1.15, 0.28, ROOF);
  for (let u = -5.3; u < 5.4; u += 0.36) details.tube([at.at(u, 1.78, 4.66 + 0.28 * Math.abs(u / 5.5) ** 3), at.at(u, 0.4, 5.1 + 0.28 * Math.abs(u / 5.5) ** 3)], 0.05, 4, paint('#2a7058'));
  // Ridge ends, and small figures on the corners of the roof.
  at.box(mesh, 0, -0.9, 1.3, 0.36, 5.7, 6.5, paint(ROOF.ridge));
  for (const s of [-1, 1]) {
    at.box(mesh, s * 5.3, -0.9, 0.55, 0.42, 5.8, 6.85, paint(ROOF.ridge));
    at.box(details, s * 4.7, -0.9, 0.7, 0.34, 6.3, 6.6, paint(ROOF.ridge));
    for (let i = 0; i < 3; i++) ball(details, at.at(s * 5.3, 1.45 - i * 0.42, 5.12 + i * 0.13), [0.1, 0.17, 0.1], paint('#2f7d62'), 0, 5);
  }
  // Inside the gate it is open and shaded. A dark screen with white latticework stands in the court behind.
  at.box(mesh, 0, -5.4, 4.6, 0.3, -0.2, 3.3, paint('#4a4644'));
  at.box(mesh, 0, -5.4, 5, 0.7, 3.3, 3.5, paint(ROOF.tiles, 'tiles'));
  const lattice = (u: number, h: number, wide: number, high: number): void => at.box(details, u, -5.2, wide, 0.08, h, h + high, WHITE);
  for (const u of [-1.3, -0.65, 0, 0.65, 1.3]) lattice(u, 0.2, 0.09, 1.3);
  for (const h of [0.2, 0.6, 1, 1.4]) lattice(0, h, 2.7, 0.09);
  for (const u of [-1.5, 1.5]) at.box(mesh, u, -5.1, 0.24, 0.24, -0.2, 3.3, RED);

  wall(site, at, -13.4, -3.75, 9);
  wall(site, at, 3.75, 12.6, 9);

  // The drive, between two round granite posts with lamps, and its iron gates, which stand open.
  for (const u of [13.1, 18.3]) {
    at.column(mesh, u, 0.1, -0.2, 4.1, 0.36, GRANITE, 12);
    const [px, pz] = at.p(u, 0.1);
    mesh.prism(circle(px, pz, 0.48, 12), at.y + 4.1, at.y + 4.25, GRANITE, GRANITE, true);
    mesh.prism(circle(px, pz, 0.24, 8), at.y + 4.25, at.y + 4.75, paint('#e4dfcf'));
    mesh.pyramid(circle(px, pz, 0.36, 8), at.y + 4.75, [px, at.y + 5.05, pz], IRON);
  }
  for (const u of [13.5, 17.9]) {
    for (let v = -0.2; v > -2.6; v -= 0.24) at.box(details, u, v, 0.05, 0.05, 0.15, 2.7, IRON);
    for (const h of [0.2, 1.4, 2.6]) at.box(details, u, -1.4, 0.06, 2.4, h, h + 0.07, IRON);
    at.box(mesh, u, -1.4, 0.05, 2.4, 0.1, 1.3, IRON);
  }
  wall(site, at, 18.8, 22.6, 0);
}

export default {
  models: [{ name: 'Gate of the Chinese Chamber of Commerce', tile: '116_119', build: chamber }],
  corrections: { f272729f: { hide: true, why: 'Modelled by hand' } },
} satisfies Landmark;
