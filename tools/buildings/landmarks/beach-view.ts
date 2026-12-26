/**
 * The hotels beside Beach View on Sentosa: the long white one from colonial days, with verandas on
 * three floors, a small tower and a porch over its drive, and what stands around it: clipped hedges,
 * a lawn on a mound, a carport and the orange screen of the hotel behind. The front follows street
 * photos. Guessed: the back and the ends, and the exact places of the hedges.
 */
import type { Site } from '../generic.ts';
import type { V3 } from '../mesh.ts';
import { inset, orient, type P, type Ring } from '../shape.ts';
import { lowest, sides, spot, type Side } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { groundAt, mix, paint, steps } from './kit.ts';
import { patch, slab, streetBy } from './marina-kit.ts';
import { DEEP, GREEN, WINE, bush } from './sentosa-gateway-beds.ts';
import { hipRoof } from './sentosa-kit.ts';
import { dice } from '../../shopfronts/kit.ts';

const TILE = '103_102';
const WHITE = paint('#e4e4df');
const GLASS = paint('#4f5f64');
const SHADE = paint('#4a4c4b');
const SHUTTER = paint('#c4c6c1', 'louvred');
const STONE = paint('#9b9d9c', 'roof');

/** Main block, from the south-west end of the front. */
const BLOCK: Ring = orient([[56.22, 172.12], [140.92, 128.14], [151.1, 147.5], [66.4, 191.47]]);
/** Floor heights. */
const [FIRST, SECOND, TOP] = [3.9, 8, 10.9];

/** A pair of tall windows with shutters folded back. */
function windows(site: Site, s: Side, at: number, y0: number, y1: number): void {
  for (const u of [-0.95, 0.95]) {
    patch(site.mesh, s, at + u - 0.38, at + u + 0.38, y0, y1, 0.04, GLASS);
    for (const v of [-0.62, 0.62]) slab(site.details, s, at + u + v - 0.22, at + u + v + 0.22, y0, y1, 0, 0.09, SHUTTER);
  }
}

/** Posts of stone below a rail. */
function balusters(site: Site, s: Side, from: number, to: number, y: number): void {
  slab(site.mesh, s, from, to, y + 0.72, y + 0.86, -0.04, 0.16, WHITE);
  const n = Math.round((to - from) / 0.34);
  for (let i = 0; i < n; i++) slab(site.details, s, mix(from, to, (i + 0.28) / n), mix(from, to, (i + 0.72) / n), y, y + 0.72, 0, 0.12, WHITE);
}

/** A bay of the veranda: an open ground floor, a wide window with cut corners, and a deep gallery below the eaves. */
function bay(site: Site, s: Side, from: number, to: number, y: number): void {
  const { mesh, details } = site;
  const v = (u: number, up: number, out = 0.04): V3 => { const [x, z] = spot(s, u, out); return [x, y + up, z]; };
  patch(mesh, s, from + 0.45, to - 0.45, y + 0.02, y + 3.1, 0.04, SHADE);
  const [l, r, low, high] = [from + 0.42, to - 0.42, FIRST + 0.5, SECOND - 0.55];
  patch(mesh, s, l, r, y + low, y + high - 0.7, 0.04, GLASS);
  mesh.panel(v(l, high - 0.7), v(r, high - 0.7), v(r - 0.7, high), v(l + 0.7, high), GLASS);
  balusters(site, s, l, r, y + FIRST + 0.5);
  // The gallery is dark, with posts, brackets, and crosses in its rail.
  patch(mesh, s, from, to, y + SECOND + 1.02, y + TOP - 0.25, 0.04, GLASS);
  slab(mesh, s, from, to, y + SECOND + 0.86, y + SECOND + 1, 0, 0.16, WHITE);
  const n = 2;
  for (let i = 0; i < n; i++) {
    const [a, b] = [mix(from, to, i / n), mix(from, to, (i + 1) / n)];
    slab(mesh, s, a - 0.13, a + 0.13, y + SECOND + 0.2, y + TOP, 0, 0.24, WHITE);
    mesh.tube([v(a, TOP - 0.8, 0.2), v(a, TOP - 0.1, 1.15)], 0.09, 4, WHITE);
    for (const k of [0, 1, 2]) {
      const [p, q] = [mix(a, b, k / 3), mix(a, b, (k + 1) / 3)];
      details.tube([v(p, SECOND + 0.26, 0.1), v(q, SECOND + 0.84, 0.1)], 0.045, 4, SHUTTER);
      details.tube([v(p, SECOND + 0.84, 0.1), v(q, SECOND + 0.26, 0.1)], 0.045, 4, SHUTTER);
    }
  }
}

function plain(site: Site, s: Side, from: number, to: number, y: number): void {
  const n = Math.max(1, Math.round((to - from) / 4.4));
  for (let i = 0; i < n; i++) {
    const at = mix(from, to, (i + 0.5) / n);
    windows(site, s, at, y + 1, y + 2.6);
    windows(site, s, at, y + FIRST + 0.9, y + FIRST + 3);
    windows(site, s, at, y + SECOND + 0.9, y + SECOND + 2.3);
  }
}

function veranda(site: Site): void {
  const { mesh } = site;
  const y = lowest(site, BLOCK);
  mesh.walls(BLOCK, y - 0.3, y + TOP, WHITE);
  for (const s of sides(BLOCK)) {
    if (s.length < 30) { plain(site, s, 0.6, s.length - 0.6, y); continue; }
    // Six bays on each side of the middle, between plain ends.
    const middle = s.length / 2;
    for (const side of [-1, 1]) {
      const [near, far] = [middle + side * 10, middle + side * 40.5];
      for (let i = 0; i < 6; i++) {
        const [a, b] = [mix(near, far, i / 6), mix(near, far, (i + 1) / 6)];
        bay(site, s, Math.min(a, b), Math.max(a, b), y);
      }
      plain(site, s, ...([middle + side * 40.8, middle + side * (s.length / 2 - 0.3)].sort((a, b) => a - b) as [number, number]), y);
      plain(site, s, ...([middle + side * 5.2, middle + side * 9.6].sort((a, b) => a - b) as [number, number]), y);
    }
    patch(mesh, s, middle - 3.6, middle + 3.6, y, y + 3.4, 0.05, GLASS);
    for (const h of [FIRST - 0.1, SECOND]) slab(mesh, s, 0, s.length, y + h, y + h + 0.2, 0, 0.14, WHITE);
  }
  const front = sides(BLOCK).filter((s) => s.length > 30).sort((a, b) => a.n[1] - b.n[1])[0]!;
  // Two roofs with the tower between them.
  const deep = Math.min(...sides(BLOCK).map((s) => s.length));
  for (const [a, b] of [[0, front.length / 2 - 3.6], [front.length / 2 + 3.6, front.length]] as const) {
    hipRoof(mesh, orient([spot(front, a), spot(front, b), spot(front, b, -deep), spot(front, a, -deep)]), y + TOP, 0.36, 1.35);
  }
  const tower = (half: number): Ring => orient([[-half, -1.5], [half, -1.5], [half, -1.5 - 2 * half], [-half, -1.5 - 2 * half]].map(([u, o]): P => spot(front, front.length / 2 + u!, o! + half - 3.6)));
  mesh.prism(tower(3.6), y + TOP - 0.3, y + 13.6, WHITE);
  mesh.prism(tower(3.9), y + 13.6, y + 13.9, WHITE, WHITE, true);
  mesh.prism(tower(2.6), y + 13.9, y + 17, WHITE);
  for (const s of sides(tower(2.6))) windows(site, s, s.length / 2, y + 14.7, y + 16.1);
  hipRoof(mesh, tower(2.6), y + 17, 0.85, 0.7);
  porch(site, front, y);
}

/** The porch over the drive: a white flat roof with a balustrade, high enough for a coach. */
function porch(site: Site, front: Side, y: number): void {
  const { mesh, blockers } = site;
  const middle = front.length / 2 + 1.5;
  const [half, long] = [5.6, 16.5];
  const [low, high] = [y + 4.9, y + 6.2];
  const ring = orient([spot(front, middle - half, 0), spot(front, middle + half, 0), spot(front, middle + half, long), spot(front, middle - half, long)]);
  mesh.prism(ring, low, high, WHITE, STONE, true);
  mesh.prism(inset(ring, -0.35), high - 0.2, high + 0.05, WHITE, STONE, true);
  for (const s of sides(ring)) balusters(site, s, 0.2, s.length - 0.2, high + 0.05);
  for (const o of [1, long / 2, long - 0.7]) for (const u of [-1, 1]) {
    const [x, z] = spot(front, middle + u * (half - 0.7), o);
    if (streetBy(site, [x, z], 0.7)) continue;
    mesh.box(x, z, front.t[0], front.t[1], 0.95, 0.95, y - 0.2, low, WHITE);
    blockers.circles.push([x, z, 0.65, y - 0.5, low]);
  }
}

/** A clipped hedge along a line, left out where a road or path goes through. */
function hedge(site: Site, a: P, b: P, deep: number, high: number, key: number, base = 0): void {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const t: P = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  const n = Math.max(1, Math.round(l / 3.2));
  for (let i = 0; i < n; i++) {
    const [x, z] = [mix(a[0], b[0], (i + 0.5) / n), mix(a[1], b[1], (i + 0.5) / n)];
    if ([-0.5, 0, 0.5].some((k) => streetBy(site, [x + (t[0] * k * l) / n, z + (t[1] * k * l) / n], deep / 2 + 0.25))) continue;
    bush(site, x, z, groundAt(site, x, z) + base, t, l / n + 0.05, deep, high, 5, (i + key) % 3 ? GREEN : DEEP);
  }
}

function garden(site: Site): void {
  const { mesh } = site;
  const front = sides(BLOCK).filter((s) => s.length > 30).sort((a, b) => a.n[1] - b.n[1])[0]!;
  const at = (u: number, o: number): P => spot(front, u, o);
  const m = front.length / 2 + 1.5;
  // Two rows of hedge before each wing, the one behind higher, and a bank of grass down to the footpath.
  for (const [a, b] of [[2, m - 13], [m + 13, front.length - 3]] as const) {
    hedge(site, at(a, 5), at(b, 5), 1.6, 2, 0);
    hedge(site, at(a, 7.2), at(b, 7.2), 2, 1.45, 1);
    bank(site, at, a, b);
  }
  // The lawn inside the loop of the drive rises to a low hedge.
  const [middle, back] = [m - 0.3, 23.2];
  const y = groundAt(site, ...at(middle, back));
  const size = [1.2, 1, 0.85, 0.7, 0.55].find((k) => circle(k).every((p) => !streetBy(site, p, 0.15)));
  if (size === undefined) return;
  const rim = circle(size);
  const top = rim.map(([x, z]): P => { const c = at(middle, back - 1); return [mix(x, c[0], 0.6), mix(z, c[1], 0.6)]; });
  mesh.loft(rim, y - 0.05, top, y + 0.9, GRASS);
  mesh.floor(top, y + 0.9, GRASS);
  site.blockers.rings.push({ points: rim, bottom: y - 0.5, top: y + 1 });
  hedge(site, at(middle - 2.6, back - 1.3), at(middle + 2.6, back - 1.3), 1, 0.55, 2, 0.85);

  function circle(k: number): Ring {
    return orient(steps(20).slice(0, -1).map((c): P => at(middle + Math.cos(c * Math.PI * 2) * 6.4 * k, back + Math.sin(c * Math.PI * 2) * 4.4 * k)));
  }
}

const GRASS = paint('#5d6f33', 'planting', 'moss');

function bank(site: Site, at: (u: number, o: number) => P, from: number, to: number): void {
  const { mesh } = site;
  const crest = 8.3;
  const n = Math.round((to - from) / 2);
  const feet = steps(n).map((k) => {
    const u = mix(from, to, k);
    let o = crest;
    while (o < 30 && !streetBy(site, at(u, o + 0.5), 0.3)) o += 0.5;
    return { u, o };
  });
  const high = ({ o }: { o: number }): number => Math.min(1.1, (o - crest) * 0.2);
  for (let i = 0; i < n; i++) {
    const [p, q] = [feet[i]!, feet[i + 1]!];
    if (p.o < crest + 1 || q.o < crest + 1) continue;
    const v = (f: { u: number; o: number }, t: number): V3 => {
      const [x, z] = at(f.u, mix(crest - 1.5, f.o, t));
      return [x, groundAt(site, x, z) + 0.04 + high(f) * Math.cos((t * Math.PI) / 2), z];
    };
    for (const [a, b] of [[0, 0.35], [0.35, 0.7], [0.7, 1]] as const) mesh.quad(v(p, b), v(q, b), v(q, a), v(p, a), GRASS);
  }
}

/** Low walls in steps with plants on each, at the corner of the drive. */
function terraces(site: Site): void {
  const { mesh } = site;
  const ring = orient([[41.5, 212.5], [50, 208.5], [54, 217], [45.5, 221]]);
  const y = lowest(site, ring);
  const beige = paint('#c9bb9f');
  [0, 1.5, 3].forEach((back, i) => {
    const r = inset(ring, back);
    const top = y + 1.3 + i * 0.95;
    mesh.prism(r, y - 0.2, top, beige, paint('#6a5a45', 'roof'));
    for (const s of sides(r)) {
      const n = Math.max(1, Math.round((s.length - 1) / 2));
      for (let k = 0; k < n; k++) {
        const [x, z] = spot(s, 0.5 + ((k + 0.5) * (s.length - 1)) / n, -0.75);
        bush(site, x, z, top - 0.05, s.t, (s.length - 1) / n, 1.1, 0.7 + ((k + i) % 3) * 0.2, 2.5, (k + i) % 4 === 1 ? WINE : (k + i) % 2 ? GREEN : DEEP);
      }
    }
  });
}

const ORANGE = paint('#c98434');
const HOLE = paint('#54321a');

/** The orange screen on the hotel behind, with small square holes, and the carport in front of its end. */
function screen(site: Site): void {
  const { mesh, details, blockers } = site;
  const ring = orient([[97.19, 194.34], [78.71, 203.92], [84, 214], [102.5, 204.4]]);
  const y = lowest(site, ring);
  const s = sides(ring).filter((k) => k.length > 18).sort((a, b) => a.n[1] - b.n[1])[0]!;
  slab(mesh, s, 0.2, s.length - 0.2, y + 5, y + 18.6, 0.02, 0.5, ORANGE);
  const roll = dice('orange');
  let k = 0;
  for (let i = 0; i < 26; i++) for (let j = 0; j < 17; j++) {
    if (roll(k++) > 0.34) continue;
    const u = 0.5 + ((s.length - 1) * i) / 26;
    patch(details, s, u, u + 0.42, y + 5.4 + j * 0.76, y + 5.82 + j * 0.76, 0.52, HOLE);
  }
  // Pale posts carry a thin roof that slopes up to the road.
  const [a, b]: [P, P] = [[49, 209], [61, 229.5]];
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const t: P = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  const p = (u: number, v: number, up: number): V3 => [a[0] + t[0] * u + t[1] * v, y + up, a[1] + t[1] * u - t[0] * v];
  const pale = paint('#c9ccca', 'metal');
  mesh.quad(p(0, -5, 3.6), p(l, -5, 3.6), p(l, 0, 3), p(0, 0, 3), pale, [0, 0, 6, 1]);
  mesh.quad(p(0, 0, 2.88), p(l, 0, 2.88), p(l, -5, 3.48), p(0, -5, 3.48), pale, [0, 0, 6, 1]);
  mesh.quad(p(0, 0, 3), p(l, 0, 3), p(l, -5, 3.6), p(0, -5, 3.6), pale, [0, 0, 6, 1]);
  for (const u of steps(4).map((c) => 0.5 + c * (l - 1))) for (const v of [-0.4, -4.4]) {
    const [x, , z] = p(u, v, 0);
    if (streetBy(site, [x, z], 0.5)) continue;
    mesh.tube([[x, y - 0.2, z], [x, y + 3 - v * 0.1, z]], 0.09, 6, pale);
    blockers.circles.push([x, z, 0.12, y - 0.5, y + 3]);
  }
}

export default {
  models: [
    { name: 'Beach View: white hotel with verandas', tile: TILE, build: veranda },
    { name: 'Beach View: garden of the white hotel', tile: TILE, build: garden },
    { name: 'Beach View: orange screen and carport', tile: TILE, build: screen },
    { name: 'Beach View: planted terraces', tile: TILE, build: terraces },
  ],
  corrections: { '51ec0bc1': { hide: true, why: 'Planted terraces in photos, modelled by hand in beach-view.ts' } },
} satisfies Landmark;
