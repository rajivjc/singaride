/**
 * Marina Square: three white atrium hotels of the 1980s standing on one long mall.
 * Their outlines, floor by floor, come from the map; the west hotel's flared
 * chequerboard rooms and blank nose, and the north hotel's shaft, crown and pool, were checked
 * against photos.
 * Hotel names are invented.
 */
import { lettering } from '../../hdb/kit.ts';
import type { Site } from '../generic.ts';
import { centroid, circle, contains, orient, tidy, type P, type Ring } from '../shape.ts';
import { ROOF, belt, lowest, roof, sides, spot, type Side } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { STEEL, along, paint } from './kit.ts';
import { LEAF, PLASTER, HOTEL, balconies, balcony, ceiling, divided, joints, mall, patch, roomRow, slab, streetBy, type Balconies, type MallStyle } from './marina-kit.ts';

const MALL = '5c8036b2';
const ROOM = paint('#6f8288', 'curtain', 'charcoal', HOTEL);
const SLOT = paint('#3f4a50', 'curtain', 'charcoal', 32);
const JOINT = paint('#b4b3ac');
const LAMP = paint('#f2e3bd');
const STOREY = 3.5;
const PODIUM = 14;

/** The outline of one floor of the west hotel, split into its two swept sides. Both run with the outside on the same hand. */
function swept(ring: Ring): { west: P[]; east: P[] } {
  const near = ([x, z]: P): number => ring.reduce((best, p, i) => (Math.hypot(p[0] - x, p[1] - z) < Math.hypot(ring[best]![0] - x, ring[best]![1] - z) ? i : best), 0);
  const nose = near([130, 84]);
  const turned = [...ring.slice(nose), ...ring.slice(0, nose)];
  const gap = sides(turned).slice(1).reduce((a, b) => (b.length > a.length ? b : a));
  const cut = turned.indexOf(gap.b);
  return { east: turned.slice(1, cut), west: [...turned.slice(cut), turned[0]!] };
}

/** The west hotel: a broad white slab, and in front of it a blank nose with balconies sweeping back on both sides. */
function westHotel(site: Site): void {
  const { mesh, details, city } = site;
  const outline = (part: number): Ring => city.outline('119_118', MALL, part);
  const bar = outline(37);
  const y = lowest(site, bar);

  const rooms: Balconies = { deep: 1.5, glass: ROOM, bay: 4.2, parapet: 1.05, closed: { from: 0, wide: 0.52 } };
  const top = y + 81.5;
  for (const s of sides(bar)) {
    const views = s.length > 30 && s.n[1] < 0;
    if (!views) {
      mesh.wall(s.a, s.b, y, top, PLASTER);
      if (s.length > 5) joints(details, s, y + PODIUM, top, 3.6, STOREY, JOINT);
      continue;
    }
    // Plain edges frame the balconies.
    const edge = 2.4;
    mesh.wall(s.a, spot(s, edge), y, top, PLASTER);
    mesh.wall(spot(s, s.length - edge), s.b, y, top, PLASTER);
    mesh.wall(spot(s, edge), spot(s, s.length - edge), y, y + PODIUM + 1, PLASTER);
    mesh.wall(spot(s, edge), spot(s, s.length - edge), top - 3, top, PLASTER);
    balconies(mesh, [spot(s, edge), spot(s, s.length - edge)], y + PODIUM + 1.3, top - 3, rooms);
  }
  roof(mesh, bar, top, PLASTER, { parapet: 1.2, plant: 3.4, shrink: 4.6 });

  // The floors get deeper towards the ground. The map gives the outline of every other one.
  const levels = [33, 32, 31, 30, 29, 28, 27, 26].map((part, i) => {
    const { west, east } = swept(outline(part));
    return { y: 25.5 + i * 7, west: divided(west, 9), east: divided(east, 9) };
  });
  const lineAt = (key: 'west' | 'east', h: number): P[] => {
    const t = Math.max(0, Math.min(levels.length - 1.001, (h - levels[0]!.y) / 7));
    const [lo, hi] = [levels[Math.floor(t)]!, levels[Math.floor(t) + 1]!];
    return lo[key].map((p, i) => along(p, hi[key][i]!, t - Math.floor(t)));
  };
  const flared: Balconies = { deep: 2, glass: ROOM, bay: 3.9, parapet: 1.15, slanted: true };
  const base = 11.5;
  const floors = 18;
  for (let f = 0; f < floors; f++) {
    // The rooms are set half a bay along on every other floor, like a chequerboard.
    const closed = { from: (f % 2) * 0.5, wide: 0.5 };
    for (const key of ['west', 'east'] as const) balcony(mesh, lineAt(key, base + (f + 1) * STOREY), y + base + f * STOREY, STOREY, { ...flared, closed });
  }
  const roofLine = y + base + floors * STOREY;
  const upper = outline(26);
  for (const key of ['west', 'east'] as const) ceiling(mesh, lineAt(key, base + floors * STOREY), roofLine, flared);
  mesh.floor(upper, roofLine, ROOF);
  belt(mesh, upper, roofLine - 0.3, 1.5, 0.2, PLASTER);

  // The nose: two blank white walls folded round a dark slot of glass.
  const [a, b]: [P, P] = [[129.7, 84.6], [144.9, 93.7]];
  const face = sides([a, b])[0]!;
  const half = 2.1;
  const at = (d: number, out: number): P => spot(face, d, out);
  const mid = face.length / 2;
  const nose: Ring = [[130.2, 69], a, at(mid - half, 0), at(mid - half, -3), at(mid + half, -3), at(mid + half, 0), b, [157.2, 81.6], [165, 60], [146, 48]];
  const crest = y + 78;
  for (const s of sides(nose)) {
    const glass = Math.abs(s.length - half * 2) < 0.01;
    mesh.wall(s.a, s.b, y, crest, glass ? SLOT : PLASTER);
    if (!glass && s.length > 5) joints(details, s, y + 12, crest, 3.4, STOREY, JOINT);
  }
  mesh.floor(nose, crest, ROOF);
  belt(mesh, nose, crest, 0.9, 0.12, PLASTER);
  // The lift house carries the slot on above the roof.
  const box = [at(mid - 6, -4), at(mid + 6, -4), at(mid + 6, -19), at(mid - 6, -19)] as Ring;
  mesh.prism(orient(box), crest, crest + 6, PLASTER, ROOF);
  const lift = sides(orient(box)).find((s) => s.n[0] * face.n[0] + s.n[1] * face.n[1] > 0.9)!;
  patch(mesh, lift, lift.length / 2 - half, lift.length / 2 + half, crest, crest + 5.2, 0.05, SLOT);
  mesh.turned(...at(mid, -12), [[0.25, crest + 6], [0.08, crest + 17]], 6, STEEL);
  const [nx, nz] = spot(face, mid + 5.4, 0.35);
  lettering(details, 'SERAYA', nx, nz, { nx: face.n[0], nz: face.n[1] }, crest - 5, 1.5, { ...PLASTER, accent: 'charcoal' }, 5);
}

/** A broad canopy over a hotel's front door, with lamps, columns where no car goes, and planters. */
export function porch(site: Site, s: Side, wide: number, deep: number, name: string, colour = '#d0cec6'): void {
  const { mesh, details } = site;
  const y = lowest(site, [s.a, s.b]);
  const mid = s.length / 2;
  const cover = paint(colour);
  slab(mesh, s, mid - wide / 2, mid + wide / 2, y + 5, y + 5.7, 0, deep, cover, ROOF);
  slab(mesh, s, mid - wide / 2 - 0.3, mid + wide / 2 + 0.3, y + 5.7, y + 6.3, deep - 0.8, deep, paint('#8a7350', 'metal'));
  for (const k of [-0.46, -0.16, 0.16, 0.46]) {
    for (const out of [0.9, deep - 1.1]) {
      const p = spot(s, mid + wide * k, out);
      if (!streetBy(site, p, 0.9)) mesh.turned(...p, [[0.45, y - 0.2], [0.45, y + 5]], 12, paint('#b9b0a0', 'granite', 'aluminium', 9));
    }
  }
  for (let k = -wide / 2 + 1.4; k < wide / 2; k += 2.8) {
    for (const out of [deep * 0.3, deep * 0.75]) {
      const [x, z] = spot(s, mid + k, out);
      details.floor(circle(x, z, 0.24, 8), y + 4.98, LAMP, [], true);
    }
  }
  // Glass doors and lit walls behind the canopy, in place of a blank wall.
  patch(mesh, s, mid - wide / 2 + 0.6, mid + wide / 2 - 0.6, y + 0.1, y + 4.9, 0.12, paint('#c8b28c', 'foyer', 'timber', 5));
  const [x, z] = spot(s, mid, deep + 0.02);
  lettering(details, name, x, z, { nx: s.n[0], nz: s.n[1] }, y + 5.72, 0.62, paint('#8a7350', 'metal', 'white'), wide - 2);
  for (const k of [-1, 1]) {
    const [from, to] = [mid + k * (wide / 2 + 1), mid + k * (wide / 2 + 6)].sort((p, q) => p - q) as [number, number];
    if (from < 0.5 || to > s.length - 0.5 || streetBy(site, spot(s, (from + to) / 2, 1.2), 1.6)) continue;
    slab(mesh, s, from, to, y - 0.1, y + 0.6, 0.3, 1.7, paint('#9a958a'));
    slab(details, s, from + 0.1, to - 0.1, y + 0.55, y + 1.5, 0.35, 1.65, LEAF);
  }
}

/** The bay hotel: two slabs of balconies meeting at a sharp corner, with stepped floors filling the angle behind. */
function bayHotel(site: Site): void {
  const { mesh, details, city } = site;
  const ring = city.outline('119_118', MALL, 1);
  const y = lowest(site, ring);
  const top = y + 78;
  const rooms: Balconies = { deep: 1.6, glass: ROOM, bay: 4.1, parapet: 1.1, slanted: true };
  for (const s of sides(ring)) {
    const outer = s.length > 60;
    if (!outer) {
      mesh.wall(s.a, s.b, y, top, s.length > 30 ? { ...PLASTER, facade: 'punched' } : PLASTER);
      if (s.length < 30) joints(details, s, y + 6, top, 3.3, STOREY, JOINT);
      continue;
    }
    const edge = 1.8;
    const line: P[] = [spot(s, edge), spot(s, s.length - edge)];
    mesh.wall(s.a, line[0]!, y, top, PLASTER);
    mesh.wall(line[1]!, s.b, y, top, PLASTER);
    const start = y + (s.n[0] < 0 ? 7.4 : 14.6);
    mesh.wall(line[0]!, line[1]!, y, start, paint('#cfcbbf', 'granite', 'aluminium', 12));
    mesh.wall(line[0]!, line[1]!, top - 2.6, top, PLASTER);
    balconies(mesh, line, start + 0.3, top - 2.6, rooms);
    if (s.n[0] < 0) porch(site, s, 26, 8.5, 'THE KINGFISHER');
  }
  roof(mesh, ring, top, PLASTER, { parapet: 1.2, plant: 3, shrink: 4.4 });
  const core = city.outline('119_118', MALL, 0);
  mesh.prism(core, top, y + 84, PLASTER, ROOF);
  for (const s of sides(core)) patch(mesh, s, 1.6, s.length - 1.6, top + 2, y + 83, 0.05, SLOT);
}

const CREAM = paint('#dcd5c7');
const NIGHT = paint('#39454b', 'curtain', 'charcoal', 45);

/**
 * The tall hotel: two broad banded sides meeting at a round lift shaft of dark glass and
 * pale fins. A round restaurant sits on the shaft, inside a square open frame of steel.
 * The side away from the shaft is folded like a saw. Checked against photos.
 */
function northHotel(site: Site): void {
  const { mesh, details, city } = site;
  const [full, saw, drum, square] = [1, 2, 3, 4].map((part) => city.outline('120_119', '57693227', part)) as [Ring, Ring, Ring, Ring];
  const y = lowest(site, saw);
  const shoulder = y + 116.5;
  const top = y + 130.5;
  const c = centroid(drum);
  const r = Math.hypot(drum[0]![0] - c[0], drum[0]![1] - c[1]);
  const rooms: Balconies = { deep: 1.1, glass: ROOM, bay: 3.9, parapet: 1.25, white: CREAM };
  const near = (s: Side): boolean => Math.hypot(...spot(s, s.length / 2).map((v, i) => v - c[i]!) as P) < r + 2;
  for (const s of sides(full)) {
    if (s.length < 24 || near(s)) continue;
    // The banded field sits in a plain frame, with the name above it.
    const edge = 3.6;
    const line: P[] = [spot(s, edge), spot(s, s.length - edge)];
    const high = top - 6;
    mesh.wall(s.a, line[0]!, y, top, CREAM);
    mesh.wall(line[1]!, s.b, y, top, CREAM);
    mesh.wall(line[0]!, line[1]!, y, y + 18.5, CREAM);
    mesh.wall(line[0]!, line[1]!, high, top, CREAM);
    balconies(mesh, line, y + 18.5, high, rooms);
    for (const [from, to] of [[0, edge], [s.length - edge, s.length]] as const) joints(details, sides([spot(s, from), spot(s, to)])[0]!, y + 18.5, top, 1.8, STOREY, JOINT);
    const [x, z] = spot(s, s.length / 2, 0.45);
    lettering(mesh, 'NIPAH', x, z, { nx: s.n[0], nz: s.n[1] }, high + 0.9, 4.2, { ...CREAM, accent: 'charcoal' });
  }
  const long = (s: Side): boolean => s.length > 24 && !near(s);
  for (const s of sides(saw)) {
    if (long(s)) continue;
    // Each tooth has one side with rooms, looking south, and one blank.
    const south = s.n[1] > 0.6 && s.length < 7;
    mesh.wall(s.a, s.b, y, shoulder, CREAM);
    // Low slots of window on every floor, and one tall floor part of the way up.
    for (let h = y + 20; south && h < shoulder - 2; h += STOREY) {
      const lift = Math.abs(h - y - 72.5) < 1;
      roomRow(mesh, spot(s, 0.3, 0.05), spot(s, s.length - 0.3, 0.05), lift ? h - 0.4 : h + 0.9, h + 2.4, { ...SLOT, seed: HOTEL });
    }
    if (!south && s.length > 3) joints(details, s, y + 18.5, shoulder, 3.2, STOREY, JOINT);
  }
  // The top floors run straight across over the saw.
  mesh.floor(full, shoulder, CREAM, [], true);
  for (const s of sides(full)) {
    if (long(s)) continue;
    mesh.wall(s.a, s.b, shoulder, top, CREAM);
    if (s.n[1] > 0.6 && s.length > 5) for (const h of [2.2, 5.7]) patch(mesh, s, 0.4, s.length - 0.4, shoulder + h, shoulder + h + 1.7, 0.05, SLOT);
  }
  roof(mesh, full, top, CREAM, { plant: 3, shrink: 6 });

  // The lift shaft.
  const neck = y + 137;
  mesh.turned(...c, [[r - 0.7, y], [r - 0.7, neck]], 36, NIGHT, [9, 34]);
  const fins = 18;
  for (let i = 0; i < fins; i++) {
    const a = (i / fins) * Math.PI * 2;
    const [ux, uz] = [Math.cos(a), Math.sin(a)];
    mesh.box(c[0] + ux * (r - 0.25), c[1] + uz * (r - 0.25), -uz, ux, 1.25, 1.1, y, neck, CREAM);
  }
  for (let h = y + 20; h < neck; h += STOREY) mesh.turned(...c, [[r - 0.68, h], [r - 0.62, h], [r - 0.62, h + 0.5], [r - 0.68, h + 0.5]], 36, paint('#6d7270', 'metal'));

  // The restaurant widens out from it.
  const rim = r + 4.4;
  const deck = neck + 3.4;
  mesh.turned(...c, [[r - 0.6, neck - 0.6], [r + 0.6, neck], [rim, deck], [rim, deck + 1.1], [rim - 0.7, deck + 1.2]], 40, CREAM);
  mesh.turned(...c, [[rim - 0.7, deck + 1.2], [rim - 0.7, deck + 4]], 40, NIGHT, [14, 1]);
  mesh.turned(...c, [[rim - 0.7, deck + 4], [rim + 0.5, deck + 4.1], [rim + 0.5, deck + 5.2], [6, deck + 6.6], [5, deck + 8.6], [0, deck + 9]], 40, CREAM);
  mesh.turned(...c, [[0.3, deck + 9], [0.08, deck + 19]], 6, STEEL);

  // The square frame: two rings of beams, joined at the corners and tied back to the shaft.
  const beam = (a: P, ya: number, b: P, yb: number, thick: number): void => mesh.tube([[a[0], ya, a[1]], [b[0], yb, b[1]]], thick, 6, STEEL);
  const corners = [...new Set(tidy(square, 1.5))];
  const [low, up] = [deck + 0.6, deck + 6.4];
  corners.forEach((p, i) => {
    const q = corners[(i + 1) % corners.length]!;
    beam(p, up, q, up, 0.55);
    beam(p, low, q, low, 0.42);
    beam(p, low, p, up, 0.45);
    for (let k = 0; k < 4; k++) {
      const [a, b] = [along(p, q, k / 4), along(p, q, (k + 1) / 4)];
      beam(a, k % 2 ? up : low, b, k % 2 ? low : up, 0.2);
    }
    const d = Math.hypot(p[0] - c[0], p[1] - c[1]);
    beam(along(c, p, (r - 0.3) / d), neck - 3, p, low, 0.36);
    beam(along(c, p, (rim - 0.4) / d), deck + 4.6, p, up, 0.3);
  });
}

/** The middle of the pool. */
const POOL: P = [292, 189 - 256];
const PERGOLA = paint('#e2dfd6');
const DECKING = paint('#cdb79a');

/** The pool on the mall's roof beside the tall hotel, inside a horseshoe of low rooms with a white pergola along it. */
function poolDeck(site: Site): void {
  const { mesh, details, city } = site;
  const horseshoe = city.outline('119_118', MALL, 43);
  const y = lowest(site, city.outline('119_118', MALL, 41));
  const [deck, eave] = [y + 11.6, y + 15.1];
  // The inner edge is the run of corners closest to the middle of the ring.
  const mid = POOL;
  const inner = horseshoe.filter((p) => Math.hypot(p[0] - mid[0], p[1] - mid[1]) < 27);
  const curve = divided(inner, 34);
  const out = (p: P, by: number): P => along(p, mid, by / Math.hypot(p[0] - mid[0], p[1] - mid[1]));
  mesh.floor(circle(...mid, 20.6, 40), deck, DECKING);
  for (let i = 0; i < curve.length; i++) {
    const p = curve[i]!;
    const [a, b] = [out(p, -1.2), out(p, 3.4)];
    details.tube([[a[0], eave + 0.25, a[1]], [b[0], eave + 0.25, b[1]]], 0.13, 4, PERGOLA);
    if (i % 3 === 0) details.turned(...out(p, 3), [[0.16, deck], [0.16, eave + 0.2]], 8, PERGOLA);
  }
  for (const by of [0.4, 1.9, 3.2]) details.tube(curve.map((p) => { const [x, z] = out(p, by); return [x, eave + 0.45, z]; }), 0.1, 4, PERGOLA);

  // A keyhole of water: a round pool with a tongue of deck reaching in.
  const water = paint('#5fb4c4');
  mesh.floor(circle(...mid, 11.4, 40), deck + 0.05, paint('#e6e2d6'));
  mesh.floor(circle(...mid, 10.8, 40), deck + 0.09, water);
  const tongue: P = [mid[0] + 7.6, mid[1] + 6.4];
  const [ux, uz] = [0.765, 0.644];
  mesh.box(...tongue, ux, uz, 9.6, 5.2, deck, deck + 0.14, DECKING);
  mesh.floor(circle(mid[0] + 3.6, mid[1] + 3, 3.4, 24), deck + 0.14, DECKING);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const [cx, cz] = [Math.cos(a), Math.sin(a)];
    if (cx * ux + cz * uz > 0.86) continue;
    const at: P = [mid[0] + cx * 14.6, mid[1] + cz * 14.6];
    for (const k of [-1.1, 1.1]) details.box(at[0] - cz * k, at[1] + cx * k, cx, cz, 1.9, 0.65, deck + 0.25, deck + 0.4, paint('#3f6f9c'));
    if (i % 2) continue;
    details.turned(...at, [[0.04, deck], [0.04, deck + 2.5]], 6, STEEL);
    details.turned(...at, [[1.7, deck + 2.2], [0, deck + 2.9]], 8, paint('#e3b23c'));
  }
}

const BAND = paint('#b4b6b1', 'metal');
const FRONT = paint('#4d656b', 'curtain', 'aluminium', 33);

/** The curved corner towards the road: glass, with a planted ledge under it and a deep metal band over it. */
function curvedFront(site: Site): void {
  const { mesh, details } = site;
  const line = divided([[81, 227], [87, 205], [91, 197], [96, 190], [109, 181], [123, 176], [132, 177], [142, 178]], 26);
  const y = lowest(site, line);
  const c: P = [130, 225];
  const mullion = paint('#cdd0cd', 'metal');
  for (let i = 0; i + 1 < line.length; i++) {
    const [p, q] = [line[i]!, line[i + 1]!];
    const forth = sides([p, q])[0]!;
    // Outwards is away from the middle of the block.
    const s = forth.n[0] * (p[0] - c[0]) + forth.n[1] * (p[1] - c[1]) > 0 ? forth : sides([q, p])[0]!;
    const n = s.length;
    patch(mesh, s, 0, n, y + 6.2, y + 10.4, 0.62, FRONT);
    slab(mesh, s, -0.08, n + 0.08, y + 10.4, y + 14.6, 0, 1.3, BAND);
    slab(mesh, s, -0.1, n + 0.1, y + 14.6, y + 14.9, -0.2, 1.7, PLASTER);
    slab(mesh, s, -0.1, n + 0.1, y + 5.5, y + 6.1, 0, 2, PLASTER);
    slab(details, s, 0, n, y + 6.1, y + 6.9, 1.2, 1.95, LEAF);
    slab(details, s, -0.06, 0.06, y + 6.2, y + 10.4, 0.6, 0.8, mullion);
    slab(details, s, n / 2 - 0.04, n / 2 + 0.04, y + 6.2, y + 10.4, 0.6, 0.72, mullion);
  }
}

/** The glass box over the way in from the plaza, wider at the top and held up on round columns. */
function glassBox(site: Site): void {
  const { mesh, details } = site;
  const wall = [[156, 241], [224, 283]] as P[];
  const forth = sides([wall[0]!, wall[1]!])[0]!;
  const s = forth.n[1] < 0 ? forth : sides([wall[1]!, wall[0]!])[0]!;
  const y = lowest(site, [spot(s, s.length / 2, 5)]);
  const mid = s === forth ? 44 : s.length - 44;
  const at = (half: number, out: number): Ring => orient([spot(s, mid - half, 0), spot(s, mid + half, 0), spot(s, mid + half, out), spot(s, mid - half, out)]);
  const [low, high] = [at(8, 5.4), at(9.4, 6.8)];
  const [foot, top] = [y + 6.2, y + 19];
  mesh.loft(low, foot, high, top, FRONT);
  mesh.floor(low, foot, PLASTER, [], true);
  roof(mesh, high, top, BAND, { parapet: 0.5, plant: 0 });
  belt(mesh, low, foot - 0.35, 0.6, 0.12, BAND);
  belt(mesh, high, top - 0.2, 0.5, 0.12, BAND);
  for (const k of [-6.6, -2.4, 2.4, 6.6]) {
    if (!streetBy(site, spot(s, mid + k, 4.4), 0.7)) mesh.turned(...spot(s, mid + k, 4.4), [[0.36, y - 0.1], [0.36, foot]], 14, PLASTER);
    for (const out of [1.8, 3.4]) details.floor(circle(...spot(s, mid + k, out), 0.22, 10), foot - 0.02, paint('#f2e3bd', 'plain', 'lamp'), [], true);
  }
  const [x, z] = spot(s, mid, 6.95);
  lettering(mesh, 'THE SQUARE', x, z, { nx: s.n[0], nz: s.n[1] }, top - 1.9, 1.3, { ...paint('#2f3b52'), accent: 'white' });
}

const LOOK = { kind: 'block', wall: 'spandrel', street: 'mall', colour: '#8fa3a4', accent: 'aluminium', roof: 'flat', roofColour: '#b7b4aa' } as const;
const STYLE: MallStyle = {
  metal: true, cladding: paint('#aeb0ab'), trim: paint('#d6d3c9'), uprights: paint('#c6c1b4'),
  banners: ['#b5532f', '#2f6f78', '#c79436', '#7a3f5c', '#55803c'], bay: 8.4, ledge: 5.2, planted: true,
};
const why = 'Modelled by hand in marina-square.ts';
const HIDE = { hide: true, why } as const;
/** The stepped floors behind the bay hotel. */
const STEPS = ['47337110', 'ec3e6d99', '2cd81527', 'a876f1b4', '7d9a27ad', 'ec9e5292', 'ac0d051d', '4a29b961', '2a2ac509', '73fcac02', '031e7f15', '2162550c', '18b39ba7', '02ecb318'];

export default {
  draw: (block, site) => {
    if (block.owner.id.startsWith(MALL) && !block.holes.length) {
      // An opening under the pool deck, which keeps lift rooms and tanks off that roof.
      const under = circle(POOL[0] - site.dx, POOL[1] - site.dz, 19, 12);
      if (Math.abs(block.top - block.ground - 11.5) < 1 && under.every(([x, z]) => contains(block.ring, x, z))) block.holes.push(orient(under).reverse());
    }
    if ((block.owner.id.startsWith(MALL) || block.owner.id.startsWith('57693227')) && block.look.wall === 'spandrel') return mall(block, site, STYLE), true;
    return false;
  },
  models: [
    { name: 'Marina Square west hotel', tile: '119_118', build: westHotel },
    { name: 'Marina Square bay hotel', tile: '119_118', build: bayHotel },
    { name: 'Marina Square north hotel', tile: '120_119', build: northHotel },
    { name: 'Marina Square curved front', tile: '119_119', build: curvedFront },
    { name: 'Marina Square glass box', tile: '119_119', build: glassBox },
    { name: 'Marina Square pool deck', tile: '119_118', build: poolDeck },
  ],
  corrections: {
    [MALL]: { look: LOOK, why: 'One mall under three hotels' },
    ...Object.fromEntries(['2404d858', 'f1540a2d', '4a0652a2', '7aa88c52', '9a3a73fc', '6a135354', '28923aea', '5194551c', 'a49f3ca2', '82375069', '6d4a211f', '85c03757', 'fa36dd39'].map((id) => [id, HIDE])),
    ...Object.fromEntries(STEPS.map((id) => [id, { look: { kind: 'block', wall: 'terrace', street: null, colour: '#d6d5cf', accent: 'planting', roof: 'flat', green: true } as const, why }])),
    baf3a0f1: { base: 4.8, height: 5.4, look: { kind: 'canopy', wall: 'plain', colour: '#c9c6bd' }, why: 'It lies across the drive, so it can only be a roof over it. The map guesses 1 m' },
    fde9985b: { look: { kind: 'block', wall: 'sheer', street: null, colour: '#c9cfd0', accent: 'aluminium', roof: 'flat', roofColour: '#c4c3bc' }, why: 'A small glass pavilion on the plaza, not a tiled house. Its use is a guess' },
    f25c5bbb: { hide: true, why: 'The same hotel, mapped twice' },
    '57693227': { look: LOOK, why: 'The foot of the tall hotel' },
    '63df078c': HIDE, '0e3aaad6': HIDE, ed9a6883: HIDE, '28d3c428': HIDE,
    '580e3cf6': { look: { kind: 'block', wall: 'spandrel', street: 'lobby', colour: '#8ba09c', accent: 'aluminium' }, why: 'Glass offices beside Marina Square' },
  },
} satisfies Landmark;
