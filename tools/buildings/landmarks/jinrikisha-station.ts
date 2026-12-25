/** Jinrikisha Station at the fork of Neil Road and Tanjong Pagar Road. Its walls and windows come from surveys/south-bridge-road.json. */
import type { Site } from '../generic.ts';
import type { V3 } from '../mesh.ts';
import { Face } from '../relief.ts';
import { circle, type P } from '../shape.ts';
import type { Landmark } from './index.ts';
import { groundAt, paint, shell } from './kit.ts';

const PLASTER = paint('#ebe5d8');
const SHADE = paint('#d6cfc0');
const BRICK = paint('#a5705c', 'brick');
const COPPER = paint('#6f9f8a');
const IRON = paint('#5b6163');

/** As in the survey: the width of a bay, the storey over the arches, and the roof edge. */
const [BAY, UPPER, ROOF] = [3.6, 5, 10.2];

/** White plaster on a brick front: keyed stones round the arches, frames round the windows, bands and a moulding. */
function front(site: Site, a: P, b: P, y: number): void {
  const face = new Face(site.mesh, a, b);
  const near = face.on(site.details);
  const n = Math.max(1, Math.round(face.length / BAY));
  const bay = face.length / n;
  const radius = (bay * 0.72) / 2;
  const spring = y + 0.1 + UPPER * 0.82 - radius;
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) * bay;
    const stones = 9;
    for (let k = 0; k < stones; k++) {
      const [t0, t1] = [(k / stones) * Math.PI, ((k + 1) / stones) * Math.PI];
      const deep = radius + (k % 2 ? 0.32 : 0.52);
      const at = (t: number, r: number): V3 => face.at(u + Math.cos(t) * r, spring + Math.sin(t) * r, 0.06);
      site.mesh.panel(at(t0, radius), at(t0, deep), at(t1, deep), at(t1, radius), PLASTER);
    }
    // The springing stones and the foot of the pier.
    for (const s of [-1, 1]) {
      const [u0, u1] = s < 0 ? [u - bay / 2, u - radius] : [u + radius, u + bay / 2];
      face.block(u0, u1, spring - 0.35, spring, 0, 0.12, PLASTER);
      face.block(u0, u1, y - 0.2, y + 0.55, 0, 0.14, SHADE);
    }
    // The window: a wide plain frame, a keystone, and a little iron balcony.
    const [low, high] = [y + UPPER + 0.95, y + UPPER + 3.35];
    for (const s of [-1, 1]) face.block(u + s * 0.8 - 0.22, u + s * 0.8 + 0.22, low - 0.1, high + 0.1, 0, 0.12, PLASTER);
    face.block(u - 1.1, u + 1.1, high + 0.1, high + 0.45, 0, 0.16, PLASTER);
    face.block(u - 0.2, u + 0.2, high + 0.05, high + 0.7, 0, 0.24, PLASTER);
    near.block(u - 0.75, u + 0.75, low + 0.75, low + 0.8, 0.14, 0.2, IRON);
    for (let k = 0; k <= 6; k++) near.post(u - 0.72 + k * 0.24, u - 0.69 + k * 0.24, low, low + 0.75, 0.15, 0.18, IRON);
  }
  const line = (y0: number, y1: number, out: number): void => face.block(-out * 0.5, face.length + out * 0.5, y + y0, y + y1, 0, out, PLASTER);
  line(UPPER - 0.1, UPPER + 0.12, 0.2);
  line(UPPER + 0.3, UPPER + 0.5, 0.14);
  line(ROOF - 0.75, ROOF - 0.5, 0.2);
}

function station(site: Site): void {
  const { mesh, details } = site;
  const ring = site.city.outline('113_113', '2ba56a60');
  const corners = ring.map((p, i) => ({ a: p, b: ring[(i + 1) % ring.length]! }));
  const long = (e: { a: P; b: P }): number => Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]);
  const y = groundAt(site, ...ring[0]!);
  // The two streets have the longest walls. They meet at the narrow corner in the north, where the tower stands.
  const [one, two] = [...corners].sort((p, q) => long(q) - long(p)) as [{ a: P; b: P }, { a: P; b: P }];
  for (const wall of [one, two]) front(site, wall.a, wall.b, y);
  const north = [one.a, one.b, two.a, two.b].sort((p, q) => p[1] - q[1]).slice(0, 2) as [P, P];
  const tip: P = [(north[0][0] + north[1][0]) / 2, (north[0][1] + north[1][1]) / 2];
  const south: P = [(one.a[0] + one.b[0] + two.a[0] + two.b[0]) / 4, (one.a[1] + one.b[1] + two.a[1] + two.b[1]) / 4];
  const away = Math.hypot(south[0] - tip[0], south[1] - tip[1]);
  const [vx, vz] = [(south[0] - tip[0]) / away, (south[1] - tip[1]) / away];
  const [cx, cz] = [tip[0] + vx * 2.3, tip[1] + vz * 2.3];
  const box = (wide: number, y0: number, y1: number, p = PLASTER, into = mesh): void => into.box(cx, cz, -vz, vx, wide, wide, y + y0, y + y1, p, p, true);
  box(4.6, ROOF - 0.3, ROOF + 3.4, BRICK);
  box(5.2, ROOF + 0.2, ROOF + 0.5);
  box(5.3, ROOF + 3.4, ROOF + 3.8);
  box(4.7, ROOF + 3.8, ROOF + 4.1);
  for (const [s, t] of [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const) {
    const [px, pz] = [cx - vz * s * 2.15 + vx * t * 2.15, cz + vx * s * 2.15 + vz * t * 2.15];
    mesh.box(px, pz, -vz, vx, 0.7, 0.7, y + ROOF, y + ROOF + 3.4, PLASTER, PLASTER, true);
    details.turned(px, pz, [[0.22, y + ROOF + 4.1], [0.3, y + ROOF + 4.5], [0.05, y + ROOF + 4.9]], 8, PLASTER);
  }
  // A round window on the street side, the drum, and the green dome with its spike.
  const eye = new Face(mesh, [cx - vz * -2.3 - vx * 2.32, cz + vx * -2.3 - vz * 2.32], [cx - vz * 2.3 - vx * 2.32, cz + vx * 2.3 - vz * 2.32]);
  const dark = paint('#3e4a4c');
  for (const [r, out, p] of [[0.75, 0.05, PLASTER], [0.5, 0.09, dark]] as const) {
    const at = (k: number): V3 => eye.at(2.3 + Math.cos((k / 12) * Math.PI * 2) * r, y + ROOF + 1.9 + Math.sin((k / 12) * Math.PI * 2) * r, out);
    for (let k = 0; k < 12; k += 2) mesh.panel(eye.at(2.3, y + ROOF + 1.9, out), at(k), at(k + 1), at(k + 2), p);
  }
  const drum = circle(cx, cz, 1.95, 12);
  mesh.prism(drum, y + ROOF + 4.1, y + ROOF + 5.3, PLASTER, PLASTER);
  shell(mesh, circle(cx, cz, 2.2, 12), [[1, y + ROOF + 5.3], [1, y + ROOF + 5.5], [0.93, y + ROOF + 6.1], [0.74, y + ROOF + 6.8], [0.45, y + ROOF + 7.25], [0.02, y + ROOF + 7.45]], COPPER, [12, 1], [cx, cz]);
  mesh.turned(cx, cz, [[0.22, y + ROOF + 7.35], [0.12, y + ROOF + 7.9], [0.05, y + ROOF + 9.2]], 6, COPPER);
}

export default {
  models: [{ name: 'Jinrikisha Station', tile: '113_113', build: station }],
} satisfies Landmark;
