/**
 * Toa Payoh Public Library, the square in front of it, and two buildings close by.
 * The library is checked against photos: a white top floor that juts out over dark red walls
 * with piers and windows in threes, and a white gable towards the mall. So is the tent over the
 * round planter, which stood there until the square was dug up in 2025.
 * ERA APAC Centre follows a description by the National Heritage Board: four storeys, aluminium
 * panels in many colours, a covered walk all round. Its colours are a guess.
 */
import { lettering } from '../../hdb/kit.ts';
import { dice } from '../../shopfronts/kit.ts';
import type { Site } from '../generic.ts';
import type { V3 } from '../mesh.ts';
import { circle, inset, type P } from '../shape.ts';
import { belt, lowest, post, roof } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { DARK, LEAVES, STEEL, ball, groundAt, paint } from './kit.ts';
import { streetBy } from './marina-kit.ts';
import { LAMP, PALE, SOFFIT, columns, patch, placed, ringAt, seams, shopWall, sides, slab, spot } from './toa-payoh-kit.ts';

const TILE = '116_137';
const WHITE = paint('#d8d6cf');
const RED = paint('#7c2b2a');
const PIER = paint('#6d2425');
const PANE = paint('#55656a', 'curtain', 'white', 14);

function library(site: Site): void {
  const { mesh, details, city } = site;
  const ring = city.outline(TILE, 'feb77c3f');
  const y = lowest(site, ring);
  const [first, second, top] = [y + 4.2, y + 9.4, y + 14.6];
  const body = ringAt(TILE, [[29873, 35067.4], [29942, 35067.4], [29942, 35086.6], [29873, 35086.6]]);
  const upper = ringAt(TILE, [[29873, 35065.8], [29942, 35065.8], [29942, 35088.2], [29873, 35088.2]]);
  /** A window in a white frame. */
  const pane = (s: (typeof long)[number], mid: number, wide: number, y0: number, y1: number, out = 0.04): void => {
    patch(mesh, s, mid - wide / 2, mid + wide / 2, y0, y1, out, PANE);
    slab(details, s, mid - wide / 2 - 0.08, mid + wide / 2 + 0.08, y0 - 0.12, y0, 0, 0.16, WHITE);
    slab(details, s, mid - 0.03, mid + 0.03, y0, y1, out, out + 0.05, DARK);
    slab(details, s, mid - wide / 2, mid + wide / 2, (y0 + y1) / 2 - 0.03, (y0 + y1) / 2 + 0.03, out, out + 0.05, DARK);
  };
  const long = sides(body).filter((s) => s.length > 40);
  for (const s of long) {
    const north = s.n[1] < 0;
    mesh.wall(s.a, s.b, y - 0.3, first, paint('#5f2322'));
    mesh.wall(s.a, s.b, first, second, RED);
    const n = 12;
    const bay = s.length / n;
    // The two bays over the front door are white.
    const door = north ? [6, 7] : [];
    for (let i = 0; i < n; i++) {
      const mid = bay * (i + 0.5);
      slab(mesh, s, bay * i - 0.35, bay * i + 0.35, first, second, 0, 0.55, PIER);
      if (door.includes(i)) patch(mesh, s, bay * i + 0.4, bay * (i + 1) - 0.4, first, second - 1.5, 0.05, WHITE);
      for (const k of [-1.35, 0, 1.35]) {
        pane(s, mid + k, 0.95, second - 1.25, second - 0.4);
        if (!door.includes(i)) pane(s, mid + k, 0.95, second - 3.4, second - 1.75);
      }
      if (!door.includes(i) && i % 3 !== 1) patch(mesh, s, mid - 2, mid + 2, y + 0.9, y + 2.9, 0.05, PANE);
    }
    slab(mesh, s, s.length - 0.35, s.length + 0.05, first, second, 0, 0.55, PIER);
    // A thin canopy all along, higher and white over the door.
    slab(mesh, s, 0, s.length, y + 3.3, y + 3.5, 0, 2.6, paint('#8f8d87', 'metal'));
    for (let d = 2; d < s.length; d += 5) if (!streetBy(site, spot(s, d, 2.4), 0.6)) post2(site, spot(s, d, 2.4), y, y + 3.3);
    if (north) {
      const from = bay * 5.4;
      slab(mesh, s, from, from + bay * 3.2, y + 3.6, y + 4.3, 0, 3.6, WHITE);
      patch(mesh, s, bay * 6, bay * 8, y + 0.1, y + 3.2, 0.08, paint('#a98f6a', 'lobby', 'charcoal', 6));
      for (let d = from + 1; d < from + bay * 3; d += 2) details.floor(circle(...spot(s, d, 1.8), 0.18, 8), y + 3.58, LAMP, [], true);
      // The ramp's rail beside the door.
      for (let d = bay * 3; d < bay * 5.6; d += 1.6) details.turned(...spot(s, d, 1.6), [[0.03, y], [0.03, y + 0.95]], 6, STEEL);
      const [p, q] = [spot(s, bay * 3, 1.6), spot(s, bay * 5.6, 1.6)];
      for (const h of [0.5, 0.95]) details.tube([[p[0], y + h, p[1]], [q[0], y + h, q[1]]], 0.03, 5, STEEL);
      site.blockers.walls.push([...p, ...q, y - 0.5, y + 0.95]);
    }
  }
  mesh.floor(upper, second, WHITE, [], true);
  for (const s of sides(upper)) {
    mesh.wall(s.a, s.b, second, top, WHITE);
    if (s.length < 40) continue;
    const n = 19;
    for (let i = 0; i < n; i++) {
      const mid = (s.length * (i + 0.5)) / n;
      patch(mesh, s, mid - 0.55, mid + 0.55, second + 1.7, second + 3.9, 0.04, PANE);
      slab(details, s, mid - 0.7, mid + 0.7, second + 3.9, second + 4.02, 0, 0.3, WHITE);
      for (const k of [-0.62, 0.62]) slab(details, s, mid + k - 0.07, mid + k + 0.07, second + 1.6, second + 3.9, 0, 0.3, WHITE);
      slab(details, s, mid - 0.55, mid + 0.55, second + 2.77, second + 2.83, 0.04, 0.1, DARK);
    }
    lettering(mesh, 'LIBRARY', ...spot(s, s.length * 0.55, 0.05), { nx: s.n[0], nz: s.n[1] }, top - 1.25, 1.2, { ...WHITE, accent: 'blue' });
  }
  // The gables are white brick from the canopy up, with small square windows in twos and threes.
  for (const s of sides(body).filter((e) => e.length < 40)) {
    const mall = s.n[0] < 0;
    mesh.wall(s.a, s.b, y - 0.3, y + 3.3, paint('#5f2322'));
    mesh.wall(s.a, s.b, y + 3.3, second, WHITE);
    slab(mesh, s, 0, s.length, y + 3.1, y + 3.35, 0, 2.2, paint('#8f8d87', 'metal'));
    for (let row = 0; row < 2; row++) for (const at of [0.09, 0.15, 0.21, 0.32, 0.38, 0.44, 0.58, 0.68, 0.74, 0.8, 0.92]) {
      pane(s, s.length * at, 0.95, y + 5.7 + row * 1.7, y + 6.75 + row * 1.7);
    }
    for (const [from, to] of [[0.06, 0.32], [0.38, 0.62], [0.7, 0.94]] as const) patch(mesh, s, s.length * from, s.length * to, y + 3.7, y + 4.6, 0.05, PANE);
    if (mall) {
      lettering(mesh, 'PUBLIC LIBRARY', ...spot(s, s.length * 0.68, 0.05), { nx: s.n[0], nz: s.n[1] }, top - 1.5, 1, { ...WHITE, accent: 'blue' });
      lettering(mesh, 'TOA PAYOH', ...spot(s, s.length * 0.68, 0.05), { nx: s.n[0], nz: s.n[1] }, top - 2.4, 0.6, { ...WHITE, accent: 'blue' });
    }
  }
  roof(mesh, upper, top, WHITE, { parapet: 0.9, plant: 2.6, shrink: 6 });
}

const post2 = ({ mesh }: Site, [x, z]: P, y0: number, y1: number): void => mesh.turned(x, z, [[0.09, y0 - 0.1], [0.09, y1]], 8, DARK);

/** A white tent on four masts over a round planter with a stone pergola. */
function tent(site: Site): void {
  const { mesh, details } = site;
  const at = placed(TILE);
  const c = at(29916, 35118);
  const y = groundAt(site, ...c);
  const brick = paint('#a8784f', 'brick');
  if (streetBy(site, c, 7.4)) return;
  mesh.prism(circle(...c, 7.2, 36), y - 0.1, y + 0.5, brick, paint('#b7aa98', 'tiles'));
  mesh.prism(circle(...c, 5.6, 32), y + 0.45, y + 0.95, brick, paint('#5a4a3a'));
  details.prism(circle(...c, 5.4, 32), y + 0.9, y + 1.25, LEAVES);
  const stone = paint('#6c6258', 'granite', 'charcoal', 8);
  for (let i = 0; i <= 5; i++) {
    const a = Math.PI * (0.1 + (0.8 * i) / 5);
    const p: P = [c[0] + Math.cos(a) * 4.2, c[1] + Math.sin(a) * 4.2];
    mesh.box(...p, -Math.sin(a), Math.cos(a), 0.6, 0.6, y + 0.9, y + 3.9, stone);
    const b = Math.PI * (0.1 + (0.8 * (i + 1)) / 5);
    const q: P = [c[0] + Math.cos(b) * 4.2, c[1] + Math.sin(b) * 4.2];
    if (i < 5) mesh.box((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, -Math.sin((a + b) / 2), Math.cos((a + b) / 2), 2.8, 0.75, y + 3.9, y + 4.5, stone, stone, true);
    if (i < 5) ball(details, [(p[0] + q[0]) / 2, y + 1.7, (p[1] + q[1]) / 2], [0.8, 0.8, 0.8], LEAVES, i, 8);
  }
  // Two corners high and two low, so that the cloth is a saddle.
  const corners: [P, number][] = [[at(29906.5, 35110), 9.8], [at(29925.5, 35110), 5.2], [at(29925.5, 35126), 9.8], [at(29906.5, 35126), 5.2]];
  const n = 12;
  const rows = Array.from({ length: n + 1 }, (_, j) => Array.from({ length: n + 1 }, (_, i): V3 => {
    const [u, v] = [i / n, j / n];
    // Edges curve inwards, as cloth under tension does.
    const pull = (t: number): number => 1 - 0.42 * t * (1 - t);
    const w = [(1 - u) * (1 - v), u * (1 - v), u * v, (1 - u) * v];
    const x = corners.reduce((s, [p], k) => s + p[0] * w[k]!, 0);
    const z = corners.reduce((s, [p], k) => s + p[1] * w[k]!, 0);
    const h = corners.reduce((s, [, tall], k) => s + tall * w[k]!, 0);
    return [c[0] + (x - c[0]) * pull(v), y + h, c[1] + (z - c[1]) * pull(u)];
  }));
  mesh.sheet(rows, paint('#cfd0ca'), [3, 3], true);
  // Two smaller sails hang under the low corners, one green and one blue.
  for (const [k, tint] of [[1, '#2f6b52'], [3, '#33457f']] as const) {
    const [p, h] = corners[k]!;
    const tips = [corners[(k + 1) % 4]!, corners[(k + 3) % 4]!].map(([q]): V3 => [p[0] + (q[0] - p[0]) * 0.52, y + h + 0.55, p[1] + (q[1] - p[1]) * 0.52]);
    const sail: V3[] = [[p[0] + (c[0] - p[0]) * 0.12, y + h - 0.1, p[1] + (c[1] - p[1]) * 0.12], ...tips];
    for (const order of [[0, 1, 2], [0, 2, 1]] as const) {
      const first = mesh.vertex(sail[order[0]]!, [0, 0], paint(tint));
      mesh.vertex(sail[order[1]]!, [0.2, 0], paint(tint));
      mesh.vertex(sail[order[2]]!, [0, 0.2], paint(tint));
      mesh.triangle(first, first + 1, first + 2);
    }
  }
  // Low blocks of stone around it, with a lamp set into each.
  for (const [e, n] of [[29907, 35108.5], [29925, 35108.5], [29904.5, 35122], [29927.5, 35118]] as const) {
    const q = at(e, n);
    if (streetBy(site, q, 1.2)) continue;
    mesh.box(...q, 1, 0, 1.7, 1, y - 0.1, y + 0.62, paint('#a08a70', 'granite', 'charcoal', 5));
    details.box(q[0], q[1], 1, 0, 0.24, 1.04, y + 0.25, y + 0.42, LAMP);
  }
  for (const [p, h] of corners) {
    const l = Math.hypot(p[0] - c[0], p[1] - c[1]);
    const out = (by: number): P => [p[0] + ((p[0] - c[0]) / l) * by, p[1] + ((p[1] - c[1]) / l) * by];
    const foot = out(0.4);
    mesh.tube([[foot[0], y, foot[1]], [out(1)[0], y + h + 0.9, out(1)[1]]], 0.16, 8, paint('#c3c6c6', 'metal'));
    site.blockers.circles.push([...foot, 0.3, y - 0.5, y + 2]);
    details.tube([[out(1)[0], y + h + 0.8, out(1)[1]], [p[0], y + h, p[1]]], 0.03, 4, STEEL);
    for (const turn of [-0.35, 0.35]) {
      const d = out(3.2);
      const e: P = [d[0] - ((p[1] - c[1]) / l) * turn * 4, d[1] + ((p[0] - c[0]) / l) * turn * 4];
      details.tube([[out(1)[0], y + h + 0.8, out(1)[1]], [e[0], y + 0.1, e[1]]], 0.025, 4, STEEL);
      if (!streetBy(site, e, 0.4)) post(site, ...e, y - 0.6, 0.12, DARK);
    }
  }
}

const TINTS = ['#c9ccca', '#c9ccca', '#aeb4b6', '#b23a34', '#c96a33', '#d39a3c', '#35506f', '#7e8c92'];

function era(site: Site): void {
  const { mesh, details, city } = site;
  const ring = city.outline('116_136', '05b8b4a4');
  const y = lowest(site, ring);
  const [foot, top] = [y + 4.8, y + 18.6];
  const roll = dice('era');
  const core = inset(ring, 3);
  sides(core).forEach((s, k) => {
    shopWall(site, s, y, y + 3.9, foot);
    const outer = sides(ring)[k]!;
    columns(site, outer, 7.4, 0.5, 0.36, y, foot, PALE, (p) => !streetBy(site, p, 0.6));
  });
  mesh.floor(ring, foot, SOFFIT, [], true);
  let k = 0;
  for (const s of sides(ring)) {
    mesh.wall(s.a, s.b, foot, top, paint('#b9bdbc', 'metal'));
    const n = Math.round(s.length / 2.4);
    const w = s.length / n;
    for (let i = 0; i < n; i++) for (let row = 0; row < 9; row++) {
      const [y0, y1] = [foot + row * 1.53, foot + (row + 1) * 1.53];
      // Every third row is glass where there are offices.
      const glass = row % 3 === 1 && roll(k) > 0.2;
      patch(glass || row < 3 ? mesh : details, s, i * w + 0.03, (i + 1) * w - 0.03, y0 + 0.03, y1 - 0.03, 0.05,
        glass ? PANE : paint(TINTS[Math.floor(roll(k * 7 + 3) * TINTS.length)]!));
      k++;
    }
  }
  belt(mesh, ring, foot - 0.2, 0.5, 0.3, PALE);
  belt(mesh, ring, top - 0.3, 0.7, 0.3, PALE);
  roof(mesh, ring, top, PALE, { parapet: 1.1, plant: 3, shrink: 6 });
  const s = sides(ring).find((e) => e.n[1] > 0.9)!;
  const [x, z] = spot(s, s.length / 2, 0.42);
  mesh.box(x, z, s.t[0], s.t[1], 17, 0.3, top - 3, top - 1.1, paint('#353c42'));
  lettering(mesh, 'ERA APAC CENTRE', ...spot(s, s.length / 2, 0.58), { nx: s.n[0], nz: s.n[1] }, top - 2.65, 1.2, paint('#353c42'), 16);
}

/** The former cinema at 600: a white box with hardly a window and a band of grey metal at the top. */
function sixHundred(site: Site): void {
  const { mesh, details, city } = site;
  const ring = city.outline('117_137', 'd5305116');
  const y = lowest(site, ring);
  const top = y + 15;
  for (const s of sides(ring)) {
    if (s.length < 9) {
      mesh.wall(s.a, s.b, y - 0.3, top, WHITE);
      continue;
    }
    shopWall(site, s, y, y + 3.9, y + 4.6);
    mesh.wall(s.a, s.b, y + 4.6, top - 3.4, WHITE);
    mesh.wall(s.a, s.b, top - 3.4, top, paint('#8c9296', 'metal'));
    slab(mesh, s, 0, s.length, y + 4.1, y + 4.5, 0, 2.4, PALE);
    seams(details, s, y + 4.6, top - 3.4, 3, 1.4);
    if (s.length > 24) patch(mesh, s, s.length * 0.2, s.length * 0.55, y + 6.2, y + 9, 0.05, PANE);
  }
  roof(mesh, ring, top, paint('#8c9296', 'metal'), { parapet: 0.8, plant: 3, shrink: 7 });
}

const HIDE = { hide: true, why: 'Modelled by hand in toa-payoh-library.ts' } as const;

export default {
  models: [
    { name: 'Toa Payoh Public Library', tile: TILE, build: library },
    { name: 'Toa Payoh tent', tile: TILE, build: tent },
    { name: 'ERA APAC Centre', tile: '116_136', build: era },
    { name: '600 at Toa Payoh', tile: '117_137', build: sixHundred },
  ],
  corrections: {
    feb77c3f: HIDE, '05b8b4a4': HIDE, d5305116: HIDE,
    b43e7389: { hide: true, why: 'The tent over the planter, modelled in toa-payoh-library.ts' },
    dea04ecf: { hide: true, why: 'A low platform beside the tent. Its real shape is not known' },
    '01ffc0f2': { look: { kind: 'block', wall: 'grid', street: 'lobby', colour: '#c6c1b4', accent: 'aluminium', roof: 'flat' }, why: 'Offices on Lorong 6 in pale panels. The map says nothing about the look' },
  },
} satisfies Landmark;
