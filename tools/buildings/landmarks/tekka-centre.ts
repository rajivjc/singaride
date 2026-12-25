/**
 * Tekka Centre, the market and food centre between Buffalo Road and Bukit Timah Road. Its outline is
 * HDB's. The main entrance, its colours and the covered walk in front are judged from photos of 2025.
 * The other sides and the layout inside are guessed: food in front, the wet market behind it, and
 * shops with vegetable racks along Buffalo Road. The stalls come from tools/hawker.
 */
import { bulbs, corner, evenly, fans, posts, tables, tubes, wash } from '../../hawker/fittings.ts';
import { take, type Hall } from '../../hawker/hall.ts';
import { marketRow } from '../../hawker/market.ts';
import { spine } from '../../hawker/stall.ts';
import { lettering, sidesOf, streetClear, type Side } from '../../hdb/kit.ts';
import { shop } from '../../shopfronts/kit.ts';
import { Frame, art } from '../../shopfronts/mesh.ts';
import { smallCell } from '../../../src/modules/shopfronts/atlas.ts';
import { Place } from '../chinese.ts';
import type { Site } from '../generic.ts';
import type { Mesh, Paint, V3 } from '../mesh.ts';
import { circle, orient, type P, type Ring } from '../shape.ts';
import type { Landmark } from './index.ts';
import { paint } from './kit.ts';
import { PUSAT_TEKKA, TEKKA_CENTRE, TEKKA_CHINESE, TEKKA_TAMIL, raised } from './little-india/tekka-letters.ts';

const LILAC = paint('#a294b0');
const PURPLE = paint('#6e5a76');
const YELLOW = paint('#c8b47c');
const GREEN = paint('#6b8552');
const ORANGE = paint('#ab6c4c');
const CREAM = paint('#d3cbb4');
const GREY = paint('#aaa7a2');
const PALE = paint('#cbc8d4');
const SLAT = paint('#3f3532');
const BEHIND = paint('#28242a');
const UNDER = paint('#ced5dc');
const ROOF = paint('#7f8388', 'metal');
const DASHES = [paint('#cf8a3c'), paint('#c9b558'), paint('#cc7a62'), paint('#6f9a4c'), paint('#d09a48'), paint('#c46c78')];

/** Heights above the floor: the ceiling, the floor above it, the roof and the top of the wall round it. */
const [CEILING, FIRST, TOP, WALL] = [4.4, 4.95, 9.6, 10.5];

/** Metres from the middle: u runs south-east along Buffalo Road, v towards Bukit Timah Road. */
const OUTLINE: Ring = [
  [-86.4, -48.4], [-14.7, -48.5], [-14.6, -20], [19.1, -20.1], [19.1, -31.6], [31.9, -31.7], [33.6, -15.6], [51.2, -17.6], [52.5, 2.8], [45.1, 3.6],
  [45.5, 7.4], [33.6, 13.8], [30.7, 11.4], [24.8, 18.4], [26.8, 20.1], [23.6, 23.4], [30.5, 29.1], [27.8, 32.2], [25.9, 30.6], [22.6, 34.6], [19, 34.5],
  [19, 40], [-26, 40], [-26, 28], [-41, 28], [-36.3, 20.1], [-38.3, 17.6], [-38.7, 13.1], [-37.3, 13.1], [-37.3, -4], [-63.9, -3.8],
  [-76.3, 11.1], [-82.8, 13.1], [-87.6, 9.1], [-92.4, 3], [-89.7, -0.2], [-95.2, -5.1], [-100.5, -9.2], [-95.3, -13.2], [-90.4, -18.7], [-90, -24.3],
  [-97, -29.8], [-95.2, -32.1], [-88.1, -36.4], [-90, -40], [-86.4, -41.5],
];

/** Short stripes scattered over a wall, as the painters left them. */
function dashes({ details }: Site, face: Place, u0: number, u1: number, h0: number, h1: number, seed: number, v = 0.03): void {
  const n = Math.round(((u1 - u0) * (h1 - h0)) / 9);
  for (let i = 0; i < n; i++) {
    const u = u0 + 0.9 + (((i * 0.618 + seed * 0.37) % 1) * (u1 - u0 - 1.8));
    const h = h0 + 0.3 + (((i * 0.7549 + seed * 0.21) % 1) * (h1 - h0 - 0.6));
    const half = 0.55 + ((i * 5 + seed) % 3) * 0.22;
    face.patch(details, u - half, u + half, h, h + 0.2, v, DASHES[(i * 5 + seed) % DASHES.length]!);
  }
}

/** Dark boards with gaps, standing off a darker wall. */
function slats(site: Site, face: Place, u0: number, u1: number, h0: number, h1: number, out = 0.3, step = 0.36): void {
  face.patch(site.mesh, u0, u1, h0, h1, 0.03, BEHIND);
  for (let h = h0 + 0.05; h < h1 - 0.1; h += step) face.box(site.details, (u0 + u1) / 2, out - 0.05, u1 - u0 + 0.1, 0.1, h, h + 0.15, SLAT, SLAT, true);
  for (const u of evenly(u0 + 0.1, u1 - 0.1, 2.4)) face.box(site.details, u, out / 2, 0.08, out, h0, h1, SLAT);
}

const faceOf = (s: Side, y: number): Place => new Place((s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2, y, s.nz, -s.nx);

/** The upper floor all round: painted bays, screens of dark boards, and a wall round the roof. */
function upstairs(site: Site, at: Place, ring: Ring): void {
  const { mesh, details } = site;
  mesh.floor(ring, at.y + CEILING, UNDER, [], true);
  mesh.floor(ring, at.y + TOP, { facade: 'roof', colour: '#9a988f' });
  sidesOf(ring).forEach((s, i) => {
    const face = faceOf(s, at.y);
    const half = s.length / 2;
    const buffalo = s.nx * at.uz - s.nz * at.ux > 0.9;
    const body = buffalo ? CREAM : i % 2 ? PALE : LILAC;
    mesh.wall(s.a, s.b, at.y + CEILING, at.y + FIRST, PURPLE);
    mesh.wall(s.a, s.b, at.y + FIRST, at.y + WALL, body);
    // The back of the wall round the roof, and its top.
    mesh.quad(face.at(half, -0.2, TOP), face.at(-half, -0.2, TOP), face.at(-half, -0.2, WALL), face.at(half, -0.2, WALL), body);
    mesh.quad(face.at(-half, 0.06, WALL), face.at(half, 0.06, WALL), face.at(half, -0.2, WALL), face.at(-half, -0.2, WALL), PURPLE);
    if (s.length < 4.5) return;
    const n = Math.max(1, Math.round(s.length / 6));
    const own = s.length / n;
    for (let k = 0; k < n; k++) {
      const [u0, u1] = [-half + k * own, -half + (k + 1) * own];
      const kind = (k + i) % 4;
      if (kind === 0 || kind === 2) slats(site, face, u0 + 0.5, u1 - 0.5, FIRST + 0.6, TOP - 0.5);
      else if (kind === 1) {
        face.box(mesh, (u0 + u1) / 2, 0.06, own - 0.5, 0.12, FIRST, WALL, buffalo ? [YELLOW, LILAC, GREEN, ORANGE][(k >> 2) % 4]! : LILAC);
        dashes(site, face, u0 + 0.3, u1 - 0.3, FIRST + 0.2, WALL, k + i * 3, 0.14);
      } else {
        mesh.wall(face.p(u0 + 0.4, 0.05), face.p(u1 - 0.4, 0.05), at.y + FIRST + 0.7, at.y + TOP - 0.6, { ...body, facade: 'louvred' });
      }
      if (k) face.box(details, u0, 0.1, 0.4, 0.2, FIRST, WALL, buffalo ? PURPLE : body);
    }
  });
  // Stairs, lifts, water tanks and coolers on the roof.
  for (const [u, v, long, deep, high, colour] of [[-60, -30, 9, 6, 3.4, LILAC], [2, 8, 12, 7, 3.6, CREAM], [38, -6, 7, 6, 3.2, YELLOW], [-24, -38, 6, 5, 3, CREAM]] as const) {
    at.box(mesh, u, v, long, deep, TOP, TOP + high, colour, GREY);
    at.box(mesh, u, v, long + 0.6, deep + 0.6, TOP + high, TOP + high + 0.2, PURPLE, GREY, true);
  }
  for (let i = 0; i < 9; i++) at.box(mesh, -22 + i * 4.2, -14 + (i % 2) * 2.4, 2.2, 1.4, TOP, TOP + 1.5, GREY, paint('#77797a'));
}

/** Piers round the open ground floor, with low coloured walls between some of them. */
function edge(site: Site, at: Place, ring: Ring, shut: (u: number, v: number) => boolean): void {
  const { mesh } = site;
  const local = ([x, z]: P): P => {
    const [dx, dz] = [x - at.x, z - at.z];
    return [dx * at.ux + dz * at.uz, -dx * at.uz + dz * at.ux];
  };
  sidesOf(ring).forEach((s, i) => {
    const face = faceOf(s, at.y);
    const n = Math.max(1, Math.round(s.length / 6));
    for (let k = 0; k <= n; k++) {
      const u = -s.length / 2 + (k * s.length) / n;
      const [pu, pv] = local(face.p(u, -0.35));
      if (shut(pu, pv) || (k === n && s.length < 5)) continue;
      const inset = Math.max(-s.length / 2 + 0.35, Math.min(s.length / 2 - 0.35, u));
      face.box(mesh, inset, -0.36, 0.6, 0.6, 0, CEILING, PURPLE, PURPLE, false);
      face.box(site.details, inset, -0.36, 0.68, 0.68, 0, 0.5, SLAT);
      if (k === n || s.length < 5 || (k + i) % 3 !== 1) continue;
      const m = u + s.length / n / 2;
      if (shut(...local(face.p(m, -0.35)))) continue;
      face.box(mesh, m, -0.36, s.length / n - 0.7, 0.2, 0, CEILING, (k + i) % 2 ? ORANGE : LILAC, undefined, false);
      dashes(site, face, m - s.length / n / 2 + 0.6, m + s.length / n / 2 - 0.6, 0.4, CEILING - 0.3, k, -0.25);
    }
  });
}

/** The lilac block over the main entrance, with a dark screen round its window and the name in four languages. */
function entrance(site: Site, at: Place): void {
  const { mesh, details } = site;
  const [L, R, B, F] = [-41, -26, 27.9, 41.6];
  const [low, left, right] = [5.3, 14.6, 13.5];
  const legs = L + 6.4;
  const top = (u: number): number => left + ((right - left) * (u - L)) / (R - L);
  const q = (a: V3, b: V3, c: V3, d: V3, p: Paint): void => mesh.quad(a, b, c, d, p, [0, 0, 0.1, 0.1]);
  // Front: it hangs over the way in on the left and stands on the ground on the right, round a doorway.
  const [d0, d1, door] = [legs + 2, legs + 5.6, 3.3];
  const wall = (u0: number, u1: number, h0: number, h1?: number): void => q(at.at(u0, F, h0), at.at(u1, F, h0), at.at(u1, F, h1 ?? top(u1)), at.at(u0, F, h1 ?? top(u0)), LILAC);
  wall(L, legs, low);
  wall(legs, R, low);
  wall(legs, d0, 0, low);
  wall(d1, R, 0, low);
  wall(d0, d1, door, low);
  // Left, right and back, the underside and the roof.
  q(at.at(L, B, low), at.at(L, F, low), at.at(L, F, left), at.at(L, B, left), LILAC);
  q(at.at(R, F, 0), at.at(R, B, 0), at.at(R, B, right), at.at(R, F, right), LILAC);
  q(at.at(R, B, TOP - 1), at.at(L, B, TOP - 1), at.at(L, B, left), at.at(R, B, right), LILAC);
  q(at.at(L, F, low), at.at(L, B, low), at.at(R, B, low), at.at(R, F, low), UNDER);
  q(at.at(L, F, left - 0.3), at.at(R, F, right - 0.3), at.at(R, B, right - 0.3), at.at(L, B, left - 0.3), paint('#8d8a88', 'roof'));
  // The wall on the right is thick, and its inside shows from under the overhang.
  const inner = F - 0.45;
  q(at.at(legs, B, 0), at.at(legs, F, 0), at.at(legs, F, low), at.at(legs, B, low), ORANGE);
  q(at.at(R, inner, 0), at.at(d1, inner, 0), at.at(d1, inner, low), at.at(R, inner, low), CREAM);
  q(at.at(d0, inner, 0), at.at(legs, inner, 0), at.at(legs, inner, low), at.at(d0, inner, low), CREAM);
  q(at.at(d1, inner, door), at.at(d0, inner, door), at.at(d0, inner, low), at.at(d1, inner, low), CREAM);
  q(at.at(d0, F, 0), at.at(d0, inner, 0), at.at(d0, inner, door), at.at(d0, F, door), PURPLE);
  q(at.at(d1, inner, 0), at.at(d1, F, 0), at.at(d1, F, door), at.at(d1, inner, door), PURPLE);
  q(at.at(d0, inner, door), at.at(d0, F, door), at.at(d1, F, door), at.at(d1, inner, door), PURPLE);
  q(at.at(R - 0.02, B, 0), at.at(R - 0.02, F, 0), at.at(R - 0.02, F, low), at.at(R - 0.02, B, low), CREAM);
  q(at.at(legs + 0.02, F, 0), at.at(legs + 0.02, B, 0), at.at(legs + 0.02, B, low), at.at(legs + 0.02, F, low), CREAM);
  site.blockers.walls.push([...at.p(legs, B + 6), ...at.p(legs, F), at.y - 0.3, at.y + low]);

  // The window beside the corner: clothes on rails in warm light, behind thin dark fins that wrap round it.
  const [w0, w1, h0, h1] = [L + 0.5, L + 5, 6.5, 12.6];
  at.patch(mesh, w0, w1, h0, h1, F + 0.02, { ...paint('#a8743c'), accent: 'lamp' });
  for (let i = 0; i < 26; i++) {
    const [u, h] = [w0 + 0.25 + (i % 9) * 0.49, h0 + 0.35 + Math.floor(i / 9) * 2.05];
    at.patch(details, u, u + 0.4, h, h + 1.1 + (i % 4) * 0.12, F + 0.05, DASHES[(i * 7) % DASHES.length]!);
  }
  for (let h = h0; h <= h1 + 0.01; h += 0.42) {
    at.box(h % 0.84 < 0.42 ? mesh : details, (w0 + w1) / 2 + 0.35, F + 0.34, w1 - w0 + 1.6, 0.1, h, h + 0.1, SLAT, SLAT, true);
  }
  for (const u of evenly(w0, w1, 1.5)) at.box(details, u, F + 0.2, 0.09, 0.3, h0 - 0.1, h1 + 0.2, SLAT);

  // Raised letters: English, Tamil and Malay above each other, and Chinese from top to bottom beside them.
  const ink = paint('#ebe9ec');
  const s0 = L + 6.7;
  const lines = [[TEKKA_CENTRE, 10.35], [TEKKA_TAMIL, 9.12], [PUSAT_TEKKA, 7.65]] as const;
  for (const [words, h] of lines) raised(mesh, at, words, s0, h, F, 570 / words.wide, 0.14, ink);
  TEKKA_CHINESE.forEach((c, i) => raised(mesh, at, c, s0 + 6.35, 10.3 - i * 0.98, F, 0.92, 0.14, ink));
  // The panel's fine grooves.
  for (const h of [8.72, 10.05]) at.patch(details, s0 - 0.1, s0 + 5.95, h, h + 0.03, F + 0.012, PURPLE);
  at.patch(details, s0 + 6.08, s0 + 6.12, 7.1, 11.3, F + 0.012, PURPLE);

  // Painted stripes, on the front and round the corner.
  const mark = (u: number, h: number, long: number, colour: number): void => at.patch(mesh, u, u + long, h, h + 0.26, F + 0.012, DASHES[colour]!);
  mark(L + 5.2, 12.7, 2.4, 1); mark(L + 8.2, 13.3, 3.2, 0); mark(L + 0.1, 13.2, 0.7, 2); mark(R - 3.4, 11.75, 2.9, 2);
  mark(L + 5.7, 6.2, 2.7, 3); mark(L + 7.6, 4.35, 3.6, 4); mark(R - 1.6, 3.4, 1.4, 5);
  const side = new Place(...at.p(L, (B + F) / 2), at.y, -at.uz, at.ux);
  const mark2 = (u: number, h: number, long: number, colour: number): void => side.patch(mesh, u, u + long, h, h + 0.26, 0.012, DASHES[colour]!);
  mark2(1.6, 13.4, 3.4, 4); mark2(-1.6, 11.6, 2.4, 2); mark2(-5.4, 11, 3, 1); mark2(2.4, 10.4, 2.8, 0); mark2(-5.8, 8.6, 1.6, 3); mark2(0.4, 7.1, 3.4, 4);

  // Lamps under the overhang.
  for (const u of [-39, -36]) for (const v of [31, 36, 40]) {
    at.box(details, u, v, 1.3, 0.16, low - 0.1, low - 0.01, { ...paint('#e6e3d8'), accent: 'lamp' }, undefined, true);
    site.glow?.push(...at.at(u, v, low - 0.1).map((k) => Math.round(k * 100) / 100));
  }
}

/** Two cash machines in blue booths against the orange wall, without a bank's name. */
function booths({ mesh, details, blockers }: Site, at: Place): void {
  const blue = paint('#3d5c92');
  const wall = at.moved(-34.6, 0).turned();
  for (const v of [32.5, 35.6]) {
    wall.box(mesh, v, 0.75, 2.2, 1.5, 0, 2.7, blue);
    wall.patch(details, v - 0.75, v + 0.75, 0.15, 2.25, 1.52, paint('#8b9099'));
    wall.patch(details, v - 0.75, v + 0.75, 2.32, 2.58, 1.53, { ...paint('#dfe3e8'), accent: 'lamp' });
    wall.box(details, v, 1.5, 0.62, 0.22, 0.8, 1.75, paint('#5e646c'));
    wall.patch(details, v - 0.2, v + 0.2, 1.3, 1.62, 1.62, { ...paint('#8fb4cf'), accent: 'lamp' });
    blockers.rings.push({ points: wall.moved(v, 0.75).ring(2.2, 1.5), bottom: at.y - 0.3, top: at.y + 2.7 });
  }
}

/** Two curved balconies over wide steps with coloured risers, between the lilac block and the tower beside it. */
function balconies(site: Site, at: Place): void {
  const { mesh, details } = site;
  const arc = (grow: number, n = 12): P[] => Array.from({ length: n + 1 }, (_, i): P => {
    const t = i / n;
    const bulge = Math.sin(Math.PI * t) * 2.6 + grow;
    // From the tower's wall to the back of the lilac block, bulging out towards the steps.
    return at.p(-52.4 + 11.4 * t - bulge * 0.42, 21.6 + 6.3 * t + bulge * 0.9);
  });
  const band = (h0: number, h1: number, grow: number, p: Paint, into: Mesh = mesh): void => {
    const [out, back] = [arc(grow), arc(grow - 0.22)];
    const line = (r: P[], h: number): V3[] => r.map(([x, z]): V3 => [x, at.y + h, z]);
    into.sheet([line(out, h0), line(out, h1)], p, [1, 1], true);
    into.sheet([line(back, h0), line(back, h1)], p, [1, 1], true);
    into.sheet([line(out, h1), line(back, h1)], p, [1, 1], true);
    into.sheet([line(out, h0), line(back, h0)], p, [1, 1], true);
  };
  const deck = (h: number): void => {
    const edgeLine = arc(-0.1);
    const ring = orient([...edgeLine, at.p(-36.4, 20), at.p(-38.6, 13.2), at.p(-47.4, 13)]);
    mesh.floor(ring, at.y + h, UNDER, [], true);
    mesh.floor(ring, at.y + h + 0.3, paint('#a08c7a', 'roof'));
  };
  band(4.5, 6.1, 0, YELLOW);
  band(8.9, 11, 0, YELLOW);
  deck(4.5);
  deck(8.9);
  // Thin metal shades run along under both bands.
  for (const h of [4.05, 4.25, 8.4, 8.65]) band(h, h + 0.07, 0.75, GREY, details);
  // The green wall where the balconies meet the tower.
  at.box(mesh, -52.6, 20.6, 0.5, 5, 0, 11.3, GREEN, GREEN, false);
  // Lit shops behind the upper balcony and at the top of the steps.
  const back = at.moved(-43.4, 14.2);
  back.box(mesh, 0, 0, 9.4, 0.2, 2.2, 8.9, CREAM);
  for (let i = 0; i < 3; i++) {
    const u = -3 + i * 3;
    for (const [h, tall] of [[2.3, 1.9], [4.9, 2.4]] as const) back.patch(mesh, u - 1.2, u + 1.2, h, h + tall, 0.13, { ...paint(['#c98f4a', '#b9b08a', '#c07a52'][i]!), accent: 'lamp' });
  }
  // Thirteen steps, each riser in another colour, and a landing with rails.
  const [s0, s1, foot, rise, tread] = [-52, -43, 34.2, 0.17, 0.42];
  const n = 13;
  const tiled = [ORANGE, paint('#b89a55'), paint('#5a7f90'), GREEN, paint('#a5636c'), PURPLE];
  for (let i = 0; i < n; i++) {
    const v = foot - i * tread;
    at.patch(mesh, s0, s1, i * rise, (i + 1) * rise, v, tiled[i % tiled.length]!);
    mesh.quad(at.at(s0, v, (i + 1) * rise), at.at(s1, v, (i + 1) * rise), at.at(s1, v - tread, (i + 1) * rise), at.at(s0, v - tread, (i + 1) * rise), paint('#8b7568'), [0, 0, 0.1, 0.1]);
  }
  const land = foot - n * tread;
  const high = n * rise;
  const landing = orient([at.p(s0, land), at.p(s1, land), at.p(-37, 20), at.p(-38.7, 13.2), at.p(s0, 13.2)]);
  mesh.floor(landing, at.y + high, paint('#8b7568'));
  sidesOf(landing).forEach((s) => mesh.wall(s.a, s.b, at.y, at.y + high, ORANGE));
  for (const u of [s0, s1]) {
    mesh.quad(at.at(u, foot, 0), at.at(u, land, 0), at.at(u, land, high), at.at(u, foot, 0), ORANGE);
    mesh.quad(at.at(u, land, 0), at.at(u, foot, 0), at.at(u, foot, 0), at.at(u, land, high), ORANGE);
  }
  at.box(mesh, s1 + 1, land - 0.1, 2, 0.2, 0, high, ORANGE);
  for (const u of [s0 + 0.1, (s0 + s1) / 2, s1 - 0.1]) {
    for (const up of [0.55, 0.95]) details.tube([at.at(u, foot + 0.2, up), at.at(u, land, high + up), at.at(u, land - 0.8, high + up)], 0.025, 5, GREY);
    for (const t of [0, 0.33, 0.66, 1]) {
      const [v, h] = [foot - (foot - land) * t, high * t];
      details.tube([at.at(u, v, h), at.at(u, v, h + 0.95)], 0.022, 4, GREY);
    }
  }
  // It is solid from the third step up, and so are the landing and the three rails.
  site.blockers.rings.push({ points: orient([at.p(s0, foot - 1.2), at.p(s1, foot - 1.2), at.p(s1, land), at.p(s0, land)]), bottom: at.y - 0.3, top: at.y + high });
  site.blockers.rings.push({ points: landing, bottom: at.y - 0.3, top: at.y + high });
  for (const u of [s0 + 0.1, (s0 + s1) / 2, s1 - 0.1]) site.blockers.walls.push([...at.p(u, foot + 0.2), ...at.p(u, foot - 1.2), at.y - 0.3, at.y + 1]);
}

/** A covered walk with grey posts, scalloped boards along its eaves and flags on a string. */
function covered(site: Site, at: Place, from: number, to: number, skip: readonly number[] = []): void {
  const { mesh, details } = site;
  const [half, eaves, ridge] = [1.9, 2.95, 3.6];
  const [a, b] = [from - 0.5, to + 0.5];
  const board = paint('#c9bfa6');
  for (const s of [1, -1]) {
    const lip = half + 0.45;
    const slope = (u: number, v: number, h: number): V3 => at.at(u, v, h);
    const [p, q, r, t]: V3[] = [slope(a * s, s * lip, eaves), slope(b * s, s * lip, eaves), slope(b * s, 0, ridge), slope(a * s, 0, ridge)];
    const quadUp = s > 0 ? [p!, q!, r!, t!] as const : [slope(b, -lip, eaves), slope(a, -lip, eaves), slope(a, 0, ridge), slope(b, 0, ridge)] as const;
    mesh.panel(...quadUp, ROOF);
    const down = (v: V3): V3 => [v[0], v[1] - 0.08, v[2]];
    mesh.panel(down(quadUp[1]), down(quadUp[0]), down(quadUp[3]), down(quadUp[2]), CREAM);
    at.box(mesh, (a + b) / 2, s * lip, b - a, 0.08, eaves - 0.16, eaves + 0.06, GREY, GREY, true);
  }
  const us = evenly(from, to, 4.2);
  const reach = (us[1] ?? to) - us[0]!;
  us.forEach((u, i) => {
    for (const s of [1, -1]) {
      if (!skip.includes(i)) {
        at.column(mesh, u, s * half, 0, eaves, 0.1, GREY, 8);
        // The builder skips sides under 8 cm, so posts this thin say for themselves that they stop the bike.
        site.blockers.circles.push([...at.p(u, s * half), 0.1, at.y - 0.3, at.y + eaves]);
        at.column(details, u, s * half, 0, 0.35, 0.17, GREY, 8);
      }
      if (i === us.length - 1) continue;
      // Between two posts the board is cut into an arch of small scallops.
      const lobes = 7;
      const line = Array.from({ length: lobes * 4 + 1 }, (_, k) => k / (lobes * 4));
      const depth = (t: number): number => {
        const e = Math.abs(t * 2 - 1);
        return 0.16 + 0.55 * e ** 3 + 0.12 * Math.abs(Math.sin(Math.PI * lobes * t));
      };
      details.sheet([line.map((t) => at.at(u + reach * t, s * half, eaves + 0.06 - depth(t))), line.map((t) => at.at(u + reach * t, s * half, eaves + 0.06))], board, [1, 1], true);
    }
    if (i < us.length - 1 && i % 2 === 0) {
      at.box(details, u + reach / 2, 0, 1.3, 0.14, ridge - 0.62, ridge - 0.54, { ...paint('#e6e3d8'), accent: 'lamp' }, undefined, true);
      site.glow?.push(...at.at(u + reach / 2, 0, ridge - 0.62).map((k) => Math.round(k * 100) / 100));
    }
  });
  // Flags along the outer side.
  const flags = [paint('#b5382f'), paint('#d9d4c8'), paint('#c9962f'), paint('#3f7f5a'), paint('#8a4a86')];
  for (let i = 0; i < Math.floor((to - from) / 0.6); i++) {
    const u = from + 0.3 + i * 0.6;
    const sag = 0.14 * Math.sin(((u - from) / reach) * Math.PI) ** 2;
    const h = eaves + 0.02 - sag;
    const [p, q, r]: V3[] = [at.at(u - 0.13, half + 0.52, h), at.at(u + 0.13, half + 0.52, h), at.at(u, half + 0.54, h - 0.34)];
    details.quad(p!, r!, r!, q!, flags[i % flags.length]!);
    details.quad(q!, r!, r!, p!, flags[i % flags.length]!);
  }
}

/** A rack of vegetables with four sloping shelves, facing the road under a striped awning. */
function rack(site: Site, face: Place, wide: number, n: number): void {
  const { mesh, details } = site;
  const RUST = paint('#7a3f30');
  const half = wide / 2;
  const near = new Frame(site.goods, face.p(-half, 0), face.p(half, 0));
  const pictures = ['greens', 'chilli', 'herbs', 'fruit', 'greens'] as const;
  face.box(mesh, 0, 0.35, wide, 0.7, 0, 0.3, RUST, paint('#5d4636'), false);
  face.box(mesh, 0, 0.06, wide, 0.08, 0.3, 2.25, paint('#4a4038'));
  for (const u of evenly(-half + 0.04, half - 0.04, wide / 2)) face.box(details, u, 0.62, 0.05, 0.05, 0.3, 2.3, RUST);
  for (let row = 0; row < 4; row++) {
    const h = 0.42 + row * 0.47;
    const [v0, v1] = [0.12, 0.78 - row * 0.08];
    const cells = Math.round(wide / 0.62);
    for (let i = 0; i < cells; i++) {
      const [s0, s1] = [(i * wide) / cells + 0.02, ((i + 1) * wide) / cells - 0.02];
      near.top(s0, s1, v0, v1, face.y + h + 0.24, art(smallCell(pictures[(i * 3 + row * 2 + n) % 5]!), { colour: ['#ffffff', '#eaffea', '#fff0d8'][(i + row + n) % 3]! }), 0.2);
    }
    near.front(0, wide, face.y + h - 0.06, face.y + h + 0.05, v1 + 0.01, { colour: '#7a3f30' });
  }
  // The awning: stripes that end in a scalloped edge.
  const [back, front, out] = [2.95, 2.42, 1.25];
  const strips = Math.round(wide / 0.42);
  const pair = [[paint('#a8342c'), paint('#d6cfbc')], [paint('#2f6b45'), paint('#a83a30')], [paint('#2f5f8a'), paint('#d6cfbc')]][n % 3]!;
  for (let i = 0; i < strips; i++) {
    const [u0, u1] = [-half + (i * wide) / strips, -half + ((i + 1) * wide) / strips];
    const p = pair[i % 2]!;
    const [a, b, c, d]: V3[] = [face.at(u0, out, front), face.at(u1, out, front), face.at(u1, 0, back), face.at(u0, 0, back)];
    mesh.quad(a!, b!, c!, d!, p, [0, 0, 0.1, 0.1]);
    mesh.quad(b!, a!, d!, c!, p, [0, 0, 0.1, 0.1]);
    const m = (u0 + u1) / 2;
    details.quad(face.at(m, out, front - 0.22), face.at(u1, out, front), face.at(u0, out, front), face.at(u0, out, front), p);
    details.quad(face.at(m, out, front - 0.22), face.at(u0, out, front), face.at(u1, out, front), face.at(u1, out, front), p);
  }
  site.blockers.rings.push({ points: face.moved(0, 0.4).ring(wide, 0.8), bottom: face.y - 0.3, top: face.y + 2.2 });
  const [x, y, z] = face.at(0.4, 1.35, 0);
  if (n % 2 === 0) site.standing?.push(...[x, y, z, Math.atan2(-face.uz, face.ux)].map((k) => Math.round(k * 100) / 100), 0);
}

/** Shops along Buffalo Road behind a covered way, with vegetable racks between its pillars. */
function buffalo(site: Site, at: Place): void {
  const { mesh, details } = site;
  // Seen from the road, left is towards Serangoon Road.
  const road = at.moved(-50.6, -48.5).turned().turned();
  const [half, deep, walk] = [35.7, 7, 2.5];
  mesh.wall(road.p(-half, -walk), road.p(half, -walk), at.y, at.y + CEILING, CREAM);
  mesh.wall(road.p(half, -deep), road.p(-half, -deep), at.y, at.y + CEILING, CREAM);
  for (const s of [-1, 1]) {
    const [p, q] = [road.p(s * half, s > 0 ? -walk : -deep), road.p(s * half, s > 0 ? -deep : -walk)];
    mesh.wall(p, q, at.y, at.y + CEILING, ORANGE);
  }
  const n = 13;
  const own = (half * 2) / n;
  const trades = ['maligai', 'garlands', 'sarees', 'maligai', 'curry-house', 'garlands', 'maligai', 'jewellers', 'sarees', 'sweets', 'maligai', 'garlands', 'sarees'];
  for (let i = 0; i <= n; i++) {
    const u = Math.max(-half + 0.3, Math.min(half - 0.3, -half + i * own));
    road.box(mesh, u, -0.3, 0.5, 0.5, 0, CEILING, YELLOW, YELLOW, false);
    road.box(details, u, -0.3, 0.56, 0.56, 0, 1.1, GREEN);
    if (i === n) continue;
    const [u0, u1] = [-half + i * own, -half + (i + 1) * own];
    shop(site, { key: `tekka/${i}`, a: road.p(u0 + 0.1, -walk + 0.02), b: road.p(u1 - 0.1, -walk + 0.02), floor: at.y + 0.02, head: at.y + 3.55, quarter: 'little-india', shop: trades[i]!, street: { a: road.p(u0, 0), b: road.p(u1, 0) }, wall: CREAM.colour, flush: true });
    if (i % 2 === 1 && [0.2, 0.5, 0.8].every((t) => streetClear(site, ...road.p(u0 + own * t, 1.4), 0.4))) rack(site, road.moved((u0 + u1) / 2, 0.05), own - 1.1, i);
  }
}

function build(site: Site): void {
  const flat = new Place(-15 + site.dx, -2085 + site.dz, 0, 0.78, 0.626);
  let y = -Infinity;
  for (const [u, v] of [[0, 0], [-30, 0], [15, 30], [-30, 25], [-60, -30], [-80, -45], [-20, -45], [40, -8]] as const) {
    const [x, z] = flat.p(u, v);
    y = Math.max(y, site.city.pavingAt(x - site.dx, z - site.dz));
  }
  const at = new Place(flat.x, flat.z, y + 0.015, flat.ux, flat.uz);
  const ring = orient(OUTLINE.map(([u, v]) => at.p(u, v)));
  const { mesh } = site;
  mesh.floor(ring, at.y, { ...paint('#a3806c'), facade: 'void-floor' }, [], false, [at.ux, at.uz]);
  upstairs(site, at, ring);
  edge(site, at, ring, (u, v) => v < -38 && u < -14 && u > -87);
  entrance(site, at);
  booths(site, at);
  balconies(site, at);
  buffalo(site, at);
  const walk = at.moved(0, 48.2);
  covered(site, walk, -44, 18);

  // Cooked food in front: one long block of stalls with tables on both sides.
  const hall: Hall = { site, key: 'tekka', at, long: 88, deep: 88, ring, pair: 'timber', busy: 0.7, taken: [] };
  const [v, from, to] = [25, -23, 17];
  for (const u of evenly(-24.5, 18, 6.1)) take(hall, u, 39.6, 0.4, 0.4);
  const stalls = spine(hall, v, from, to, 0, { group: 7, gap: 3.2, ducts: 3.5 });
  take(hall, -3, v, 1.1, 16);
  for (const s of [-1, 1]) {
    tables(hall, from - 1, to + 1, [v + s * 5.6, v + s * 7.8, v + s * 10, v + s * 12.2], s > 0 ? 0 : 41, 2.6, true);
    fans(hall, evenly(from + 3, to - 3, 6.6), v + s * 7.6, CEILING);
    tubes(hall, evenly(from + 1, to - 1, 6.5), v + s * 4.6, 3.7);
    tubes(hall, evenly(from + 1, to - 1, 10), v + s * 10, CEILING - 0.05);
  }
  corner(hall, -20.5, 38.8, -1);
  wash(hall, 8.6, 38.9, -1);

  // The wet market behind it, then more of it behind the shops on Buffalo Road.
  let n = stalls;
  for (const row of [5.4, -0.2, -5.8, -11.4]) for (const [a, b] of [[-33.5, -7], [-3.5, 17.5]] as const) n = marketRow(hall, row, a, b, n);
  for (const row of [-29.6, -35.2]) for (const [a, b] of [[-82, -52], [-48.5, -18.5]] as const) n = marketRow(hall, row, a, b, n);
  for (const u of evenly(-33, 17, 7.1)) for (const row of [2.6, -8.6, -17]) at.box(mesh, u, row, 0.4, 0.4, 0, CEILING, CREAM, CREAM, false);
  posts(hall, evenly(-80, -20, 7.5), -23.6, () => CEILING, CREAM, GREEN, 0, 0.42);
  // Boards over the ways in tell the halls apart.
  for (const [text, u, vv] of [['FOOD', -10, 39.55], ['MARKET', 9, 39.55]] as const) {
    at.box(mesh, u, vv, 4.6, 0.12, 3.5, 4.2, PURPLE, PURPLE, true);
    lettering(site.details, text, ...at.p(u, vv + 0.06), { nx: -at.uz, nz: at.ux }, at.y + 3.58, 0.54, { ...PURPLE, accent: 'white' });
  }
  bulbs(hall, -24, 18, 40.35, 4.1);
  // Trees in tubs beside the covered walk would hide the sign, so only low ones stand here.
  for (const u of [-20, -8, 4, 16]) {
    const [x, z] = at.p(u, 43.2);
    mesh.prism(circle(x, z, 0.55, 10), at.y, at.y + 0.6, ORANGE, paint('#54422f'));
    site.details.turned(x, z, [[0.4, at.y + 0.55], [0.75, at.y + 0.95], [0.6, at.y + 1.35], [0, at.y + 1.55]], 9, paint('#4f7a3c', 'planting', 'planting'));
  }
}

const drawn = 'Drawn with Tekka Centre, which is modelled by hand';

export default {
  models: [{ name: 'Tekka Centre', tile: '116_125', build }],
  corrections: {
    '984dab3c': { hide: true, why: drawn },
    '72dab213': { hide: true, why: `${drawn}: the covered walk in front` },
    e7a08860: { hide: true, why: `${drawn}: the covered walk in front` },
    '744011f5': { hide: true, why: 'A strip 1.4 m deep on the pavement with no known use, which the map guesses is 8 m high' },
  },
} satisfies Landmark;
