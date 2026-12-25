/**
 * The pedestrian mall of Toa Payoh Central: two arms that meet at the library. Checked
 * against photos: brick-red paving crossed by dark bands, canopies with orange tiles on dark
 * posts in front of the shops, lamp posts with two lanterns, blue benches back to back,
 * strings of flags, and blue gates with a gable. Where each lamp, bench and gate stands is a guess.
 * The shops and the blocks over them come from tools/hdb.
 */
import { LAMP_POSTS, LANTERN } from '../../../src/modules/night/toa-payoh.ts';
import { lettering } from '../../hdb/kit.ts';
import type { Site } from '../generic.ts';
import type { V3 } from '../mesh.ts';
import { circle, type P } from '../shape.ts';
import type { Landmark } from './index.ts';
import { LEAVES, STEEL, along, ball, groundAt, paint } from './kit.ts';
import { streetBy } from './marina-kit.ts';
import { LAMP, bar, placed, sides, spot, type Side } from './toa-payoh-kit.ts';

const BRICK = paint('#a8674c', 'tiles');
const BAND = paint('#66645f', 'tiles');
const EDGE = paint('#8c867b', 'tiles');
const TILES = paint('#b3532e', 'tiles');
const POST = paint('#2c2f31');
const TIMBER = paint('#7d3b28');
const PLINTH = paint('#4d504e', 'granite', 'charcoal', 9);
const WOOD = paint('#6a4630');
const BENCH = paint('#2f7f86');
const FLAGS = ['#c23b32', '#d9a32c', '#2f7d5a', '#2f62a3', '#d86f2c'].map((c) => paint(c));
/** The paving's rise above the ground, and a hair more so that this lies on top of it. */
const PAVED = 0.135;

interface Arm {
  tile: string;
  /** The middle line, in SVY21 metres, and half the width of the paving. */
  from: P;
  to: P;
  half: number;
  /** Shop fronts with canopies: from and to along the line, and the distance of the wall from it. Negative is to the left. */
  fronts: [from: number, to: number, off: number][];
  lamps: readonly P[];
}

const ARMS: Record<string, Arm> = {
  // Between blocks 183 and 178, cut where the tiles meet.
  west: { tile: '115_137', from: [29604, 35073.4], to: [29696, 35073.4], half: 6, fronts: [[0, 92, 6.3], [17, 50, -6.3], [84, 92, -6.3]], lamps: LAMP_POSTS.west },
  east: { tile: '116_137', from: [29696, 35073.4], to: [29859, 35073.4], half: 6, fronts: [[0, 159, 6.3], [0, 156, -6.3]], lamps: LAMP_POSTS.east },
  // Between blocks 185 and 186, down to Lorong 6.
  south: { tile: '116_136', from: [29866, 35066], to: [29866, 34899], half: 6.4, fronts: [[14, 136, 6.6], [2, 160, -6.9]], lamps: LAMP_POSTS.south },
};

const mall = (arm: Arm) => (site: Site): void => {
  const { mesh, details, seats, blockers } = site;
  const at = placed(arm.tile);
  const line = sides([at(...arm.from), at(...arm.to)])[0]!;
  const y = groundAt(site, ...spot(line, line.length / 2));
  const floor = y + PAVED;
  const flat = (from: number, to: number, left: number, right: number, p = BRICK, up = 0): void => {
    const c = (d: number, s: number): V3 => { const [x, z] = spot(line, d, s); return [x, floor + up, z]; };
    const [a, b, e, f] = [c(from, right), c(to, right), c(to, left), c(from, left)];
    mesh.panel(a, b, e, f, p);
  };
  // Red paving in pieces of 7 m, with a dark band between them and a drain down both sides.
  const n = Math.round(line.length / 7);
  const step = line.length / n;
  for (let i = 0; i < n; i++) {
    flat(i * step, (i + 1) * step - 0.9, -arm.half + 0.9, arm.half - 0.9);
    flat((i + 1) * step - 0.9, (i + 1) * step, -arm.half + 0.9, arm.half - 0.9, BAND);
  }
  for (const k of [-1, 1]) {
    const [p, q] = [k * (arm.half - 0.9), k * (arm.half - 0.6)].sort((a, b) => a - b) as [number, number];
    flat(0, line.length, p, q, BAND);
    const [r, s] = [k * (arm.half - 0.6), k * arm.half].sort((a, b) => a - b) as [number, number];
    flat(0, line.length, r, s, EDGE);
  }
  for (const [from, to, off] of arm.fronts) canopies(site, line, from, to, off, y);

  for (const p of arm.lamps) lamp(site, at(...p), line, floor);

  // Between the lamps, benches and planters take turns down the middle, a little off the line people ride along.
  const free = (p: P, room: number): boolean => !streetBy(site, p, room);
  for (let d = 6, i = 0; d < line.length - 4; d += 9, i++) {
    const off = i % 2 ? 2.75 : -2.75;
    const p = spot(line, d, off);
    if (i % 3 === 0 || !free(p, 0.35)) continue;
    if (i % 3 === 1) {
      const [ux, uz] = line.t;
      for (const face of [-1, 1]) {
        const c = spot(line, d, off + face * 0.32);
        mesh.box(...c, ux, uz, 2.2, 0.44, floor + 0.38, floor + 0.44, BENCH, BENCH, true);
        const back = spot(line, d, off + face * 0.1);
        details.box(...back, ux, uz, 2.2, 0.05, floor + 0.55, floor + 0.9, BENCH);
        for (const k of [-1, 0, 1]) details.box(c[0] + ux * k * 0.95, c[1] + uz * k * 0.95, -uz, ux, 0.42, 0.05, floor, floor + (k ? 0.66 : 0.38), POST);
        for (const k of [-0.6, 0.55]) {
          const seat: P = [c[0] + ux * k, c[1] + uz * k];
          if ((i * 7 + face * 3 + (k > 0 ? 1 : 0)) % 3 === 0) seats?.push(seat[0], floor + 0.44, seat[1], Math.atan2(-line.n[0] * face, -line.n[1] * face));
        }
      }
      for (const k of [-0.8, 0, 0.8]) blockers.circles.push([p[0] + ux * k, p[1] + uz * k, 0.5, y - 0.5, floor + 0.9]);
    } else {
      mesh.turned(...p, [[0.75, floor - 0.1], [0.85, floor + 0.5], [0.72, floor + 0.5], [0.72, floor + 0.42]], 16, EDGE);
      mesh.floor(circle(...p, 0.73, 16), floor + 0.43, paint('#5a4a3a'));
      for (const [k, r] of [[0, 0.5], [1, 0.36], [2, 0.4], [3, 0.34]] as const) {
        const a = k * 2.1 + i;
        ball(details, [p[0] + (k ? Math.cos(a) * 0.36 : 0), floor + 0.5 + r * 0.7, p[1] + (k ? Math.sin(a) * 0.36 : 0)], [r, r, r], LEAVES, a, 8);
      }
    }
  }

  // Flags on strings, wall to wall, sagging a little.
  for (let d = 12, i = 0; d < line.length - 6; d += 17, i++) {
    const [a, b] = [spot(line, d, -arm.half - 0.2), spot(line, d + (i % 2 ? 6 : -4), arm.half + 0.2)];
    const high = y + 7.4;
    const point = (t: number): V3 => [a[0] + (b[0] - a[0]) * t, high - 4 * t * (1 - t) * 0.8, a[1] + (b[1] - a[1]) * t];
    const m = 16;
    for (let k = 0; k < m; k++) {
      const [p, q] = [point((k + 0.15) / m), point((k + 0.85) / m)];
      if (k % 4 === 0) bar(details, point(k / m), point((k + 4) / m), 0.012, POST);
      const tip: V3 = [(p[0] + q[0]) / 2, p[1] - 0.5, (p[2] + q[2]) / 2];
      const flag = FLAGS[(k + i) % FLAGS.length]!;
      for (const [u, v] of [[p, q], [q, p]] as const) {
        const first = details.vertex(tip, [0.05, 0], flag);
        details.vertex(u, [0, 0.1], flag);
        details.vertex(v, [0.1, 0.1], flag);
        details.triangle(first, first + 2, first + 1);
      }
    }
  }
};

/** A cast lamp post with a lantern on either side. */
function lamp(site: Site, [x, z]: P, line: Side, y: number): void {
  const { mesh, details } = site;
  mesh.turned(x, z, [[0.2, y - 0.1], [0.2, y + 0.3], [0.11, y + 0.55], [0.07, y + 0.7], [0.05, y + 3.5], [0, y + 3.9]], 10, POST);
  site.blockers.circles.push([x, z, 0.22, y - 0.5, y + 3]);
  for (const k of [-1, 1]) {
    const [ox, oz] = [x + line.t[0] * LANTERN.out * k, z + line.t[1] * LANTERN.out * k];
    details.tube([[x, y + 3.1, z], [(x + ox) / 2, y + 3.4, (z + oz) / 2], [ox, y + 3.35, oz]], 0.025, 5, POST);
    mesh.turned(ox, oz, [[0.12, y + 3.38], [0.24, y + 3.62], [0.22, y + 3.92]], 10, LAMP);
    details.turned(ox, oz, [[0.05, y + 3.3], [0.12, y + 3.38]], 6, POST);
    mesh.turned(ox, oz, [[0.3, y + 3.9], [0.27, y + 4], [0.08, y + 4.16], [0.03, y + 4.2], [0, y + 4.4]], 10, POST);
  }
}

/** Hipped canopies of orange tiles in front of a row of shops, about two shops to each. */
function canopies(site: Site, line: Side, from: number, to: number, off: number, y: number): void {
  const { mesh, details } = site;
  const k = Math.sign(off);
  const n = Math.max(1, Math.round((to - from) / 11.5));
  const step = (to - from) / n;
  const deep = 2.5;
  const [eave, high] = [y + 3.45, y + 4.75];
  for (let i = 0; i < n; i++) {
    const [a, b] = [from + i * step, from + (i + 1) * step];
    // One long roof, with a hip at each end of the row.
    const [ha, hb] = [i ? 0 : 1.5, i < n - 1 ? 0 : 1.5];
    const v = (d: number, out: number, h: number): V3 => { const [x, z] = spot(line, d, off - k * out); return [x, h, z]; };
    const face = (p: V3, q: V3, r: V3, s: V3, tone = TILES, on = mesh): void => (k > 0 ? on.panel(q, p, s, r, tone) : on.panel(p, q, r, s, tone));
    // The slope, its two hips, and boards underneath.
    face(v(a, deep, eave), v(b, deep, eave), v(b - hb, 0, high), v(a + ha, 0, high));
    for (const [d, e] of [[a, a + ha], [b, b - hb]] as const) {
      if (d === e) continue;
      const corners: V3[] = [v(d, deep, eave), v(d, 0, eave), v(e, 0, high)];
      const first = mesh.vertex(corners[0]!, [0, 0], TILES);
      mesh.vertex(corners[1]!, [1, 0], TILES);
      mesh.vertex(corners[2]!, [1, 0.8], TILES);
      if ((d === a) === k > 0) mesh.triangle(first, first + 2, first + 1);
      else mesh.triangle(first, first + 1, first + 2);
    }
    face(v(b, deep, eave - 0.02), v(a, deep, eave - 0.02), v(a, 0, eave - 0.02), v(b, 0, eave - 0.02), WOOD);
    // A small gable in the middle, over the way in.
    const m = (a + b) / 2;
    const [w, up] = [2.1, y + 5];
    face(v(m - w, deep + 0.35, eave), v(m, deep + 0.35, up), v(m, 0.2, up), v(m - w, 0.2, eave), TILES);
    face(v(m, deep + 0.35, up), v(m + w, deep + 0.35, eave), v(m + w, 0.2, eave), v(m, 0.2, up), TILES);
    face(v(m, deep + 0.35, up), v(m - w, deep + 0.35, eave), v(m - w, 0.2, eave), v(m, 0.2, up), WOOD);
    face(v(m + w, deep + 0.35, eave), v(m, deep + 0.35, up), v(m, 0.2, up), v(m + w, 0.2, eave), WOOD);
    const [p, q] = [v(a, deep, eave), v(b, deep, eave)];
    mesh.box((p[0] + q[0]) / 2, (p[2] + q[2]) / 2, line.t[0], line.t[1], b - a, 0.12, eave - 0.22, eave + 0.02, TIMBER, TIMBER, true);
    for (const d of i < n - 1 ? [a + 0.2, m] : [a + 0.2, m, b - 0.2]) {
      const [x, z] = spot(line, d, off - k * (deep - 0.15));
      if (streetBy(site, [x, z], 0.3)) continue;
      mesh.box(x, z, line.t[0], line.t[1], 0.2, 0.2, y + 1, eave - 0.1, TIMBER);
      mesh.box(x, z, line.t[0], line.t[1], 0.36, 0.36, y, y + 1.05, PLINTH, EDGE);
      site.blockers.circles.push([x, z, 0.22, y - 0.5, eave]);
      for (const s of [-1, 1]) if ((d !== a + 0.2 || s > 0) && (d !== b - 0.2 || s < 0)) {
        const [ex, ez] = spot(line, d + s * 0.6, off - k * (deep - 0.15));
        details.tube([[x, eave - 0.85, z], [ex, eave - 0.2, ez]], 0.045, 4, TIMBER);
      }
    }
    for (const d of [along([a, 0], [b, 0], 0.25)[0], along([a, 0], [b, 0], 0.75)[0]]) details.floor(circle(...spot(line, d, off - k * 1.3), 0.16, 8), eave - 0.05, LAMP, [], true);
  }
}

const BLUE = paint('#3d5674', 'metal');
const LIGHT_BLUE = paint('#8fa9c0');

/** A blue steel gate across the end of an arm: two square posts, an arch and a gable with a round window. */
const gate = (tile: string, middle: P, across: P) => (site: Site): void => {
  const { mesh, details } = site;
  const at = placed(tile);
  const [cx, cz] = at(...middle);
  const y = groundAt(site, cx, cz);
  const [ux, uz] = [across[0], -across[1]];
  const v = (d: number, h: number, out: number): V3 => [cx + ux * d - uz * out, y + h, cz + uz * d + ux * out];
  const half = 3.7;
  for (const k of [-1, 1]) {
    const [x, , z] = v(k * half, 0, 0);
    mesh.box(x, z, ux, uz, 0.95, 0.95, y - 0.1, y + 5, BLUE);
    mesh.box(x, z, ux, uz, 1.15, 1.15, y - 0.1, y + 0.7, PLINTH);
    mesh.box(x, z, ux, uz, 1.25, 1.25, y + 5, y + 5.25, LIGHT_BLUE, LIGHT_BLUE, true);
  }
  // The arch below, the slopes of the gable above.
  const n = 14;
  const low = (d: number): number => 3.7 + 1.35 * Math.sqrt(Math.max(0, 1 - (d / 3.25) ** 2));
  const high = (d: number): number => 7.1 - 0.47 * Math.abs(d);
  for (let i = 0; i < n; i++) {
    const [d0, d1] = [-3.25 + (6.5 * i) / n, -3.25 + (6.5 * (i + 1)) / n];
    for (const out of [-0.28, 0.28]) {
      const [a, b] = out > 0 ? [d0, d1] : [d1, d0];
      mesh.panel(v(a, low(a), out), v(b, low(b), out), v(b, high(b), out), v(a, high(a), out), BLUE);
    }
    mesh.panel(v(d1, low(d1), 0.28), v(d0, low(d0), 0.28), v(d0, low(d0), -0.28), v(d1, low(d1), -0.28), BLUE);
  }
  for (const k of [-1, 1]) {
    const [a, b] = k < 0 ? [-half - 0.8, 0] : [0, half + 0.8];
    mesh.panel(v(a, high(a) + 0.12, 0.5), v(b, high(b) + 0.12, 0.5), v(b, high(b) + 0.12, -0.5), v(a, high(a) + 0.12, -0.5), LIGHT_BLUE);
    mesh.tube([v(a, high(a) + 0.05, 0.45), v(b, high(b) + 0.05, 0.45)], 0.09, 4, LIGHT_BLUE);
    mesh.tube([v(a, high(a) + 0.05, -0.45), v(b, high(b) + 0.05, -0.45)], 0.09, 4, LIGHT_BLUE);
  }
  for (const k of [-1, 1]) {
    const way = { nx: -uz * k, nz: ux * k };
    const disc = (d: number, h: number, wide: number, tall: number, out: number, p: typeof BLUE): void => {
      const c = details.vertex(v(d, h, out * k), [0.5, 0.5], p);
      for (let i = 0; i <= 24; i++) details.vertex(v(d + Math.cos((i / 12) * Math.PI) * wide * k, h + Math.sin((i / 12) * Math.PI) * tall, out * k), [0.5, 0.5], p);
      for (let i = 1; i <= 24; i++) details.triangle(c, c + i, c + i + 1);
    };
    disc(0, 6.05, 0.42, 0.42, 0.32, LIGHT_BLUE);
    disc(0, 6.05, 0.3, 0.3, 0.34, paint('#d5d2c6', 'plain', 'lamp'));
    disc(0, 4.8, 2.35, 0.62, 0.44, LIGHT_BLUE);
    disc(0, 4.8, 2.22, 0.5, 0.46, paint('#d5d2c6'));
    const [x, , z] = v(0, 0, 0.44 * k);
    lettering(details, 'TOA PAYOH CENTRAL', x, z, way, y + 4.55, 0.5, { ...paint('#d5d2c6'), accent: 'charcoal' }, 3.8);
  }
};

/** A row of steel hoops where the mall opens to the road, far enough apart for a bike. */
function hoops(site: Site): void {
  const at = placed('116_136');
  const s = sides([at(29860, 34893), at(29874, 34893)])[0]!;
  const y = groundAt(site, ...s.a) + PAVED;
  for (let d = 1; d < s.length; d += 2.4) {
    const [p, q] = [spot(s, d - 0.35), spot(s, d + 0.35)];
    if (streetBy(site, spot(s, d), 0.5)) continue;
    site.mesh.tube([[p[0], y - 0.1, p[1]], [p[0], y + 0.8, p[1]], [q[0], y + 0.8, q[1]], [q[0], y - 0.1, q[1]]], 0.04, 6, STEEL);
    site.blockers.walls.push([...p, ...q, y - 0.5, y + 0.85]);
  }
}

export default {
  models: [
    ...Object.entries(ARMS).map(([name, arm]) => ({ name: `Toa Payoh mall, ${name}`, tile: arm.tile, build: mall(arm) })),
    { name: 'Toa Payoh mall gate, west', tile: '115_137', build: gate('115_137', [29607, 35073.4], [0, 1]) },
    { name: 'Toa Payoh mall gate, south', tile: '116_136', build: gate('116_136', [29868.5, 34902], [1, 0]) },
    { name: 'Toa Payoh mall gate, library', tile: '116_136', build: gate('116_136', [29868.5, 35055], [1, 0]) },
    { name: 'Toa Payoh mall hoops', tile: '116_136', build: hoops },
  ],
} satisfies Landmark;
