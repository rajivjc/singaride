/** Victoria Theatre and Concert Hall: two matching halls with a clock tower between them. */
import type { Site } from '../generic.ts';
import type { P } from '../shape.ts';
import { DIM, Face, Frame, around, band, entablature, pitched, put, shade, stone, sweep, temple } from './civic-district/face.ts';
import type { Landmark } from './index.ts';
import { clocks, groundAt, paint } from './kit.ts';

const WHITE = stone('white');
/** Grooved grey plaster below, a lighter grey above, and white for everything carved. */
const LOW = paint('#8b8a87');
const HIGH = paint('#aaa8a3');
const TILES = paint('#a3563e', 'tiles');
const LEAD = paint('#8e9492', 'metal');
const FRAME = paint('#d9d6cb');
const GLASS = paint('#56605f', 'lobby');

const FIRST = 6.2;
const EAVES = 14.6;
const TOP = EAVES + 1.7;

/** Along the halls: blind arches over the ground-floor windows, round lights over the upper ones. */
function storeys(face: Face, y: number, bays = Math.max(1, Math.round(face.length / 4)), fine = true): void {
  const l = face.length;
  const w = Math.min(1.45, (l / bays) * 0.42);
  face.row(0, l, bays, y, y + FIRST, LOW, { w, sill: y + 1.5, head: y + 3.7, bars: [4, 4], frame: FRAME, ledge: true, courses: fine ? 0.52 : undefined, trim: WHITE });
  face.row(0, l, bays, y + FIRST, y + EAVES, HIGH, { w, sill: y + 7.6, head: y + 10.7, bars: [2, 5], frame: FRAME, border: fine ? undefined : 0.22, hood: fine ? 'triangle' : 'shelf', ledge: true, trim: WHITE });
  for (let i = 0; i < bays; i++) {
    const u = (l * (i + 0.5)) / bays;
    if (fine) {
      face.quoins(u - w / 2, u + w / 2, y + 1.5, y + 3.7, WHITE);
      face.quoins(u - w / 2, u + w / 2, y + 7.6, y + 10.7, WHITE);
      face.box(u - w / 2 - 0.45, u + w / 2 + 0.45, y + 3.7, y + 3.95, 0, 0.14, WHITE, face.work.details);
      face.disc(u, y + 3.95, w / 2 + 0.3, 0.07, shade(HIGH, 1.06), true);
      face.voussoirs(u, y + 3.95, w / 2 + 0.3, 0.3, shade(LOW, 0.9), 9);
    }
    face.disc(u, y + 12.9, 0.78, 0.08, WHITE);
    face.disc(u, y + 12.9, 0.5, 0.11, paint('#454b4c'));
    for (const d of [-0.16, 0.16]) {
      face.quad(u + d - 0.02, u + d + 0.02, y + 12.45, y + 13.35, 0.15, FRAME, face.work.details);
      face.quad(u - 0.46, u + 0.46, y + 12.9 + d - 0.02, y + 12.9 + d + 0.02, 0.15, FRAME, face.work.details);
    }
    for (const [du, dy] of [[0, 0.78], [0, -0.78], [0.78, 0], [-0.78, 0]] as const) face.box(u + du - 0.13, u + du + 0.13, y + 12.9 + dy - 0.17, y + 12.9 + dy + 0.17, 0, 0.16, WHITE, face.work.details, false);
  }
  for (let i = 0; i <= bays; i++) face.pilaster(Math.min(l - 0.45, Math.max(0.45, (l * i) / bays)), y + FIRST + 0.4, y + EAVES, 0.72, WHITE, fine ? 'white' : undefined);
}

/** One hall, with the porch that carriages once drove through. */
function hall(site: Site, f: Frame, u0: number, u1: number, porch: P, y: number, name: string): void {
  const { mesh, details } = site;
  const back = -56;
  const front = -7.4;
  const ring = f.rect(u0, u1, back, front);
  const face = new Face(site, f.p(u0, front), f.p(u1, front));
  const [p0, p1] = [porch[0] - u0, porch[1] - u0];
  for (const [a, b] of [[0, p0], [p1, u1 - u0]] as const) storeys(new Face(site, face.xz(a, 0), face.xz(b, 0)), y);
  const w = p1 - p0;
  const inside = new Face(site, face.xz(p0, 0), face.xz(p1, 0));
  inside.row(0, w, 3, y, y + FIRST, shade(LOW, DIM.gallery), { w: 2.2, sill: y + 0.02, head: y + 4.4, arch: 'round', fill: 'door', bars: [2, 4], border: 0.2, trim: WHITE });
  for (const [i, bays] of [[1, 12], [2, 8], [3, 12]] as const) storeys(new Face(site, ring[i]!, ring[(i + 1) % 4]!), y, bays, false);

  // The porch: arches below, then tall white columns with a wall of glass behind them.
  const deep = 7;
  const faces: [P, P, number][] = [[f.p(porch[0], front + deep), f.p(porch[1], front + deep), 3], [f.p(porch[1], front + deep), f.p(porch[1], front), 1], [f.p(porch[0], front), f.p(porch[0], front + deep), 1]];
  const FOOT = FIRST + 0.45;
  for (const [i, [a, b, bays]] of faces.entries()) {
    const side = new Face(site, a, b);
    const l = side.length;
    const arch = i ? 3.6 : 2.6;
    side.row(0, l, bays, y, y + FIRST, LOW, { w: arch, sill: y + 0.01, head: y + 4.7, arch: 'round', fill: 'none', depth: 0.8, border: 0.2, courses: 0.52, trim: WHITE });
    for (let k = 0; k < bays; k++) {
      const u = (l * (k + 0.5)) / bays;
      if (i) side.voussoirs(u, y + 4.7 - arch / 2, arch / 2 + 0.2, 0.75, WHITE, 11);
      side.box(u - 0.2, u + 0.2, y + 4.6, y + 5.3, 0, 0.24, WHITE, details);
      side.quoins(u - arch / 2 - 0.2, u + arch / 2 + 0.2, y + 0.1, y + 4.7 - arch / 2, WHITE);
    }
    // A band of garlands under the balcony.
    for (let k = 0; k < Math.round(l / 1.7); k++) {
      const u = (l * (k + 0.5)) / Math.round(l / 1.7);
      details.tube([-0.7, -0.35, 0, 0.35, 0.7].map((d) => side.at(u + d, y + 5.85 - (0.49 - d * d) * 0.55, 0.05)), 0.07, 4, shade(LOW, 1.12));
    }
    const glass = new Face(site, side.xz(i ? 0 : 0.9, -1), side.xz(i ? l : l - 0.9, -1));
    glass.quad(0, glass.length, y + FIRST, y + EAVES, 0, GLASS);
    const lines = Math.round(glass.length / 2.3);
    for (let k = 1; k < lines; k++) glass.box((glass.length * k) / lines - 0.04, (glass.length * k) / lines + 0.04, y + FIRST, y + EAVES, 0, 0.08, paint('#3b3f3f'), details, false);
    for (const h of [FOOT + 2.2, FOOT + 5]) glass.box(0, glass.length, y + h - 0.04, y + h + 0.04, 0, 0.08, paint('#3b3f3f'), details, false);
    for (const u of [0.55, l - 0.55]) {
      side.box(u - 0.55, u + 0.55, y + FOOT + 0.9, y + EAVES, -1, 0, WHITE);
      side.box(u - 0.65, u + 0.65, y + FIRST, y + FOOT + 0.9, -1, 0.12, WHITE);
      side.pilaster(u, y + FOOT + 0.9, y + EAVES, 0.8, WHITE, 'white');
    }
    const posts = i ? [1.75, l - 1.75] : [1.75, 1.75 + (l - 3.5) / 3, 1.75 + ((l - 3.5) * 2) / 3, l - 1.75];
    for (const u of posts) {
      side.column(u, -0.45, y + FOOT + 0.9, EAVES - FOOT - 0.9, 'corinthian', 'white');
      side.box(u - 0.46, u + 0.46, y + FIRST, y + FOOT + 0.9, -0.95, 0.06, WHITE);
    }
    for (let k = 0; k + 1 < posts.length; k++) side.balustrade(posts[k]! + 0.46, posts[k + 1]! - 0.46, y + FOOT, 0.88, -0.4, 'white', 9);
    side.dentils(0, l, y + EAVES + 1.12, 0.2, 0.2, 0.5, WHITE);
    if (i === 0) {
      side.letters(name, l / 2, y + EAVES + 0.68, 0.38, 0.09, paint('#3f403e'));
      temple(side, 0, l, y + TOP, 3.5, 0, 13, HIGH, TILES);
      put(site, 'urn', 'white', ...(side.at(l / 2, y + TOP + 4, 0) as [number, number, number]), side.yaw, 1.3);
      // The coat of arms.
      side.disc(l / 2, y + TOP + 1.35, 0.62, -0.62, WHITE);
      for (const s of [-1, 1]) details.tube([side.at(l / 2 + s * 0.6, y + TOP + 0.6, -0.55), side.at(l / 2 + s * 1.1, y + TOP + 1.1, -0.5), side.at(l / 2 + s * 0.8, y + TOP + 1.8, -0.55)], 0.13, 6, WHITE);
    }
  }
  mesh.floor(f.rect(porch[0], porch[1], front, front + deep), y + FIRST - 0.3, shade(HIGH, DIM.ceiling), [], true);
  mesh.floor(f.rect(porch[0], porch[1], front, front + deep), y + FIRST + 0.1, HIGH);
  mesh.floor(f.rect(porch[0], porch[1], front, front + deep), y + EAVES, shade(WHITE, DIM.ceiling), [], true);
  mesh.floor(f.rect(porch[0], porch[1], front, front + deep), y + TOP - 0.1, LEAD);
  details.floor(f.rect(porch[0] + 0.7, porch[1] - 0.7, front, front + deep - 0.7), y + 0.1, paint('#a39d90'));

  const all = [f.p(u0, front), f.p(porch[0], front), f.p(porch[0], front + deep), f.p(porch[1], front + deep), f.p(porch[1], front), f.p(u1, front), f.p(u1, back), f.p(u0, back)];
  sweep(mesh, all, true, band(y + FIRST - 0.1, 0.5, 0.32), shade(LOW, 1.08));
  sweep(mesh, all, true, entablature(y + EAVES, TOP - EAVES, 0.8), WHITE);
  mesh.floor(ring, y + TOP - 0.1, LEAD);
  // A balustrade hides the foot of the roof.
  face.balustrade(0, p0 - 0.6, y + TOP, 1.1, -0.4, 'white');
  face.balustrade(p1 + 0.6, u1 - u0, y + TOP, 1.1, -0.4, 'white');
  for (const i of [1, 3]) {
    const side = new Face(site, ring[i]!, ring[(i + 1) % 4]!);
    side.slab(0, side.length, y + TOP - 0.1, y + TOP + 1, -0.4, 0.35, WHITE);
  }
  pitched(site, f, [u0 + 1.6, u1 - 1.6], [back + 1.5, front - 2], y + TOP + 0.2, 5.6, TILES, { over: 0.3 });
}

/** The tower stands on a grand doorway of its own. */
function tower(site: Site, f: Frame, u: number, n: number, y: number): void {
  const { mesh, details } = site;
  const [cx, cz] = f.p(u, n);
  const square = (half: number): P[] => f.rect(u - half, u + half, n - half, n + half);
  const stage = (half: number, draw: (face: Face, i: number) => void): void => around(site, square(half), draw);
  const H = 4.9;
  stage(H, (face, i) => {
    const m = H;
    face.bay(0, H * 2, y, y + FIRST, LOW, { w: 3.6, sill: y + 0.02, head: y + 4.6, arch: 'round', fill: 'glass', depth: 1.2, border: 0.25, bars: [4, 2], frame: paint('#3b3f3f'), courses: 0.52, trim: WHITE });
    face.voussoirs(m, y + 2.8, 2.05, 0.85, WHITE, 13);
    face.quoins(m - 2.05, m + 2.05, y + 0.1, y + 2.8, WHITE);
    face.bay(0, H * 2, y + FIRST, y + EAVES, HIGH, { w: 3, sill: y + 7.7, head: y + 11.2, bars: [6, 5], frame: FRAME, border: 0.4, hood: 'segment', ledge: true, trim: WHITE });
    // Two stone posts divide the window in three.
    for (const d of [-0.62, 0.62]) face.box(m + d - 0.13, m + d + 0.13, y + 7.7, y + 11.2, -0.35, 0.05, WHITE, details, false);
    face.quoins(m - 1.9, m + 1.9, y + 7.7, y + 11.2, WHITE);
    for (const d of [-0.9, 0, 0.9]) face.box(m + d - 0.22, m + d + 0.22, y + 12.7, y + 14.2, 0, 0.22, WHITE, details);
    for (const p of [0.6, 1.75, H * 2 - 1.75, H * 2 - 0.6]) face.pilaster(p, y + FIRST + 0.9, y + EAVES, 0.9, WHITE, 'white');
    for (const [a, b] of [[0.05, 2.35], [H * 2 - 2.35, H * 2 - 0.05]] as const) face.box(a, b, y + FIRST + 0.3, y + FIRST + 0.95, 0, 0.42, WHITE);
    if (i === 2) return;
    // The big curved gable.
    const [r, k] = [3.6, 14];
    const at = (j: number, q: number): P => [m - Math.cos((j / k) * Math.PI) * q, y + TOP + Math.sin((j / k) * Math.PI) * q * 0.72];
    for (let j = 0; j < k; j++) {
      const [a, b] = [at(j, r), at(j + 1, r)];
      face.rake(...a, ...b, 0.34, -0.9, 0.55, WHITE);
      mesh.panel(face.at(a[0], y + TOP, 0.1), face.at(b[0], y + TOP, 0.1), face.at(b[0], b[1] + 0.05, 0.1), face.at(a[0], a[1] + 0.05, 0.1), HIGH);
      const [c, d] = [at(j + 0.5, r - 0.18), 0.13];
      face.box(c[0] - d, c[0] + d, c[1] - d, c[1] + d, 0.1, 0.4, WHITE, details);
    }
    face.disc(m, y + TOP + 1.1, 0.6, 0.16, WHITE);
    for (const s of [-1, 1]) details.tube([face.at(m + s * 0.7, y + TOP + 1.3, 0.2), face.at(m + s * 1.6, y + TOP + 1, 0.2), face.at(m + s * 2.5, y + TOP + 0.45, 0.2)], 0.17, 6, WHITE);
  });
  sweep(mesh, square(H), true, band(y + FIRST - 0.1, 0.5, 0.36), shade(LOW, 1.08));
  sweep(mesh, square(H), true, entablature(y + EAVES, TOP - EAVES, 0.8), WHITE);
  mesh.floor(square(H), y + TOP, LEAD);
  // White posts at the corners, where the shaft begins.
  for (const p of square(H - 0.75)) {
    mesh.box(...p, ...f.u, 1.2, 1.2, y + TOP, y + 20.2, WHITE);
    mesh.box(...p, ...f.u, 1.55, 1.55, y + 20.2, y + 20.6, WHITE, WHITE, true);
    put(site, 'urn', 'white', p[0], y + 20.6, p[1], f.yaw, 1.4);
  }
  // The plain shaft, scored all the way up like boards.
  stage(4, (face) => {
    face.bay(0, 8, y + TOP, y + 27.5, WHITE, { w: 0.95, sill: y + 21.6, head: y + 24, bars: [2, 4], frame: FRAME, border: 0.18, hood: 'shelf', ledge: true, courses: 0.52, trim: WHITE });
  });
  sweep(mesh, square(4), true, entablature(y + 27.5, 1.3, 0.65), WHITE);
  // The clock, one face on each side under its own little gable.
  stage(3.9, (face) => {
    face.quad(0, 7.8, y + 28.8, y + 36.6, 0, WHITE);
    for (const p of [0.6, 7.2]) face.pilaster(p, y + 29.2, y + 36.6, 0.85, WHITE);
    face.box(1.5, 6.3, y + 29.6, y + 30, 0, 0.2, WHITE);
    const ring = Array.from({ length: 25 }, (_, i) => (i / 24) * Math.PI * 2);
    ring.slice(0, -1).forEach((a, i) => {
      const b = ring[i + 1]!;
      const c = (t: number, r: number, out: number) => face.at(3.9 + Math.cos(t) * r, y + 32.9 + Math.sin(t) * r, out);
      mesh.panel(c(a, 1.95, 0.22), c(a, 2.4, 0.22), c(b, 2.4, 0.22), c(b, 1.95, 0.22), WHITE);
      mesh.panel(c(a, 2.4, 0.22), c(a, 2.4, 0), c(b, 2.4, 0), c(b, 2.4, 0.22), shade(WHITE, 0.85));
    });
  });
  clocks(mesh, cx, cz, ...f.u, 3.9, y + 32.9, 1.8);
  sweep(mesh, square(3.9), true, entablature(y + 36.6, 1.2, 0.7), WHITE);
  around(site, square(4.1), (face) => {
    face.triangle([1.6, y + 37.8], [6.6, y + 37.8], [4.1, y + 39.3], 0.3, WHITE);
    face.rake(1.3, y + 37.7, 4.1, y + 39.3, 0.3, -0.6, 0.5, WHITE);
    face.rake(4.1, y + 39.3, 6.9, y + 37.7, 0.3, -0.6, 0.5, WHITE);
  });
  for (const p of square(3.9)) put(site, 'urn', 'white', p[0], y + 37.8, p[1], f.yaw, 1.7);
  // The open belfry, the dome and its lantern.
  stage(3, (face) => {
    face.bay(0, 6, y + 37.8, y + 43.6, WHITE, { w: 2.2, sill: y + 39.2, head: y + 42.8, arch: 'round', fill: 'dark', depth: 0.7, border: 0.25, hood: 'key', trim: WHITE });
    for (const p of [0.7, 5.3]) face.column(p, 0.15, y + 38.7, 4.9, 'ionic', 'white');
    face.box(0.1, 5.9, y + 37.9, y + 38.7, 0, 0.6, WHITE);
  });
  sweep(mesh, square(3), true, entablature(y + 43.6, 1, 0.65), WHITE);
  const dome = Array.from({ length: 8 }, (_, i): P => {
    const t = (i / 7) * 1.32;
    return [Math.cos(t) * 2.9, y + 45 + Math.sin(t) * 3.3];
  });
  mesh.turned(cx, cz, [[3.05, y + 44.6], [3.05, y + 45], ...dome], 24, paint('#8e9492'));
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * Math.PI * 2;
    mesh.tube(dome.map(([r, h]) => [cx + Math.cos(a) * r, h, cz + Math.sin(a) * r]), 0.1, 4, paint('#a3a8a5'));
  }
  mesh.turned(cx, cz, [[0.95, y + 48.1], [0.95, y + 48.4], [0.6, y + 48.5], [0.6, y + 50.1], [0.95, y + 50.2], [0.95, y + 50.4], [0.7, y + 50.9], [0.12, y + 51.6], [0.24, y + 51.9], [0.08, y + 52.2], [0.03, y + 54]], 12, WHITE);
}

function victoria(site: Site): void {
  const { mesh } = site;
  const f = new Frame([86, 172.2], [128.2, 110.1]);
  const y = groundAt(site, ...f.p(37.5, -8));
  hall(site, f, 0.2, 32, [8.4, 23.8], y, 'VICTORIA THEATRE');
  hall(site, f, 43, 75, [50.8, 66.4], y, 'VICTORIA MEMORIAL HALL');
  // Glass now joins the two halls.
  mesh.prism(f.rect(32, 43, -54, -14), y, y + 13.4, paint('#93a2a3', 'curtain'), paint('#9fb2b6', 'greenhouse'));
  tower(site, f, 37.5, -9.4, y);
  for (const [u0, u1, bays] of [[9.4, 28, 5], [49.3, 69, 5]] as const) {
    const ring = f.rect(u0, u1, -62.4, -56);
    storeys(new Face(site, ring[2]!, ring[3]!), y, bays, false);
    for (const i of [1, 3]) storeys(new Face(site, ring[i]!, ring[(i + 1) % 4]!), y, 1, false);
    sweep(mesh, [f.p(u1, -56), f.p(u1, -62.4), f.p(u0, -62.4), f.p(u0, -56)], false, entablature(y + EAVES, TOP - EAVES, 0.6), WHITE);
    mesh.floor(ring, y + TOP - 0.1, LEAD);
  }
  raffles(site, f);
  fountain(site, f);
}

/** The dark bronze of Raffles on the lawn in front, arms folded. */
function raffles(site: Site, f: Frame): void {
  const { mesh } = site;
  const [x, z] = f.p(37.5, 13);
  const ground = groundAt(site, x, z);
  const granite = WHITE;
  const bronze = paint('#3b3a34');
  mesh.box(x, z, ...f.u, 3.4, 3.4, ground, ground + 0.45, granite);
  mesh.box(x, z, ...f.u, 2.4, 2.4, ground + 0.45, ground + 0.8, granite);
  mesh.box(x, z, ...f.u, 1.7, 1.7, ground + 0.8, ground + 2.9, granite);
  mesh.box(x, z, ...f.u, 2, 2, ground + 2.9, ground + 3.15, granite, granite, true);
  const h = ground + 3.15;
  const at = (a: number, up: number, b: number): [number, number, number] => {
    const [px, pz] = f.p(37.5 + a, 13 + b);
    return [px, h + up, pz];
  };
  for (const s of [-1, 1]) mesh.tube([at(s * 0.17, 0, s * 0.12), at(s * 0.16, 0.55, s * 0.06), at(s * 0.13, 1.15, 0)], (t) => 0.13 + t * 0.05, 8, bronze);
  mesh.tube([at(0, 0.95, -0.02), at(0, 1.35, 0), at(0, 1.75, 0), at(0, 2.02, -0.02)], (t) => 0.3 - Math.abs(t - 0.55) * 0.18, 10, bronze);
  mesh.tube([at(-0.25, 1.9, 0), at(-0.36, 1.58, 0.1), at(0.08, 1.6, 0.3)], 0.095, 7, bronze);
  mesh.tube([at(0.25, 1.9, 0), at(0.36, 1.54, 0.1), at(-0.08, 1.52, 0.3)], 0.095, 7, bronze);
  mesh.turned(...f.p(37.5, 13.02), [[0.09, h + 1.98], [0.1, h + 2.1], [0.15, h + 2.2], [0.17, h + 2.33], [0.13, h + 2.46], [0.01, h + 2.52]], 10, bronze);
}

/** The long low pool that bows out in front of the statue, with a wide bowl at each end. */
function fountain(site: Site, f: Frame): void {
  const { mesh } = site;
  const ground = groundAt(site, ...f.p(37.5, 17));
  const rim = (grow: number): P[] => [
    ...Array.from({ length: 13 }, (_, i): P => {
      const s = i / 6 - 1;
      return f.p(37.5 + s * (9 + grow), 18.6 + grow - s * s * 1.8);
    }),
    ...Array.from({ length: 13 }, (_, i): P => {
      const s = 1 - i / 6;
      return f.p(37.5 + s * (9 + grow), 15.9 - grow - s * s * 0.5);
    }),
  ].reverse();
  const edge = paint('#c9c3b2');
  sweep(mesh, rim(0), true, [[0.3, ground - 0.1], [0.3, ground + 0.15], [0.16, ground + 0.22], [0.16, ground + 0.4], [0.26, ground + 0.46], [0.26, ground + 0.58], [-0.2, ground + 0.58], [-0.2, ground + 0.3]], edge);
  mesh.floor(rim(-0.2), ground + 0.42, paint('#7f9a8c', 'lobby'));
  for (const s of [-1, 1]) {
    const [x, z] = f.p(37.5 + s * 5.8, 17);
    mesh.turned(x, z, [[0.4, ground + 0.3], [0.32, ground + 0.6], [0.9, ground + 0.72], [1.55, ground + 1], [1.6, ground + 1.08], [1.45, ground + 1.08], [0.02, ground + 1]], 20, paint('#b3b795'));
    // Water jumping from the middle of each bowl.
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const r = i ? 0.35 : 0.04;
      const top = i ? 0.75 : 1.25;
      site.details.tube([0, 0.5, 1].map((t) => [x + Math.cos(a) * r * t, ground + 1 + top * (1 - (1.6 * t - 1) ** 2) , z + Math.sin(a) * r * t]), 0.035, 4, paint('#d3dcda'));
    }
  }
}

export default {
  models: [{ name: 'Victoria Theatre and Concert Hall', tile: '117_117', build: victoria }],
  corrections: {
    d9849935: { hide: true, ignoreParts: true, why: 'Victoria Theatre and Concert Hall are modelled by hand' },
    '5a8e7ff9': { hide: true, why: 'Part of the Victoria Theatre model' },
  },
} satisfies Landmark;
