/**
 * Masjid Jamae (Chulia) on South Bridge Road: a sage green gate with a tall arch,
 * two slim eight-sided minarets standing on it, a wall with round lattice windows,
 * and prayer halls with tiled roofs behind.
 */
import { Place } from '../chinese.ts';
import type { Site } from '../generic.ts';
import type { Paint, V3 } from '../mesh.ts';
import type { P, Ring } from '../shape.ts';
import { circle, inset } from '../shape.ts';
import type { Landmark } from './index.ts';
import { groundAt, paint } from './kit.ts';

const [TILE, ID] = ['114_115', 'bee0f115'];
const SAGE = paint('#8fa98a');
const WHITE = paint('#dcdccf');
const GREY = paint('#c6c3b8');
const CREAM = paint('#d9d5bd');
const DARK = paint('#2f3a33');
const ROOF = paint('#a9573a', 'tiles');
/** Top of the gate, where the minarets start. */
const GATE = 6.6;

function minaret({ mesh, details }: Site, [x, z]: P, y: number): void {
  // Eight short storeys, each a little narrower, with a white band between them.
  const storeys = 8;
  const tall = 1.22;
  for (let i = 0; i < storeys; i++) {
    const r = 1.02 - i * 0.042;
    const low = y + i * tall;
    mesh.walls(circle(x, z, r, 8), low, low + tall, SAGE);
    mesh.prism(circle(x, z, r + 0.1, 8), low + tall - 0.12, low + tall, WHITE, WHITE, true);
    for (let k = 0; k < 8; k++) {
      const a = ((k + 0.5) / 8) * Math.PI * 2;
      const flat = r * Math.cos(Math.PI / 8);
      const face = new Place(x + Math.cos(a) * flat, z + Math.sin(a) * flat, low, Math.sin(a), -Math.cos(a));
      // A pair of small arched openings. The top storey has lattice instead.
      if (i === storeys - 1) for (let g = 0; g < 4; g++) face.patch(details, -0.24 + g * 0.13, -0.17 + g * 0.13, 0.3, 0.85, 0.02, DARK);
      else for (const u of [-0.15, 0.15]) {
        face.patch(details, u - 0.065, u + 0.065, 0.42, 0.72, 0.02, DARK);
        details.quad(face.at(u - 0.065, 0.02, 0.72), face.at(u + 0.065, 0.02, 0.72), face.at(u, 0.02, 0.84), face.at(u, 0.02, 0.84), DARK);
      }
    }
  }
  const h = y + storeys * tall;
  mesh.turned(x, z, [[0.62, h], [0.78, h + 0.22], [0.76, h + 0.5], [0.5, h + 0.86], [0.16, h + 1.05], [0.2, h + 1.18], [0.06, h + 1.32], [0.04, h + 1.8], [0, h + 1.9]], 12, SAGE);
}

/** The way in: an open arch edged in white, with a second white arch in the shade behind it. */
function arch({ mesh, details }: Site, face: Place, half: number, spring: number): void {
  const curve = (r: number, v: number): V3[] => Array.from({ length: 13 }, (_, i) => face.at(Math.cos((i / 12) * Math.PI) * r, v, spring + Math.sin((i / 12) * Math.PI) * r));
  const opening = (r: number, v: number, paint: Paint): void => {
    face.box(mesh, 0, v - 0.04, r * 2, 0.08, 0, spring, paint);
    mesh.sheet([curve(r, v), curve(0, v)], paint, [1, 1], true);
  };
  opening(half, 0.03, DARK);
  opening(half * 0.62, 0.05, GREY);
  opening(half * 0.52, 0.07, DARK);
  details.tube(curve(half + 0.06, 0.08), 0.08, 5, WHITE);
  for (const s of [-1, 1]) {
    face.box(details, s * (half + 0.06), 0.06, 0.16, 0.14, 0, spring, WHITE);
    face.box(details, s * (half + 0.06), 0.08, 0.34, 0.2, spring - 0.12, spring + 0.08, WHITE);
    // The green gates stand folded back against the sides.
    face.box(details, s * (half - 0.16), 0.16, 0.24, 0.2, 0.1, spring - 0.2, SAGE);
  }
}

function masjid(site: Site): void {
  const { mesh, details } = site;
  const y = groundAt(site, 170, 185);
  const gate = new Place(195.75, 190.65, y, -2.9, 5.1);
  const front = gate.p(0, 1)[0] > gate.x ? gate : new Place(gate.x, gate.z, y, 2.9, -5.1);
  front.box(mesh, 0, -1.7, 7.4, 2.6, 0, GATE - 0.7, SAGE);
  front.box(mesh, 0, -1.6, 7.7, 3.1, GATE - 0.75, GATE - 0.2, SAGE);
  front.box(mesh, 0, -1.6, 7.9, 3.3, GATE - 0.2, GATE, WHITE);
  arch(site, front.moved(0, -0.4), 1.6, 2.7);
  for (const s of [-1, 1]) {
    // Half-round corners banded in white, with a minaret on each.
    const [x, z] = front.p(s * 2.75, -1.1);
    mesh.walls(circle(x, z, 1.18, 8), y, y + GATE - 0.7, SAGE);
    for (const h of [0.3, 1.5, 2.8, 4.1, 5.3]) mesh.prism(circle(x, z, 1.27, 8), y + h, y + h + 0.13, WHITE, WHITE, true);
    minaret(site, [x, z], y + GATE);
  }
  // Between them, a white pierced parapet with three little domes.
  front.box(mesh, 0, -0.9, 3.4, 0.22, GATE, GATE + 1.35, WHITE);
  for (let i = 0; i < 9; i++) for (const h of [0.2, 0.72]) front.patch(details, -1.6 + i * 0.37, -1.42 + i * 0.37, GATE + h, GATE + h + 0.34, -0.78, DARK);
  for (const u of [-1.2, 0, 1.2]) {
    const [x, z] = front.p(u, -0.9);
    const top = y + GATE + (u ? 1.35 : 1.6);
    if (!u) front.box(mesh, 0, -0.9, 0.9, 0.3, GATE + 1.35, GATE + 1.6, WHITE);
    mesh.turned(x, z, [[0.22, top], [0.32, top + 0.14], [0.28, top + 0.36], [0.08, top + 0.55], [0, top + 0.8]], 9, WHITE);
  }

  // The wall: pale grey between green piers, with a round lattice window in each bay.
  const wall = (a: P, b: P): void => {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const m = new Place((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, y, b[0] - a[0], b[1] - a[1]);
    m.box(mesh, 0, 0, length, 0.3, 0, 3, GREY);
    m.box(mesh, 0, 0, length, 0.42, 3, 3.14, WHITE);
    const bays = Math.max(1, Math.round(length / 3.6));
    for (let i = 0; i <= bays; i++) m.box(mesh, (i / bays - 0.5) * (length - 0.5), 0, 0.55, 0.4, 0, 3, SAGE);
    for (let i = 0; i < bays; i++) for (const s of [-1, 1]) {
      const face = s > 0 ? m.moved(((i + 0.5) / bays - 0.5) * length, 0) : new Place(...m.p(((i + 0.5) / bays - 0.5) * length, 0), y, -m.ux, -m.uz);
      const round = (r: number): V3[] => Array.from({ length: 17 }, (_, k) => face.at(Math.cos((k / 16) * Math.PI * 2) * r, 0.17, 1.95 + Math.sin((k / 16) * Math.PI * 2) * r * 1.15));
      details.sheet([round(0.55), round(0)], paint('#77786f'), [1, 1], true);
      details.tube(round(0.57), 0.06, 4, WHITE);
      for (let k = -2; k <= 2; k++) for (const lean of [-1, 1]) {
        const c = k * 0.21;
        const half = Math.sqrt(Math.max(0, 0.3 - c * c)) * 0.72;
        details.tube([face.at(c - half * lean, 0.19, 1.95 - half), face.at(c + half * lean, 0.19, 1.95 + half)], 0.03, 3, WHITE);
      }
    }
  };
  wall([193.2, 194.4], [179.2, 190]);
  wall([194.4, 185.9], [181.2, 180.4]);

  // The halls: columns round the outside, arched windows, and a hipped roof of clay tiles.
  const halls: [Ring, number][] = [
    [[[137.4, 163.2], [181.6, 172.8], [178.2, 197.6], [131.8, 187.6]], 6.2],
    [[[146.6, 191.4], [156.4, 193.6], [154.6, 205.2], [145.4, 203.2]], 4.6],
  ];
  for (const [corners, tall] of halls) {
    // Outlines here run so that walls face outwards.
    const ring = [...corners].reverse();
    mesh.walls(ring, y, y + tall, { ...CREAM, facade: 'arcade', accent: 'green' });
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length]!;
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const m = new Place((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, y, b[0] - a[0], b[1] - a[1]);
      m.box(mesh, 0, 0.14, length + 0.3, 0.34, tall - 0.4, tall, WHITE);
      const n = Math.max(1, Math.round(length / 4.2));
      for (let k = 0; k <= n; k++) {
        const [x, z] = m.p((k / n - 0.5) * (length - 0.5), 0.2);
        mesh.turned(x, z, [[0.24, y], [0.2, y + tall - 0.6], [0.3, y + tall - 0.4]], 7, WHITE);
      }
    });
    const eaves = inset(ring, -0.9);
    const cap = inset(ring, tall > 5 ? 7.5 : 3.6);
    mesh.loft(eaves, y + tall - 0.1, cap, y + tall + (tall > 5 ? 3.4 : 2.1), ROOF);
    mesh.floor(cap, y + tall + (tall > 5 ? 3.4 : 2.1), ROOF);
    mesh.floor(eaves, y + tall - 0.1, WHITE, [], true);
  }
}

export default {
  models: [{ name: 'Masjid Jamae', tile: TILE, build: masjid }],
  corrections: { [ID]: { hide: true, why: 'Masjid Jamae is modelled by hand. The map has only its gate as a part' } },
} satisfies Landmark;
