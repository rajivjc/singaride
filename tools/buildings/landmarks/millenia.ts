/**
 * The Millenia blocks east of Marina Square: a slab hotel raised on piers with
 * eight-sided bathroom windows, a dark glass hotel wearing a C of pink stone, two
 * office towers, and a mall of dark red stone under a row of silver pyramids. Outlines and heights come
 * from the map. The names on the buildings are invented.
 */
import { lettering } from '../../hdb/kit.ts';
import { facade } from '../../../src/modules/buildings/facades.ts';
import type { Block } from '../city.ts';
import type { Site } from '../generic.ts';
import type { Mesh, Paint, V3 } from '../mesh.ts';
import { centroid, inset, scaled, tidy, type P, type Ring } from '../shape.ts';
import { ROOF, around, belt, belts, lobby, lowest, roof, sides, spot, type Side } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { DARK, paint } from './kit.ts';
import { HOTEL, joints, patch, roomAt, roomRow, seen, slab, smooth, streetBy } from './marina-kit.ts';

const OCTAGON = Array.from({ length: 8 }, (_, i): P => [Math.cos(((i + 0.5) / 8) * Math.PI * 2), Math.sin(((i + 0.5) / 8) * Math.PI * 2)]);

/** An eight-sided pane on a wall, with its middle `d` along and `h` up. */
function octagon(mesh: Mesh, s: Side, d: number, h: number, r: number, out: number, p: Paint): void {
  const { cells } = facade(p.facade);
  const [u, v] = roomAt(spot(s, d), h, p);
  const first = OCTAGON.map(([c, k]): number => {
    const [x, z] = spot(s, d + c * r, out);
    return mesh.vertex([x, h + k * r, z], [u + (0.2 + (c + 1) * 0.3) / cells[0], v + (0.2 + (k + 1) * 0.3) / cells[1]], p);
  })[0]!;
  for (let i = 1; i < 7; i++) mesh.triangle(first, first + i, first + i + 1);
}

/** The frame standing out around it. */
function surround(mesh: Mesh, s: Side, d: number, h: number, r: number, out: number, p: Paint): void {
  const v = ([c, k]: P, scale: number, o: number): V3 => {
    const [x, z] = spot(s, d + c * r * scale, o);
    return [x, h + k * r * scale, z];
  };
  OCTAGON.forEach((a, i) => {
    const b = OCTAGON[(i + 1) % 8]!;
    mesh.quad(v(a, 1, out), v(a, 1.22, out), v(b, 1.22, out), v(b, 1, out), p, [0, 0, 0.1, 0.1]);
    mesh.quad(v(a, 1, 0), v(a, 1, out), v(b, 1, out), v(b, 1, 0), p, [0, 0, 0.1, 0.1]);
  });
}

const BUFF = '#c1bab0';
const PANE = paint('#5d727d', 'curtain', 'charcoal', HOTEL);

/** The slab hotel. Each room has a wide window and an eight-sided one. */
function slabHotel(site: Site): void {
  const { mesh, details, city } = site;
  const at = (part: number): Ring => city.outline('121_118', '47f2881d', part);
  const ring = tidy(at(3), 0.8);
  const y = lowest(site, ring);
  const stone = paint(BUFF);
  const trim = paint('#cbc1b0');
  const [foot, top] = [y + 30, y + 140];
  mesh.walls(ring, foot, top, stone);
  mesh.floor(ring, foot, trim, [], true);
  belt(mesh, ring, foot, 1.6, 0.5, trim);
  roof(mesh, ring, top, stone, { parapet: 2.4, plant: 4.4, shrink: 3.6 });

  const floors = 29;
  // The top two storeys are blank.
  const step = (top - foot - 10) / floors;
  for (const s of sides(ring)) {
    if (s.length < 40) {
      // The narrow ends have two columns of eight-sided windows in a plain wall.
      if (s.length > 12) {
        for (let f = 0; f < floors; f++) {
          for (const k of [-1.75, 1.75]) {
            octagon(mesh, s, s.length / 2 + k, foot + 2.4 + f * step + 1.65, 1.08, 0.04, PANE);
            surround(details, s, s.length / 2 + k, foot + 2.4 + f * step + 1.65, 1.08, 0.12, trim);
          }
        }
      }
      joints(details, s, foot + 2, top, 3.2, step, paint('#9c917f'));
      continue;
    }
    const rooms = Math.round(s.length / 8.6);
    const wide = s.length / rooms;
    for (let i = 0; i <= rooms; i++) {
      const d = Math.min(s.length - 0.45, Math.max(0.45, i * wide));
      slab(mesh, s, d - 0.45, d + 0.45, foot + 1.6, foot + 2.4 + floors * step, 0, 0.35, stone);
    }
    for (let f = 0; f < floors; f++) {
      const h = foot + 2.4 + f * step;
      for (let i = 0; i < rooms; i++) {
        // Rooms are mirrored in pairs, so the bathrooms sit side by side.
        const flip = i % 2 === 1;
        const from = i * wide;
        const [w0, w1] = flip ? [from + 3.9, from + wide - 0.9] : [from + 0.9, from + wide - 3.9];
        const o = flip ? from + 2.2 : from + wide - 2.2;
        roomRow(mesh, spot(s, w0, 0.04), spot(s, w1, 0.04), h + 0.55, h + 2.75, PANE);
        octagon(mesh, s, o, h + 1.65, 1.08, 0.04, PANE);
        surround(details, s, o, h + 1.65, 1.08, 0.18, trim);
        slab(details, s, w0 - 0.12, w1 + 0.12, h + 0.35, h + 0.55, 0, 0.2, trim);
      }
      patch(details, s, 0.6, s.length - 0.6, h, h + 0.06, 0.03, paint('#93887a'));
    }
  }

  // Four pairs of piers lift the slab clear of the low wings below.
  for (const part of [0, 1, 4, 5]) {
    const pier = at(part);
    mesh.walls(pier, y + 8, foot, stone);
    for (const s of sides(pier)) {
      if (s.length > 12) patch(mesh, s, s.length / 2 - 1.8, s.length / 2 + 1.8, y + 16.5, foot - 3, 0.05, PANE);
      joints(details, s, y + 10, foot, 3, 2.5, paint('#9c917f'));
    }
  }
}

/** The glass hotel, with a C of pink stone around a big window on its long sides. */
function glassHotel(site: Site): void {
  const { mesh, city } = site;
  const ring = city.outline('120_119', 'd3d1b9b4', 0);
  const y = lowest(site, ring);
  const top = y + 109.5;
  const glass = paint('#51646f', 'curtain', 'charcoal', 81);
  mesh.walls(ring, y + 20, top, glass);
  const pink = paint('#cfae93', 'punched', 'charcoal', 82);
  const plain = paint('#cfae93');
  for (const s of sides(ring)) {
    if (s.length < 40) continue;
    const south = s.n[1] > 0;
    // Distances from the end where the C opens.
    const run = (a: number, b: number): [number, number] => (south ? [a, b] : [s.length - b, s.length - a]);
    const end = s.length - 0.5;
    const start = s.length * 0.14;
    const inner = s.length * 0.62;
    const [y0, y1, y2, y3] = [y + 45, y + 60, y + 87, y + 104];
    for (const [a, b, h0, h1] of [[start, end, y2, y3], [inner, end, y1, y2], [start, end, y0, y1]] as const) {
      const [from, to] = run(a, b);
      patch(mesh, s, from, to, h0, h1, 1, pink);
    }
    // The edges of the plate, which is a metre thick.
    const [w0, w1] = run(start, end);
    slab(mesh, s, w0, w1, y3, y3 + 0.5, 0, 1.06, plain);
    slab(mesh, s, w0, w1, y0 - 0.5, y0, 0, 1.06, plain);
    const [n0, n1] = run(start, inner);
    slab(mesh, s, n0, n1, y1 - 0.4, y1, 0, 1.06, plain);
    slab(mesh, s, n0, n1, y2, y2 + 0.4, 0, 1.06, plain);
    for (const [d, h0, h1] of [[start, y0, y1], [start, y2, y3], [inner, y1, y2], [end, y0, y3]] as const) {
      const [a, b] = run(d - 0.2, d + 0.2);
      slab(mesh, s, a, b, h0, h1, 0, 1.06, plain);
    }
    const [m] = run(inner + 6, inner + 6);
    const [x, z] = spot(s, m, 1.4);
    lettering(mesh, 'KENANGA', x, z, { nx: s.n[0], nz: s.n[1] }, y3 - 3, 1.7, { ...plain, accent: 'oxblood' });
  }
  roof(mesh, ring, top, paint('#7b8488', 'metal'), { parapet: 1.4, plant: 0 });
  const core = city.outline('120_119', 'd3d1b9b4', 1);
  mesh.prism(core, top, y + 116.5, paint('#7b8488', 'metal'), ROOF);
}

const PALE = '#b8afa2';
/** Stone with one square window in every bay, like both office towers. */
const SQUARES = paint(PALE, 'punched', 'charcoal', 92);

/** The taller office tower: a square shaft with cut corners under a steep pyramid with a flat tip. */
function pyramidTower(site: Site): void {
  const { mesh, details, city } = site;
  const square = tidy(city.outline('121_119', '26bcbfcf'), 0.8);
  const y = lowest(site, square);
  // Cut every corner.
  const ring: Ring = square.flatMap((p, i): P[] => {
    const to = (q: P): P => {
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
      return [p[0] + ((q[0] - p[0]) / l) * 5, p[1] + ((q[1] - p[1]) / l) * 5];
    };
    return [to(square[(i + square.length - 1) % square.length]!), to(square[(i + 1) % square.length]!)];
  });
  const stone = paint(PALE);
  const foot = lobby(site, ring, { height: 14, back: 4.5, stone: '#c8b893', gap: 40, radius: 0.1, column: stone, doors: 3, canopy: PALE, name: 'TAMBAK TOWER' });
  // One great round column under each corner.
  for (const s of sides(ring)) {
    if (s.length < 12) mesh.turned(...spot(s, s.length / 2, -2.4), [[2.3, y - 0.3], [2.3, y + 0.9], [2, y + 1], [2, foot]], 20, stone);
  }
  const shaft = y + 188;
  const bays = y + 128;
  const dark = paint('#54646c', 'curtain', 'charcoal', 91);
  const storeys = (from: number, to: number): { storeys: number } => ({ storeys: Math.round((to - from) / STOREY) });
  for (const s of sides(ring)) {
    if (s.length < 12) {
      // Glass bays climb the corners near the top, each floor with a pale sill.
      mesh.wall(s.a, s.b, foot, bays, SQUARES, storeys(foot, bays));
      mesh.wall(s.a, s.b, bays, shaft, stone);
      const mid = s.length / 2;
      slab(mesh, s, mid - 2.5, mid + 2.5, bays, shaft - 9, 0, 1.3, dark, stone);
      for (let h = bays; h < shaft - 8; h += STOREY) slab(mesh, s, mid - 2.7, mid + 2.7, h - 0.45, h + 0.45, 0, 1.55, stone);
      continue;
    }
    mesh.wall(s.a, s.b, foot, shaft, SQUARES, storeys(foot, shaft));
    // A dark notch in the middle, right under the roof.
    patch(mesh, s, s.length / 2 - 1.9, s.length / 2 + 1.9, shaft - 15, shaft - 1.6, 0.06, dark);
  }
  belts(details, ring, foot, shaft, STOREY, 0.12, 0.1, paint('#c6beb2'));
  belt(mesh, ring, shaft - 1.4, 1.4, 0.7, stone);
  const c = centroid(ring);
  const [low, high] = [scaled(ring, 0.98, c), scaled(ring, 0.42, c)];
  const cap = y + 218;
  mesh.loft(low, shaft, high, cap, paint('#8f887d', 'metal', 'floodlit', 94));
  mesh.prism(high, cap, y + 223, paint('#8f877b', 'plain', 'floodlit'), ROOF);
  for (let i = 0; i < ring.length; i++) mesh.tube([[low[i]![0], shaft, low[i]![1]], [high[i]![0], cap, high[i]![1]]], 0.35, 5, paint('#a39b8e', 'plain', 'floodlit'));
}

const STOREY = 4;
/** Where dark glass splits the stone of the round tower: the middle of each slot and how far it reaches. */
const SLOTS: [P, number][] = [[[-3.5, 57.5], 10], [[34.5, 57.5], 5.5], [[52, 92.5], 9.5], [[14.5, 91.5], 5.5]];

/** The round office tower: curved walls of stone with dark glass between them, and a ring held up over the roof. */
function curvedTower(site: Site): void {
  const { mesh, details } = site;
  const ring = tidy(site.city.outline('121_119', '77cfbf5d'), 0.5);
  const y = lowest(site, ring);
  const top = y + 150;
  const foot = lobby(site, ring, { height: 11, back: 3, stone: '#cbbd9f', gap: 9, radius: 0.7, canopy: '#c4c9ca', name: 'SELASIH TOWER' });
  const glass = paint('#46545c', 'curtain', 'charcoal', 95);
  const stone = paint(PALE);
  const floors = { storeys: Math.round((top - foot) / STOREY) };
  belt(mesh, ring, foot - 0.5, 0.8, 0.25, stone);
  for (const s of sides(ring)) {
    const [x, z] = spot(s, s.length / 2);
    const slot = SLOTS.some(([p, r]) => Math.hypot(p[0] - x, p[1] - z) < r);
    mesh.wall(s.a, s.b, foot, top, slot ? glass : SQUARES, floors);
    if (slot) continue;
    for (let h = foot + STOREY; h < top - 1; h += STOREY) slab(details, s, 0, s.length, h - 0.06, h + 0.06, 0, 0.1, stone);
  }
  roof(mesh, ring, top, stone, { parapet: 1.4, plant: 4 });
  // The ring over the roof, on ribs that lean in.
  const white = paint('#d3d1c9', 'metal');
  const rim = inset(ring, 0.4);
  const crown = inset(ring, 2.6);
  const c = centroid(ring);
  for (const { at: [x, z] } of around(rim, 5)) {
    const d = Math.hypot(c[0] - x, c[1] - z);
    const q: P = [x + ((c[0] - x) / d) * 2.2, z + ((c[1] - z) / d) * 2.2];
    mesh.tube([[x, top + 1, z], [x, top + 4.4, z], [q[0], top + 7.4, q[1]]], 0.3, 5, white);
  }
  belt(mesh, rim, top + 4, 0.7, 0.5, white);
  belt(mesh, crown, top + 7, 0.6, 0.5, white);
  // A blue lantern stands on the roof.
  mesh.turned(...c, [[0.3, top + 5], [0.3, top + 9]], 6, white);
  mesh.turned(...c, [[0.1, top + 9], [1.9, top + 11.4], [0.1, top + 13.8]], 4, paint('#6f86ff', 'plain', 'lamp'));
}

/** How far the mapped wall stands in front of its tidied line between two distances along it. */
function proud(block: Block, site: Site, s: Side, from: number, to: number): number {
  let most = 0;
  block.ring.forEach((p, i) => {
    const q = block.ring[(i + 1) % block.ring.length]!;
    for (let k = 0; k <= 8; k++) {
      const [x, z] = [p[0] + ((q[0] - p[0]) * k) / 8 + site.dx - s.a[0], p[1] + ((q[1] - p[1]) * k) / 8 + site.dz - s.a[1]];
      const [d, out] = [x * s.t[0] + z * s.t[1], x * s.n[0] + z * s.n[1]];
      if (d > from - 0.5 && d < to + 0.5 && out > most && out < 1) most = out;
    }
  });
  return most;
}

const RUST = '#75625c';
const RED = paint(RUST);
const COURSE = paint('#55433e');
/** Rough silver roofs, lit after dark. */
const SILVER = paint('#aeb4b6', 'metal', 'floodlit', 97);

/** One of the mall's silver roofs: a steep pyramid with a square of glass for a tip. */
function silverRoof(block: Block, site: Site): void {
  const { mesh, details } = site;
  const { top, feature } = block;
  const eaves = block.bottom > block.ground + 1 ? block.bottom : top - (feature.roofHeight ?? 12);
  const ring = tidy(block.ring, 0.8).map(([x, z]): P => [x + site.dx, z + site.dz]);
  const c = centroid(ring);
  const tip = scaled(ring, 0.17, c);
  const collar = scaled(ring, 0.98, c);
  belt(mesh, ring, eaves - 0.4, 0.8, 0.15, paint('#a7adaf', 'metal'));
  mesh.loft(collar, eaves, tip, top - 0.5, SILVER);
  mesh.prism(tip, top - 0.5, top, paint('#c9d2d2', 'plain', 'lamp'));
  // Rows of sheets that overlap a little.
  for (let k = 1; k < 7; k++) {
    const [low, high] = [scaled(ring, 0.98 - (k / 7) * 0.81, c), eaves + ((top - 0.5 - eaves) * k) / 7];
    belt(details, low, high, 0.1, 0.12, paint('#dfe3e4', 'metal'));
  }
}

/** The mall: dark red stone in courses with small round-headed windows, and a glass canopy over the shops. */
function walk(block: Block, site: Site): void {
  const { mesh, details } = site;
  const { ground, look } = block;
  if (look.roof === 'pyramid') {
    const full = block.top;
    silverRoof(block, site);
    if (block.bottom > ground + 1) return;
    // The end pavilion is mapped as one piece with its roof, so its walls are built up to the eaves only.
    block.top = full - (block.feature.roofHeight ?? 0);
    look.roof = 'flat';
    walk(block, site);
    look.roof = 'pyramid';
    block.top = full;
    return;
  }
  smooth(block, site);
  const { top } = block;
  if (block.bottom > ground + 1) return;
  const pane = paint('#4c5b60', 'curtain', 'charcoal', 96);
  const frame = paint('#b9b4a8');
  const steel = paint('#a4abad', 'metal');
  const tall = top - ground > 21;
  for (const s of seen(block, site)) {
    slab(mesh, s, -0.3, s.length + 0.3, top - 0.8, top + 0.15, -0.1, 0.4, RED);
    slab(mesh, s, -0.15, s.length + 0.15, top - 1.5, top - 1.25, -0.05, 0.2, RED);
    if (!tall) {
      slab(details, s, 0.4, s.length - 0.4, top + 0.1, top + 0.8, -0.7, 0.55, paint('#5c7a45', 'planting', 'planting'));
    }
    if (s.edge.hidden > ground + 1 || s.length < 5) continue;
    const front = proud(block, site, s, 0, s.length);
    const over = streetBy(site, spot(s, s.length / 2, 0.8), 1.2);
    // The glass canopy on its steel arms.
    const reach = over ? 0.5 : 2;
    slab(mesh, s, 0, s.length, ground + 5.5, ground + 5.62, 0, reach, paint('#aebcbd', 'plain'));
    slab(mesh, s, 0, s.length, ground + 5.4, ground + 5.75, reach - 0.12, reach, steel);
    for (let d = 1; d < s.length; d += 2) slab(details, s, d - 0.04, d + 0.04, ground + 5.62, ground + 5.76, 0, reach, steel);
    // Courses of stone.
    const v = (d: number, h: number): V3 => {
      const [x, z] = spot(s, d, front + 0.02);
      return [x, h, z];
    };
    for (let h = ground + 6.6; h < top - 1.6; h += 0.9) details.quad(v(0, h), v(s.length, h), v(s.length, h + 0.05), v(0, h + 0.05), COURSE, [0, 0, 0.1, 0.1]);
    for (let d = 1.6; d < s.length - 0.4; d += 1.6) details.quad(v(d, ground + 6), v(d + 0.035, ground + 6), v(d + 0.035, top - 1.5), v(d, top - 1.5), COURSE, [0, 0, 0.1, 0.1]);
    const rows = tall ? [ground + 8.2, ground + 12.6, ground + 17] : [ground + 10];
    const n = Math.max(1, Math.round(s.length / (tall ? 5 : 7.5)));
    const r = 0.62;
    const curve = Array.from({ length: 7 }, (_, k): P => [Math.cos((k / 6) * Math.PI) * r, Math.sin((k / 6) * Math.PI) * r]);
    for (const low of rows) {
      for (let i = 0; i < n; i++) {
        const d = ((i + 0.5) * s.length) / n;
        const spring = low + 1.7;
        const [u, w] = [i * 0.25 + 0.03, Math.round(low) * 0.5 + 0.12];
        const first = [[-r, -1.7], [r, -1.7], ...curve].map(([a, b]) => {
          const [x, z] = spot(s, d + a!, front + 0.05);
          return mesh.vertex([x, spring + b!, z], [u + ((a! + r) / (2 * r)) * 0.19, w + ((b! + 1.7) / 2.4) * 0.3], pane);
        })[0]!;
        for (let k = 1; k + 1 < curve.length + 2; k++) mesh.triangle(first, first + k, first + k + 1);
        for (let k = 0; k < 6; k++) {
          const at = ([a, b]: P, scale: number): V3 => {
            const [x, z] = spot(s, d + a * scale, front + 0.12);
            return [x, spring + b * scale, z];
          };
          const [p, q] = [curve[k]!, curve[k + 1]!];
          details.quad(at(p, 1), at(p, 1.2), at(q, 1.2), at(q, 1), frame, [0, 0, 0.1, 0.1]);
        }
        for (const k of [-1, 1]) slab(details, s, d + k * r * 1.1 - 0.06, d + k * r * 1.1 + 0.06, low, spring, 0, front + 0.12, frame);
        slab(details, s, d - r * 1.3, d + r * 1.3, low - 0.18, low, 0, front + 0.24, frame);
        slab(details, s, d - 0.03, d + 0.03, low, spring + r, front + 0.04, front + 0.1, DARK);
      }
    }
  }
}

/** The leaning wall of glass and dark stone on the plaza side, with a pool along its foot. Where it stands is a guess. */
function leaningWall(site: Site): void {
  const { mesh, details, city } = site;
  const s = sides([[226.6, 238], [223, 208]])[0]!;
  const y = Math.min(...[0, s.length].map((d) => { const [x, z] = spot(s, d, 6); return city.groundAt(x - site.dx, z - site.dz); }));
  const [lean, high] = [6, 12.5];
  const at = (d: number, t: number, up = 0): V3 => {
    const [x, z] = spot(s, d, lean * (1 - t) + 0.2 + up);
    return [x, y + high * t, z];
  };
  const strips = 13;
  const wide = s.length / strips;
  const glass = paint('#8fa8a2', 'curtain', 'aluminium', 127);
  const slate = paint('#43474a');
  for (let i = 0; i < strips; i++) {
    const [a, b] = [i * wide, (i + 1) * wide];
    const even = i % 2 === 0;
    mesh.panel(at(a, 0), at(b, 0), at(b, 1), at(a, 1), even ? slate : glass);
    if (!even) {
      for (const d of [a, b]) mesh.tube([at(d, 0, 0.05), at(d, 1, 0.05)], 0.07, 4, paint('#c3c9ca', 'metal'));
      continue;
    }
    // Rough blocks stand out from the slate.
    for (let k = 0; k < 24; k++) {
      for (const half of [0, 1]) {
        const [d0, t0] = [a + 0.12 + (half + (k % 2) * 0.25) * wide * 0.42, k / 24];
        const [d1, t1] = [d0 + wide * 0.34, t0 + 0.026];
        details.quad(at(d0, t0, 0.02), at(d1, t0, 0.02), at(d1, t1, 0.16), at(d0, t1, 0.16), paint(k % 3 ? '#565b5e' : '#33373a'), [0, 0, 0.2, 0.2]);
      }
    }
  }
  // Red stone closes both ends and the top.
  for (const [d, e] of [[-1.4, 0], [s.length, s.length + 1.4]] as const) {
    mesh.panel(at(d, 0, 0.3), at(e, 0, 0.3), at(e, 1, 0.3), at(d, 1, 0.3), RED);
    for (const [edge, flip] of [[d, true], [e, false]] as const) {
      const wall = spot(s, edge, -0.6);
      const p = [at(edge, 0, 0.3), [wall[0], y, wall[1]] as V3, [wall[0], y + high, wall[1]] as V3, at(edge, 1, 0.3)];
      if (flip) mesh.quad(p[1]!, p[0]!, p[3]!, p[2]!, RED);
      else mesh.quad(p[0]!, p[1]!, p[2]!, p[3]!, RED);
    }
  }
  slab(mesh, s, -1.6, s.length + 1.6, y + high, y + high + 0.7, -0.6, 0.8, RED);
  slab(details, s, -1.2, s.length + 1.2, y + high + 0.7, y + high + 1.4, -0.5, 0.7, paint('#5c7a45', 'planting', 'planting'));
  // The pool.
  const [near, far] = [lean + 0.1, lean + 5];
  const rim = paint('#6b6862');
  slab(mesh, s, -1, s.length + 1, y - 0.2, y + 0.3, near, far, paint('#2f4a52', 'gold'));
  slab(mesh, s, -1.4, s.length + 1.4, y - 0.2, y + 0.42, far, far + 0.45, rim);
  for (const d of [-1.4, s.length + 1]) slab(mesh, s, d, d + 0.4, y - 0.2, y + 0.42, near - 0.3, far, rim);
  for (let d = 2; d < s.length; d += 4) slab(details, s, d - 0.4, d + 0.4, y + 0.29, y + 0.32, far - 0.35, far - 0.2, paint('#5f9dff', 'plain', 'lamp'));
}

/** Tall painted figures on the plaza. The shapes are made up, after the kind that stands there. */
function figures(site: Site): void {
  const { mesh, city } = site;
  const black = paint('#26282b');
  const foot = ([x, z]: P): number => {
    const y = city.groundAt(x - site.dx, z - site.dz);
    mesh.turned(x, z, [[0.7, y - 0.1], [0.7, y + 0.28], [0, y + 0.28]], 16, paint('#8a8780'));
    return y + 0.28;
  };
  // A totem of beads.
  {
    const p: P = [262, 210];
    let y = foot(p);
    for (let i = 0; i < 8; i++) {
      const r = 0.68 - i * 0.04;
      mesh.turned(...p, [[0.16, y], [r * 0.8, y + 0.3], [r, y + 0.62], [r * 0.8, y + 0.94], [0.16, y + 1.2]], 10, i % 2 ? black : paint('#d9b32c'));
      y += 1.2;
    }
  }
  const dance = (p: P, turn: number, tall: number, colours: string[]): void => {
    const y = foot(p);
    const [ux, uz] = [Math.cos(turn), Math.sin(turn)];
    const at = (t: number): V3 => {
      const k = Math.sin(t * Math.PI * 1.7) * 1.05 * (0.35 + t);
      return [p[0] + ux * k, y + t * tall, p[1] + uz * k];
    };
    const steps = 12;
    for (let i = 0; i < steps; i++) mesh.tube([at(i / steps), at((i + 1.05) / steps)], 0.46 - 0.016 * i, 8, i % 3 === 2 ? black : paint(colours[i % colours.length]!));
    // Arms and a crest.
    for (const [t, dir, up] of [[0.55, 1, 0.9], [0.7, -1, 1.3], [0.98, 1, 1], [0.98, -1, 1.2]] as const) {
      const [x, h, z] = at(t);
      mesh.tube([[x, h, z], [x + ux * dir * 1.1, h + up * 0.5, z + uz * dir * 1.1], [x + ux * dir * 1.6, h + up * 1.4, z + uz * dir * 1.6]], (k) => 0.24 * (1 - k * 0.75), 6, paint(colours[(t * 10) % colours.length | 0]!));
    }
  };
  dance([272, 224], 0.6, 8.6, ['#c23b2e', '#d9b32c']);
  dance([254, 226], 2.1, 7.2, ['#2f7fa3', '#c23b2e']);
  dance([284, 212], 1.3, 7.8, ['#3f8f6a', '#2f7fa3']);
}

/** White steel in a lattice over the entrance at the south end, on tall posts. */
function lattice(site: Site): void {
  const { mesh, details, city } = site;
  const s = sides([[214.6, 281], [233.6, 281]]).find((e) => e.n[1] > 0)!;
  const white = paint('#dfe0dc');
  const y = city.groundAt(224 - site.dx, 285 - site.dz);
  const [across, deep, up] = [8, 2, 4];
  const cell = s.length / across;
  const node = (i: number, j: number, k: number): V3 => {
    const [x, z] = spot(s, i * cell, j * cell);
    return [x, y + 6.2 + k * cell, z];
  };
  for (let i = 0; i <= across; i++) {
    for (let j = 0; j <= deep; j++) {
      for (let k = 0; k <= up; k++) {
        const outer = j === deep || k === 0 || k === up;
        const into = outer ? mesh : details;
        const bar = (a: V3, b: V3): void => into.tube([a, b], 0.07, 4, white);
        if (i < across) bar(node(i, j, k), node(i + 1, j, k));
        if (j < deep) bar(node(i, j, k), node(i, j + 1, k));
        if (k < up) bar(node(i, j, k), node(i, j, k + 1));
      }
    }
  }
  for (const i of [0, 2, 4, 6, 8]) {
    const at = spot(s, i * cell, deep * cell);
    if (streetBy(site, at, 0.8)) continue;
    mesh.box(at[0], at[1], s.t[0], s.t[1], 0.7, 0.7, y - 0.1, y + 6.3, RED);
  }
}

const WALK = '46dc0fd8';
const HIDE = { hide: true, why: 'Modelled by hand in millenia.ts' } as const;
const LOW = { kind: 'block', wall: 'granite', street: 'lobby', colour: BUFF, accent: 'aluminium', roof: 'flat', roofColour: '#b1aca0' } as const;
/** The low wings, drawn by the usual builder. */
const LOWS = ['47f2881d', '67dd5eb2', 'd3d1b9b4', 'b07935f4'];
export default {
  draw: (block, site) => {
    if (LOWS.some((id) => block.owner.id.startsWith(id)) && block.look.kind === 'block') return smooth(block, site), true;
    if (!block.owner.id.startsWith(WALK)) return false;
    walk(block, site);
    return true;
  },
  models: [
    { name: 'Slab hotel', tile: '121_118', build: slabHotel },
    { name: 'Glass hotel', tile: '120_119', build: glassHotel },
    { name: 'Pyramid tower', tile: '121_119', build: pyramidTower },
    { name: 'Round tower', tile: '121_119', build: curvedTower },
    { name: 'Millenia Walk leaning wall', tile: '120_119', build: leaningWall },
    { name: 'Millenia Walk figures', tile: '120_119', build: figures },
    { name: 'Millenia Walk lattice', tile: '120_119', build: lattice },
  ],
  corrections: {
    '9544ce76': HIDE, '8283f97f': HIDE, '49d2ceb2': HIDE, '9c1ebc41': HIDE, ca78dde0: HIDE,
    '47f2881d': { look: LOW, why: 'The low wings under the slab hotel' },
    '67dd5eb2': { look: LOW, why: 'The low wings under the slab hotel' },
    '012e0e64': { base: 5.4, height: 6.2, look: { kind: 'canopy', wall: 'plain', colour: '#cbc1b0' }, why: 'The canopy over the hotel drive. The map guesses 14 m' },
    '051e84b7': { look: { kind: 'block', wall: 'plain', street: null, colour: BUFF, roof: 'flat' }, why: 'A low stone wall in the hotel drive, not a tiled house' },
    b07935f4: { look: LOW, why: 'A wing of the slab hotel' },
    d3d1b9b4: { ignoreParts: true, look: { ...LOW, colour: '#cfae93' }, why: 'The foot of the glass hotel' },
    e242aafc: HIDE, '6de7ff4b': HIDE,
    '26bcbfcf': HIDE, '77cfbf5d': HIDE,
    [WALK]: { look: { street: 'mall', wall: 'plain', banners: false, colour: RUST, accent: 'charcoal' }, why: 'Dark red stone with small arched windows, after photos' },
  },
} satisfies Landmark;
