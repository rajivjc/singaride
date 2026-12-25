/**
 * The Fullerton Hotel, once the General Post Office (Keys and Dowdeswell, 1928).
 *
 * Shape and order of the floors follow photos on Wikimedia Commons: a grooved base,
 * a long row of fluted Doric columns between plain corner blocks, a set-back floor,
 * a strip of red tiles with dormers, and two white floors added on top.
 */
import type { Mesh, Paint } from '../mesh.ts';
import type { Site } from '../generic.ts';
import { Face, band, doric } from '../relief.ts';
import { inset, orient, type P, type Ring } from '../shape.ts';
import type { Landmark } from './index.ts';
import { groundAt, mast, paint } from './kit.ts';

const STONE = paint('#b9b5aa');
const PALE = paint('#c6c2b7');
const BASE = paint('#b0aca1');
const GROOVE = paint('#7f7b71');
const SHADE = paint('#a29e94');
const WHITE = paint('#dcdad3');
const TILES = paint('#b4553c', 'tiles');
const ZINC = paint('#9aa5a0', 'metal');
const GLASS = paint('#4f6267', 'curtain', 'white', 7);
const BRONZE = paint('#4a4338');
const LAMP = paint('#e9dab4');
const ROOM = paint('#a58a68');
/** Damp stone near the pavement, and under ledges. */
const DAMP = [paint('#969287'), paint('#a39f94')] as const;
const RAIN = { base: [paint('#a8a499'), paint('#a19d92')], wall: [paint('#b0aca1'), paint('#a9a59a')] } as const;

/** Levels above the ground. */
const L = { arches: 4.9, base: 7.4, floor: 8, beam: 20.8, cornice: 23.6, band: 25.6, eaves: 27.6, ridge: 31.2, white: 35.2, top: 37.4 };
const BAY = 5.2;
/** Plain wall at each end of a row of columns. */
const PIER = 6;

/**
 * The map's outline includes a low curved terrace on the bay side. The building
 * itself runs straight there, so this outline leaves the terrace out.
 */
const OUTLINE: Ring = orient([
  [206.4, 95.27], [206.5, 102.51], [210.74, 110.01], [206.92, 112.22], [224.83, 151.82], [227.48, 150.6], [233.49, 163.74], [237.52, 162.85],
  [238.42, 167.81], [258.27, 163.8], [257.39, 158.93], [264.4, 157.6], [266.8, 49.9], [264.01, 45.22], [255.52, 40.27], [237.15, 39.68], [231.5, 46.02], [210.52, 81.44], [206.3, 88.03],
]);
/** The floors above the cornice follow a simpler line. */
const UPPER: Ring = orient([[207.5, 88.5], [208.5, 111], [226, 150], [238.5, 164], [257.5, 160], [263.6, 157], [266, 50.5], [255, 41.5], [237.5, 41], [231.5, 47]]);

/** Which parts of a row of openings are solid wall. */
function solids(from: number, to: number, bays: number, wide: number): P[] {
  const bay = (to - from) / bays;
  const w = Math.min(wide, bay * 0.86);
  return Array.from({ length: bays + 1 }, (_, i): P => [i ? from + (i - 0.5) * bay + w / 2 : from, i < bays ? from + (i + 0.5) * bay - w / 2 : to]);
}

/** The grooved base: arches at street level, small windows over them. */
function base(f: Face, small: Face, y: number): void {
  const bays = Math.max(0, Math.round(f.length / BAY));
  const [arch, slit] = [2.5, 1.5];
  if (f.length < 2.4) f.flat(0, f.length, y, y + L.base, 0, BASE);
  else {
    f.storey(y, y + L.arches, { bays: bays || 1, wide: arch, low: y + 0.7, high: y + 4.4, deep: 0.7, wall: BASE, glass: GLASS, panes: [2, 2], arch: true });
    f.storey(y + L.arches, y + L.base, { bays: bays || 1, wide: slit, low: y + 5.5, high: y + 6.8, deep: 0.45, wall: BASE, glass: GLASS, panes: [2, 1] });
  }
  small.flat(0, f.length, y, y + 0.3, 0.004, DAMP[0]);
  small.flat(0, f.length, y + 0.3, y + 0.62, 0.004, DAMP[1]);
  if (f.length > 2.4) for (const [u0, u1] of solids(0, f.length, bays || 1, slit + 0.5)) if (u1 - u0 > 1.2) streaks(new Face(small.mesh, f.spot(u0), f.spot(u1)), y + L.base, 1.9, 0.004, RAIN.base);
  // Joints between the stones, and a wedge over every arch.
  let row = 0;
  for (let h = 0.62; h < L.base - 0.2; h += 0.62, row++) {
    const open = f.length < 2.4 ? 0 : h > 0.6 && h < 4.45 ? arch + 0.06 : h > 5.4 && h < 6.85 ? slit + 0.06 : 0;
    for (const [u0, u1] of open ? solids(0, f.length, bays || 1, open) : [[0, f.length]] as P[]) {
      small.flat(u0, u1, y + h, y + h + 0.05, 0.008, GROOVE);
      for (let u = u0 + (row % 2 ? 0.45 : 1.05); u < u1 - 0.2; u += 1.2) small.flat(u, u + 0.04, y + h - 0.57, y + h, 0.008, GROOVE);
    }
  }
  if (f.length < 2.4) return;
  const bay = f.length / (bays || 1);
  for (let i = 0; i < (bays || 1); i++) {
    const u = (i + 0.5) * bay;
    small.block(u - 0.24, u + 0.24, y + 4.25, y + 4.9, 0, 0.16, PALE);
    small.block(u - 0.95, u + 0.95, y + 5.32, y + 5.5, 0, 0.14, PALE);
    room(small, u, y, i);
    // Lanterns between every second pair of arches.
    if (i % 2 && f.length > 12) {
      const m = i * bay;
      small.block(m - 0.05, m + 0.05, y + 3.5, y + 3.6, 0, 0.42, BRONZE);
      small.block(m - 0.14, m + 0.14, y + 2.85, y + 3.4, 0.24, 0.52, LAMP, true);
      small.block(m - 0.18, m + 0.18, y + 3.4, y + 3.5, 0.2, 0.56, BRONZE, true);
      small.block(m - 0.16, m + 0.16, y + 2.78, y + 2.85, 0.22, 0.54, BRONZE, true);
    }
  }
}

/** What shows through an arch: bars in the glass, and in some a lit room with curtains, a lamp and a table. */
function room(small: Face, u: number, y: number, i: number): void {
  const [low, spring] = [y + 0.7, y + 3.15];
  if ((i * 5 + Math.round(small.length)) % 3 !== 1) {
    small.flat(u - 1.25, u + 1.25, low, spring, -0.67, ROOM);
    small.flat(u - 1.25, u + 1.25, low, low + 0.85, -0.66, paint('#5a4636'));
    small.flat(u - 0.55, u + 0.55, y + 1.85, y + 2.6, -0.655, paint(['#8a6a48', '#5e6f68', '#8c5442'][i % 3]!));
    for (const s of [-1, 1]) {
      const [a, b] = s > 0 ? [u + 0.85, u + 1.25] : [u - 1.25, u - 0.85];
      small.flat(a, b, low, spring, -0.62, paint('#cdbb98'));
      small.flat(a + 0.13, a + 0.18, low, spring, -0.615, paint('#a8956f'));
    }
    small.block(u - 0.25, u + 0.25, y + 2.72, y + 2.98, -0.66, -0.5, LAMP);
    small.block(u - 0.6, u + 0.6, y + 1.42, y + 1.48, -0.66, -0.48, WHITE);
  }
  for (const s of [-0.42, 0.42]) small.flat(u + s - 0.035, u + s + 0.035, low, y + 4.15, -0.47, BRONZE);
  for (const h of [1.9, 3.15]) small.flat(u - 1.25, u + 1.25, y + h - 0.035, y + h + 0.035, -0.465, BRONZE);
}

/** Rain leaves faint tongues of grey under a ledge. They differ in length, and two tones keep them soft. */
function streaks(small: Face, top: number, long: number, out: number, tones: readonly [Paint, Paint]): void {
  for (let u = 0.4, i = 0; u < small.length - 0.7; i++) {
    const wild = Math.abs(Math.sin(u * 12.9 + top * 3.1 + small.a[0]) * 43.7) % 1;
    const [wide, drop] = [0.25 + 0.5 * wild, long * (0.35 + 0.65 * ((wild * 7) % 1))];
    for (const [k, tone] of tones.entries()) {
      const [w, d] = [wide * (k ? 0.5 : 1), drop * (k ? 0.6 : 1)];
      const m = u + wide / 2;
      small.mesh.panel(small.at(m - w * 0.18, top - d, out + k * 0.002), small.at(m + w * 0.18, top - d, out + k * 0.002), small.at(m + w / 2, top, out + k * 0.002), small.at(m - w / 2, top, out + k * 0.002), tone);
    }
    u += wide + 0.7 + 1.5 * ((wild * 13) % 1);
  }
}

/** White frames, close to the glass. */
function frame(small: Mesh, f: Face, u0: number, u1: number, y0: number, y1: number, out: number, across = 2, up = 3): void {
  const g = f.on(small);
  for (let i = 0; i <= across; i++) {
    const u = u0 + (i / across) * (u1 - u0);
    g.flat(u - 0.06, u + 0.06, y0, y1, out, WHITE);
  }
  for (let i = 0; i <= up; i++) {
    const y = y0 + (i / up) * (y1 - y0);
    g.flat(u0, u1, y - 0.05, y + 0.05, out + 0.005, WHITE);
  }
}

/** Two tall storeys: glazed doors below, windows above, with a panel between. */
function windows(f: Face, small: Face, y: number, from: number, to: number, bays: number, out: number, wide = 2.1): void {
  const rows = [[L.floor, 14.6, 8.5, 12.9], [14.6, L.beam, 15.4, 18.7]] as const;
  const bay = (to - from) / bays;
  const half = Math.min(wide, bay * 0.86) / 2;
  rows.forEach(([y0, y1, low, high], row) => {
    f.storey(y + y0, y + y1, { bays, from, to, wide, low: y + low, high: y + high, deep: 0.45, wall: STONE, glass: GLASS, panes: [1, 1], out });
    for (let i = 0; i < bays; i++) {
      const u = from + (i + 0.5) * bay;
      frame(small.mesh, f, u - half, u + half, y + low, y + high, out - 0.42, wide > 1.7 ? 4 : 2, row ? 3 : 4);
      small.block(u - half - 0.18, u + half + 0.18, y + high, y + high + 0.22, out, out + 0.16, PALE);
      if (row) small.block(u - half - 0.18, u + half + 0.18, y + low - 0.2, y + low, out, out + 0.2, PALE);
      else small.block(u - half, u + half, y + high + 0.5, y + high + 1.6, out, out + 0.07, SHADE);
    }
  });
}

/** Giant columns stand in an opening two tall storeys high. */
function colonnade(f: Face, small: Face, y: number): void {
  const pier = f.length > 60 ? 12 : f.length > 30 ? PIER : 1.6;
  const [from, to, back] = [pier, f.length - pier, -2.7];
  const n = Math.max(2, Math.round((to - from) / BAY));
  for (const [u0, u1] of [[0, from], [to, f.length]] as const) {
    windows(f, small, y, u0, u1, 1, 0, 1.5);
    for (const [a, b] of [[u0 + 1.5, (u0 + u1) / 2 - 1], [(u0 + u1) / 2 + 1, u1 - 1.5]] as const) if (b - a > 0.9) streaks(new Face(small.mesh, f.spot(a), f.spot(b)), y + L.beam, 3.6, 0.004, RAIN.wall);
    // Flat piers finish the corner blocks, and a small gable marks their window.
    for (const u of [u0 + 0.75, u1 - 0.75]) if (pier > 4) f.block(u - 0.7, u + 0.7, y + L.floor, y + L.beam, 0, 0.3, PALE);
    const m = (u0 + u1) / 2;
    if (pier > 4) for (let k = 0; k < 4; k++) small.block(m - 1.3 + k * 0.33, m + 1.3 - k * 0.33, y + 13.15 + k * 0.14, y + 13.3 + k * 0.14, 0, 0.3, PALE);
  }
  windows(f, small, y, from, to, n, back);
  const { mesh } = f;
  const [y0, y1] = [y + L.floor, y + L.beam];
  mesh.panel(f.at(from, y0, 0), f.at(to, y0, 0), f.at(to, y0, back), f.at(from, y0, back), SHADE);
  mesh.panel(f.at(from, y1, back), f.at(to, y1, back), f.at(to, y1, 0), f.at(from, y1, 0), STONE);
  mesh.panel(f.at(from, y0, 0), f.at(from, y0, back), f.at(from, y1, back), f.at(from, y1, 0), STONE);
  mesh.panel(f.at(to, y0, back), f.at(to, y0, 0), f.at(to, y1, 0), f.at(to, y1, back), STONE);
  // Columns stand in front of the wall between windows, and one against each end.
  for (let i = 0; i <= n; i++) {
    const u = Math.min(to - 0.7, Math.max(from + 0.7, from + (i / n) * (to - from)));
    doric(mesh, ...f.spot(u, -0.95), f.ux, f.uz, y0, y1, 0.98, PALE);
  }
  for (let i = 0; i < n; i++) {
    // A balustrade between them.
    const a = from + (i / n) * (to - from);
    const b = from + ((i + 1) / n) * (to - from);
    small.block(a + 0.9, b - 0.9, y0 + 0.92, y0 + 1.1, -1.1, -0.75, PALE, true);
    for (let k = a + 1.05; k < b - 0.95; k += 0.34) small.post(k, k + 0.14, y0, y0 + 0.92, -1, -0.84, PALE);
  }
}

/** Short walls get flat piers in place of columns. */
function piers(f: Face, small: Face, y: number): void {
  if (f.length < 2.4) return f.flat(0, f.length, y + L.floor, y + L.beam, 0, STONE);
  const bays = Math.max(1, Math.round(f.length / BAY));
  windows(f, small, y, 0, f.length, bays, 0);
  for (let i = 0; i <= bays; i++) {
    const u = (i / bays) * f.length;
    const [u0, u1] = [Math.max(0, u - 0.62), Math.min(f.length, u + 0.62)];
    f.block(u0, u1, y + L.floor, y + L.beam, 0, 0.42, PALE);
    small.block(u0 - 0.12, u1 + 0.12, y + L.beam - 0.75, y + L.beam, 0.3, 0.6, PALE);
    small.block(u0 - 0.1, u1 + 0.1, y + L.floor, y + L.floor + 0.5, 0.3, 0.56, PALE);
  }
}

/** The beam over the columns: a plain course, then a frieze with bars in threes. */
function beam(f: Face, small: Face, y: number): void {
  f.flat(0, f.length, y + L.beam, y + L.cornice, 0.12, STONE);
  if (f.length < 2.4) return;
  streaks(small, y + 23, 1, 0.124, RAIN.wall);
  const n = Math.max(1, Math.round(f.length / (BAY / 2)));
  for (let i = 0; i <= n; i++) {
    const u = Math.min(f.length - 0.4, Math.max(0.4, (i / n) * f.length));
    for (const s of [-0.3, 0, 0.3]) small.post(u + s - 0.1, u + s + 0.1, y + 22, y + 22.95, 0.12, 0.22, PALE);
  }
}

const faces = (mesh: Mesh, ring: Ring): Face[] => ring.map((a, i) => new Face(mesh, a, ring[(i + 1) % ring.length]!));

/** Set-back floor, red tiles with dormers, and the white floors, each inside the last. */
function upperFloors({ mesh, details }: Site, y: number): void {
  const at = (by: number): Ring => inset(UPPER, by);
  mesh.floor(OUTLINE, y + L.cornice, SHADE);
  // A white balustrade wall just behind the cornice, with slots.
  for (const f of faces(mesh, at(1.4))) {
    f.block(0, f.length, y + L.cornice, y + L.band, -0.3, 0, WHITE, true);
    const small = f.on(details);
    small.block(0, f.length, y + L.band - 0.25, y + L.band, 0, 0.18, WHITE);
    const n = Math.round(f.length / BAY);
    for (let i = 0; i < n; i++) {
      for (const s of [-0.7, 0, 0.7]) small.flat(((i + 0.5) / n) * f.length + s - 0.22, ((i + 0.5) / n) * f.length + s + 0.22, y + 24.35, y + 24.6, 0.01, BRONZE);
      const u = ((i + 1) / n) * f.length;
      if (i < n - 1) small.block(u - 0.14, u + 0.14, y + L.band, y + L.band + 0.35, -0.3, 0, WHITE, true);
    }
  }
  const row = (f: Face, y0: number, y1: number, wide: number, low: number, high: number, wall: typeof WHITE, across: number): void => {
    const bays = Math.max(1, Math.round(f.length / BAY));
    f.storey(y + y0, y + y1, { bays, wide, low: y + low, high: y + high, deep: 0.3, wall, glass: GLASS, panes: [1, 1] });
    for (let i = 0; i < bays; i++) {
      const u = ((i + 0.5) / bays) * f.length;
      const half = Math.min(wide, (f.length / bays) * 0.86) / 2;
      frame(details, f, u - half, u + half, y + low, y + high, -0.27, across, 2);
    }
  };
  for (const f of faces(mesh, at(4))) row(f, L.cornice, L.eaves, 1.7, 24.4, 26.7, STONE, 2);
  // Tiles slope back. Each dormer is a white box with a window.
  const [foot, head] = [at(3.2), at(5.6)];
  mesh.floor(foot, y + L.eaves, STONE, [], true);
  mesh.loft(foot, y + L.eaves, foot, y + L.eaves + 0.3, PALE);
  mesh.loft(foot, y + L.eaves + 0.3, head, y + L.ridge, TILES);
  for (const f of faces(mesh, foot)) {
    const bays = Math.max(1, Math.round(f.length / BAY));
    for (let i = 0; i < bays; i++) {
      const u = ((i + 0.5) / bays) * f.length;
      f.block(u - 1.15, u + 1.15, y + 28.5, y + 30.1, -2.2, -0.45, WHITE);
      f.glass(u - 0.98, u + 0.98, y + 28.65, y + 29.9, -0.44, GLASS, [1, 1]);
      frame(details, f, u - 0.98, u + 0.98, y + 28.65, y + 29.9, -0.42, 4, 1);
      f.block(u - 1.3, u + 1.3, y + 30.1, y + 30.25, -2.3, -0.3, ZINC);
    }
  }
  const upper = at(6.4);
  mesh.floor(at(5.5), y + L.ridge, SHADE);
  for (const f of faces(mesh, upper)) {
    row(f, L.ridge, L.white, 3.6, 31.9, 33.9, WHITE, 6);
    const bays = Math.max(1, Math.round(f.length / BAY));
    for (let i = 0; i <= bays; i++) {
      const u = Math.min(f.length - 0.35, Math.max(0.35, (i / bays) * f.length));
      f.on(details).block(u - 0.35, u + 0.35, y + L.ridge, y + L.white, 0, 0.18, WHITE);
      // Window boxes spill over with flowers.
      if (i < bays) {
        const m = ((i + 0.5) / bays) * f.length;
        f.on(details).block(m - 1.7, m + 1.7, y + 31.45, y + 31.9, 0.02, 0.5, paint('#5c7a44', 'planting', i % 3 ? 'planting' : 'coral'));
      }
    }
  }
  band(mesh, upper, y + L.white, y + L.white + 0.35, 0.45, WHITE);
  const last = at(7.2);
  for (const f of faces(mesh, last)) {
    f.flat(0, f.length, y + L.white, y + L.top, 0, WHITE);
    const n = Math.max(1, Math.round(f.length / BAY));
    for (let i = 0; i < n; i++) for (const s of [-0.9, 0, 0.9]) f.on(details).flat(((i + 0.5) / n) * f.length + s - 0.35, ((i + 0.5) / n) * f.length + s + 0.35, y + 35.95, y + 36.5, 0.01, BRONZE);
  }
  band(mesh, last, y + L.top - 0.3, y + L.top, 0.3, WHITE);
  mesh.floor(upper, y + L.white, WHITE);
  mesh.floor(last, y + L.top - 0.05, ZINC);
}

/** Square corner turrets with a lattice window and a shallow roof on wide eaves. */
function turret({ mesh, details }: Site, [x, z]: P, ux: number, uz: number, y: number): void {
  const half = 3.9;
  const [y0, eaves] = [y + L.cornice, y + 31.6];
  const corner = (a: number, b: number, r: number): P => [x + (ux * a - uz * b) * r, z + (uz * a + ux * b) * r];
  const square = (r: number): Ring => orient([corner(-1, -1, r), corner(1, -1, r), corner(1, 1, r), corner(-1, 1, r)]);
  for (const f of faces(mesh, square(half))) {
    f.storey(y0, y + 28.6, { bays: 1, wide: 1.5, low: y + 25.2, high: y + 27.9, deep: 0.35, wall: STONE, glass: GLASS, panes: [1, 1] });
    frame(details, f, half - 0.75, half + 0.75, y + 25.2, y + 27.9, -0.32, 2, 4);
    const small = f.on(details);
    small.flat(half - 1.1, half + 1.1, y + 23.9, y + 24.9, 0.02, SHADE);
    for (const s of [-1, 1]) small.mesh.tube([small.at(half - s, y + 23.95, 0.06), small.at(half + s, y + 24.85, 0.06)], 0.06, 4, PALE);
  }
  band(mesh, square(half), y + 28.6, y + 29, 0.4, PALE);
  const neck = square(half - 0.7);
  for (const f of faces(mesh, neck)) {
    f.flat(0, f.length, y + 29, eaves, 0, STONE);
    for (let i = 0; i < 4; i++) f.on(details).flat(1.2 + i, 1.8 + i, y + 29.8, y + 30.6, 0.015, BRONZE);
  }
  mesh.floor(square(half - 0.05), y + 29, PALE);
  const eave = square(half + 0.7);
  mesh.prism(eave, eaves, eaves + 0.25, PALE, PALE, true);
  mesh.loft(eave, eaves + 0.25, square(1.5), eaves + 1.25, ZINC);
  mesh.floor(square(1.5), eaves + 1.25, ZINC);
}

/** The glass room and white tents in the middle of the bay front, and the flag. */
function lookout({ mesh, details }: Site, y: number): void {
  const f = new Face(mesh, [257, 109], [257.4, 91]);
  f.block(0, 18, y + L.top - 0.3, y + 41.4, -9, 0, WHITE, true);
  f.glass(1, 7, y + 38, y + 41, 0.02, GLASS, [4, 2]);
  f.glass(11, 17, y + 38, y + 41, 0.02, GLASS, [4, 2]);
  const [bx, bz] = f.spot(9, 0);
  mesh.turned(bx, bz, [[2.4, y + 38], [2.4, y + 41]], 12, paint('#6f858b', 'greenhouse'), [6, 1]);
  mesh.turned(bx, bz, [[2.9, y + 41], [2.9, y + 41.4], [0, y + 41.4]], 16, WHITE);
  f.block(-0.4, 18.4, y + 41.4, y + 41.7, -9.4, 0.4, WHITE, true);
  const rail = f.on(details);
  rail.block(0, 18, y + 42.6, y + 42.68, -0.05, 0.05, BRONZE, true);
  for (let u = 0; u <= 18; u += 1.5) rail.block(u - 0.03, u + 0.03, y + 41.7, y + 42.6, -0.03, 0.03, BRONZE, true);
  for (const [u, r, h] of [[3.2, 2.6, 44], [9, 3.9, 44.4], [14.8, 2.6, 44]] as const) {
    const [x, z] = f.spot(u, -4);
    mesh.turned(x, z, [[r, y + h], [r * 0.5, y + h + 0.5], [r * 0.18, y + h + 1.2], [0.03, y + h + 2.2]], 8, WHITE);
    mesh.turned(x, z, [[0, y + h + 0.3], [r, y + h]], 8, SHADE);
    for (const a of [0.4, 2, 3.5, 5.1]) mast(details, x + Math.cos(a) * r * 0.9, z + Math.sin(a) * r * 0.9, y + 41.7, h - 41.7, 0.05, WHITE);
  }
  const [px, pz] = f.spot(9, -8);
  mast(mesh, px, pz, y + 41.4, 11, 0.1, WHITE);
  // Red over white.
  for (const [low, colour] of [[50.1, '#d9d7d0'], [51, '#b8322f']] as const) {
    const flag = (u: number, h: number): [number, number, number] => [px + 0.1 + u, y + h - u * 0.16, pz + Math.sin(u * 2.4) * 0.18];
    mesh.sheet([[0, 1, 2, 2.7].map((u) => flag(u, low)), [0, 1, 2, 2.7].map((u) => flag(u, low + 0.9))], paint(colour), [1, 1], true);
  }
}

function fullerton(site: Site): void {
  const { mesh, details } = site;
  const y = groundAt(site, 240, 100);
  for (const f of faces(mesh, OUTLINE)) {
    const small = f.on(details);
    base(f, small, y);
    if (f.length > 17) colonnade(f, small, y);
    else piers(f, small, y);
    beam(f, small, y);
  }
  band(mesh, OUTLINE, y + L.base, y + L.base + 0.25, 0.25, PALE);
  band(mesh, OUTLINE, y + L.base + 0.25, y + L.floor, 0.5, PALE);
  band(mesh, OUTLINE, y + 21.65, y + 21.85, 0.24, PALE);
  band(mesh, OUTLINE, y + 23, y + 23.3, 0.7, PALE);
  band(mesh, OUTLINE, y + 23.3, y + L.cornice, 1.3, PALE);
  upperFloors(site, y);
  for (const [at, ux, uz] of [[[261.2, 54], 0, 1], [[258.6, 153.2], 0.2, 0.98], [[235.6, 48], 0.86, 0.51], [[230.5, 151.5], 0.41, 0.91]] as [P, number, number][]) turret(site, at, ux, uz, y);
  lookout(site, y);
  entrance(site, y);
}

/** Canopy and steps on Fullerton Square. */
function entrance({ mesh, details }: Site, y: number): void {
  const f = new Face(mesh, [238.42, 167.81], [258.27, 163.8]);
  const [u0, u1] = [3, f.length - 3];
  f.block(u0, u1, y + 4.95, y + 5.25, 0, 4.6, BRONZE);
  f.on(details).block(u0 - 0.1, u1 + 0.1, y + 4.85, y + 5.35, 4.5, 4.7, paint('#8a7548', 'metal'));
  for (let u = u0 + 0.6; u < u1; u += 1.2) f.on(details).flat(u, u + 0.7, y + 4.86, y + 4.87, 4, BRONZE);
  // Three shallow steps up to bronze doors, and flags over the canopy.
  for (let k = 0; k < 3; k++) f.block(u0 + 2 + k * 0.3, u1 - 2 - k * 0.3, y, y + 0.13 * (k + 1), 0, 1.5 - k * 0.42, k % 2 ? PALE : SHADE);
  const g = f.on(details);
  for (const i of [1, 2]) {
    // Double doors fill the two middle arches.
    const m = ((i + 0.5) * f.length) / Math.round(f.length / BAY);
    g.block(m - 1.25, m + 1.25, y + 0.39, y + 3.15, -0.45, -0.38, BRONZE);
    for (const k of [-0.6, 0.6]) {
      g.flat(m + k - 0.48, m + k + 0.48, y + 0.65, y + 2.95, -0.37, ROOM);
      g.block(m + k * 0.15 - 0.02, m + k * 0.15 + 0.02, y + 1.3, y + 2, -0.38, -0.3, paint('#b59a5f', 'gold'));
    }
    f.flat(m - 1.25, m + 1.25, y + 0.39, y + 0.72, 0.004, BRONZE);
  }
  for (const [u, colours] of [[u0 + 3, ['#d9d7d0', '#b8322f']], [u1 - 3, ['#d9d7d0', '#b8322f']], [(u0 + u1) / 2, ['#b79a5b', '#2f4a43']]] as [number, string[]][]) {
    details.tube([f.at(u, y + 7.7, 0.1), f.at(u, y + 9.4, 2.9)], 0.04, 5, PALE);
    colours.forEach((c, k) => {
      const [low, high] = [y + 7.55 + k * 0.75, y + 8.3 + k * 0.75];
      details.sheet([[0, 0.7, 1.4], [0, 0.7, 1.4]].map((row, r) => row.map((d) => f.at(u + Math.sin(d * 3) * 0.08, (r ? high : low) - 0.05 + d * 0.3, 1.2 + d))), paint(c), [1, 1], true);
    });
  }
  // Hung from the wall on rods, so nothing stands in the way below.
  for (const u of [u0 + 1.5, (u0 + u1) / 2, u1 - 1.5]) details.tube([f.at(u, y + 8.6, 0.1), f.at(u, y + 5.2, 4.2)], 0.05, 5, BRONZE);
  for (const u of [u0 - 1.4, u1 + 1.4]) {
    const [x, z] = f.spot(u, 0.9);
    mesh.turned(x, z, [[0.45, y], [0.5, y + 0.6], [0.62, y + 0.9], [0.5, y + 0.92], [0, y + 0.9]], 10, SHADE);
    details.turned(x, z, [[0.4, y + 0.9], [0.62, y + 1.3], [0.42, y + 1.9], [0, y + 2.1]], 8, paint('#4f7a3c', 'planting', 'planting'));
  }
}

const HIDE = (why: string): { hide: true; why: string } => ({ hide: true, why });
export default {
  models: [{ name: 'The Fullerton Hotel', tile: '117_116', build: fullerton }],
  corrections: {
    '5ac3ea45': HIDE('The Fullerton Hotel, modelled by hand'),
    '02eea91f': HIDE('A small part of the Fullerton Hotel that its model already covers'),
    'fcf2436c': HIDE('A small part of the Fullerton Hotel that its model already covers'),
    '8cffb61e': { height: 5, look: { kind: 'block', wall: 'arcade', street: 'arcade', colour: '#cbc7bb', roof: 'flat' }, why: 'The low riverside terrace of the Fullerton Hotel' },
  },
} satisfies Landmark;
