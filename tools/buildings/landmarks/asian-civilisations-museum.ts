/** The Asian Civilisations Museum in the old Empress Place Building, with its new metal-clad wings. */
import type { Site } from '../generic.ts';
import type { P, Ring } from '../shape.ts';
import { DIM, Face, Frame, around, band, entablature, pitched, shade, stone, sweep } from './civic-district/face.ts';
import type { Landmark } from './index.ts';
import { groundAt, paint } from './kit.ts';

const CREAM = stone('cream');
const WHITE = stone('white');
const SHUTTER = paint('#dcd9cf', 'plain', 'aluminium');
const TILES = paint('#a65a40', 'tiles');
const TITANIUM = paint('#a8aaa6', 'metal');
const UPPER = 5.4;
const TOP = 10.4;
const EAVES = 13.4;
/** Pale yellow between the white columns. */
const PANEL = paint('#dfd9c0');

/** Tall shuttered windows on both floors, between flat columns. */
function wall(face: Face, y: number): void {
  const l = face.length;
  const bays = Math.max(1, Math.round(l / 3.7));
  const w = Math.min(1.45, (l / bays) * 0.45);
  face.row(0, l, bays, y, y + UPPER, WHITE, { w, sill: y + 0.95, head: y + 4.3, arch: 'round', fill: 'louvres', frame: SHUTTER, border: 0.2, hood: 'key', courses: 0.75, trim: CREAM });
  face.row(0, l, bays, y + UPPER, y + TOP, PANEL, { w, sill: y + 6.3, head: y + 9.4, fill: 'louvres', frame: SHUTTER, border: 0.2, hood: 'shelf', ledge: true, trim: WHITE });
  face.row(0, l, bays, y + TOP, y + EAVES, PANEL, { w, sill: y + 11, head: y + 12.5, bars: [3, 2], frame: SHUTTER, border: 0.16, trim: WHITE });
  for (let i = 0; i <= bays; i++) face.pilaster(Math.min(l - 0.4, Math.max(0.4, (l * i) / bays)), y + UPPER + 0.35, y + EAVES, 0.75, WHITE);
}

function museum(site: Site): void {
  const { mesh } = site;
  // Facing the lawn at Empress Place.
  const f = new Frame([72.4, 284], [88.6, 261.1]);
  const y = groundAt(site, ...f.p(45, -30));
  // The old building: three cross-wings on one long spine, added one after another.
  const plan: P[] = [
    [-1.6, 0], [28, 0], [28, 16.1], [56.3, 16.1], [56.3, 0], [64.3, 0], [64.3, -18.3], [51, -18.3], [51, -49.7], [70, -49.7], [70, -64.2],
    [50.5, -64.2], [50.5, -87], [77.2, -87], [77.2, -103.7], [49.9, -103.7], [49.9, -112], [39.3, -112], [39.3, -103.2], [27, -103.2], [27, -89.2],
    [39, -89.2], [39, -64.2], [21, -64.2], [21, -49.6], [40, -49.6], [40, -18.3], [-1.6, -18.3],
  ];
  const ring: Ring = plan.map(([u, n]) => f.p(u, n));
  around(site, ring, (face) => wall(face, y));
  sweep(mesh, ring, true, [[0, y], [0.18, y], [0.18, y + 0.6], [0, y + 0.7]], WHITE);
  sweep(mesh, ring, true, band(y + UPPER - 0.1, 0.4, 0.22), WHITE);
  sweep(mesh, ring, true, band(y + TOP - 0.1, 0.22, 0.12), WHITE);
  sweep(mesh, ring, true, entablature(y + EAVES, 1.1, 0.75), WHITE);
  const roofs: [P, P][] = [
    [[-1.6, 64.3], [-18.3, 0]], [[28, 56.3], [-16, 16.1]], [[40, 51], [-58, -9]], [[21, 70], [-64.2, -49.6]],
    [[39, 50.5], [-96, -57]], [[27, 77.2], [-103.5, -88]], [[39.3, 49.9], [-112, -96]],
  ];
  for (const [u, n] of roofs) pitched(site, f, u, n, y + EAVES + 1.1, Math.min(u[1] - u[0], n[1] - n[0]) * 0.2, TILES, { over: 0.2, soffit: WHITE });

  // The porch on the lawn side: grooved white arches under a terrace.
  const porch = f.rect(33.3, 51.5, 16.1, 21.5);
  mesh.floor(porch, y + 0.1, shade(CREAM, 0.9));
  around(site, porch, (face, i) => {
    if (i === 2) return;
    const l = face.length;
    face.row(0, l, i ? 1 : 3, y, y + UPPER, WHITE, { w: 3.3, sill: y + 0.01, head: y + 4.4, arch: 'round', fill: 'none', depth: 0.7, border: 0.25, hood: 'key', courses: 0.6, trim: CREAM });
    const posts = i ? [0.4, l - 0.4] : [0.4, l / 3, (l * 2) / 3, l - 0.4];
    for (const u of posts) face.slab(u - 0.4, u + 0.4, y + UPPER, y + UPPER + 1.35, -0.35, 0.8, WHITE);
    for (let k = 0; k + 1 < posts.length; k++) face.balustrade(posts[k]! + 0.4, posts[k + 1]! - 0.4, y + UPPER + 0.1, 1.05, -0.4, 'white');
  });
  sweep(mesh, porch, true, band(y + UPPER - 0.1, 0.4, 0.35), WHITE);
  mesh.floor(porch, y + UPPER + 0.1, shade(CREAM, 0.9));
  mesh.floor(porch, y + UPPER - 0.3, shade(CREAM, DIM.ceiling), [], true);

  // Titanium boxes from 2015: one floats over the river side, one fills the courtyard.
  const box = (u0: number, u1: number, n0: number, n1: number, low: number, high: number, glassy: boolean): void => {
    const r = f.rect(u0, u1, n0, n1);
    if (low > 0) mesh.walls(f.rect(u0 + 0.6, u1 - 0.6, n0 + 0.6, n1 - 0.6), y, y + low, paint('#83989c', glassy ? 'lobby' : 'curtain'));
    mesh.prism(r, y + low, y + high, TITANIUM, paint('#9c9e9a', 'roof'), low > 0);
    around(site, r, (face) => {
      for (let u = 1.2; u < face.length; u += 1.2) face.box(u, u + 0.05, y + low, y + high, 0, 0.05, shade(TITANIUM, 0.6), site.details, false);
    });
  };
  box(9, 34.6, -42.9, -18.6, 4.6, 12.4, true);
  box(55.1, 74.4, -83, -65.4, 4.2, 14, false);
  box(10.9, 38.8, -89, -79.5, 0, 4.4, false);
  box(56.4, 77.4, -49.5, -43.6, 0, 4.4, false);
}

export default {
  models: [{ name: 'Asian Civilisations Museum', tile: '117_117', build: museum }],
  corrections: {
    '70242f9c': { hide: true, ignoreParts: true, why: 'The Asian Civilisations Museum is modelled by hand' },
    '9ee184b0': { hide: true, why: 'Courtyard wing, part of the museum model' },
    de9272cf: { hide: true, why: 'Part of the museum model' },
  },
} satisfies Landmark;
