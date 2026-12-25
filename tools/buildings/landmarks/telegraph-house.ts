/** The old telegraph house at 35 Robinson Road: pale stone, a base of arches, and giant columns with balconies behind them. */
import type { Site } from '../generic.ts';
import type { V3 } from '../mesh.ts';
import { inset, tidy } from '../shape.ts';
import { ROOF, belt, lowest, sides, spot, type Side } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { DARK, paint } from './kit.ts';

const STONE = paint('#cbc3ae');
const PALE = paint('#d6cfbc');
const SHADE = paint('#b5ad99');
const PANE = paint('#59656b', 'curtain', 'charcoal', 6);
const RAIL = paint('#2f3436');
/** Heights above the ground. */
const BASE = 5.2;
const FLOOR = 9.5;
const CAP = 13.6;
const EAVES = 14.9;
const TOP = 18;
/** How far the rooms stand back behind the front. */
const BACK = 1.9;
const BAY = 5.9;

type Kind = 'window' | 'balcony' | 'pavilion';

function front(site: Site, s: Side, y: number): void {
  const { mesh, details } = site;
  const n = Math.max(1, Math.round(s.length / BAY));
  const wide = s.length / n;
  const kind = (i: number): Kind => {
    if (n < 5) return 'window';
    const mark = Math.floor(n * 0.35);
    if (i === n - 1 || i === mark) return 'pavilion';
    return i > mark ? 'balcony' : 'window';
  };
  /** A block of stone from l0 to l1 along the front, and from `deep` behind it to `out` in front. */
  const block = (l0: number, l1: number, h0: number, h1: number, out = 0, deep = BACK, p = STONE, under = true, into = mesh): void => {
    const [x, z] = spot(s, (l0 + l1) / 2, (out - deep) / 2);
    into.box(x, z, s.t[0], s.t[1], l1 - l0, out + deep, y + h0, y + h1, p, p, under);
  };
  const v = (l: number, h: number, o: number): V3 => {
    const [x, z] = spot(s, l, o);
    return [x, y + h, z];
  };
  /** A wall with one opening in it, and glass with bars at the back of the opening. */
  const opening = (l0: number, l1: number, h0: number, h1: number, a: number, b: number, c: number, d: number): void => {
    block(l0, a, h0, h1);
    block(b, l1, h0, h1);
    if (c > h0) block(a, b, h0, c, 0, BACK, STONE, false);
    if (d < h1) block(a, b, d, h1);
    mesh.quad(v(a, c, -0.45), v(b, c, -0.45), v(b, d, -0.45), v(a, d, -0.45), PANE);
    for (const t of [0.25, 0.5, 0.75]) details.tube([v(a + (b - a) * t, c, -0.4), v(a + (b - a) * t, d, -0.4)], 0.04, 3, RAIL);
    for (const t of [0.33, 0.66]) details.tube([v(a, c + (d - c) * t, -0.4), v(b, c + (d - c) * t, -0.4)], 0.04, 3, RAIL);
  };
  const column = (l: number): void => {
    const [x, z] = spot(s, l, 0.12);
    mesh.box(x, z, s.t[0], s.t[1], 1.15, 1.15, y + BASE, y + BASE + 0.35, PALE);
    mesh.turned(x, z, [[0.46, y + BASE + 0.35], [0.47, y + 8.6], [0.38, y + CAP - 0.55]], 10, PALE);
    mesh.box(x, z, s.t[0], s.t[1], 1.05, 1.05, y + CAP - 0.55, y + CAP, PALE, PALE, true);
  };

  for (let i = 0; i < n; i++) {
    const what = kind(i);
    const [l0, l1] = [i * wide, (i + 1) * wide];
    const m = (l0 + l1) / 2;
    // The ground floor: an arch under a pavilion, wide square openings elsewhere.
    if (what === 'pavilion') {
      const r = 1.7;
      block(l0, m - r, 0, BASE);
      block(m + r, l1, 0, BASE);
      const spring = 2.5;
      mesh.quad(v(m - r, 0, -0.6), v(m + r, 0, -0.6), v(m + r, spring + r, -0.6), v(m - r, spring + r, -0.6), PANE);
      for (let k = 0; k < 8; k++) {
        const on = (j: number, o: number): V3 => v(m - Math.cos((j / 8) * Math.PI) * r, spring + Math.sin((j / 8) * Math.PI) * r, o);
        const over = (j: number): V3 => v(m - Math.cos((j / 8) * Math.PI) * r, BASE, 0);
        mesh.quad(on(k, 0), on(k + 1, 0), over(k + 1), over(k), STONE);
        mesh.quad(on(k + 1, 0), on(k, 0), on(k, -BACK), on(k + 1, -BACK), SHADE);
      }
      block(m - 0.35, m + 0.35, spring + r - 0.1, BASE - 0.2, 0.18, 0, PALE);
    } else {
      opening(l0, l1, 0, BASE, m - wide * 0.31, m + wide * 0.31, 0, 3.7);
      block(m - 0.3, m + 0.3, 3.7, 4.9, 0.12, 0, PALE);
    }
    if (what === 'balcony') {
      // Rooms open on to deep balconies, one above the other.
      for (const h of [BASE, FLOOR]) {
        if (h > BASE) block(l0, l1, h - 0.35, h, -0.1);
        for (const t of [0.3, 0.7]) {
          const l = l0 + wide * t;
          mesh.quad(v(l - 0.6, h, 0.03 - BACK), v(l + 0.6, h, 0.03 - BACK), v(l + 0.6, h + 2.7, 0.03 - BACK), v(l - 0.6, h + 2.7, 0.03 - BACK), PANE);
        }
        details.tube([v(l0, h + 1, -0.25), v(l1, h + 1, -0.25)], 0.05, 4, RAIL);
        for (let k = 1; k < 16; k++) details.tube([v(l0 + (wide * k) / 16, h, -0.25), v(l0 + (wide * k) / 16, h + 1, -0.25)], 0.02, 3, RAIL);
      }
    } else {
      const half = what === 'pavilion' ? 1.55 : 1.2;
      opening(l0, l1, BASE, FLOOR, m - half, m + half, BASE + 0.8, BASE + 3.5);
      opening(l0, l1, FLOOR, CAP, m - half, m + half, FLOOR + 0.4, FLOOR + 3.3);
      for (const h of [BASE + 0.62, FLOOR + 0.22]) block(m - half - 0.25, m + half + 0.25, h, h + 0.18, 0.2, 0, PALE);
      block(m - half - 0.35, m + half + 0.35, BASE + 3.6, BASE + 3.85, 0.3, 0, PALE);
    }
    // Columns stand in pairs where two bays meet, and singly beside a pavilion.
    if (what !== 'pavilion') {
      column(l0 + 0.62);
      column(l1 - 0.62);
    }
    // The attic: small windows in pairs, and a shaped gable with a half-round window over each pavilion.
    if (what === 'pavilion') {
      block(l0 + 0.2, l1 - 0.2, EAVES, TOP + 0.9, 0.15, 1.2, PALE);
      block(m - 1.7, m + 1.7, TOP + 0.9, TOP + 1.8, 0.15, 1, PALE);
      const pane = mesh.vertex(v(m, EAVES + 0.9, 0.19), [0, 0], DARK);
      for (let k = 0; k <= 10; k++) mesh.vertex(v(m - Math.cos((k / 10) * Math.PI) * 1.05, EAVES + 0.9 + Math.sin((k / 10) * Math.PI) * 1.2, 0.19), [0, 0], DARK);
      for (let k = 1; k <= 10; k++) mesh.triangle(pane, pane + k + 1, pane + k);
      for (const l of [l0 + 0.7, l1 - 0.7]) {
        const [x, z] = spot(s, l, -0.4);
        mesh.turned(x, z, [[0.3, y + TOP + 0.9], [0.42, y + TOP + 1.4], [0.2, y + TOP + 1.9], [0, y + TOP + 2]], 8, PALE);
      }
    } else {
      for (const t of [-0.75, 0.75]) {
        mesh.quad(v(m + t - 0.5, EAVES + 0.7, -0.26), v(m + t + 0.5, EAVES + 0.7, -0.26), v(m + t + 0.5, EAVES + 2.2, -0.26), v(m + t - 0.5, EAVES + 2.2, -0.26), PANE);
        block(m + t - 0.62, m + t + 0.62, EAVES + 0.52, EAVES + 0.7, -0.1, 0.3, PALE);
      }
    }
  }
  // Stone courses across the base.
  for (let k = 1; k < 6; k++) {
    for (let i = 0; i < n; i++) {
      const edge = kind(i) === 'pavilion' ? wide / 2 - 1.75 : wide * 0.19;
      for (const l of [i * wide, (i + 1) * wide - edge]) block(l, l + edge, k * 0.8 - 0.05, k * 0.8, 0.025, 0, SHADE, false, details);
    }
  }
}

function telegraphHouse(site: Site): void {
  const { mesh } = site;
  const ring = tidy(site.city.outline('116_113', '6d3b9bf7'), 0.8);
  const y = lowest(site, ring);
  const rooms = inset(ring, BACK);
  mesh.walls(rooms, y - 0.3, y + CAP, SHADE);
  mesh.floor(ring, y + 0.12, paint('#b5b1a8', 'roof'));
  const fronts = sides(ring);
  // The side away from the streets is a plain party wall.
  const rear = fronts.filter((s) => s.length > 25 && s.length < 38)[0];
  for (const s of fronts) {
    if (s === rear) mesh.wall(s.a, s.b, y, y + CAP, paint('#bdb5a2', 'colonial', 'charcoal', 4));
    else front(site, s, y);
    mesh.turned(s.a[0], s.a[1], [[0.62, y - 0.3], [0.62, y + CAP]], 8, STONE);
  }
  belt(mesh, ring, y + BASE - 0.35, 0.4, 0.3, PALE);
  // The beam and the deep cornice over the columns.
  mesh.floor(inset(ring, -0.35), y + CAP, SHADE, [], true);
  mesh.walls(inset(ring, -0.35), y + CAP, y + EAVES - 0.5, PALE);
  belt(mesh, inset(ring, -0.35), y + CAP, 0.12, 0.12, PALE);
  belt(mesh, inset(ring, -0.35), y + EAVES - 0.5, 0.5, 0.75, PALE);
  mesh.floor(inset(ring, -0.35), y + EAVES, ROOF);
  const attic = inset(ring, 0.3);
  mesh.prism(attic, y + EAVES, y + TOP, STONE, ROOF);
  belt(mesh, attic, y + TOP - 0.3, 0.45, 0.3, PALE);
  // A thin glass canopy round the curved corner.
  for (const s of fronts) {
    if (s.length > 9) continue;
    const [x, z] = spot(s, s.length / 2, 1.7);
    mesh.box(x, z, s.t[0], s.t[1], s.length + 1.6, 3.2, y + 4.3, y + 4.42, paint('#4c5558', 'metal'), paint('#7f959c'), true);
    const [px, pz] = spot(s, s.length / 2, 0.2);
    const [qx, qz] = spot(s, s.length / 2, 3);
    mesh.tube([[px, y + 6.2, pz], [qx, y + 4.4, qz]], 0.05, 4, RAIL);
  }
}

const WHY = 'The old telegraph house is modelled by hand';
export default {
  models: [{ name: '35 Robinson Road', tile: '116_113', build: telegraphHouse }],
  corrections: {
    '6d3b9bf7': { hide: true, why: WHY },
    bd079364: { hide: true, why: `${WHY}. This is the canopy at its corner` },
  },
} satisfies Landmark;
