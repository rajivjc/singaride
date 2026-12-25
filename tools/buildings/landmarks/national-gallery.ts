/** The National Gallery: the old City Hall and the old Supreme Court, side by side facing the Padang. */
import type { Site } from '../generic.ts';
import type { Paint, V3 } from '../mesh.ts';
import { circle, inset, type P, type Ring } from '../shape.ts';
import { DIM, Face, Frame, band, column, entablature, figure, shade, stone, sweep, temple, type Opening } from './civic-district/face.ts';
import { solid } from './civic-district/solid.ts';
import type { Landmark } from './index.ts';
import { groundAt, mix, paint, side } from './kit.ts';

const STONE = stone('stone');
const FLOOR = shade(STONE, 0.94);
/** Walls between flat columns, a little darker so that the columns stand out in shade. */
const FIELD = shade(STONE, 0.89);
/** Walls and ceilings at the back of an open gallery. */
const BACK = shade(STONE, DIM.gallery);
const CEILING = shade(STONE, DIM.ceiling);
const BRONZE = paint('#5d6058');
const COPPER = paint('#aabfb2', 'metal');
const COPPER_PLAIN = paint('#aabfb2');
const VEIL = paint('#a89d86', 'metal');

/** Heights above the ground that both fronts share, so that their cornices line up. */
const FLOOR_LEVEL = 3.2;

/** Tall windows one above another, with metal panels between, as on the City Hall. */
function tall(face: Face, u0: number, u1: number, bays: number, floors: number[], w: number, wall: Paint, options: Partial<Opening> = {}): void {
  for (let f = 0; f + 1 < floors.length; f++) {
    const [y0, y1] = [floors[f]!, floors[f + 1]!];
    face.row(u0, u1, bays, y0, y1, wall, { w, sill: y0 + 0.75, head: y1 - 0.55, bars: [3, 4], frame: BRONZE, depth: 0.45, ledge: true, ...options });
  }
}

/** Four storeys behind giant flat columns: the ends and sides of the City Hall. */
function pilastered(face: Face, bays: number, y: number, near: boolean): void {
  const l = face.length;
  face.row(0, l, bays, y, y + FLOOR_LEVEL, STONE, { w: 1.5, sill: y + 1.1, head: y + 2.6, bars: [2, 2], frame: BRONZE, courses: near ? 0.53 : undefined });
  tall(face, 0, l, bays, [y + FLOOR_LEVEL, y + 7.4, y + 11.4, y + 15.6], 2, FIELD);
  for (let i = 0; i <= bays; i++) {
    const u = Math.min(l - 0.75, Math.max(0.75, (l * i) / bays));
    face.pilaster(u, y + FLOOR_LEVEL + 0.25, y + 15.6, 1.25, STONE, near ? 'stone' : undefined);
  }
  attic(face, 0, l, bays, y);
  if (near) face.dentils(0, l, y + 17.2, 0.24, 0.28, 0.6, STONE);
}

/** The low top storey over the cornice. */
function attic(face: Face, u0: number, u1: number, bays: number, y: number): void {
  face.row(u0, u1, bays, y + 18, y + 21.4, STONE, { w: 1.7, sill: y + 18.9, head: y + 20.5, bars: [2, 2], frame: BRONZE, border: 0.18 });
}

function cityHall(site: Site): void {
  const { mesh, details } = site;
  const outline = site.city.outline('117_118', 'cbe79fd4');
  const [south, north] = side(outline, [103.4, 173.9], [152.5, 87.8]);
  // The south wing matches the north one, 17.2 m wide.
  const back = new Frame(south, north);
  const f = new Frame(back.p(-17.2, 0), north);
  const L = Math.hypot(north[0] - f.o[0], north[1] - f.o[1]);
  const D = 63.1;
  const W = 17.2;
  const y = groundAt(site, ...f.p(L / 2, -1));

  // Both ends stand forward, with solid walls and flat columns.
  const wing = (u0: number): void => pilastered(new Face(site, f.p(u0, 0), f.p(u0 + W, 0)), 3, y, true);
  wing(0);
  wing(L - W);
  pilastered(new Face(site, f.p(L, 0), f.p(L, -D)), 13, y, true);
  pilastered(new Face(site, f.p(L, -D), f.p(0, -D)), 26, y, false);
  pilastered(new Face(site, f.p(0, -D), f.p(0, 0)), 13, y, false);

  // Eighteen Corinthian columns, three storeys high, with a deep gallery behind.
  const front = new Face(site, f.p(W, 0), f.p(L - W, 0));
  const l = front.length;
  const wall = new Face(site, f.p(W, -4.6), f.p(L - W, -4.6));
  const door: Partial<Opening> = { fill: 'door', bars: [2, 4], hood: 'shelf', border: 0.25, ledge: false };
  for (let f0 = 0; f0 < 3; f0++) {
    const [y0, y1] = [[FLOOR_LEVEL, 7.6], [7.6, 11.6], [11.6, 15.6]][f0]! as P;
    wall.row(0, l, 19, y + y0, y + y1, BACK, (i) => ({
      w: 2.3, sill: y + y0 + (f0 ? 0.7 : 0.02), head: y + y1 - 0.8, bars: [3, 4], frame: BRONZE, depth: 0.4,
      ...(f0 === 0 && Math.abs(i - 9) < 2 ? door : { ledge: f0 > 0 }),
    }));
    if (f0) wall.box(0, l, y + y0 - 0.2, y + y0 + 0.15, 0, 0.16, STONE);
  }
  for (const [u, sign] of [[0, 1], [l, -1]] as const) {
    // These face into the gallery.
    const inner = new Face(site, front.xz(u, sign > 0 ? 0 : -4.6), front.xz(u, sign > 0 ? -4.6 : 0));
    inner.quad(0, inner.length, y + FLOOR_LEVEL, y + 15.6, 0, BACK);
  }
  mesh.floor(f.rect(W, L - W, -4.6, -0.5), y + FLOOR_LEVEL, FLOOR);
  mesh.floor(f.rect(W, L - W, -4.6, -0.2), y + 15.6, CEILING, [], true);
  for (let i = 0; i < 18; i++) {
    const u = (l * (i + 1)) / 19;
    front.column(u, -1.35, y + FLOOR_LEVEL + 0.35, 12.05, 'corinthian', 'stone');
    front.box(u - 0.95, u + 0.95, y + FLOOR_LEVEL, y + FLOOR_LEVEL + 0.35, -2.3, -0.4, STONE);
    // Beams across the gallery ceiling.
    front.slab(u - 0.4, u + 0.4, y + 15.1, y + 15.6, -3.1, 3, CEILING, details);
  }
  // Broad steps the width of the colonnade, held between two blocks.
  front.steps(1.2, l - 1.2, y, y + FLOOR_LEVEL, -0.5, 5.6, FLOOR);
  for (const u of [0.1, l - 1.3]) {
    front.box(u, u + 1.2, y, y + FLOOR_LEVEL + 0.1, -0.5, 4.2, STONE);
    front.box(u, u + 1.2, y, y + 1.6, 4.2, 6, STONE);
    // Lamps with a round globe.
    const [x, z] = front.xz(u + 0.6, 3.4);
    details.turned(x, z, [[0.24, y + 3.3], [0.12, y + 3.6], [0.09, y + 5.2], [0.18, y + 5.3]], 8, paint('#3d413d'));
    details.turned(x, z, [[0.02, y + 5.3], [0.28, y + 5.45], [0.34, y + 5.7], [0.24, y + 5.95], [0.02, y + 6.05]], 10, paint('#dcd6c0'));
  }
  front.stop(0, l, 5.7, y - 1, y + 3);
  attic(front, 0, l, 19, y);
  front.dentils(0, l, y + 17.2, 0.24, 0.28, 0.6, STONE);

  const ring = f.rect(0, L, -D, 0);
  // A service road and footpaths are mapped inside the walls.
  solid(site, ring, f.u, y - 1, y + 3);
  sweep(mesh, ring, true, [[0, y], [0.25, y], [0.25, y + 0.5], [0.12, y + 0.6], [0, y + 0.6]], STONE);
  for (const [a, b] of [[f.p(L - W, 0), f.p(L, 0)], [f.p(L, 0), f.p(L, -D)], [f.p(0, 0), f.p(W, 0)]] as const) {
    sweep(mesh, [a, b], false, band(y + FLOOR_LEVEL - 0.1, 0.35, 0.22), STONE);
  }
  sweep(mesh, ring, true, entablature(y + 15.6, 2.4, 0.95), STONE);
  sweep(mesh, ring, true, [...band(y + 21.3, 0.6, 0.45), [0, y + 22.6], [-0.35, y + 22.6], [-0.35, y + 21]], STONE);
  // Wreath-like bosses along the attic, close by only.
  for (let i = 0; i <= 19; i++) front.box((l * i) / 19 - 0.35, (l * i) / 19 + 0.35, y + 18.6, y + 20.9, 0, 0.14, STONE, i % 19 ? details : mesh);
  mesh.floor(ring, y + 21, paint('#aaa598', 'roof'));

  // The rooftop pavilion and the gold-grey veil that now covers the whole roof.
  mesh.prism(f.rect(10, L - 8, -D + 8, -11), y + 21, y + 25.4, paint('#8b9a9c', 'lobby'), VEIL);
  veil(site, f, 4, L - 4, -D + 4, -6.5, y + 26);
  for (const [u, colours] of [[l / 2 - 8, 1], [l / 2, 0], [l / 2 + 8, 1]] as const) flag(front, u, y + 22.4, -1.2, colours === 0);

  // The old lane between the two buildings is now the way in, under a draped canopy.
  const gap = new Face(site, f.p(-13.4, -9), f.p(0, -9));
  gap.quad(0, 13.4, y + 5, y + 20, 0, paint('#93a2a3', 'curtain'));
  gap.row(0, 13.4, 5, y, y + 5, paint('#8d8a80'), { w: 2.2, sill: y + 0.02, head: y + 4.2, bars: [2, 2], frame: BRONZE });
  mesh.floor(f.rect(-13.4, 0, -D, -9), y + 20, VEIL);
  const rear = new Face(site, f.p(0, -D), f.p(-13.4, -D));
  rear.quad(0, 13.4, y, y + 20, 0, paint('#93a2a3', 'curtain'));
  const rows = Array.from({ length: 9 }, (_, i): V3[] => {
    const t = i / 8;
    return Array.from({ length: 7 }, (_, j): V3 => {
      const s = j / 6;
      const [x, z] = f.p(-13.1 + 12.8 * s, mix(3.6, -9, t));
      return [x, y + 5 + 11.5 * t ** 1.9 - Math.sin(s * Math.PI) * (0.9 - 0.7 * t), z];
    });
  });
  mesh.sheet(rows, VEIL, [4, 4], true);
  for (const u of [-11.4, -1.8]) {
    const at = (du: number, n: number, h: number): V3 => {
      const [x, z] = f.p(u + du, n);
      return [x, y + h, z];
    };
    mesh.tube([at(0, 0.8, 0), at(0, 0.8, 3.2), at(0.1, 0.6, 4.4)], 0.2, 8, paint('#a4977b'));
    for (const [du, n, h] of [[-1.2, 2.6, 4.9], [1.2, 2.6, 4.7], [-1.2, -2, 6.4], [1.3, -2, 6.2]] as const) mesh.tube([at(0, 0.8, 3), at(du * 0.5, mix(0.8, n, 0.5), 4), at(du, n, h)], 0.1, 6, paint('#a4977b'));
  }
}

/** A thin roof of metal lace on slim posts. */
function veil(site: Site, f: Frame, u0: number, u1: number, n0: number, n1: number, y: number): void {
  const ring = f.rect(u0, u1, n0, n1);
  site.mesh.prism(ring, y, y + 0.35, paint('#a4977b'), VEIL, true);
  const edge = inset(ring, 1.5);
  edge.forEach((a, i) => {
    const b = edge[(i + 1) % edge.length]!;
    const n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 9);
    for (let k = 0; k < n; k++) site.mesh.turned(mix(a[0], b[0], k / n), mix(a[1], b[1], k / n), [[0.14, y - 5], [0.1, y]], 5, paint('#a4977b'));
  });
}

/** Singapore's flag: red over white, with the moon and stars close by. */
function flag(face: Face, u: number, y: number, n: number, national: boolean): void {
  const { mesh, details } = face.work;
  const [x, z] = face.xz(u, n);
  mesh.turned(x, z, [[0.09, y], [0.05, y + 8.5]], 6, paint('#d5d3cb'));
  if (!national) return;
  const red = paint('#c8283c');
  const white = paint('#dedbd3');
  const wave = (s: number): number => n + Math.sin(s * 5) * 0.14 * s;
  for (const [low, p] of [[6.2, white], [7.2, red]] as const) {
    for (const back of [false, true]) {
      mesh.sheet([low, low + 1].map((h) => Array.from({ length: 7 }, (_, i) => {
        const s = (back ? 6 - i : i) / 6;
        return face.at(u + 0.08 + s * 3, y + h, wave(s) + (back ? -0.01 : 0.01));
      })), p);
    }
  }
  const mark = (du: number, h: number, r: number, off: number, p: Paint): void => {
    const c = details.vertex(face.at(u + du, y + h, wave(du / 3) + off), [0, 0], p);
    for (let i = 0; i <= 10; i++) details.vertex(face.at(u + du + Math.cos((i / 5) * Math.PI) * r, y + h + Math.sin((i / 5) * Math.PI) * r, wave(du / 3) + off), [0, 0], p);
    for (let i = 1; i <= 10; i++) details.triangle(c, c + i, c + i + 1);
  };
  mark(0.62, 7.7, 0.34, 0.06, white);
  mark(0.76, 7.7, 0.3, 0.08, red);
  for (let i = 0; i < 5; i++) mark(0.98 + Math.sin((i / 5) * Math.PI * 2) * 0.18, 7.7 + Math.cos((i / 5) * Math.PI * 2) * 0.18, 0.05, 0.1, white);
}

const BASE = 4.6;
const TOP = 15.6;
/** The side colonnades stop short, under a row of square windows. */
const SHORT = 11.7;

/** One tall storey behind Ionic columns, between a grooved ground floor and a plain top one. */
function courtWing(site: Site, f: Frame, u0: number, u1: number, y: number, outerLeft: boolean): void {
  const face = new Face(site, f.p(u0, 0), f.p(u1, 0));
  const l = face.length;
  const end = 7.6;
  const [c0, c1] = outerLeft ? [end, l] : [0, l - end];
  const [e0, e1] = outerLeft ? [0, end] : [l - end, l];
  const bays = 5;
  face.row(c0, c1, bays, y, y + BASE, STONE, { w: 1.6, sill: y + 0.9, head: y + 3.7, arch: 'round', bars: [2, 3], frame: BRONZE, courses: 0.55, hood: 'key' });
  face.bay(e0, e1, y, y + BASE, STONE, { w: 1.8, sill: y + 0.9, head: y + 3.7, arch: 'round', bars: [2, 3], frame: BRONZE, courses: 0.55, hood: 'key' });
  // The solid end, with one grand window.
  face.bay(e0, e1, y + BASE, y + 10.4, FIELD, { w: 2.1, sill: y + 5.8, head: y + 9, bars: [2, 4], frame: BRONZE, border: 0.3, hood: 'triangle', ledge: true });
  face.bay(e0, e1, y + 10.4, y + TOP, FIELD, { w: 2.1, sill: y + 11.4, head: y + 14.2, bars: [2, 3], frame: BRONZE, border: 0.25, ledge: true });
  for (const u of [e0 + 0.8, e1 - 0.8]) face.pilaster(u, y + BASE + 0.3, y + TOP, 1.15, STONE);
  // The open gallery.
  const wall = new Face(site, face.xz(c0, -2.6), face.xz(c1, -2.6));
  wall.row(0, c1 - c0, bays, y + BASE, y + SHORT, BACK, { w: 2, sill: y + BASE + 0.7, head: y + 9.9, bars: [2, 5], frame: BRONZE, ledge: true, border: 0.22, hood: 'shelf' });
  face.row(c0, c1, bays * 2, y + SHORT + 0.8, y + TOP, STONE, { w: 0.95, sill: y + 13.4, head: y + 14.8, bars: [2, 2], frame: BRONZE, border: 0.14 });
  site.mesh.panel(face.at(c0, y + SHORT), face.at(c1, y + SHORT), face.at(c1, y + SHORT + 0.8), face.at(c0, y + SHORT + 0.8), STONE);
  sweep(site.mesh, [face.xz(c0, 0), face.xz(c1, 0)], false, band(y + SHORT + 0.45, 0.4, 0.28), STONE);
  site.mesh.floor(f.rect(u0 + c0, u0 + c1, -2.6, 0), y + BASE, FLOOR);
  site.mesh.floor(f.rect(u0 + c0, u0 + c1, -2.6, 0), y + SHORT, CEILING, [], true);
  for (const [u, sign] of [[c0, 1], [c1, -1]] as const) {
    const inner = new Face(site, face.xz(u, sign > 0 ? 0 : -2.6), face.xz(u, sign > 0 ? -2.6 : 0));
    inner.quad(0, 2.6, y + BASE, y + SHORT, 0, BACK);
  }
  for (let i = 0; i <= bays; i++) {
    const u = Math.min(c1 - 0.7, Math.max(c0 + 0.7, mix(c0, c1, i / bays)));
    face.column(u, -0.75, y + BASE + 0.25, SHORT - BASE - 0.25, 'ionic', 'stone');
    if (i < bays) face.balustrade(mix(c0, c1, i / bays) + 0.75, mix(c0, c1, (i + 1) / bays) - 0.75, y + BASE, 1, -0.6, 'stone', 9);
  }
  face.dentils(0, l, y + 16.95, 0.22, 0.25, 0.55, STONE);
}

function supremeCourt(site: Site): void {
  const { mesh } = site;
  const outline = site.city.outline('117_118', 'dd13b13b');
  const nearest = (q: P): P => outline.reduce((a, b) => (Math.hypot(b[0] - q[0], b[1] - q[1]) < Math.hypot(a[0] - q[0], a[1] - q[1]) ? b : a));
  const [south, north] = [nearest([48.1, 271.4]), nearest([88.2, 200.6])];
  const f = new Frame(south, north);
  const L = Math.hypot(north[0] - south[0], north[1] - south[1]);
  const y = groundAt(site, ...f.p(L / 2, -2));
  const D = 63;
  const corner = f.uv([-4.6, 235.6])[0];
  const [P0, P1] = [28.4, 53.8];
  const out = 4.6;

  courtWing(site, f, 0, P0, y, true);
  courtWing(site, f, P1, L, y, false);

  // The porch: a grooved ground floor, six Corinthian columns and the great pediment.
  const porch = new Face(site, f.p(P0, out), f.p(P1, out));
  const l = porch.length;
  porch.row(0, l, 5, y, y + BASE, STONE, (i) => ({
    w: i % 4 ? 2.5 : 1.8, sill: i % 4 ? y + 0.02 : y + 1.2, head: i % 4 ? y + 3.7 : y + 3.5, depth: 0.7, frame: BRONZE,
    fill: i % 4 ? 'door' : 'glass', bars: [2, 3], courses: 0.55, hood: 'key',
  }));
  for (const [a, b] of [[f.p(P1, out), f.p(P1, 0)], [f.p(P0, 0), f.p(P0, out)]] as const) {
    const cheek = new Face(site, a, b);
    cheek.bay(0, out, y, y + BASE, STONE, { w: 1.4, sill: y + 1.2, head: y + 3.5, bars: [2, 3], frame: BRONZE, courses: 0.55 });
  }
  mesh.floor(f.rect(P0, P1, -1, out), y + BASE, FLOOR);
  mesh.floor(f.rect(P0, P1, -1, out), y + TOP, CEILING, [], true);
  const inside = new Face(site, f.p(P0, -0.4), f.p(P1, -0.4));
  inside.row(0, l, 5, y + BASE, y + 11, BACK, { w: 2.2, sill: y + BASE + 0.05, head: y + 9.4, bars: [2, 5], frame: BRONZE, border: 0.3, hood: 'triangle' });
  inside.row(0, l, 5, y + 11, y + TOP, BACK, { w: 2, sill: y + 12, head: y + 14.4, bars: [2, 3], frame: BRONZE, border: 0.2 });
  for (let i = 0; i < 6; i++) {
    const u = mix(1.15, l - 1.15, i / 5);
    porch.column(u, -1.2, y + BASE + 0.3, TOP - BASE - 0.3, 'corinthian', 'stone');
    porch.box(u - 0.85, u + 0.85, y + BASE, y + BASE + 0.3, -2.05, -0.3, STONE);
    if (i < 5) porch.balustrade(u + 0.85, mix(1.15, l - 1.15, (i + 1) / 5) - 0.85, y + BASE, 1, -0.7, 'stone', 9);
  }
  porch.steps(l / 2 - 8, l / 2 + 8, y - 0.02, y + 0.33, 0, 0.7, FLOOR);
  porch.dentils(0, l, y + 16.95, 0.22, 0.25, 0.55, STONE);
  temple(porch, 0, l, y + 18, 4.7, 0, 13, STONE, COPPER);
  justice(porch, l / 2, y + 18, -0.45);

  // Sides and back.
  const quarter: Ring = [f.p(L, 0), f.p(L, -D), f.p(corner, -D), f.p(0, 0)];
  for (const [i, bays] of [[0, 12], [1, 15], [2, 13]] as const) {
    const face = new Face(site, quarter[i]!, quarter[i + 1]!);
    face.row(0, face.length, bays, y, y + BASE, STONE, { w: 1.6, sill: y + 1.2, head: y + 3.5, bars: [2, 3], frame: BRONZE, courses: i === 2 ? 0.55 : undefined });
    for (const [y0, y1] of [[BASE, 10.2], [10.2, TOP]] as const) {
      face.row(0, face.length, bays, y + y0, y + y1, FIELD, { w: 1.7, sill: y + y0 + 1, head: y + y1 - 1.3, bars: [2, 4], frame: BRONZE, ledge: true, ...(i === 2 && y0 === BASE ? { border: 0.2, hood: 'shelf' as const } : {}) });
    }
    for (let k = 0; k <= bays; k++) face.pilaster(Math.min(face.length - 0.6, Math.max(0.6, (face.length * k) / bays)), y + BASE + 0.3, y + TOP, 0.9, STONE);
  }
  // Mouldings follow the whole outline, porch included.
  const ring: Ring = [f.p(0, 0), f.p(P0, 0), f.p(P0, out), f.p(P1, out), f.p(P1, 0), f.p(L, 0), f.p(L, -D), f.p(corner, -D)];
  sweep(mesh, ring, true, band(y + BASE - 0.15, 0.45, 0.3), STONE);
  sweep(mesh, ring, true, entablature(y + TOP, 2.2, 0.9), STONE);
  const parapet: Ring = [f.p(P1, 0), f.p(L, 0), f.p(L, -D), f.p(corner, -D), f.p(0, 0), f.p(P0, 0)];
  sweep(mesh, parapet, false, [[-0.3, y + 17.7], [-0.3, y + 19.2], [-0.2, y + 19.2], [-0.2, y + 19.45], [-0.75, y + 19.45], [-0.75, y + 17.6]], STONE);
  mesh.floor([f.p(0, 0), f.p(L, 0), f.p(L, -D), f.p(corner, -D)], y + 17.75, paint('#a7a295', 'roof'));

  dome(site, f, y);
  // A smaller dome over the round law library at the back.
  const [bx, bz] = f.p(L / 2 + 1, -40);
  mesh.prism(circle(bx, bz, 7, 20), y + 17.7, y + 21, STONE);
  mesh.turned(bx, bz, [[6.8, y + 21], [6.4, y + 22.6], [5, y + 24.4], [2.6, y + 25.5], [1.2, y + 25.8], [1.2, y + 27], [0, y + 27.6]], 24, COPPER, [14, 3]);
}

/** The green dome: a square base, a ring of columns, the shell and its lantern. */
function dome(site: Site, f: Frame, y: number): void {
  const { mesh, details } = site;
  const [cx, cz] = [59.1, 230.4];
  const [cu, cn] = f.uv([cx, cz]);
  const base = f.rect(cu - 11, cu + 11, cn - 10.5, cn + 10.5);
  mesh.prism(base, y + 17.6, y + 22.6, STONE);
  sweep(mesh, base, true, band(y + 22, 0.7, 0.4), STONE);
  // A plain ring with small square lights.
  const foot = circle(cx, cz, 9.9, 24);
  foot.forEach((a, i) => new Face(site, a, foot[(i + 1) % 24]!).bay(0, 2.58, y + 22.6, y + 26, STONE, i % 2 ? undefined : { w: 0.75, sill: y + 23.9, head: y + 24.8, fill: 'dark' }));
  mesh.floor(foot, y + 26, STONE);
  sweep(mesh, foot, true, band(y + 25.5, 0.55, 0.35), STONE);
  // The drum: niches between sixteen columns.
  const sides = 16;
  const drum = circle(cx, cz, 7.7, sides);
  drum.forEach((a, i) => {
    const face = new Face(site, a, drum[(i + 1) % sides]!);
    face.bay(0, face.length, y + 26, y + 32.4, shade(STONE, 0.86), { w: 1.35, sill: y + 27.3, head: y + 30.7, arch: 'round', bars: [2, 4], frame: BRONZE, border: 0.2 });
    const angle = Math.atan2(a[1] - cz, a[0] - cx);
    column(site, cx + Math.cos(angle) * 8.9, cz + Math.sin(angle) * 8.9, y + 26, 6.4, 'corinthian', 'stone', -angle);
  });
  mesh.floor(circle(cx, cz, 9.6, 32), y + 32.4, CEILING, [], true);
  sweep(mesh, circle(cx, cz, 9.4, 32), true, entablature(y + 32.4, 1.7, 0.75), STONE);
  mesh.floor(circle(cx, cz, 9.5, 32), y + 34.1, STONE);
  mesh.prism(circle(cx, cz, 8.7, 32), y + 34.1, y + 36.2, STONE);
  sweep(mesh, circle(cx, cz, 8.7, 32), true, band(y + 35.9, 0.45, 0.3), STONE);
  const r = 8.6;
  const tall = 8.4;
  const profile = Array.from({ length: 10 }, (_, i): P => {
    const t = (i / 9) * 1.38;
    return [Math.cos(t) * r, y + 36.3 + Math.sin(t) * tall];
  });
  mesh.turned(cx, cz, profile, 40, COPPER_PLAIN);
  // Raised ribs down the shell.
  for (let i = 0; i < 32; i++) {
    const a = ((i + 0.5) / 32) * Math.PI * 2;
    mesh.tube(profile.map(([k, h]): V3 => [cx + Math.cos(a) * (k + 0.03), h + 0.03, cz + Math.sin(a) * (k + 0.03)]), 0.1, 4, shade(COPPER_PLAIN, 0.88));
  }
  const top = profile.at(-1)!;
  mesh.turned(cx, cz, [[top[0] + 0.5, top[1] - 0.1], [top[0] + 0.6, top[1] + 0.4], [1.3, top[1] + 0.5], [1.25, top[1] + 3], [1.75, top[1] + 3.1], [1.75, top[1] + 3.4], [1.4, top[1] + 3.6], [1.2, top[1] + 4.4], [0.6, top[1] + 5], [0.16, top[1] + 5.3], [0.13, top[1] + 6], [0.3, top[1] + 6.25], [0.13, top[1] + 6.5], [0.02, top[1] + 7.6]], 16, COPPER_PLAIN);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    details.turned(cx + Math.cos(a) * 1.55, cz + Math.sin(a) * 1.55, [[0.14, top[1] + 0.5], [0.11, top[1] + 3]], 6, COPPER_PLAIN);
  }
}

/** Justice seated between figures that shrink towards the corners of the pediment. */
function justice(face: Face, m: number, y: number, n: number): void {
  const pale = stone('white');
  face.box(m - 0.75, m + 0.75, y + 0.1, y + 0.9, n - 0.2, n + 0.35, pale, face.work.details);
  figure(face.work, face, m, y + 0.7, n, 3.1, 0, 1, pale);
  // Sword and scales.
  face.box(m + 0.86, m + 0.95, y + 2.6, y + 4.3, n + 0.25, n + 0.32, pale, face.work.details);
  for (const s of [-1, 1]) {
    figure(face.work, face, m + s * 2, y + 0.1, n, 2.7, 1, s, pale);
    figure(face.work, face, m + s * 3.5, y + 0.1, n, 2.35, 0, -s, pale);
    figure(face.work, face, m + s * 4.9, y + 0.1, n, 2.4, 1, s, pale);
    figure(face.work, face, m + s * 6.7, y + 0.1, n, 2.3, 2, s, pale);
    figure(face.work, face, m + s * 9, y + 0.1, n, 1.2, 2, s, pale);
  }
}

export default {
  models: [
    { name: 'Old City Hall', tile: '117_118', build: cityHall },
    { name: 'Old Supreme Court', tile: '117_118', build: supremeCourt },
  ],
  corrections: {
    cbe79fd4: { hide: true, ignoreParts: true, why: 'Old City Hall is modelled by hand' },
    dd13b13b: { hide: true, ignoreParts: true, why: 'The old Supreme Court is modelled by hand' },
  },
} satisfies Landmark;
