/** Parts shared by the landmarks of HarbourFront and Sentosa: walls that know their neighbours, curved white bands, shop fronts, decks and shades. */
import type { RoomName } from '../../../src/modules/shopfronts/atlas.ts';
import { lettering } from '../../hdb/kit.ts';
import { dice } from '../../shopfronts/kit.ts';
import type { Site } from '../generic.ts';
import { halls } from '../halls.ts';
import type { Mesh, Paint, V3 } from '../mesh.ts';
import { contains, inset, orient, type P, type Ring } from '../shape.ts';
import { sides, spot, type Drive, type Side } from './downtown-kit.ts';
import { LEAVES, ball, mix, paint } from './kit.ts';
import { streetBy } from './marina-kit.ts';
import { curve, on, withDrives, type Curve } from './orchard-kit.ts';

export const CREAM = paint('#d9d7ce');
export const DECK = paint('#8f7355', 'metal');
export const PAVING = paint('#b7b0a4', 'roof');

export interface Part { ring: Ring; top: number }
/** A stretch of wall that can be seen, from the height `foot` upwards. */
export interface Front { line: P[]; foot: number; closed: boolean }

/** The walls of one part of a building that stand clear of the parts beside it. */
export function fronts(parts: readonly Part[], one: Part, ground: number): Front[] {
  const others = parts.filter((p) => p !== one);
  const ring: Ring = [];
  const feet: number[] = [];
  for (const s of sides(one.ring)) {
    // Where a neighbour covers only some of a side, the side is cut in two there.
    const n = Math.max(1, Math.round(s.length / 0.5));
    const foot = Array.from({ length: n }, (_, i) => {
      const [x, z] = spot(s, (s.length * (i + 0.5)) / n, 0.35);
      return Math.max(ground, ...others.filter((p) => contains(p.ring, x, z)).map((p) => p.top));
    });
    for (let i = 0; i < n;) {
      let j = i + 1;
      while (j < n && foot[j] === foot[i]) j++;
      // A sliver goes with the stretch before it, at the lower of the two heights.
      if (i && (j - i) * (s.length / n) < 0.8) feet[feet.length - 1] = Math.min(feet.at(-1)!, foot[i]!);
      else {
        ring.push(i ? spot(s, (s.length * i) / n) : s.a);
        feet.push(foot[i]!);
      }
      i = j;
    }
  }
  const n = ring.length;
  if (feet.every((f) => f === feet[0])) return feet[0]! < one.top - 0.5 ? [{ line: [...ring, ring[0]!], foot: feet[0]!, closed: true }] : [];
  const start = feet.findIndex((f, i) => f !== feet[(i + n - 1) % n]);
  const out: Front[] = [];
  for (let k = 0; k < n;) {
    const foot = feet[(start + k) % n]!;
    const line: P[] = [ring[(start + k) % n]!];
    while (k < n && feet[(start + k) % n] === foot) line.push(ring[(start + ++k) % n]!);
    if (foot < one.top - 0.5) out.push({ line, foot, closed: false });
  }
  return out;
}

/** Sweeps a profile of [metres out, height] along a curved front. */
export function sweep(mesh: Mesh, c: Curve, profile: P[], p: Paint, from = 0, to = 1): void {
  const n = Math.max(1, Math.round((c.points.length - 1) * (to - from)));
  mesh.sheet(profile.map(([o, y]) => Array.from({ length: n + 1 }, (_, i): V3 => {
    const [x, z] = on(c, mix(from, to, i / n), o);
    return [x, y, z];
  })), p, [(c.length * (to - from)) / 4, 1]);
}

/** A thin upright wall along a curve. */
export function hang(mesh: Mesh, c: Curve, out: number, y0: number, y1: number, p: Paint): void {
  for (let i = 0; i + 1 < c.points.length; i++) {
    const n = c.points.length - 1;
    mesh.wall(on(c, i / n, out), on(c, (i + 1) / n, out), y0, y1, p);
  }
}

export interface Shops { rooms: readonly RoomName[]; metal?: string; stone?: string; bay?: number; deep?: number; drives?: Drive[]; back?: Paint; /** Puts a made-up name over every second window. */ names?: boolean }

/** Lit shop windows along a front, leaving room for driveways. */
export function shops(site: Site, line: P[], y: number, top: number, key: string, o: Shops): void {
  const back = o.back ?? paint('#b9a88c', 'foyer', 'timber', 5);
  sides(line).slice(0, -1).forEach((s, i) => withDrives(site, s, y, top, o.drives ?? [], back, (c) => {
    site.mesh.wall(c.a, c.b, y - 0.3, top, back, { storeys: 1 });
    halls(site, c.a, c.b, y + 0.13, top, { key: `${key}/${i}`, rooms: rotated(o.rooms, i), metal: o.metal ?? '#33383b', stone: o.stone ?? '#d2cfc6', bay: o.bay ?? 7, deep: o.deep ?? 8 });
    if (o.names) names(site, c, top, `${key}/${i}`);
  }));
}

const NAMES = ['KASTURI', 'MELATI', 'PANDAN', 'OMBAK', 'KELAPA', 'SEROJA', 'BAYU', 'CEMARA', 'TELUK', 'LAYANG', 'KENARI', 'RIMBA', 'DELIMA', 'SELASIH', 'PUTIK', 'CAMAR'];
const BOARDS = ['#26292b', '#e0dccf', '#6b2a2a', '#26292b', '#2f4a4c', '#c9a24a', '#3a3f58', '#e0dccf'];

/** Name boards along the top of a shop window. */
function names({ details }: Site, s: Side, top: number, key: string): void {
  const roll = dice(`${key}/names`);
  const n = Math.max(1, Math.round(s.length / 7.5));
  if (s.length < 5) return;
  for (let i = 0; i < n; i++) {
    if (roll(i) < 0.25) continue;
    const name = NAMES[Math.floor(roll(i + 50) * NAMES.length)]!;
    const colour = BOARDS[Math.floor(roll(i + 90) * BOARDS.length)]!;
    const pale = ['#e0dccf', '#c9a24a'].includes(colour);
    const at = ((i + 0.5) / n) * s.length;
    const wide = Math.min(s.length / n - 0.8, 5.5);
    const [x, z] = spot(s, at, 0.26);
    const board = paint(colour, 'plain', pale ? 'charcoal' : 'white');
    details.box(x, z, s.t[0], s.t[1], wide, 0.14, top - 1.05, top - 0.25, board, board, true);
    const [fx, fz] = spot(s, at, 0.345);
    lettering(details, name, fx, fz, { nx: s.n[0], nz: s.n[1] }, top - 0.89, 0.48, board, wide - 0.5);
  }
}

const rotated = <T>(list: readonly T[], by: number): T[] => list.map((_, i) => list[(i + by) % list.length]!);

/** Round columns along a curve, kept off the streets. */
export function posts(site: Site, c: Curve, out: number, gap: number, radius: number, y0: number, y1: number, p: Paint): void {
  const n = Math.max(1, Math.round(c.length / gap));
  for (let i = 0; i < n; i++) {
    const [x, z] = on(c, (i + 0.5) / n, out);
    if (streetBy(site, [x, z], radius + 0.5)) continue;
    site.mesh.turned(x, z, [[radius, y0 - 0.2], [radius, y1]], 10, p);
  }
}

/** A railing of glass or bars along a curve. */
export function railing(site: Site, c: Curve, out: number, y: number, glass = true): void {
  const n = c.points.length - 1;
  const rail = Array.from({ length: n + 1 }, (_, i): V3 => { const [x, z] = on(c, i / n, out); return [x, y + 1.08, z]; });
  site.details.tube(rail, 0.045, 5, paint('#cfd3d2', 'metal'));
  if (glass) {
    for (let i = 0; i < n; i++) {
      const [a, b] = [rail[i]!, rail[i + 1]!];
      const p = paint('#8fa6a6', 'sheer', 'aluminium', 9);
      site.details.quad([a[0], y + 0.08, a[2]], [b[0], y + 0.08, b[2]], [b[0], y + 1.02, b[2]], [a[0], y + 1.02, a[2]], p, [0.04, 0.14, 0.2, 0.4]);
      site.details.quad([b[0], y + 0.08, b[2]], [a[0], y + 0.08, a[2]], [a[0], y + 1.02, a[2]], [b[0], y + 1.02, b[2]], p, [0.04, 0.14, 0.2, 0.4]);
    }
  } else {
    const m = Math.round(c.length / 0.9);
    for (let i = 0; i <= m; i++) {
      const [x, z] = on(c, i / m, out);
      site.details.box(x, z, 1, 0, 0.05, 0.05, y, y + 1.08, paint('#c2c6c5', 'metal'));
    }
    for (const h of [0.35, 0.7]) site.details.tube(rail.map(([x, , z]): V3 => [x, y + h, z]), 0.022, 3, paint('#c2c6c5', 'metal'));
  }
}

const TRUNK = paint('#8b7a66');

/** A coconut or foxtail palm on a roof or in a courtyard, where the tree layer can't plant. */
export function palm(site: Site, x: number, z: number, y: number, tall: number, key: number): void {
  const roll = dice(`palm/${key}`);
  const lean = (roll(1) - 0.5) * 0.9;
  const top: V3 = [x + lean, y + tall, z + (roll(2) - 0.5) * 0.9];
  site.mesh.tube([[x, y, z], [x + lean * 0.3, y + tall * 0.5, z], top], (t) => mix(0.2, 0.12, t), 6, TRUNK);
  const n = 11;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + roll(3);
    const long = 2.5 + roll(10 + i) * 0.8;
    const rise = i % 2 ? 0.8 : 0.25;
    const at = (t: number, w: number): V3 => [top[0] + Math.cos(a) * long * t - Math.sin(a) * w, top[1] + rise * Math.sin(t * 2.2) - t * t * 1.5, top[2] + Math.sin(a) * long * t + Math.cos(a) * w];
    const target = i % 3 ? site.details : site.mesh;
    target.sheet([-0.42, 0, 0.42].map((w) => [0, 0.35, 0.7, 1].map((t): V3 => { const p = at(t, w * Math.sin(0.35 + t * 2.4)); return [p[0], p[1] - Math.abs(w) * 0.5, p[2]]; })), LEAVES, [0.7, 0.2], true);
  }
}

/** A round-headed tree in a tub or bed. */
export function bush(mesh: Mesh, x: number, z: number, y: number, tall: number, key: number): void {
  const roll = dice(`bush/${key}`);
  mesh.turned(x, z, [[0.16, y], [0.1, y + tall]], 5, TRUNK);
  const r = tall * 0.42;
  ball(mesh, [x, y + tall + r * 0.4, z], [r, r * 0.8, r], LEAVES, key, 8);
  ball(mesh, [x + (roll(1) - 0.5) * r * 1.6, y + tall, z + (roll(2) - 0.5) * r * 1.6], [r * 0.7, r * 0.55, r * 0.7], LEAVES, key + 1, 6);
}

/** A flat canopy with a soft outline on slim posts. */
export function canopy(site: Site, ring: Ring, y: number, thick: number, p: Paint, legs: P[], ground: number, leg: Paint = p, radius = 0.09): void {
  const r = orient(ring);
  site.mesh.prism(r, y, y + thick, p, p, true);
  for (const [x, z] of legs) if (!streetBy(site, [x, z], 0.4)) {
    site.mesh.turned(x, z, [[radius, ground], [radius, y + 0.05]], 7, leg);
    site.blockers.circles.push([x, z, radius + 0.03, ground - 0.5, y]);
  }
}

const TILES = paint('#c0673f', 'tiles');
const SOFFIT = paint('#c9c3b2');

/** Red tiles sloping up from the four sides of `hip` to a ridge along the longer way, with eaves that stand out. */
export function hipRoof(mesh: Mesh, hip: Ring, top: number, slope: number, over: number, tiles: Paint = TILES): void {
  const [a, b, c, d] = hip as [P, P, P, P];
  const out = inset([a, b, c, d], -over) as [P, P, P, P];
  const longer = Math.hypot(b[0] - a[0], b[1] - a[1]) >= Math.hypot(c[0] - b[0], c[1] - b[1]);
  const [p, q, r, t] = longer ? out : [out[1], out[2], out[3], out[0]];
  const half = Math.hypot(r[0] - q[0], r[1] - q[1]) / 2;
  const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
  const rise = half * slope;
  const k = Math.min(0.48, half / long);
  const line = (v: number): V3 => [mix(mix(p[0], t[0], 0.5), mix(q[0], r[0], 0.5), v), top + rise, mix(mix(p[1], t[1], 0.5), mix(q[1], r[1], 0.5), v)];
  const [m, n] = [line(k), line(1 - k)];
  const v = (g: P): V3 => [g[0], top + 0.05, g[1]];
  const uv: [number, number, number, number] = [0, 0, long / 4, half / 3];
  mesh.quad(v(p), v(q), n, m, tiles, uv);
  mesh.quad(v(r), v(t), m, n, tiles, uv);
  mesh.quad(v(q), v(r), n, n, tiles, [0, 0, half / 2, half / 3]);
  mesh.quad(v(t), v(p), m, m, tiles, [0, 0, half / 2, half / 3]);
  mesh.floor([p, q, r, t], top + 0.02, SOFFIT, [], true);
  for (const [from, to] of [[m, n], [v(p), m], [v(t), m], [v(q), n], [v(r), n]] as const) mesh.tube([from, to], 0.16, 4, tiles === TILES ? paint('#a85a3a') : tiles);
}

/** An oval outline. */
export const oval = (x: number, z: number, rx: number, rz: number, turn = 0, n = 24): Ring => orient(Array.from({ length: n }, (_, i): P => {
  const a = (i / n) * Math.PI * 2;
  const [u, v] = [Math.cos(a) * rx, Math.sin(a) * rz];
  return [x + u * Math.cos(turn) - v * Math.sin(turn), z + u * Math.sin(turn) + v * Math.cos(turn)];
}));

export { curve, on };
export default {};

/** Walls round an outline that leave a gap wherever a road or path goes through. */
export function pierced(site: Site, ring: Ring, y0: number, y1: number, p: Paint, room = 1.7): void {
  for (const s of sides(ring)) {
    const n = Math.max(1, Math.ceil(s.length / 2.2));
    let from = 0;
    for (let i = 0; i <= n; i++) {
      const open = i < n && streetBy(site, spot(s, ((i + 0.5) / n) * s.length), room);
      if (i < n && !open) continue;
      if (i > from) site.mesh.wall(spot(s, (from / n) * s.length), spot(s, (i / n) * s.length), y0, y1, p);
      from = i + 1;
    }
  }
}

/** Strokes of the letters of WELCOME, with 0.7 across and 1 up. */
const STROKES: Record<string, P[][]> = {
  W: [[[0, 1], [0.17, 0], [0.35, 0.75], [0.53, 0], [0.7, 1]]],
  E: [[[0.6, 1], [0.06, 1], [0.06, 0], [0.6, 0]], [[0.06, 0.52], [0.5, 0.52]]],
  L: [[[0.08, 1], [0.08, 0], [0.6, 0]]],
  C: [[[0.62, 0.82], [0.46, 1], [0.18, 1], [0.02, 0.8], [0.02, 0.2], [0.18, 0], [0.46, 0], [0.62, 0.18]]],
  O: [[[0.35, 1], [0.12, 0.93], [0, 0.7], [0, 0.3], [0.12, 0.07], [0.35, 0], [0.58, 0.07], [0.7, 0.3], [0.7, 0.7], [0.58, 0.93], [0.35, 1]]],
  M: [[[0, 0], [0, 1], [0.35, 0.3], [0.7, 1], [0.7, 0]]],
};
/** Letters that stand by themselves, to be read from the side that (nx, nz) points to. */
export function standing(mesh: Mesh, words: string, x: number, z: number, { nx, nz }: { nx: number; nz: number }, bottom: number, tall: number, p: Paint): void {
  const step = tall * 0.92;
  [...words].forEach((letter, i) => {
    const from = (i - words.length / 2) * step + tall * 0.11;
    for (const stroke of STROKES[letter] ?? []) mesh.tube(stroke.map(([u, v]): V3 => [x + nz * (from + u * tall), bottom + v * tall, z - nx * (from + u * tall)]), tall * 0.095, 4, p);
  });
}
