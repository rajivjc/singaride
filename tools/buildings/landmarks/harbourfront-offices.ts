/**
 * The three glass offices on Harbourfront Place, from street photos of April 2023: two
 * towers of blue glass over silver and white bases, and a pale glass block with darker,
 * finned bays, a box that juts out and a dark metal foot. Guessed: the backs that no
 * street passes, the roofs, and what is inside the halls.
 */
import type { Site } from '../generic.ts';
import type { Mesh, Paint, V3 } from '../mesh.ts';
import { tidy, type P } from '../shape.ts';
import { lowest, roof, sides, spot, type Side } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { groundAt, mix, paint, steps } from './kit.ts';
import { joints, patch, slab, streetBy } from './marina-kit.ts';
import { driveways, withDrives } from './orchard-kit.ts';
import { fronts, shops, type Part } from './sentosa-kit.ts';

const SILVER = paint('#c3c8c8', 'metal');
const PANEL = paint('#d3d7d7', 'metal');
const JOINT = paint('#8d9293');
const VENT = paint('#7c8283', 'metal');
const SHADE = paint('#94b8b1', 'metal');
const LOUVRE = paint('#a4aaa9', 'metal');
const BLUE = paint('#6fb8d0', 'sheer', 'aluminium', 41);
const DEEP = paint('#5ea6c2', 'shelves', 'aluminium', 53);
const CHARCOAL = paint('#50555f', 'metal');
const PERFORATED = paint('#2d3036', 'metal');
const PALE = paint('#cfe6ea', 'sheer', 'aluminium', 17);
/** Pale glass with blinds close behind it, which shows more of them than of the sky. */
const BLINDS = paint('#a9cdd1');
const TEAL = paint('#5fa9a8', 'curtain', 'aluminium', 29);
const GRID = paint('#7b9da1');
const FIN = paint('#a9c4c2');
const STONE = paint('#a9abaa');
const GREENISH = paint('#7fb0ab', 'sheer', 'aluminium', 23);
const DARK = paint('#4a5356', 'sheer', 'charcoal', 7);
const VOID = paint('#17191c');
const WHITE = paint('#dfe9e4', 'sheer', 'aluminium', 9);
const SLAT = paint('#8a6f62');
const DOOR = paint('#c9b7a8');
const HALL = paint('#3b3e44', 'foyer', 'charcoal', 5);

const parts = (site: Site, tile: string, id: string, tops: number[]): Part[] =>
  tops.map((top, i) => ({ ring: tidy(site.city.outline(tile, id, i), 0.3), top }));

/** Storeys of white panels and long windows, one over the other. `share` is how much of each is glass. */
function ribbons(mesh: Mesh, s: Side, y0: number, y1: number, floors: number, share: number, glass: Paint): void {
  for (let i = 0; i < floors; i++) {
    const [a, b] = [mix(y0, y1, i / floors), mix(y0, y1, (i + 1) / floors)];
    const sill = mix(a, b, (1 - share) * 0.65);
    const head = sill + (b - a) * share;
    mesh.wall(s.a, s.b, a, sill, PANEL);
    mesh.wall(s.a, s.b, sill, head, glass, { storeys: 1 });
    mesh.wall(s.a, s.b, head, b, PANEL);
    if (s.length > 6) slab(mesh, s, 0, s.length, sill - 0.12, sill + 0.06, 0, 0.16, SILVER);
  }
}

/** Steel slats on raking struts that lean out over the edge of a roof. */
function pergola({ mesh, details }: Site, s: Side, y: number): void {
  if (s.length < 8) return;
  const at = (d: number, out: number, h: number): V3 => { const [x, z] = spot(s, d, out); return [x, h, z]; };
  const n = Math.max(1, Math.round(s.length / 6));
  const rows = [[-1.6, y + 1.7], [2, y + 3.4]] as const;
  mesh.sheet(rows.map(([out, h]) => steps(n).map((t) => at(t * s.length, out, h))), LOUVRE, [n, 2]);
  mesh.sheet([...rows].reverse().map(([out, h]) => steps(n).map((t) => at(t * s.length, out, h - 0.12))), VENT, [n, 1]);
  for (const [out, h] of rows) mesh.tube([at(0, out, h), at(s.length, out, h)], 0.16, 4, SILVER);
  for (const t of steps(n)) details.tube([at(t * s.length, -0.5, y), at(t * s.length, 1.9, y + 3.2)], 0.12, 4, SILVER);
}

/** A closed foot: grey panels with dark openings between broad piers. */
function panelled(site: Site, s: Side, y: number, drives: ReturnType<typeof driveways>): void {
  const { mesh, details } = site;
  withDrives(site, s, y, y + 6.2, drives, PANEL, (c) => {
    mesh.wall(c.a, c.b, y - 0.3, y + 6.2, STONE);
    const n = Math.floor(c.length / 6);
    for (let i = 0; i < n; i++) {
      const at = (c.length * (i + 0.5)) / n;
      patch(details, c, at - 1.9, at + 1.9, y + 1.3, y + 4.6, 0.03, DARK);
      slab(mesh, c, at - 3.5, at - 2.5, y - 0.2, y + 6.2, 0, 0.35, STONE);
    }
  });
}

/** Green glass behind round columns, on a plinth of pale stone with vents. */
function terrace(site: Site, s: Side, y: number, drives: ReturnType<typeof driveways>): void {
  const { mesh, details } = site;
  withDrives(site, s, y, y + 6.2, drives, HALL, (c) => {
    mesh.wall(c.a, c.b, y - 0.3, y + 1.7, STONE);
    mesh.wall(c.a, c.b, y + 1.7, y + 6.2, GREENISH);
    if (c.length < 2) return;
    slab(mesh, c, 0, c.length, y + 1.6, y + 1.8, 0, 0.75, PANEL);
    slab(mesh, c, 0, c.length, y - 0.2, y + 1.6, 0, 0.6, STONE);
    const n = Math.max(1, Math.round(c.length / 6));
    for (let i = 0; i <= n; i++) {
      const [x, z] = spot(c, mix(0.35, c.length - 0.35, i / n), 0.35);
      mesh.turned(x, z, [[0.33, y + 1.8], [0.33, y + 6.2]], 8, SILVER);
      if (i < n) patch(details, c, (c.length * (i + 0.12)) / n, (c.length * (i + 0.88)) / n, y + 1.1, y + 1.45, 0.63, VENT);
    }
  });
}

/** The foot: piers and halls, a green shade of slats in front of them, and a flat roof over the pavement. */
function foot(site: Site, line: P[], y: number, key: string, drives: ReturnType<typeof driveways>, closed: (s: Side) => boolean): number {
  const { mesh, details } = site;
  for (const s of sides(line).slice(0, -1)) {
    if (closed(s)) panelled(site, s, y, drives);
    else if (s.n[0] > -0.6) terrace(site, s, y, drives);
    else shops(site, [s.a, s.b], y, y + 6.2, `${key}/${Math.round(s.a[0])}`, { rooms: ['lobby', 'lounge'], bay: 6, stone: '#b9bab6', metal: '#4b5458', drives, back: HALL });
    mesh.wall(s.a, s.b, y + 6.2, y + 7.4, PANEL);
    if (s.length < 4) continue;
    const n = Math.max(1, Math.round(s.length / 6));
    for (let i = 0; i < n; i++) {
      const [from, to] = [(s.length * i) / n + 0.35, (s.length * (i + 1)) / n - 0.35];
      const mid = spot(s, (from + to) / 2, 0.6);
      if (streetBy(site, mid, 0.5)) continue;
      patch(details, s, from, to, y + 4.5, y + 6, 0.42, SHADE);
      slab(details, s, from, to, y + 6, y + 6.12, 0, 0.46, SILVER);
    }
    slab(mesh, s, -0.8, s.length + 0.8, y + 6.7, y + 7.25, -0.1, 2, SILVER);
  }
  return y + 7.4;
}

interface Tower { tile: string; id: string; tops: number[]; low: number[]; /** Sides without halls. */ closed: (s: Side) => boolean }

/** A tower of blue glass with a thin silver ledge at every floor, between lower wings of white bands. */
function blueTower(site: Site, o: Tower): number {
  const { mesh, details } = site;
  const all = parts(site, o.tile, o.id, o.tops);
  const y = lowest(site, all[0]!.ring);
  // Streets run on from one part into the next.
  const drives = driveways(site, tidy(site.city.outline(o.tile, o.id), 0.3), y);
  all.forEach((part, k) => {
    const top = y + part.top;
    const wing = o.low.includes(k);
    roof(mesh, part.ring, top, SILVER, { parapet: 1.2, plant: part.top > 60 ? 5 : 0, shrink: 5 });
    fronts(all, part, 0).forEach((f, i) => {
      let from = y + f.foot;
      if (f.foot === 0) from = foot(site, f.line, y, `${o.id}/${k}/${i}`, drives, o.closed);
      if (top - from < 1) return;
      for (const s of sides(f.line).slice(0, -1)) {
        if (wing) {
          // A storey of panels with vents, then the offices.
          const next = f.foot === 0 && top - from > 7 ? from + 3.6 : from;
          if (next > from) {
            mesh.wall(s.a, s.b, from, next, PANEL);
            const n = Math.floor(s.length / 6.5);
            for (let q = 0; q < n; q++) patch(details, s, (s.length * (q + 0.5)) / n - 2.2, (s.length * (q + 0.5)) / n + 2.2, from + 0.9, from + 2.7, 0.03, VENT);
          }
          ribbons(mesh, s, next, top, Math.max(1, Math.round((top - next) / 3.8)), 0.52, BLUE);
          pergola(site, s, top);
          joints(details, s, from, top, 3, 100, JOINT);
          continue;
        }
        const floors = Math.max(1, Math.round((top - from) / 3.9));
        if (s.length < 5) mesh.wall(s.a, s.b, from, top, PANEL);
        else mesh.wall(s.a, s.b, from, top, DEEP);
        for (let q = 1; q <= floors; q++) {
          const h = mix(from, top, q / floors);
          slab(q % 3 ? details : mesh, s, 0, s.length, h - 0.5, h - 0.22, 0, 0.42, SILVER);
        }
        if (s.length > 12) for (const d of [0, s.length - 1.1]) slab(mesh, s, d, d + 1.1, from, top + 0.6, 0, 0.3, PANEL);
        slab(mesh, s, -0.4, s.length + 0.4, top + 0.4, top + 1.3, -0.1, 0.9, SILVER);
      }
    });
  });
  return y;
}

/** The tall porch at the west door of the first tower: a flat roof on five round columns, over the low hall. */
function porch(site: Site): void {
  const { mesh } = site;
  const line = sides([[188.5, 123], [185.2, 152]])[0]!;
  const y = groundAt(site, 182, 138);
  slab(mesh, line, 0, line.length, y + 10, y + 11.1, -5, 6, SILVER);
  slab(mesh, line, 0.8, line.length - 0.8, y + 11.1, y + 11.5, -4.4, 5.2, PANEL);
  for (let i = 0; i < 5; i++) {
    const [x, z] = spot(line, 2 + ((line.length - 4) * i) / 4, 4);
    mesh.turned(x, z, [[0.7, y - 0.2], [0.7, y + 5.4], [0.55, y + 5.5], [0.55, y + 10]], 12, SILVER);
  }
}

/** A bay of darker glass with a ledge at every floor. Its edges may slope: `low` and `high` are where it begins and ends, below and above. */
function bay(site: Site, s: Side, low: P, high: P, y0: number, y1: number, floors: number): void {
  const at = (d: number, h: number, out: number): V3 => { const [x, z] = spot(s, d, out); return [x, h, z]; };
  for (let i = 0; i < floors; i++) {
    const [t, u] = [i / floors, (i + 1) / floors];
    const [a, b] = [mix(y0, y1, t), mix(y0, y1, u)];
    site.mesh.panel(at(mix(low[0], high[0], t), a, 0.12), at(mix(low[1], high[1], t), a, 0.12), at(mix(low[1], high[1], u), b, 0.12), at(mix(low[0], high[0], u), b, 0.12), TEAL);
    slab(i % 2 ? site.details : site.mesh, s, mix(low[0], high[0], t), mix(low[1], high[1], t), a - 0.09, a + 0.09, 0, 0.85, FIN);
  }
}

const spot3 = (s: Side, d: number, out: number, h: number): V3 => { const [x, z] = spot(s, d, out); return [x, h, z]; };

/** The foot: a dark opening under a band of white glass, between broad piers of dark metal. */
function raised(site: Site, s: Side, y: number, top: number, drives: ReturnType<typeof driveways>): void {
  const { mesh } = site;
  withDrives(site, s, y, top, drives, VOID, (c) => {
    mesh.wall(c.a, c.b, y - 0.3, y + 3.6, VOID);
    mesh.wall(c.a, c.b, y + 3.6, top, WHITE);
    const n = Math.max(1, Math.round(c.length / 8));
    for (let i = 0; i <= n; i++) {
      const at = mix(0.7, c.length - 0.7, i / n);
      slab(mesh, c, at - 0.7, at + 0.7, y - 0.2, top, 0, 0.45, CHARCOAL);
    }
    slab(mesh, c, 0, c.length, y + 3.3, y + 3.7, 0, 0.3, CHARCOAL);
  });
}

/** The pale glass block at the corner of Harbourfront Avenue. */
function paleBlock(site: Site): void {
  const { mesh, details } = site;
  const all = parts(site, '103_107', '05c9985f', [30, 9]);
  const [main, annex] = all as [Part, Part];
  const y = lowest(site, main.ring);
  const drives = driveways(site, tidy(site.city.outline('103_107', '05c9985f'), 0.3), y);
  const [base, top] = [y + 6, y + main.top];
  roof(mesh, main.ring, top, FIN, { parapet: 1.1, plant: 3.5, shrink: 9 });
  fronts(all, main, 0).forEach((f) => {
    for (const s of sides(f.line).slice(0, -1)) {
      const from = f.foot ? y + f.foot : base;
      if (f.foot === 0) raised(site, s, y, base, drives);
      mesh.wall(s.a, s.b, from, top, BLINDS);
      joints(details, s, from, top, 2, 2.05, GRID);
      slab(mesh, s, 0, s.length, from - 0.2, from + 0.15, 0, 0.3, CHARCOAL);
      const west = s.n[0] < -0.75;
      const south = s.n[1] > 0.75;
      if (south && s.length > 55) {
        bay(site, s, [3, 33], [9, 24], base, top - 1.5, 6);
        bay(site, s, [37, 58], [43, 60], base, top - 1.5, 6);
        // A tall frame of dark metal at the east end, open at the top, with a balcony.
        slab(mesh, s, s.length - 1.6, s.length, y, top + 3.2, 0, 0.9, CHARCOAL);
        slab(mesh, s, s.length - 11, s.length, top + 2.6, top + 3.2, -5, 0.9, CHARCOAL);
        slab(mesh, s, s.length - 9.5, s.length - 1.6, y + 21, y + 21.5, 0, 3, PANEL);
        slab(details, s, s.length - 9.5, s.length - 1.6, y + 21.5, y + 22.6, 2.9, 2.98, FIN);
      } else if (south && s.length > 25) {
        bay(site, s, [16, s.length - 1], [24, s.length - 1], base, y + 21, 4);
        // The box that juts out, two storeys high.
        slab(mesh, s, s.length - 17, s.length - 5, y + 21.5, top + 1.4, -0.2, 5, PANEL);
        for (const [a, b] of [[22.6, 25.2], [26.4, 29]] as const) patch(mesh, s, s.length - 16.4, s.length - 5.6, y + a, y + b, 5.03, PALE);
        patch(mesh, s, s.length - 17, s.length - 5, y + 21.5, y + 22, 5.04, CHARCOAL);
      } else if (west && s.length > 15) {
        bay(site, s, [0, s.length], [0, s.length], base, base + 4, 1);
      }
    }
  });
  // Dark metal with two strips of pierced panels on the side of the avenue.
  const west = sides(main.ring).filter((s) => s.n[0] < -0.75).sort((a, b) => b.length - a.length)[0]!;
  const mid = west.length * 0.4;
  slab(mesh, west, mid - 5, mid + 5, y, top + 1.2, 0, 0.7, CHARCOAL);
  for (const d of [-2.6, 2.6]) patch(mesh, west, mid + d - 0.7, mid + d + 0.7, y + 1.5, top - 0.5, 0.73, PERFORATED);
  joints(details, { ...west, a: spot(west, mid - 5, 0.71), b: spot(west, mid + 5, 0.71), length: 10 }, y + 1, top, 2.5, 2.9, paint('#2f3238'));
  // The low dark annex.
  roof(mesh, annex.ring, y + annex.top, CHARCOAL, { parapet: 0.8 });
  fronts(all, annex, 0).forEach((f) => {
    for (const s of sides(f.line).slice(0, -1)) {
      mesh.wall(s.a, s.b, y - 0.3, y + annex.top, CHARCOAL);
      joints(details, s, y, y + annex.top, 2.4, 1.5, paint('#2f3238'));
      if (s.length < 5) continue;
      // An opening behind brown slats, and a door with steps and a rail below it.
      const mid = s.length / 2;
      patch(mesh, s, mid - 2.3, mid + 2.3, y + 3, y + 7.4, 0.04, VOID);
      for (let h = y + 3.2; h < y + 6; h += 0.34) slab(details, s, mid - 2.3, mid + 2.3, h, h + 0.14, 0.05, 0.13, SLAT);
      patch(mesh, s, mid + 0.4, mid + 2, y + 0.5, y + 2.7, 0.05, DOOR);
      slab(mesh, s, mid, mid + 2.4, y, y + 0.5, 0, 1.1, STONE);
      for (const d of [mid + 0.1, mid + 2.3]) details.tube([spot3(s, d, 0.1, y + 1.4), spot3(s, d, 1.05, y + 1.4), spot3(s, d, 1.05, y)], 0.03, 4, SILVER);
    }
  });
}

export default {
  models: [
    { name: 'HarbourFront Tower One', tile: '103_107', build: (site) => { blueTower(site, { tile: '103_107', id: 'f8abd9a2', tops: [24, 27, 68, 60, 60], low: [0, 1], closed: (s) => s.n[0] > 0.6 || s.n[1] > 0.6 }); } },
    { name: 'Keppel Bay Tower', tile: '102_107', build: (site) => { blueTower(site, { tile: '102_107', id: '59282f59', tops: [27, 24, 72, 64, 64, 18, 8], low: [0, 1, 5, 6], closed: (s) => s.n[1] > 0.6 || s.a[1] > 158 }); porch(site); } },
    { name: 'The offices on Harbourfront Place', tile: '103_107', build: paleBlock },
  ],
  corrections: {
    f8abd9a2: { hide: true, why: 'Modelled by hand in harbourfront-offices.ts' },
    '59282f59': { hide: true, why: 'Modelled by hand in harbourfront-offices.ts' },
    '05c9985f': { hide: true, why: 'Modelled by hand in harbourfront-offices.ts' },
  },
} satisfies Landmark;
