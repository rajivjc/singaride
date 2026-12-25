/**
 * HDB Hub in Toa Payoh: two tall wings with rounded ends on a shopping podium, a nine-storey
 * block along the covered walk, and the square beside it under a white steel roof.
 * Outlines are the map's. Checked against photos: the pale green glass, the stone edges of
 * the slabs, the steel roof and the gallery around the square, and from across the expressway
 * which wing is taller, the discs over their rounded ends and the gap between them.
 * Guessed: the height of a storey, and the floors of the link in the gap.
 */
import { lettering } from '../../hdb/kit.ts';
import { halls } from '../halls.ts';
import type { Site } from '../generic.ts';
import type { V3 } from '../mesh.ts';
import { circle, inset, type P, type Ring } from '../shape.ts';
import { belt, lowest, roof } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { STEEL, along, groundAt, paint } from './kit.ts';
import { streetBy } from './marina-kit.ts';
import { LAMP, PALE, PANEL, SOFFIT, STEELWORK, TEAL, TEAL_NEAR, banded, bar, capped, columns, patch, placed, ringAt, seams, shopWall, sides, slab, spot } from './toa-payoh-kit.ts';

const HUB = 'cb09e065';
const WEST = '115_136';
const EAST = '116_136';
const STOREY = 3.9;
const GROUND = 5.6;
const STONE = paint('#a89d95');
const OVAL = paint('#9cc4b8', 'spandrel', 'aluminium', 33);
const SHEER = paint('#a3c7be', 'curtain', 'aluminium', 27);
const LINE = paint('#b3c0b8', 'metal');

/** Floors above the street. HDB gives 33 for the block, and the engineers' records 34 and 29 for the two towers. */
const WINGS = {
  west: { slab: 4, oval: 2, corners: 1, end: 3, top: 33 },
  east: { slab: 10, oval: 7, corners: 8, end: 9, top: 29 },
} as const;

function towers(site: Site): void {
  const { mesh, city } = site;
  const part = (n: number): Ring => city.outline(WEST, HUB, n);
  const y = lowest(site, part(11));
  const level = (floors: number): number => y + GROUND + (floors - 1) * STOREY;
  const podium = level(4);
  for (const { slab: core, oval, corners, end, top } of Object.values(WINGS)) {
    // The rounded end is glass, with a pale line at every floor.
    const glass = (n: number, from: number, floors: number): void => {
      const ring = part(n);
      mesh.walls(ring, from, level(floors), OVAL);
      for (let h = Math.max(from, podium); h < level(floors) - 1; h += STOREY) belt(mesh, ring, h, 0.55, 0.22, LINE);
    };
    glass(oval, y, top - 3);
    glass(corners, y, top - 6);
    glass(end, y, top - 10);
    for (const [n, floors] of [[corners, top - 6], [end, top - 10]] as const) {
      mesh.floor(part(n), level(floors), paint('#a9aba8', 'roof'));
      belt(mesh, part(n), level(floors) - 0.2, 1.1, 0.3, LINE);
    }
    // A thin disc floats over the rounded end on a ring of posts.
    const round = part(oval);
    const deck = level(top - 3);
    mesh.floor(round, deck, paint('#a9aba8', 'roof'));
    mesh.walls(inset(round, 3), deck, deck + 5, TEAL);
    for (const s of sides(inset(round, 0.9))) mesh.box(...s.a, 1, 0, 0.35, 0.35, deck, deck + 5, LINE);
    capped(mesh, round, deck + 5, 0.7, 1.6);
    // The slab beside it is flat on top and rises above the rest: glass with an edge of stone.
    const spine = part(core);
    const crest = level(top);
    const middle = core === 4 ? 1 : -1;
    for (const s of sides(spine)) {
      if (s.length > 24) {
        mesh.wall(s.a, s.b, y, crest, s.n[0] * middle > 0 ? SHEER : STONE);
        for (let h = podium; s.n[0] * middle > 0 && h < crest - 2; h += STOREY) slab(mesh, s, 0, s.length, h, h + 0.45, 0, 0.18, LINE);
        if (s.n[0] * middle < 0) for (let h = level(top - 6) + 1.4; h < crest - 2; h += STOREY) patch(mesh, s, 3, s.length - 3, h, h + 1.6, 0.05, TEAL);
      } else if (s.length > 8) {
        // Seen from the road: stone on the side of the rounded end, glass on the side of the gap.
        const outer = s.n[1] * middle > 0;
        const cut = outer ? s.length * 0.42 : s.length * 0.58;
        const [a, b] = outer ? [[0, cut], [cut, s.length]] as const : [[cut, s.length], [0, cut]] as const;
        mesh.wall(spot(s, a[0]), spot(s, a[1]), y, crest, STONE);
        mesh.wall(spot(s, b[0]), spot(s, b[1]), y, crest, SHEER);
        for (let h = podium; h < crest - 2; h += STOREY) slab(mesh, s, b[0], b[1], h, h + 0.45, 0, 0.18, LINE);
        for (let h = podium + 1.3; h < crest - 3; h += STOREY) patch(mesh, s, a[0] + 0.7, a[0] + 1.7, h, h + 1.3, 0.05, TEAL);
      } else mesh.wall(s.a, s.b, y, crest, STONE);
    }
    roof(mesh, spine, crest, STONE, { parapet: 1.6, plant: 2.4, shrink: 4 });
  }
  // Between the wings is a gap of sky, crossed by a few floors part of the way up.
  const link = part(6);
  mesh.prism(inset(link, 0.2), level(12), level(20), TEAL, paint('#a9aba8', 'roof'), true);
  for (let h = level(12); h < level(20); h += STOREY) belt(mesh, inset(link, 0.2), h, 0.55, 0.15, LINE);
  mesh.prism(link, y, podium, TEAL, paint('#a9aba8', 'roof'));
}

function podium(site: Site): void {
  const { mesh, details, city } = site;
  const ring = city.outline(WEST, HUB, 11);
  const y = lowest(site, ring);
  // Upper floors overhang a covered walk, except where they meet the towers and the next block.
  const seen = (at: P): boolean => {
    const [x, z] = [at[0] - site.dx, at[1] - site.dz];
    return !city.over(x, z).some((b) => b.feature.height > 6) && !hidden.some((r) => inside(r, at));
  };
  const hidden = [4, 1, 5, 10, 8].map((n) => city.outline(WEST, HUB, n)).concat([city.outline(WEST, 'e947c6a2')]);
  const inside = (r: Ring, [x, z]: P): boolean => {
    let odd = false;
    for (const s of sides(r)) if (s.a[1] > z !== s.b[1] > z && x < ((s.b[0] - s.a[0]) * (z - s.a[1])) / (s.b[1] - s.a[1]) + s.a[0]) odd = !odd;
    return odd;
  };
  const top = y + GROUND + 3 * 4.2;
  const wall = inset(ring, 3.2);
  const all = sides(ring);
  const open = all.map((s) => s.length > 5 && seen(spot(s, s.length / 2, 0.6)));
  all.forEach((s, i) => {
    const w = sides(wall)[i]!;
    if (!open[i]) return void mesh.wall(s.a, s.b, y, top, PANEL);
    // The covered walk ends at a wall where the next side has none.
    for (const [step, p, q] of [[-1, s.a, w.a], [1, s.b, w.b]] as const) {
      if (open.at((i + step) % all.length)) continue;
      const end = [sides([p, q])[0]!, sides([q, p])[0]!].find((e) => (e.n[0] * s.t[0] + e.n[1] * s.t[1]) * step < 0)!;
      mesh.wall(end.a, end.b, y - 0.3, y + GROUND, PANEL);
    }
    shopWall(site, w, y, y + 3.9, y + GROUND);
    columns(site, s, 8.4, 0.55, 0.42, y, y + GROUND, PALE, (at) => !streetBy(site, at, 0.6));
  });
  mesh.floor(ring, y + GROUND, SOFFIT, [], true);
  banded(mesh, ring, y + GROUND, 3, 4.2, { glass: TEAL_NEAR, tall: 1.9, out: 0.35 });
  roof(mesh, ring, top, PANEL, { parapet: 1.6, plant: 0 });
  for (const [i, s] of all.entries()) if (open[i]) for (let f = 0; f < 4; f++) seams(details, s, y + GROUND + f * 4.2 - 0.25, y + GROUND + f * 4.2 + 1.65, 1.8, 0.95, 0.38);
}

/** The drop-off on Lorong 6: a deep roof on round columns, with a tall lit hall behind it. */
function frontDoor(site: Site): void {
  const { mesh, details } = site;
  const at = placed(WEST);
  const cover = ringAt(WEST, [[29689, 34866.8], [29689, 34851], [29709, 34851], [29709, 34866.8]]);
  const y = lowest(site, cover);
  mesh.prism(cover, y + 5, y + 6, PALE, paint('#a9aba8', 'roof'), true);
  belt(mesh, cover, y + 5.25, 0.5, 0.12, STEELWORK);
  for (const p of [at(29690.4, 34852.4), at(29690.4, 34860), at(29707.6, 34852.4), at(29707.6, 34860)]) {
    if (!streetBy(site, p, 0.6)) mesh.turned(...p, [[0.48, y - 0.2], [0.48, y + 5]], 14, PALE);
  }
  for (let e = 29692; e < 29708; e += 3) for (let n = 34853.5; n < 34866; n += 3) details.floor(circle(...at(e, n), 0.2, 8), y + 4.98, LAMP, [], true);
  const [a, b] = [at(29691.2, 34866.7), at(29700.8, 34866.7)];
  halls(site, a, b, y + 0.1, y + 4.9, { key: 'hdb-hub/front', rooms: ['lobby', 'lobby'], metal: '#8b9092', stone: '#c9c6ba', bay: 5, deep: 12 });
  const [x, z] = at(29699, 34850.8);
  lettering(details, 'HDB HUB', x, z, { nx: 0, nz: 1 }, y + 5.08, 0.8, { ...PALE, accent: 'charcoal' });
}

/** The nine-storey block between the podium and the covered walk. Its top floors step back. */
function northBlock(site: Site): void {
  const { mesh } = site;
  const at = (n0: number, n1: number, e0 = 29619, e1 = 29741): Ring => ringAt(WEST, [[e0, n0], [e1, n0], [e1, n1], [e0 - 5 * ((n1 - 34967) / 19), n1]]);
  const whole = at(34967, 34986);
  const y = lowest(site, whole);
  for (const s of sides(whole)) {
    const walk = s.length > 60 && s.n[1] < 0;
    if (!walk) {
      mesh.wall(s.a, s.b, y, y + GROUND, PANEL);
      continue;
    }
    const w = sides([spot(s, 0, -3.4), spot(s, s.length, -3.4)])[0]!;
    shopWall(site, w, y, y + 3.9, y + GROUND);
    columns(site, s, 8.4, 0.55, 0.42, y, y + GROUND, PALE, (p) => !streetBy(site, p, 0.6));
  }
  mesh.floor(whole, y + GROUND, SOFFIT, [], true);
  let h = y + GROUND;
  for (const [ring, floors] of [[whole, 4], [at(34967, 34983, 29619, 29734), 2], [at(34967, 34980, 29625, 29728), 2]] as const) {
    mesh.floor(ring, h + floors * STOREY, paint('#a9aba8', 'roof'));
    banded(mesh, ring, h, floors, STOREY, { glass: TEAL_NEAR, band: PALE, tall: 1.5, out: 0.4 });
    h += floors * STOREY;
  }
  capped(mesh, at(34968, 34979, 29640, 29715), h + 3, 0.6, 1.5);
  mesh.walls(at(34968, 34979, 29640, 29715), h, h + 3, PALE);
}

/** The square: grey stone under a flat roof of white steel, with a gallery at the first floor on three sides. */
function square(site: Site): void {
  const { mesh, details } = site;
  const at = placed(EAST);
  const [e0, e1, n0, n1] = [29744, 29811, 34936, 35006];
  const y = groundAt(site, ...at(29785, 34970));
  const [low, high] = [y + 15.4, y + 17.6];
  const v = ([x, z]: P, h: number): V3 => [x, h, z];

  // Columns that branch into four, a little in from the corners and at the middle of the long sides.
  const feet: P[] = [[29766, 34944], [29804, 34944], [29766, 34971], [29804, 34971], [29766, 34998], [29804, 34998]];
  for (const [e, n] of feet) {
    const p = at(e, n);
    if (streetBy(site, p, 0.9)) continue;
    mesh.turned(...p, [[0.95, y - 0.2], [0.95, y + 0.5], [0.62, y + 0.6], [0.55, y + 10]], 14, PALE);
    mesh.turned(...p, [[0.75, y + 10], [0.75, y + 10.4], [0, y + 10.5]], 14, STEELWORK);
    for (const [de, dn] of [[-5, -5], [5, -5], [5, 5], [-5, 5]] as const) mesh.tube([v(p, y + 10.2), v(at(e + de, n + dn), low)], 0.17, 6, STEELWORK);
  }

  // A light skin over two layers of bars.
  const [nx, ny] = [16, 17];
  const E = (i: number): number => e0 + ((e1 - e0) * i) / nx;
  const N = (j: number): number => n0 + ((n1 - n0) * j) / ny;
  const cover = ringAt(EAST, [[e0 - 1, n0 - 1], [e1 + 1, n0 - 1], [e1 + 1, n1 + 1], [e0 - 1, n1 + 1]]);
  mesh.prism(cover, high + 0.15, high + 0.75, STEELWORK, paint('#c4c7c5', 'roof'));
  mesh.floor(cover, high + 0.15, paint('#d3d4ce', 'metal'), [], true);
  for (const s of sides(cover)) slab(mesh, s, 0, s.length, low - 0.1, low + 0.15, -1.2, -0.9, STEELWORK);
  for (let i = 0; i <= nx; i++) bar(details, v(at(E(i), n0), high), v(at(E(i), n1), high), 0.07, STEELWORK);
  for (let j = 0; j <= ny; j++) bar(details, v(at(e0, N(j)), high), v(at(e1, N(j)), high), 0.07, STEELWORK);
  for (let i = 0; i < nx; i++) bar(details, v(at(E(i + 0.5), N(0.5)), low), v(at(E(i + 0.5), N(ny - 0.5)), low), 0.08, STEELWORK);
  for (let j = 0; j < ny; j++) bar(details, v(at(E(0.5), N(j + 0.5)), low), v(at(E(nx - 0.5), N(j + 0.5)), low), 0.08, STEELWORK);
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const foot = v(at(E(i + 0.5), N(j + 0.5)), low);
    for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]] as const) bar(details, foot, v(at(E(i + a), N(j + b)), high), 0.05, STEELWORK);
    if (i % 4 === 2 && j % 4 === 2) details.floor(circle(foot[0], foot[2], 0.45, 10), low - 0.12, LAMP, [], true);
    // Rooflights, two by two.
    if (i % 4 === 0 && j % 4 === 0) details.floor(ringAt(EAST, [[E(i + 0.1), N(j + 0.1)], [E(i + 0.9), N(j + 0.1)], [E(i + 0.9), N(j + 0.9)], [E(i + 0.1), N(j + 0.9)]]), high + 0.12, paint('#dfe6e6'), [], true);
  }

  // The gallery: a walk on round columns with a panelled front, on the west and north sides.
  const run: [P, P][] = [[[29744, 34957], [29744, 35003]], [[29744, 35003], [29806, 35003]], [[29764, 34940], [29806, 34940]]];
  for (const [p, q] of run) {
    const west = p[0] === q[0];
    const line = (off: number, h: number): [V3, V3] => west ? [v(at(p[0] + off, p[1]), h), v(at(q[0] + off, q[1]), h)] : [v(at(p[0], p[1] - off), h), v(at(q[0], q[1] - off), h)];
    const ring = west ? ringAt(EAST, [[p[0], p[1]], [p[0] + 4, p[1]], [p[0] + 4, q[1] - 4], [p[0], q[1] - 4]]) : ringAt(EAST, [[p[0], p[1]], [q[0], p[1]], [q[0], p[1] - 4], [p[0], p[1] - 4]]);
    mesh.prism(ring, y + 4.7, y + 5.2, PANEL, paint('#b9b5a8', 'tiles'), true);
    const front = sides(ring).find((s) => (west ? s.n[0] > 0.9 : s.n[1] > 0.9))!;
    slab(mesh, front, 0, front.length, y + 4.4, y + 6.3, -0.05, 0.25, PANEL);
    seams(details, front, y + 4.4, y + 6.3, 1.8, 0.95, 0.28);
    const rail = line(3.9, y + 6.6);
    details.tube(rail, 0.04, 5, STEEL);
    columns(site, front, 9, 0.6, 0.34, y, y + 4.7, PALE, (c) => !streetBy(site, c, 0.7));
    for (let d = 3; d < front.length; d += 4.5) details.floor(circle(...spot(front, d, -2), 0.2, 8), y + 4.68, LAMP, [], true);
  }
  // A big screen on the west gallery, as in the photos, showing nothing in particular.
  const [sx, sz] = at(29748.5, 34975);
  mesh.box(sx, sz, 0, 1, 7.6, 0.5, y + 6.9, y + 11.3, paint('#2b3138'));
  mesh.box(sx + 0.27, sz, 0, 1, 7, 0.06, y + 7.2, y + 11, paint('#5b7d94', 'plain', 'lamp'));
  for (const d of [-3, 3]) mesh.box(sx - 0.1, sz + d, 1, 0, 0.3, 0.3, y + 5.2, y + 6.9, STEELWORK);
}

/** The steel bridge from the first floor of the interchange to the hub, over the bus park. */
function bridge(site: Site): void {
  const { mesh, details } = site;
  const at = placed(WEST);
  const [a, b]: [P, P] = [at(29588.5, 34882), at(29650.5, 34896)];
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [ux, uz] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
  const m = along(a, b, 0.5);
  const y = groundAt(site, ...m);
  const [deck, top] = [y + 6, y + 9.8];
  mesh.box(...m, ux, uz, long, 5, deck - 0.5, deck, STEELWORK, paint('#a7a49b'), true);
  mesh.box(...m, ux, uz, long, 5.8, top, top + 0.35, PALE, paint('#a9aba8', 'roof'), true);
  const n = 14;
  for (const side of [-2.4, 2.4]) {
    const v = (t: number, h: number): V3 => [a[0] + ux * long * t - uz * side, h, a[1] + uz * long * t + ux * side];
    mesh.tube([v(0, deck + 0.1), v(1, deck + 0.1)], 0.28, 4, STEELWORK);
    mesh.tube([v(0, top - 0.15), v(1, top - 0.15)], 0.28, 4, STEELWORK);
    for (let i = 0; i < n; i++) {
      mesh.tube([v(i / n, deck + 0.1), v((i + 0.5) / n, top - 0.15)], 0.19, 4, STEELWORK);
      mesh.tube([v((i + 0.5) / n, top - 0.15), v((i + 1) / n, deck + 0.1)], 0.19, 4, STEELWORK);
    }
    for (const h of [0.4, 0.75, 1.1]) details.tube([v(0, deck + h), v(1, deck + h)], 0.03, 4, STEEL);
  }
  const pier = along(a, b, 0.52);
  if (!streetBy(site, pier, 1)) {
    mesh.box(...pier, ux, uz, 1.1, 1.5, y - 0.2, deck - 1.2, PALE);
    mesh.box(...pier, ux, uz, 1.3, 5, deck - 1.2, deck - 0.5, PALE, PALE, true);
  }
}

const HIDE = { hide: true, why: 'Modelled by hand in hdb-hub.ts' } as const;

const BOX = { hide: true, why: 'A small box of unknown use in the middle of the covered square, which photos show open' } as const;

export default {
  models: [
    { name: 'HDB Hub towers', tile: WEST, build: towers },
    { name: 'HDB Hub podium', tile: WEST, build: podium },
    { name: 'HDB Hub front door', tile: WEST, build: frontDoor },
    { name: 'HDB Hub north block', tile: WEST, build: northBlock },
    { name: 'HDB Hub bridge', tile: WEST, build: bridge },
    { name: 'HDB Hub square', tile: EAST, build: square },
  ],
  corrections: { [HUB]: HIDE, ed0342d9: HIDE, a1daf4d1: HIDE, e947c6a2: HIDE, '69e42412': HIDE, '0eec5c05': BOX, '4124e1b4': BOX },
} satisfies Landmark;
