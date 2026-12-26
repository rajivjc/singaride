/**
 * Along Telok Blangah Road: the red temple behind a wall of turquoise waves, and three petrol
 * stations. All follow street photos of April 2023. Guessed: the temple's sides, back and
 * depth, and what is under the far half of each canopy. The stations carry no names.
 */
import { Place, curvedRoof, lantern, tailDragon, type RoofStyle } from '../chinese.ts';
import type { Site } from '../generic.ts';
import type { Paint, V3 } from '../mesh.ts';
import { Face } from '../relief.ts';
import { inset, scaled, tidy } from '../shape.ts';
import { around, lowest, sides, spot } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { ball, mix, paint } from './kit.ts';
import { slab, streetBy } from './marina-kit.ts';

const RED = paint('#b5282c');
const DARK = paint('#33201d');
const YELLOW = paint('#e0a22e');
const GOLD = paint('#cf9a37');
const SEA = paint('#2f9d90');
const FOAM = paint('#8fd0c2');
const SCALES = paint('#5b8fa8');
const ROOF: RoofStyle = { tiles: '#a83a34', ridge: '#c8413f', under: '#7a221f', gable: '#b5282c', edge: '#e0a22e' };

function temple(site: Site): void {
  const { mesh, details } = site;
  const ring = tidy(site.city.outline('98_110', 'e909adbe'), 0.3);
  const y = lowest(site, ring);
  const front = sides(ring).reduce((a, b) => (b.n[1] > a.n[1] ? b : a));
  // The hall stands back, so that the waves keep off the footpath.
  const f = new Face(mesh, spot(front, 0, -3), spot(front, front.length, -3));
  const near = f.on(details);
  const w = f.length;
  const deep = 22;
  const mid = w / 2;
  // The hall: a dark open front below, a balcony and barred windows above.
  f.block(0, w, y - 0.3, y + 4, -deep, -4, RED, true);
  f.flat(1, w - 1, y + 0.4, y + 3.4, -3.97, DARK);
  for (const u of [0.4, w * 0.26, w * 0.4, w * 0.6, w * 0.74, w - 0.4]) f.block(u - 0.3, u + 0.3, y, y + 4, -4, -1.2, RED, true);
  f.block(-0.6, w + 0.6, y + 4, y + 4.4, -deep, 0.3, RED, true);
  f.block(-0.6, w + 0.6, y + 5.1, y + 5.3, 0, 0.3, RED, true);
  near.block(-0.6, w + 0.6, y + 4.35, y + 4.5, 0.3, 0.36, YELLOW, true);
  for (let u = -0.4; u <= w + 0.4; u += 0.5) near.block(u - 0.1, u + 0.1, y + 4.4, y + 5.1, 0.05, 0.25, paint('#3f8f7a'));
  for (const u of [mid - w * 0.33, mid + w * 0.33]) { f.block(u - 0.9, u + 0.9, y + 4.35, y + 5.3, 0.3, 0.42, YELLOW, true); near.flat(u - 0.6, u + 0.6, y + 4.6, y + 5.05, 0.44, DARK); }
  f.block(1.2, w - 1.2, y + 4.4, y + 7.9, -deep + 2, -2.6, RED, true);
  f.block(mid - 2.8, mid + 2.8, y + 4.4, y + 8.6, -deep + 4, -1.6, RED, true);
  for (const u of [w * 0.2, w * 0.8, mid - 1.4, mid + 1.4]) {
    const out = Math.abs(u - mid) < 2 ? -1.6 : -2.6;
    near.flat(u - 0.75, u + 0.75, y + 5.4, y + 7.1, out + 0.03, DARK);
    for (let k = -3; k <= 3; k++) near.flat(u + k * 0.21 - 0.03, u + k * 0.21 + 0.03, y + 5.4, y + 7.1, out + 0.06, RED);
  }
  // Swept roofs, the middle one higher, with dragons.
  const [x, z] = f.spot(mid, -7);
  const at = new Place(x, z, y + 7.9, f.ux, f.uz);
  curvedRoof(mesh, at, w + 0.6, 11, 2, 0.9, ROOF, 10);
  curvedRoof(mesh, at.moved(0, 0.4, 0.8), 7.4, 11.5, 2.1, 0.9, ROOF, 10);
  for (const s of [-1, 1]) { tailDragon(details, at.moved(s * 1.7, 0.4, 2.9), -s, 1); tailDragon(details, at.moved(s * 6.2, 0, 2), -s, 0.8); }
  const [bx, bz] = f.spot(mid, -17);
  curvedRoof(mesh, new Place(bx, bz, y + 7.9, f.ux, f.uz), w - 1, 9, 2, 0.8, ROOF, 10);

  // A yellow awning over the terrace, on thin posts.
  const [from, to] = [-4, w + 4];
  mesh.sheet([[f.at(from, y + 3.5, 3.4), f.at(to, y + 3.5, 3.4)], [f.at(from, y + 4, 0.2), f.at(to, y + 4, 0.2)]], YELLOW, [6, 1], true);
  for (let u = from + 0.3; u <= to; u += (to - from - 0.6) / 6) { const [px, pz] = f.spot(u, 3.2); if (!streetBy(site, [px, pz], 0.5)) mesh.turned(px, pz, [[0.07, y], [0.07, y + 3.5]], 6, YELLOW); }

  // The wall of waves on both sides of the gate: three rolling rows with foam on their crests.
  const gate = 2;
  const wave = (a: number, b: number): void => {
    const n = Math.max(2, Math.round((b - a) / 0.45));
    const rows = [[0.55, -0.3], [0.62, 0.5], [0.3, 0.7], [0.42, 1.25], [0.12, 1.4], [0.16, 1.85]] as const;
    const points = rows.map(([out, h], k) => Array.from({ length: n + 1 }, (_, i): V3 => {
      const u = mix(a, b, i / n);
      return f.at(u, y + h + (k ? Math.sin(u * 2.1 + k * 1.7) * 0.13 + Math.sin(u * 4.7 + k) * 0.07 : 0), 4 + out + Math.sin(u * 3.1 + k * 2.2) * 0.1);
    }));
    mesh.sheet(points, SEA, [(b - a) / 2, 2]);
    f.block(a, b, y - 0.3, y + 1.7, 3.7, 4.12, SEA, true);
    for (const k of [1, 3, 5]) details.tube(points[k]!, 0.07, 4, FOAM);
  };
  wave(from, mid - gate);
  wave(mid + gate, to);
  // Painted figures riding the waves.
  const robes = ['#c8574f', '#4f86b0', '#3f9a5a', '#33455c', '#d08a2c', '#b8474a', '#6a5aa0', '#d8b23e'];
  robes.forEach((colour, i) => {
    const u = i < 3 ? mix(from + 1.6, mid - gate - 1, i / 2) : mix(mid + gate + 1, to - 1, (i - 3) / 4);
    const [px, pz] = f.spot(u, 4.05);
    const cloth = paint(colour);
    details.turned(px, pz, [[0.42, y + 1.6], [0.48, y + 1.85], [0.27, y + 2.35], [0.3, y + 2.6], [0.1, y + 2.75]], 8, cloth);
    ball(details, f.at(u, y + 2.92, 4.05), [0.16, 0.2, 0.16], paint('#d9a988'), 0, 7);
    ball(details, f.at(u, y + 3.1, 4.02), [0.17, 0.1, 0.17], paint('#26201f'), 0, 6);
    for (const s of [-1, 1]) details.tube([f.at(u + s * 0.25, y + 2.5, 4.05), f.at(u + s * 0.5, y + 2.2, 4.3), f.at(u + s * 0.34, y + 2.45, 4.55)], 0.09, 5, cloth);
    ball(details, f.at(u, y + 1.62, 4.2), [0.62, 0.2, 0.4], paint(robes[(i + 3) % robes.length]!), 0, 7);
  });

  // The gate: two columns wound with golden dragons, and a blue beam of clouds with a red board.
  for (const s of [-1, 1]) {
    const u = mid + s * (gate - 0.2);
    const [px, pz] = f.spot(u, 4.1);
    mesh.turned(px, pz, [[0.42, y - 0.2], [0.34, y + 0.4], [0.3, y + 3.6]], 10, SCALES);
    const coil = Array.from({ length: 33 }, (_, i): V3 => { const a = i * 0.62; return f.at(u + Math.cos(a) * 0.38, y + 0.3 + i * 0.105, 4.1 + Math.sin(a) * 0.38); });
    details.tube(coil, (t) => 0.08 + 0.08 * Math.sin(t * Math.PI), 6, GOLD);
    details.tube([f.at(u, y + 3.6, 4.1), f.at(u + s * 0.5, y + 4.3, 4.15), f.at(u + s * 0.3, y + 5, 4.2), f.at(u - s * 0.4, y + 5.15, 4.25), f.at(u - s * 0.65, y + 4.85, 4.3)], (t) => 0.2 - 0.06 * t, 7, GOLD);
    ball(details, f.at(u - s * 0.75, y + 4.8, 4.32), [0.32, 0.22, 0.22], GOLD, 0, 7);
    for (const k of [0, 1, 2]) lantern(details, ...f.at(mid + s * (2.7 + k * 1.1), y + 3.2, 4.4), 0.26);
  }
  f.block(mid - gate, mid + gate, y + 3.35, y + 4.15, 3.85, 4.35, SCALES, true);
  f.block(mid - 0.95, mid + 0.95, y + 3.4, y + 4.1, 4.35, 4.42, RED, true);
  near.block(mid - 1.05, mid + 1.05, y + 4.1, y + 4.18, 4.3, 4.46, GOLD, true);
  for (let i = 0; i < 9; i++) ball(details, f.at(mid - gate + 0.25 + i * 0.44, y + 4.2 + 0.14 * Math.sin(i * 1.9), 4.1), [0.3, 0.2, 0.26], SCALES, 0, 6);
}

interface Station { tile: string; id: string; edge: string; band: string }

/** A petrol station: a flat canopy with a coloured edge on white columns, pumps on islands, and a small shop at the back. */
function station(site: Site, o: Station): void {
  const { mesh, details } = site;
  const ring = tidy(site.city.outline(o.tile, o.id), 0.4);
  const y = lowest(site, ring);
  const [edge, band, white]: Paint[] = [paint(o.edge, 'metal'), paint(o.band, 'metal'), paint('#e3e4e1', 'metal')];
  mesh.prism(inset(ring, 0.1), y + 5, y + 5.9, edge!, white!, true);
  for (const s of sides(ring)) { slab(mesh, s, 0, s.length, y + 5.35, y + 5.6, -0.1, 0.06, band!); }
  for (const { at: [x, z] } of around(scaled(ring, 0.62), 11)) {
    if (streetBy(site, [x, z], 0.8)) continue;
    mesh.turned(x, z, [[0.28, y - 0.2], [0.28, y + 5]], 10, white!);
    const long = sides(ring).reduce((a, b) => (b.length > a.length ? b : a));
    mesh.box(x, z, long.t[0], long.t[1], 3.4, 1.1, y - 0.1, y + 0.18, paint('#b9b7b0'));
    for (const k of [-1.05, 1.05]) {
      mesh.box(x + long.t[0] * k, z + long.t[1] * k, long.t[0], long.t[1], 0.9, 0.55, y + 0.18, y + 1.75, white!);
      details.box(x + long.t[0] * k, z + long.t[1] * k, long.t[0], long.t[1], 0.92, 0.57, y + 1.35, y + 1.75, edge!);
      details.box(x + long.t[0] * k, z + long.t[1] * k, long.t[0], long.t[1], 0.5, 0.59, y + 0.95, y + 1.25, paint('#22282b'));
    }
  }
  for (const s of sides(ring)) if (s.length > 14) for (let d = 3; d < s.length - 2; d += 5) {
    const [x, z] = spot(s, d, -3);
    details.box(x, z, s.t[0], s.t[1], 1.1, 0.5, y + 4.94, y + 5, paint('#e9ead9', 'plain', 'lamp'), undefined, true);
  }
}

const STATIONS: (Station & { name: string })[] = [
  { name: 'Petrol station by the towers', tile: '97_110', id: 'eb029977', edge: '#17969a', band: '#1f7f9c' },
  { name: 'Petrol station by the hotel', tile: '100_109', id: 'f10e5a0f', edge: '#e2b11d', band: '#c8402c' },
  { name: 'Petrol station by the churches', tile: '101_109', id: '97317353', edge: '#c9312e', band: '#e6e6e4' },
];

export default {
  models: [
    { name: 'The red temple on Telok Blangah Road', tile: '98_110', build: temple },
    ...STATIONS.map((s) => ({ name: s.name, tile: s.tile, build: (site: Site) => station(site, s) })),
  ],
  corrections: {
    e909adbe: { hide: true, why: 'Modelled by hand in telok-blangah.ts' },
    ...Object.fromEntries(STATIONS.map((s) => [s.id, { hide: true, why: 'Modelled by hand in telok-blangah.ts' }])),
  },
} satisfies Landmark;
