/**
 * The department store and hotel on the corner of Orchard Road and Scotts Road: a white
 * eight-sided tower under a sweeping Chinese roof, on a broad cream block edged with green
 * tiles. The tower, the roofs and the front to the junction were checked against photos; the
 * back, the arcade's shops and all names are made up.
 */
import { lettering } from '../../hdb/kit.ts';
import { skirt, type RoofStyle } from '../chinese.ts';
import type { Site } from '../generic.ts';
import type { V3 } from '../mesh.ts';
import { circle, inset, orient, tidy, type P, type Ring } from '../shape.ts';
import { ROOF, around, lowest, sides, spot, type Side } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { ball, mix, paint, steps } from './kit.ts';
import { joints, patch, roomRow, slab } from './marina-kit.ts';
import { boutiques, driveways, withDrives, type Boutique } from './orchard-kit.ts';

const TILE = '109_124';
const STORE = 'e2ec5747';
const TOWER = '33416250';
/** Heights above the pavement. */
const ARCADE = 5.2;
const EAVES = 16.6;
const RIDGE = 20.4;
const HOTEL_EAVES = 100;

const CREAM = paint('#cfc2ae');
const JOINT = paint('#a89b88');
const WHITE = paint('#d9d8d2');
const GLASS = paint('#34464a', 'curtain', 'charcoal', 41);
const ROOMS = paint('#3a484d', 'sheer', 'charcoal', 24);
const GREEN: RoofStyle = { tiles: '#28574a', ridge: '#2f6652', under: '#7d3b31', gable: '#cfc2ae', edge: '#234739' };
const CROWN: RoofStyle = { tiles: '#35614b', ridge: '#7b322b', under: '#5f2a26', gable: '#7b322b', edge: '#6b2c27' };
const RED = paint('#a8322a');

const shops: Boutique[] = [
  { wide: 9, colour: '#d6cdbb', room: 'gallery', name: 'SELASIH', open: 0.74 },
  { wide: 8, colour: '#3c4144', room: 'jewels', open: 0.7 },
  { wide: 10, colour: '#8b3a30', room: 'cloth', name: 'KEBAYA', open: 0.72 },
  { wide: 9, colour: '#cabfa9', room: 'lounge', name: 'CENGKIH', open: 0.7 },
];

/** A stretch of wall over the arcade: cream stone, or dark glass in a frame with green awnings across it. */
function bay(site: Site, s: Side, y: number, kind: 'stone' | 'glass', foot: number): void {
  const { mesh, details } = site;
  const top = y + EAVES + 0.6;
  if (kind === 'stone') {
    mesh.wall(s.a, s.b, y + foot, top, CREAM);
    joints(details, s, y + foot, top, 2.4, 1.2, JOINT);
    return;
  }
  mesh.wall(spot(s, 0, -0.5), spot(s, s.length, -0.5), y + foot, top, GLASS);
  for (const d of [0, s.length - 0.9]) slab(mesh, s, d, d + 0.9, y + foot, top, -0.6, 0.12, CREAM);
  for (const h of [foot + 0.9, (foot + EAVES) / 2 + 0.7]) awning(site, s, 0.5, s.length - 0.5, y + h, 1.7, 1.3);
  slab(mesh, s, 0.9, s.length - 0.9, y + EAVES - 1.4, top, -0.5, 0.05, CREAM);
}

/** A narrow roof of green tiles along a wall. */
function awning({ mesh, details }: Site, s: Side, from: number, to: number, y: number, out: number, rise: number): void {
  const v = (d: number, o: number, h: number): V3 => { const [x, z] = spot(s, d, o); return [x, h, z]; };
  mesh.panel(v(from, out, y), v(to, out, y), v(to, -0.4, y + rise), v(from, -0.4, y + rise), paint(GREEN.tiles, 'tiles'));
  slab(mesh, s, from, to, y - 0.26, y + 0.02, out - 0.1, out + 0.04, paint(GREEN.edge));
  mesh.quad(v(from, -0.4, y - 0.2), v(to, -0.4, y - 0.2), v(to, out, y - 0.2), v(from, out, y - 0.2), paint(GREEN.under));
  for (const d of [from, to]) {
    const i = mesh.vertex(v(d, out, y - 0.2), [0, 0], paint(GREEN.ridge));
    mesh.vertex(v(d, -0.4, y - 0.2), [0.1, 0], paint(GREEN.ridge));
    mesh.vertex(v(d, -0.4, y + rise), [0.1, 0.1], paint(GREEN.ridge));
    if (d === from) mesh.triangle(i, i + 2, i + 1); else mesh.triangle(i, i + 1, i + 2);
    slab(details, s, d - 0.14, d + 0.14, y + 0.05, y + rise + 0.2, -0.4, 0.1, paint(GREEN.ridge));
  }
}

/** Cuts a wall into stone and glass, with stone at both ends. */
function front(site: Site, s: Side, y: number, foot: number, glass: number): void {
  const n = Math.max(1, Math.round(s.length / (glass * 1.75)));
  const wide = s.length / n;
  const part = (from: number, to: number, kind: 'stone' | 'glass'): void => bay(site, sides([spot(s, from), spot(s, to)])[0]!, y, kind, foot);
  for (let i = 0; i < n; i++) {
    const [l, r] = [i * wide + (wide - glass) / 2, i * wide + (wide + glass) / 2];
    part(i * wide, l, 'stone');
    part(l, r, 'glass');
    part(r, (i + 1) * wide, 'stone');
  }
}

function store(site: Site): void {
  const { mesh, details, city } = site;
  const mapped = city.outline(TILE, STORE);
  // The round end over the hotel's drive stands on its own.
  const drum = circle(125.6, 45, 10.2, 20);
  const ring = tidy(orient(mapped.filter(([x, z]) => !(x > 108 && z < 57) || Math.hypot(x - 106.4, z - 44.3) < 0.5 || Math.hypot(x - 115.8, z - 48.6) < 0.5)), 1);
  const y = lowest(site, ring);
  const drives = driveways(site, ring, y);

  const walls = sides(ring);
  for (const [i, s] of walls.entries()) {
    const mid = spot(s, s.length / 2);
    const road = s.n[1] > 0.6 && s.length > 40; // Orchard Road
    const junction = s.n[0] < -0.8 && s.length > 40;
    if (road || junction) {
      // People walk under the building here, behind a row of columns.
      const back = 4.1;
      front(site, s, y, ARCADE, junction ? 26 : 13);
      const inner = sides([spot(s, road ? 2 : 1, -back), spot(s, s.length - (road ? 1 : 2), -back)])[0]!;
      const n = Math.max(1, Math.round(inner.length / 36));
      for (let k = 0; k < n; k++) {
        const piece = sides([spot(inner, (inner.length * k) / n), spot(inner, (inner.length * (k + 1)) / n)])[0]!;
        const list = junction ? [shops[1]!, { wide: 14, colour: '#c9b98f', room: 'lobby', open: 0.86 } satisfies Boutique, shops[0]!] : shops.map((_, j) => shops[(j + k) % shops.length]!);
        boutiques(site, piece, y, y + ARCADE, list, `tangs/${i}/${k}`);
      }
      const posts = Math.max(2, Math.round(s.length / 7.4));
      for (let k = 0; k <= posts; k++) {
        const d = Math.max(0.6, Math.min(s.length - 0.6, (s.length * k) / posts));
        slab(mesh, s, d - 0.45, d + 0.45, y - 0.2, y + ARCADE, -0.95, -0.05, CREAM);
        slab(details, s, d - 0.55, d + 0.55, y, y + 0.7, -1.02, 0.02, paint('#5b4a41'));
      }
      const v = (d: number, o: number): P => spot(s, d, o);
      mesh.floor(orient([v(0, 0), v(s.length, 0), v(s.length, -back - 0.4), v(0, -back - 0.4)]), y + ARCADE, paint('#c8c2b4'), [], true);
      mesh.wall(v(0, -back - 0.4), v(0, 0), y + ARCADE - 0.6, y + ARCADE, CREAM);
      for (let d = 2; d < s.length - 1; d += 3.7) for (const o of [-1.7, -3.1]) details.floor(circle(...v(d, o), 0.16, 8), y + ARCADE - 0.02, paint('#f2e3bd', 'plain', 'lamp'), [], true);
      awning(site, s, 0.2, s.length - 0.2, y + ARCADE - 0.1, 1.5, 1.1);
      if (junction) {
        const [x, z] = spot(s, s.length / 2, 0.3);
        slab(mesh, s, s.length / 2 - 7, s.length / 2 + 7, y + EAVES - 1.7, y + EAVES + 0.2, -0.2, 0.16, paint('#7b322b'));
        lettering(mesh, 'EMPORIUM', x, z, { nx: s.n[0], nz: s.n[1] }, y + EAVES - 1.45, 1.4, paint('#7b322b', 'plain', 'white'), 12);
      }
      continue;
    }
    withDrives(site, s, y, y + EAVES + 0.6, drives, CREAM, (c) => {
      mesh.wall(c.a, c.b, y - 0.3, y + EAVES + 0.6, CREAM);
      if (c.length < 5) return;
      joints(details, c, y + 1, y + EAVES, 2.4, 1.2, JOINT);
      const n = Math.max(1, Math.floor(c.length / 9));
      for (let k = 0; k < n; k++) {
        const m = (c.length * (k + 0.5)) / n;
        for (const h of [6.2, 9.6, 13]) patch(mesh, c, m - 2.6, m + 2.6, y + h, y + h + 1.7, 0.05, GLASS);
        if (c.length > 8) boutiques(site, sides([spot(c, m - 2.6, 0.32), spot(c, m + 2.6, 0.32)])[0]!, y, y + 3.6, [{ wide: 5, colour: '#8a7d6c', room: k % 2 ? 'gallery' : 'cloth', open: 0.86 }], `tangs/${i}/${mid[0]}/${k}`);
      }
    });
  }

  // The tiled edge of the roof, with a row of red and white blocks under the eaves.
  skirt(mesh, ring, y + EAVES, 1.5, RIDGE - EAVES, 0.7, GREEN, 4.6);
  const flat = inset(ring, 4.6);
  mesh.floor(flat, y + RIDGE - 0.9, ROOF);
  flat.forEach((a, i) => mesh.wall(flat[(i + 1) % flat.length]!, a, y + RIDGE - 0.9, y + RIDGE, CREAM));
  for (const { at: [x, z], side: { t, n } } of around(ring, 0.9)) {
    details.box(x + n[0] * 0.12, z + n[1] * 0.12, t[0], t[1], 0.45, 0.3, y + EAVES - 0.95, y + EAVES - 0.35, Math.round((x * t[0] + z * t[1]) / 0.9) % 2 ? RED : WHITE, undefined, true);
  }

  // The round end: a drum over the drive, on columns, with its own tiled cap.
  const deck = y + 5.4;
  mesh.walls(drum, deck, y + 11.4, GLASS);
  mesh.walls(circle(125.6, 45, 10.35, 20), deck, deck + 1, CREAM);
  mesh.floor(circle(125.6, 45, 10.35, 20), deck, paint('#c8c2b4'), [], true);
  mesh.turned(125.6, 45, [[11.6, y + 11.2], [8, y + 13], [2.4, y + 14.4], [0, y + 14.8]], 20, paint(GREEN.tiles, 'tiles'), [26, 5]);
  mesh.turned(125.6, 45, [[10, y + 11.2], [11.6, y + 11.05], [11.6, y + 11.3]], 20, paint(GREEN.under));
  for (const { at: [x, z] } of around(circle(125.6, 45, 9.6, 8), 7)) {
    if (!drives.some((d) => d.points.some((p) => Math.hypot(p[0] - x, p[2] - z) < d.half + 0.7))) mesh.turned(x, z, [[0.42, y - 0.2], [0.42, deck]], 10, CREAM);
  }
}

/** The hotel: eight equal sides of white ledges and dark windows, white piers at the corners, and the roof. */
function hotel(site: Site): void {
  const { mesh, details } = site;
  const [cx, cz]: P = [64, 66.7];
  const around8 = (r: number, turn = 0): Ring => orient(Array.from({ length: 8 }, (_, i): P => {
    // The tips of the mapped roof point a little off due north.
    const a = ((i + turn) / 8) * Math.PI * 2 + 0.055 - Math.PI / 2;
    return [cx + Math.cos(a) * r, cz + Math.sin(a) * r];
  }));
  const ring = around8(21.8);
  const y = lowest(site, ring);
  const from = y + RIDGE - 1;
  const eaves = y + HOTEL_EAVES;
  const floors = 25;
  const storey = (eaves - 3.2 - from - 2.4) / floors;
  const core = inset(ring, 0.75);
  mesh.walls(ring, from, from + 2.4, WHITE);
  for (let f = 0; f < floors; f++) {
    const h = from + 2.4 + f * storey;
    sides(core).forEach((s) => roomRow(mesh, s.a, s.b, h, h + storey, ROOMS));
    // A white ledge at every floor, deep enough to shade the glass.
    const band = inset(ring, 0.05);
    mesh.walls(band, h + storey * 0.62, h + storey, WHITE);
    for (const [level, down] of [[h + storey * 0.62, true], [h + storey, false]] as const) {
      sides(band).forEach((s, i) => {
        const q = sides(core)[i]!;
        const v = (p: P): V3 => [p[0], level, p[1]];
        if (down) mesh.quad(v(q.a), v(q.b), v(s.b), v(s.a), WHITE);
        else mesh.quad(v(s.a), v(s.b), v(q.b), v(q.a), WHITE);
      });
    }
  }
  mesh.walls(ring, eaves - 3.2, eaves + 1.5, WHITE);
  ring.forEach(([x, z]) => {
    const [ox, oz] = [(x - cx) / 21.8, (z - cz) / 21.8];
    mesh.box(x - ox * 0.35, z - oz * 0.35, -oz, ox, 1.5, 1.1, from, eaves, WHITE);
  });
  for (const s of sides(ring)) for (const k of [0.333, 0.667]) slab(details, s, s.length * k - 0.13, s.length * k + 0.13, from, eaves - 3.2, -0.7, 0.03, WHITE);

  // The roof: the eaves draw in between the corners and sweep up towards them.
  const tips = around8(27);
  const neck = around8(5.4);
  const point = (i: number, s: number, t: number, down = 0): V3 => {
    const [a, b, c, d] = [tips[i]!, tips[(i + 1) % 8]!, neck[i]!, neck[(i + 1) % 8]!];
    const bow = (2 * s - 1) ** 2;
    const pull = 1 - 0.1 * (1 - bow);
    const e: P = [cx + (mix(a[0], b[0], s) - cx) * pull, cz + (mix(a[1], b[1], s) - cz) * pull];
    const n: P = [mix(c[0], d[0], s), mix(c[1], d[1], s)];
    return [mix(e[0], n[0], t), eaves - 1 + 11.5 * (0.5 * t + 0.5 * t * t) + 4 * bow * (1 - t) ** 2 - down, mix(e[1], n[1], t)];
  };
  for (let i = 0; i < 8; i++) {
    const row = (t: number, down: number): V3[] => steps(10).map((s) => point(i, s, t, down));
    mesh.sheet([0, 0.25, 0.5, 0.75, 1].map((t) => row(t, 0)), paint(CROWN.tiles, 'tiles'), [8, 9]);
    mesh.sheet([row(0.36, 0.9), row(0, 0.9)], paint(CROWN.under));
    mesh.sheet([row(0, 0.9), row(0, 0.05)], paint(CROWN.edge));
    // Ridges down to the corners end in a curl.
    mesh.tube([...[1, 0.75, 0.5, 0.25, 0].map((t) => point(i, 0, t, -0.15)), point(i, 0, -0.05, -0.9)], 0.34, 5, paint(CROWN.ridge));
    for (let k = 1; k < 14; k++) details.box(...((p: V3): P => [p[0], p[2]])(point(i, k / 14, 0.02)), 1, 0, 0.3, 0.3, point(i, k / 14, 0, 1.1)[1], point(i, k / 14, 0, 0.6)[1], paint('#c98a2b'));
  }
  const top = eaves + 10.5;
  mesh.prism(around8(5.6), top - 0.4, top + 0.7, paint(CROWN.ridge));
  mesh.turned(cx, cz, [[3.4, top + 0.6], [3, top + 1.4], [1.3, top + 2.2], [0.9, top + 3.4], [1.5, top + 3.9]], 12, paint('#c9a24b', 'gold'));
  ball(mesh, [cx, top + 5.4, cz], [1.9, 1.9, 1.9], RED, 0, 14);
  mesh.turned(cx, cz, [[0.35, top + 7.1], [0.05, top + 10]], 8, paint('#c9a24b', 'gold'));
}

export default {
  models: [
    { name: 'Tangs', tile: TILE, build: store },
    { name: 'The hotel above Tangs', tile: TILE, build: hotel },
  ],
  corrections: {
    [STORE]: { hide: true, why: 'Modelled by hand in tangs.ts' },
    [TOWER]: { hide: true, why: 'The hotel tower, modelled by hand in tangs.ts' },
  },
} satisfies Landmark;
