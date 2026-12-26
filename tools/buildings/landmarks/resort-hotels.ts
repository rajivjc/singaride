/**
 * The hotels of the resort on the north shore of Sentosa: the round tower under a ribbed green
 * dome, the curved one under seven green vaults, the two long ones under grey metal eaves, the
 * ring by the water and the stone crescent in the trees, and the vaulted way in between them.
 * Checked against photos from the cable car and from the harbour. Guessed: floor counts, the
 * colours of the ring by the water, and everything at street level.
 */
import type { Site } from '../generic.ts';
import type { Mesh, Paint, V3 } from '../mesh.ts';
import { centroid, circle, contains, inset, orient, tidy, type P, type Ring } from '../shape.ts';
import { belt, lowest, roof, sides, spot, type Side } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { LEAVES, ball, mix, paint, steps } from './kit.ts';
import { slab, streetBy } from './marina-kit.ts';
import { curve, driveways, lengthOf, on, run } from './orchard-kit.ts';
import { fronts, posts, shops, sweep, type Part } from './sentosa-kit.ts';

const ORA = 'c39ee21c';
const ROUND = '82dbb84b';
const VAULTED = 'b30af7fa';
const GALLERY = '8a516611';
const GATE = '0dd1b259';
const RING = '210ed80b';
const CRESCENT = 'aa3624ff';

const SAND = paint('#c9b896');
const STONE = paint('#cdc3ae', 'tiles', 'white', 6);
const METAL = paint('#8f918d', 'metal');
const TEAL = paint('#7c9f98', 'metal', 'turquoise');
const TEAL_DARK = paint('#587a75', 'metal', 'turquoise');
const PANES = paint('#5d8f90', 'greenhouse', 'aluminium', 5);
const RED = paint('#8f3a31');
const WHITE = paint('#d9d7cf');
const FLAT = paint('#a7a49b', 'roof');
const BRONZE = paint('#4c443b', 'metal');

/** A metal roof with wide eaves over an outline, flat in the middle. */
function eaves(mesh: Mesh, ring: Ring, y: number, over: number, rise: number, p: Paint, back = over + 3): void {
  const [out, top] = [inset(ring, -over), inset(ring, back - over)];
  mesh.walls(out, y - 0.35, y, p);
  mesh.floor(out, y - 0.35, paint('#b8b2a4', 'metal'), [], true);
  mesh.loft(out, y, top, y + rise, p);
  mesh.floor(top, y + rise, p);
}

/** A small raised roof like a garden pavilion, on a painted frame. */
function lantern(mesh: Mesh, x: number, z: number, [ux, uz]: P, long: number, deep: number, y: number, frame: Paint, cover = METAL): void {
  mesh.box(x, z, ux, uz, long, deep, y, y + 2, frame);
  const at = (a: number, b: number): P => [x + ux * a - uz * b, z + uz * a + ux * b];
  const ring = (a: number, b: number): Ring => orient([at(-a, b), at(a, b), at(a, -b), at(-a, -b)]);
  const [low, high] = [ring(long / 2 + 1.2, deep / 2 + 1.2), ring(long / 2 - 1.4, deep / 2 - 1.4)];
  mesh.floor(low, y + 1.9, frame, [], true);
  mesh.loft(low, y + 1.9, high, y + 3.3, cover);
  mesh.floor(high, y + 3.3, cover);
}

interface Rooms { wall: Paint; fin: Paint; gap: number; deep?: number; wide?: number; shades?: Paint; floors?: number; bays?: { every: number; p: Paint } }

/** Hotel rooms on one side: a patterned wall, blades between the rooms and small shades over the windows. */
function rooms(site: Site, s: Side, y0: number, y1: number, o: Rooms): void {
  const { mesh, details } = site;
  mesh.wall(s.a, s.b, y0, y1, o.wall);
  if (s.length < 2.4) return;
  const n = Math.max(1, Math.round(s.length / o.gap));
  const step = s.length / n;
  const [wide, deep] = [o.wide ?? 0.5, o.deep ?? 0.6];
  for (let i = 0; i <= n; i++) {
    const u = Math.min(s.length - wide / 2, Math.max(wide / 2, i * step));
    slab(mesh, s, u - wide / 2, u + wide / 2, y0, y1, 0, deep, o.fin);
  }
  const floors = o.floors ?? Math.round((y1 - y0) / 3.4);
  for (let i = 0; i < n; i++) {
    const mid = (i + 0.5) * step;
    if (o.bays && i % o.bays.every === 1) slab(mesh, s, mid - step * 0.36, mid + step * 0.36, y0 + 0.2, y1 - 1.6, 0, 0.75, { ...o.bays.p, facade: 'punched' });
    if (!o.shades) continue;
    for (let f = 0; f < floors; f++) {
      const h = y0 + ((f + 0.86) * (y1 - y0)) / floors;
      const at = (u: number, out: number, up: number): V3 => { const [x, z] = spot(s, u, out); return [x, h + up, z]; };
      const w = Math.min(1.05, step * 0.3);
      details.quad(at(mid - w, 0.85, -0.3), at(mid + w, 0.85, -0.3), at(mid + w, 0.02, 0.1), at(mid - w, 0.02, 0.1), o.shades, [0, 0, 0.3, 0.2]);
      details.quad(at(mid + w, 0.85, -0.32), at(mid - w, 0.85, -0.32), at(mid - w, 0.02, 0.08), at(mid + w, 0.02, 0.08), o.shades, [0, 0, 0.3, 0.2]);
    }
  }
}

const INSIDE = ['lobby', 'lounge', 'gallery', 'lobby'] as const;

/** The long hotel with two wings that meet in a ribbed corner tower. */
function ora(site: Site): void {
  const { mesh } = site;
  const ring = tidy(site.city.outline('103_103', ORA), 1.2);
  const y = lowest(site, ring);
  const drives = driveways(site, ring, y);
  const [foot, top] = [y + 8.6, y + 37];
  shops(site, [...ring, ring[0]!], y, y + 4.8, 'ora', { rooms: INSIDE, bay: 8, stone: '#c9b896', drives });
  mesh.walls(ring, y + 4.8, foot, STONE);
  belt(mesh, ring, y + 4.6, 0.6, 0.9, SAND);
  belt(mesh, ring, foot - 0.3, 0.7, 0.7, SAND);
  for (const s of sides(ring)) rooms(site, s, foot, top, { wall: paint('#a8977c', 'punched', 'charcoal', 31), fin: WHITE, gap: 3.7, deep: 0.8, wide: 0.7, shades: WHITE });
  eaves(mesh, ring, top + 0.3, 2.2, 1.7, METAL, 5);
  // Raised roofs in a row along each wing.
  for (const [a, b, n] of [[[34, 66], [112, 43], 5], [[29, 92], [47, 138], 3]] as const) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      lantern(mesh, mix(a[0], b[0], t), mix(a[1], b[1], t), [(b[0] - a[0]) / l, (b[1] - a[1]) / l], 9.5, 8, top + 1.8, RED);
    }
  }
  // The corner tower, sand-coloured, with close ribs that open out under a flat hat.
  const [cx, cz] = [21, 67];
  const plan = circle(cx, cz, 10.5, 12);
  mesh.walls(plan, y + 4.8, top + 3.4, paint('#b9a582', 'slots', 'charcoal', 12));
  for (const s of sides(plan)) for (const k of [0.12, 0.5, 0.88]) {
    const rib = (h: number, o: number): V3 => { const [x, z] = spot(s, s.length * k, o); return [x, h, z]; };
    mesh.tube([rib(y + 4.8, 0.2), rib(top - 4, 0.25), rib(top + 1, 0.7), rib(top + 3.4, 1.9)], 0.28, 4, paint('#cbb68f'));
  }
  mesh.turned(cx, cz, [[13.6, top + 3.3], [13.8, top + 3.8], [9, top + 5.2], [0, top + 5.6]], 12, METAL);
  mesh.turned(cx, cz, [[0, top + 3.28], [13.6, top + 3.3]].reverse() as P[], 12, SAND);
}

/** The round tower: stout piers, small caps around the rim and a tall ribbed dome like a bud. */
function round(site: Site): void {
  const { mesh, details } = site;
  const ring = tidy(site.city.outline('103_103', ROUND), 0.4);
  const y = lowest(site, ring);
  const [cx, cz] = centroid(ring);
  const top = y + 37;
  shops(site, [...ring, ring[0]!], y, y + 5, 'round', { rooms: INSIDE, bay: 6, stone: '#c2ab84' });
  mesh.walls(ring, y + 5, top, paint('#8d7a63', 'ribbon', 'charcoal', 44));
  for (const h of [5, 9.5, 28, 36.6]) belt(mesh, ring, y + h, 0.7, 0.9, SAND);
  for (let h = 13; h < 27; h += 3.4) belt(details, ring, y + h, 0.3, 0.35, SAND);
  const R = 23.5;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const [x, z] = [cx + Math.cos(a) * (R - 0.6), cz + Math.sin(a) * (R - 0.6)];
    mesh.box(x, z, -Math.sin(a), Math.cos(a), i % 3 ? 0.9 : 2.2, 1.6, y + 5, top, SAND);
  }
  mesh.floor(ring, top, FLAT);
  belt(mesh, inset(ring, 1), top, 1.1, 0.3, SAND);
  // Eight caps on stems around the rim.
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * Math.PI * 2;
    const [x, z] = [cx + Math.cos(a) * 19, cz + Math.sin(a) * 19];
    mesh.turned(x, z, [[2.6, top], [2.4, top + 3.2], [3.1, top + 4.4], [4.6, top + 5], [4.7, top + 5.5], [2.6, top + 6.3], [0, top + 6.6]], 10, i % 2 ? TEAL : TEAL_DARK);
    for (let k = 0; k < 6; k++) { const b = (k / 6) * 6.283; details.tube([[x + Math.cos(b) * 2.5, top, z + Math.sin(b) * 2.5], [x + Math.cos(b) * 2.6, top + 3.4, z + Math.sin(b) * 2.6], [x + Math.cos(b) * 4.5, top + 5, z + Math.sin(b) * 4.5]], 0.12, 4, WHITE); }
  }
  // The drum and the dome, with upright ribs that stand clear of the glass.
  mesh.turned(cx, cz, [[14.5, top], [14.5, top + 5.5], [15.4, top + 6.2], [15.4, top + 7]], 20, TEAL_DARK);
  const bud: P[] = [[11.4, 7], [12.2, 11], [11.8, 16], [9.8, 21], [6.4, 25], [2.9, 27.4], [0.6, 28.4]];
  mesh.turned(cx, cz, bud.map(([r, h]) => [r, top + h]), 20, PANES, [10, 3]);
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    mesh.tube(bud.map(([r, h]): V3 => [cx + Math.cos(a) * (r + 0.5), top + h, cz + Math.sin(a) * (r + 0.5)]), 0.42, 4, TEAL);
  }
  for (const [r, h] of bud.slice(1, 5)) mesh.turned(cx, cz, [[r + 0.3, top + h - 0.2], [r + 0.75, top + h], [r + 0.3, top + h + 0.2]], 20, TEAL_DARK);
  mesh.tube([[cx, top + 28.2, cz], [cx, top + 33, cz]], 0.16, 5, WHITE);
}

/** The curved hotel, whose roof is a row of tall vaults set crosswise. */
function vaulted(site: Site): void {
  const { mesh, details } = site;
  const parts = [0, 1, 2, 3, 5, 6, 7].map((i) => tidy(site.city.outline('103_103', VAULTED, i), 0.2));
  const whole = tidy(site.city.outline('103_103', VAULTED), 1);
  const y = lowest(site, whole);
  const drives = driveways(site, whole, y);
  const top = y + 51;
  shops(site, [...whole, whole[0]!], y, y + 5, 'vaulted', { rooms: INSIDE, bay: 8, stone: '#bfb6a5', drives });
  belt(mesh, whole, y + 4.9, 0.6, 0.9, WHITE);
  mesh.walls(whole, y + 5.4, y + 9, STONE);
  belt(mesh, whole, y + 8.8, 0.6, 0.6, WHITE);
  for (const s of sides(whole)) rooms(site, s, y + 9.2, top, { wall: paint('#b3aa9b', 'punched', 'charcoal', 72), fin: paint('#c9c1b1'), gap: 7.4, deep: 0.5, wide: 0.9 });
  belt(mesh, whole, top - 0.4, 1, 0.8, TEAL);
  roof(mesh, whole, top, TEAL_DARK, { parapet: 0.8, plant: 0 });
  // An open pergola at the southern end.
  for (let i = 0; i < 7; i++) mesh.box(140 + i * 2.3, 271 + i * 1.3 - 2, 0.62, -0.78, 16, 0.4, top + 3.6, top + 4, TEAL, TEAL, true);
  for (const [x, z] of [[134, 268], [147, 281], [143, 262], [155, 274]] as const) mesh.turned(x, z, [[0.35, top], [0.35, top + 3.7]], 7, TEAL);

  parts.forEach((quad, k) => {
    // The arch spans the short way between two neighbours and runs across the building.
    const all = sides(quad).filter((s) => s.length > 6).sort((a, b) => b.length - a.length);
    const [p, q] = [all[0]!, all[1]!];
    const span = (side: number): [P, P] => [along2(p.a, p.b, side), along2(q.b, q.a, side)];
    const high = 14.5 + [0, 1.5, 1.5, 1, 2.5, 4, 1][k]!;
    const at = (u: number, side: number, grow = 0): V3 => {
      const [a, b] = span(side);
      const ang = Math.PI * u;
      const c = 0.5 - 0.5 * Math.cos(ang) * (1 + grow);
      return [mix(a[0], b[0], c), top + 0.6 + Math.sin(ang) ** 0.8 * (high + grow * 6), mix(a[1], b[1], c)];
    };
    const n = 12;
    mesh.sheet([-0.07, 1.07].map((side) => steps(n).map((u) => at(u, side))), TEAL, [6, 8], true);
    for (const side of [-0.07, 1.07]) mesh.tube(steps(n).map((u) => at(u, side, 0.01)), 0.5, 5, TEAL_DARK);
    for (const side of [0.25, 0.5, 0.75]) details.tube(steps(n).map((u) => at(u, side, 0.01)), 0.22, 4, TEAL_DARK);
    // Glass in both ends, with mullions.
    for (const [side, flip] of [[0.02, false], [0.98, true]] as const) {
      for (let i = 0; i < n; i++) {
        const [a, b] = [at(i / n, side, -0.03), at((i + 1) / n, side, -0.03)];
        const foot: [V3, V3] = [[a[0], top + 0.5, a[2]], [b[0], top + 0.5, b[2]]];
        const u = i / 4;
        const [ha, hb] = [(a[1] - top) / 8, (b[1] - top) / 8];
        for (const back of [false, true]) {
          const order = [foot[0], foot[1], b, a];
          const uv: P[] = [[u, 0], [u + 0.25, 0], [u + 0.25, hb], [u, ha]];
          const list = back === flip ? [0, 1, 2, 3] : [3, 2, 1, 0];
          const first = list.map((v) => mesh.vertex(order[v]!, uv[v]!, paint('#4c6f70', 'curtain', 'turquoise', 9)))[0]!;
          mesh.triangle(first, first + 1, first + 2);
          mesh.triangle(first, first + 2, first + 3);
        }
      }
    }
  });
}
const along2 = (a: P, b: P, t: number): P => [mix(a[0], b[0], t), mix(a[1], b[1], t)];

/** The low curved wing of shops, with a row of round vents on its roof. */
function gallery(site: Site): void {
  const { mesh, details } = site;
  const ring = tidy(site.city.outline('103_103', GALLERY), 0.5);
  const y = lowest(site, ring);
  const drives = driveways(site, ring, y);
  const top = y + 11.5;
  shops(site, [...ring, ring[0]!], y, y + 5, 'galleria', { rooms: ['cloth', 'jewels', 'lounge', 'gallery'], bay: 6, stone: '#c9b896', drives, names: true });
  mesh.walls(ring, y + 5, top, STONE);
  mesh.floor(ring, top, WHITE);
  const outer = curve(run(ring, [41, 169], [106, 240]), 6, 1);
  sweep(mesh, outer, [[0, y + 5], [2.6, y + 5.1], [2.6, y + 5.4], [0, y + 7]], METAL);
  sweep(mesh, outer, [[1.6, top - 0.6], [1.7, top - 0.2], [-5.4, top + 2.6], [-5.6, top]], METAL);
  posts(site, outer, 2.1, 6, 0.42, y, y + 5.1, SAND);
  const inner = curve(run(ring, [110, 229], [55, 166]), 4, 1);
  for (let i = 0; i < 9; i++) {
    const [x, z] = on(inner, (i + 0.6) / 9.2, -4.2);
    mesh.turned(x, z, [[2.7, top], [2.7, top + 1.8], [3.3, top + 1.9], [3.3, top + 2.3], [1.4, top + 2.8], [0, top + 2.8]], 14, paint('#7d6a56', 'metal'));
    const [hx, hz] = on(outer, (i + 0.5) / 9, 3.4);
    if (!streetBy(site, [hx, hz], 1.2)) ball(details, [hx, y + 0.6, hz], [1.3, 0.8, 1.3], LEAVES, i, 7);
  }
}

/** The way in: a green glass vault between four brick towers, open to walk under. */
function gate(site: Site): void {
  const { mesh } = site;
  const y = lowest(site, [[28, 146], [32, 174]]);
  const brick = paint('#a5674f', 'brick', 'floodlit');
  // The passage runs along `t`, and the arch springs from side to side along `n`.
  const [t, n]: [P, P] = [[0.2, 0.98], [-0.98, 0.2]];
  const [cx, cz] = [28, 160];
  const at = (u: number, v: number): P => [cx + t[0] * u + n[0] * v, cz + t[1] * u + n[1] * v];
  const [half, reach, spring] = [10, 11, 7.5];
  for (const u of [-reach, reach]) for (const v of [-half - 2.2, half + 2.2]) {
    const [x, z] = at(u, v);
    mesh.box(x, z, t[0], t[1], 4.4, 4.4, y - 0.2, y + 17.5, brick);
    for (const h of [5.5, 11, 16.6]) mesh.box(x, z, t[0], t[1], 4.9, 4.9, y + h, y + h + 0.6, SAND, SAND, true);
    mesh.turned(x, z, [[1.7, y + 17.5], [1.7, y + 19.4], [2.5, y + 19.7], [1.4, y + 21], [0, y + 21.8]], 10, TEAL);
  }
  for (const v of [-half - 1.6, half + 1.6]) {
    const [x, z] = at(0, v);
    mesh.box(x, z, t[0], t[1], reach * 2 - 4, 1.6, y - 0.2, y + spring, brick);
    mesh.box(x, z, t[0], t[1], reach * 2 - 4, 2, y + spring, y + spring + 0.7, SAND, SAND, true);
  }
  const arch = (k: number, u: number, grow = 0): V3 => {
    const a = Math.PI * k;
    const [x, z] = at(u, -Math.cos(a) * (half + 0.8 + grow));
    return [x, y + spring + Math.sin(a) * (11.5 + grow), z];
  };
  const N = 16;
  mesh.sheet([-reach - 1, reach + 1].map((u) => steps(N).map((k) => arch(k, u))), TEAL, [9, 6], true);
  for (let u = -reach - 1; u <= reach + 1.1; u += 4) mesh.tube(steps(N).map((k) => arch(k, u, 0.08)), Math.abs(u) > reach ? 0.55 : 0.2, 5, TEAL_DARK);
  // Fans of glass and red bars close the ends above head height.
  for (const u of [-reach + 0.6, reach - 0.6]) {
    for (let i = 0; i < N; i++) {
      const [a, b] = [arch(i / N, u, -0.4), arch((i + 1) / N, u, -0.4)];
      const base = y + spring - 1.4;
      const [c, d]: [V3, V3] = [[a[0], base, a[2]], [b[0], base, b[2]]];
      const g = paint('#59777b', 'sheer', 'oxblood', 5);
      mesh.quad(c, d, b, a, g, [i / 4, 0, i / 4 + 0.25, 0.6]);
      mesh.quad(d, c, a, b, g, [i / 4, 0, i / 4 + 0.25, 0.6]);
      if (i) mesh.tube([[a[0], base, a[2]], a], 0.13, 4, RED);
    }
    for (const h of [base0(y, spring), y + spring + 2.2, y + spring + 5.8]) {
      const w = h < y + spring ? 1 : Math.sqrt(Math.max(0, 1 - ((h - y - spring) / 11.1) ** 2));
      const [a, b] = [at(u, -half * w), at(u, half * w)];
      mesh.tube([[a[0], h, a[1]], [b[0], h, b[1]]], h < y + spring ? 0.35 : 0.13, 4, h < y + spring ? SAND : RED);
    }
  }

}
const base0 = (y: number, spring: number): number => y + spring - 1.4;

/** The ring around a garden by the water: pale walls with red bays under grey roofs. */
function ringed(site: Site): void {
  const { mesh } = site;
  const parts: Part[] = [18.5, 27, 27, 10, 27].map((top, i) => ({ ring: tidy(site.city.outline('103_104', RING, i), 0.7), top }));
  const y = lowest(site, parts[2]!.ring);
  parts.forEach((part, k) => {
    const { ring } = part;
    const top = y + part.top;
    const drives = driveways(site, ring, y);
    fronts(parts, part, 0).forEach((f, i) => {
      const line = f.line;
      if (f.foot === 0) {
        shops(site, line, y, y + 4.8, `ring/${k}/${i}`, { rooms: INSIDE, bay: 8, stone: '#c9b896', drives });
        for (const s of sides(line).slice(0, -1)) {
          slab(mesh, s, -0.4, s.length + 0.4, y + 4.7, y + 5.3, -0.1, 0.9, SAND);
          mesh.wall(s.a, s.b, y + 5.3, Math.min(top, y + 8.6), STONE);
        }
      }
      const foot = Math.max(y + 8.6, y + f.foot);
      if (top - foot > 3) for (const s of sides(line).slice(0, -1)) rooms(site, s, foot, top, { wall: paint('#cdbb98', 'punched', 'oxblood', 25), fin: SAND, gap: 4.2, deep: 0.55, wide: 0.45, ...(s.length > 8 ? { bays: { every: 3, p: paint('#a2503e', 'punched', 'white', 8) } } : {}) });
    });
    eaves(mesh, tidy(ring, 1.6), top + 0.3, 1.5, 1.3, METAL, 3.6);
  });
  const mid = curve(run(parts[2]!.ring, [125, 146], [16, 230]), 4, 2);
  const n = Math.round(lengthOf(mid.points) / 22);
  for (let i = 0; i < n; i++) {
    const [x, z] = on(mid, (i + 0.5) / n, -10);
    const [a, b] = [on(mid, (i + 0.4) / n), on(mid, (i + 0.6) / n)];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    if (contains(parts[2]!.ring, x, z)) lantern(mesh, x, z, [(b[0] - a[0]) / l, (b[1] - a[1]) / l], 9, 7, y + 28.4, RED);
  }
}

/** The stone crescent in the forest, with bronze blades, white shades and pyramid-roofed towers. */
function crescent(site: Site): void {
  const { mesh, details } = site;
  const parts: Part[] = [10, 25.5, 6, 29, 9, 5.4, 9].map((top, i) => ({ ring: tidy(site.city.outline('102_104', CRESCENT, i), 0.6), top }));
  const y = lowest(site, parts[1]!.ring);
  const bark = paint('#c9c0ad', 'punched', 'charcoal', 90);
  parts.forEach((part, k) => {
    const { ring } = part;
    const top = y + part.top;
    const drives = driveways(site, ring, y);
    fronts(parts, part, 0).forEach((f, i) => {
      const line = f.line;
      const start = f.foot === 0 ? y + 4.4 : y + f.foot;
      if (f.foot === 0) {
        shops(site, line, y, y + 4.4, `crescent/${k}/${i}`, { rooms: INSIDE, bay: 8, stone: '#c4bba8', metal: '#4c443b', drives });
        for (const s of sides(line).slice(0, -1)) slab(mesh, s, -0.2, s.length + 0.2, y + 4.3, y + 4.8, -0.1, 0.7, STONE);
      }
      for (const s of sides(line).slice(0, -1)) {
        if (k === 1) rooms(site, s, start + 0.4, top, { wall: bark, fin: BRONZE, gap: 4.4, deep: 0.8, wide: 0.35, shades: WHITE });
        else mesh.wall(s.a, s.b, start, top, k === 3 ? paint('#cfc7b6') : STONE);
      }
    });
    if (k === 0) mesh.floor(ring, top, paint('#6f8a4c', 'planting', 'moss'));
    else if (k !== 1 && k !== 3) roof(mesh, ring, top, STONE, { parapet: 0.6, plant: 0 });
  });
  eaves(mesh, tidy(parts[1]!.ring, 1.4), y + 25.8, 1.3, 0.9, METAL, 3.4);
  // Glass lids along the ridge.
  for (const [a, b, n] of [[[48, 168], [104, 238], 7]] as const) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let i = 0; i < n; i++) mesh.box(mix(a[0], b[0], i / (n - 1)), mix(a[1], b[1], i / (n - 1)), (b[0] - a[0]) / l, (b[1] - a[1]) / l, 7, 5, y + 26.7, y + 27.7, paint('#cdd2d1'), PANES);
  }
  // Towers with a column of round windows, a dark open top and a pyramid hat.
  for (const [x, z, wide] of [[31.5, 144, 11], [12, 172, 10], [106, 240, 10]] as const) {
    const top = y + (wide > 10 ? 33 : 30);
    const plan = orient([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]): P => [x + (a! * 0.8 - b! * 0.6) * wide * 0.5, z + (a! * 0.6 + b! * 0.8) * wide * 0.5]));
    mesh.walls(plan, y, top - 6, paint('#d0c8b7', 'tiles', 'white', 3));
    mesh.walls(inset(plan, 0.7), top - 6, top, BRONZE);
    for (const s of sides(plan)) {
      for (const u of [0.02, 0.2, 0.4, 0.6, 0.8, 0.98]) {
        const p = (h: number, o: number): V3 => { const [a, b] = spot(s, s.length * u, o); return [a, h, b]; };
        mesh.tube([p(top - 6.4, 0), p(top - 3, 0.1), p(top + 0.2, 1.1)], 0.3, 4, paint('#cfc7b6'));
      }
      for (let h = y + 9; h < top - 8; h += 4) for (const u of [0.28, 0.72]) {
        const disc = Array.from({ length: 13 }, (_, i): V3 => { const a = (i / 12) * 6.283; const [p, q] = spot(s, s.length * u + Math.cos(a) * 0.85, 0.05); return [p, h + Math.sin(a) * 0.85, q]; });
        const [mx, mz] = spot(s, s.length * u, 0.05);
        const c = mesh.vertex([mx, h, mz], [0.1, 0.3], paint('#2d3a3d', 'sheer', 'aluminium', 9));
        const at = disc.map((v) => mesh.vertex(v, [0.1, 0.3], paint('#2d3a3d', 'sheer', 'aluminium', 9)));
        for (let i = 0; i < 12; i++) mesh.triangle(c, at[i]!, at[i + 1]!);
        details.tube(disc, 0.09, 4, WHITE);
      }
    }
    const hat = inset(plan, -1.9);
    const [cx, cz] = centroid(plan);
    mesh.floor(hat, top, SAND, [], true);
    mesh.pyramid(hat, top, [cx, top + 5.4, cz], METAL);
    mesh.box(cx, cz, 0.8, 0.6, 1.8, 1.8, top + 4, top + 5.4, BRONZE, METAL);
  }
}

const why = 'Modelled by hand in resort-hotels.ts';
export default {
  models: [
    { name: 'Resort: long hotel', tile: '103_103', build: ora },
    { name: 'Resort: round hotel', tile: '103_103', build: round },
    { name: 'Resort: vaulted hotel', tile: '103_103', build: vaulted },
    { name: 'Resort: curved gallery', tile: '103_103', build: gallery },
    { name: 'Resort: green vault', tile: '103_103', build: gate },
    { name: 'Resort: ring hotel', tile: '103_104', build: ringed },
    { name: 'Resort: crescent hotel', tile: '102_104', build: crescent },
  ],
  corrections: Object.fromEntries([ORA, ROUND, VAULTED, GALLERY, GATE, RING, CRESCENT].map((id) => [id, { hide: true, why }])),
} satisfies Landmark;
