/**
 * The white mall, the cable car tower and the cruise terminal at HarbourFront. The mall
 * follows street photos of April 2023. It closed in July 2026 to be rebuilt, and it still
 * stands here. The cable cars run through the top of the tower. Guessed: the roofs, the
 * south side of the mall, the terminal and its pier. The offices next door are in
 * harbourfront-offices.ts.
 */
import { lettering } from '../../hdb/kit.ts';
import type { Site } from '../generic.ts';
import type { V3 } from '../mesh.ts';
import { circle, inset, orient, tidy, type P, type Ring } from '../shape.ts';
import { belt, belts, fins, lobby, lowest, roof, rounded, sides, spot, type Side } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { groundAt, mix, paint, steps } from './kit.ts';
import { joints, patch, slab, streetBy } from './marina-kit.ts';
import { curve, driveways, withDrives } from './orchard-kit.ts';
import { PAVING, fronts, hang, shops, sweep, type Part } from './sentosa-kit.ts';

const WHITE = paint('#dadcd9', 'metal');
const HOLLOW = paint('#2c2f31');
const GREY = paint('#a7aaa8');
const SLATS = paint('#8b8f8e', 'metal');
const GREENISH = paint('#cfe5e0', 'mullions', 'aluminium', 21);
const CENTRE = '1037d94d';
const SHIFT = 31;
const PLAIN = paint('#c6c8c3', 'metal');
const CLEAR = paint('#5b7884', 'curtain', 'aluminium', 17);
const BLUE = paint('#5ea6c2', 'curtain', 'aluminium', 53);
const SILVER = paint('#b9bebe', 'metal');
const RING = paint('#9fd3e2', 'plain', 'lamp');
const FROSTED = paint('#c4d3cf');
const STEEL = paint('#a9b0b2', 'metal');
const TIN = paint('#c9cdcc', 'metal');
const CONCRETE = paint('#a8a59b');

const outlines = (site: Site, tile: string, id: string, tops: number[], soft = 0.3): Part[] =>
  tops.map((top, i) => ({ ring: tidy(site.city.outline(tile, id, i), soft), top }));

/** Floors of a car park: dark behind, with a white wall at every floor and a few columns. */
function decks({ mesh, details }: Site, s: Side, y0: number, y1: number, floors: number): void {
  mesh.wall(s.a, s.b, y0, y1, HOLLOW);
  for (let i = 0; i < floors; i++) {
    const h = mix(y0, y1, i / floors);
    slab(mesh, s, 0, s.length, h, h + 1.35, 0, 0.5, WHITE);
  }
  const n = Math.round(s.length / 8);
  for (let q = 1; q < n; q++) slab(details, s, (s.length * q) / n - 0.3, (s.length * q) / n + 0.3, y0, y1, 0, 0.47, WHITE);
}

/** A round front of white tiles with a dark foot, green glass and a broad band of slats. */
function drum(site: Site, line: P[], y: number, top: number): void {
  const { mesh } = site;
  const c = curve(line, 1.6, 1);
  hang(mesh, c, 0, y - 0.3, y + 1.5, paint('#26282a'));
  hang(mesh, c, 0, y + 1.5, y + 4.6, paint('#4f9f8a', 'sheer', 'aluminium', 7));
  hang(mesh, c, 0, y + 4.6, y + 7, WHITE);
  hang(mesh, c, 0, y + 7, top - 0.6, paint('#6a635e', 'metal'));
  sweep(mesh, c, [[0, top - 0.6], [1.3, top - 0.4], [1.4, top + 0.5], [0, top + 0.9]], WHITE);
}

/** A leaning drum of glass, two storeys over the pavement. */
function glassDrum(site: Site, line: P[], y: number, top: number): void {
  const { mesh } = site;
  const c = curve(line, 1.8, 1);
  sweep(mesh, c, [[0, y + 5], [1.8, top - 1.4]], GREENISH);
  for (const t of [0.02, 0.34, 0.67]) sweep(mesh, c, [[1.8 * t, y + 5 + (top - 6.4 - y) * t], [1.8 * t + 0.25, y + 5.05 + (top - 6.4 - y) * t], [1.8 * t + 0.25, y + 5.25 + (top - 6.4 - y) * t], [1.8 * t, y + 5.3 + (top - 6.4 - y) * t]], WHITE);
  sweep(mesh, c, [[1.6, top - 1.4], [2.7, top - 1.1], [2.7, top - 0.3], [0, top + 0.5]], WHITE);
}

/** The long white block: a mall, floors of car park with open sides, offices above, and a round front at each end of the north side. */
function centre(site: Site): void {
  const { mesh, details } = site;
  const parts = outlines(site, '103_107', CENTRE, [43, 46, 50, 50, 43, 46, 46, 11, 11, 14]);
  // Photos show the eastern shaft further south than the map does, with the porch north of it.
  parts[5]!.ring = parts[5]!.ring.map(([x, z]): P => [x, z + SHIFT]);
  parts[4]!.ring = parts[4]!.ring.filter(([x, z]) => !(x > 185 && x < 206 && z > 178 && z < 205));
  const y = lowest(site, parts[4]!.ring);
  const drives = driveways(site, tidy(site.city.outline('103_107', CENTRE), 0.3), y);
  parts.forEach((part, k) => {
    const { ring } = part;
    const top = y + part.top;
    const shaft = [1, 2, 3, 5, 6].includes(k);
    roof(mesh, ring, top, WHITE, { parapet: k > 6 ? 0.8 : 1.3, plant: k === 4 ? 4 : 0, shrink: 14 });
    fronts(parts, part, 0).forEach((f, i) => {
      const open = sides(f.line).slice(0, -1);
      if (f.foot > 0) {
        for (const s of open) shaft || top - y - f.foot < 4 ? mesh.wall(s.a, s.b, y + f.foot, top, WHITE) : offices(site, s, y + f.foot, top);
        return;
      }
      if (k === 7) return drum(site, f.line, y, top);
      if (shaft) {
        for (const s of open) {
          withDrives(site, s, y, y + 6, drives, WHITE, (c) => mesh.wall(c.a, c.b, y - 0.3, y + 6, WHITE));
          mesh.wall(s.a, s.b, y + 6, top, WHITE);
          joints(details, s, y, top, 2.6, 2.6, GREY);
          if (s.length > 12) patch(details, s, s.length / 2 - 0.35, s.length / 2 + 0.35, y + 8, top - 2, 0.05, SLATS);
        }
        return;
      }
      // The longest front to the west has no shops: the ramp of the car park stands there.
      const west = open.length === 1 && open[0]!.n[0] < -0.9 && open[0]!.length > 70;
      if (!west) shops(site, k === 9 ? curve(f.line, 2.2, 1).points : f.line, y, y + 4.8, `harbour/${k}/${i}`, { rooms: ['cloth', 'lobby', 'gallery', 'jewels'], bay: 7.5, drives, names: true, stone: '#d3d5d1' });
      if (k === 9) return glassDrum(site, f.line, y, top);
      for (const s of open) {
        if (west) {
          rampFront(site, s, y);
          decks(site, s, y + 14, y + 27.5, 5);
          offices(site, s, y + 27.5, top);
          continue;
        }
        slab(mesh, s, -0.8, s.length + 0.8, y + 4.8, y + 5.4, -0.1, 1.7, WHITE);
        mesh.wall(s.a, s.b, y + 4.8, y + 5.4, WHITE);
        if (k === 8) { mesh.wall(s.a, s.b, y + 5.4, top, GREENISH); slab(mesh, s, 0, s.length, top - 0.8, top + 0.2, 0, 0.6, WHITE); continue; }
        // Two storeys of pale glass and panels.
        for (const h of [5.4, 9.4]) {
          mesh.wall(s.a, s.b, y + h, y + h + 1.3, WHITE);
          mesh.wall(s.a, s.b, y + h + 1.3, y + h + 4, GREENISH, { storeys: 1 });
        }
        slab(mesh, s, 0, s.length, y + 13.3, y + 14.2, 0, 0.7, WHITE);
        decks(site, s, y + 14, y + 27.5, 5);
        offices(site, s, y + 27.5, top);
      }
    });
  });
  canopies(site, y);
}

/** The west front below the car park: white panels, and a round ramp that climbs along the wall between tall columns. */
function rampFront(site: Site, s: Side, y: number): void {
  const { mesh, details } = site;
  const [from, to, bulge] = [28, 70, 5.4];
  const open = to - from;
  for (const [a, b] of [[0, from], [to, s.length]] as const) {
    const part = { ...s, a: spot(s, a), b: spot(s, b), length: b - a };
    mesh.wall(part.a, part.b, y - 0.3, y + 14, WHITE);
    joints(details, part, y, y + 14, 2.6, 2.2, GREY);
  }
  patch(mesh, s, 0.5, from - 0.4, y + 4.7, y + 5.3, 0.05, HOLLOW);
  patch(mesh, s, 0.5, 9, y + 0.1, y + 3.1, 0.05, SLATS);
  for (let h = 8.2; h < 10.6; h += 0.3) patch(details, s, 2, 17, y + h, y + h + 0.13, 0.05, GREY);
  // Behind the ramp it is dark, and there are white panels over it.
  mesh.wall(spot(s, from), spot(s, to), y - 0.3, y + 11.4, HOLLOW);
  mesh.wall(spot(s, from), spot(s, to), y + 11.4, y + 14, WHITE);
  const n = 20;
  const rim = (i: number, back = 0): P => spot(s, from + (open * i) / n, Math.max(0, bulge * Math.sqrt(Math.max(0, 1 - ((2 * i) / n - 1) ** 2)) - back));
  const v = ([x, z]: P, h: number): V3 => [x, h, z];
  // Two turns of the ramp, both rising to the south: the edge, its underside and its top.
  for (const [low, high, deep] of [[4.2, 6, 1.9], [10.4, 13, 1.9]] as const) {
    for (let i = 0; i < n; i++) {
      const [h, k] = [mix(low, high, i / n) + y, mix(low, high, (i + 1) / n) + y];
      const [a, b, c, d] = [rim(i), rim(i + 1), spot(s, from + (open * i) / n, 0), spot(s, from + (open * (i + 1)) / n, 0)];
      mesh.panel(v(a, h - deep / 2), v(b, k - deep / 2), v(b, k + deep / 2), v(a, h + deep / 2), WHITE);
      mesh.panel(v(c, h - deep / 2), v(d, k - deep / 2), v(b, k - deep / 2), v(a, h - deep / 2), GREY);
      mesh.panel(v(a, h + deep / 2), v(b, k + deep / 2), v(d, k + deep / 2), v(c, h + deep / 2), GREY);
    }
  }
  for (const i of [1, 5, 9, 13, 17, 19]) {
    const [x, z] = rim(i, 0.5);
    mesh.box(x, z, ...s.t, 0.9, 0.9, y - 0.2, y + mix(10.4, 13, i / n), WHITE);
  }
  // A row of white boards closes the ground below it.
  for (let i = 0; i < n; i++) mesh.wall(rim(i, 0.2), rim(i + 1, 0.2), y - 0.2, y + 2.3, WHITE);
  slab(mesh, s, to + 0.6, s.length - 0.4, y - 0.2, y + 10.4, 0, 3.4, WHITE);
  patch(details, s, to + 2, s.length - 2.2, y + 5.6, y + 9.2, 3.45, SLATS);
}

/** Broad white bands with dark, sunken windows between them. */
function offices({ mesh }: Site, s: Side, y0: number, y1: number): void {
  const floors = Math.max(1, Math.round((y1 - y0) / 3.9));
  mesh.wall(s.a, s.b, y0, y1, paint('#39464d', 'sheer', 'aluminium', 13));
  for (let i = 0; i < floors; i++) slab(mesh, s, 0, s.length, mix(y0, y1, i / floors), mix(y0, y1, (i + 0.64) / floors), 0, 0.6, WHITE);
}

/** The porch over the taxi stand with the name on its edge, and the covered walk along the car park. */
function canopies(site: Site, y: number): void {
  const { mesh, details } = site;
  const porch = sides([[222.6, 210], [222.6, 181]])[0]!;
  slab(mesh, porch, 0, porch.length, y + 5, y + 6.7, -13.4, 0, WHITE);
  for (const d of [2.5, 14.5, 26.5]) for (const out of [-1.6, -9.5]) {
    const [x, z] = spot(porch, d, out);
    if (!streetBy(site, [x, z], 0.9)) mesh.turned(x, z, [[0.6, y - 0.2], [0.6, y + 5]], 12, WHITE);
  }
  const [nx, nz] = spot(porch, porch.length / 2, 0.06);
  lettering(mesh, 'HARBOURFRONT', nx, nz, { nx: porch.n[0], nz: porch.n[1] }, y + 5.2, 1.3, paint('#d3d5d1', 'plain', 'turquoise'), 20);
  const walk = sides([[122.5, 214], [122.5, 278]])[0]!;
  slab(mesh, walk, 0, walk.length, y + 3.9, y + 4.2, -1.6, 2.9, WHITE);
  slab(mesh, walk, 0.3, walk.length - 0.3, y + 3.6, y + 3.9, 2.3, 2.6, STEEL);
  // Frosted glass at the back, white columns, and benches between them.
  for (let d = 0.5; d + 9 < walk.length; d += 10) slab(mesh, walk, d, d + 9, y + 2.6, y + 3.6, -1.5, -1.4, FROSTED);
  for (let d = 2; d < walk.length; d += 10) {
    const [x, z] = spot(walk, d, 1.2);
    if (!streetBy(site, [x, z], 0.4)) mesh.turned(x, z, [[0.17, y - 0.1], [0.17, y + 3.9]], 8, WHITE);
    if (d + 6.5 < walk.length) slab(details, walk, d + 2.5, d + 5.5, y + 0.4, y + 0.5, 0.9, 1.4, STEEL);
    if (d + 6.5 < walk.length) for (const e of [d + 2.8, d + 5.1]) slab(details, walk, e, e + 0.1, y, y + 0.4, 1, 1.3, STEEL);
  }
}

/** The slim tower that the cable cars pass through, 60 m up. */
function ropeTower(site: Site): void {
  const { mesh, details } = site;
  const whole = rounded(tidy(site.city.outline('103_107', 'a2de212f'), 1), 2.6, 4);
  const y = lowest(site, whole);
  const top = y + 52;
  const foot = lobby(site, whole, { height: 8, back: 2, stone: '#c7c2b5', name: 'CABLE CAR', doors: 2 });
  // Blue glass in the middle of each side, silver panels at the corners.
  for (const s of sides(whole)) mesh.wall(s.a, s.b, foot, top, s.length > 8 ? BLUE : SILVER);
  belts(mesh, whole, foot + 4, top, 4, 0.35, 0.3, WHITE);
  fins(details, whole, foot, top, 3, 0.4, STEEL);
  belt(mesh, whole, foot - 0.2, 0.9, 0.6, WHITE);
  // The hall of the cable car is open to the north and the south.
  const hall = inset(whole, -0.8);
  mesh.prism(hall, top, top + 0.9, WHITE, PAVING, true);
  const lid = y + 66;
  mesh.prism(hall, lid, lid + 2.4, WHITE, paint('#a9aba8', 'roof'), true);
  belt(mesh, hall, lid + 2, 0.5, 0.5, RING);
  const [cx, cz] = [4.2, 202];
  for (const s of sides(whole)) {
    const [x] = spot(s, s.length / 2);
    const ends = Math.abs(s.n[1]) > 0.62;
    if (!ends) mesh.wall(s.a, s.b, top + 0.9, lid, CLEAR);
    else if (Math.abs(x - cx) > 6.8) mesh.wall(s.a, s.b, top + 0.9, lid, PLAIN);
  }
  for (const dz of [-18, -6, 6, 18]) for (const dx of [-7, 7]) mesh.turned(cx + dx - dz * 0.12, cz + dz, [[0.5, top + 0.9], [0.5, lid]], 10, WHITE);
  mesh.box(cx, cz, 0.12, 1, 34, 1.2, lid - 1.6, lid - 0.8, STEEL, STEEL, true);
  for (const k of [-2.8, 2.8]) mesh.box(cx + k, cz, 0.12, 1, 36, 0.5, lid - 2.6, lid - 1.6, paint('#4b5054', 'metal'), undefined, true);
}

/** The ferry and cruise terminal: glass under a long roof in three waves. */
function terminal(site: Site): void {
  const { mesh, details } = site;
  const ring = tidy(site.city.outline('102_106', '820b33be'), 2.5);
  const y = lowest(site, ring);
  const drives = driveways(site, ring, y);
  const line = [...ring, ring[0]!];
  shops(site, line, y, y + 5.6, 'terminal', { rooms: ['lobby', 'lounge', 'gallery'], bay: 9, drives, stone: '#cfcdc4' });
  mesh.walls(ring, y + 5.6, y + 11.4, CLEAR);
  belt(mesh, ring, y + 5.4, 0.7, 2.2, WHITE);
  belt(mesh, ring, y + 10.9, 0.6, 0.5, WHITE);
  const long = sides(ring).reduce((a, b) => (b.length > a.length ? b : a));
  const deep = 62;
  const [L, U] = [long.length + 6, 48];
  // The top line rises and falls along the building and droops at both sides.
  const at = (i: number, j: number, under = 0): V3 => {
    const [x, z] = spot(long, -3 + (L * i) / U, 3 - (deep + 5) * j);
    const wave = Math.abs(Math.sin((i / U) * Math.PI * 3)) ** 0.7;
    return [x, y + 11.3 + wave * 3.6 + Math.sin(j * Math.PI) * 1.4 - under, z];
  };
  mesh.sheet(steps(6).map((j) => steps(U).map((_, i) => at(i, j))), TIN, [L / 3, deep / 3]);
  mesh.sheet([...steps(6)].reverse().map((j) => steps(U).map((_, i) => at(i, j, 0.35))), WHITE, [20, 8]);
  for (const j of [0, 1]) mesh.tube(steps(U).map((_, i) => at(i, j, 0.17)), 0.26, 6, WHITE);
  for (const s of sides(ring)) {
    const n = Math.round(s.length / 9);
    for (let i = 0; i <= n; i++) {
      const [x, z] = spot(s, (s.length * i) / Math.max(1, n), 1.3);
      details.tube([[x, y + 6, z], [x, y + 11.6, z]], 0.13, 6, WHITE);
    }
  }
  const front = sides(ring).reduce((a, b) => (b.n[1] < a.n[1] ? b : a));
  const [x, z] = spot(front, front.length / 2, 2.32);
  lettering(mesh, 'CRUISE AND FERRY TERMINAL', x, z, { nx: front.n[0], nz: front.n[1] }, y + 6.3, 1.4, paint('#d3d5d1', 'plain', 'charcoal'), front.length - 20);
}

/** The long finger where ships tie up: a covered walk on a concrete deck. */
function pier(site: Site): void {
  const { mesh, details } = site;
  const y = groundAt(site, 128, 90);
  const deck = orient([[117.6, 94], [136.6, 94], [135, 227], [-112, 225], [-112, 201], [108, 203], [118, 193]] as Ring);
  mesh.prism(deck, y - 5, y, CONCRETE, PAVING);
  belt(mesh, deck, y - 1.1, 0.5, 0.35, paint('#33373a'));
  const wide = 6.4;
  const path: P[] = [[126.5, 97], [126.5, 213.5], [-104, 212.5]];
  for (let i = 0; i + 1 < path.length; i++) {
    const s = sides([path[i]!, path[i + 1]!])[0]!;
    const [from, to] = [i ? -wide / 2 : 0, s.length + (i ? 0 : wide / 2)];
    for (const k of [-1, 1]) {
      const [a, b] = [spot(s, from, (k * wide) / 2), spot(s, to, (k * wide) / 2)];
      const [p, q] = k > 0 ? [a, b] : [b, a];
      mesh.wall(p, q, y, y + 1, WHITE);
      mesh.wall(p, q, y + 1, y + 4.1, CLEAR);
    }
    slab(mesh, s, from - 0.8, to + 0.8, y + 4.1, y + 4.6, -wide / 2 - 0.9, wide / 2 + 0.9, WHITE, TIN);
    slab(mesh, s, from, to, y + 4.6, y + 5.5, -1.1, 1.1, RING, TIN);
    for (let u = 6; u < s.length; u += 12) {
      const [x, z] = spot(s, u, wide / 2 + 3.2);
      mesh.turned(x, z, [[0.32, y], [0.25, y + 0.6], [0.45, y + 0.7], [0.45, y + 0.9], [0, y + 0.95]], 8, paint('#2f3436'));
      const [lx, lz] = spot(s, u, -wide / 2 - 3);
      details.tube([[lx, y, lz], [lx, y + 7, lz]], 0.09, 6, STEEL);
      details.box(lx, lz, s.n[0], s.n[1], 1.4, 0.3, y + 6.9, y + 7.05, STEEL, STEEL, true);
    }
  }
  // Bigger mooring posts out in the water, reached by catwalks.
  for (const [x, z, from] of [[-153, 212.5, -112], [153, 221.5, 135]] as const) {
    mesh.prism(circle(x, z, 4.6, 16), y - 5, y - 0.4, CONCRETE);
    mesh.turned(x, z, [[0.6, y - 0.4], [0.45, y + 0.5], [0.8, y + 0.7], [0, y + 1]], 10, paint('#2f3436'));
    mesh.box((x + from) / 2, z, 1, 0, Math.abs(x - from), 1.3, y - 0.7, y - 0.35, STEEL, STEEL, true);
  }
}

export default {
  models: [
    { name: 'HarbourFront Centre', tile: '103_107', build: centre },
    { name: 'HarbourFront Tower Two', tile: '103_107', build: ropeTower },
    { name: 'Cruise terminal', tile: '102_106', build: terminal },
    { name: 'Cruise pier', tile: '103_106', build: pier },
  ],
  corrections: {
    [CENTRE]: { hide: true, why: 'Modelled by hand in harbourfront.ts' },
    a2de212f: { hide: true, why: 'Modelled by hand in harbourfront.ts, with the cable cars passing through' },
    '820b33be': { hide: true, why: 'Modelled by hand in harbourfront.ts' },
    '1acb7f92': { hide: true, why: 'The cruise pier, not a building. Modelled by hand in harbourfront.ts' },
    '3c70b572': { hide: true, why: 'Not there in street photos of April 2023' },
    '2b772b6c': { height: 4, why: 'Kiosk on the promenade' },
    '311fe053': { height: 4.5, why: 'Single-storey ticket hall' },
    ded09039: { height: 4.5, why: 'Single-storey shelter' },
    '47940d85': { height: 3.2, why: 'Kiosk on the promenade' },
    dcad7259: { hide: true, why: 'Kiosk under the deck of the mall, drawn with it in vivocity.ts' },
  },
} satisfies Landmark;
