/**
 * Suntec City: four tall granite towers with their corners cut away at two heights,
 * the shorter blue fifth tower, the mall at their feet and the convention centre.
 * Outlines and heights come from the map, walls and tower feet from photos.
 */
import { lettering } from '../../hdb/kit.ts';
import { blockModel } from '../blocking.ts';
import type { Block } from '../city.ts';
import { solid, type Site } from '../generic.ts';
import type { V3 } from '../mesh.ts';
import { centroid, inset, type P, type Ring } from '../shape.ts';
import { ROOF, lobby, lowest, roof, sides, spot, type Side } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { paint } from './kit.ts';
import { joints, mall, patch, seen, slab, streetBy, type MallStyle } from './marina-kit.ts';

const TILE = '120_120';
/** The fountain, which every tower turns its name to. */
const PALM: P = [128.9, 181.6];

const STONE = '#94938d';
const GRANITE = paint(STONE);
const SEAM = paint('#7f7d76');
const FRAME = paint('#c4c6c4');
/** Glass with a grey band at every floor, on the walls where a corner is cut away. */
const CUT = paint('#7e9cab', 'ribbon', 'aluminium', 52);

interface Tall { id: string; name: string; parts: [number, number, number]; seed: number }
const TALL: Tall[] = [
  { id: '19734297', name: 'ONE', parts: [2, 0, 1], seed: 51 },
  { id: '05f6582c', name: 'TWO', parts: [0, 2, 1], seed: 54 },
  { id: 'f6061798', name: 'THREE', parts: [2, 0, 1], seed: 57 },
  { id: 'feca34e6', name: 'FOUR', parts: [1, 2, 0], seed: 60 },
];
const LEVELS = [90, 150, 181] as const;
/** The solid skirt between the open ground floor and the first windows. */
const SOFFIT = 12.5;
const WINDOWS = 24;

function tall(site: Site, o: Tall): void {
  const { mesh, details } = site;
  const rings = o.parts.map((part) => site.city.outline(TILE, o.id, part)) as [Ring, Ring, Ring];
  const base = rings[0];
  const y = lowest(site, base);
  lobby(site, base, { height: SOFFIT, back: 5, stone: '#c3b79f', gap: 17, radius: 1.35, column: GRANITE, doors: 2, canopy: '#c2c6c6', name: `TOWER ${o.name}` });

  // The skirt leans out a little towards its foot.
  const flare = inset(base, -1.1);
  mesh.loft(flare, y + SOFFIT, base, y + WINDOWS, GRANITE);
  mesh.floor(flare, y + SOFFIT, paint('#8d8b84'), [inset(base, 0.4).reverse()], true);
  for (const s of sides(flare)) {
    for (let k = 1; k < 8; k++) {
      const t = k / 8;
      const [a, b] = [spot(s, 0, 0.04 - 1.1 * t), spot(s, s.length, 0.04 - 1.1 * t)];
      const h = y + SOFFIT + (WINDOWS - SOFFIT) * t;
      details.quad([a[0], h, a[1]], [b[0], h, b[1]], [b[0], h + 0.05, b[1]], [a[0], h + 0.05, a[1]], SEAM, [0, 0, 0.1, 0.1]);
    }
  }

  const wall = paint(STONE, 'punched', 'charcoal', o.seed);
  const main = sides(base).reduce((a, b) => (a.length > b.length ? a : b)).t;
  const square = (s: Side): boolean => {
    const d = Math.abs(s.t[0] * main[0] + s.t[1] * main[1]);
    return d < 0.12 || d > 0.99;
  };
  let from = y + WINDOWS;
  rings.forEach((ring, i) => {
    const to = y + LEVELS[i]!;
    const last = i === 2;
    for (const s of sides(ring)) {
      mesh.wall(s.a, s.b, from, last ? to - 3 : to, square(s) ? wall : CUT);
      if (last) mesh.wall(s.a, s.b, to - 3, to, GRANITE);
    }
    if (!last) shoulder(site, ring, rings[i + 1]!, to);
    from = to;
  });
  roof(mesh, rings[2], from, GRANITE, { parapet: 1.3, plant: 3.6, shrink: 6 });

  // The number of the tower, on the skirt towards the fountain.
  const c = centroid(base);
  const l = Math.hypot(PALM[0] - c[0], PALM[1] - c[1]);
  const facing = sides(flare).reduce((a, b) => {
    const turn = (s: Side): number => (s.length > 20 ? (s.n[0] * (PALM[0] - c[0]) + s.n[1] * (PALM[1] - c[1])) / l : -1);
    return turn(a) > turn(b) ? a : b;
  });
  const [x, z] = spot(facing, facing.length * 0.72, 0.06);
  lettering(mesh, o.name, x, z, { nx: facing.n[0], nz: facing.n[1] }, y + SOFFIT + 1.3, 2.1, { ...GRANITE, accent: 'white' });
}

/** The flat roof left where a corner of the tower stops. */
function shoulder({ mesh }: Site, below: Ring, above: Ring, y: number): void {
  const on = ([x, z]: P): boolean => above.some((q) => Math.hypot(q[0] - x, q[1] - z) < 1.5);
  mesh.floor(below, y + 0.02, ROOF);
  const edge = sides(below).filter((s) => !(on(s.a) && on(s.b)));
  for (const s of edge) slab(mesh, s, 0, s.length, y - 0.6, y + 1.2, -0.4, 0.06, GRANITE);
}

/** Tower Five: blue metal and long windows, an open floor near the top, and a deep screen around the machines. */
function five(site: Site): void {
  const { mesh, details } = site;
  const ring = site.city.outline(TILE, '2dc9c571', 0);
  const y = lowest(site, ring);
  const metal = paint('#8c97a6', 'metal');
  const start = lobby(site, ring, { height: 10, back: 3.5, stone: '#c3b79f', gap: 13, radius: 0.9, column: metal, doors: 2, canopy: '#c2c6c6', name: 'TOWER FIVE' });
  mesh.walls(ring, start, start + 4, paint('#8c97a6'));
  for (const s of sides(ring)) joints(details, s, start, start + 4, 3, 1.33, paint('#6d7683'));
  const open = y + 57;
  mesh.walls(ring, start + 4, open, paint('#8c97a6', 'ribbon', 'aluminium', 64));
  mesh.floor(ring, open, ROOF);
  mesh.walls(inset(ring, 3), open, y + 61, paint('#4b545c', 'metal'));
  const crown = inset(ring, -1.2);
  const top = y + 72;
  mesh.floor(crown, y + 61, paint('#6f7883', 'metal'), [], true);
  mesh.walls(crown, y + 61, top, metal);
  for (const s of sides(ring)) {
    const n = Math.max(1, Math.round(s.length / 8.5));
    for (let i = 0; i <= n; i++) slab(mesh, s, Math.max(0, (s.length * i) / n - 0.5), Math.min(s.length, (s.length * i) / n + 0.5), open, y + 61, -1, 0, metal);
  }
  for (const s of sides(crown)) {
    const n = Math.max(1, Math.round(s.length / 8.5));
    const wide = s.length / n;
    for (let i = 0; i < n; i++) {
      patch(mesh, s, i * wide + 0.8, (i + 1) * wide - 0.8, y + 62.4, top - 1.6, 0.05, paint('#5f6873', 'metal'));
      for (let h = y + 63; h < top - 1.8; h += 0.9) patch(details, s, i * wide + 0.8, (i + 1) * wide - 0.8, h, h + 0.12, 0.12, paint('#97a1ae'));
    }
  }
  roof(mesh, crown, top, metal, { parapet: 0.8, plant: 2.5, shrink: 12 });
}

/** White masts and stays along the convention centre, holding a glass canopy over the pavement. */
function hall(block: Block, site: Site): void {
  const { mesh, details } = site;
  solid(block, site);
  const { ground, top } = block;
  const drawn = mesh.triangles;
  const steel = paint('#d3d6d5', 'metal');
  for (const s of seen(block, site)) {
    if (s.edge.hidden > ground + 1) continue;
    slab(mesh, s, -0.3, s.length + 0.3, top - 1, top + 0.3, -0.1, 0.6, steel);
    if (s.length < 24) continue;
    const n = Math.round(s.length / 16);
    const wide = s.length / n;
    const v = (d: number, out: number, h: number): V3 => {
      const [x, z] = spot(s, d, out);
      return [x, ground + h, z];
    };
    for (let i = 0; i <= n; i++) {
      const d = Math.min(s.length - 0.5, Math.max(0.5, i * wide));
      const clear = !streetBy(site, spot(s, d, 1.5), 0.8);
      const reach = streetBy(site, spot(s, d, 3.6), 0.4) ? 1.2 : 3.6;
      mesh.tube([v(d, 1.5, clear ? -0.2 : 7), v(d, 1.5, top - ground + 5)], 0.32, 8, steel);
      mesh.tube([v(d, 1.5, top - ground + 4.4), v(d, reach + 0.4, 7.4)], 0.09, 5, steel);
      mesh.tube([v(d, 1.5, top - ground + 4.4), v(d, -9, top - ground + 0.4)], 0.12, 5, steel);
      for (const h of [9, 16, 23]) details.tube([v(d, 0, h), v(d, 1.5, h)], 0.1, 5, steel);
      if (i === n) continue;
      mesh.tube([v(d, 1.5, 9), v(d + wide / 2, 0.9, top - ground - 1.4), v(d + wide, 1.5, 9)], 0.13, 5, steel);
      // Upper floors: clear glass over the hall, with a big picture on some bays.
      if (i % 4 === 1) {
        const hues = [['#3b5f78', '#4f7c8f', '#7b9a9b', '#b9a27a', '#a8693f'], ['#4e6b46', '#6c8752', '#9aa36c', '#c2b283', '#7d8f93']][i % 2]!;
        hues.forEach((hue, k) => {
          const step = (top - ground - 13.4) / hues.length;
          patch(mesh, s, d + 2.2, d + wide - 2.2, ground + 11 + step * k, ground + 11 + step * (k + 1), 0.3, paint(hue));
        });
        slab(details, s, d + 2, d + wide - 2, ground + 10.8, ground + 11, 0, 0.4, steel);
      }
      const span = streetBy(site, spot(s, d + wide / 2, 3.6), 0.4) ? 1.2 : 3.6;
      slab(mesh, s, d, d + wide, ground + 7, ground + 7.16, 0, span, paint('#9fb6ba', 'greenhouse', 'aluminium', 7));
      slab(details, s, d, d + wide, ground + 6.8, ground + 7.2, span - 0.12, span + 0.04, steel);
    }
  }
  blockModel(mesh.drawn(drawn), site);
}

const STYLE: MallStyle = {
  cladding: paint('#aeb2b1', 'metal'), trim: FRAME, uprights: paint('#a9aba6'),
  banners: ['#2c6a86', '#b4552e', '#c7993c', '#6a4f80'], bay: 9, ledge: 6, planted: true,
};
const HALL = '7c4c45cb';
const MALLS = ['af4d5a73', 'd24b45fb', '1be48671', 'ad139efc'];
const LOOK = { kind: 'block', wall: 'spandrel', street: 'mall', colour: '#9dada8', accent: 'aluminium', roof: 'flat', roofColour: '#b3b2aa' } as const;
const HIDE = { hide: true, why: 'Modelled by hand in suntec-city.ts' } as const;

export default {
  draw: (block, site) => {
    const id = block.owner.id.slice(0, 8);
    if (id === HALL && block.feature.base < 1) return hall(block, site), true;
    if (MALLS.includes(id)) return mall(block, site, STYLE), true;
    return false;
  },
  models: [
    ...TALL.map((o) => ({ name: `Suntec Tower ${o.name}`, tile: TILE, build: (site: Site) => tall(site, o) })),
    { name: 'Suntec Tower FIVE', tile: TILE, build: five },
  ],
  corrections: {
    ...Object.fromEntries([...TALL.map((o) => o.id), '2dc9c571'].map((id) => [id, HIDE])),
    ...Object.fromEntries(MALLS.map((id) => [id, { look: LOOK, why: 'The mall around the Suntec towers' }])),
    b9024884: { look: { kind: 'block', wall: 'sheer', street: 'mall', colour: '#a7b3b3', accent: 'aluminium', roof: 'flat', roofColour: '#c4c3bc' }, why: 'The convention centre has clear glass walls' },
    ead56643: { look: { kind: 'block', wall: 'carpark', street: null, colour: '#a3a8ab', roof: 'flat' }, why: 'A round car park ramp beside Tower Five' },
  },
} satisfies Landmark;
