/**
 * Customs House: a long white building of two floors on the quay, with the
 * lookout tower that once watched for smugglers. Follows the map and photos on
 * Wikimedia Commons.
 */
import type { Site } from '../generic.ts';
import type { V3 } from '../mesh.ts';
import { Face, railing } from '../relief.ts';
import { circle, orient, type P } from '../shape.ts';
import type { Landmark } from './index.ts';
import { ball, groundAt, paint } from './kit.ts';

const WHITE = paint('#dfdfd9');
const TRIM = paint('#cbcbc4');
const GLASS = paint('#4c5d63', 'curtain', 'white', 17);
const STEEL = paint('#b9bec0');
const DECK = paint('#a88d6c');
const LEAF = paint('#557240');
const TOWER: P = [61, 261.1];

function house({ mesh, details }: Site, y: number): void {
  const ring = orient([[1.9, 243.4], [63.1, 246.5], [62.1, 265.9], [4.1, 262.9]]);
  ring.forEach((a, i) => {
    const f = new Face(mesh, a, ring[(i + 1) % ring.length]!);
    const w = f.length;
    const bays = Math.max(2, Math.round(w / 4.8));
    const bay = w / bays;
    // Open ground floor behind square columns.
    f.glass(0.3, w - 0.3, y + 0.25, y + 3.6, -1.8, GLASS, [Math.round(w / 1.6), 2]);
    f.flat(0.3, w - 0.3, y, y + 0.25, -1.8, TRIM);
    for (let k = 0; k <= bays; k++) f.block(Math.max(0, k * bay - 0.25), Math.min(w, k * bay + 0.25), y, y + 3.7, -0.5, 0, WHITE, true);
    // The upper floor juts out a little, with a long band of windows between fins.
    f.block(-0.5, w + 0.5, y + 3.6, y + 4.7, -2, 0.5, WHITE);
    f.glass(0, w, y + 4.7, y + 6.7, 0, GLASS, [bays * 4, 1]);
    f.block(-0.5, w + 0.5, y + 6.7, y + 8.1, -1, 0.5, WHITE);
    const g = f.on(details);
    for (let k = 0; k <= bays * 4; k++) g.block((k * bay) / 4 - 0.07, (k * bay) / 4 + 0.07, y + 4.7, y + 6.7, 0, 0.4, WHITE);
    f.block(-0.6, w + 0.6, y + 8.1, y + 8.25, -1, 0.65, TRIM);
  });
  mesh.floor(ring, y + 7.7, DECK);
  // Roof bar with planters.
  const f = new Face(mesh, ring[0]!, ring[1]!);
  const long = f.length > 30 ? f : new Face(mesh, ring[1]!, ring[2]!);
  long.block(9, long.length - 20, y + 7.7, y + 10.2, -14, -6.5, WHITE, true);
  long.glass(9.4, long.length - 20.4, y + 8, y + 9.8, -6.45, GLASS, [16, 1]);
  long.block(7.5, long.length - 18.5, y + 10.2, y + 10.4, -15.2, -4.6, TRIM, true);
  for (let i = 0; i < 18; i++) {
    const [x, z] = long.spot(2 + (i / 17) * (long.length - 4), -1.8);
    const size = 0.5 + ((i * 29) % 9) / 16;
    ball(mesh, [x, y + 8.1 + size, z], [size * 1.2, size, size * 1.2], LEAF, i, 6);
  }
  const edge = ring.map((p): P => p);
  railing(details, [...edge, edge[0]!], y + 8.25, { post: STEEL, rail: STEEL, gap: 3, cables: 2, high: 0.75 });
}

/** A white shaft that opens like a flower under a ring of leaning windows. */
function tower({ mesh, details }: Site, y: number): void {
  const [x, z] = TOWER;
  const n = 8;
  mesh.turned(x, z, [[1.5, y], [1.42, y + 13.6], [1.55, y + 14.4], [2.3, y + 15.6], [3, y + 16.2], [3, y + 16.6]], n, WHITE);
  const at = (k: number, r: number, h: number): V3 => {
    const a = (k / n) * Math.PI * 2;
    return [x + Math.cos(a) * r, y + h, z - Math.sin(a) * r];
  };
  for (let k = 0; k < n; k++) {
    mesh.quad(at(k, 3, 16.6), at(k + 1, 3, 16.6), at(k + 1, 3.75, 19), at(k, 3.75, 19), GLASS, [0, 0, 0.5, 0.5]);
    mesh.tube([at(k, 3.03, 16.6), at(k, 3.78, 19)], 0.13, 4, WHITE);
    mesh.tube([at(k + 0.5, 2.8, 16.6), at(k + 0.5, 3.5, 19)], 0.09, 4, WHITE);
  }
  mesh.turned(x, z, [[3.7, y + 19], [4.1, y + 19.1], [4.1, y + 19.8], [0, y + 19.95]], n, WHITE);
  // Slits light the stair; an aerial and rail stand on top.
  for (let h = 2.5; h < 13; h += 2.6) for (const a of [0.4, 3.54]) details.box(x + Math.cos(a) * 1.33, z + Math.sin(a) * 1.33, Math.cos(a), Math.sin(a), 0.2, 0.28, y + h, y + h + 1.1, paint('#59646a'));
  const rail = circle(x, z, 3.7, 16);
  railing(details, [...rail, rail[0]!], y + 19.85, { post: STEEL, rail: STEEL, gap: 1.6, cables: 2, high: 0.9 });
  mesh.turned(x, z, [[0.06, y + 19.9], [0.03, y + 25]], 5, STEEL);
}

/** A canopy on single columns runs along the water, and a glass dining room stands beyond it. */
function wings({ mesh, details }: Site, y: number): void {
  const f = new Face(mesh, [60.1, 246.2], [59.9, 216.6].map((v, i) => (i ? v : 60)) as P);
  const n = 5;
  for (let i = 0; i < n; i++) {
    const [u0, u1] = [(i / n) * f.length, ((i + 1) / n) * f.length];
    const c = (u0 + u1) / 2;
    const p = (u: number, d: number, h: number): V3 => f.at(u, y + h, d);
    mesh.turned(...f.spot(c), [[0.22, y], [0.24, y + 2.6], [0.75, y + 3.7]], 8, WHITE);
    // Each bay is a shallow upturned umbrella.
    const e = [p(u0, 4.4, 4.3), p(u1, 4.4, 4.3), p(u1, -4.4, 4.3), p(u0, -4.4, 4.3)] as const;
    const m = p(c, 0, 3.65);
    for (let k = 0; k < 4; k++) {
      const [a, b] = [e[k]!, e[(k + 1) % 4]!];
      mesh.panel(b, a, m, m, WHITE);
      const lift = ([q, r, s]: V3): V3 => [q, r + 0.18, s];
      mesh.panel(lift(a), lift(b), lift(m), lift(m), TRIM);
      mesh.panel(a, b, lift(b), lift(a), WHITE);
    }
  }
  const room = orient([[10.8, 237.4], [21.8, 238], [23.2, 211], [12.2, 210.4]]);
  room.forEach((a, i) => {
    const g = new Face(mesh, a, room[(i + 1) % room.length]!);
    g.flat(0, g.length, y, y + 0.4, 0, TRIM);
    g.glass(0, g.length, y + 0.4, y + 3.7, 0, GLASS, [Math.round(g.length / 1.5), 2]);
    for (let u = 0; u <= g.length + 0.01; u += g.length / Math.round(g.length / 3)) g.on(details).block(u - 0.06, u + 0.06, y, y + 3.7, 0, 0.12, WHITE);
    g.block(-0.7, g.length + 0.7, y + 3.7, y + 4.4, -1, 0.7, WHITE);
  });
  mesh.floor(room, y + 4.35, TRIM);
}

function customs(site: Site): void {
  const y = groundAt(site, 32, 254);
  house(site, y);
  tower(site, y);
  wings(site, y);
}

export default {
  models: [{ name: 'Customs House', tile: '118_115', build: customs }],
  corrections: {
    '1a9059ba': { hide: true, why: 'Customs House, modelled by hand' },
    '8ec08b04': { hide: true, why: 'Canopy at Customs House, modelled by hand' },
    '5d00bb0b': { hide: true, why: 'Dining room at Customs House, modelled by hand' },
  },
} satisfies Landmark;
