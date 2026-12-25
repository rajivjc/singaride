/**
 * Temples further up Serangoon Road, from street photos of June 2023: Sri Srinivasa Perumal
 * Temple with its high gate tower over a red and white striped wall, Sri Vadapathira Kaliamman
 * Temple with two low gates crowded with painted figures, and the dome of the Central Sikh
 * Temple, whose walls are in the survey of the street. All are working places of worship. The figures are a crowd of the usual kind, not portraits of the real ones.
 */
import { Place } from '../chinese.ts';
import type { Site } from '../generic.ts';
import type { V3 } from '../mesh.ts';
import { circle, type P } from '../shape.ts';
import type { Landmark } from './index.ts';
import { groundAt, paint } from './kit.ts';
import { barrel, CREAM, figure, GOLD, GREEN, horseshoe, miniature, pick, PINK, pot, ROSE, small, TEAL } from './little-india/temple-kit.ts';
import { storey } from './sri-veeramakaliamman-temple.ts';

const PALE_BLUE = paint('#8fa9c4');
const DEEP_BLUE = paint('#6f8fb5');
const DARK = paint('#1b1d20');
const RED = paint('#b0454d');
const WHITE = paint('#d6d2ca');
const IRON = paint('#26282a');
const TURQUOISE = paint('#4f9a96');

/** The barrel on top of a gate, with a row of gold pots and a horseshoe at each end. */
function crown(site: Site, at: Place, long: number, deep: number, high: number, pots: number): void {
  const { mesh, details } = site;
  at.box(mesh, 0, 0, long, deep * 0.86, 0, high * 0.3, ROSE);
  at.box(mesh, 0, 0, long + 0.3, deep + 0.1, high * 0.3, high * 0.4, CREAM);
  barrel(mesh, at.moved(0, 0, high * 0.4), long, deep, high, TEAL, ROSE, 0, 10);
  for (let i = 0; i < pots; i++) pot(mesh, at.at((i / (pots - 1) - 0.5) * long * 0.86, 0, high * 1.32), high * 0.7, 6);
  for (const s of [-1, 1]) horseshoe(details, new Place(...at.p((s * long) / 2, 0), at.y, s * at.uz, -s * at.ux), 0, 0.06, high * 0.85, deep * 0.38, 0.09, GOLD, 12, 5);
  for (const u of [-0.3, 0, 0.3]) {
    horseshoe(details, at.moved(0, deep / 2), u * long, 0.05, high * 0.7, u ? high * 0.32 : high * 0.45, 0.07, u ? PINK : GOLD);
    small(details, at.moved(u * long, deep / 2, high * 0.42), high * (u ? 0.55 : 0.75), Math.round(u * 10) + 7, true);
  }
}

/** A doorway: a dark opening in a frame, with a guardian on each side of it. */
function doorway(site: Site, face: Place, u: number, wide: number, high: number, arched: boolean, frame = CREAM, n = 0): void {
  const { mesh, details } = site;
  face.patch(mesh, u - wide / 2, u + wide / 2, 0.05, high, 0.03, DARK);
  for (const s of [-1, 1]) {
    face.box(mesh, u + s * (wide / 2 + 0.12), 0.08, 0.24, 0.2, 0, high + 0.1, frame);
    if (n >= 0) figure(details, face.moved(u + s * (wide / 2 + 0.75), 0.42, 0.5), Math.min(1.9, high * 0.6), { n: n + s + 2, sides: 8, staff: true });
    if (n >= 0) face.box(mesh, u + s * (wide / 2 + 0.75), 0.36, 0.7, 0.6, 0, 0.5, pick([PINK, GREEN], n));
  }
  if (arched) horseshoe(details, face, u, 0.12, high, wide / 2, 0.12, GOLD, 10, 4);
  else face.box(mesh, u, 0.08, wide + 0.6, 0.24, high, high + 0.3, frame);
}

function perumal(site: Site): void {
  const { mesh, details } = site;
  // The middle of the mapped gate, in metres from the tile's corner. Its front looks east.
  const [x, z]: P = [91.1, 180];
  const at = new Place(x, z, groundAt(site, x, z), -0.0566, -0.998);
  const [wide, deep, base] = [8.4, 6.4, 5.6];
  // Two storeys in pale blue with piers and mouldings.
  at.box(mesh, 0, 0, wide, deep, -0.3, base, PALE_BLUE);
  at.box(mesh, 0, 0, wide + 0.4, deep + 0.4, -0.3, 0.6, DEEP_BLUE);
  at.box(mesh, 0, 0, wide + 0.3, deep + 0.3, 3.1, 3.4, DEEP_BLUE);
  at.box(mesh, 0, 0, wide + 0.5, deep + 0.5, base - 0.45, base - 0.2, PINK);
  at.box(mesh, 0, 0, wide + 0.8, deep + 0.8, base - 0.2, base, CREAM);
  const faces: [Place, number][] = [
    [at.moved(0, deep / 2), wide], [new Place(...at.p(0, -deep / 2), at.y, -at.ux, -at.uz), wide],
    [new Place(...at.p(wide / 2, 0), at.y, at.uz, -at.ux), deep], [new Place(...at.p(-wide / 2, 0), at.y, -at.uz, at.ux), deep],
  ];
  faces.forEach(([face, long], f) => {
    const piers = f < 2 ? 8 : 6;
    for (let i = 0; i < piers; i++) {
      const u = ((i + 0.5) / piers - 0.5) * long;
      if (f < 2 && Math.abs(u) < 1.4) continue;
      face.box(mesh, u, 0.05, 0.3, 0.2, 0.6, base - 0.45, i % 2 ? DEEP_BLUE : pick([PINK, CREAM], f));
      face.box(details, u, 0.09, 0.42, 0.26, base - 0.8, base - 0.62, CREAM);
    }
    if (f < 2) doorway(site, face, 0, 2, 4.2, false, DEEP_BLUE, f * 3);
  });
  let y = base;
  [2, 1.8, 1.62, 1.44, 1.28].forEach((tall, t) => {
    storey(site, at.moved(0, 0, y), t, 8 - t * 0.95, 6 - t * 0.78, tall);
    y += tall;
  });
  crown(site, at.moved(0, 0, y), 3.8, 2.1, 1.2, 7);
  // The striped wall towards the street, with small shrines and figures on top.
  const wall = (u0: number, u1: number): void => {
    const [middle, long, v, high] = [(u0 + u1) / 2, u1 - u0, 1, 3.6];
    const run = at.moved(middle, v);
    run.box(mesh, 0, 0, long, 0.4, -0.3, high, WHITE);
    run.box(mesh, 0, 0, long + 0.1, 0.6, high, high + 0.2, CREAM);
    const stripes = Math.round(long / 0.9);
    for (let i = 0; i < stripes; i++) {
      const u = ((i + 0.5) / stripes - 0.5) * long;
      run.patch(mesh, u - 0.22, u + 0.22, 0, high, 0.23, RED);
    }
    const shrines = Math.max(2, Math.round(long / 2.6));
    for (let i = 0; i < shrines; i++) {
      const u = ((i + 0.5) / shrines - 0.5) * long;
      if (i % 2) figure(details, run.moved(u, 0, high + 0.2), 1.1, { n: i * 3, seated: i % 4 === 1 });
      else miniature(mesh, details, run.moved(u, 0, high + 0.2), 1.2, 1.5, i);
    }
  };
  wall(-19, -wide / 2 - 0.1);
  wall(wide / 2 + 0.1, 12);
}

function kaliamman(site: Site): void {
  const { mesh, details } = site;
  // The middle of the hall's side towards the street.
  const [x, z]: P = [29.2, 210.5];
  const at = new Place(x, z, groundAt(site, x + 2, z + 2), 0.671, -0.741);
  const gate = (u: number, wide: number, doors: readonly number[], high: number, n: number): void => {
    const deep = 1.7;
    const foot = at.moved(u, 1.6);
    const face = foot.moved(0, deep / 2);
    foot.box(mesh, 0, 0, wide, deep, -0.3, high, TURQUOISE);
    foot.box(mesh, 0, 0, wide + 0.2, deep + 0.2, -0.3, 0.45, ROSE);
    foot.box(mesh, 0, 0, wide + 0.4, deep + 0.4, high - 0.4, high - 0.15, PINK);
    foot.box(mesh, 0, 0, wide + 0.6, deep + 0.6, high - 0.15, high, CREAM);
    doors.forEach((d, i) => doorway(site, face, d, doors.length === 1 || i === 1 ? 1.9 : 1.35, doors.length === 1 || i === 1 ? 3 : 2.2, doors.length > 1 && i !== 1, CREAM, doors.length === 1 || i === 1 ? n : -1));
    storey(site, foot.moved(0, 0, high), n, wide - 0.1, deep, 2.1);
    const middle = Math.min(wide, 4.4);
    crown(site, foot.moved(0, 0, high + 2.1), middle - 0.6, 1.5, 0.95, 5);
    if (wide > 6) for (const s of [-1, 1]) miniature(mesh, details, foot.moved(s * (wide / 2 - 1.1), 0.2, high + 2.1), 1.7, 1.7, n + s + 1);
  };
  gate(-3.9, 8.6, [-2.9, 0, 2.9], 3.9, 1);
  gate(5.4, 4.4, [0], 4, 2);
  // Two pairs of iron gates between the arches.
  const rail = at.moved(1.8, 1.6);
  for (let i = 0; i <= 12; i++) rail.box(details, (i / 12 - 0.5) * 2.6, 0, 0.05, 0.05, 0, 1.9, IRON);
  for (const h of [0.2, 1.75]) rail.box(mesh, 0, 0, 2.7, 0.08, h, h + 0.08, IRON);
  site.blockers.walls.push([...rail.p(-1.35, 0), ...rail.p(1.35, 0), at.y - 0.3, at.y + 1.8]);
}

/** The ribbed dome in white and gold, on its drum above the prayer hall. */
function sikhDome(site: Site): void {
  const { mesh, details } = site;
  const [x, z]: P = [52.65, 88.5];
  const base = groundAt(site, x, z) + 13.2;
  const r = 6.2;
  const pale = paint('#dadbd8');
  mesh.prism(circle(x, z, r + 0.9, 16), base - 2.4, base + 0.4, pale, pale, true);
  mesh.turned(x, z, [[r + 0.2, base + 0.4], [r, base + 1.5]], 24, pale);
  mesh.turned(x, z, [[r + 0.35, base + 1.5], [r + 0.35, base + 1.8], [r, base + 1.9]], 24, GOLD);
  const profile: P[] = [[1, 1.8], [1.05, 2.9], [1.02, 4], [0.9, 5.3], [0.7, 6.5], [0.45, 7.4], [0.2, 7.95]];
  mesh.turned(x, z, profile.map(([k, h]): P => [k * r, base + h]), 24, pale);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    details.tube(profile.map(([k, h]): V3 => [x + Math.cos(a) * r * k * 1.005, base + h, z + Math.sin(a) * r * k * 1.005]), (t) => 0.11 - t * 0.05, 3, GOLD);
  }
  mesh.turned(x, z, [[r * 0.24, base + 7.8], [r * 0.3, base + 8.1], [r * 0.12, base + 8.4]], 12, GOLD);
  pot(mesh, [x, base + 8.3, z], 2.2, 8);
}

export default {
  models: [
    { name: 'Sri Srinivasa Perumal Temple', tile: '119_128', build: perumal },
    { name: 'Sri Vadapathira Kaliamman Temple', tile: '120_129', build: kaliamman },
    { name: 'Dome of the Central Sikh Temple', tile: '121_130', build: sikhDome },
  ],
  corrections: { '91427a42': { hide: true, why: 'The gate tower of Sri Srinivasa Perumal Temple is modelled by hand' } },
} satisfies Landmark;
