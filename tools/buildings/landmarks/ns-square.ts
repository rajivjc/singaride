/**
 * NS Square, taking the place of the old floating platform, as a building site.
 *
 * From two photos taken across the water in December 2026: terraces of pale concrete round the
 * back with dark gaps between them and a square grey building in the middle; both ends of the
 * horseshoe far higher, with tilted beams on dark red steel over a forest of scaffolding; cranes
 * with red masts and green or yellow jibs; and a wall of rusty steel sheets along the water with a
 * long pale deck behind it. Satellite pictures (Copernicus Sentinel-2, 12 December 2026) show white
 * roofs on the east side. All sizes are read off by eye, and the side towards the road, with its
 * hoarding and cabins, is a guess. It is due in 2027: change this when the place opens.
 */
import type { Site } from '../generic.ts';
import type { Paint, V3 } from '../mesh.ts';
import type { P } from '../shape.ts';
import type { Landmark } from './index.ts';
import { groundAt, mix, paint, steps } from './kit.ts';
import { CONCRETE, FRESH, SCREED, barriers, cabins, chance, crawlerCrane, digger, earth, gate, hoarding, shed, stack, towerCrane } from './site-kit.ts';

/** World metres to tile 120_117's. */
const at = (x: number, z: number): P => [x - 768, z + 256];
const CENTRE = at(903, -158);
const VOID = paint('#54595b');
const DECK = paint('#c9c7bf');
const STEEL = paint('#6d2f2a');
const POLE = paint('#8d9192');
/** Ground pressed hard and dusty with concrete. */
const PRESSED = ['#a8a196', '#98907f', '#b3aca0', '#8f887c'].map((c) => paint(c));
const PILES = ['#6b3a28', '#7a432c', '#5c3225'].map((c) => paint(c, 'metal'));

/** The terraces round the back: from which radius, how high, and how far round in degrees from north. */
const TERRACES = [
  { r: 50, y: 3.2, reach: 104 },
  { r: 58.5, y: 7, reach: 100 },
  { r: 67, y: 10.8, reach: 96 },
  { r: 75.5, y: 14.6, reach: 58 },
];
const RUN = 8.5;
/** The high ends start and stop here, in degrees from north. */
const RISE = [44, 126] as const;
const INNER = 73;
const OUTER = 97;

/** Hoarding, from the water in the east round by the road to the water in the west. Both ends stand out over the edge, so nobody can ride round them. */
const EAST: P[] = [at(1042.7, -163.1), at(1030.8, -180), at(1030.8, -205), at(1033, -210), at(1033, -255.5), at(1015, -256.3), at(1015, -246.4)];
const NORTH: P[] = [at(993, -246.4), at(993, -257), at(943, -260.4), at(886, -261.4), at(800, -267.6), at(792, -267.8), at(792, -200)];
const WEST: P[] = [at(792, -187), at(778, -166), at(756.8, -126.9)];
const SHORE: P[] = [at(759, -128), at(779.4, -95), at(792, -79.4), at(829.4, -56.6), at(882, -53.6), at(1036.4, -61), at(1040, -163)];

/** A point of the horseshoe, `degrees` round from north, eastwards. */
const spot = (site: Site, r: number, degrees: number, y: number): V3 => {
  const a = (degrees * Math.PI) / 180;
  return [CENTRE[0] + Math.sin(a) * r, groundAt(site, ...CENTRE) + 0.24 + y, CENTRE[1] - Math.cos(a) * r];
};

function terraces(site: Site): void {
  const { mesh, details } = site;
  /** Bands through [radius, height] points: `inwards` faces the stage. */
  const band = (reach: number, line: P[], p: Paint, inwards: boolean): void =>
    mesh.sheet(line.map(([r, y]) => steps(26).map((t) => spot(site, r, inwards ? mix(-reach, reach, t) : mix(reach, -reach, t), y))), p, [1, 1]);
  // The floor of the stage, and the ground under the terraces.
  mesh.floor(steps(40).slice(0, -1).map((t): P => { const [x, , z] = spot(site, 49, -t * 360, 0); return [x, z]; }), groundAt(site, ...CENTRE) + 0.42, SCREED);
  TERRACES.forEach(({ r, y, reach }, i) => {
    // Three broad steps on a slab with a pale edge, and a dark gap under it.
    band(reach, [[r + 1.2, y - 3.2], [r + 1.2, y - 0.7]], VOID, true);
    band(reach, [[r + 1.2, y - 0.7], [r, y - 0.7]], CONCRETE, false);
    band(reach, [[r, y - 0.7], [r, y + 0.35]], DECK, true);
    for (const k of [0, 1, 2]) {
      const [a, b, h] = [r + (k * RUN) / 3, r + ((k + 1) * RUN) / 3, y + 0.35 + k * 0.55];
      band(reach, [[a, h], [b, h]], k === 1 && i % 2 ? FRESH : CONCRETE, true);
      if (k < 2) band(reach, [[b, h], [b, h + 0.55]], CONCRETE, true);
    }
    const last = i === TERRACES.length - 1 || TERRACES[i + 1]!.reach < reach;
    if (last) band(i === TERRACES.length - 1 ? reach : reach, [[r + RUN, 0], [r + RUN, y + 1.45]], CONCRETE, false);
    for (let a = -reach + 2; a < reach; a += 6) {
      const [p, q] = [spot(site, r + 0.7, a, y - 3.4), spot(site, r + 0.7, a, y - 0.7)];
      details.tube([p, q], 0.28, 6, FRESH);
      // Edge rails, sheets and boards left on the steps.
      details.tube([spot(site, r + 0.2, a, y + 1.4), spot(site, r + 0.2, a + 6, y + 1.4)], 0.03, 3, POLE);
      details.tube([spot(site, r + 0.2, a, y + 0.3), spot(site, r + 0.2, a, y + 1.4)], 0.03, 3, POLE);
      const n = chance(a * 3 + i * 41);
      if (n > 0.55) {
        const [x, h, z] = spot(site, r + 2 + n * 4, a + 2, y + 0.9);
        const t = (a * Math.PI) / 180;
        details.box(x, z, Math.cos(t), Math.sin(t), 2.5 + n * 3, 1.5, h - 0.5, h + 0.3 + n * 0.5, paint(n > 0.85 ? '#5f8fae' : n > 0.7 ? '#a98a5f' : '#d4d5d2'));
      }
    }
  });
  // Ends of the terraces.
  for (const { r, y, reach } of TERRACES) for (const s of [-1, 1]) {
    const c = [spot(site, r, s * reach, y - 0.7), spot(site, r + RUN, s * reach, y - 0.7), spot(site, r + RUN, s * reach, y + 1.45), spot(site, r, s * reach, y + 0.35)] as const;
    if (s > 0) mesh.quad(c[1], c[0], c[3], c[2], CONCRETE);
    else mesh.quad(c[0], c[1], c[2], c[3], CONCRETE);
  }
  // The square building in the middle of the back, unfinished, with blue sheets on its roof.
  const base = groundAt(site, ...CENTRE);
  const [cx, , cz] = spot(site, 87, 3, 0);
  mesh.box(cx, cz, 1, 0, 52, 13, base, base + 16, CONCRETE);
  mesh.box(cx, cz, 1, 0, 54, 15, base + 16, base + 16.8, DECK, DECK, true);
  mesh.box(cx + 5, cz, 1, 0, 36, 11, base + 16.8, base + 25.5, FRESH);
  mesh.box(cx - 19, cz + 0.5, 1, 0, 9, 9, base + 16.8, base + 23, CONCRETE);
  for (const [x, y, w] of [[-9, 15, 2.6], [-5.5, 15, 1.6], [-2.5, 15, 1.6], [-9, 18.2, 2.6], [-5.5, 18.2, 1.6], [-2.5, 18.2, 1.6], [13, 17.5, 1.2]] as const) mesh.box(cx + x + 5, cz + 5.6, 1, 0, w, 0.12, base + y + 3.8, base + y + 5.7, VOID);
  // Towards the road: open floors between slabs and columns.
  for (const [y0, y1] of [[4.6, 7.6], [8.6, 11.6], [12.6, 15.2]] as const) {
    for (let i = 0; i < 9; i++) mesh.box(cx - 22.8 + i * 5.7, cz - 6.6, 1, 0, 4.7, 0.14, base + y0, base + y1, VOID, VOID, true);
    mesh.box(cx, cz - 7, 1, 0, 53, 1, base + y1 + 0.2, base + y1 + 0.7, DECK, DECK, true);
  }
  for (const [x, w] of [[-8, 5], [0, 5], [8, 5], [17, 3]] as const) mesh.box(cx + x + 4, cz - 5.6, 1, 0, w, 0.14, base + 19.2, base + 22.6, VOID, VOID, true);
  const blue = paint('#3f6f9c');
  mesh.box(cx + 18, cz + 2, 1, 0, 9, 7, base + 25.5, base + 26.9, blue);
  mesh.box(cx - 8, cz + 3, 1, 0, 8, 5, base + 25.5, base + 26.4, blue);
}

/** The high ends of the horseshoe. */
function ends(site: Site): void {
  const { mesh, details } = site;
  const [from, to] = RISE;
  const n = 26;
  /** 0 where an end leaves the terraces and 1 at its tip. */
  const share = (k: number): number => k / n;
  const low = (t: number): number => 13 + 8 * t ** 1.2;
  const high = (t: number, s: number): number => 17 + (s > 0 ? 21 : 15) * t ** 1.35;
  for (const s of [-1, 1]) {
    const a = (k: number): number => s * mix(from, to, share(k));
    const point = (r: number, k: number, y: number): V3 => spot(site, r, a(k), y);
    const face = (p: V3, q: V3, r: V3, t: V3, c: Paint): void => (s > 0 ? mesh.quad(p, q, r, t, c) : mesh.quad(q, p, t, r, c));
    for (let k = 0; k <= n; k++) {
      const t = share(k);
      const [y0, y1] = [low(t), high(t, s)];
      const rake = (u: number, down = 0): V3 => point(mix(INNER, OUTER, u), k, mix(y0, y1, u) - down);
      // A pale beam up the slope, dark red steel under it, and what carries them.
      mesh.tube([rake(-0.02), rake(1.04)], 0.42, 4, k % 4 ? DECK : FRESH);
      mesh.tube([rake(0.06, 1.7), rake(0.98, 2.4)], 0.24, 4, STEEL);
      if (k % 2 === 0) {
        details.tube([rake(0.1), rake(0.35, 2), rake(0.6), rake(0.85, 2.3), rake(1)], 0.14, 4, STEEL);
        mesh.tube([rake(0.98, 2.4), point(OUTER - 1, k, 0)], 0.3, 5, k % 4 ? STEEL : FRESH);
      }
      if (k === n) continue;
      const next = (u: number, down = 0): V3 => point(mix(INNER, OUTER, u), k + 1, mix(low(share(k + 1)), high(share(k + 1), s), u) - down);
      // Steps are laid on some bays only.
      const laid = chance(k * 5 + s * 9);
      const upTo = k < 9 ? 1 : laid > 0.72 ? 0.62 : laid > 0.4 ? 0.34 : 0;
      if (upTo) {
        const c = [rake(0, -0.45), next(0, -0.45), next(upTo, -0.45), rake(upTo, -0.45)] as const;
        face(c[0], c[1], c[2], c[3], CONCRETE);
        face(c[3], c[2], c[1], c[0], VOID);
      }
      for (const u of [0.02, 0.36, 0.7, 1]) mesh.tube([rake(u, 0.7), next(u, 0.7)], 0.17, 4, u === 0.36 ? DECK : STEEL);
      // The dark inside behind the scaffolding.
      face(point(INNER + 9, k, 0), point(INNER + 9, k + 1, 0), next(0.38, 1.2), rake(0.38, 1.2), VOID);
      face(point(INNER + 9, k + 1, 0), point(INNER + 9, k, 0), rake(0.38, 1.2), next(0.38, 1.2), VOID);
    }
    // Scaffolding from the ground to the beams, along both sides and across the tip.
    const grid = (line: (u: number) => P, top: (u: number) => number, across: number): void => {
      const y = groundAt(site, ...CENTRE) + 0.2;
      const up = (u: number, h: number): V3 => { const [x, z] = line(u); return [x, y + h, z]; };
      for (let i = 0; i <= across; i++) mesh.tube([up(i / across, 0), up(i / across, top(i / across))], 0.09, 3, POLE);
      const tallest = Math.max(...steps(across).map(top));
      for (let h = 2; h < tallest; h += 2) {
        for (let i = 0; i < across; i++) {
          const [u, w] = [i / across, (i + 1) / across];
          if (Math.min(top(u), top(w)) < h) continue;
          (h % 4 ? details : mesh).tube([up(u, h), up(w, h)], 0.06, 3, POLE);
          if ((i + h / 2) % 3 === 0) details.tube([up(u, h - 2), up(w, h)], 0.04, 3, POLE);
        }
      }
    };
    const ground = (r: number, k: number): P => { const [x, , z] = point(r, k, 0); return [x, z]; };
    const y = (r: number, t: number): number => mix(low(t), high(t, s), (r - INNER) / (OUTER - INNER)) - 1.6;
    for (const r of [INNER + 1.5, OUTER + 1.4]) grid((u) => ground(r, mix(3, n, u)), (u) => y(Math.min(r, OUTER), mix(3 / n, 1, u)), 30);
    for (const back of [0, 2]) grid((u) => { const [x, z] = ground(mix(INNER, OUTER + 1.4, u), n - back); const t = ((a(n) + s * 90) * Math.PI) / 180; return back ? [x, z] : [x + Math.sin(t) * 1.6, z - Math.cos(t) * 1.6]; }, (u) => y(mix(INNER, OUTER, u), 1), 11);
  }
}

/** Steel sheets driven in along the water, folded in and out, and the long pale deck behind them. */
function waterside(site: Site): void {
  const { mesh } = site;
  const y = groundAt(site, ...CENTRE);
  const edge: P[] = [at(757.5, -128.5), ...SHORE.slice(1, -1), at(1041.4, -163.5)];
  // Outside is on the right going east, so the line starts in the west.
  let n = 0;
  for (let i = 0; i + 1 < edge.length; i++) {
    const [a, b] = [edge[i]!, edge[i + 1]!];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [ux, uz] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    const p = (d: number, out: number): P => [a[0] + ux * d - uz * out, a[1] + uz * d + ux * out];
    const folds = Math.round(l / 2.4);
    const w = l / folds;
    for (let k = 0; k < folds; k++, n++) {
      const d = k * w;
      const c = PILES[Math.floor(chance(n) * 3)]!;
      const line: P[] = [p(d, 1.5), p(d + w * 0.36, 1.5), p(d + w * 0.5, 2.15), p(d + w * 0.86, 2.15), p(d + w, 1.5)];
      for (let j = 0; j + 1 < line.length; j++) {
        mesh.wall(line[j]!, line[j + 1]!, 0.2, y + 1.15, c);
        if (j % 2 === 0) mesh.wall(line[j + 1]!, line[j]!, y - 0.2, y + 1.15, c);
      }
    }
    const m = p(l / 2, 0.5);
    mesh.box(m[0], m[1], ux, uz, l, 1.9, y - 0.2, y + 1.05, SCREED);
  }
  // The deck, in pours of slightly different ages.
  const deck: P[] = [at(806, -74.6), at(829.8, -60.4), at(882, -57.4), at(960, -59.6), at(1000, -62)];
  for (let i = 0; i + 1 < deck.length; i++) {
    const [a, b] = [deck[i]!, deck[i + 1]!];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    mesh.box((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 4, (b[0] - a[0]) / l, (b[1] - a[1]) / l, l + 1, 9, y, y + 2.1, i % 2 ? DECK : FRESH);
  }
}

function works(site: Site): void {
  const inside: P[] = [...SHORE, ...EAST, ...NORTH, ...WEST];
  earth(site, inside, ([
    [826, -108, 26], [846, -92, 18], [1004, -225, 13], [996, -200, 12], [988, -176, 13], [984, -145, 14], [966, -118, 13],
    [945, -92, 15], [905, -80, 13], [880, -150, 21], [898, -172, 15], [862, -138, 12], [782, -190, 8], [800, -214, 9], [935, -250, 9], [1010, -145, 11],
  ] as [number, number, number][]).map(([x, z, r]) => [...at(x, z), r]), PRESSED);
  hoarding(site, EAST, { words: 'NS SQUARE' });
  gate(site, EAST.at(-1)!, NORTH[0]!);
  hoarding(site, NORTH, { words: 'NS SQUARE' });
  gate(site, NORTH.at(-1)!, WEST[0]!);
  hoarding(site, WEST);

  const RED = '#a5252b';
  const GREEN = '#3f8468';
  towerCrane(site, { at: at(836, -112), high: 32, jib: 46, heading: 40, colour: GREEN, mast: RED, luffing: true });
  towerCrane(site, { at: at(892, -118), high: 30, jib: 44, heading: 75, colour: '#c3c6c0', mast: RED, luffing: true });
  towerCrane(site, { at: at(941, -222), high: 35, jib: 40, heading: 60, colour: GREEN, mast: RED, luffing: true });
  towerCrane(site, { at: at(972, -238), high: 34, jib: 50, heading: 345, colour: '#c3c6c0', mast: RED, luffing: true });
  towerCrane(site, { at: at(822, -232), high: 35, jib: 44, heading: 330, colour: '#d9b53a', mast: RED, luffing: true });
  crawlerCrane(site, at(944, -76), 300, 46, '#dfb419');
  crawlerCrane(site, at(818, -92), 315, 36, '#d9ab1f');
  digger(site, at(1004, -190), 250, '#c8762a');
  digger(site, at(905, -92), 100);
  for (const [x, z, h, kind] of [
    [1004, -200, 20, 'steel'], [1012, -212, 24, 'steel'], [1000, -222, 80, 'boards'], [986, -72, 90, 'pipes'], [870, -84, 88, 'pipes'],
    [856, -96, 40, 'steel'], [925, -100, 60, 'boards'], [893, -140, 15, 'boards'], [914, -128, 70, 'steel'], [803, -242, 10, 'blocks'],
  ] as const) stack(site, at(x, z), h, kind);
  shed(site, at(1019, -100), 2, 56, 24);
  cabins(site, at(1024.6, -232), 0, 6, 3);
  cabins(site, at(812, -257), 94, 4, 2);
  barriers(site, at(1004, -240), at(1002, -206));
  barriers(site, at(986, -240), at(984, -218));
}

const why = 'The mapped outline is the whole building site, drawn by hand as it looked in late 2026';

export default {
  models: [
    { name: 'NS Square, the terraces', tile: '120_117', build: terraces },
    { name: 'NS Square, the high ends', tile: '120_117', build: ends },
    { name: 'NS Square, the waterside', tile: '120_117', build: waterside },
    { name: 'NS Square, the site', tile: '120_117', build: works },
  ],
  corrections: {
    '03895595': { hide: true, why },
    '1385285a': { hide: true, why },
    '936fad63': { hide: true, why },
    d1ba484e: { hide: true, why },
  },
} satisfies Landmark;
