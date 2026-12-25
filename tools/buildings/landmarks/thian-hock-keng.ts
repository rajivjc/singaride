/**
 * Thian Hock Keng, the Hokkien temple on Telok Ayer Street: an entrance hall, a
 * courtyard with its main hall, a rear hall and side wings, and the eight-sided
 * pagoda in the yard next door behind a painted gate.
 */
import { Place, curvedRoof, hall, lantern, skirt, tailDragon, type HallStyle, type RoofStyle } from '../chinese.ts';
import type { Site } from '../generic.ts';
import type { Paint, V3 } from '../mesh.ts';
import { circle } from '../shape.ts';
import type { Landmark } from './index.ts';
import { groundAt, paint } from './kit.ts';

const [TILE, ID] = ['115_114', '42e8ba0a'];
const ROOF: RoofStyle = { tiles: '#737b69', ridge: '#7b827f', under: '#4a2a20', gable: '#c9c4b6', edge: '#4c6b52' };
const TIMBER: HallStyle = { wall: '#c4beb0', timber: '#4b2a20', panel: '#5a241b', lattice: '#a98440' };
const GRANITE = paint('#aaa69b');
// The front wall, darkened by a century of incense and traffic.
const WALL = paint('#5f5d55');
const FRAME = paint('#7d796e');
const PALE = paint('#c3c9c6');
const DARK = paint('#4d5250');
const GOLD = paint('#b08d48');

/** Rows of small flowers, birds and figures in cut porcelain along a ridge. */
function porcelain(site: Site, at: Place, half: number, height: number): void {
  const colours = ['#c9583a', '#3f8f6a', '#3a6fa0', '#d9b04a', '#d58aa0', '#e4dcc6'];
  const n = Math.round((half * 2) / 0.42);
  for (let i = 0; i < n; i++) {
    const u = ((i + 0.5) / n - 0.5) * half * 2;
    for (const v of [-0.2, 0.2]) {
      const p: Paint = paint(colours[(i * 5 + (v > 0 ? 2 : 0)) % 6]!);
      at.box(site.details, u, v, 0.26, 0.06, height - 0.34 + (i % 2) * 0.06, height - 0.1 + (i % 3) * 0.04, p, p, false);
    }
  }
}

function lion(site: Site, at: Place, facing: number): void {
  const stone = paint('#9c988c');
  at.box(site.mesh, 0, 0, 0.8, 1, 0, 0.75, GRANITE);
  const [x, z] = at.p(0, 0);
  site.details.turned(x, z, [[0.3, at.y + 0.75], [0.34, at.y + 1], [0.2, at.y + 1.35], [0.32, at.y + 1.5], [0.32, at.y + 1.75], [0.1, at.y + 1.95], [0, at.y + 1.95]], 8, stone);
  at.box(site.details, 0, facing * 0.3, 0.24, 0.22, 1.42, 1.62, stone);
  for (const u of [-0.17, 0.17]) at.box(site.details, u, facing * 0.28, 0.14, 0.16, 0.75, 1.2, stone);
}

/** The entrance hall: grey granite, three pairs of painted doors and round stone windows. */
function graniteHall({ mesh, details }: Site, at: Place, long: number, deep: number, tall: number): void {
  mesh.walls(at.ring(long, deep), at.y, at.y + tall, WALL);
  for (const back of [false, true]) {
    const face = back ? new Place(...at.p(0, -deep / 2), at.y, -at.ux, -at.uz) : at.moved(0, deep / 2);
    face.box(mesh, 0, 0.08, long, 0.2, tall - 0.5, tall, paint(TIMBER.timber));
    for (let i = 0; i <= 6; i++) face.box(mesh, (i / 6 - 0.5) * (long - 0.4), 0.06, 0.4, 0.16, 0, tall - 0.5, FRAME);
    for (const [u, wide, colour] of [[0, 2, '#2c2620'], [-2.35, 1.3, '#2c2620'], [2.35, 1.3, '#2c2620'], [-7, 1.7, '#3a4a40'], [7, 1.7, '#3a4a40']] as const) {
      face.box(mesh, u, 0.05, wide + 0.4, 0.14, 0, 3.2, FRAME);
      face.box(mesh, u, 0.09, wide, 0.12, 0.1, 2.95, paint(colour));
      // Door gods and dragons, in gold on black.
      for (const s of [-1, 1]) {
        const m = u + (s * wide) / 4;
        const w = wide * 0.17;
        face.patch(details, m - w, m + w, 0.35, 0.95, 0.17, GOLD);
        for (let k = 0; k < 5; k++) face.patch(details, m - w * (0.5 + (k % 2) * 0.45), m + w * (0.95 - (k % 2) * 0.35), 1.15 + k * 0.3, 1.36 + k * 0.3, 0.17, k % 2 ? GOLD : paint('#a5562f'));
      }
      face.patch(details, u - 0.015, u + 0.015, 0.1, 2.95, 0.18, DARK);
    }
    for (const u of [-9.1, -4.75, 4.75, 9.1]) {
      const wheel = (r: number, n: number, k: number): V3[] => Array.from({ length: n + 1 }, (_, i) => face.at(u + Math.cos((i / n) * Math.PI * 2) * r, k, 2 + Math.sin((i / n) * Math.PI * 2) * r));
      details.sheet([wheel(0.62, 16, 0.17), wheel(0, 16, 0.17)], DARK, [1, 1], true);
      details.tube(wheel(0.64, 16, 0.18), 0.07, 4, FRAME);
      for (let k = 0; k < 4; k++) details.tube([face.at(u + Math.cos(k * 0.785) * 0.6, 0.19, 2 + Math.sin(k * 0.785) * 0.6), face.at(u - Math.cos(k * 0.785) * 0.6, 0.19, 2 - Math.sin(k * 0.785) * 0.6)], 0.035, 3, FRAME);
    }
  }
}

/** A hall with one curved roof, or three with the middle one raised. */
function temple(site: Site, at: Place, long: number, deep: number, tall: number, rise: number, options: { split?: boolean; dragons?: boolean; doors?: boolean }): void {
  const { mesh, details } = site;
  if (options.doors) graniteHall(site, at, long, deep, tall);
  else hall(mesh, details, at.ring(long, deep), at.y, at.y + tall, TIMBER, 3.5);
  const wide = deep + 3.4;
  if (options.split) {
    for (const s of [-1, 1]) {
      curvedRoof(mesh, at.moved(s * long * 0.335, 0, tall - 0.55), long * 0.33 + 0.6, wide, rise, 0.5, ROOF, 8);
      porcelain(site, at.moved(s * long * 0.335, 0, tall - 0.55 + rise), long * 0.14, 0.45);
    }
    curvedRoof(mesh, at.moved(0, 0, tall + 0.35), long * 0.4, wide, rise + 0.2, 0.9, ROOF);
    mesh.box(at.x, at.z, at.ux, at.uz, long * 0.36, wide * 0.6, at.y + tall - 0.3, at.y + tall + 0.6, paint(TIMBER.timber));
    porcelain(site, at.moved(0, 0, tall + 0.35 + rise + 0.2), long * 0.14, 0.45);
    // A dragon stands on each end of each ridge.
    if (options.dragons) for (const s of [-1, 1]) {
      tailDragon(details, at.moved(s * long * 0.155, 0, tall + rise + 1.2), -s, 0.95);
      tailDragon(details, at.moved(s * long * 0.46, 0, tall + rise + 0.1), -s, 0.8);
    }
  } else {
    curvedRoof(mesh, at.moved(0, 0, tall - 0.4), long + 2, wide, rise, 1.1, ROOF);
    porcelain(site, at.moved(0, 0, tall - 0.4 + rise), long * 0.36, 0.45);
    if (options.dragons) for (const s of [-1, 1]) tailDragon(details, at.moved(s * long * 0.4, 0, tall + rise + 0.4), -s, 1.1);
  }
}

function thianHockKeng(site: Site): void {
  const { mesh, details } = site;
  const y = groundAt(site, 160, 160);
  // u runs down Telok Ayer Street and v comes out of the temple towards it.
  const front = new Place(168.25, 156.7, y, -0.476, 0.879);
  const out = front.p(0, 1)[0] > front.x ? 1 : -1;
  const at = (u: number, v: number, h = 0): Place => front.moved(u, v * out, h);

  // One granite platform with steps along the front.
  mesh.floor(at(0, -16).ring(29.6, 31.6), y + 0.5, GRANITE);
  mesh.walls(at(0, -16).ring(29.6, 31.6), y - 0.2, y + 0.5, GRANITE);
  for (let i = 0; i < 2; i++) at(0, 0.05 + i * 0.4).box(mesh, 0, 0, 14, 0.42, 0, 0.3 - i * 0.15, GRANITE);

  temple(site, at(0, -5.2, 0.45), 21, 6.4, 4.6, 2.5, { split: true, dragons: true, doors: true });
  temple(site, at(0, -21.5, 0.6), 19, 11, 5.6, 3.6, { dragons: true });
  temple(site, at(3.5, -40.5, 0.1), 19, 7, 4.6, 2.6, {});
  for (const s of [-1, 1]) {
    // Side wings, ridge front to back.
    const wing = at(s * 12.7, -16, 0.45).turned();
    hall(mesh, details, wing.ring(29, 3.6), y + 0.45, y + 4.1, TIMBER, 3.6);
    curvedRoof(mesh, wing.moved(0, 0, 3.4), 30.4, 5.2, 1.5, 0.7, ROOF);
  }

  // The porch: carved granite posts, lanterns, a name board, drum stones and lions.
  for (const u of [-9.4, -6.2, -3, 3, 6.2, 9.4]) {
    at(u, -0.9, 0.45).column(mesh, 0, 0, 0, 4.1, 0.24, GRANITE, 8);
    const [x, z] = at(u, -0.9).p(0, 0);
    details.prism(circle(x, z, 0.36, 8), y + 0.45, y + 0.8, GRANITE);
    for (let k = 0; k < 6; k++) {
      const a = k * 1.05;
      details.tube([[x + Math.cos(a) * 0.26, y + 1 + k * 0.45, z + Math.sin(a) * 0.26], [x + Math.cos(a + 1.05) * 0.26, y + 1.45 + k * 0.45, z + Math.sin(a + 1.05) * 0.26]], 0.07, 4, paint('#8c887d'));
    }
  }
  at(0, -0.9).box(mesh, 0, 0, 19.4, 0.3, 4.4, 4.75, paint(TIMBER.timber));
  at(0, -0.62).box(details, 0, 0, 3.4, 0.12, 4.55, 5.35, paint('#1f2a26'), GOLD);
  for (let i = 0; i < 4; i++) at(-1.2 + i * 0.8, -0.54).box(details, 0, 0, 0.42, 0.04, 4.72, 5.18, GOLD);
  for (const u of [-7.8, -4.6, -1.5, 1.5, 4.6, 7.8]) {
    const [x, z] = at(u, -0.5).p(0, 0);
    lantern(details, x, y + 4.45, z, u * u < 4 ? 0.46 : 0.34);
  }
  // Gilded carving under the eaves, and an iron railing between the posts.
  for (let i = 0; i < 40; i++) {
    const u = ((i + 0.5) / 40 - 0.5) * 19;
    at(u, -0.72).box(details, 0, 0, 0.34, 0.08, 4.18 + (i % 2) * 0.1, 4.42, i % 3 ? GOLD : paint('#6d2a1e'));
  }
  const IRON = paint('#4f7a6c');
  for (const u of [-7.8, -4.6, 4.6, 7.8]) {
    for (const h of [0.6, 1.35]) at(u, -0.55).box(mesh, 0, 0, 2.7, 0.06, h, h + 0.07, IRON);
    for (let k = 0; k < 14; k++) at(u - 1.3 + k * 0.2, -0.55).box(details, 0, 0, 0.035, 0.035, 0.45, 1.6, IRON, undefined, false);
  }
  for (const u of [-3.4, 3.4]) lion(site, at(u, 0.75), out);

  // The yard to the south: a low hall, a wall with a painted gate, and the pagoda.
  const high = 2.6;
  const wallTo = (u0: number, v0: number, u1: number, v1: number): void => {
    const [a, b] = [at(u0, v0), at(u1, v1)];
    const m = new Place((a.x + b.x) / 2, (a.z + b.z) / 2, y, b.x - a.x, b.z - a.z);
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    m.box(mesh, 0, 0, length, 0.34, 0, high, PALE);
    m.box(mesh, 0, 0, length, 0.7, high, high + 0.14, paint(ROOF.tiles));
    m.box(mesh, 0, 0, length, 0.42, high + 0.14, high + 0.3, paint(ROOF.tiles));
    m.box(mesh, 0, 0, length, 0.46, 0, 0.5, GRANITE);
    // Green glazed vents in the wall.
    const n = Math.floor(length / 3);
    for (let i = 0; i < n; i++) for (const v of [-0.19, 0.19]) {
      const u = ((i + 0.5) / n - 0.5) * length;
      m.box(details, u, v, 1.3, 0.06, 1.1, 2, paint('#cfc2a2'));
      for (let k = 0; k < 5; k++) m.box(details, u - 0.48 + k * 0.24, v * 1.18, 0.1, 0.05, 1.18, 1.92, paint('#3f7f66'));
    }
  };
  wallTo(15.4, -1, 38.6, -1);
  wallTo(45.6, -1, 56.4, -1);
  wallTo(56.4, -1, 56.4, -22);
  wallTo(56.4, -22, 34, -24);
  const school = at(25, -12, 0.2);
  hall(mesh, details, school.ring(17, 8), y + 0.2, y + 4.4, { ...TIMBER, wall: '#e2d8c0' }, 3.4);
  curvedRoof(mesh, school.moved(0, 0, 3.9), 18.6, 10.6, 2.5, 0.8, ROOF);
  porcelain(site, school.moved(0, 0, 6.4), 6, 0.45);

  const gate = at(42.1, -1);
  for (const u of [-3, -1.5, 1.5, 3]) gate.box(mesh, u, 0, 0.6, 0.7, 0, 4.2, paint('#c9b48a'));
  gate.box(mesh, 0, 0, 6.6, 0.6, 3.3, 4.4, paint('#4f8a86'));
  for (const u of [-2.25, 2.25]) gate.box(mesh, u, 0, 1, 0.16, 0, 3.3, paint('#8f2a1f'));
  gate.box(mesh, 0, 0, 2.5, 0.16, 0, 3.3, paint('#8f2a1f'));
  for (let i = 0; i < 9; i++) for (const v of [-0.33, 0.33]) gate.box(details, -2.8 + i * 0.7, v, 0.44, 0.08, 3.5, 4.15, paint(['#d9b04a', '#c9583a', '#e4dcc6', '#d58aa0'][i % 4]!));
  curvedRoof(mesh, gate.moved(0, 0, 4.4), 4.2, 2.4, 1.1, 0.5, ROOF, 8);
  for (const s of [-1, 1]) curvedRoof(mesh, gate.moved(s * 2.8, 0, 3.8), 1.9, 2, 0.8, 0.3, ROOF, 6);

  // Eight sides, three storeys.
  const [px, pz] = [133, 186.3];
  mesh.prism(circle(px, pz, 5.6, 8), y - 0.2, y + 0.6, GRANITE);
  for (const [r, low, tall] of [[4.4, 0.6, 4.2], [3.5, 5.4, 3.1], [2.6, 9.1, 2.8]] as const) {
    const ring = circle(px, pz, r, 8);
    hall(mesh, details, ring, y + low, y + low + tall, { ...TIMBER, wall: '#dcd2ba', panel: '#3f6f66' }, 3.4);
    skirt(mesh, ring, y + low + tall - 0.35, 1.3, r < 3 ? 2.6 : 1.1, 0.7, ROOF, r < 3 ? 2.55 : 0.85);
    // A green tiled balcony between storeys.
    if (r < 4) skirt(mesh, circle(px, pz, r + 0.1, 8), y + low - 0.1, 0.5, 0.35, 0.1, ROOF, 0.05);
  }
  mesh.turned(px, pz, [[0.5, y + 14], [0.28, y + 14.4], [0.5, y + 14.8], [0.2, y + 15.2], [0.34, y + 15.6], [0.08, y + 16], [0, y + 17.2]], 10, paint('#3f8f6a'));
}

export default {
  models: [{ name: 'Thian Hock Keng', tile: TILE, build: thianHockKeng }],
  corrections: { [ID]: { hide: true, why: 'Thian Hock Keng is modelled by hand' } },
} satisfies Landmark;
