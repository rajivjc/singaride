/** The towers behind Raffles Place, along Robinson Road, Church Street and Cross Street. */
import type { Site } from '../generic.ts';
import type { Ring } from '../shape.ts';
import { ROOF, belts, hull, lobby, lowest, roof, screen, sides, tower } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { DARK, LEAVES, STEEL, mast, paint } from './kit.ts';

/** 18 Robinson: folded glass that widens towards the top, over a planted block. */
function eighteen(site: Site): void {
  const { mesh, details } = site;
  const shaft = site.city.outline('116_114', '18b36487', 1);
  const base = site.city.outline('116_114', '18b36487', 7);
  const ground = lowest(site, base);
  const foot = lobby(site, base, { height: 9, back: 2, stone: '#c9bda6', gap: 8, radius: 0.5 });
  const glass = paint('#87a2ae', 'sheer', 'aluminium', 121);
  mesh.walls(base, foot, ground + 34, paint('#cfd2ce', 'terrace', 'planting', 122));
  roof(mesh, base, ground + 34, STEEL, { parapet: 1.2, plant: 0 });
  mesh.prism(shaft, ground + 34, ground + 48, paint('#5d7480', 'curtain', 'aluminium', 3), LEAVES);
  const c = shaft.reduce((s, [x, z]) => [s[0] + x / shaft.length, s[1] + z / shaft.length] as [number, number], [0, 0] as [number, number]);
  const k = (f: number): Ring => shaft.map(([x, z]) => [c[0] + (x - c[0]) * f, c[1] + (z - c[1]) * f]);
  mesh.floor(k(0.96), ground + 48, STEEL, [], true);
  mesh.loft(k(0.96), ground + 48, k(1.04), ground + 110, glass);
  mesh.loft(k(1.04), ground + 110, k(0.99), ground + 172, glass);
  screen(mesh, k(0.99), ground + 172, ground + 180, glass);
  mesh.floor(k(0.99), ground + 172, ROOF);
  belts(details, k(1.02), ground + 52, ground + 170, 4, 0.12, 0.3, STEEL);
}

/** Hong Leong Building: brown stone with narrow windows and cut corners. */
function hongLeong(site: Site): void {
  tower(site, {
    tile: '117_114', id: 'fcc32f85', part: 0, top: 158, skin: paint('#8f7a69', 'slots', 'charcoal', 123), lobby: null, from: 33, round: 2,
    fins: { gap: 1.8, deep: 0.5, colour: '#9a8473', wide: 0.6 }, crown: 'step', crownTall: 10,
  });
}

/** AIA Tower: a slim shaft with rounded shoulders. */
function aia(site: Site): void {
  tower(site, {
    tile: '117_114', id: 'a6519dbe', ring: hull(site.city.outline('117_114', 'a6519dbe', 1)), top: 120, skin: paint('#8aa1ab', 'mullions', 'aluminium', 124), round: 3,
    lobby: { height: 10, back: 2, stone: '#c6b89f' }, fins: { gap: 3, deep: 0.4, colour: '#cfd4d4' }, crown: 'step', crownTall: 12,
  });
}

/** Samsung Hub: blue glass with a rounded prow and a raised crown. */
function samsung(site: Site): void {
  const { ring, top } = tower(site, {
    tile: '116_115', id: '118bd8c9', top: 172, skin: paint('#6f8fa5', 'shelves', 'aluminium', 125), round: 5,
    lobby: { height: 13, back: 2.6, stone: '#d1c3a8' }, belts: { step: 4, tall: 0.3, out: 0.5, colour: '#cfd5d6' }, crown: 'screen', crownTall: 14,
  });
  const c = sides(ring).reduce((a, b) => (a.length > b.length ? a : b));
  mast(site.mesh, (c.a[0] + c.b[0]) / 2 - c.n[0] * 8, (c.a[1] + c.b[1]) / 2 - c.n[1] * 8, top - 8, 18, 0.3, STEEL);
}

/** Capital Square: a broad pale block with a curved front. */
function capitalSquare(site: Site): void {
  tower(site, {
    tile: '116_115', id: '35fda7e6', top: 98, skin: paint('#c4bfb1', 'alloy', 'aluminium', 126),
    lobby: { height: 11, back: 2.4, stone: '#cbbd9f', gap: 9, square: true }, belts: { step: 4, tall: 0.3, out: 0.3, colour: '#cfcabd' }, crown: 'step', crownTall: 7,
  });
}

/** One George Street: two offset slabs with planted sky gardens stepping up the front. */
function george(site: Site): void {
  const { mesh, city } = site;
  const ring = city.outline('115_116', 'bf8f8088', 2);
  const { ground, top } = tower(site, {
    tile: '115_116', id: 'bf8f8088', ring, top: 121, skin: paint('#8fa6ae', 'shelves', 'aluminium', 128),
    lobby: { height: 12, back: 2.4, stone: '#cbbd9f', gap: 9, radius: 0.6 }, fins: { gap: 3, deep: 0.4, colour: '#d3d8d8' }, crown: 'none',
  });
  const upper = city.outline('115_116', 'bf8f8088', 1);
  mesh.walls(upper, top - 1.4, ground + 147, paint('#8fa6ae', 'shelves', 'aluminium', 128));
  roof(mesh, upper, ground + 147, STEEL, { parapet: 6, plant: 4 });
  mesh.prism([...ring].map(([x, z]) => [x, z]), top - 1.4, top - 0.4, LEAVES);
  for (const s of sides(ring).filter((e) => e.length > 26)) {
    const [mx, mz] = [(s.a[0] + s.b[0]) / 2 + s.n[0] * 0.1, (s.a[1] + s.b[1]) / 2 + s.n[1] * 0.1];
    for (let k = 0; k < 4; k++) {
      const y = ground + 30 + k * 21;
      const off = (k % 2 ? 1 : -1) * s.length * 0.16;
      mesh.box(mx + s.t[0] * off, mz + s.t[1] * off, s.t[0], s.t[1], s.length * 0.5, 0.3, y, y + 9, DARK);
      mesh.box(mx + s.t[0] * off + s.n[0] * 0.6, mz + s.t[1] * off + s.n[1] * 0.6, s.t[0], s.t[1], s.length * 0.5, 1.4, y - 0.4, y + 1.5, LEAVES, LEAVES, true);
    }
  }
}

/** One Marina Boulevard, the NTUC Centre: steel and glass with a hollow crown. */
function ntuc(site: Site): void {
  tower(site, {
    tile: '117_114', id: '60177e5d', part: 1, top: 163, skin: paint('#8ba2ac', 'spandrel', 'aluminium', 127),
    lobby: { height: 13, back: 2, stone: '#d1c6b0', gap: 9 }, fins: { gap: 3, deep: 0.45, colour: '#d2d7d7' }, crown: 'screen', crownTall: 12,
  });
}

const HIDE = (name: string): { hide: true; why: string } => ({ hide: true, why: `${name} is modelled by hand` });
export default {
  models: [
    { name: '18 Robinson', tile: '116_114', build: eighteen },
    { name: 'Hong Leong Building', tile: '117_114', build: hongLeong },
    { name: 'AIA Tower', tile: '117_114', build: aia },
    { name: 'Samsung Hub', tile: '116_115', build: samsung },
    { name: 'Capital Square', tile: '116_115', build: capitalSquare },
    { name: 'One George Street', tile: '115_116', build: george },
    { name: 'One Marina Boulevard', tile: '117_114', build: ntuc },
  ],
  corrections: {
    '18b36487': HIDE('18 Robinson'),
    aef7778f: HIDE("Hong Leong Building's tower"),
    fcc32f85: { look: { kind: 'block', wall: 'slots', street: 'lobby', colour: '#8f7a69', roof: 'flat' }, why: 'The foot of Hong Leong Building' },
    a6519dbe: HIDE('AIA Tower'),
    '118bd8c9': HIDE('Samsung Hub'),
    '35fda7e6': HIDE('Capital Square'),
    bf8f8088: HIDE('One George Street'),
    '60177e5d': HIDE('One Marina Boulevard'),
  },
} satisfies Landmark;
