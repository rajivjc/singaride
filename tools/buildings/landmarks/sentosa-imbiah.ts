/**
 * The middle of Sentosa: the white colonial house and the old barracks under red tiles, the two
 * cable car stations under white shells, the turning lookout, and the garden of tall lattice
 * baskets that leads down to the beach. The house, the station on the hill and the ribs of
 * the garden were checked against photos. Guessed: the baskets by day, the lookout, the barracks.
 */
import type { Site } from '../generic.ts';
import type { Mesh, Paint, V3 } from '../mesh.ts';
import { archPath } from '../arches.ts';
import { centroid, contains, inset, tidy, type P, type Ring } from '../shape.ts';
import { lowest, sides, spot, type Side } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { DARK, LEAVES, STEEL, mix, paint, steps } from './kit.ts';
import { slab, streetBy } from './marina-kit.ts';
import { PAVING, hipRoof, oval, palm, pierced } from './sentosa-kit.ts';

const PLASTER = paint('#dedbd0');
const SOFFIT = paint('#c9c3b2');
const FLOOR = paint('#9b8f80');
const SHUTTER = paint('#d2cdbf', 'punched', 'green', 4);
const DOORS = paint('#d2cdbf', 'punched', 'oxblood', 9);
const FABRIC = paint('#d9dbd8');

// --- White houses with arches ------------------------------------------------------

/** One bay of a wall with an arched opening, seen from both sides. */
export function arch(mesh: Mesh, s: Side, u0: number, u1: number, y: number, top: number, pier: number, out: number, p: Paint): void {
  const wide = u1 - u0 - pier;
  const path = archPath('round', wide, Math.min(top - y - 0.45, wide * 0.5 + (top - y) * 0.5), 5);
  const m = (u0 + u1) / 2;
  const at = (u: number, h: number, back = 0): V3 => { const [x, z] = spot(s, u, out - back); return [x, h, z]; };
  const deep = 0.42;
  for (const [a, b] of [[u0, u0 + pier / 2], [u1 - pier / 2, u1]] as const) {
    mesh.quad(at(a, y), at(b, y), at(b, top), at(a, top), p);
    mesh.quad(at(b, y, deep), at(a, y, deep), at(a, top, deep), at(b, top, deep), p);
  }
  for (let i = 0; i + 1 < path.length; i++) {
    const [[a, ha], [b, hb]] = [path[i]!, path[i + 1]!];
    if (b - a > 0.01) {
      mesh.quad(at(m + a, y + ha), at(m + b, y + hb), at(m + b, top), at(m + a, top), p);
      mesh.quad(at(m + b, y + hb, deep), at(m + a, y + ha, deep), at(m + a, top, deep), at(m + b, top, deep), p);
    }
    mesh.quad(at(m + a, y + ha, deep), at(m + b, y + hb, deep), at(m + b, y + hb), at(m + a, y + ha), SOFFIT);
  }
}

/** `rail` is for thin balcony rails with crosses in place of plaster balusters. */
interface House { rail?: Paint; storey?: number; floors?: number; bay?: number; hips: Ring[]; rise?: number }

/** Two floors of white verandahs, arched below and with square posts above, under hipped red tiles. */
export function house(site: Site, outline: Ring, o: House): void {
  const { mesh, details, blockers } = site;
  const ring = tidy(outline, 1.2);
  const y = lowest(site, ring);
  const storey = o.storey ?? 4.3;
  const floors = o.floors ?? 2;
  const bay = o.bay ?? 3.6;
  const top = y + storey * floors;
  const back = inset(ring, 2.4);
  mesh.walls(back, y - 0.2, y + storey, DOORS);
  mesh.walls(back, y + storey, top, SHUTTER);
  for (let f = 0; f <= floors; f++) {
    mesh.floor(ring, y + f * storey + (f ? 0 : 0.12), f ? FLOOR : PAVING, f && f < floors ? [] : []);
    if (f) mesh.floor(ring, y + f * storey - 0.35, SOFFIT, [], true);
  }
  for (const s of sides(ring)) {
    if (s.length < 2) { mesh.wall(s.a, s.b, y - 0.2, top, PLASTER); continue; }
    const n = Math.max(1, Math.round(s.length / bay));
    const w = s.length / n;
    for (let i = 0; i < n; i++) arch(mesh, s, i * w, (i + 1) * w, y, y + storey - 0.35, 0.75, 0, PLASTER);
    for (let i = 0; i <= n; i++) {
      const [x, z] = spot(s, Math.min(s.length - 0.2, Math.max(0.2, i * w)), -0.22);
      blockers.circles.push([x, z, 0.4, y - 0.5, y + storey]);
      for (let f = 1; f < floors; f++) mesh.box(x, z, s.t[0], s.t[1], 0.38, 0.38, y + f * storey, y + (f + 1) * storey - 0.35, PLASTER);
    }
    for (let f = 1; f <= floors; f++) slab(mesh, s, -0.15, s.length + 0.15, y + f * storey - 0.35, y + f * storey + 0.12, -0.2, 0.2, PLASTER);
    for (let f = 1; f < floors; f++) {
      const h = y + f * storey;
      slab(mesh, s, 0, s.length, h + 0.95, h + 1.03, -0.3, -0.16, o.rail ?? PLASTER);
      if (o.rail) for (let i = 0; i < n; i++) {
        const at = (k: number, up: number): V3 => { const [x, z] = spot(s, (i + k) * w, -0.23); return [x, h + up, z]; };
        mesh.tube([at(0, 0.2), at(1, 0.2)], 0.035, 4, o.rail);
        for (const [a, b] of [[0.05, 0.5], [0.5, 0.95]] as const) for (const up of [[0.2, 0.95], [0.95, 0.2]] as const) details.tube([at(a, up[0]), at(b, up[1])], 0.03, 4, o.rail);
      }
      else for (let u = 0.3; u < s.length; u += 0.28) slab(details, s, u, u + 0.07, h + 0.1, h + 0.95, -0.26, -0.19, PLASTER);
      // Little brackets where the posts meet the eaves.
      for (let i = 0; i < n; i++) {
        for (const [a, b] of [[i * w + 0.25, i * w + 1], [(i + 1) * w - 0.25, (i + 1) * w - 1]] as const) {
          const [p, q] = [spot(s, a, -0.2), spot(s, b, -0.2)];
          details.tube([[p[0], h + storey - 1.2, p[1]], [q[0], h + storey - 0.4, q[1]]], 0.06, 4, PLASTER);
        }
      }
    }
  }
  for (const hip of o.hips) hipRoof(mesh, hip, top, o.rise ?? 0.62, 1.1);
}

/** The square before the house: rings of pale stone curls set in the paving. */
function curls(site: Site, x: number, z: number, radius: number): void {
  const { details } = site;
  const pale = paint('#d5cfc2');
  const ribbon = (path: P[], wide: number): void => {
    for (let i = 0; i + 1 < path.length; i++) {
      const [a, b] = [path[i]!, path[i + 1]!];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const [nx, nz] = [(-(b[1] - a[1]) / l) * wide, ((b[0] - a[0]) / l) * wide];
      const g = lowest(site, [a, b]) + 0.025;
      if (streetBy(site, a, 0.2)) continue;
      details.quad([a[0] + nx, g, a[1] + nz], [b[0] + nx, g, b[1] + nz], [b[0] - nx, g, b[1] - nz], [a[0] - nx, g, a[1] - nz], pale);
    }
  };
  for (const r of [radius, radius * 0.62]) ribbon(steps(48).map((t): P => [x + Math.cos(t * 6.283) * r, z + Math.sin(t * 6.283) * r]), 0.16);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 6.283;
    const [cx, cz] = [x + Math.cos(a) * radius * 0.81, z + Math.sin(a) * radius * 0.81];
    ribbon(steps(20).map((t): P => { const [r, b] = [0.2 + t * radius * 0.13, a + t * 8]; return [cx + Math.cos(b) * r, cz + Math.sin(b) * r]; }), 0.09);
  }
}

function images(site: Site): void {
  const ring = site.city.outline('102_102', '9773eb1c');
  // Three long roofs round a flat middle.
  house(site, ring, {
    storey: 4.6, bay: 4,
    hips: [
      [[127, 44], [104, 109], [118, 114], [141, 49]],
      [[131, 53], [125, 70], [178, 89], [186, 65]],
      [[128, 85], [118, 113.5], [139, 121], [151.5, 87]],
    ],
  });
  // A white stair up to the verandah.
  const y = lowest(site, ring);
  const s = sides(tidy(ring, 1.2)).reduce((a, b) => (b.length > a.length ? b : a));
  const m = s.length / 2;
  for (let i = 0; i < 24; i++) {
    const [u, h] = [m - 7 + i * 0.32, y + ((i + 1) / 24) * 4.6];
    if (!streetBy(site, spot(s, u, 1.4), 1)) slab(site.mesh, s, u, u + 0.34, Math.max(y - 0.1, h - 0.5), h, 0.25, 2.2, PLASTER);
  }
  const c = spot(s, m, 22);
  curls(site, c[0], c[1], 14);
}

// --- Cable car stations ------------------------------------------------------------

/** A white shell over an outline, held on steel masts, with the cabins' floor open to the air. */
export function shellRoof(site: Site, outline: Ring, y0: number, floor: number, rise: number, axis: P): void {
  const { mesh, details, blockers } = site;
  const ring = tidy(outline, 0.8);
  const y = lowest(site, ring);
  const [cx, cz] = centroid(ring);
  const [t, n]: [P, P] = [axis, [-axis[1], axis[0]]];
  const us = ring.map(([x, z]) => (x - cx) * t[0] + (z - cz) * t[1]);
  const vs = ring.map(([x, z]) => (x - cx) * n[0] + (z - cz) * n[1]);
  const [u0, u1, v0, v1] = [Math.min(...us) - 1.5, Math.max(...us) + 1.5, Math.min(...vs) - 1.5, Math.max(...vs) + 1.5];
  if (floor > 1) {
    const base = inset(ring, 1.5);
    pierced(site, base, y - 0.2, y + floor - 0.6, paint('#c4c0b5', 'ribbon', 'aluminium', 6), 4.5);
    mesh.prism(ring, y + floor - 0.6, y + floor, FABRIC, PAVING, true);
  }
  for (const s of sides(ring)) {
    if (floor < 1 || s.length < 0.5) continue;
    slab(mesh, s, 0, s.length, y + floor + 1.05, y + floor + 1.12, -0.12, -0.04, STEEL);
    for (let u = 0.2; u < s.length; u += 0.16) slab(details, s, u, u + 0.03, y + floor, y + floor + 1.05, -0.1, -0.07, STEEL);
  }
  const at = (a: number, b: number, lift = 0): V3 => {
    const v = Math.abs(2 * b - 1);
    const pinch = 1 - 0.55 * v ** 3;
    const u = mix(u0, u1, 0.5 + (a - 0.5) * pinch);
    return [cx + t[0] * u + n[0] * mix(v0, v1, b), y + y0 + (1 - v ** 2) * rise + Math.abs(2 * a - 1) ** 2 * 1.2 + lift, cz + t[1] * u + n[1] * mix(v0, v1, b)];
  };
  mesh.sheet(steps(12).map((b) => steps(8).map((a) => at(a, 1 - b, 0.3))), paint('#d3d5d3', 'metal'), [10, 5]);
  mesh.sheet(steps(12).map((b) => steps(8).map((a) => at(a, b))), FABRIC, [5, 3]);
  for (const a of [0, 1]) mesh.tube(steps(14).map((b) => at(a, b, 0.15)), 0.3, 5, FABRIC);
  for (const a of [0.25, 0.5, 0.75]) details.tube(steps(14).map((b) => at(a, b, -0.2)), 0.14, 4, STEEL);
  for (const b of [0.06, 0.5, 0.94]) for (const a of [0.12, 0.88]) {
    const p = at(a, b);
    if (streetBy(site, [p[0], p[2]], 0.8)) continue;
    const g = contains(ring, p[0], p[2]) && floor > 1 ? y + floor : lowest(site, [[p[0], p[2]]]) - 0.2;
    mesh.turned(p[0], p[2], [[0.32, g], [0.28, p[1]]], 9, STEEL);
    blockers.circles.push([p[0], p[2], 0.34, g - 0.3, p[1]]);
  }
}

// --- Turning lookout ------------------------------------------------------------------

function helix(site: Site): void {
  const { mesh, details, blockers } = site;
  const [x, z] = centroid(site.city.outline('102_103', '037e4665'));
  const y = lowest(site, [[x, z]]);
  mesh.turned(x, z, [[6.6, y - 0.1], [6.6, y + 0.4], [2, y + 0.5]], 28, paint('#b9b2a4', 'granite', 'white', 3), [8, 1]);
  mesh.turned(x, z, [[0.9, y], [0.8, y + 33.5], [1.4, y + 34], [1.2, y + 35], [0, y + 35.4]], 14, paint('#cfd1ce'));
  // A ribbon of steel winds round the mast.
  for (const k of [0, Math.PI]) mesh.tube(steps(56).map((t): V3 => [x + Math.cos(k + t * 22) * 1.6, y + 1 + t * 32, z + Math.sin(k + t * 22) * 1.6]), 0.13, 4, paint('#c4523f'));
  // The open ring with seats facing out, part of the way up.
  const h = y + 21;
  mesh.turned(x, z, [[2.1, h], [4.6, h], [4.8, h + 0.5], [2.1, h + 0.5], [2.1, h]], 28, paint('#b8bbb9', 'metal'));
  mesh.turned(x, z, [[2, h + 3.2], [3.4, h + 3], [3.4, h + 3.3], [2, h + 3.7]], 28, paint('#c4523f'));
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * 6.283;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    details.box(x + c * 4.1, z + s * 4.1, -s, c, 0.6, 0.55, h + 0.5, h + 0.95, DARK);
    details.box(x + c * 3.8, z + s * 3.8, -s, c, 0.6, 0.12, h + 0.95, h + 1.8, DARK);
    details.tube([[x + c * 3.3, h + 3.1, z + s * 3.3], [x + c * 4.75, h + 1.5, z + s * 4.75]], 0.04, 4, STEEL);
  }
  details.tube(steps(28).map((t): V3 => [x + Math.cos(t * 6.283) * 4.75, h + 1.5, z + Math.sin(t * 6.283) * 4.75]), 0.05, 4, STEEL);
  blockers.circles.push([x, z, 6.6, y - 0.5, y + 1]);
}

// --- The garden of baskets ----------------------------------------------------------------

function garden(site: Site): void {
  const { mesh, details, blockers } = site;
  const [from, to]: [P, P] = [[276, 145], [192, 280]];
  const l = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const [t, n]: [P, P] = [[(to[0] - from[0]) / l, (to[1] - from[1]) / l], [-(to[1] - from[1]) / l, (to[0] - from[0]) / l]];
  const at = (u: number, v: number): P => [from[0] + t[0] * u + n[0] * v, from[1] + t[1] * u + n[1] * v];
  const foot = (p: P, radius: number, top: number): number => { const g = lowest(site, [p]); blockers.circles.push([...p, radius, g - 0.5, top]); return g; };
  // Tall baskets of crossing steel, wider at the shoulder, with plants climbing the lower half.
  for (const [u, v, r, tall, colour] of [[8, 1, 8.5, 12, '#6f9f9c'], [74, 4, 10, 11, '#7fa27a'], [138, -2, 11, 12, '#5f8fa0']] as const) {
    const [x, z] = at(u, v);
    const y = lowest(site, [[x, z]]);
    const steel = paint(colour, 'metal');
    const shape = (h: number): number => r * (0.62 + 0.42 * Math.sin(Math.PI * (0.12 + 0.72 * h)));
    const N = 20;
    for (const turn of [1, -1]) {
      for (let i = 0; i < N; i++) {
        const a0 = (i / N) * 6.283;
        const path = steps(12).map((h): V3 => { const a = a0 + turn * h * 1.25; return [x + Math.cos(a) * shape(h), y + h * tall, z + Math.sin(a) * shape(h)]; });
        const p: P = [path[0]![0], path[0]![2]];
        // Where a path runs through, the bars start above a rider's head.
        const open = streetBy(site, p, 3.4) || Math.abs(Math.cos(a0 - Math.atan2(t[1], t[0]))) > 0.86;
        mesh.tube(open ? path.slice(4) : path, 0.13, 4, steel);
        if (!open && turn > 0) blockers.circles.push([...p, 0.25, y - 0.5, y + 3]);
        if (!open && turn > 0 && i % 2) details.tube(path.slice(0, 8).map(([a, b, c], k): V3 => [a, b, c + (k % 2 ? 0.15 : -0.1)]), 0.42, 5, LEAVES);
      }
    }
    for (const h of [0.34, 0.66, 1]) mesh.tube(steps(32).map((k): V3 => [x + Math.cos(k * 6.283) * shape(h), y + h * tall, z + Math.sin(k * 6.283) * shape(h)]), h === 1 ? 0.24 : 0.12, 5, steel);
  }
  // Pink ribs that rise and fall like a wave between them.
  const pink = paint('#c77a94');
  for (const [a, b] of [[27, 58], [92, 121]] as const) {
    const m = Math.round((b - a) / 2.2);
    for (let i = 0; i <= m; i++) {
      const u = mix(a, b, i / m);
      const tall = 5.2 + 2.4 * Math.sin((i / m) * Math.PI);
      const wide = 5.5 + 1.2 * Math.sin((i / m) * 9);
      const feet = [at(u, -wide), at(u, wide)];
      if (feet.some((p) => streetBy(site, p, 0.5))) continue;
      const y = foot(feet[0]!, 0.25, 99);
      foot(feet[1]!, 0.25, 99);
      mesh.tube(steps(12).map((k): V3 => { const w = -Math.cos(k * Math.PI) * wide; const p = at(u + Math.sin(k * Math.PI) * 1.6, w); return [p[0], y + Math.sin(k * Math.PI) ** 0.7 * tall, p[1]]; }), 0.14, 5, pink);
    }
  }
  for (let u = 20; u < l; u += 16) for (const v of [-10.5, 10.5]) {
    const p = at(u, v);
    if (streetBy(site, p, 1.6)) continue;
    const y = lowest(site, [p]);
    mesh.prism(oval(p[0], p[1], 2, 1.4, 0.4, 12), y - 0.1, y + 0.45, paint('#b6b0a3'), LEAVES);
    blockers.circles.push([...p, 1.6, y - 0.5, y + 0.45]);
    palm(site, p[0], p[1], y + 0.4, 7.5, u + v);
  }
}

function barracks(site: Site): void {
  const ring = site.city.outline('103_102', '68b56f98');
  house(site, ring, { storey: 5, hips: [[[218, 162], [207, 182], [220, 191], [246, 157]], [[197, 193], [280, 257], [288, 247], [205, 182]]] });
}

const why = 'Modelled by hand in sentosa-imbiah.ts';
const gone = 'Taken down, checked in recent photos and news';
export default {
  models: [
    { name: 'Imbiah: colonial house', tile: '102_102', build: images },
    { name: 'Imbiah: barracks', tile: '103_102', build: barracks },
    { name: 'Imbiah: cable car station', tile: '102_103', build: (site) => shellRoof(site, site.city.outline('102_103', 'e1232401'), 9, 5, 5, [0.995, 0.09]) },
    { name: 'Imbiah: hilltop cable car station', tile: '102_103', build: (site) => shellRoof(site, site.city.outline('102_103', '4fdeef00'), 13, 7.5, 6, [0.05, 1]) },
    { name: 'Imbiah: turning lookout', tile: '102_103', build: helix },
    { name: 'Imbiah: basket garden', tile: '102_102', build: garden },
  ],
  corrections: {
    '9773eb1c': { hide: true, why },
    '68b56f98': { hide: true, why },
    e1232401: { hide: true, why },
    '4fdeef00': { hide: true, why },
    '037e4665': { hide: true, why },
    af59693d: { hide: true, why: gone },
    '8fc87b39': { hide: true, why: gone },
    '4bd700ec': { hide: true, why: gone },
    '32123197': { hide: true, why: gone },
    '9185fe5a': { hide: true, why: 'The round ramp to the bridge over Siloso Road stands here in the open' },
  },
} satisfies Landmark;
