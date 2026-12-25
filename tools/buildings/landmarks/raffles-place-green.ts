/** The lawn at Raffles Place: two station entrances with square pillars, a low hipped roof and ornate gables. */
import { lettering } from '../../hdb/kit.ts';
import type { Site } from '../generic.ts';
import { inset, orient, type P, type Ring } from '../shape.ts';
import type { V3 } from '../mesh.ts';
import { ROOF, belt, lowest, post, sides, spot, type Side } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { DARK, LEAVES, along, ball, mast, paint } from './kit.ts';

const PLASTER = paint('#d3d1c5');
const TRIM = paint('#c2c0b3');
const GLASS = paint('#7f979c', 'curtain', 'charcoal', 8);
const SLATES = paint('#968c7e', 'tiles');
const SIGN = paint('#2f4a44');
/** Heights above the ground. */
const EAVES = 5.4;

/** The outline of half a gable, from its middle outwards: share of its half width, and height over the beam. */
const CREST: P[] = [[0, 3.9], [0.07, 3.5], [0.17, 3.1], [0.29, 2.85], [0.39, 2.75], [0.39, 1.95], [0.5, 1.6], [0.66, 1.25], [0.84, 1.05], [1, 1], [1, 0]];

/** A shaped gable standing on the beam, `half` metres to either side of `middle`. */
function gable(site: Site, s: Side, middle: number, half: number, y: number): void {
  const { mesh, details } = site;
  const v = (l: number, h: number, out: number): V3 => {
    const [x, z] = spot(s, middle + l, out);
    return [x, y + EAVES + h, z];
  };
  const edge = [...CREST.map(([k, h]): P => [-k * half, h]).reverse(), ...CREST.slice(1).map(([k, h]): P => [k * half, h])];
  const [front, back] = [0.3, -0.25];
  for (let i = 0; i + 1 < edge.length; i++) {
    const [[a, ha], [b, hb]] = [edge[i]!, edge[i + 1]!];
    if (b - a > 0.001) {
      mesh.quad(v(a, 0, front), v(b, 0, front), v(b, hb, front), v(a, ha, front), PLASTER);
      mesh.quad(v(b, 0, back), v(a, 0, back), v(a, ha, back), v(b, hb, back), PLASTER);
    }
    mesh.quad(v(a, ha, front), v(b, hb, front), v(b, hb, back), v(a, ha, back), TRIM);
    // A moulding follows the edge.
    details.tube([v(a, ha, front), v(b, hb, front)], 0.09, 4, TRIM);
  }
  const block = (l0: number, l1: number, h0: number, h1: number, out: number): void => {
    const [x, z] = spot(s, middle + (l0 + l1) / 2, front + out / 2);
    details.box(x, z, s.t[0], s.t[1], l1 - l0, out, y + EAVES + h0, y + EAVES + h1, TRIM, TRIM, true);
  };
  // Panels between ribs, with small keystones, like carved plaster.
  const inner = half * 0.36;
  for (let k = -3; k <= 3; k++) block((inner * k) / 3 - 0.06, (inner * k) / 3 + 0.06, 0.15, 2.65, 0.09);
  for (const h of [0.95, 1.8, 2.55]) block(-inner, inner, h, h + 0.12, 0.12);
  for (let k = -2.5; k <= 2.5; k++) for (const h of [0.45, 1.3, 2.1]) block((inner * k) / 3 - 0.15, (inner * k) / 3 + 0.15, h, h + 0.22, 0.07);
  for (const side of [-1, 1]) block(Math.min(side * half * 0.47, side * half * 0.93), Math.max(side * half * 0.47, side * half * 0.93), 0.3, 0.75, 0.07);
  // Urns on the shoulders and a spike on top.
  for (const k of [-1, -0.39, 0.39, 1]) {
    const h = y + EAVES + (Math.abs(k) === 1 ? 1 : 2.75);
    const [x, z] = spot(s, middle + k * (half - 0.15), 0.03);
    mesh.turned(x, z, [[0.24, h - 1], [0.24, h + 0.15], [0.12, h + 0.25], [0.21, h + 0.5], [0.07, h + 0.75], [0, h + 1]], 7, TRIM);
  }
  const [x, z] = spot(s, middle, 0.03);
  mast(mesh, x, z, y + EAVES + 3.8, 1.7, 0.07, TRIM);
}

/** A row of square pillars with glass across the top. The ends are open; the long sides have a low wall between pillars. */
function pillars(site: Site, s: Side, y: number, gaps: number[], closed: boolean): void {
  const { mesh, details } = site;
  const total = gaps.reduce((a, b) => a + b, 0);
  let l = 0;
  const places = [0, ...gaps.map((g) => (l += (g / total) * s.length))];
  places.forEach((at, i) => {
    const [x, z] = spot(s, Math.min(s.length - 0.4, Math.max(0.4, at)), -0.35);
    mesh.box(x, z, s.t[0], s.t[1], 0.95, 0.95, y, y + 1.1, PLASTER);
    mesh.box(x, z, s.t[0], s.t[1], 0.72, 0.72, y + 1.1, y + EAVES - 0.7, PLASTER);
    mesh.box(x, z, s.t[0], s.t[1], 0.92, 0.92, y + EAVES - 0.95, y + EAVES - 0.7, TRIM, TRIM, true);
    const next = places[i + 1];
    if (next === undefined) return;
    const [a, b] = [spot(s, at, -0.35), spot(s, next, -0.35)];
    mesh.wall(a, b, y + 3.7, y + EAVES - 0.6, GLASS);
    mesh.wall(b, a, y + 3.7, y + EAVES - 0.6, GLASS);
    if (!closed) return;
    const [mx, mz] = along(a, b, 0.5);
    mesh.box(mx, mz, s.t[0], s.t[1], next - at, 0.3, y, y + 0.75, TRIM);
    for (const h of [1, 1.25]) details.tube([[a[0], y + h, a[1]], [b[0], y + h, b[1]]], 0.035, 4, DARK);
  });
}

/**
 * Stairs between two escalators, going down behind the doorway. The ground cannot be
 * cut open, so the treads lie flat, closer together and darker with depth, while the
 * handrails sink into the floor.
 */
function descent(site: Site, s: Side, y: number): void {
  const { mesh, details } = site;
  const mid = s.length / 2;
  const [near, far] = [2.6, 8.4];
  const v = (l: number, back: number, h: number): V3 => {
    const [x, z] = spot(s, l, -back);
    return [x, y + h, z];
  };
  const treads = 14;
  const depth = (i: number): number => near + (far - near) * (1 - (1 - i / treads) ** 1.5);
  for (const [l0, l1, steel] of [[-2.6, -1.3, true], [-1.1, 1.1, false], [1.3, 2.6, true]] as const) {
    for (let i = 0; i < treads; i++) {
      const light = 1 - i / (treads - 1);
      const [a, b] = [depth(i), depth(i + 1)];
      const nose = a + (b - a) * 0.22;
      const shade = (from: number[], k: number): string => `#${from.map((c) => Math.round(c * (0.12 + 0.88 * light) * k).toString(16).padStart(2, '0')).join('')}`;
      const tone = steel ? [148, 154, 156] : [176, 168, 152];
      const edge = steel ? [214, 178, 62] : [226, 220, 204];
      details.quad(v(mid + l0, a, 0.13), v(mid + l1, a, 0.13), v(mid + l1, nose, 0.13), v(mid + l0, nose, 0.13), paint(shade(edge, 1)));
      details.quad(v(mid + l0, nose, 0.13), v(mid + l1, nose, 0.13), v(mid + l1, b, 0.13), v(mid + l0, b, 0.13), paint(shade(tone, 0.8)));
    }
  }
  for (const l of [-2.7, -1.2, 1.2, 2.7]) {
    const [a, b, c, d] = [v(mid + l, near - 0.3, 0.1), v(mid + l, far - 0.6, 0.1), v(mid + l, near + 0.5, 1.05), v(mid + l, near - 0.3, 1.05)];
    const glass = paint('#7f8f94', 'metal');
    mesh.quad(a, b, c, d, glass);
    mesh.quad(b, a, d, c, glass);
    details.tube([v(mid + l, near - 0.35, 0.95), v(mid + l, near - 0.2, 1.08), v(mid + l, near + 0.5, 1.08), v(mid + l, far - 0.6, 0.14)], 0.07, 6, DARK);
  }
  // Steel posts at the top keep trolleys, and bikes, off the stairs.
  for (const l of [-1.95, -0.6, 0, 0.6, 1.95]) {
    const [x, z] = spot(s, mid + l, -near + 0.45);
    post(site, x, z, y, 0.07, paint('#b9bfc0', 'metal'));
  }
  // A lit sign hangs over the way down.
  const board = paint('#2f4a44');
  const [bx, bz] = spot(s, mid, -near - 0.6);
  mesh.box(bx, bz, s.t[0], s.t[1], 3.6, 0.16, y + 3, y + 3.55, board, board, true);
  const [tx, tz] = spot(s, mid, -near - 0.5);
  lettering(details, 'To trains', tx, tz, { nx: s.n[0], nz: s.n[1] }, y + 3.08, 0.38, board);
}

function pavilion(site: Site, corners: P[]): void {
  const { mesh, details } = site;
  const ring: Ring = orient(corners);
  const y = lowest(site, ring);
  mesh.floor(inset(ring, -1.2), y + 0.1, paint('#b9b2a2', 'roof'));
  const all = sides(ring);
  const first = all[0]!.length < all[1]!.length ? 0 : 1;
  const ends = [all[first]!, all[first + 2]!];
  const flanks = [all[(first + 1) % 4]!, all[(first + 3) % 4]!];
  for (const s of ends) pillars(site, s, y, [2.4, 5.6, 2.4], false);
  for (const s of flanks) pillars(site, s, y, [2.6, 3, 3, 3.6, 3, 3, 2.6], true);
  // The beam, the cornice, and a low hipped roof.
  mesh.walls(ring, y + EAVES - 0.7, y + EAVES, PLASTER);
  mesh.floor(ring, y + EAVES - 0.7, ROOF, [], true);
  belt(mesh, ring, y + EAVES - 0.2, 0.3, 0.55, TRIM);
  const v = ([x, z]: P, h: number): V3 => [x, y + EAVES + h, z];
  const [r0, r1] = ends.map((s) => spot(s, s.length / 2, -s.length / 2)) as [P, P];
  ends.forEach((s, i) => {
    const peak = i ? r1 : r0;
    mesh.panel(v(s.a, 0.1), v(s.b, 0.1), v(peak, 2.5), v(peak, 2.5), SLATES);
  });
  flanks.forEach((s, i) => {
    const [near, far] = i ? [r1, r0] : [r0, r1];
    mesh.panel(v(s.a, 0.1), v(s.b, 0.1), v(far, 2.5), v(near, 2.5), SLATES);
  });
  for (const s of ends) {
    gable(site, s, s.length / 2, s.length / 2 + 0.2, y);
    descent(site, s, y);
    const [bx, bz] = spot(s, s.length / 2, 0.02);
    mesh.box(bx, bz, s.t[0], s.t[1], 4.6, 0.16, y + 3.75, y + 4.45, SIGN, SIGN, true);
    const [lx, lz] = spot(s, s.length / 2, 0.12);
    lettering(details, 'Raffles Place', lx, lz, { nx: s.n[0], nz: s.n[1] }, y + 3.86, 0.48, SIGN, 4.2);
  }
  // A clipped hedge in a low stone kerb runs along each side, with rounded bushes at its ends.
  const { blockers } = site;
  const kerb = paint('#a8a49a');
  for (const s of flanks) {
    const [hx, hz] = spot(s, s.length / 2, 1.75);
    const long = s.length - 4;
    mesh.box(hx, hz, s.t[0], s.t[1], long + 0.5, 1.5, y - 0.2, y + 0.18, kerb);
    mesh.box(hx, hz, s.t[0], s.t[1], long, 0.9, y + 0.18, y + 0.85, LEAVES);
    for (let l = 2.6; l < s.length - 2.4; l += 1.5) {
      // Looser shrubs in front, so that the edge isn't ruled.
      const [x, z] = spot(s, l, 2.2);
      ball(details, [x, y + 0.32, z], [0.6, 0.38, 0.42], LEAVES, Math.round(l * 7), 5);
    }
    for (const l of [2, s.length - 2]) {
      const [x, z] = spot(s, l, 1.75);
      ball(mesh, [x, y + 0.85, z], [0.95, 0.85, 0.95], LEAVES, Math.round(l), 7);
      blockers.circles.push([x, z, 0.75, y - 0.5, y + 1.6]);
    }
  }
  for (const s of flanks) gable(site, s, s.length / 2, s.length * 0.27, y);
}

const HIDE = { hide: true, why: 'A Raffles Place station entrance, modelled by hand' };
export default {
  models: [
    { name: 'Raffles Place station, south entrance', tile: '117_115', build: (site) => pavilion(site, [[73, 86], [61, 86], [60, 108], [71.6, 109]]) },
    { name: 'Raffles Place station, north entrance', tile: '117_115', build: (site) => pavilion(site, [[79, 18], [67, 17], [65.6, 39], [77, 40]]) },
  ],
  corrections: { c7a1ed97: HIDE, '542df3c3': HIDE },
} satisfies Landmark;
