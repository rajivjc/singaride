/**
 * The ground floors along the big roads: lobbies, shops, showcases and planted or
 * stone walls, with canopies, columns and signs in front. Lontong owns this file.
 *
 * Lobbies and shops come from tools/shopfronts. This file decides where each goes and
 * draws what stands around them. A wall is cut into parts of 4 to 30 m, so that no two
 * buildings show the same row, and every part gets the canopy that suits it.
 */
import { facade } from '../../src/modules/buildings/facades.ts';
import { backCell, roomId, type RoomName } from '../../src/modules/shopfronts/atlas.ts';
import { dice, houseName, lobby, nameBoard, nameLength, quarterAt, shopRow, type House } from '../shopfronts/kit.ts';
import { Frame, art, type Coat } from '../shopfronts/mesh.ts';
import { nearestOn, type Block, type City, type Street } from './city.ts';
import { streetsThrough, type Edge, type Site } from './generic.ts';
import { pick } from './look.ts';
import type { Paint } from './mesh.ts';
import type { P } from './shape.ts';

/** Only these roads for now. Each front costs time on the graphics card. */
const ROADS = new Set(['Orchard Road', 'Shenton Way', 'Raffles Avenue', 'New Bridge Road', 'Robinson Road', 'Victoria Street']);
/** Buildings that people ride right beside, away from those roads. The first eight characters of their ids. */
const ALSO = new Set(['30a5c2d0']); // Singapore Land Tower, on Raffles Place
/** How far a wall may stand back from the kerb and still count as facing the road, in metres. */
const REACH = 32;
/** Shorter walls than this get glass and nothing else. Curved fronts are made of them. */
const SHORT = 5;
/** How far from a big road the walls on side streets are finished too, from the middle of the road to the middle of the wall. */
const CORNER = 60;
/** From the floor to the underside of the beam over a shop. */
const SHOP = 3.25;
/** The beam over a shop, where its name goes. */
const BEAM = 0.85;

const STEEL: Coat = { colour: '#a9aeaf', finish: 'metal' };
const DARK: Coat = { colour: '#383c3e', finish: 'metal' };
const LAMP: Coat = { colour: '#fff0cf', glow: 9 };
const STONES = ['#a89f90', '#7b7873', '#c0b59f', '#8f8172', '#64676a', '#b8b3a8'];
const FEATURES = ['#8a5f3f', '#5d6b66', '#a3825a', '#6b4a3c', '#4f5d68', '#93765a'];

type Part = 'lobby' | 'shops' | 'showcase' | 'green' | 'stone' | 'posters';
interface Piece {
  kind: Part;
  from: number;
  to: number;
  /** The lobby that bears the building's name. */
  main?: boolean;
}

/** The look that all parts of one building share. */
interface Style {
  key: string;
  name: House['name'];
  roll: (n: number) => number;
  mall: boolean;
  canopy: 'slab' | 'glass' | 'timber' | 'wing' | 'portal';
  metal: Coat;
  stone: Coat;
  feature: Coat;
}

/** One stretch of wall, and all that is needed to draw on it. */
interface Stretch {
  site: Site;
  style: Style;
  edge: Edge;
  /** Seen from the street, left to right. The first is drawn from afar, the second only near the rider. */
  far: Frame;
  near: Frame;
  /** Heights above the sea: the lowest ground along it, its floor, and where the upper floors begin. */
  ground: number;
  floor: number;
  top: number;
  key: string;
}

const world = ({ dx, dz }: Site, x: number, z: number): P => [x - dx, z - dz];

/** The middle of a wall, a metre out. */
const outside = (edge: Edge): P => [(edge.a[0] + edge.b[0]) / 2 + edge.nx, (edge.a[1] + edge.b[1]) / 2 + edge.nz];

/** Whether a wall looks out on a road that `wanted` accepts. */
function faces(edge: Edge, city: City, wanted: (road: Street) => boolean): boolean {
  const [x, z] = outside(edge);
  // The short walls of a zigzag front look past the road, but are part of it.
  const straight = edge.length < SHORT ? 0.15 : 0.6;
  return city.streetsNear(x, z, REACH + 14).some((s) => {
    if (s.kind !== 'road' || s.level !== 0 || !wanted(s)) return false;
    const q = nearestOn(s, x, z);
    return q.distance - s.width / 2 < REACH && (q.x - x) * edge.nx + (q.z - z) * edge.nz > q.distance * straight;
  });
}

const big = (road: Street): boolean => ROADS.has(road.name ?? '');

/** The walls to finish: those along a big road, and round the corner as far as riders on it can see. */
function fronting(block: Block, edges: Edge[], city: City): Edge[] {
  // No room for more detail in Chinatown yet.
  const open = edges.filter((e) => e.hidden === -Infinity && e.length >= 1 && quarterAt(...outside(e)) !== 'chinatown');
  if (ALSO.has(block.feature.id.slice(0, 8))) return open;
  const main = open.filter((e) => faces(e, city, big));
  if (!main.length) return [];
  const round = open.filter((e) => {
    const [x, z] = outside(e);
    return !main.includes(e) && faces(e, city, (s) => s.class !== 'service')
      && city.streetsNear(x, z, CORNER + 14).some((s) => s.level === 0 && big(s) && nearestOn(s, x, z).distance < CORNER);
  });
  const longest = (a: Edge, b: Edge): number => b.length - a.length;
  // The longest walls first, because the named ways in go there.
  const found = [...main.sort(longest), ...round.sort(longest)];
  // A curve or zigzag of short walls is finished to its end, however far that is.
  const touch = (p: P, q: P): boolean => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.05;
  for (const e of found) {
    if (e.length >= SHORT) continue;
    found.push(...open.filter((o) => o.length < SHORT && !found.includes(o) && (touch(o.a, e.b) || touch(o.b, e.a))));
  }
  return found;
}

/** The parts of a wall that can be built on: no driveway through it, no other building against it, no water in front. */
function stretches(block: Block, edge: Edge, city: City): [number, number][] {
  const steps = Math.max(4, Math.ceil(edge.length));
  const through = streetsThrough(block, city);
  const found: [number, number][] = [];
  for (let i = 0; i < steps; i++) {
    const t = ((i + 0.5) / steps) * edge.length;
    const [x, z] = [edge.a[0] + edge.nz * t, edge.a[1] - edge.nx * t];
    const [ox, oz] = [x + edge.nx, z + edge.nz];
    const y = city.groundAt(ox, oz);
    const clear = Math.abs(y - block.ground) < 0.9 && !city.over(ox, oz, block).some((b) => b.bottom < y + 6)
      && !city.streetsNear(x, z, 12).some((s) => {
        // A raised walkway that comes out of the wall just above the front needs its way kept free.
        if (s.level > 0) {
          const q = nearestOn(s, x, z);
          return q.distance < s.width / 2 + 0.6 && q.y > block.ground + 2 && q.y < block.ground + 7;
        }
        if (s.level !== 0) return false;
        // A path along the wall is fine. One that goes into the building, here or further on, has cut a hole in the wall.
        const q = nearestOn(s, x, z);
        return q.distance < s.width / 2 + 0.6 && (through.includes(s) || (q.x - x) * edge.nx + (q.z - z) * edge.nz < 0.4);
      });
    if (!clear) continue;
    const last = found.at(-1);
    const [from, to] = [(i / steps) * edge.length, ((i + 1) / steps) * edge.length];
    if (last && from - last[1] < 0.01) last[1] = to;
    else found.push([from, to]);
  }
  return found.filter(([from, to]) => to - from > Math.min(SHORT, edge.length * 0.99));
}

/** What goes where along a wall. The way in is never in the corner of a long one. */
export function plan(length: number, { mall, roll }: Pick<Style, 'mall' | 'roll'>, n: number): Piece[] {
  const r = (k: number): number => roll(100 + n * 40 + k);
  if (length < 9) return [{ kind: mall ? 'shops' : 'lobby', from: 0, to: length, main: true }];
  const wide = Math.min(length, Math.max(9, Math.min(mall ? 16 : 28, length * (mall ? 0.22 : 0.4))));
  // What is left over on a side must have room for something.
  let from = (length - wide) * pick([0.34, 0.5, 0.64], Math.floor(r(0) * 3));
  if (from < 4.5) from = 0;
  const to = length - from - wide < 4.5 ? length : from + wide;
  const pieces: Piece[] = [{ kind: 'lobby', from, to, main: true }];
  const order: [Part, number][] = mall
    ? [['shops', 22], ['showcase', 9], ['shops', 17], ['posters', 5], ['showcase', 12]]
    : [['stone', 5], ['shops', 17], ['green', 7], ['showcase', 10], ['posters', 5], ['lobby', 20], ['green', 6], ['shops', 11]];
  let k = Math.floor(r(1) * order.length);
  for (const [start, end, way] of [[from, 0, -1], [to, length, 1]] as const) {
    let at = start;
    while (Math.abs(end - at) > 0.01) {
      const [kind, want] = order[k++ % order.length]!;
      const left = Math.abs(end - at);
      const size = left - want < 4.5 ? left : want;
      // A narrow part that has to fill a wide gap becomes shops.
      const fits = size > want * 1.7 && kind !== 'shops' ? 'shops' : kind;
      const next = at + way * size;
      pieces.push({ kind: fits, from: Math.min(at, next), to: Math.max(at, next) });
      at = next;
    }
  }
  return pieces.sort((a, b) => a.from - b.from);
}

/** How far something may reach out over the pavement before it is over a road or in another building. */
function room(s: Stretch, from: number, to: number, most: number): number {
  const { site, far } = s;
  let out = most;
  for (const t of [from + 0.3, (from + to) / 2, to - 0.3]) {
    for (let o = 0.6; o <= out; o += 0.4) {
      const [x, , z] = far.at(t, o, 0);
      const [wx, wz] = world(site, x, z);
      const y = site.city.groundAt(wx, wz);
      const taken = y < s.ground - 0.7 || site.city.over(wx, wz).some((b) => b.bottom < s.top && !(o < 0.7 && b.top > s.top))
        || site.city.streetsNear(wx, wz, 14).some((st) => st.level === 0 && st.kind === 'road' && nearestOn(st, wx, wz).distance < st.width / 2 + 0.7);
      if (taken) out = Math.min(out, o - 0.6);
    }
  }
  return out;
}

/** Whether something may stand on the ground here without being in the way of people on foot or on bikes. */
function standing(s: Stretch, t: number, o: number, radius: number): number | null {
  const [x, , z] = s.far.at(t, o, 0);
  const [wx, wz] = world(s.site, x, z);
  if (s.site.city.streetsNear(wx, wz, 14).some((st) => st.level === 0 && nearestOn(st, wx, wz).distance < st.width / 2 + radius + 0.4)) return null;
  return s.site.city.pavingAt(wx, wz);
}

/** Stops the bike, and keeps trees out. Heights are above the sea. */
function solid({ far, site }: Stretch, from: number, to: number, o0: number, o1: number, bottom: number, top: number): void {
  const corners: [number, number][] = [[from, o0], [to, o0], [to, o1], [from, o1]];
  site.blockers.rings.push({ points: corners.map(([t, o]): P => { const [x, , z] = far.at(t, o, 0); return [x, z]; }), bottom, top });
}

function column(s: Stretch, t: number, o: number, radius: number, top: number, coat: Coat): void {
  const y = standing(s, t, o, radius);
  if (y === null) return;
  const [x, , z] = s.far.at(t, o, 0);
  s.far.mesh.turned(x, z, [[radius, y - 0.2], [radius, top]], 10, coat);
  s.near.mesh.turned(x, z, [[radius + 0.05, y - 0.05], [radius + 0.05, y + 0.16], [radius, y + 0.17]], 10, DARK);
  s.site.blockers.circles.push([x, z, radius, y - 0.5, top]);
}

/** A roof over the pavement, `deep` metres out, with its underside at `y`. */
function canopy(s: Stretch, from: number, to: number, deep: number, y: number, props: boolean): void {
  const { style, far, near, site } = s;
  const long = to - from;
  const paint = (colour: string): Paint => ({ facade: 'plain', colour });
  // Its solid part belongs to the building, so that it casts a shadow and is seen from afar.
  const slab = (t0: number, t1: number, o0: number, o1: number, y0: number, y1: number, colour: string, under = colour): void => {
    const [x, , z] = far.at((t0 + t1) / 2, (o0 + o1) / 2, 0);
    site.mesh.box(x, z, far.right[0], far.right[1], t1 - t0, o1 - o0, y0, y1, paint(colour), paint(under), true);
  };
  const lamps = (every: number, height: number): void => {
    const n = Math.max(1, Math.round(long / every));
    for (let i = 0; i < n; i++) {
      const t = from + (long * (i + 0.5)) / n;
      near.under(t - 0.13, t + 0.13, deep * 0.5 - 0.13, deep * 0.5 + 0.13, height, LAMP);
    }
  };
  const bays = Math.max(1, Math.round(long / 7));
  // Too high to stop a bike, but trees must not grow through it.
  solid(s, from, to, 0, deep, y, y + 0.4);
  switch (style.canopy) {
    case 'slab':
      slab(from, to, 0, deep, y, y + 0.28, '#c4bfb3');
      far.box(from, to, deep, deep + 0.03, y + 0.05, y + 0.23, style.feature);
      lamps(3.4, y - 0.01);
      if (props) for (let i = 0; i <= bays; i++) column(s, from + 0.5 + ((long - 1) * i) / bays, deep - 0.45, 0.2, y, { colour: '#c4bfb3' });
      break;
    case 'glass': {
      const n = Math.max(1, Math.round(long / 3.6));
      slab(from, to, 0.05, deep, y + 0.12, y + 0.16, '#a9bfc2', '#a3b6ba');
      far.box(from, to, deep - 0.05, deep + 0.03, y + 0.04, y + 0.2, STEEL, { bottom: true });
      for (let i = 0; i <= n; i++) {
        const t = from + 0.06 + ((long - 0.12) * i) / n;
        near.box(t - 0.05, t + 0.05, 0.05, deep - 0.05, y - 0.04, y + 0.12, STEEL, { bottom: true });
        site.details.tube([near.at(t, deep * 0.8, y + 0.14), near.at(t, 0.05, y + 1)], 0.022, 4, paint('#a9aeaf'));
      }
      break;
    }
    case 'timber': {
      slab(from, to, 0, deep, y + 0.1, y + 0.24, '#45494a', '#8b6242');
      far.box(from, to, deep, deep + 0.05, y, y + 0.28, DARK, { bottom: true });
      const n = Math.max(3, Math.round(deep / 0.28));
      for (let i = 0; i < n; i++) near.box(from, to, (deep * (i + 0.3)) / n, (deep * (i + 0.7)) / n, y, y + 0.1, { colour: '#a27548' }, { bottom: true });
      lamps(3, y - 0.01);
      break;
    }
    case 'wing': {
      // Thin at the edge and tipped up towards the street.
      const lift = deep * 0.14;
      const at = (t: number, o: number, h: number): [number, number, number] => far.at(t, o, h);
      const white = paint('#cfcfc8');
      const m = site.mesh;
      m.quad(at(from, 0, y), at(to, 0, y), at(to, deep, y + lift), at(from, deep, y + lift), white);
      m.quad(at(from, deep, y + lift + 0.08), at(to, deep, y + lift + 0.08), at(to, 0, y + 0.34), at(from, 0, y + 0.34), white);
      m.quad(at(from, deep, y + lift), at(to, deep, y + lift), at(to, deep, y + lift + 0.08), at(from, deep, y + lift + 0.08), white);
      m.quad(at(to, deep, y + lift), at(to, 0, y), at(to, 0, y + 0.34), at(to, deep, y + lift + 0.08), white);
      m.quad(at(from, 0, y), at(from, deep, y + lift), at(from, deep, y + lift + 0.08), at(from, 0, y + 0.34), white);
      near.under(from + 0.2, to - 0.2, 0.3, 0.42, y + 0.03, LAMP);
      if (props) for (let i = 0; i <= bays; i++) column(s, from + 0.7 + ((long - 1.4) * i) / bays, deep * 0.6, 0.11, y + lift * 0.6 + 0.04, STEEL);
      break;
    }
    case 'portal':
      slab(from, to, 0, deep, y, y + 0.5, style.stone.colour);
      near.under(from + 0.4, to - 0.4, deep - 0.3, deep - 0.22, y - 0.01, LAMP);
  }
}

/** A dark metal that white letters stand out on. */
const metalOf = ({ metal }: Style): string => (metal.colour === '#7c8284' ? '#3a4043' : metal.colour);

const joints = (f: Frame, l: number, r: number, y0: number, y1: number, o: number, colour: string): void => {
  const across = Math.max(1, Math.round((r - l) / 1.3));
  const up = Math.max(1, Math.round((y1 - y0) / 0.9));
  for (let i = 1; i < across; i++) f.front(l + ((r - l) * i) / across - 0.008, l + ((r - l) * i) / across + 0.008, y0, y1, o, { colour });
  for (let i = 1; i < up; i++) f.front(l, r, y0 + ((y1 - y0) * i) / up - 0.008, y0 + ((y1 - y0) * i) / up + 0.008, o, { colour });
};

/** The colour of the joints between stone panels. */
const dim = (colour: string): string => `#${[1, 3, 5].map((i) => Math.round(parseInt(colour.slice(i, i + 2), 16) * 0.68).toString(16).padStart(2, '0')).join('')}`;

/** A low hedge in a stone trough, which also stops the bike. */
function trough(s: Stretch, from: number, to: number, o: number): boolean {
  const spots = [from, (from + to) / 2, to].map((t) => standing(s, t, o, 0.35));
  if (spots.some((y) => y === null)) return false;
  const y = Math.min(...spots.map((v) => v!));
  const { far, near, site, style } = s;
  far.box(from, to, o - 0.35, o + 0.35, y - 0.1, y + 0.5, style.stone, { back: true });
  const [x, , z] = near.at((from + to) / 2, o, 0);
  site.details.box(x, z, near.right[0], near.right[1], to - from - 0.14, 0.56, y + 0.5, y + 1.05, { facade: 'planting', colour: '#4f7a3c', accent: 'planting' });
  solid(s, from, to, o - 0.35, o + 0.35, y - 0.5, y + 1.05);
  return true;
}

/** The building's name, the one that `lobby` would put over its door. */
function lettering({ far, style }: Stretch, middle: number, o: number, y: number, tall: number, colour: string, glow = 0): number {
  nameBoard(far, style.name, middle, y, tall, o, { colour, ink: 'white', glow });
  return nameLength(style.name, tall);
}

/** The building's name on a low wall by the pavement. The same name as over its door. */
function nameWall(s: Stretch, middle: number, o: number): boolean {
  const half = 1.9;
  const spots = [middle - half, middle, middle + half].map((t) => standing(s, t, o, 0.3));
  if (spots.some((y) => y === null)) return false;
  const y = Math.min(...spots.map((v) => v!));
  const { far, near, style } = s;
  far.box(middle - half, middle + half, o - 0.18, o + 0.18, y - 0.1, y + 1.05, style.stone, { back: true });
  near.box(middle - half - 0.12, middle + half + 0.12, o - 0.28, o + 0.28, y - 0.1, y + 0.12, DARK, { back: true });
  lettering(s, middle, o + 0.19, y + 0.42, 0.4, style.stone.colour);
  solid(s, middle - half, middle + half, o - 0.18, o + 0.18, y - 0.5, y + 1.05);
  return true;
}

/** A wall without windows: stone, a tall hedge, or posters behind glass. */
function wall(s: Stretch, { kind, from, to }: Piece): void {
  const { far, near, style, floor, top, ground, site } = s;
  const base = ground - 0.2;
  const coat = kind === 'posters' ? style.feature : style.stone;
  far.front(from, to, base, top, 0.12, coat);
  for (const [t, right] of [[from, false], [to, true]] as const) far.side(t, 0, 0.12, base, top, right, coat);
  joints(near, from, to, floor, top, 0.13, dim(coat.colour));
  if (kind === 'green') {
    const [l, r, y0, y1] = [from + 0.5, to - 0.5, floor + 0.6, top - 0.5];
    const [x, , z] = near.at((l + r) / 2, 0.24, 0);
    site.details.box(x, z, near.right[0], near.right[1], r - l, 0.24, y0, y1, { facade: 'planting', colour: '#54803f', accent: 'planting' });
    far.box(l - 0.1, r + 0.1, 0.12, 0.3, y0 - 0.1, y0, DARK);
    far.front(l, r, y0, y1, 0.13, { colour: '#46683a' });
  } else if (kind === 'posters') {
    const n = Math.max(1, Math.floor((to - from - 0.6) / 2.1));
    // Three pictures from the gallery's back wall.
    const [px, py, pw, ph] = backCell(roomId('gallery'));
    for (let i = 0; i < n; i++) {
      const m = from + ((to - from) * (i + 0.5)) / n;
      const [x0, x1, y0, y1] = pick([[0.08, 0.335, 0.17, 0.6], [0.4, 0.73, 0.22, 0.55], [0.77, 0.94, 0.19, 0.57]] as const, Math.floor(style.roll(60 + i) * 3));
      const tall = Math.min(2.1, ((1.6 / (x1 - x0)) * (y1 - y0) * ph) / pw);
      const half = Math.min(0.8, (tall * (x1 - x0) * pw) / ((y1 - y0) * ph) / 2);
      const y = floor + 1.75 - tall / 2;
      far.box(m - half - 0.1, m + half + 0.1, 0.12, 0.22, y - 0.1, y + tall + 0.1, DARK, { bottom: true });
      far.front(m - half, m + half, y, y + tall, 0.24, art([px + pw * x0, py + ph * y0, pw * (x1 - x0), ph * (y1 - y0)], { glow: 2 }));
      near.box(m - 0.5, m + 0.5, 0.12, 0.4, y + tall + 0.35, y + tall + 0.42, STEEL, { bottom: true });
    }
  }
}

/** Tall display windows in deep frames, the way big stores front a main road. */
function showcase(s: Stretch, { from, to }: Piece): void {
  const { far, near, style, floor, top } = s;
  const n = Math.max(1, Math.round((to - from) / 4.6));
  const head = Math.min(floor + 3.7, top - 0.35);
  const surround = style.mall ? style.feature : style.stone;
  far.box(from, to, 0.02, 0.3, head, top, surround, { bottom: true });
  const kinds: RoomName[] = ['cloth', 'gallery', 'jewels', 'flowers', 'cafe', 'books'];
  const first = Math.floor(style.roll(80 + Math.round(from)) * kinds.length);
  for (let i = 0; i < n; i++) {
    const [l, r] = [from + ((to - from) * i) / n, from + ((to - from) * (i + 1)) / n];
    far.bar(l + 0.2, 0.2, 0.02, 0.3, floor - 0.3, head, surround);
    if (i === n - 1) far.bar(r - 0.2, 0.2, 0.02, 0.3, floor - 0.3, head, surround);
    const [a, b] = [l + 0.4, i === n - 1 ? r - 0.4 : r];
    far.box(a, b, 0.02, 0.26, floor - 0.3, floor + 0.35, style.stone);
    far.mesh.room(far.at(a, 0.05, floor + 0.35), far.at(b, 0.05, floor + 0.35), head - floor - 0.35, kinds[(first + i) % kinds.length]!, 3, true, Math.floor(style.roll(90 + i) * 6));
    near.bar((a + b) / 2, 0.02, 0.05, 0.1, floor + 0.35, head, style.metal);
    // A line of light round the inside of the frame.
    near.under(a, b, 0.2, 0.26, head - 0.01, LAMP);
  }
}

/** Glass from the ground up with a room behind it, for the short walls of curved fronts. */
function glazed({ far, near, style, floor, top }: Stretch): void {
  const long = far.length;
  const band = Math.min(0.75, (top - floor) * 0.16);
  const head = top - band;
  far.box(0, long, 0.02, 0.2, head, top, style.metal, { bottom: true });
  far.box(0, long, 0.02, 0.2, floor - 0.3, floor + 0.14, style.stone);
  far.mesh.room(far.at(0, 0.05, floor), far.at(long, 0.05, floor), head - floor, 'lounge', 8, true, 0);
  for (const s of [0.05, long - 0.05]) far.bar(s, 0.05, 0.02, 0.2, floor, head, style.metal);
  near.box(0, long, 0.05, 0.14, floor + 2.5, floor + 2.56, style.metal, { bottom: true });
}

function draw(s: Stretch, piece: Piece): void {
  const { style, far, site, floor, top, key } = s;
  const { kind, from, to } = piece;
  const [a, b] = [from, to].map((t): P => { const [x, , z] = far.at(t, 0, 0); return [x, z]; }) as [P, P];
  const id = `${key}/${Math.round(from)}`;
  const long = to - from;
  if (kind === 'lobby') {
    const portal = style.canopy === 'portal';
    const wide = Math.min(long, portal ? 6.4 : 11);
    const [l, r] = [(from + to - wide) / 2, (from + to + wide) / 2];
    const deep = room(s, l, r, portal ? 1.6 : 3.8);
    const y = Math.min(floor + 4.1, top - 0.95);
    const covered = deep > 1.1 && y > floor + 2.6 && (piece.main === true || long > 12);
    // The main way in has the building's own key, so that every sign says the same name.
    lobby(site, { key: piece.main ? style.key : id, named: piece.main === true && !covered, a, b, floor, head: top, metal: style.metal.colour });
    if (covered) {
      canopy(s, l, r, deep, y, deep > 2.4);
      if (portal) {
        for (const t of [l, r - 0.5]) {
          if (standing(s, t + 0.25, deep, 0.2) === null) continue;
          far.box(t, t + 0.5, 0.02, deep, floor - 0.3, y, style.stone);
          solid(s, t, t + 0.5, 0, deep, floor - 0.5, y);
        }
      }
      // From the street the canopy hides the wall above the door, so the name stands on the canopy.
      if (piece.main) {
        const m = (l + r) / 2;
        const foot = portal ? y + 0.04 : y + (style.canopy === 'wing' ? deep * 0.14 + 0.08 : 0.26);
        const long = lettering(s, m, deep + 0.03, foot, 0.42, portal ? style.stone.colour : metalOf(style), 1);
        if (!portal) far.box(m - long / 2 - 0.12, m + long / 2 + 0.12, deep - 0.08, deep + 0.01, foot - 0.04, foot + 0.46, { colour: metalOf(style) }, { back: true, bottom: true });
      }
    }
    // Hedges on both sides of the way in, clear of the canopy.
    if (l - from > 2.6) trough(s, from + 0.7, l - 0.8, 0.95);
    if (to - r > 2.6) trough(s, r + 0.8, to - 0.7, 0.95);
    return;
  }
  if (kind === 'shops') {
    // Malls have taller glass, with all the names on one band.
    const head = Math.min(floor + (style.mall ? 4 : SHOP), top - BEAM);
    const beam = Math.min(top, head + BEAM);
    // Newer buildings have one roof over all their shops. In the others each shop puts out its own awning.
    const deep = style.mall || style.roll(50) < 0.6 ? room(s, from, to, 2.4) : 0;
    const shared = deep > 1.1;
    far.front(from, to, head, beam, 0.07, style.mall ? style.feature : style.stone);
    shopRow(site, { key: id, a, b, floor, head, wall: style.stone.colour, wood: style.metal.colour, flush: shared, ...(style.mall ? { mall: metalOf(style) } : {}) }, style.mall ? 7.2 : 5.8);
    if (top - beam > 0.05) far.front(from, to, beam, top, 0.05, style.stone);
    if (shared) canopy(s, from, to, deep, beam, false);
    else far.box(from, to, 0.02, 0.2, beam, Math.min(top, beam + 0.12), style.stone);
    return;
  }
  if (kind === 'showcase') return showcase(s, piece);
  wall(s, piece);
  if (long < 4.4 || room(s, from, to, 2) < 1.6) return;
  if (kind === 'stone') nameWall(s, (from + to) / 2, 1.3);
  else if (kind === 'green') trough(s, from + 0.6, to - 0.6, 0.9);
}

/** Builds the ground floor along the big roads, and returns the walls it took. Nothing else should be put on those. */
export function streetFronts(block: Block, site: Site, edges: Edge[]): Set<Edge> {
  const taken = new Set<Edge>();
  const { look } = block;
  const height = block.top - block.bottom;
  // Under a low sloping roof there is no telling how high the walls are.
  if ((look.kind !== 'block' && look.kind !== 'tower') || (look.roof !== 'flat' && height < 20)) return taken;
  const street = look.street ?? (look.wall === 'mall' || look.wall === 'shopfront' ? look.wall : null);
  if (street !== 'lobby' && street !== 'mall' && street !== 'shopfront') return taken;
  const top = block.bottom + (look.street && height > 7 ? Math.min(facade(street).height, height * 0.4) : Math.min(5, height - 1));

  const walls = fronting(block, edges, site.city);
  if (!walls.some((e) => e.length >= SHORT)) return taken;

  const key = block.feature.id;
  const roll = dice(`${key}/front`);
  const metal = pick(['#33383b', '#4a4640', '#7c8284', '#5c4a38', '#2f3f45'], Math.floor(roll(1) * 5));
  const style: Style = {
    key, roll, mall: street !== 'lobby',
    name: houseName(site, key, [edges[0]!.a[0] + site.dx, edges[0]!.a[1] + site.dz], height > 30),
    canopy: pick(['slab', 'glass', 'timber', 'wing', 'portal'] as const, Math.floor(roll(0) * 5)),
    metal: { colour: metal, finish: 'metal' },
    stone: { colour: pick(STONES, Math.floor(roll(2) * STONES.length)), finish: 'gloss' },
    feature: { colour: pick(FEATURES, Math.floor(roll(3) * FEATURES.length)) },
  };

  let n = 0;
  for (const edge of walls) {
    for (const [from, to] of stretches(block, edge, site.city)) {
      const at = (t: number): P => [edge.a[0] + edge.nz * t + site.dx, edge.a[1] - edge.nx * t + site.dz];
      const heights: number[] = [];
      for (let t = from; t <= to; t += 2) heights.push(site.city.pavingAt(edge.a[0] + edge.nz * t + edge.nx * 0.8, edge.a[1] - edge.nx * t + edge.nz * 0.8));
      const [ground, floor] = [Math.min(...heights), Math.max(...heights) + 0.02];
      if (top - floor < 3.1) continue;
      const far = new Frame(site.shops, at(from), at(to));
      const s: Stretch = { site, style, edge, far, near: far.on(site.goods), ground, floor, top, key: `${key}/${n}` };
      if (floor - ground > 0.1) far.box(0, far.length, 0.02, 0.3, ground - 0.2, floor, style.stone);
      if (edge.length < SHORT) {
        glazed(s);
        taken.add(edge);
        continue;
      }
      for (const piece of plan(far.length, style, n)) draw(s, { ...piece, main: piece.main === true && n < 2 });
      n++;
      taken.add(edge);
    }
  }
  return taken;
}
