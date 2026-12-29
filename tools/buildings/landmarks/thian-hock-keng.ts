/**
 * Thian Hock Keng, the Hokkien temple on Telok Ayer Street: an entrance hall with a
 * roof in three parts, the main hall behind it, side wings and a wall along Amoy Street.
 * On either side stands a small temple of its own, a gate hall with an eight-sided pagoda
 * behind it: Chong Wen Ge to the south and Keng Teck Whay to the north.
 *
 * u runs up the street to the north and v comes out towards it, both from the middle of
 * the entrance hall. The street side and the main hall are measured from photos. The wings
 * show in part, and the rear hall in none, so those are plain and fitted into the outline.
 */
import { Place, lantern, skirt, timberWall, type RoofStyle } from '../chinese.ts';
import type { Site } from '../generic.ts';
import type { Mesh, Paint, V3 } from '../mesh.ts';
import { circle, type P } from '../shape.ts';
import { Face, type Opening } from './civic-district/face.ts';
import type { Landmark } from './index.ts';
import { groundAt, paint } from './kit.ts';

const [TILE, ID] = ['115_114', '42e8ba0a'];

const GRANITE = paint('#aaa69b');
// The front wall, darkened by a century of incense and traffic.
const WALL = paint('#77736a');
const FRAME = paint('#918c80');
const PLASTER = paint('#dfe0da');
const PANEL = paint('#c3cbcb');
const COPING = paint('#4d5254');
const RIDGE = paint('#5b6163');
const PALE = paint('#c9c8c0');
const TIMBER = paint('#4a2620');
const RED = paint('#7e2a24');
const EAVE = paint('#5a2722');
const ORANGE = paint('#c4603f');
const DARK = paint('#26221f');
const GOLD = paint('#b98f3c');
const IRON = paint('#3f7467');
const DADO = paint('#7a4238');
const GREEN = '#4f7a55';
const PANS = '#a96a48';

interface Look {
  /** The flat tiles, and the round ones that run down between them. */
  pans: string;
  rolls: string;
  gable: Paint;
}
const TEMPLE: Look = { pans: PANS, rolls: GREEN, gable: ORANGE };
const NORTH: Look = { pans: '#b4633f', rolls: '#c0734d', gable: paint('#8f4a43') };

interface Roof {
  /** Where the gables stand along the ridge, and half the depth from eave to eave. */
  span: P;
  half: number;
  eave: number;
  rise: number;
  /** How far the lower part of the roof runs on past each gable. */
  hips?: P;
  /** How much each end turns up, at the eaves and at the ridge. */
  curl?: P;
  sweep?: P;
  /** How far the ridge flies out over each gable. */
  tips?: P;
  look?: Look;
  /** Height of the decorated wall on the ridge. */
  crest?: number;
  /** Which slopes get round tiles of their own. The others have them in the texture only. */
  rolls?: 'both' | 'front' | 'none';
}

const profile = (t: number): number => 0.62 * t + 0.38 * t * t;
const FOOT = 0.42;

/** A sheet whose own side looks along (u, h, v). It is seen from both sides, unless it closes off a solid. */
function outward(mesh: Mesh, at: Place, rows: V3[][], [u, h, v]: V3, p: Paint, repeat: P = [1, 1], both = true): void {
  const [zero, away] = [at.at(0, 0, 0), at.at(u, v, h)];
  // Two corners can meet in a point, so the longest pair of edges decides.
  let sum = 0;
  for (let i = 0; i + 1 < rows[0]!.length; i++) {
    const [a, b, c] = [rows[0]![i]!, rows[0]![i + 1]!, rows[1]![i + 1]!];
    const [e, f] = [b.map((x, k) => x - a[k]!), c.map((x, k) => x - a[k]!)] as [V3, V3];
    const normal: V3 = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
    sum += normal.reduce((n, x, k) => n + x * (away[k]! - zero[k]!), 0);
  }
  mesh.sheet(sum < 0 ? rows.map((row) => [...row].reverse()) : rows, p, repeat, both);
}

/** A swept roof in the Hokkien manner. Returns the height of the top of its ridge along it. */
function sweptRoof({ mesh, details }: Site, at: Place, roof: Roof): (u: number) => number {
  const { span: [a, b], half, eave, rise, hips = [0, 0], curl = [0.15, 0.15], sweep = [0.6, 0.6], tips = [0.9, 0.9], look = TEMPLE, crest = 0.5, rolls = 'both' } = roof;
  const m = (a + b) / 2;
  const flat = (colour: string): Paint => ({ facade: 'plain', colour });
  // From 0 in the middle to 1 at each end, rising late.
  const bend = (u: number, k: number): number => {
    const t = u < m ? (m - u) / (m - a + hips[0] * (1 - k)) : (u - m) / (b - m + hips[1] * (1 - k));
    const end = u < m ? 0 : 1;
    return Math.min(1.4, t) ** 2.6 * (curl[end]! * (1 - k) + sweep[end]! * 0.6 * k);
  };
  const height = (u: number, t: number): number => eave + rise * profile(t) + bend(u, t);
  const edge = (end: 0 | 1, t: number): number => roof.span[end] + (end ? 1 : -1) * hips[end]! * Math.max(0, 1 - t / FOOT);
  const levels = [0, FOOT / 2, FOOT, 0.7, 1];
  const n = Math.max(6, Math.round((b - a) / (rolls === 'none' ? 3.2 : rolls === 'front' ? 1.4 : 1.1)));
  const tiles: Paint = { facade: 'tiles', colour: look.pans };
  for (const side of [1, -1]) {
    const point = (x: number, t: number, down = 0): V3 => {
      const u = edge(0, t) + (edge(1, t) - edge(0, t)) * x;
      return at.at(u, side * half * (1 - t), height(u, t) - down);
    };
    const row = (t: number, down = 0): V3[] => Array.from({ length: n + 1 }, (_, i) => point(i / n, t, down));
    const rows = levels.map((t) => row(t));
    mesh.sheet(side > 0 ? rows : rows.map((r) => [...r].reverse()), tiles, [(b - a) / 2.4, half / 2.2]);
    const under = [row(1, 0.2), row(FOOT, 0.2), row(0, 0.2)];
    mesh.sheet(side > 0 ? under : under.map((r) => [...r].reverse()), RED);
    outward(mesh, at, [row(0, 0.24), row(0, -0.04)], [0, 0, side], EAVE);
    if (rolls === 'none' || (rolls === 'front' && side < 0)) continue;
    // Round tiles run down the slope, each ending in a green disc.
    const [from, to] = [edge(0, 0), edge(1, 0)];
    const count = Math.round((to - from) / 0.4);
    for (let i = 0; i < count; i++) {
      const u = from + ((to - from) * (i + 0.5)) / count;
      // Past the gable they stop at the hip.
      const over = Math.max(a - u, u - b, 0);
      const wide = u < m ? hips[0] : hips[1];
      const stop = over && wide ? FOOT * (1 - over / wide) : 1;
      if (stop < 0.06) continue;
      const steps = stop > 0.6 ? (rolls === 'both' ? [0, FOOT, 0.7, 1] : [0, FOOT, 1]) : [0, stop];
      const line = (off: number, up: number): V3[] => steps.map((t) => at.at(u + off, side * half * (1 - t) + side * 0.03, height(u, t) + up));
      const tent = [line(-0.075, 0), line(0, 0.1), line(0.075, 0)];
      details.sheet(side > 0 ? tent.reverse() : tent, flat(look.rolls));
      const [x, y, z] = at.at(u, side * (half + 0.045), height(u, 0));
      details.box(x, z, at.ux, at.uz, 0.17, 0.05, y - 0.1, y + 0.1, flat('#4d8a68'));
    }
  }
  for (const end of [0, 1] as const) {
    const s = end ? 1 : -1;
    const u = roof.span[end];
    // The gable, and the slope below it.
    const foot = half * (1 - FOOT);
    const line = [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1];
    const top = (v: number): number => height(u, 1 - Math.abs(v) * (1 - FOOT));
    if (hips[end]) {
      outward(mesh, at, [line.map((v) => at.at(u - s * 0.2, v * foot, height(u, FOOT) - 0.3)), line.map((v) => at.at(u - s * 0.2, v * foot, top(v)))], [s, 0, 0], look.gable);
      const level = (t: number, down = 0): V3[] => line.map((v) => at.at(edge(end, t), v * half * (1 - t), eave + rise * profile(t) + bend(edge(end, t), t) * Math.abs(v) ** 3 - down));
      const strip = [level(0), level(FOOT / 2), level(FOOT)];
      outward(mesh, at, strip, [0, 1, 0], tiles, [half / 1.2, 0.8]);
      const count = rolls === 'none' ? 0 : Math.round((half * 2) / 0.4);
      for (let i = 1; i < count; i++) {
        const v = (i / count) * 2 - 1;
        const stop = Math.min(FOOT, 1 - Math.abs(v));
        if (stop < 0.06) continue;
        const line = (off: number, up: number): V3[] => [0, stop / 2, stop].map((t) => at.at(edge(end, t) + s * 0.03, v * half + off, eave + rise * profile(t) + bend(edge(end, t), t) * Math.abs(v) ** 3 + up));
        const tent = [line(-0.075, 0), line(0, 0.1), line(0.075, 0)];
        details.sheet(s < 0 ? tent.reverse() : tent, flat(look.rolls));
      }
      outward(mesh, at, [level(0, 0.22), level(FOOT, 0.22)], [0, -1, 0], RED);
      outward(mesh, at, [level(0, 0.24), level(0, -0.04)], [s, 0, 0], EAVE);
      for (const v of [-1, 1]) {
        // The rib down to the corner, which ends in a curl of leaves.
        const rib = [FOOT, FOOT / 2, 0].map((t) => at.at(edge(end, t), v * half * (1 - t), height(edge(end, t), t) + 0.12));
        mesh.tube(rib, 0.13, 5, RIDGE);
        curls(details, at.moved(edge(end, 0), v * half, height(edge(end, 0), 0) + 0.15), s, 0.75, rolls === 'both');
      }
    } else {
      outward(mesh, at, [line.map((v) => at.at(u - s * 0.12, v * half, eave - 0.1)), line.map((v) => at.at(u - s * 0.12, v * half, height(u, 1 - Math.abs(v)) - 0.03))], [s, 0, 0], look.gable);
    }
    // The curved band down the edge of the roof, dark above and pale at the side.
    const low = hips[end] ? FOOT : 0.04;
    for (const side of [1, -1]) {
      const run = [low, 0.3 + low * 0.5, 0.6, 0.82, 1];
      const band = (out: number, up: number): V3[] => run.map((t) => at.at(u + s * out, side * half * (1 - t), height(u, t) + up));
      outward(mesh, at, [band(-0.22, 0), band(-0.22, 0.24)], [-s, 0, 0], PALE);
      outward(mesh, at, [band(-0.22, 0.24), band(0.2, 0.24)], [0, 1, 0], RIDGE);
      outward(mesh, at, [band(0.2, 0.24), band(0.2, -0.16)], [s, 0, 0], PALE);
      const [x, y, z] = band(0, 0.1)[0]!;
      details.box(x, z, at.ux, at.uz, 0.4, 0.3, y - 0.05, y + 0.16, RIDGE);
      details.box(x, z, at.ux, at.uz, 0.32, 0.24, y + 0.16, y + 0.38, paint('#6f8b86'), RIDGE);
      details.turned(x, z, [[0.1, y + 0.38], [0.14, y + 0.52], [0.06, y + 0.66], [0.08, y + 0.76], [0, y + 0.9]], 5, paint('#8f5a45'));
    }
  }
  // The ridge: a wall of cut porcelain under a dark cap, its ends drawn out and up.
  const [l, r] = [a - tips[0], b + tips[1]];
  const crown = (u: number): number => {
    const t = u < m ? (m - u) / (m - l) : (u - m) / (r - m);
    return eave + rise + crest + t ** 2.6 * (u < m ? sweep[0] : sweep[1]);
  };
  const pieces = rolls === 'both' ? 16 : 10;
  const along = Array.from({ length: pieces + 1 }, (_, i) => l + ((r - l) * i) / pieces);
  const bottom = (u: number): number => (u < a || u > b ? crown(u) - Math.max(0.05, crest * 0.62 * (1 - (u < a ? (a - u) / (tips[0] || 1) : (u - b) / (tips[1] || 1)))) : eave + rise - 0.1 + bend(u, 1) * 0.9);
  for (const v of [-0.13, 0.13]) outward(mesh, at, [along.map((u) => at.at(u, v, bottom(u))), along.map((u) => at.at(u, v, crown(u) - 0.1))], [0, 0, v], paint('#8d9a9b'), [1, 1], false);
  for (const [v0, h0, v1, h1] of [[-0.24, -0.12, -0.24, 0], [-0.24, 0, 0.24, 0], [0.24, 0, 0.24, -0.12], [0.24, -0.12, -0.24, -0.12]] as const) outward(mesh, at, [along.map((u) => at.at(u, v0, crown(u) + h0)), along.map((u) => at.at(u, v1, crown(u) + h1))], [0, h0 + h1 > -0.2 ? (h0 === h1 ? 1 : 0) : -1, h0 === h1 ? 0 : v0], RIDGE, [1, 1], false);
  // Flowers, birds and figures along it, but not on the low ridges far from the street.
  if (rolls === 'none' && crest < 0.3) return crown;
  const colours = ['#a8604a', '#5f8f74', '#5f7d96', '#c2a45c', '#b98a94', '#dcd6c6'];
  const bits = Math.round((b - a - 0.8) / (rolls === 'both' ? 0.3 : 0.42));
  for (let i = 0; i < bits; i++) {
    const u = a + 0.4 + ((b - a - 0.8) * (i + 0.5)) / bits;
    const h = crown(u) - 0.34 + (i % 2) * 0.07;
    for (const v of rolls === 'both' ? [-0.15, 0.15] : [0.15]) at.box(details, u, v, 0.15, 0.05, h - 0.05, h + 0.09, paint(colours[(i * 5 + (v > 0 ? 2 : 0)) % 6]!), undefined, false);
  }
  return crown;
}

/** Curled leaves of painted plaster at the corner of a roof. */
function curls(details: Mesh, at: Place, s: number, size: number, fine: boolean): void {
  const steps = fine ? 6 : 3;
  for (const [k, colour] of ['#3f7a66', '#4a6d94', '#b0683f'].entries()) {
    const points = Array.from({ length: steps + 1 }, (_, i): V3 => {
      const t = (i / steps) * (2.6 + k * 0.5);
      const r = (0.62 - k * 0.14) * size;
      return at.at(s * (Math.sin(t) * r - 0.35 * size), 0, r * (1 - Math.cos(t)) * 0.85);
    });
    details.tube(points, (t) => 0.085 * size * (1.2 - t), fine ? 4 : 3, paint(colour));
  }
}

/** A porcelain dragon on a ridge: its head is low and looks inwards, its tail curls up behind it. */
function ridgeDragon(details: Mesh, at: Place, inwards: number, size: number, colour = '#5b7565'): void {
  const spine: P[] = [[0.5, 0.42], [0.3, 0.24], [0.08, 0.14], [-0.14, 0.24], [-0.18, 0.48], [-0.04, 0.74], [0.1, 0.96], [0.08, 1.2], [-0.08, 1.38], [-0.04, 1.58], [0.12, 1.62], [0.18, 1.5]];
  const body = spine.map(([u, h]) => at.at(inwards * u * size, 0, h * size));
  const scales = paint(colour);
  details.tube(body, (t) => (0.15 - 0.08 * t) * size, 6, scales);
  for (let i = 2; i < 11; i++) {
    const [u, h] = spine[i]!;
    at.box(details, inwards * (u - 0.1) * size, 0, 0.07 * size, 0.03, (h - 0.03) * size, (h + 0.07) * size, paint('#b0765a'), undefined, false);
  }
  at.box(details, inwards * 0.6 * size, 0, 0.34 * size, 0.24 * size, 0.32 * size, 0.58 * size, paint('#8a5a3f'));
  at.box(details, inwards * 0.8 * size, 0, 0.18 * size, 0.15 * size, 0.33 * size, 0.42 * size, paint('#b08a52'));
  for (const v of [-0.07, 0.07]) details.tube([at.at(inwards * 0.72 * size, v * size, 0.55 * size), at.at(inwards * 0.95 * size, v * 2 * size, 0.78 * size)], 0.014 * size, 3, paint('#cfc3a4'));
  // Two claws held out.
  for (const [u, h] of [[-0.42, 0.98], [0.42, 0.9]] as const) details.tube([at.at(0, 0, 0.8 * size), at.at(inwards * u * 0.6 * size, 0, (h - 0.12) * size), at.at(inwards * u * size, 0, h * size)], 0.035 * size, 4, scales);
}

/** The flaming pearl in the middle of a ridge. */
function pearl(details: Mesh, at: Place, r: number): void {
  const ring = Array.from({ length: 15 }, (_, i) => (i / 14) * Math.PI * 2);
  for (const v of [-0.04, 0.04]) details.sheet([ring.map((a) => at.at(Math.cos(a) * r * 0.55, v, r + Math.sin(a) * r * 0.55)), ring.map(() => at.at(0, v, r))], paint('#dfe4e2'), [1, 1], true);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const p = (k: number, d: number): V3 => at.at(Math.cos(a + d) * r * k, 0, r + Math.sin(a + d) * r * k);
    details.sheet([[p(0.55, -0.24), p(0.55, 0.24)], [p(1.12, 0.1), p(1.12, 0.1)]], paint(i % 2 ? '#c9552f' : '#d98a3f'), [1, 1], true);
  }
}

function lion(site: Site, at: Place, size = 1): void {
  const stone = paint('#b9b5a8');
  const [x, z] = at.p(0, 0);
  site.details.turned(x, z, [[0.2 * size, at.y], [0.22 * size, at.y + 0.2 * size], [0.13 * size, at.y + 0.42 * size], [0.21 * size, at.y + 0.52 * size], [0.2 * size, at.y + 0.68 * size], [0, at.y + 0.78 * size]], 7, stone);
  at.box(site.details, 0, 0.16 * size, 0.18 * size, 0.16 * size, 0.45 * size, 0.6 * size, stone);
}

/** A pair of doors in a stone frame. The gods or dragons on them are gold on black. */
function doors({ mesh, details }: Site, at: Place, u: number, wide: number, high: number, picture: 'dragons' | 'gods' | 'plain' | 'open', base = 0.45): void {
  at.box(mesh, u, 0.06, wide + 0.36, 0.16, base, high + 0.2, FRAME);
  at.box(mesh, u, 0.1, wide, 0.14, base + 0.08, high, picture === 'plain' ? RED : DARK);
  for (const s of [-1, 1]) {
    const c = u + (s * wide) / 4;
    const w = wide * 0.2;
    const tall = high - base;
    const h = (t: number): number => base + tall * t;
    if (picture === 'dragons') {
      // A dragon coiling up each leaf.
      const body = Array.from({ length: 13 }, (_, i): V3 => at.at(c + Math.sin((i / 12) * 9) * w * 0.75 * s, 0.19, h(0.1 + (i / 12) * 0.76)));
      details.tube(body, (t) => 0.035 + 0.05 * Math.sin(Math.min(1, t * 1.1) * Math.PI), 4, GOLD);
      at.patch(details, c - w, c + w, h(0.03), h(0.08), 0.18, GOLD);
    } else if (picture === 'gods') {
      const cloth = paint('#8c5a2c');
      const figure: P[] = [[c - w * 0.85, h(0.05)], [c + w * 0.85, h(0.05)], [c + w * 0.95, h(0.5)], [c + w * 0.6, h(0.66)], [c - w * 0.6, h(0.66)], [c - w * 0.95, h(0.5)]];
      for (let i = 1; i + 1 < figure.length; i++) {
        const [p, q, r] = [figure[0]!, figure[i]!, figure[i + 1]!];
        details.sheet([[at.at(p[0], 0.18, p[1]), at.at(q[0], 0.18, q[1])], [at.at(p[0], 0.18, p[1]), at.at(r[0], 0.18, r[1])]], cloth, [1, 1], true);
      }
      at.patch(details, c - w * 0.32, c + w * 0.32, h(0.67), h(0.77), 0.19, paint('#c79a72'));
      at.patch(details, c - w * 0.45, c + w * 0.45, h(0.77), h(0.86), 0.19, GOLD);
      at.patch(details, c - w * 0.6, c + w * 0.6, h(0.42), h(0.46), 0.19, GOLD);
      at.patch(details, c - w * 0.18, c + w * 0.18, h(0.1), h(0.42), 0.19, paint('#4d6f73'));
    }
  }
  at.patch(details, u - 0.015, u + 0.015, base + 0.08, high, 0.185, paint('#0f0e0d'));
}

/** A round stone window with a pierced pattern. */
function wheel({ details }: Site, at: Place, u: number, h: number, r: number): void {
  const ring = (k: number, v: number): V3[] => Array.from({ length: 17 }, (_, i) => at.at(u + Math.cos((i / 16) * Math.PI * 2) * k, v, h + Math.sin((i / 16) * Math.PI * 2) * k));
  details.sheet([ring(r, 0.03), ring(0, 0.03)], DARK, [1, 1], true);
  details.tube(ring(r + 0.03, 0.03), 0.05, 4, FRAME);
  for (const k of [0.36, 0.7]) details.tube(ring(r * k, 0.05), 0.025, 3, FRAME);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI;
    details.tube([at.at(u + Math.cos(a) * r, 0.05, h + Math.sin(a) * r), at.at(u - Math.cos(a) * r, 0.05, h - Math.sin(a) * r)], 0.022, 3, FRAME);
  }
}

/** Gilded carving under the eaves, with lotus drops. */
function carving({ details }: Site, at: Place, u0: number, u1: number, h: number, drops: number[]): void {
  const n = Math.round((u1 - u0) / 0.3);
  for (let i = 0; i < n; i++) {
    const u = u0 + ((u1 - u0) * (i + 0.5)) / n;
    at.box(details, u, 0, 0.25, 0.07, h - 0.12 - (i % 2) * 0.05, h + 0.1 + (i % 3) * 0.03, i % 4 ? GOLD : paint('#7a2f22'), undefined, false);
  }
  for (const u of drops) {
    const [x, z] = at.p(u, 0.12);
    const y = at.y + h;
    details.turned(x, z, [[0.04, y - 0.62], [0.13, y - 0.52], [0.1, y - 0.36], [0.17, y - 0.24], [0.1, y - 0.1], [0.14, y + 0.05], [0.08, y + 0.35]], 7, GOLD);
  }
}

/** An iron or wooden fence between two posts. */
function fence({ mesh, details }: Site, at: Place, u0: number, u1: number, base: number, high: number, p: Paint, wide = 0.035): void {
  const m = (u0 + u1) / 2;
  for (const h of [0.12, high * 0.72]) at.box(mesh, m, 0, u1 - u0, 0.05, base + h, base + h + 0.06, p);
  const n = Math.round((u1 - u0) / (wide * 4.6));
  for (let i = 0; i <= n; i++) at.box(details, u0 + ((u1 - u0) * i) / n, 0, wide, wide, base, base + high * (i % 2 ? 0.93 : 1), p, undefined, false);
}

/** The entrance hall of the temple, 16 m wide. */
function entrance(site: Site, at: Place, fine: boolean): void {
  const { mesh, details } = site;
  const base = 0.45;
  mesh.floor(at.moved(0, -3.2).ring(16.6, 7), at.y + base, GRANITE);
  mesh.walls(at.moved(0, -3.2).ring(16.6, 7), at.y - 0.2, at.y + base, GRANITE);
  for (const [u, wide] of [[0, 4], [-5.4, 2.6], [5.4, 2.6]] as const) for (const [i, h] of [0.3, 0.15].entries()) at.box(mesh, u, 0.45 + i * 0.3, wide, 0.32, -0.1, h, GRANITE);
  for (const back of [false, true]) {
    const wall = back ? new Place(...at.p(0, -5), at.y, -at.ux, -at.uz) : at.moved(0, -2);
    wall.patch(mesh, -7.9, 7.9, base, 3.7, 0, back ? PLASTER : WALL);
    wall.box(mesh, 0, 0.06, 15.8, 0.14, 3.25, 3.7, TIMBER);
    doors(site, wall, 0, 1.5, 3.2, 'dragons');
    if (back && !fine) continue;
    for (const s of [-1, 1]) {
      doors(site, wall, s * 2.06, 1.1, 2.95, 'gods');
      doors(site, wall, s * 5.46, 1.15, 2.67, 'gods');
      for (const u of [4, 6.72]) wheel(site, wall, s * u, 2.22, 0.43);
      wall.box(details, s * 1.15, 0.05, 0.24, 0.06, 0.6, 3.1, paint('#a19b8d'));
      wall.box(details, s * 3.1, 0.05, 0.22, 0.06, 0.6, 3.1, paint('#a19b8d'));
    }
  }
  for (const s of [-1, 1]) {
    // The stone post at each corner carries a lion, with a painted wall behind it.
    at.box(mesh, s * 7.85, -0.3, 0.62, 0.62, -0.1, 2.6, GRANITE);
    lion(site, at.moved(s * 7.85, -0.3, 2.6), 0.9);
    at.box(mesh, s * 7.95, -3.4, 0.36, 5.8, 0.3, 4.1, TIMBER);
    at.box(mesh, s * 7.95, -3.4, 0.42, 5.8, 0.3, 1.2, DADO);
    for (const u of [3.08, 7.3]) {
      for (const v of [-0.78, -6]) at.column(mesh, s * u, v, base, 3.75, u < 4 ? 0.21 : 0.16, u < 4 ? GRANITE : TIMBER, 8);
    }
    // Dragons carved round the two middle columns.
    const [x, z] = at.p(s * 3.08, -0.78);
    details.tube(Array.from({ length: 19 }, (_, i): V3 => [x + Math.cos(i * 0.9 * s) * 0.24, at.y + 0.75 + i * 0.13, z + Math.sin(i * 0.9 * s) * 0.24]), (t) => 0.05 + 0.05 * Math.sin(t * Math.PI), 5, paint('#b3aea0'));
    details.prism(circle(x, z, 0.3, 8), at.y + base, at.y + 0.72, GRANITE);
    fence(site, at.moved(0, -0.72), s > 0 ? 3.3 : -7.5, s > 0 ? 7.5 : -3.3, base, 1.3, IRON);
    lantern(details, ...at.at(s * 2.08, -0.35, 3.5), 0.33);
  }
  fence(site, at.moved(0, -0.72), -2.85, 2.85, base, 1.3, IRON);
  at.box(mesh, 0, -0.78, 15.4, 0.2, 3.3, 3.55, TIMBER);
  at.box(details, 0, -0.5, 0.62, 0.08, 3.12, 3.74, paint('#23201d'), GOLD);
  for (let i = 0; i < 3; i++) at.box(details, 0, -0.45, 0.2, 0.04, 3.19 + i * 0.18, 3.32 + i * 0.18, GOLD);
  carving(site, at.moved(0, -0.62), -7.4, -3.4, 3.2, [-7.3, -5.9, -4.4]);
  carving(site, at.moved(0, -0.62), 3.4, 7.4, 3.2, [4.4, 5.9, 7.3]);
  carving(site, at.moved(0, -0.6), -3, 3, 3.42, [-3.05, -1.7, 1.7, 3.05]);

  const roof = at.moved(0, -3.25);
  for (const s of [-1, 1]) {
    const inner: P = [0, 2];
    const flip = ([p, q]: P): P => (s > 0 ? [p, q] : [q, p]);
    const crown = sweptRoof(site, roof, { rolls: fine ? 'both' : 'front', span: s > 0 ? [2.9, 7.5] : [-7.5, -2.9], half: 3.95, eave: 3.62, rise: 1.85, hips: flip([0, 1.8]), curl: flip([0, 0.4]), sweep: flip([0, 1.6]), tips: flip(inner).map((v) => v * 0.78) as P });
    ridgeDragon(details, roof.moved(s * 7.6, 0, crown(s * 7.6) - 0.05), -s, 0.82);
  }
  roof.box(mesh, 0, 0, 5.9, 3, 3.4, 4.4, TIMBER);
  const crown = sweptRoof(site, roof, { rolls: fine ? 'both' : 'front', span: [-3.05, 3.05], half: 3.95, eave: 3.82, rise: 2.25, curl: [0.16, 0.16], sweep: [1, 1], tips: [1.2, 1.2] });
  for (const s of [-1, 1]) ridgeDragon(details, roof.moved(s * 2.85, 0, crown(2.85) - 0.05), -s, 1);
  pearl(details, roof.moved(0, 0, crown(0) - 0.02), 0.34);
}

/** A stretch of the street wall: a framed panel over a row of green tiles and a dark dado. */
function panel({ mesh, details }: Site, at: Place, u0: number, u1: number, back: number): void {
  const [m, w] = [(u0 + u1) / 2, Math.abs(u1 - u0)];
  at.box(mesh, m, back, w, 0.3, 0, 2.4, PLASTER);
  at.box(mesh, m, back, w, 0.4, 0, 0.85, DADO);
  at.box(details, m, back + 0.17, w - 0.3, 0.04, 1.05, 2.05, PANEL);
  const n = Math.round(w / 0.25);
  for (let i = 0; i < n; i++) at.box(details, Math.min(u0, u1) + (w * (i + 0.5)) / n, back + 0.2, 0.21, 0.04, 0.68, 0.84, paint(i % 2 ? '#5f8a62' : '#7fa07c'));
}

/**
 * The street wall beside the entrance: a panel, a gate under a roof of its own, a panel, a window
 * of upright slats and another panel. `s` is the side. Both sides are alike, measured from two photos.
 */
function gate(site: Site, at: Place, s: number, fine: boolean): void {
  const { mesh, details } = site;
  const back = -0.35;
  panel(site, at, s * 8.4, s * 10.4, back);
  panel(site, at, s * 13.35, s * 15.25, back);
  panel(site, at, s * 16.7, s * 17.85, back);
  at.box(mesh, s * 15.97, back - 0.08, 1.5, 0.1, 0.85, 2.4, TIMBER);
  at.box(mesh, s * 15.97, back, 1.5, 0.4, 0, 0.85, DADO);
  for (let i = 0; i < 7; i++) at.box(details, s * (15.4 + i * 0.19), back + 0.08, 0.06, 0.08, 0.85, 2.4, PANEL);
  for (const [u, w] of [[9.4, 2.1], [15.6, 4.6]] as const) at.box(mesh, s * u, back, w, 0.5, 2.4, 2.62, COPING);
  // Black posts on stone feet. Between them two leaves with pale panels, the wide one further from the entrance.
  for (const u of [10.55, 13.2]) {
    at.box(mesh, s * u, back + 0.05, 0.26, 0.36, 0, 1.15, GRANITE);
    at.box(mesh, s * u, back + 0.05, 0.24, 0.34, 1.15, 2.75, DARK);
  }
  at.box(mesh, s * 11.87, back - 0.05, 2.5, 0.14, 0.12, 2.75, DARK);
  at.box(mesh, s * 11.87, back + 0.05, 2.5, 0.5, 0, 0.12, GRANITE);
  for (const [u, w] of [[11.35, 0.42], [12.4, 0.95]] as const) for (const [h0, h1] of [[0.25, 1.05], [1.2, 2.1], [2.35, 2.62]] as const) at.box(details, s * u, back + 0.04, w, 0.04, h0, h1, PANEL);
  // The ends of its roof are capped by thick rounded bands, and have white gables.
  const roof = at.moved(s * 11.87, -1.2);
  sweptRoof(site, roof, { rolls: fine ? 'both' : 'front', span: [-1.55, 1.55], half: 1.6, eave: 2.75, rise: 0.78, curl: [0.02, 0.02], sweep: [0.03, 0.03], tips: [0.02, 0.02], crest: 0.2, look: { ...TEMPLE, gable: PLASTER } });
  const vs = [-1.62, -1.1, -0.7, -0.4, -0.2, 0, 0.2, 0.4, 0.7, 1.1, 1.62];
  for (const e of [-1, 1]) {
    const line = (u: number, up: number): V3[] => vs.map((v) => roof.at(e * u, v, 2.75 + 0.78 * profile(1 - Math.abs(v) / 1.62) + up + 0.16 * Math.exp(-((v / 0.4) ** 2))));
    outward(mesh, roof, [line(1.36, 0.06), line(1.36, 0.3)], [-e, 0, 0], RIDGE, [1, 1], false);
    outward(mesh, roof, [line(1.36, 0.3), line(1.8, 0.3)], [0, 1, 0], RIDGE, [1, 1], false);
    outward(mesh, roof, [line(1.8, 0.3), line(1.8, 0.1)], [e, 0, 0], RIDGE, [1, 1], false);
    outward(mesh, roof, [line(1.79, 0.1), line(1.79, -0.06)], [e, 0, 0], PALE, [1, 1], false);
    outward(mesh, roof, [line(1.78, -0.06), line(1.78, -0.22)], [e, 0, 0], EAVE, [1, 1], false);
    outward(mesh, roof, [line(1.8, 0.3), line(1.8, -0.22)], [-e, 0, 0], EAVE, [1, 1], false);
  }
}

/** A small temple beside the big one: a gate hall and an eight-sided pagoda behind it. */
function neighbour(site: Site, at: Place, look: Look, pagodaV: number, tall: number, fine: boolean): void {
  const { mesh, details } = site;
  const base = 0.4;
  // Keng Teck Whay stands open by day, between black posts, and has no fence.
  const north = look === NORTH;
  mesh.floor(at.moved(0, -2.2).ring(8.2, 5), at.y + base, GRANITE);
  mesh.walls(at.moved(0, -2.2).ring(8.2, 5), at.y - 0.2, at.y + base, GRANITE);
  at.box(mesh, 0, 0.5, 3.4, 0.34, -0.1, 0.2, GRANITE);
  for (const back of [false, true]) {
    const wall = back ? new Place(...at.p(0, -3.5), at.y, -at.ux, -at.uz) : at.moved(0, -1.8);
    wall.patch(mesh, -3.75, 3.75, base, 3.95, 0, back ? RED : WALL);
    doors(site, wall, 0, 1.32, 3.05, back ? 'plain' : north ? 'open' : 'dragons', base);
    for (const s of [-1, 1]) {
      doors(site, wall, s * 2.62, 0.95, 2.95, back ? 'plain' : north ? 'open' : 'gods', base);
      wall.box(details, s * 1.24, 0.06, 0.55, 0.06, 1.2, 2.9, paint('#6d7f8a'));
      wall.box(details, s * 1.24, 0.1, 0.36, 0.04, 1.35, 2.75, paint('#b9b4a6'));
    }
  }
  for (const s of [-1, 1]) {
    at.box(mesh, s * 3.68, -0.25, 0.42, 0.5, -0.1, 2.62, GRANITE);
    at.box(mesh, s * 3.68, -0.25, 0.34, 0.4, 2.62, 3.9, RED);
    at.box(mesh, s * 3.78, -2.1, 0.24, 3.6, 0, 4.2, RED);
    at.box(mesh, s * 1.82, -0.5, 0.28, 0.28, base, 3.8, north ? DARK : GRANITE);
    if (!north) fence(site, at.moved(0, -0.5), s > 0 ? 1.95 : -3.5, s > 0 ? 3.5 : -1.95, base, 1.25, RED, 0.06);
  }
  if (!north) fence(site, at.moved(0, -0.5), -1.7, 1.7, base, 1.25, RED, 0.06);
  at.box(mesh, 0, -0.5, 7.2, 0.18, 3.5, 3.75, TIMBER);
  carving(site, at.moved(0, -0.35), -3.4, 3.4, 3.62, [-3.4, -1.8, 1.8, 3.4]);

  const roof = at.moved(0, -2.05);
  for (const s of [-1, 1]) {
    const flip = (p: P): P => (s > 0 ? p : [p[1], p[0]]);
    sweptRoof(site, roof, { rolls: fine ? 'both' : 'front', span: s > 0 ? [1.95, 3.6] : [-3.6, -1.95], half: 2.75, eave: 3.92, rise: 1.35, hips: flip([0, 1.4]), curl: flip([0, 0.3]), sweep: flip([0, 1.15]), tips: flip([0, 0.95]), look, crest: 0.45 });
  }
  roof.box(mesh, 0, 0, 3.9, 2, 3.6, 4.4, TIMBER);
  const crown = sweptRoof(site, roof, { rolls: fine ? 'both' : 'front', span: [-2.05, 2.05], half: 2.75, eave: 4.1, rise: 1.6, curl: [0.1, 0.1], sweep: [0.88, 0.88], tips: [0.78, 0.78], look, crest: 0.5 });
  for (const s of [-1, 1]) ridgeDragon(details, roof.moved(s * 1.75, 0, crown(1.75) - 0.05), -s, 0.95, north ? '#4f9a72' : undefined);
  pearl(details, roof.moved(0, 0, crown(0) - 0.02), 0.36);

  // The pagoda: open below, then two storeys behind stone balconies.
  const k = tall / 12.3;
  const [x, z] = at.p(0, pagodaV);
  const y = at.y;
  const yaw = Math.PI / 8 + Math.atan2(at.uz, at.ux);
  const eight = (r: number): P[] => Array.from({ length: 8 }, (_, i): P => [x + Math.cos(yaw - (i / 8) * Math.PI * 2) * r, z + Math.sin(yaw - (i / 8) * Math.PI * 2) * r]);
  const style: RoofStyle = { tiles: look.pans, ridge: '#5b6163', under: '#7e2a24', gable: '#c9c4b6', edge: '#7e2a24' };
  mesh.prism(eight(4), y - 0.2, y + 0.4, GRANITE);
  for (const p of eight(3.35)) mesh.walls(circle(p[0], p[1], 0.17, 6), y + 0.4, y + 4.2 * k, RED);
  for (const p of eight(2.2)) mesh.walls(circle(p[0], p[1], 0.17, 6), y + 0.4, y + 5 * k, DARK);
  const tier = (r: number, low: number, high: number): void => {
    const ring = eight(r);
    ring.forEach((a, i) => timberWall(mesh, details, a, ring[(i + 1) % 8]!, y + low * k, y + high * k, { wall: '#8f2f28', timber: '#5a211c', panel: '#7e2a24', lattice: '#c79a45' }, 1.2));
  };
  tier(2.45, 5, 7.4);
  tier(1.85, 7.9, 9.8);
  const eaves = (r: number, low: number, out: number, rise: number, inner: number): void => {
    const ring = eight(r);
    skirt(mesh, ring, y + low * k, out, rise * k, 0.32, style, inner);
    // Round tiles on every side, and curled leaves on the corners.
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % 8]!;
      const [far, near] = [(r + out / Math.cos(Math.PI / 8)) / r, (r - inner / Math.cos(Math.PI / 8)) / r];
      const n = Math.round((Math.hypot(b[0] - a[0], b[1] - a[1]) * far) / (fine ? 0.42 : 0.55));
      for (let j = 1; j < n; j++) {
        const t = j / n;
        const point = (f: number, h: number): V3 => [x + (a[0] + (b[0] - a[0]) * t - x) * f, h, z + (a[1] + (b[1] - a[1]) * t - z) * f];
        const edge = 0.32 * Math.max(0, 1 - (Math.min(t, 1 - t) * n * (fine ? 0.42 : 0.55)) / 3.4) ** 2;
        const steps = [point(far, y + low * k + edge + 0.03), point((far + near) / 2, y + low * k + rise * k * 0.4 + edge / 2 + 0.03), point(near, y + (low + rise) * k + 0.03)];
        details.tube(steps, 0.06, fine ? 5 : 3, { facade: 'plain', colour: look.rolls });
      }
      const [cx, cz] = [x + (a[0] - x) * far, z + (a[1] - z) * far];
      curls(details, new Place(cx, cz, y + low * k + 0.4, a[0] - x, a[1] - z), 1, 0.8, fine);
    });
  };
  eaves(3.35, 4.05, 1.1, 1.15, 0.7);
  eaves(2.45, 7.1, 0.85, 0.75, 0.5);
  eaves(1.85, 9.45, 0.9, 1.5, 1.45);
  for (const [r, low, high] of [[2.85, 5.1, 5.95], [2.25, 7.8, 8.65]] as const) {
    const ring = eight(r);
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % 8]!;
      const face = new Face(site, b, a);
      const l = face.length;
      face.slab(0, l, y + low * k, y + low * k + 0.16, 0, 0.16, PLASTER);
      face.slab(0, l, y + high * k - 0.12, y + high * k, 0, 0.2, PLASTER);
      face.quad(0.1, l - 0.1, y + low * k + 0.16, y + high * k - 0.12, -0.02, paint('#4d7f6c'));
      for (const u of [0, l / 2]) face.slab(u - 0.07, u + 0.07, y + low * k, y + high * k, 0, 0.18, PLASTER, details);
    });
    mesh.floor(ring, y + low * k + 0.02, GRANITE);
  }
  const gourd = paint(north ? '#a63f33' : '#5b656b');
  const h = (v: number): number => y + v * k;
  mesh.turned(x, z, [[0.5, h(10.75)], [0.42, h(11.02)], [0.28, h(11.06)], [0.44, h(11.3)], [0.36, h(11.55)], [0.16, h(11.7)], [0.27, h(11.88)], [0.12, h(12.05)], [0.13, h(12.3)]], 10, gourd);
}

/** A wall with a dark coping from one spot to another. */
function yardWall({ mesh }: Site, at: Place, [u0, v0]: P, [u1, v1]: P, high: number): void {
  const [a, b] = [at.p(u0, v0), at.p(u1, v1)];
  const m = new Place((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, at.y, b[0] - a[0], b[1] - a[1]);
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  m.box(mesh, 0, 0, l, 0.3, -0.1, high, PLASTER);
  m.box(mesh, 0, 0, l + 0.1, 0.5, high, high + 0.2, COPING);
}

/**
 * The main hall. Its middle rises through the lower roof as a storey of its own, so the front
 * shows two roofs, one over the other. Measured from a photo in the court and one from the street.
 * No photo shows the back, so it repeats the front without the columns.
 */
function mainHall(site: Site, at: Place, fine: boolean): void {
  const { mesh, details } = site;
  const base = 0.66;
  // From here v runs out to the court, from the line of the ridge.
  const hall = at.moved(0, -21.24);
  const front = 4.59;
  mesh.floor(hall.moved(0, 0.3).ring(15.6, 11.1), hall.y + base, GRANITE);
  mesh.walls(hall.moved(0, 0.3).ring(15.6, 11.1), hall.y + 0.2, hall.y + base, GRANITE);
  for (const u of fine ? [-4.7, -2, 2, 4.7] : []) hall.box(mesh, u, 6, 0.95, 0.34, 0.2, 0.46, GRANITE);

  // The lower roof is a gabled one: its sides stand on orange walls, white and bare within.
  const side = 7.9;
  const verge = (v: number): number => 4.42 + 1.15 * (1 - Math.min(1, Math.abs(v) / 4.4) ** 1.2);
  for (const s of [-1, 1]) {
    const steps = [-4.4, -3, -1.5, 0, 1.5, 3, 4.4];
    const row = (u: number, h: (v: number) => number): V3[] => steps.map((v) => hall.at(s * u, v, h(v)));
    outward(mesh, hall, [row(side, () => 0.2), row(side, verge)], [s, 0, 0], ORANGE);
    outward(mesh, hall, [row(side - 0.3, () => base), row(side - 0.3, () => 4.2)], [-s, 0, 0], PLASTER);
    for (const v of [-4.4, 4.4]) hall.box(mesh, s * (side - 0.15), v, 0.3, 0.12, 0.2, verge(v), PLASTER);
    hall.box(mesh, s * (side + 0.02), 0, 0.08, 8.8, 0.3, 1.3, DADO);
    hall.box(mesh, s * (side + 0.04), 0, 0.08, 8.8, 1.22, 1.32, paint('#5f8a62'));
    // An arched opening from the porch to the side court.
    const arch: P[] = [[-0.55, base], [0.55, base], ...Array.from({ length: 7 }, (_, i): P => [0.55 * Math.cos((i / 6) * Math.PI), 2.35 + 0.55 * Math.sin((i / 6) * Math.PI)])];
    for (const [u, out] of [[side + 0.08, s], [side - 0.32, -s]] as const) {
      const fan = [...arch, arch[0]!].map(([v, h]) => hall.at(s * u, 3.4 + v, h));
      outward(mesh, hall, [fan, fan.map(() => hall.at(s * u, 3.4, 1.5))], [out, 0, 0], DARK);
    }
    outward(mesh, hall, [row(5.3, (v) => verge(v) + 0.25), row(side + 0.25, (v) => verge(v) + 0.1)], [0, 1, 0], { facade: 'tiles', colour: PANS }, [3, 1]);
    outward(mesh, hall, [row(side + 0.25, (v) => verge(v) - 0.12), row(side + 0.25, (v) => verge(v) + 0.22)], [s, 0, 0], PALE);
    outward(mesh, hall, [row(side - 0.1, (v) => verge(v) + 0.23), row(side + 0.27, (v) => verge(v) + 0.23)], [0, 1, 0], RIDGE);
  }
  hall.box(mesh, 0, -4.3, 15.6, 0.2, base, 4.4, ORANGE);
  hall.patch(mesh, -7.6, 7.6, base, 4.2, -4.15, TIMBER);

  // The slope over the porch runs out past the side walls, and its corners sweep up.
  const eave = (u: number): number => 4 + 1.19 * Math.min(1, Math.abs(u) / 9.14) ** 5;
  const reach = [-9.14, -8.4, -7.4, -6, -4, -2, 0, 2, 4, 6, 7.4, 8.4, 9.14];
  for (const s of [1, -1]) {
    const line = (v: number, up: number, part: number): V3[] => reach.map((u) => hall.at(u * (1 - 0.1 * part), s * v, up + eave(u) - 4));
    const [out, top] = [5.77, 3.75];
    outward(mesh, hall, [line(out, 4, 0), line(4.85, 4.42, 0.5), line(top, 5.2, 1)], [0, 1, 0], { facade: 'tiles', colour: PANS }, [7, 1]);
    outward(mesh, hall, [line(out, 3.8, 0), line(top, 4.9, 1)], [0, -1, 0], RED);
    outward(mesh, hall, [line(out, 3.76, 0), line(out, 4, 0)], [0, 0, s], EAVE);
    if (fine) {
      const n = 44;
      for (let i = 0; i < n; i++) {
        const u = -8.8 + (17.6 * (i + 0.5)) / n;
        const lift = eave(u) - 4;
        const roll = (off: number, up: number): V3[] => ([[out + 0.03, 4, 0], [4.85, 4.42, 0.5], [top, 5.2, 1]] as const).map(([v, h, part]) => hall.at(u * (1 - 0.1 * part) + off, s * v, h + lift + up));
        const tent = [roll(-0.075, 0), roll(0, 0.1), roll(0.075, 0)];
        details.sheet(s > 0 ? tent.reverse() : tent, paint(GREEN));
        const [x, y, z] = hall.at(u, s * (out + 0.045), 4 + lift);
        details.box(x, z, hall.ux, hall.uz, 0.17, 0.05, y - 0.1, y + 0.1, paint('#4d8a68'));
      }
    }
    // The band of porcelain along the top of it, whose ends turn up under the upper eaves.
    const [low, high] = [5.05, 5.57];
    const lift = (u: number): number => 0.55 * (Math.abs(u) / 7.3) ** 6;
    const us = [-7.3, -6.6, -5.6, -3, 0, 3, 5.6, 6.6, 7.3];
    const band = (v: number, h: number): V3[] => us.map((u) => hall.at(u, s * v, h + lift(u)));
    outward(mesh, hall, [band(3.98, low), band(3.98, high)], [0, 0, s], paint('#8d9a9b'));
    outward(mesh, hall, [band(4.06, high), band(3.6, high)], [0, 1, 0], RIDGE);
    outward(mesh, hall, [band(3.6, low), band(3.6, high)], [0, 0, -s], paint('#8d9a9b'));
    const colours = ['#a8604a', '#5f8f74', '#5f7d96', '#c2a45c', '#b98a94', '#dcd6c6'];
    const n = 44;
    if (fine) for (let i = 0; i < n; i++) hall.box(details, -6.2 + (12.4 * (i + 0.5)) / n, s * 4, 0.16, 0.05, low + 0.2 + (i % 2) * 0.06, low + 0.36 + (i % 2) * 0.06, paint(colours[(i * 5) % 6]!), undefined, false);
    for (const k of [-1, 1]) {
      if (s < 0 && !fine) continue;
      curls(details, hall.moved(k * 9.05, s * 5.7, 5.25), k, 0.8, fine);
      curls(details, hall.moved(k * 7.1, s * 3.8, 6), k, 0.6, fine);
      mesh.tube([[8.2, 3.8, 5.5], [8.7, 4.85, 5.05], [9.12, 5.75, 5.28]].map(([u, v, h]) => hall.at(k * u!, s * v!, h!)), 0.12, 5, RIDGE);
    }
  }

  // The upper storey is a band of dark timber with gilded drops, under a roof of its own.
  hall.box(mesh, 0, 0, 11.2, 7, 4.6, 6.82, paint('#3a201c'));
  for (const s of [1, -1]) {
    if (fine) for (let i = 0; i < 10; i++) hall.box(details, -4.95 + i * 1.1, s * 3.54, 0.12, 0.08, 5.7, 6.4, TIMBER);
    if (!fine) continue;
    for (const u of [-6.1, -2.9, 2.9, 6.1]) {
      const [x, z] = hall.p(u, s * (Math.abs(u) > 5 ? 3.7 : 3.95));
      details.turned(x, z, [[0.04, hall.y + 5.75], [0.13, hall.y + 5.85], [0.1, hall.y + 6], [0.17, hall.y + 6.12], [0.1, hall.y + 6.25], [0.08, hall.y + 6.6]], 7, GOLD);
    }
  }
  const crown = sweptRoof(site, hall, { rolls: fine ? 'both' : 'none', span: [-5.6, 5.6], half: 4.33, eave: 6.44, rise: 3.12, hips: [1.46, 1.46], curl: [0.89, 0.89], sweep: [1.16, 1.16], tips: [0.64, 0.64] });
  for (const s of [-1, 1]) ridgeDragon(details, hall.moved(s * 5.19, 0, crown(5.19) - 0.05), -s, 0.95);
  if (fine) pearl(details, hall.moved(0, 0, crown(0) - 0.02), 0.36);

  // The porch: two pillars carved with dragons and two square ones, all of granite, under gilded brackets.
  for (const s of [-1, 1]) {
    const [x, z] = hall.p(s * 2.88, front);
    hall.column(mesh, s * 2.88, front, base, 3.2, 0.21, GRANITE, 8);
    details.prism(circle(x, z, 0.3, 8), hall.y + base, hall.y + base + 0.24, GRANITE);
    if (fine) details.tube(Array.from({ length: 19 }, (_, i): V3 => [x + Math.cos(i * 0.9 * s) * 0.24, hall.y + 0.95 + i * 0.12, z + Math.sin(i * 0.9 * s) * 0.24]), (t) => 0.05 + 0.05 * Math.sin(t * Math.PI), 5, paint('#b3aea0'));
    hall.box(mesh, s * 5.83, front, 0.32, 0.32, base, 3.2, GRANITE);
    for (const u of [2.88, 5.83]) {
      hall.box(mesh, s * u, front, 0.3, 0.3, 3.2, 4.3, TIMBER);
      hall.box(details, s * u, front + 0.3, 1.1, 0.12, 3.62, 3.84, GOLD);
      hall.box(details, s * u, front + 0.3, 0.6, 0.14, 3.42, 3.62, GOLD);
      const [dx, dz] = hall.p(s * u, front + 0.42);
      if (fine) details.turned(dx, dz, [[0.04, hall.y + 2.98], [0.14, hall.y + 3.08], [0.1, hall.y + 3.24], [0.17, hall.y + 3.36], [0.1, hall.y + 3.5], [0.08, hall.y + 3.75]], 7, GOLD);
    }
    // Dark posts inside, and two with gilded fronts beside the way in.
    if (fine) for (const v of [2.2, -1.2]) for (const u of [2.6, 5.6]) hall.column(mesh, s * u, v, base, 4.4, 0.17, DARK, 6);
    hall.box(mesh, s * 1.95, 2.9, 0.2, 0.16, base, 3.5, GOLD);
    if (fine) for (const u of [0.35, 1]) lantern(details, ...hall.at(s * u, front, 3.55), 0.22);
  }
  hall.box(mesh, 0, front, 15.3, 0.22, 3.6, 3.86, TIMBER);
  hall.box(details, 0, 2.9, 4.2, 0.08, 3.2, 3.45, GOLD);
  // The altar, in the dark at the back.
  hall.box(mesh, 0, -3.2, 5, 1, base, 1.7, paint('#8a2f2a'));
  hall.box(mesh, 0, -3.9, 5.2, 0.2, 1.7, 4, paint('#2b3a5c'));
  hall.box(details, 0, -3.7, 2.2, 0.2, 1.7, 3.3, GOLD);
  if (fine) burner(site, at.moved(0, -13.29));
}

/** The bronze incense burner in the court: a bowl on legs, and over it a small house with two roofs. */
function burner({ mesh, details }: Site, at: Place): void {
  const bronze = paint('#6f6555');
  const roof = paint('#8b9690');
  at.box(mesh, 0, 0, 1.75, 1.2, 0.3, 0.42, GRANITE);
  for (const u of [-0.55, 0.55]) for (const v of [-0.32, 0.32]) at.box(mesh, u, v, 0.2, 0.18, 0.42, 0.85, bronze);
  const tier = (w: number, d: number, h: number): V3[] => at.ring(w, d).map(([x, z]): V3 => [x, at.y + h, z]);
  const loop = (r: V3[]): V3[] => [...r, r[0]!];
  outward(mesh, at, [loop(tier(0.95, 0.6, 0.75)), loop(tier(1.5, 1, 1.05)), loop(tier(1.35, 0.9, 1.35))], [0, -1, 0], bronze);
  at.box(mesh, 0, 0, 1.4, 0.95, 1.35, 1.45, bronze);
  for (const s of [-1, 1]) details.tube([[0.72, 1.2], [0.9, 1.3], [0.86, 1.5], [0.98, 1.68]].map(([u, h]) => at.at(s * u!, 0, h!)), 0.06, 5, bronze);
  at.box(mesh, 0, 0, 1.05, 0.7, 1.45, 2.45, DARK);
  for (const v of [-0.36, 0.36]) at.box(details, 0, v, 0.85, 0.03, 1.5, 2.3, GOLD);
  for (const [w, d, h, up] of [[1.85, 1.35, 2.4, 0.28], [1.5, 1.05, 2.88, 0.32]] as const) {
    outward(mesh, at, [loop(tier(w, d, h)), loop(tier(w * 0.78, d * 0.55, h + up * 0.45)), loop(tier(w * 0.66, 0.1, h + up))], [0, 1, 0], roof);
    outward(mesh, at, [loop(tier(w, d, h - 0.02)), loop(tier(0.8, 0.5, h))], [0, -1, 0], DARK);
    for (const s of [-1, 1]) for (const v of [-1, 1]) details.tube([at.at((s * w) / 2, (v * d) / 2, h), at.at(s * (w / 2 + 0.07), v * (d / 2 + 0.05), h + 0.13)], 0.04, 4, roof);
  }
  at.box(mesh, 0, 0, 0.85, 0.5, 2.6, 2.88, DARK);
}

/** What lies behind the entrance: the main hall between two small wings, a long wing on either side, and the rear hall. */
function courts(site: Site, at: Place, fine: boolean): void {
  const { mesh, details } = site;
  mesh.floor(at.moved(0, -26.6).ring(29.4, 39.6), at.y + 0.3, paint('#b9a596'));
  mainHall(site, at, fine);
  // No photo shows the rear hall, so it is a plain house with a plain roof.
  const rear = at.moved(0, -40.5);
  rear.box(mesh, 0, 0, 13, 7.4, 0.3, 4.2, ORANGE);
  sweptRoof(site, rear, { rolls: 'none', span: [-6.8, 6.8], half: 5, eave: 3.9, rise: 2.2, sweep: [0.3, 0.3], tips: [0.2, 0.2], crest: 0.3 });
  for (const s of [-1, 1]) {
    const facing = (u: number, v: number): Place => new Place(...at.p(s * u, v), at.y, s * at.uz, -s * at.ux);
    // The small wing beside the court stands open to it.
    const near = facing(7.9, -10.7);
    // Towards the side court it closes with a row of lattice doors.
    near.box(mesh, 0, -1.5, 7.2, 0.18, 2.6, 3.4, TIMBER);
    near.box(mesh, 0, -1.5, 7.2, 0.2, 0.3, 0.7, GRANITE);
    for (const u of [-3.5, -1.2, 1.2, 3.5]) near.box(mesh, u, -1.5, 0.22, 0.22, 0.6, 3.3, TIMBER);
    for (const u of [-3, -1.75, -0.7, 0.7, 1.75, 3]) {
      near.box(mesh, u, -1.5, 0.52, 0.06, 0.7, 2.6, RED);
      if (fine) for (const v of [-1.54, -1.46]) for (let i = 0; i < 4; i++) near.box(details, u - 0.18 + i * 0.12, v, 0.05, 0.03, 1.5, 2.5, DARK, undefined, false);
    }
    near.box(mesh, 0, 0, 7.2, 3.2, 0.3, 0.6, GRANITE);
    for (const u of [-3.4, -1.2, 1.2, 3.4]) {
      near.box(mesh, u, 1.4, 0.24, 0.24, 0.6, 1, GRANITE);
      near.box(mesh, u, 1.4, 0.2, 0.2, 1, 3.3, TIMBER);
    }
    near.box(mesh, 0, 1.4, 7.2, 0.16, 2.95, 3.25, TIMBER);
    if (fine) for (const u of [-2.3, 2.3]) fence(site, near.moved(0, 1.4), u - 1, u + 1, 0.6, 1.1, RED, 0.06);
    sweptRoof(site, near, { rolls: fine ? 'both' : 'none', span: [-3.6, 3.6], half: 2.4, eave: 3.2, rise: 1, curl: [0.05, 0.05], sweep: [0.35, 0.35], tips: [0.4, 0.4], crest: 0.3 });
    // The long wing runs from the gate to the back. Its gable towards the street shows over the gate.
    const [long, middle] = [42, -23];
    const far = facing(12.9, middle);
    far.box(mesh, 0, -0.55, long, 2.7, 0.3, 3, ORANGE);
    for (const u of [-1, 1]) far.box(mesh, u * (long / 2 - 0.05), 0, 0.2, 3.7, 0.3, 2.9, PLASTER);
    const face = far.moved(0, 0.82);
    face.box(mesh, 0, 0, long, 0.08, 0.3, 1.2, DADO);
    for (let i = 0; i <= 9; i++) far.column(mesh, (i / 9 - 0.5) * (long - 0.4), 1.7, 0.3, 2.75, 0.13, TIMBER, 6);
    sweptRoof(site, far, { rolls: fine ? 'both' : 'none', span: [-long / 2, long / 2], half: 2.35, eave: 2.7, rise: 1, curl: [0.02, 0.02], sweep: [0.05, 0.05], tips: [0.1, 0.1], crest: 0.2, look: { ...TEMPLE, gable: PLASTER } });
  }
  yardWall(site, at, [14.7, -7], [14.7, -32.4], 2.6);
  yardWall(site, at, [7.4, -47], [-35.8, -47.3], 3.6);
  yardWall(site, at, [7.4, -32.4], [7.4, -47], 3);
}

/** The house of the old Chong Hock Girls' School, and the two shophouses that share the mapped outline. */
function school(site: Site, at: Place): void {
  const { mesh, details } = site;
  const blue = paint('#3f82b8');
  const pale = paint('#e8e6de');
  yardWall(site, at, [-30.6, -0.35], [-42.4, -0.35], 2.3);
  yardWall(site, at, [-35.8, -22], [-35.8, -47.3], 3);
  const house = at.moved(-37, -11.5);
  house.box(mesh, 0, 0, 9, 17, 0, 6.3, pale);
  const face = house.moved(0, 8.5);
  face.box(mesh, 0, 0.7, 9, 1.5, 3, 3.25, blue);
  for (const u of [-4.4, -1.5, 1.5, 4.4]) face.box(mesh, u, 1.35, 0.2, 0.2, 0, 6.2, blue);
  for (let i = 0; i < 30; i++) face.box(details, -4.3 + i * 0.297, 1.35, 0.05, 0.05, 3.25, 4.2, blue, undefined, false);
  face.box(mesh, 0, 1.35, 9, 0.1, 4.15, 4.25, blue);
  for (const u of [-3, 0, 3]) for (const [h0, h1] of [[0.1, 2.6], [3.3, 5.6]] as const) face.box(mesh, u, 0.03, 1.5, 0.08, h0, h1, blue);
  const roof = paint('#8a6a58', 'tiles');
  // A plain gable towards the street.
  const [e, r, w, d0, d1] = [6.2, 8.7, 5.1, -9, 10.4];
  for (const s of [-1, 1]) {
    const sheet: V3[][] = [[house.at(s * w, d0, e), house.at(s * w, d1, e)], [house.at(0, d0, r), house.at(0, d1, r)]];
    outward(mesh, house, sheet, [0, 1, 0], roof, [6, 2]);
    house.box(mesh, s * w, (d0 + d1) / 2, 0.1, d1 - d0, e - 0.2, e, blue);
  }
  for (const v of [d0 + 0.6, d1 - 0.4]) outward(mesh, house, [[house.at(-w + 0.3, v, e), house.at(w - 0.3, v, e)], [house.at(0, v, r - 0.1), house.at(0, v, r - 0.1)]], [0, 0, v], blue);

  const [u0, u1, tall] = [-57.6, -42.6, 10.2];
  const shutter = (w1: number, sill: number, head: number): Opening => ({ w: w1, sill: at.y + sill, head: at.y + head, arch: 'flat', depth: 0.18, fill: 'louvres', frame: paint('#6f8a86', 'plain', 'white'), border: 0.1 });
  const corners: P[] = [at.p(u0, 0), at.p(u1, 0), at.p(u1, -22.6), at.p(u0, -22.6)];
  corners.forEach((p, i) => {
    const wall = new Face(site, p, corners[(i + 1) % 4]!);
    const l = wall.length;
    if (i % 2) return wall.quad(0, l, at.y, at.y + tall, 0, pale);
    wall.row(0, l, 3, at.y, at.y + 3.6, pale, { w: 3.9, sill: at.y + 0.05, head: at.y + 3, arch: 'flat', depth: 1.8, fill: 'dark' });
    for (const low of [3.6, 6.9]) wall.row(0, l, 9, at.y + low, at.y + low + 3.3, pale, shutter(0.95, low + 0.7, low + 2.6));
  });
  const row = at.moved((u0 + u1) / 2, -11.3);
  for (const s of [-1, 1]) outward(mesh, row, [[row.at(-7.6, s * 11.9, tall - 0.1), row.at(7.6, s * 11.9, tall - 0.1)], [row.at(-7.6, 0, tall + 2.9), row.at(7.6, 0, tall + 2.9)]], [0, 1, 0], roof, [6, 5]);
  for (const u of [-7.53, -2.5, 2.5, 7.53]) outward(mesh, row, [[row.at(u, -11.6, tall - 0.02), row.at(u, 11.6, tall - 0.02)], [row.at(u, 0, tall + 3.1), row.at(u, 0, tall + 3.1)]], [u, 0, 0], pale);
}

/** `fine` adds the round tiles on the roofs that hardly show from the street. */
export function thianHockKeng(site: Site, fine = false): void {
  const y = groundAt(site, 160, 160);
  const at = new Place(168.25, 156.7, y, 0.476, -0.879);
  entrance(site, at, fine);
  for (const s of [-1, 1]) gate(site, at, s, fine);
  courts(site, at, fine);
  school(site, at);

  // Chong Wen Ge to the south, with a white wall and a green glazed window beside it.
  const south = at.moved(-23.8, -0.25);
  neighbour(site, south, { ...TEMPLE, gable: paint('#a2483c') }, -12, 12.4, fine);
  yardWall(site, at, [-17.85, -0.45], [-19.9, -0.45], 2.5);
  const window = at.moved(-18.97, -0.28);
  window.box(site.details, 0, 0, 0.94, 0.05, 1.05, 2.05, PLASTER);
  for (let i = 0; i < 9; i++) window.box(site.details, ((i % 3) - 1) * 0.28, 0.03, 0.25, 0.05, 1.11 + Math.floor(i / 3) * 0.3, 1.38 + Math.floor(i / 3) * 0.3, paint('#2f6a55'));
  // On its other side a small door stands under a roof of its own.
  const door = at.moved(-29.2, -0.45);
  door.box(site.mesh, 0, 0, 2.6, 0.3, 0, 2.7, PLASTER);
  door.box(site.mesh, 0, 0.06, 1.05, 0.26, 0, 2.05, TIMBER);
  sweptRoof(site, door, { rolls: fine ? 'both' : 'front', span: [-1.5, 1.5], half: 0.9, eave: 2.65, rise: 0.5, curl: [0.02, 0.02], sweep: [0.05, 0.05], tips: [0.1, 0.1], crest: 0.2, look: { ...TEMPLE, gable: PLASTER } });

  // Keng Teck Whay to the north, with a house of two floors at the back of its yard.
  const north = at.moved(22, 0);
  neighbour(site, north, NORTH, -10.4, 12.3, fine);
  yardWall(site, at, [26, -0.45], [26.4, -0.5], 2.5);
  yardWall(site, at, [26.3, -0.45], [26.3, -15.6], 2.6);
  const back = at.moved(20.6, -18.6);
  back.box(site.mesh, 0, 0, 11.3, 5.6, 0, 6.3, PLASTER);
  const face = back.moved(0, 2.8);
  for (let i = 0; i < 4; i++) {
    face.box(site.mesh, -4.1 + i * 2.73, 0.04, 2.3, 0.1, 3.9, 5.7, TIMBER);
    face.box(site.mesh, -4.1 + i * 2.73, 0.04, 1.9, 0.1, 0.2, 2.8, RED);
  }
  sweptRoof(site, back, { rolls: fine ? 'both' : 'none', span: [-5.8, 5.8], half: 3.4, eave: 6.1, rise: 1.45, curl: [0.05, 0.05], sweep: [0.35, 0.35], tips: [0.1, 0.1], look: { ...NORTH, gable: PLASTER }, crest: 0.3 });
}

export default {
  models: [{ name: 'Thian Hock Keng', tile: TILE, build: thianHockKeng }],
  corrections: { [ID]: { hide: true, why: 'Thian Hock Keng is modelled by hand' } },
} satisfies Landmark;
