/** Things that come back in several places at Shuang Lin: granite walls, open galleries, planted pots, stone pagodas. */
import { Place } from '../../chinese.ts';
import type { Site } from '../../generic.ts';
import type { Mesh, Paint, V3 } from '../../mesh.ts';
import { circle, type P } from '../../shape.ts';
import { paint } from '../kit.ts';
import { chance, grow, standOf, type Trained } from './garden.ts';
import { ORANGE, pitched, side, tier, type Tiles } from './roofs.ts';

export const GRANITE = paint('#989a95');
export const PALE = paint('#b0b0a8');
export const CARVED = paint('#7f8683');
export const BRICK = paint('#a4452f', 'brick');
export const TIMBER = paint('#6e2419');
export const RED = paint('#9c3324');
export const GOLD = paint('#b98d3c');
export const DARK = paint('#2b221d');
export const JADE = paint('#4d7a70');

/** The same place seen from behind: u the other way, v out of the back. */
export const behind = (at: Place): Place => new Place(at.x, at.z, at.y, -at.ux, -at.uz);

/** A flat ring or disc on a wall. */
export function disc(mesh: Mesh, at: Place, u: number, h: number, v: number, radius: number, p: Paint, sides = 16): void {
  const c = mesh.vertex(at.at(u, v, h), [0.5, 0.5], p);
  for (let i = 0; i <= sides; i++) {
    const a = (i / sides) * Math.PI * 2;
    mesh.vertex(at.at(u + Math.cos(a) * radius, v, h + Math.sin(a) * radius), [0.5, 0.5], p);
  }
  for (let i = 1; i <= sides; i++) mesh.triangle(c, c + i, c + i + 1);
}

export function hoop(details: Mesh, at: Place, u: number, h: number, v: number, radius: number, thick: number, p: Paint, sides = 12): void {
  details.tube(Array.from({ length: sides + 1 }, (_, i): V3 => at.at(u + Math.cos((i / sides) * Math.PI * 2) * radius, v, h + Math.sin((i / sides) * Math.PI * 2) * radius)), thick, 3, p);
}

/** The moulding round an arch: up one side, over the top and down the other. */
export function arch(details: Mesh, at: Place, u: number, h0: number, spring: number, v: number, radius: number, thick: number, p: Paint): void {
  const over = Array.from({ length: 7 }, (_, i): V3 => at.at(u - Math.cos((i / 6) * Math.PI) * radius, v, spring + Math.sin((i / 6) * Math.PI) * radius));
  details.tube([at.at(u - radius, v, h0), ...over, at.at(u + radius, v, h0)], thick, 3, p);
}

/** A thin frame, drawn as four flat strips just off the wall. */
export function frame(details: Mesh, at: Place, u0: number, u1: number, h0: number, h1: number, v: number, wide: number, p: Paint): void {
  for (const h of [h0, h1 - wide]) at.patch(details, u0, u1, h, h + wide, v + 0.03, p);
  for (const u of [u0, u1 - wide]) at.patch(details, u, u + wide, h0 + wide, h1 - wide, v + 0.03, p);
}

/** A window with upright stone bars. */
export function barred(site: Site, at: Place, u: number, wide: number, h0: number, h1: number, v: number): void {
  at.patch(site.mesh, u - wide / 2, u + wide / 2, h0, h1, v + 0.02, DARK);
  frame(site.details, at, u - wide / 2 - 0.1, u + wide / 2 + 0.1, h0 - 0.1, h1 + 0.1, v + 0.03, 0.11, PALE);
  const n = Math.round(wide / 0.24);
  for (let i = 1; i < n; i++) at.patch(site.details, u + (i / n - 0.5) * wide - 0.05, u + (i / n - 0.5) * wide + 0.05, h0, h1, v + 0.05, PALE);
}

/** Bracket sets under the eaves: dark red blocks that step outwards, with gilded ends. */
export function brackets(site: Site, at: Place, half: number, v: number, h: number, gap: number, size = 1): void {
  const n = Math.max(1, Math.round((half * 2) / gap));
  for (let i = 0; i <= n; i++) {
    const u = (i / n - 0.5) * half * 2;
    for (const k of [1, 2]) at.box(site.details, u, v + (0.12 + k * 0.2) * size, (0.3 + k * 0.22) * size, 0.24 * size, h + k * 0.17 * size, h + (k * 0.17 + 0.14) * size, k === 1 ? RED : TIMBER);
    at.patch(site.details, u - 0.1 * size, u + 0.1 * size, h + 0.1 * size, h + 0.42 * size, v + 0.69 * size, GOLD);
  }
}

/** A round granite column on a drum. */
export function column(site: Site, at: Place, u: number, v: number, h0: number, h1: number, radius = 0.21, p: Paint = PALE): void {
  at.column(site.mesh, u, v, h0, h1, radius, p, 10);
  const [x, z] = at.p(u, v);
  site.details.turned(x, z, [[radius * 1.5, at.y + h0], [radius * 1.65, at.y + h0 + 0.14], [radius, at.y + h0 + 0.31]], radius < 0.2 ? 6 : 8, GRANITE);
}

/**
 * A gallery: a wall along the back, columns along the front, and a tiled roof.
 * The back wall is granite with barred windows below and red brick above.
 */
export function gallery(site: Site, at: Place, long: number, deep: number, ends: { left?: boolean; right?: boolean } = {}, over = 0.35): void {
  const { mesh, details } = site;
  const [tall, L, D] = [3.35, long / 2, deep / 2];
  const back = behind(at);
  const floor = 0.32;
  at.box(mesh, 0, 0, long, deep, 0, floor, GRANITE, paint('#a8705a', 'brick'));
  at.box(mesh, 0, -D + 0.15, long, 0.3, floor, 1.95, GRANITE);
  at.box(mesh, 0, -D + 0.15, long, 0.26, 1.95, tall, BRICK);
  const bays = Math.max(1, Math.round(long / 3.6));
  for (let i = 0; i < bays; i++) {
    const u = ((i + 0.5) / bays - 0.5) * long;
    barred(site, back, -u, 1.7, 0.95, 1.65, D);
    back.box(details, -u, D + 0.02, 0.24, 0.07, 1.95, tall, PALE, PALE, false);
    for (const h of [2.3, 2.75, 3.15]) back.box(details, -u, D + 0.01, long / bays, 0.05, h, h + 0.06, PALE);
    // The wall seen from inside.
    at.box(mesh, u, -D + 0.33, long / bays - 0.7, 0.05, 1, 2.6, paint('#c9b592'));
    frame(details, at, u - long / bays / 2 + 0.3, u + long / bays / 2 - 0.3, 0.95, 2.65, -D + 0.38, 0.09, TIMBER);
  }
  for (let i = 0; i <= bays; i++) {
    const u = Math.max(-L + 0.25, Math.min(L - 0.25, (i / bays - 0.5) * long));
    column(site, at, u, D - 0.3, floor, tall, 0.17);
    for (const s of [-1, 1]) at.box(details, u + s * 0.35, D - 0.3, 0.5, 0.14, tall - 0.42, tall - 0.12, GOLD);
  }
  at.box(mesh, 0, D - 0.3, long, 0.2, tall - 0.14, tall + 0.12, TIMBER);
  // A low bench wall between the columns.
  at.box(mesh, 0, D - 0.3, long, 0.24, floor, 0.78, PALE);
  if (ends.left) at.box(mesh, -L + 0.12, 0, 0.24, deep, floor, tall, GRANITE);
  if (ends.right) at.box(mesh, L - 0.12, 0, 0.24, deep, floor, tall, GRANITE);
  pitched(site, at.moved(0, 0, tall), L + over, D + 0.85, 1.55, { eaves: 0.12, ridge: 0.2, horn: 0.25, rolls: true });
}

/** A trunk with its branches. The leaves come from the tree layer: see garden.ts. */
function wood({ mesh, details }: Site, foot: V3, tree: Trained, large: boolean): void {
  const { trunk, cushions } = grow(tree, large);
  const bark = paint('#5b4c3d');
  const at = ([x, h, z]: V3): V3 => [foot[0] + x, foot[1] + h, foot[2] + z];
  const thick = (large ? 0.17 : 0.09) * tree.size;
  (large ? mesh : details).tube(trunk.map(at), (t) => thick * (1 - t * 0.7), large ? 6 : 5, bark);
  for (const { from, at: to } of cushions) details.tube([at(from), at(to)], (t) => thick * (0.42 - t * 0.25), 4, bark);
}

/** A small old tree in a stone trough, on a stand. */
export function bonsai(site: Site, at: Place, tree: Trained): void {
  const { mesh, details } = site;
  const { size, seed } = tree;
  const spot = at.moved(tree.u, tree.v);
  const stand = standOf(seed);
  spot.box(mesh, 0, 0, 0.55 * size, 0.42 * size, 0, stand, CARVED);
  spot.box(mesh, 0, 0, 0.95 * size, 0.62 * size, stand, stand + 0.09, GRANITE);
  const [x, z] = spot.p(0, 0);
  const pot = [paint('#33505a'), paint('#6b4a38'), paint('#3a3f3d')][Math.floor(chance(seed, 2) * 3)]!;
  const lip = spot.y + stand + 0.09 + 0.3 * size;
  details.turned(x, z, [[0.24 * size, spot.y + stand + 0.09], [0.4 * size, lip - 0.06], [0.44 * size, lip], [0.36 * size, lip]], 8, pot);
  details.floor(circle(x, z, 0.37 * size, 8), lip - 0.03, paint('#4a4034'));
  wood(site, [x, lip - 0.04, z], tree, false);
}

/** A tall pine or juniper on the lawn, trained into cushions. */
export function cloudTree(site: Site, at: Place, tree: Trained): void {
  const [x, z] = at.p(tree.u, tree.v);
  wood(site, [x, at.y - 0.05, z], tree, true);
}

/** The carved stone pagodas in the forecourt, about eight metres tall. */
export function stonePagoda({ mesh, details }: Site, at: Place, u: number, v: number): void {
  const [x, z] = at.p(u, v);
  const y = at.y;
  const stone = paint('#9f9a8e');
  mesh.prism(circle(x, z, 1.75, 8), y, y + 0.28, stone);
  mesh.prism(circle(x, z, 1.4, 8), y + 0.28, y + 0.55, stone);
  const shaft: [number, number][] = [
    [1.05, 0.55], [1.05, 0.8], [0.78, 0.95], [0.78, 1.35], [0.98, 1.5], [0.98, 1.66], [0.64, 1.78], [0.64, 2.2], [0.88, 2.32], [0.88, 2.48], [0.6, 2.58], [0.72, 2.8], [0.72, 2.95], [0.5, 3.02], [0.5, 4.75], [0.62, 4.85],
  ];
  mesh.turned(x, z, shaft.map(([r, h]) => [r, y + h]), 8, stone);
  let [r, h] = [0.8, 4.85];
  for (let i = 0; i < 6; i++) {
    mesh.turned(x, z, [[r * 0.72, y + h], [r, y + h + 0.1], [r * 0.95, y + h + 0.18], [r * 0.55, y + h + 0.3], [r * 0.55, y + h + 0.5]], 8, stone);
    // The turned-up corners of each little roof.
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      details.tube([[x + Math.cos(a) * r * 0.8, y + h + 0.16, z - Math.sin(a) * r * 0.8], [x + Math.cos(a) * r * 1.12, y + h + 0.27, z - Math.sin(a) * r * 1.12]], 0.05, 3, stone);
    }
    h += 0.5;
    r *= 0.9;
  }
  mesh.turned(x, z, [[0.3, y + h], [0.36, y + h + 0.15], [0.14, y + h + 0.32], [0.22, y + h + 0.5], [0.05, y + h + 0.75], [0, y + h + 0.8]], 8, stone);
  for (let k = 0; k < 8; k++) {
    const a = ((k + 0.5) / 8) * Math.PI * 2;
    const spot = new Place(x + Math.cos(a) * 0.74, z - Math.sin(a) * 0.74, y, Math.sin(a), Math.cos(a));
    spot.box(details, 0, 0, 0.36, 0.06, 1.02, 1.3, CARVED);
  }
}

/** A stone lantern: a post, a light box with windows and a small roof. */
export function stoneLantern({ mesh, details }: Site, at: Place, u: number, v: number, size: number): void {
  const [x, z] = at.p(u, v);
  const y = at.y;
  mesh.turned(x, z, [[0.36, 0], [0.36, 0.14], [0.17, 0.24], [0.17, 0.55], [0.34, 0.66], [0.34, 0.74]].map(([r, h]) => [r! * size, y + h! * size]), 6, CARVED);
  mesh.prism(circle(x, z, 0.25 * size, 6), y + 0.74 * size, y + 1.08 * size, paint('#8f9691'));
  details.prism(circle(x, z, 0.255 * size, 6), y + 0.82 * size, y + 1 * size, paint('#d8c48c', 'plain', 'lamp'));
  mesh.turned(x, z, [[0.48, 1.05], [0.46, 1.12], [0.16, 1.3], [0.09, 1.34], [0.12, 1.42], [0, 1.54]].map(([r, h]) => [r! * size, y + h! * size]), 6, CARVED);
}

/** One of the round, banded stone pillars before the gate, with a small roof on top. */
export function pillar({ mesh }: Site, at: Place, u: number, v: number): void {
  const [x, z] = at.p(u, v);
  const y = at.y;
  const [grey, rose] = [paint('#8d8f88'), paint('#b08d7c')];
  mesh.turned(x, z, [[0.75, y], [0.75, y + 0.3], [0.55, y + 0.4], [0.55, y + 0.75], [0.68, y + 0.85], [0.68, y + 1]], 8, grey);
  for (let i = 0; i < 5; i++) mesh.turned(x, z, [[0.4, y + 1 + i * 0.38], [0.52, y + 1.08 + i * 0.38], [0.52, y + 1.28 + i * 0.38], [0.4, y + 1.38 + i * 0.38]], 10, i % 2 ? grey : rose);
  mesh.turned(x, z, [[0.4, y + 2.9], [0.85, y + 2.95], [0.8, y + 3.05], [0.3, y + 3.3], [0.3, y + 3.45], [0.12, y + 3.6], [0.16, y + 3.75], [0, y + 3.95]], 8, grey);
}

/** A granite balustrade through a line of points. */
export function balustrade({ mesh, details }: Site, y: number, line: [number, number][], p: Paint = paint('#8c938d')): void {
  for (let i = 0; i + 1 < line.length; i++) {
    const [a, b] = [line[i]!, line[i + 1]!];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (length < 0.2) continue;
    const at = new Place((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, y, b[0] - a[0], b[1] - a[1]);
    at.box(mesh, 0, 0, length, 0.2, 0, 0.18, p);
    at.box(mesh, 0, 0, length, 0.1, 0.18, 0.62, p);
    at.box(mesh, 0, 0, length, 0.16, 0.82, 0.96, p, p, true);
    const n = Math.max(1, Math.round(length / 1.7));
    for (let k = 0; k <= n; k++) {
      const u = (k / n - 0.5) * length;
      at.box(mesh, u, 0, 0.2, 0.2, 0, 1.12, p);
      const [x, z] = at.p(u, 0);
      details.turned(x, z, [[0.07, y + 1.12], [0.12, y + 1.2], [0.1, y + 1.32], [0, y + 1.4]], 6, p);
      if (k < n) for (const d of [0.3, 0.7]) at.box(details, u + (d * length) / n, 0, 0.12, 0.1, 0.62, 0.82, p, p, false);
    }
  }
}

export interface House {
  wall?: string;
  /** Storeys, for the rows of windows. */
  storeys?: number;
  sweep?: number;
  /** Leaves out the windows on the back or at the ends, where something else stands against them. */
  noBack?: boolean;
  noEnds?: boolean;
}

/** One of the plainer halls at the sides and the back: cream walls, dark shutters and a gabled roof along u. */
export function house(site: Site, at: Place, long: number, deep: number, tall: number, rise: number, { wall = '#cbb68a', storeys = 1, sweep = 0.6, noBack, noEnds }: House = {}): void {
  const { mesh, details } = site;
  const [w, foot, shutter] = [paint(wall), paint('#8f9089'), paint('#5a2a20')];
  at.box(mesh, 0, 0, long + 0.12, deep + 0.12, 0, 0.9, foot);
  at.box(mesh, 0, 0, long, deep, 0.9, tall + 0.2, w);
  const faces: [Place, number, number][] = [[at, long, deep / 2]];
  if (!noBack) faces.push([behind(at), long, deep / 2]);
  if (!noEnds) faces.push([at.turned(), deep, long / 2], [behind(at.turned()), deep, long / 2]);
  for (const [i, [face, wide, v]] of faces.entries()) {
    const n = Math.max(1, Math.round(wide / 3.4));
    const storey = tall / storeys;
    for (let f = 0; f < storeys; f++) for (let k = 0; k < n; k++) {
      const u = ((k + 0.5) / n - 0.5) * wide;
      const door = f === 0 && i === 0 && k % 3 === 1;
      const [h0, h1, half] = [f * storey + (door ? 0.12 : 1.2), f * storey + Math.min(storey - 0.75, 2.75), door ? 0.85 : 0.65];
      face.patch(mesh, u - half, u + half, h0, h1, v + 0.075, door ? paint('#6b2219') : paint('#3b2f29'));
      frame(details, face, u - half - 0.12, u + half + 0.12, h0 - 0.1, h1 + 0.12, v + 0.09, 0.12, PALE);
      for (let q = 1; q < 6; q++) if (!door) face.patch(details, u - half, u + half, h0 + ((h1 - h0) * q) / 6 - 0.06, h0 + ((h1 - h0) * q) / 6 + 0.02, v + 0.095, shutter);
      face.patch(details, u - 0.02, u + 0.02, h0, h1, v + 0.11, foot);
    }
    if (storeys > 1) face.box(mesh, 0, v, wide + 0.1, 0.14, storey - 0.12, storey + 0.12, paint('#8a4331'));
  }
  pitched(site, at.moved(0, 0, tall), long / 2 + 0.3, deep / 2 + 0.9, rise, { eaves: sweep * 0.4, ridge: sweep, horn: 0.55 });
  for (const face of [at, behind(at)]) face.box(details, 0, deep / 2 + 0.3, long, 0.12, tall - 0.3, tall - 0.12, TIMBER, TIMBER, true);
}

/** Bell tower or drum tower: a white stone room under three red-timbered roofs with steep corners. */
export function tower(site: Site, at: Place): void {
  const { mesh, details } = site;
  at.box(mesh, 0, 0, 9, 9, 0, 0.4, GRANITE);
  at.box(mesh, 0, 0, 5.8, 5.8, 0.4, 4.5, paint('#c2beb2'));
  const faces = [at, at.turned(), behind(at), behind(at.turned())];
  for (const [i, face] of faces.entries()) {
    for (const u of [-3.7, -1.5, 1.5]) column(site, face, u, 3.7, 0.4, 4.4, 0.17);
    face.box(mesh, 0, 3.7, 7.7, 0.26, 4, 4.4, TIMBER, TIMBER, true);
    frame(details, face, -2.8, -1.1, 0.7, 4, 2.92, 0.1, CARVED);
    frame(details, face, 1.1, 2.8, 0.7, 4, 2.92, 0.1, CARVED);
    // A red arched door in front, round windows at the sides.
    if (i === 0) {
      face.patch(mesh, -0.75, 0.75, 0.42, 2.3, 2.93, paint('#a3271d'));
      disc(mesh, face, 0, 2.3, 2.925, 0.75, DARK);
      arch(details, face, 0, 0.42, 2.3, 2.95, 0.8, 0.08, CARVED);
      face.patch(details, -0.02, 0.02, 0.42, 2.3, 2.95, DARK);
    } else {
      disc(mesh, face, 0, 2.4, 2.92, 0.8, DARK);
      hoop(details, face, 0, 2.4, 2.94, 0.85, 0.1, CARVED);
    }
    brackets(site, face, 3.4, 3.75, 3.9, 1.3, 0.8);
  }
  tier(site, at.moved(0, 0, 4.4), [5, 5], [2.9, 2.9], 1.45, 1.15, { rolls: true });
  for (const [low, high, half, out, inner] of [[5.7, 7.7, 2.75, 4, 2.25], [8.7, 10.3, 2.1, 3.25, 1.7]] as const) {
    at.box(mesh, 0, 0, half * 2, half * 2, low - 0.3, high + 0.3, paint('#4a1f18'));
    for (const face of faces) {
      // An open gallery with a red railing.
      for (const u of [-half, -half / 3, half / 3]) face.box(mesh, u, half + 0.2, 0.2, 0.2, low, high, RED, RED, false);
      for (const h of [low + 0.45, low + 0.75]) face.box(details, 0, half + 0.22, half * 2, 0.08, h, h + 0.07, RED);
      for (let k = 0; k < 12; k++) face.box(details, (k / 11 - 0.5) * half * 2, half + 0.22, 0.05, 0.05, low + 0.1, low + 0.75, RED, RED, false);
      for (const u of [-0.5, 0.5]) face.patch(details, u * half - half * 0.32, u * half + half * 0.32, low + 0.2, high - 0.4, half + 0.02, paint('#8a6a32'));
      brackets(site, face, half - 0.1, half + 0.1, high - 0.45, 0.9, 0.75);
    }
    tier(site, at.moved(0, 0, high), [out, out], [inner, inner], out > 3.5 ? 1.2 : 0.75, 1.15, { rolls: true });
  }
  pitched(site, at.moved(0, 0, 11), 1.75, 1.7, 0.85, { eaves: 0, ridge: 0.3, horn: 0.5, rolls: true });
}

const SLATE: Tiles = { ...ORANGE, tiles: '#565a58', ridge: '#7d817d', under: '#777a76', edge: '#5b5f5d' };
const STONE = paint('#777a76');

/** The Dragon Light pagoda: seven storeys of grey granite with eight sides. */
export function dragonLight(site: Site, at: Place): void {
  const { mesh, details } = site;
  const [x, z, y] = [at.x, at.z, at.y];
  const turn = Math.atan2(at.uz, at.ux);
  const eight = (r: number): P[] => {
    const ring = Array.from({ length: 8 }, (_, i): P => [x + Math.cos(turn + ((i + 0.5) * Math.PI) / 4) * r, z + Math.sin(turn + ((i + 0.5) * Math.PI) / 4) * r]);
    return ring.reverse();
  };
  const band = (r0: number, h0: number, r1: number, h1: number, p: Paint = STONE): void => mesh.loft(eight(r0), y + h0, eight(r1), y + h1, p);
  const PANEL = paint('#838580');
  // The foot, in steps like a lotus throne.
  for (const [r, h0, h1] of [[7, 0, 0.35], [6.5, 0.35, 0.7], [6, 0.7, 1.05]] as const) mesh.prism(eight(r), y + h0, y + h1, STONE);
  band(5.7, 1.05, 5.9, 1.3); band(5.9, 1.3, 5.3, 1.6, PANEL); band(5.3, 1.6, 5.3, 2, PANEL); band(5.3, 2, 5.7, 2.25); band(5.7, 2.25, 5.7, 2.45);
  mesh.floor(eight(5.7), y + 2.45, STONE);
  band(4.9, 2.45, 4.7, 2.7); band(4.7, 2.7, 4.7, 3.2, CARVED); band(4.7, 3.2, 4.9, 3.4);
  mesh.floor(eight(4.9), y + 3.4, STONE);

  /** Faces of one storey, as places in the middle of each wall. */
  const walls = (r: number): Place[] => eight(r).map((a, i, ring) => {
    const b = ring[(i + 1) % 8]!;
    return new Place((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, y, b[0] - a[0], b[1] - a[1]);
  });
  const niche = (face: Place, u: number, h: number, wide: number, tall: number, p: Paint): void => {
    face.patch(mesh, u - wide / 2, u + wide / 2, h, h + tall - wide / 2, 0.03, p);
    disc(mesh, face, u, h + tall - wide / 2, 0.028, wide / 2, p, 12);
    arch(details, face, u, h, h + tall - wide / 2, 0.04, wide / 2, 0.05, STONE);
  };
  const roof = (r: number, out: number, head: number, h: number, rise: number, sweep: number): void => {
    // Smooth stone coves carry the eaves.
    band(r, h - (out - r) * 0.75, r + (out - r) * 0.35, h - (out - r) * 0.5, PANEL);
    band(r + (out - r) * 0.35, h - (out - r) * 0.5, r + (out - r) * 0.5, h - (out - r) * 0.42, STONE);
    band(r + (out - r) * 0.5, h - (out - r) * 0.42, out - 0.25, h - 0.12, PANEL);
    const [eaves, top] = [eight(out), eight(head)];
    eaves.forEach((a, i) => {
      const j = (i + 1) % 8;
      side(site, [a, eaves[j]!], [top[i]!, top[j]!], y + h, rise, sweep, SLATE, true);
      const [dx, dz] = [(a[0] - x) / out, (a[1] - z) / out];
      const tip = (k: number, up: number): V3 => [x + dx * k, y + h + up, z + dz * k];
      mesh.tube([tip(head, rise + 0.08), tip((head + out) / 2, rise * 0.45 + sweep * 0.25 + 0.08), tip(out, sweep + 0.1), tip(out + 0.35, sweep + 0.4)], (t) => 0.13 - t * 0.05, 5, paint(SLATE.ridge));
      // A small bell under each corner.
      details.turned(x + dx * (out - 0.05), z + dz * (out - 0.05), [[0.11, y + h + sweep - 0.62], [0.08, y + h + sweep - 0.42], [0.03, y + h + sweep - 0.36], [0.012, y + h + sweep - 0.1]], 6, paint('#4b4a42'));
    });
  };

  // The ground storey, with rows of small niches and one tall one on every other side.
  band(4.2, 3.4, 4.2, 6.9, PANEL);
  walls(4.2).forEach((face, i) => {
    for (const s of [-1, 1]) face.column(mesh, s * 1.55, 0.05, 3.4, 6.6, 0.2, CARVED, 8);
    if (i % 2 === 0) niche(face, 0, 3.7, 0.9, 1.75, paint('#6b5228'));
    for (const h of [3.75, 4.75, 5.7]) for (const u of i % 2 === 0 ? [-0.95, 0.95] : [-0.95, -0.32, 0.32, 0.95]) niche(face, u, h, 0.36, 0.62, paint('#77766f'));
  });
  roof(4.2, 6.1, 3.7, 7.7, 1.1, 0.4);
  for (let i = 0; i < 6; i++) {
    const h = 8.6 + i * 3;
    const r = 3.55 - i * 0.17;
    // A stone balustrade, then the wall behind it.
    band(r + 0.55, h - 0.1, r + 0.55, h + 0.62, STONE);
    band(r + 0.42, h + 0.62, r + 0.42, h - 0.1, STONE);
    mesh.floor(eight(r + 0.55), y + h, STONE);
    band(r, h, r, h + 2.1, PANEL);
    walls(r).forEach((face, k) => {
      const w = r * 0.383;
      for (const s of [-1, 1]) face.column(mesh, s * w, 0.02, h, h + 1.9, 0.13, STONE, 6);
      if ((k + i) % 2 === 0) niche(face, 0, h + 0.1, 0.8, 1.6, paint('#2f302d'));
      else frame(details, face, -w * 0.6, w * 0.6, h + 0.75, h + 1.7, 0.03, 0.08, STONE);
    });
    const last = i === 5;
    roof(r, r + 1.25, last ? 0.5 : r - 0.35, h + 2.35, last ? 2 : 0.6, 0.35);
  }
  const top = 8.6 + 15 + 2.35 + 2;
  mesh.turned(x, z, [[0.7, top - 0.15], [0.75, top + 0.15], [0.35, top + 0.35], [0.62, top + 0.8], [0.62, top + 1.05], [0.25, top + 1.4], [0.42, top + 1.7], [0.36, top + 1.95], [0.06, top + 2.3], [0, top + 2.9]].map(([r, h]) => [r!, y + h!]), 10, paint('#b08a3c', 'gold'));
}

/** One of the two arches over the drive: four stone posts and three roofs. The drive runs along v. */
export function archway(site: Site, at: Place): void {
  const { mesh, details } = site;
  for (const face of [at, behind(at)]) {
    face.box(mesh, 0, 0.18, 6, 0.12, 4.05, 5.15, RED, RED, true);
    face.box(mesh, 0, 0.27, 4.4, 0.08, 4.2, 5, paint('#28333f'));
    frame(details, face, -2.25, 2.25, 4.15, 5.05, 0.32, 0.09, GOLD);
    for (const u of [-2.1, -1.05, 0, 1.05, 2.1]) face.box(details, u, 0.26, 0.7, 0.1, 5.3, 5.6, GOLD);
    brackets(site, face, 3, 0.1, 5.5, 0.75, 0.95);
    for (const s of [-1, 1]) {
      brackets(site, face.moved(s * 4.35, 0), 1, 0.1, 4, 0.7, 0.8);
      face.box(details, s * 2.35, 0.1, 0.7, 0.2, 3.75, 4.05, GOLD);
      face.box(details, s * 4.3, 0.2, 1.6, 0.08, 3.6, 3.85, GOLD);
    }
  }
  for (const s of [-1, 1]) for (const [u, tall] of [[3, 5.6], [5.4, 4.2]] as const) {
    const post = at.moved(s * u, 0);
    post.box(mesh, 0, 0, 0.95, 1.5, 0, 0.35, CARVED);
    post.box(mesh, 0, 0, 0.75, 1.15, 0.35, 0.95, GRANITE);
    post.box(mesh, 0, 0, 0.46, 0.46, 0.95, tall, PALE);
    // Drum stones brace the foot on both sides.
    for (const face of [post.turned(), behind(post.turned())]) {
      disc(details, face, 0.45, 1.2, 0.2, 0.32, GRANITE);
      disc(details, face, -0.45, 1.2, 0.2, 0.32, GRANITE);
    }
  }
  at.box(mesh, 0, 0, 6.2, 0.3, 5.15, 5.8, TIMBER, TIMBER, true);
  for (const s of [-1, 1]) {
    at.box(mesh, s * 4.2, 0, 2.6, 0.3, 3.55, 4.3, TIMBER, TIMBER, true);
    const roof = at.moved(s * 4.55, 0, 4.4);
    tier(site, roof, [2.1, 1.7], [1.5, 0.75], 0.5, 0.45, { rolls: true, scrolls: 0.55 });
    pitched(site, roof.moved(0, 0, 0.48), 1.5, 0.8, 0.4, { eaves: 0, ridge: 0.2, horn: 0.45, rolls: true });
  }
  const top = at.moved(0, 0, 6.15);
  tier(site, top, [4.3, 2.2], [3.1, 0.95], 0.75, 0.75, { rolls: true, scrolls: 0.8 });
  pitched(site, top.moved(0, 0, 0.72), 3.1, 1, 0.55, { eaves: 0, ridge: 0.3, horn: 0.85, rolls: true });
}

/** The carved granite wall south of the pond, with a tiled roof that is higher in the middle. */
export function screenWall(site: Site, at: Place): void {
  const { mesh, details } = site;
  for (const [u, long, tall] of [[0, 11, 5.6], [-7.45, 3.9, 4.2], [7.45, 3.9, 4.2]] as const) {
    const part = at.moved(u, 0);
    part.box(mesh, 0, 0, long + 0.2, 1.2, 0, 0.7, STONE);
    part.box(mesh, 0, 0, long, 0.8, 0.7, tall, PALE);
    part.box(mesh, 0, 0, long + 0.1, 1.05, tall - 0.35, tall, CARVED, CARVED, true);
    pitched(site, part.moved(0, 0, tall), long / 2 + (u ? 0.3 : 0.7), 1.1, 0.7, { eaves: 0.15, ridge: u ? 0.1 : 0.3, horn: u ? 0.2 : 1.3, rolls: true }, { ...ORANGE, ridge: '#8b8f8a', band: '#4f5755' });
    for (const face of [part, behind(part)]) {
      face.box(details, 0, 0.42, long - 0.4, 0.06, tall - 1.35, tall - 1.15, CARVED);
      face.box(details, 0, 0.42, long - 0.4, 0.06, 0.95, 1.2, STONE);
      if (u) {
        frame(details, face, -1.5, 1.5, 1.4, tall - 1.5, 0.42, 0.1, STONE);
        continue;
      }
      // A long panel with cut corners, and a knot of carved scrolls in the middle.
      const [a, b, c] = [4.6, 1.45, tall - 1.55];
      details.tube([[-a + 0.8, b], [a - 0.8, b], [a, b + 0.8], [a, c - 0.8], [a - 0.8, c], [-a + 0.8, c], [-a, c - 0.8], [-a, b + 0.8], [-a + 0.8, b]].map(([p, h]): V3 => face.at(p!, 0.42, h!)), 0.07, 4, CARVED);
      const m = (b + c) / 2;
      for (let q = 0; q < 16; q++) {
        const t = (q / 16) * Math.PI * 2;
        const k = 0.8 + 0.2 * Math.abs(Math.cos(t * 2));
        hoop(details, face, Math.cos(t) * 1.15 * k, m + Math.sin(t) * 0.75 * k, 0.42, 0.17, 0.035, STONE, 7);
        if (q % 2 === 0) hoop(details, face, Math.cos(t) * 0.55, m + Math.sin(t) * 0.36, 0.42, 0.2, 0.035, STONE, 7);
      }
      for (const p of [-5.2, -1.9, 1.9, 5.2]) for (let k = 0; k < 3; k++) face.box(details, p, 0.48 + k * 0.06, 0.26 + k * 0.08, 0.16, tall - 1.2 + k * 0.28, tall - 0.95 + k * 0.28, CARVED);
    }
  }
}

/** The wall round the grounds, with a cap of orange tiles. */
export function boundary({ mesh, details }: Site, y: number, line: P[]): void {
  const [cream, cap] = [paint('#c4b591'), paint(ORANGE.tiles, 'tiles')];
  for (let i = 0; i + 1 < line.length; i++) {
    const [a, b] = [line[i]!, line[i + 1]!];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const at = new Place((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, y, b[0] - a[0], b[1] - a[1]);
    at.box(mesh, 0, 0, length, 0.34, 0, 0.5, STONE);
    at.box(mesh, 0, 0, length, 0.26, 0.5, 2.1, cream);
    for (const face of [at, behind(at)]) mesh.panel(face.at(-length / 2, 0.42, 2.02), face.at(length / 2, 0.42, 2.02), face.at(length / 2, 0, 2.36), face.at(-length / 2, 0, 2.36), cap);
    at.box(mesh, 0, 0, length, 0.8, 1.98, 2.03, paint(ORANGE.edge), undefined, true);
    const n = Math.max(1, Math.round(length / 4));
    for (let k = 0; k <= n; k++) at.box(mesh, (k / n - 0.5) * length, 0, 0.42, 0.42, 0, 2.2, STONE);
    for (let k = 0; k < n; k++) for (const face of [at, behind(at)]) frame(details, face, ((k + 0.12) / n - 0.5) * length, ((k + 0.88) / n - 0.5) * length, 0.7, 1.8, 0.14, 0.07, PALE);
  }
}
