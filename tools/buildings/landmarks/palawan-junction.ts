/**
 * The junction where Palawan Beach Walk, Tanjong Beach Walk and Artillery Avenue meet on Sentosa, from
 * street photos: the long shelters under brown shingles on dark red posts, each piece a step higher than
 * the one before, the low covered walk to the zebra crossing, the barrier across Palawan Beach Walk, and
 * the board with the free parking places. The beach club behind the shelter is in tanjong-beach-walk.ts,
 * the leaves around the island are in data/trees/placed/palawan-junction.json, and the paint on the road is in tools/markings/sentosa.ts.
 *
 * Guessed: how long each shelter is, because trees hide them from above, and the colours of the kiosk's sides.
 */
import { lettering } from '../../hdb/kit.ts';
import type { Site } from '../generic.ts';
import type { V3 } from '../mesh.ts';
import { orient, type P, type Ring } from '../shape.ts';
import { lowest } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { paint, steps } from './kit.ts';
import { streetBy } from './marina-kit.ts';
import { DEEP, bush } from './sentosa-gateway-beds.ts';

type Ink = ReturnType<typeof paint>;

const POST = paint('#54302b');
const FASCIA = paint('#5c2024');
const SHINGLES = paint('#6f5750', 'tiles');
const INSIDE = paint('#6b5148');
const FLOOR = paint('#77787a', 'roof');
const STEEL = paint('#b9bdbd', 'metal');
const WHITE = paint('#e4e5e1', 'metal');
const RED = paint('#c0302a', 'metal');
const YELLOW = paint('#e6b422', 'metal');
const BLACK = paint('#2c2f31', 'metal');
const LEAVES = paint('#6d8f4e', 'planting', 'moss');
const LAMP = paint('#f2e3bd', 'plain', 'lamp');
const GUARD = paint('#2f7f78', 'metal');
const BOARD = paint('#35525c', 'metal', 'white');

/** From metres east and north on the national grid to metres in tile 105_99. */
const at = (e: number, n: number): P => [e - 26880, 25600 - n];

/** A straight line to build along: metres along it, metres to the side away from the road, and metres up. */
interface Run { long: number; t: P; n: P; p(d: number, o: number): P; v(d: number, o: number, h: number): V3 }

function run(a: P, b: P, back: P): Run {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const t: P = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
  const way = Math.sign((back[0] - a[0]) * -t[1] + (back[1] - a[1]) * t[0]);
  const n: P = [-t[1] * way, t[0] * way];
  const p = (d: number, o: number): P => [a[0] + t[0] * d + n[0] * o, a[1] + t[1] * d + n[1] * o];
  return { long, t, n, p, v: (d, o, h) => { const [x, z] = p(d, o); return [x, h, z]; } };
}

/** A flat piece with its lit side up, or down. */
function sheet({ mesh }: Site, corners: [V3, V3, V3, V3], p: Ink, up: boolean, uv: [number, number]): void {
  const [a, b, c, d] = corners;
  const faces = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) > 0;
  if (faces === up) mesh.quad(a, b, c, d, p, [0, 0, ...uv]);
  else mesh.quad(b, a, d, c, p, [0, 0, ...uv]);
}

const box = (r: Run, d: [number, number], o: [number, number]): Ring => orient([r.p(d[0], o[0]), r.p(d[1], o[0]), r.p(d[1], o[1]), r.p(d[0], o[1])]);

/** A shelter with a gabled roof from `from` to `to` along the run, its middle `mid` metres from the line. */
function shelter(site: Site, r: Run, from: number, to: number, mid: number, up: number, bay: number): void {
  const { mesh, details, blockers } = site;
  const half = 2.1;
  const y = lowest(site, box(r, [from, to], [mid - half, mid + half]));
  const [low, eaves, peak] = [y + up, y + up + 0.42, y + up + 1.35];
  mesh.prism(box(r, [from + 0.2, to - 0.2], [mid - half + 0.2, mid + half - 0.2]), y - 0.3, y + 0.11, FLOOR, FLOOR);
  for (const s of [-1, 1]) {
    const edge = mid + s * half;
    sheet(site, [r.v(from, edge, eaves), r.v(to, edge, eaves), r.v(to, mid, peak), r.v(from, mid, peak)], SHINGLES, true, [(to - from) / 3.2, 0.8]);
    sheet(site, [r.v(from, edge, low + 0.1), r.v(to, edge, low + 0.1), r.v(to, mid, peak - 0.14), r.v(from, mid, peak - 0.14)], INSIDE, false, [(to - from) / 4, 0.6]);
    // The deep red board along the eaves.
    mesh.prism(box(r, [from, to], [edge - s * 0.12, edge]), low, eaves, FASCIA, FASCIA, true);
    const n = Math.max(1, Math.round((to - from - 1) / bay));
    for (let i = 0; i <= n; i++) {
      const spot = r.p(from + 0.5 + ((to - from - 1) * i) / n, mid + s * (half - 0.5));
      if (streetBy(site, spot, 0.3)) continue;
      mesh.box(spot[0], spot[1], r.t[0], r.t[1], 0.26, 0.26, y - 0.2, low + 0.2, POST);
      // Rope is wound round the posts at the height of a hand.
      details.box(spot[0], spot[1], r.t[0], r.t[1], 0.31, 0.31, y + 0.9, y + 1.5, paint('#7f705f'));
      blockers.circles.push([spot[0], spot[1], 0.2, y - 0.5, low]);
    }
  }
  // Lamps hang under the ridge.
  const lamps = Math.max(1, Math.round((to - from) / 4.4));
  for (let i = 0; i < lamps; i++) {
    const [x, z] = r.p(from + ((to - from) * (i + 0.5)) / lamps, mid);
    details.box(x, z, r.t[0], r.t[1], 1.1, 0.12, low - 0.1, low - 0.02, LAMP, LAMP, true);
  }
  // The gables at both ends, seen from both sides.
  for (const d of [from + 0.02, to - 0.02]) {
    const [a, b, c] = [r.v(d, mid - half, eaves), r.v(d, mid + half, eaves), r.v(d, mid, peak - 0.03)];
    mesh.quad(a, b, c, c, FASCIA);
    mesh.quad(b, a, c, c, FASCIA);
    mesh.prism(box(r, [d - 0.06, d + 0.06], [mid - half, mid + half]), low, eaves, FASCIA, FASCIA, true);
  }
}

/** A rail of steel for the queue, two bars on posts. */
function rail({ details, blockers }: Site, r: Run, from: number, to: number, o: number, y: number): void {
  const n = Math.max(1, Math.round((to - from) / 1.8));
  for (const h of [0.55, 1.05]) details.tube([r.v(from, o, y + h), r.v(to, o, y + h)], 0.03, 5, STEEL);
  for (let i = 0; i <= n; i++) {
    const [x, z] = r.p(from + ((to - from) * i) / n, o);
    details.box(x, z, r.t[0], r.t[1], 0.06, 0.04, y - 0.05, y + 1.05, STEEL);
  }
  blockers.walls.push([...r.p(from, o), ...r.p(to, o), y - 0.5, y + 1.1]);
}

/** The three shelters on the side of the hill, where the shuttle buses stop. */
function hillside(site: Site): void {
  const { mesh, details, blockers } = site;
  const r = run(at(27052, 25552.5), at(27080.5, 25574.2), at(27050, 25580));
  const y = lowest(site, [r.p(0, 1), r.p(r.long, 1)]);
  shelter(site, r, 0.5, 18.6, 4, 2.55, 3.5);
  shelter(site, r, 18.8, 29.4, 4, 2.95, 3.3);
  shelter(site, r, 29.6, 39.4, 4, 3.35, 3.2);
  // A low hedge and a green crash barrier before the first, rails for the queue before the others.
  for (let d = 1.4; d < 17; d += 1.5) { const [x, z] = r.p(d, 0.42); bush(site, x, z, y, r.t, 1.6, 0.6, 0.5, 4, DEEP); }
  for (const [low, high] of [[0.5, 0.64], [0.68, 0.82]] as const) mesh.prism(box(r, [2, 15.6], [0.74, 0.82]), y + low, y + high, GUARD, GUARD, true);
  for (let d = 2.4; d < 15.6; d += 2.16) { const [x, z] = r.p(d, 0.9); mesh.box(x, z, r.t[0], r.t[1], 0.12, 0.12, y - 0.1, y + 0.78, GUARD); }
  blockers.walls.push([...r.p(1, 0.75), ...r.p(17, 0.75), y - 0.5, y + 1]);
  rail(site, r, 19, 28.6, 0.45, y);
  rail(site, r, 29.8, 34.6, 0.45, y);
  // The yellow plate of the bus stop hangs from the first gable.
  const [x, z] = r.p(18.7, 1.55);
  details.box(x, z, r.t[0], r.t[1], 0.75, 0.05, y + 2.15, y + 2.95, YELLOW);
}

/** The shelter before the beach club, the low walk to the crossing, a kiosk and two drinks machines. */
function seaside(site: Site): void {
  const { mesh, details, blockers } = site;
  const [a, b] = [at(27071.1, 25518.1), at(27052.4, 25530.9)];
  const r = run(a, b, at(27050, 25520));
  const y = lowest(site, [a, b]);
  shelter(site, r, 0, r.long, 0, 2.6, 4.4);

  // The walk goes on under a thin flat roof on one row of posts, towards the crossing.
  const w = run(r.p(r.long - 0.3, 0.2), at(27040, 25542), at(27040, 25530));
  const [low, high] = [y + 2.5, y + 2.86];
  mesh.prism(box(w, [0, w.long], [-1.15, 1.15]), low, high, FASCIA, SHINGLES, true);
  const n = Math.max(2, Math.round(w.long / 3.4));
  for (let i = 0; i <= n; i++) {
    const [x, z] = w.p(0.5 + ((w.long - 1) * i) / n, 0.8);
    mesh.box(x, z, w.t[0], w.t[1], 0.2, 0.2, y - 0.2, low + 0.02, POST);
    details.box(x, z, w.t[0], w.t[1], 0.42, 0.42, y - 0.1, y + 0.16, FLOOR);
    const [lx, lz] = w.p(0.5 + ((w.long - 1) * i) / n, -0.1);
    details.box(lx, lz, w.t[0], w.t[1], 0.8, 0.14, low - 0.07, low - 0.01, LAMP, LAMP, true);
    blockers.circles.push([x, z, 0.16, y - 0.5, low]);
  }

  // A pale pink kiosk with round pictures on its front, and the machines beside it.
  const kiosk = box(r, [r.long - 6.6, r.long - 1.8], [1.95, 3.3]);
  mesh.prism(kiosk, y - 0.2, y + 2.35, paint('#e3bcb2'), paint('#cfc8c1', 'roof'));
  blockers.rings.push({ points: kiosk, bottom: y - 0.5, top: y + 2.4 });
  for (const [d, h, wide, p] of [[r.long - 5.6, 1.15, 1, paint('#3b3a3c')], [r.long - 3.2, 1.6, 0.6, paint('#d98f86')], [r.long - 2.6, 0.75, 0.5, paint('#f0e4dd')]] as const) {
    const disc = steps(14).map((k): V3 => r.v(d + Math.cos(k * 2 * Math.PI) * wide * 0.5, 1.92, y + h + Math.sin(k * 2 * Math.PI) * wide * 0.5));
    for (let i = 0; i < 14; i++) { details.quad(r.v(d, 1.92, y + h), disc[i]!, disc[i + 1]!, disc[i + 1]!, p); details.quad(r.v(d, 1.92, y + h), disc[i + 1]!, disc[i]!, disc[i]!, p); }
  }
  for (const d of [r.long + 0.5, r.long + 1.8]) {
    const [x, z] = r.p(d, 1.9);
    mesh.box(x, z, r.t[0], r.t[1], 1.05, 0.85, y, y + 1.9, WHITE);
    const [fx, fz] = r.p(d - 0.12, 1.46);
    details.box(fx, fz, r.t[0], r.t[1], 0.7, 0.03, y + 0.85, y + 1.75, paint('#6f8793', 'metal'));
    for (const h of [1.05, 1.35, 1.65]) details.box(fx, fz, r.t[0], r.t[1], 0.66, 0.05, y + h - 0.04, y + h - 0.01, paint(h > 1.5 ? '#c9563f' : h > 1.2 ? '#4f8f5b' : '#3f74a8', 'metal'));
    details.box(fx, fz, r.t[0], r.t[1], 0.7, 0.03, y + 0.3, y + 0.55, BLACK);
    blockers.circles.push([x, z, 0.6, y - 0.5, y + 1.9]);
  }

  // The dark board with the free places, by the kerb. It faces the cars that come from the junction.
  const [sx, sz] = at(27075.4, 25516.4);
  if (!streetBy(site, [sx, sz], 0.5)) {
    const s = run([sx, sz], [sx + 0.95, sz + 0.31], [sx, sz + 5]);
    for (const d of [-0.75, 0.75]) { const [x, z] = s.p(d, 0); mesh.box(x, z, s.t[0], s.t[1], 0.12, 0.12, y - 0.1, y + 1.5, BOARD); }
    mesh.box(sx, sz, s.t[0], s.t[1], 2.1, 0.16, y + 1.25, y + 2.45, BOARD, BOARD, true);
    const face = { nx: -s.n[0], nz: -s.n[1] };
    const [fx, fz] = s.p(0, -0.1);
    lettering(details, 'P  FREE LOTS', fx, fz, face, y + 2.05, 0.26, BOARD, 1.9);
    for (const h of [1.38, 1.7]) {
      const [x, z] = s.p(0, -0.09);
      details.box(x, z, s.t[0], s.t[1], 1.85, 0.02, y + h, y + h + 0.25, BLACK);
    }
    blockers.walls.push([...s.p(-1, 0), ...s.p(1, 0), y - 0.5, y + 2]);
  }
}

/** Creepers have grown over the trunks on the island. The core is closed, and leaves stand around it. */
function island(site: Site): void {
  const { mesh, blockers } = site;
  const [x, z] = at(27063.7, 25544.2);
  const y = lowest(site, [[x, z]]);
  const ring = (r: number, turn: number): Ring => orient(Array.from({ length: 11 }, (_, i): P => {
    const a = (i / 11) * Math.PI * 2;
    const k = r * (1 + 0.16 * Math.sin(a * 3 + turn) + 0.1 * Math.sin(a * 5 - turn));
    return [x + Math.cos(a) * k, z + Math.sin(a) * k];
  }));
  const rows = [[2.9, 0, -0.2], [3.1, 0.4, 1.6], [2.6, 0.9, 3.6], [2.4, 1.3, 5.4], [1.5, 1.6, 6.8]] as const;
  for (let i = 0; i + 1 < rows.length; i++) mesh.loft(ring(rows[i]![0], rows[i]![1]), y + rows[i]![2], ring(rows[i + 1]![0], rows[i + 1]![1]), y + rows[i + 1]![2], LEAVES);
  mesh.floor(ring(1.5, 1.6), y + 6.8, LEAVES);
  blockers.circles.push([x, z, 3.6, y - 0.5, y + 6]);
}

/** The barrier over Palawan Beach Walk with its two yellow cabinets, and the sign that shuts the road to cars. */
function barrier(site: Site): void {
  const { mesh, details, blockers } = site;
  const south = at(27031.2, 25550.1);
  const north = at(27035.1, 25555.5);
  const r = run(south, north, at(27020, 25560));
  const y = lowest(site, [south, north]);
  for (const [d, p] of [[0, YELLOW], [r.long, paint('#c9cbc7', 'metal')]] as const) {
    const [x, z] = r.p(d, 0);
    mesh.box(x, z, r.t[0], r.t[1], 0.42, 0.4, y - 0.1, y + 1.15, p);
    blockers.circles.push([x, z, 0.32, y - 0.5, y + 1.2]);
  }
  // The arm stands up, so that bikes can pass.
  const arm = (k: number): V3 => r.v(0.2 + k * 1.1, -0.28, y + 0.95 + k * 5.2);
  for (let i = 0; i < 10; i++) details.tube([arm(i / 10), arm((i + 1) / 10)], 0.05, 5, i % 2 ? RED : WHITE);
  const [x, z] = r.p(r.long + 0.1, 0.9);
  mesh.turned(x, z, [[0.045, y - 0.1], [0.045, y + 3.1]], 6, STEEL);
  for (const s of [-1, 1]) {
    const o = 0.9 + s * 0.06;
    const disc = steps(18).map((k): V3 => r.v(r.long + 0.1 + Math.cos(k * 2 * Math.PI) * 0.36, o, y + 2.7 + Math.sin(k * 2 * Math.PI) * 0.36));
    for (let i = 0; i < 18; i++) { const c = r.v(r.long + 0.1, o, y + 2.7); details.quad(c, disc[i]!, disc[i + 1]!, disc[i + 1]!, RED); details.quad(c, disc[i + 1]!, disc[i]!, disc[i]!, RED); }
    const [bx, bz] = r.p(r.long + 0.1, o + s * 0.01);
    details.box(bx, bz, r.t[0], r.t[1], 0.5, 0.02, y + 2.63, y + 2.77, WHITE);
    details.box(bx, bz, r.t[0], r.t[1], 0.62, 0.02, y + 1.95, y + 2.25, paint('#e2902c', 'metal'));
  }
  blockers.circles.push([x, z, 0.1, y - 0.5, y + 3]);
}

export default {
  models: [
    { name: 'Palawan Beach Walk junction: shelters below the hill', tile: '105_99', build: hillside },
    { name: 'Palawan Beach Walk junction: shelter and covered walk by the beach', tile: '105_99', build: seaside },
    { name: 'Palawan Beach Walk junction: island', tile: '105_99', build: island },
    { name: 'Palawan Beach Walk junction: barrier', tile: '105_99', build: barrier },
  ],
} satisfies Landmark;
