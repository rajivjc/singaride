/**
 * The Fullerton Bay Hotel: six floors of deep balconies in white and brick red,
 * held between blue glass corners, with a garden on the roof. A low glass link
 * leads to Clifford Pier. Follows the map and photos on Wikimedia Commons.
 */
import type { Site } from '../generic.ts';
import { Face, railing } from '../relief.ts';
import { inset, orient, type P, type Ring } from '../shape.ts';
import type { Landmark } from './index.ts';
import { ball, groundAt, paint } from './kit.ts';

const SLAB = paint('#d3d5d1');
const RED = paint('#744636');
const BLUE = paint('#5e8a9c', 'curtain', 'white', 21);
const DOOR = paint('#46565d', 'curtain', 'white', 9);
const PANE = paint('#8fb0b8', 'curtain', 'white', 33);
const STEEL = paint('#c4c9c9');
const DECK = paint('#a98f6f');
const LEAF = paint('#4f6b38');

const RING = orient([[12.9, 201.9], [75.4, 205.1], [77.6, 162.1], [15.1, 158.9]]);
const LOBBY = 5.2;
const FLOOR = 3.35;
const FLOORS = 6;
const TOP = LOBBY + FLOOR * (FLOORS - 1);

function side({ mesh, details }: Site, f: Face, y: number, k: number): void {
  const w = f.length;
  const corner = 6.4;
  // Lobby: tall glass behind columns.
  f.glass(0.5, w - 0.5, y + 0.3, y + LOBBY - 0.4, -1.6, DOOR, [Math.round(w / 1.4), 3]);
  f.flat(0.5, w - 0.5, y, y + 0.3, -1.6, paint('#5a5f5e'));
  const bays = Math.round((w - corner * 2) / 4.1);
  const bay = (w - corner * 2) / bays;
  for (let i = 0; i <= bays; i++) mesh.turned(...f.spot(corner + i * bay, -0.6), [[0.28, y], [0.28, y + LOBBY]], 10, SLAB);
  const g = f.on(details);
  for (let n = 0; n < FLOORS - 1; n++) {
    const b = y + LOBBY + n * FLOOR;
    f.block(corner, w - corner, b - 0.32, b + 0.06, -2.2, 0.15, SLAB);
    // Each room: a red wall, tall doors, and a red fin to the next room.
    f.flat(corner, w - corner, b + 0.06, b + FLOOR - 0.32, -2.2, RED);
    for (let i = 0; i < bays; i++) {
      const u = corner + i * bay;
      f.glass(u + 0.75, u + bay - 0.5, b + 0.08, b + 2.55, -2.17, DOOR, [3, 1]);
      f.block(u - 0.11, u + 0.11, b + 0.06, b + FLOOR - 0.32, -2.2, -0.35, RED);
      g.flat(u + 0.12, u + bay - 0.12, b + 0.12, b + 1.02, 0.04, PANE);
      g.block(u, u + bay, b + 1.02, b + 1.08, 0, 0.08, STEEL);
      // A chair and a pot on some balconies.
      if ((i * 7 + n * 3 + k) % 4 === 0) {
        const [x, z] = f.spot(u + 1.1 + ((i * 5 + n) % 3) * 0.7, -1.1);
        details.turned(x, z, [[0.2, b + 0.06], [0.24, b + 0.45], [0, b + 0.45]], 7, paint('#b9b2a2'));
        ball(details, [x, b + 0.72, z], [0.32, 0.36, 0.32], LEAF, i, 6);
      } else if ((i + n * 5 + k) % 3 === 0) g.block(u + 1.5, u + 2.1, b + 0.06, b + 0.48, -1.5, -0.9, paint('#d9d3c4'), true);
    }
  }
  f.block(corner, w - corner, y + TOP - 0.32, y + TOP + 0.5, -2.2, 0.15, SLAB);
  // Glass corners stand forward and rise past the roof.
  for (const [u0, u1] of [[-0.5, corner], [w - corner, w + 0.5]] as const) {
    const high = TOP + 1.5;
    f.block(u0 + 0.06, u1 - 0.06, y + LOBBY - 0.4, y + high, -3, 0.44, SLAB);
    f.glass(u0, u1, y + LOBBY, y + high, 0.5, BLUE, [6, 12]);
    for (let u = u0; u <= u1 + 0.01; u += (u1 - u0) / 5) g.block(u - 0.03, u + 0.03, y + LOBBY, y + high, 0.5, 0.63, STEEL);
    for (let n = 0; n <= FLOORS; n++) g.block(u0, u1, y + LOBBY + (n * (high - LOBBY)) / FLOORS - 0.05, y + LOBBY + (n * (high - LOBBY)) / FLOORS + 0.05, 0.5, 0.67, STEEL);
  }
}

function roof({ mesh, details }: Site, y: number): void {
  const top = y + TOP + 0.1;
  mesh.floor(inset(RING, 0.2), top, DECK);
  const rail = inset(RING, 0.9);
  railing(details, [...rail, rail[0]!], top + 0.3, { post: STEEL, rail: STEEL, gap: 2.5, cables: 2 });
  const [a, b] = [new Face(mesh, RING[0]!, RING[1]!), new Face(mesh, RING[2]!, RING[3]!)];
  const long = a.length > b.length * 0.9 ? a : b;
  const inner = -1;
  const w = long.length;
  // Bar under a pergola, and the long pool.
  long.block(12, 38, top, top + 3.1, inner * 22, inner * 13, paint('#c9cbc6'), true);
  long.glass(12.5, 37.5, top + 0.3, top + 2.7, -12.96, DOOR, [14, 2]);
  for (let u = 10; u < 44; u += 1.1) long.block(u, u + 0.14, top + 3.3, top + 3.6, -24, -8.5, STEEL, true);
  for (let u = 10; u <= 44; u += 5.6) for (const d of [-8.8, -23.7]) long.block(u, u + 0.2, top, top + 3.3, d - 0.1, d + 0.1, STEEL, true);
  long.block(14, w - 10, top, top + 0.4, -35.5, -28, paint('#c7c1b2'));
  mesh.panel(long.at(14.4, top + 0.42, -28.4), long.at(w - 10.4, top + 0.42, -28.4), long.at(w - 10.4, top + 0.42, -35.1), long.at(14.4, top + 0.42, -35.1), paint('#4d9db4'));
  // Hedges and small trees along the edge.
  for (let i = 0; i < 26; i++) {
    const [x, z] = long.spot(4 + (i / 25) * (w - 8), -2.6 - (i % 3) * 0.5);
    const size = 0.75 + ((i * 37) % 10) / 14;
    mesh.turned(x, z, [[0.5, top], [0.6, top + 0.6], [0, top + 0.6]], 6, paint('#b8b0a0'));
    ball(mesh, [x, top + 0.6 + size, z], [size, size * 1.1, size], LEAF, i, 6);
  }
}

/** A glass room and an open roofed way between the hotel and the pier. */
function link({ mesh, details }: Site, y: number): void {
  const cover = orient([[36.8, 122.6], [29.2, 122.2], [29.7, 113.3], [17, 112.7], [16.2, 128.2], [20.4, 128.4], [18.9, 156.6], [15.2, 156.4], [15.1, 158.9], [34.9, 159.9]]);
  mesh.prism(inset(cover, -0.4), y + 4.1, y + 4.55, SLAB, paint('#8e9a80'), true);
  const room: Ring = orient([[17, 113.4], [26.2, 113.8], [24.6, 145.6], [19.8, 145.4], [20.8, 128.4], [16.6, 128.2]]);
  room.forEach((a, i) => {
    const f = new Face(mesh, a, room[(i + 1) % room.length]!);
    f.flat(0, f.length, y, y + 0.35, 0, paint('#6a6d6a'));
    f.glass(0, f.length, y + 0.35, y + 4.1, 0, DOOR, [Math.max(1, Math.round(f.length / 1.5)), 2]);
    const g = f.on(details);
    for (let u = 0; u < f.length; u += 1.5) g.block(u, u + 0.07, y + 0.35, y + 4.1, 0, 0.12, STEEL);
  });
  const edge = new Face(mesh, [34.7, 159], [36.4, 123.4]);
  for (let u = 1; u < edge.length; u += 5.4) mesh.turned(...edge.spot(u, -0.2), [[0.16, y], [0.16, y + 4.1]], 8, SLAB);
}

function bayHotel(site: Site): void {
  const y = groundAt(site, 45, 180);
  RING.forEach((a: P, i) => side(site, new Face(site.mesh, a, RING[(i + 1) % RING.length]!), y, i));
  roof(site, y);
  link(site, y);
}

export default {
  models: [{ name: 'The Fullerton Bay Hotel', tile: '118_115', build: bayHotel }],
  corrections: { c0a6ec89: { hide: true, why: 'The Fullerton Bay Hotel, modelled by hand' } },
} satisfies Landmark;
