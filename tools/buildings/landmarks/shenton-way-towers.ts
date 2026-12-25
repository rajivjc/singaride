/** The towers south of Raffles Place: Shenton Way, Central Boulevard and Marina One. */
import type { Site } from '../generic.ts';
import type { Paint, V3 } from '../mesh.ts';
import { inset, type P, type Ring } from '../shape.ts';
import { ROOF, around, belt, belts, blade, fins, hull, lobby, lowest, roof, rounded, screen, sides, spot, tower } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { LEAVES, STEEL, paint } from './kit.ts';

/** Capital Tower: stone tiers stepping in to a glass box that glows at night. */
function capital(site: Site): void {
  const { mesh, details, city } = site;
  const at = (part: number): Ring => city.outline('115_112', 'e8090893', part);
  const base = hull(at(10));
  const ground = lowest(site, base);
  const stone: Paint = paint('#c4b8a6', 'granite', 'aluminium', 131);
  const trim = paint('#cdc2b1');
  const foot = lobby(site, base, { height: 14, back: 3, stone: '#c0a988', gap: 10, radius: 0.8, square: true, column: trim, doors: 3 });
  const tiers: [Ring, number, number][] = [[base, foot, ground + 163], [inset(base, 1.6), ground + 163, ground + 190], [inset(base, 4.2), ground + 190, ground + 229]];
  for (const [ring, from, to] of tiers) {
    mesh.walls(ring, from, to, stone);
    mesh.floor(ring, to, ROOF);
    belt(mesh, ring, to - 1, 1.4, 0.5, trim);
    fins(details, ring, from, to - 1, 3, 0.35, trim, 0.4);
  }
  const lantern = inset(base, 10);
  mesh.walls(lantern, ground + 229, ground + 250, paint('#a9c0c6', 'greenhouse', 'white', 6));
  mesh.floor(lantern, ground + 250, ROOF);
  const lid = inset(base, 8);
  mesh.floor(lid, ground + 250, trim, [], true);
  mesh.prism(lid, ground + 250, ground + 254, trim, ROOF);
  lid.forEach(([x, z]) => mesh.box(x, z, 1, 0, 1.2, 1.2, ground + 229, ground + 250, trim));
}

/**
 * The shared podium of One Shenton: a car park behind thin bronze strips. Dark glass and
 * warm light show between them, and every storey steps out a little more or less than the next.
 */
function podium(site: Site): void {
  const { mesh, details, city } = site;
  const ring = rounded(city.outline('116_113', 'c6d967d1'), 9, 5);
  const ground = lowest(site, ring);
  const bronze = [paint('#75685a'), paint('#8a7c6b'), paint('#5f554a')];
  const foot = lobby(site, ring, { height: 7.5, back: 2.6, stone: '#cdb58e', gap: 9, radius: 0.5, column: paint('#b9a88f') });
  const core = inset(ring, 0.8);
  mesh.walls(core, foot, ground + 31, paint('#3b3835', 'curtain', 'charcoal', 143));
  const storeys = 8;
  const tall = (ground + 31 - foot) / storeys;
  for (let i = 0; i < storeys; i++) {
    const out = 0.7 + [0.5, 0, 0.75, 0.2, 0.6, 0.1, 0.4, 0.25][i]!;
    const y = foot + i * tall;
    // The floor edge is seen from far off. The strips over it only show close up.
    belt(mesh, core, y, 0.3, out, bronze[i % 3]!);
    for (const [k, share] of [0.24, 0.4, 0.55, 0.72, 0.87].entries()) {
      const high = k === 2 ? 0.26 : 0.13;
      // Thin strips standing off the glass, so that it shows from below.
      belt(details, inset(core, -(out - 0.1 + (k % 2) * 0.12)), y + tall * share, high, 0.1, bronze[(i + k) % 3]!);
    }
    // Lamps along the car park ceiling glow between the strips.
    for (const [k, { at: [x, z], side: { t, n } }] of around(core, 5).entries()) {
      if ((k * 7 + i * 3) % 5 > 2) continue;
      details.box(x + n[0] * 0.12, z + n[1] * 0.12, t[0], t[1], 2.4, 0.08, y + tall * 0.6, y + tall * 0.72, paint('#f0cf94'), undefined, true);
    }
  }
  mesh.floor(ring, ground + 31, ROOF);
  screen(mesh, ring, ground + 30.6, ground + 32.2, bronze[1]!, 0.4);
  mesh.prism(core, ground + 31, ground + 32.6, LEAVES, ROOF);
}

/** One Shenton: two blocks of flats, one bronze and one blue, with a garden floor halfway up and a slanting open crown. */
const shenton = (part: number, top: number, seed: number, wall: string, trim: string) => (site: Site): void => {
  const { mesh, details, city } = site;
  const ring = rounded(city.outline('116_113', 'c6d967d1', part), 2);
  const ground = lowest(site, ring);
  const skin = paint(wall, 'condo', 'aluminium', seed);
  const edge = paint(trim, 'metal');
  const garden = ground + 32 + (top - 32) * 0.46;
  const roofline = ground + top - 17;
  mesh.walls(ring, ground + 31, garden, skin);
  mesh.floor(ring, garden, ROOF);
  mesh.walls(inset(ring, 2.6), garden, garden + 7, paint('#5d6468', 'curtain', 'aluminium', 8));
  mesh.prism(inset(ring, 0.5), garden, garden + 1.4, LEAVES);
  mesh.floor(ring, garden + 7, edge, [], true);
  mesh.walls(ring, garden + 7, roofline, skin);
  belts(details, ring, ground + 33, garden, 3.2, 0.3, 1, edge);
  belts(details, ring, garden + 7, roofline, 3.2, 0.3, 1, edge);
  for (const y of [garden, garden + 7, roofline]) belt(mesh, ring, y - 0.7, 1, 0.7, edge);
  roof(mesh, ring, roofline, edge, { parapet: 0, plant: 5 });
  // The crown rises from one side to the other: posts, a slanting rail and crossed braces.
  const [x0, x1] = [Math.min(...ring.map((p) => p[0])), Math.max(...ring.map((p) => p[0]))];
  const rise = (p: P): number => roofline + 5 + (12 * (p[0] - x0)) / (x1 - x0);
  const posts = around(ring, 3.2).map(({ at }) => at);
  posts.forEach((a, i) => {
    const b = posts[(i + 1) % posts.length]!;
    mesh.box(a[0], a[1], 1, 0, 0.35, 0.35, roofline, rise(a), edge);
    mesh.tube([[a[0], rise(a), a[1]], [b[0], rise(b), b[1]]], 0.3, 4, edge);
    const [lo, hi] = i % 2 ? [a, b] : [b, a];
    details.tube([[lo[0], roofline, lo[1]], [hi[0], rise(hi) - 0.3, hi[1]]], 0.16, 4, edge);
  });
};

/**
 * V on Shenton: two slim blocks of flats side by side. Pale ribs zigzag up between the
 * balconies and make six-sided bays, and two dark garden floors cut each block in three.
 */
const vOnShenton = (part: number, seed: number) => (site: Site): void => {
  const { mesh, details, city } = site;
  const ring = city.outline('116_112', '0b3ef459', part);
  const ground = lowest(site, ring);
  const [from, top] = [ground + 29, ground + 228];
  const rib = paint('#d3d1c6');
  const slab = paint('#b9b8b0');
  const dark = paint('#4d565a', 'curtain', 'charcoal', seed);
  const cut = 6;
  const third = (top - from - 2 * cut) / 3;
  const storey = 3.5;
  for (let k = 0; k < 3; k++) {
    const y0 = from + k * (third + cut);
    const y1 = y0 + third;
    mesh.walls(ring, y0, y1, dark);
    belt(mesh, ring, y0, 0.7, 1.1, slab);
    belt(mesh, ring, y1 - 0.7, 0.7, 1.1, slab);
    belts(details, ring, y0 + storey, y1 - storey, storey, 0.35, 0.95, slab);
    const rows = Math.round(third / (storey * 2));
    const tall = third / rows;
    for (const s of sides(ring)) {
      const n = Math.max(1, Math.round(s.length / 3.4));
      const gap = s.length / n;
      for (let i = 0; i <= n; i++) {
        // Neighbouring ribs lean towards each other, then apart. Those at the corners stay upright.
        const lean = i === 0 || i === n ? 0 : (i % 2 ? 1 : -1) * gap * 0.2;
        for (let r = 0; r < rows; r++) {
          const [l0, l1] = [i * gap + (r % 2 ? lean : -lean), i * gap + (r % 2 ? -lean : lean)];
          const [a, b] = [y0 + r * tall, y0 + (r + 1) * tall];
          const at = (l: number, out: number, y: number): V3 => {
            const [x, z] = spot(s, l, out);
            return [x, y, z];
          };
          const w = 0.24;
          mesh.panel(at(l0 - w, 1.15, a), at(l0 + w, 1.15, a), at(l1 + w, 1.15, b), at(l1 - w, 1.15, b), rib);
          details.panel(at(l0 - w, 0, a), at(l0 - w, 1.15, a), at(l1 - w, 1.15, b), at(l1 - w, 0, b), rib);
          details.panel(at(l0 + w, 1.15, a), at(l0 + w, 0, a), at(l1 + w, 0, b), at(l1 + w, 1.15, b), rib);
        }
      }
    }
    mesh.floor(ring, y1, ROOF);
    if (k === 2) break;
    mesh.walls(inset(ring, 2.5), y1, y1 + cut, dark);
    mesh.prism(inset(ring, 0.6), y1, y1 + 1.4, LEAVES);
    mesh.floor(ring, y1 + cut, slab, [], true);
  }
  // An open frame of the same bays stands round the roof garden.
  roof(mesh, ring, top, slab, { parapet: 0, plant: 5, shrink: 5 });
  const posts = around(ring, 3.4).map(({ at }) => at);
  posts.forEach((a, i) => {
    const b = posts[(i + 1) % posts.length]!;
    mesh.box(a[0], a[1], 1, 0, 0.4, 0.4, top, top + 9, rib);
    details.tube([[a[0], top + (i % 2 ? 1 : 8), a[1]], [b[0], top + (i % 2 ? 8 : 1), b[1]]], 0.18, 4, rib);
  });
  belts(mesh, ring, top + 4.4, top + 9, 4.6, 0.4, 0.25, rib);
};

/** IOI Central Boulevard Towers: a tall and a short block of clear glass with planted decks. */
function central(site: Site): void {
  const { mesh, details, city } = site;
  const west = city.outline('117_113', '45814371', 3);
  const east = city.outline('117_113', '45814371', 5);
  const glass = paint('#8ba6b1', 'shelves', 'aluminium', 135);
  for (const [ring, top, decks] of [[west, 245, [60, 120, 180]], [east, 80, [40]]] as [Ring, number, number[]][]) {
    const ground = lowest(site, ring);
    const foot = lobby(site, ring, { height: 14, back: 3, stone: '#d8cdb9', gap: 10, radius: 0.7 });
    let from = foot;
    for (const deck of [...decks, top - 9]) {
      mesh.walls(ring, from, ground + deck, glass);
      if (deck === top - 9) break;
      mesh.floor(ring, ground + deck, ROOF);
      const back = inset(ring, 2.4);
      mesh.walls(back, ground + deck, ground + deck + 6, paint('#5d7480', 'curtain', 'aluminium', 8));
      mesh.prism(inset(ring, 0.4), ground + deck, ground + deck + 1.3, LEAVES);
      mesh.floor(ring, ground + deck + 6, STEEL, [], true);
      from = ground + deck + 6;
    }
    roof(mesh, ring, ground + top - 9, STEEL, { parapet: 0, plant: 5, shrink: 7 });
    screen(mesh, ring, ground + top - 9, ground + top, glass);
    fins(details, ring, foot, ground + top, 3, 0.4, STEEL, 0.12);
  }
}

/** Marina One's offices: long louvred floors that curl round a hidden garden. */
function marinaOne(site: Site): void {
  const { mesh, details, city } = site;
  const louvre = paint('#7f8b8d', 'ribbon', 'aluminium', 136);
  for (const part of [4, 6]) {
    const ring = city.outline('117_112', 'a1fe2331', part);
    const ground = lowest(site, ring);
    const foot = lobby(site, ring, { height: 14, back: 3, stone: '#cfc3ad', gap: 11, radius: 0.8, doors: 3 });
    mesh.walls(ring, foot, ground + 100, louvre);
    mesh.floor(ring, ground + 100, ROOF);
    mesh.walls(inset(ring, 3), ground + 100, ground + 111, paint('#5d7480', 'curtain', 'aluminium', 8));
    mesh.prism(inset(ring, 0.6), ground + 100, ground + 101.6, LEAVES);
    mesh.floor(ring, ground + 111, STEEL, [], true);
    mesh.walls(ring, ground + 111, ground + 202, louvre);
    roof(mesh, ring, ground + 202, STEEL, { parapet: 4, plant: 5, shrink: 8 });
    for (const [from, to] of [[foot, ground + 100], [ground + 111, ground + 202]] as const) {
      belts(mesh, ring, from, to, 12, 0.5, 0.9, paint('#c6cbc9', 'metal'));
      belts(details, ring, from + 4, to - 4, 4, 0.3, 0.8, paint('#c6cbc9', 'metal'));
    }
  }
}

/** Marina One's flats: planted terraces with rounded corners. */
const flats = (id: string, seed: number) => (site: Site): void => {
  tower(site, {
    tile: '118_112', id, top: 141, skin: paint('#cfd1cb', 'terrace', 'planting', seed),
    lobby: { height: 8, back: 1.4, stone: '#cfc3ad', gap: 9, radius: 0.45 }, crown: 'flat',
  });
};

/** Frasers Tower: smooth glass with rounded corners and a garden cut into its shoulder. */
function frasers(site: Site): void {
  const { mesh } = site;
  const { ring, ground } = tower(site, {
    tile: '115_113', id: '45e4e0e4', part: 0, top: 235, skin: paint('#8ea9b2', 'mullions', 'aluminium', 139), round: 9,
    lobby: { height: 13, back: 3, stone: '#d6c8ac', gap: 10, radius: 0.75 }, belts: { step: 4.2, tall: 0.35, out: 0.55, colour: '#d6dbda' }, crown: 'screen', crownTall: 10,
  });
  for (const y of [70, 150]) mesh.prism(inset(ring, -0.7), ground + y, ground + y + 1.6, LEAVES, LEAVES, true);
}

/**
 * The low building in front of Frasers Tower: broad granite pillars at the pavement, then
 * silver fins side by side over dark louvres, with rounded corners and plants along the top.
 */
function oasis(site: Site): void {
  const { mesh, details, city } = site;
  const ring = rounded(city.outline('115_113', '45e4e0e4', 1), 4, 5);
  const granite = paint('#a39d95');
  const silver = paint('#b3b8bb');
  const foot = lobby(site, ring, { height: 5.8, back: 2.8, stone: '#8f867a', gap: 8.5, radius: 0.55, square: true, column: granite, doors: 1 });
  const [band, top] = [foot + 3.4, foot + 9.4];
  mesh.walls(ring, foot, band, paint('#5b6064', 'metal'));
  mesh.walls(inset(ring, 0.5), band, top, paint('#7f9a9c', 'curtain', 'charcoal', 144));
  mesh.floor(ring, band, ROOF);
  mesh.floor(inset(ring, 0.5), top, ROOF);
  belt(mesh, ring, foot - 0.2, 0.35, 0.3, silver);
  for (const [i, { at: [x, z], side: { t, n } }] of around(ring, 0.75).entries()) {
    // The fins hang to slightly different lengths, and every third runs on up past the glass.
    blade(details, x, z, t, n, foot - 0.15 - (i % 4) * 0.12, band + 0.5 + ((i * 3) % 5) * 0.16, 0.55, 0.2, silver);
    if (i % 3 === 0) blade(mesh, x, z, t, n, band, top + 0.7 + (i % 2) * 0.5, 0.35, 0.16, silver);
  }
  mesh.prism(inset(ring, 0.15), band, band + 0.7, LEAVES);
  mesh.prism(inset(ring, 1), top, top + 1.2, LEAVES);
}

const HIDE = (name: string): { hide: true; why: string } => ({ hide: true, why: `${name} is modelled by hand` });
export default {
  models: [
    { name: 'Capital Tower', tile: '115_112', build: capital },
    { name: 'The Oasis', tile: '115_113', build: oasis },
    { name: 'Frasers Tower', tile: '115_113', build: frasers },
    { name: 'One Shenton Tower 1', tile: '116_113', build: shenton(1, 214, 133, '#a39478', '#bdae90') },
    { name: 'One Shenton Tower 2', tile: '116_113', build: shenton(0, 178, 134, '#7f97a6', '#b9c0bf') },
    { name: 'One Shenton podium', tile: '116_113', build: podium },
    { name: 'V on Shenton, south block', tile: '116_112', build: vOnShenton(0, 141) },
    { name: 'V on Shenton, north block', tile: '116_112', build: vOnShenton(3, 142) },
    { name: 'IOI Central Boulevard Towers', tile: '117_113', build: central },
    { name: 'Marina One Offices', tile: '117_112', build: marinaOne },
    { name: 'Marina One Garden Tower', tile: '118_112', build: flats('78d1bd26', 137) },
    { name: 'Marina One Park Tower', tile: '118_112', build: flats('29fcbe4c', 138) },
  ],
  corrections: {
    e8090893: HIDE('Capital Tower'),
    '45e4e0e4': HIDE('The Oasis, the low building in front of Frasers Tower,'),
    '4609f18a': HIDE('Frasers Tower'),
    '0b3ef459': { ignoreParts: true, height: 29, look: { kind: 'block', wall: 'granite', street: 'lobby', colour: '#b7b4aa', roof: 'flat' }, why: 'The stone podium of V on Shenton. Its two blocks of flats are modelled by hand' },
    '54939de3': { hide: true, why: 'Mapped twice: it is also a building of its own' },
    e378d1a6: { look: { kind: 'tower', wall: 'honeycomb', street: 'lobby', colour: '#d3d1c6' }, why: 'The offices of V on Shenton' },
    c6d967d1: HIDE('One Shenton'),
    '7073e4e8': HIDE('One Shenton Tower 1'),
    '6f9b995e': HIDE('One Shenton Tower 2'),
    '45814371': HIDE('IOI Central Boulevard Towers'),
    a1fe2331: HIDE('Marina One Offices'),
    '78d1bd26': HIDE('Marina One Garden Tower'),
    '29fcbe4c': HIDE('Marina One Park Tower'),
  },
} satisfies Landmark;
