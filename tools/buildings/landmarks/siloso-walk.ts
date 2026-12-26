/**
 * The low buildings along Siloso Beach Walk, after photos of November 2023: white pavilions with
 * screens of patterned blocks, timber beach bars, painted stalls round the bazaar square, white
 * peaked tents, the frame of a swing ride and the dark play tower with its steel slides.
 * Guessed: which of the mapped huts is which, where exactly the play tower and the tents stand,
 * and the names on the boards.
 */
import { worldToTile } from '../../../src/world/grid.ts';
import { lettering } from '../../hdb/kit.ts';
import type { Site } from '../generic.ts';
import type { Paint, V3 } from '../mesh.ts';
import { area, boundingBox, contains, inset, orient, rectangle, tidy, type P, type Ring } from '../shape.ts';
import { lowest, sides, spot, type Side } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { DARK, groundAt, mix, paint, steps } from './kit.ts';
import { streetBy } from './marina-kit.ts';
import { shops } from './sentosa-kit.ts';

const WHITE = paint('#e4e1d8');
const POST = paint('#6b4f3a', 'metal');
const TIMBER = paint('#8a6748', 'metal');
const RATTAN = paint('#b08d5f', 'metal');
const STEEL = paint('#c9cdce', 'metal');

const block = (site: Site, [x, z]: P, radius: number, y: number, top: number): void => { site.blockers.circles.push([x, z, radius, y - 0.5, top]); };

/** A screen of patterned white blocks. */
function screen(site: Site, s: Side, from: number, to: number, y0: number, y1: number, out: number): void {
  site.mesh.wall(spot(s, from, out), spot(s, to, out), y0, y1, paint('#e4e1d8', 'breeze'));
}

/** A white pavilion: flat eaves on timber posts, folding doors, and screens of patterned blocks. */
function pavilion(site: Site, tile: string, id: string, name?: string, tall = 3.3): void {
  const { mesh, details } = site;
  const ring = tidy(site.city.outline(tile, id), 0.8);
  const y = lowest(site, ring);
  const top = y + tall;
  const all = sides(ring);
  const longest = Math.max(...all.map((s) => s.length));
  all.forEach((s, i) => {
    if (s.length < 5 || i % 3 === 2) {
      mesh.wall(s.a, s.b, y - 0.3, top, WHITE);
      if (s.length > 2.4) screen(site, s, 0.3, s.length - 0.3, y + 0.35, top - 0.3, 0.05);
      return;
    }
    // Patterned blocks at both ends, and the open front between them.
    const end = Math.min(2.4, s.length * 0.2);
    for (const [u, v] of [[0, end], [s.length - end, s.length]] as const) { mesh.wall(spot(s, u), spot(s, v), y - 0.3, top, WHITE); screen(site, s, u + 0.1, v - 0.1, y + 0.2, top - 0.2, 0.05); }
    shops(site, [spot(s, end), spot(s, s.length - end)], y, top, `${id}/${i}`, { rooms: ['cafe', 'eatery', 'bar'], metal: '#6b4f3a', stone: '#e4e1d8', bay: 5, deep: 5 });
  });
  const eaves = inset(ring, -1.5);
  mesh.prism(eaves, top, top + 0.28, WHITE, paint('#c9c7be', 'roof'), true);
  // A screen stands on the edge of the roof along the front, with the name on it.
  const front = all.reduce((a, b) => (b.length > a.length ? b : a));
  const [f0, f1] = [front.length * 0.08, front.length * 0.92];
  screen(site, front, f0, f1, top + 0.28, top + 1.35, 1.2);
  mesh.wall(spot(front, f1, 1.1), spot(front, f0, 1.1), top + 0.28, top + 1.35, WHITE);
  if (name) {
    const [x, z] = spot(front, front.length / 2, 1.34);
    lettering(details, name, x, z, { nx: front.n[0], nz: front.n[1] }, top + 0.5, 0.62, paint('#3f4a4e', 'plain', 'charcoal'), longest * 0.6);
  }
  for (const s of all) for (let u = 0.6; u < s.length; u += 4.4) {
    const p = spot(s, u, 1.25);
    if (streetBy(site, p, 0.7)) continue;
    mesh.box(p[0], p[1], s.t[0], s.t[1], 0.2, 0.2, y - 0.2, top + 0.02, POST);
    block(site, p, 0.15, y, top);
  }
}

/** Whether an outline is near enough a rectangle to be roofed as one. */
const boxy = (ring: Ring): boolean => { const b = boundingBox(ring); return area(ring) > b.along * b.across * 4 * 0.8; };

/** A hipped roof over a rectangle, with a short ridge and wide eaves. */
function hat(site: Site, ring: Ring, out: number, y: number, rise: number, p: Paint): void {
  const { mesh } = site;
  const b = boundingBox(ring);
  const [l, w] = [b.along + out, b.across + out];
  if (!boxy(ring)) {
    const [low, high] = [inset(ring, -out), inset(ring, 1.4)];
    mesh.floor(low, y, POST, [], true);
    mesh.walls(low, y, y + 0.16, p);
    if (high.length === low.length) mesh.loft(low, y + 0.16, high, y + 1.7, p);
    mesh.floor(high.length === low.length ? high : low, high.length === low.length ? y + 1.7 : y + 0.16, p);
    return;
  }
  const eaves = orient(rectangle(b.cx, b.cz, b.ux, b.uz, l, w));
  const ridge = orient(rectangle(b.cx, b.cz, b.ux, b.uz, Math.max(0.15, l - w + 0.15), 0.15));
  mesh.floor(eaves, y, POST, [], true);
  mesh.walls(eaves, y, y + 0.16, p);
  mesh.loft(eaves, y + 0.16, ridge, y + rise, p);
  mesh.floor(ridge, y + rise, p);
}

/** An open bar under a big shingled roof: timber posts, a counter, and rattan chairs round low tables. */
function bar(site: Site, tile: string, id: string, roofing: string, name?: string): void {
  const { mesh, details } = site;
  const ring = tidy(site.city.outline(tile, id), 1);
  const b = boundingBox(ring);
  const y = lowest(site, ring);
  const at = (u: number, v: number): P => [b.cx + b.ux * u - b.uz * v, b.cz + b.uz * u + b.ux * v];
  const eaves = y + 3;
  hat(site, ring, 0.9, eaves, Math.min(3.4, 1.1 + b.across * 0.42), paint(roofing, 'metal'));
  const n = Math.max(1, Math.round((b.along * 2) / 4.2));
  const feet = boxy(ring)
    ? Array.from({ length: n + 1 }, (_, i) => [-b.across, b.across].map((v) => at(-b.along + (i / n) * b.along * 2, v))).flat()
    : sides(ring).flatMap((s) => Array.from({ length: Math.max(1, Math.round(s.length / 4.2)) }, (_, i) => spot(s, (i / Math.max(1, Math.round(s.length / 4.2))) * s.length)));
  for (const p of feet) {
    if (streetBy(site, p, 0.6)) continue;
    mesh.box(p[0], p[1], b.ux, b.uz, 0.24, 0.24, y - 0.3, eaves + 0.05, POST);
    block(site, p, 0.18, y, eaves);
  }
  const middle = at(0, 0);
  const inside = (p: P): boolean => contains(ring, ...p);
  if (inside(middle) && !streetBy(site, middle, b.across * 0.35 + 1)) {
    const [l, w] = [b.along * 0.9, Math.min(3.2, b.across * 0.7)];
    mesh.box(middle[0], middle[1], b.ux, b.uz, l, w, y, y + 1.05, TIMBER, paint('#4c3a2e'));
    mesh.box(middle[0], middle[1], b.ux, b.uz, l * 0.8, w * 0.4, y + 1.05, eaves, paint('#5a4332', 'metal'));
    site.blockers.rings.push({ points: rectangle(middle[0], middle[1], b.ux, b.uz, l / 2, w / 2), bottom: y - 0.5, top: y + 1.4 });
  }
  for (let i = 0; i < n; i++) for (const v of [-0.78, 0.78]) {
    const [x, z] = at(-b.along + ((i + 0.5) / n) * b.along * 2, v * b.across);
    if (b.across < 3 || !inside([x, z]) || streetBy(site, [x, z], 1.2)) continue;
    details.turned(x, z, [[0.45, y + 0.68], [0.45, y + 0.74], [0, y + 0.74]], 8, POST);
    details.turned(x, z, [[0.05, y], [0.05, y + 0.7]], 5, DARK);
    for (const e of [-1, 1]) details.box(x + b.ux * e * 0.85, z + b.uz * e * 0.85, b.ux, b.uz, 0.5, 0.52, y + 0.2, y + 0.46, RATTAN), details.box(x + b.ux * e * 1.08, z + b.uz * e * 1.08, b.ux, b.uz, 0.08, 0.52, y + 0.46, y + 0.88, RATTAN);
  }
  if (name && boxy(ring)) for (const e of [-1, 1]) {
    const p = at(0, e * (b.across + 0.94));
    const face = { nx: -b.uz * e, nz: b.ux * e };
    details.box(p[0], p[1], b.ux, b.uz, Math.min(6, b.along * 1.4), 0.1, eaves - 0.5, eaves + 0.14, paint('#4c3a2e'), POST, true);
    lettering(details, name, p[0] + face.nx * 0.08, p[1] + face.nz * 0.08, face, eaves - 0.38, 0.4, paint('#4c3a2e', 'plain', 'white'), Math.min(5.6, b.along * 1.3));
  }
}

/** A row of flat-roofed stalls, each painted another colour, with awnings and a big board above. */
function stalls(site: Site, tile: string, id: string, name?: string): void {
  const { mesh, details } = site;
  const ring = tidy(site.city.outline(tile, id), 0.8);
  const y = lowest(site, ring);
  const colours = ['#2f8f8c', '#c9793a', '#d9a93c', '#b5503c', '#4a7fa0'];
  const top = y + 3.4;
  let k = 0;
  const all = sides(ring);
  all.forEach((s, i) => {
    if (s.length < 4.5) return mesh.wall(s.a, s.b, y - 0.3, top + 0.7, paint(colours[(k++) % 5]!));
    shops(site, [s.a, s.b], y, y + 2.9, `${id}/${i}`, { rooms: ['cafe', 'provisions', 'cloth', 'bar'], metal: '#33383b', stone: '#d2cfc6', bay: 4.5, deep: 4 });
    const n = Math.max(1, Math.round(s.length / 5));
    for (let j = 0; j < n; j++, k++) {
      const [u, v] = [(j / n) * s.length, ((j + 1) / n) * s.length];
      const p = paint(colours[k % 5]!, 'metal');
      mesh.wall(spot(s, u), spot(s, v), y + 2.9, top + 0.7, p);
      const [a, b, c, d] = [spot(s, u + 0.2, 0.02), spot(s, v - 0.2, 0.02), spot(s, v - 0.2, 1.3), spot(s, u + 0.2, 1.3)];
      const awning = paint(colours[(k + 2) % 5]!);
      for (const under of [false, true]) {
        const q: V3[] = [[a[0], y + 3, a[1]], [d[0], y + 2.5, d[1]], [c[0], y + 2.5, c[1]], [b[0], y + 3, b[1]]];
        if (under) q.reverse();
        details.panel(q[0]!, q[1]!, q[2]!, q[3]!, awning);
      }
    }
  });
  mesh.floor(ring, top + 0.2, paint('#a9a79f', 'roof'));
  const inner = inset(ring, 0.12);
  inner.forEach((a, i) => mesh.wall(inner[(i + 1) % inner.length]!, a, top + 0.2, top + 0.7, WHITE));
  if (name) {
    const s = all.reduce((a, b) => (b.length > a.length ? b : a));
    const [x, z] = spot(s, s.length / 2, -0.4);
    for (const u of [0.2, 0.5, 0.8]) { const p = spot(s, s.length * u, -0.5); mesh.box(p[0], p[1], s.t[0], s.t[1], 0.14, 0.14, top, top + 2.3, DARK); }
    for (const e of [-1, 1]) lettering(mesh, name, x, z, { nx: s.n[0] * e, nz: s.n[1] * e }, top + 1.2, 1.1, paint('#d8d5cb', 'plain', 'charcoal'), s.length * 0.8);
  }
}

/** Two floors in white with glass balconies all round, as on the club by the bazaar. */
function club(site: Site, tile: string, id: string): void {
  const { mesh, details } = site;
  const ring = tidy(site.city.outline(tile, id), 0.8);
  const y = lowest(site, ring);
  const up = y + 4.2;
  const top = y + 7.8;
  sides(ring).forEach((s, i) => {
    if (s.length < 5) mesh.wall(s.a, s.b, y - 0.3, up, WHITE);
    else shops(site, [s.a, s.b], y, up - 0.5, `${id}/${i}`, { rooms: ['eatery', 'bar', 'cafe'], metal: '#3a3f41', stone: '#e4e1d8', bay: 6, deep: 6 });
    if (s.length >= 5) mesh.wall(s.a, s.b, up - 0.5, up, WHITE);
  });
  const deck = inset(ring, -1.1);
  mesh.prism(deck, up, up + 0.3, WHITE, paint('#a9a79f', 'roof'), true);
  const inner = inset(ring, 1.6);
  mesh.walls(inner, up + 0.3, top, paint('#8fa6ac', 'curtain', 'aluminium', 21));
  mesh.prism(inset(ring, -0.4), top, top + 0.35, WHITE, paint('#c9c7be', 'roof'), true);
  for (const s of sides(deck)) {
    mesh.wall(spot(s, 0, -0.1), spot(s, s.length, -0.1), up + 0.3, up + 1.35, paint('#a9c0c4', 'metal'));
    mesh.wall(spot(s, s.length, -0.12), spot(s, 0, -0.12), up + 0.3, up + 1.35, paint('#a9c0c4', 'metal'));
    for (let u = 0; u < s.length; u += 1.6) { const p = spot(s, u, -0.06); details.box(p[0], p[1], s.t[0], s.t[1], 0.06, 0.06, up + 0.3, up + 1.42, STEEL); }
    for (let u = 1; u < s.length; u += 7) { const p = spot(s, u, -1.6); mesh.box(p[0], p[1], s.t[0], s.t[1], 0.22, 0.22, up + 0.3, top, WHITE); }
  }
}

/** Rows of benches that climb away from the sea, with a slatted timber back. */
function stand(site: Site, tile: string, id: string): void {
  const { mesh } = site;
  const ring = tidy(site.city.outline(tile, id), 1);
  const b = boundingBox(ring);
  const y = lowest(site, ring);
  // Across, towards the sea in the south.
  const sea = b.ux > 0 ? 1 : -1;
  const at = (u: number, v: number): P => [b.cx + b.ux * u - b.uz * v * sea, b.cz + b.uz * u + b.ux * v * sea];
  const rows = Math.max(6, Math.round((b.across * 2) / 1.6));
  // Only where the outline has it, since the real one bends with the shore.
  const n = Math.max(1, Math.round((b.along * 2) / 3));
  const wide = (b.along * 2) / n;
  const deep = (b.across * 2) / rows;
  const inside = (i: number, k: number): boolean => {
    const p = at(-b.along + (k + 0.5) * wide, b.across - (i + 0.5) * deep);
    return i >= 0 && i < rows && contains(ring, ...p) && !streetBy(site, p, 3.2);
  };
  const runs = (test: (k: number) => boolean, draw: (from: number, to: number) => void): void => {
    for (let k = 0, from = -1; k <= n; k++) {
      if (k < n && test(k)) { if (from < 0) from = k; continue; }
      if (from >= 0) draw(-b.along + from * wide, -b.along + k * wide);
      from = -1;
    }
  };
  for (let i = 0; i < rows; i++) {
    const v = b.across - (i + 0.5) * deep;
    const h = y + 0.45 + i * 0.34;
    runs((k) => inside(i, k), (u0, u1) => {
      mesh.box(...at((u0 + u1) / 2, v), b.ux, b.uz, u1 - u0, deep + 0.02, y - 0.3, h, i % 2 ? paint('#9a9a94') : paint('#84705a', 'metal'));
      site.blockers.rings.push({ points: rectangle(...at((u0 + u1) / 2, v), b.ux, b.uz, (u1 - u0) / 2, deep / 2), bottom: y - 0.5, top: h + 1 });
    });
    runs((k) => inside(i, k) && !inside(i + 1, k), (u0, u1) => mesh.box(...at((u0 + u1) / 2, v - deep / 2 - 0.1), b.ux, b.uz, u1 - u0, 0.3, y - 0.3, h + 1.2, POST));
  }
}

/** The nearest place with `room` metres free of roads, paths and buildings. */
function clearing(site: Site, [x, z]: P, room: number): P {
  const { city, dx, dz } = site;
  const { tx, ty } = worldToTile(x - dx, z - dz);
  const walls = [-1, 0, 1].flatMap((i) => [-1, 0, 1].flatMap((j) => city.blocks(tx + i, ty + j))).map((b) => b.ring);
  for (let r = 0; r < 40; r += 1) for (let i = 0; i < Math.max(1, r * 4); i++) {
    const a = (i / Math.max(1, r * 4)) * Math.PI * 2;
    const p: P = [x + Math.cos(a) * r, z + Math.sin(a) * r];
    if (streetBy(site, p, room)) continue;
    const around = steps(16).map((k): P => [p[0] + Math.cos(k * Math.PI * 2) * room, p[1] + Math.sin(k * Math.PI * 2) * room]);
    if (around.every((q) => !city.isWater(q[0] - dx, q[1] - dz) && !city.isRoad(q[0] - dx, q[1] - dz) && !walls.some((w) => contains(w, q[0] - dx, q[1] - dz)))) return p;
  }
  return [x, z];
}

/** White peaked tents in a row on the sand. */
function tents(site: Site, [x, z]: P, [ux, uz]: P, many: number): void {
  const { mesh } = site;
  const cloth = paint('#ebe9e2');
  for (let i = 0; i < many; i++) {
    const [cx, cz] = [x + ux * i * 5.2, z + uz * i * 5.2];
    if (streetBy(site, [cx, cz], 3.4) || site.city.isWater(cx - site.dx, cz - site.dz)) continue;
    const y = groundAt(site, cx, cz);
    const ring = orient(rectangle(cx, cz, ux, uz, 2.55, 2.55));
    for (const c of ring) {
      const p: P = [mix(c[0], cx, 0.03), mix(c[1], cz, 0.03)];
      mesh.box(p[0], p[1], ux, uz, 0.1, 0.1, y - 0.3, y + 2.5, STEEL);
      block(site, p, 0.08, y, y + 2.5);
    }
    const waist = ring.map((c): P => [mix(c[0], cx, 0.62), mix(c[1], cz, 0.62)]);
    mesh.walls(ring, y + 2.2, y + 2.5, cloth);
    mesh.floor(ring, y + 2.45, cloth, [], true);
    mesh.loft(ring, y + 2.5, waist, y + 3.5, cloth);
    mesh.pyramid(waist, y + 3.5, [cx, y + 5, cz], cloth);
  }
}

/** The steel frame that swings riders up on ropes: two crossed pairs of poles behind a low fence. */
function swing(site: Site, near: P, [ux, uz]: P): void {
  const { mesh, details } = site;
  const [x, z] = clearing(site, near, 7);
  const y = groundAt(site, x, z);
  const at = (u: number, v: number, h: number): V3 => [x + ux * u - uz * v, y + h, z + uz * u + ux * v];
  const pole = paint('#dfe2e2', 'metal');
  for (const v of [-2.6, 2.6]) for (const e of [-1, 1]) {
    mesh.tube([at(e * 5.5, v, 0), at(-e * 6, v * 0.5, 14)], 0.17, 8, pole);
    mesh.tube([at(e * 5.5, v, 0), at(e * 6, v * 0.5, 14)], 0.14, 8, pole);
    const f = at(e * 5.5, v, 0);
    block(site, [f[0], f[2]], 0.6, y, y + 3);
  }
  for (const e of [-1, 1]) mesh.tube([at(e * 6, -1.3, 14), at(e * 6, 1.3, 14)], 0.12, 6, pole);
  mesh.tube(steps(12).map((k): V3 => at(mix(-6, 6, k), 0, 14 - 3.4 * (1 - (2 * k - 1) ** 2))), 0.05, 4, paint('#c9a24a'));
  const fence = orient(rectangle(x, z, ux, uz, 7, 4));
  for (const s of sides(fence)) for (let u = 0; u < s.length - 0.1; u += 2) {
    const p = spot(s, u + 1);
    if (streetBy(site, p, 1.4)) continue;
    details.box(p[0], p[1], s.t[0], s.t[1], 1.94, 0.05, y + 0.1, y + 1.05, paint('#2c4a7c'), paint('#2c4a7c'), true);
    site.blockers.walls.push([p[0] - s.t[0], p[1] - s.t[1], p[0] + s.t[0], p[1] + s.t[1], y - 0.5, y + 1.1]);
  }
}

/** Three dark timber towers of sticks joined by net tunnels, with steel tube slides winding down. */
function playTower(site: Site, near: P, [ux, uz]: P): void {
  const { mesh, details } = site;
  const [x, z] = clearing(site, near, 9.5);
  const y = groundAt(site, x, z);
  const at = (u: number, v: number, h: number): V3 => [x + ux * u - uz * v, y + h, z + uz * u + ux * v];
  const stick = paint('#4a4038', 'metal');
  const towers: [number, number, number, number][] = [[0, 0, 2.3, 11], [8.5, 1.5, 1.7, 6], [-7.5, -1, 1.7, 5.4]];
  for (const [u, v, r, h] of towers) {
    const c = at(u, v, 0);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      mesh.tube([at(u + Math.cos(a) * r, v + Math.sin(a) * r, -0.2), at(u + Math.cos(a + 0.12) * r, v + Math.sin(a + 0.12) * r, h)], 0.09, 5, stick);
    }
    for (let f = 2.4; f <= h; f += 2.7) mesh.turned(c[0], c[2], [[0, y + f - 0.12], [r + 0.1, y + f - 0.12], [r + 0.1, y + f], [0, y + f]], 12, stick);
    // Slats lean outwards round the cabin at the top, like a nest.
    mesh.turned(c[0], c[2], [[r + 0.1, y + h - 1.9], [r + 0.7, y + h - 0.3]], 14, paint('#6a5a4b', 'louvred'), [6, 1]);
    mesh.turned(c[0], c[2], [[r + 0.7, y + h - 0.3], [r + 0.1, y + h - 1.9]], 14, stick, [6, 1]);
    for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; details.tube([at(u + Math.cos(a) * (r + 0.1), v + Math.sin(a) * (r + 0.1), 0.4 + (i % 4)), at(u + Math.cos(a + 0.5) * (r + 0.1), v + Math.sin(a + 0.5) * (r + 0.1), h - 1.8)], 0.05, 4, stick); }
    mesh.pyramid(orient(Array.from({ length: 8 }, (_, i): P => { const a = (i / 8) * Math.PI * 2; const p = at(u + Math.cos(a) * (r + 0.5), v + Math.sin(a) * (r + 0.5), 0); return [p[0], p[2]]; })), y + h - 0.3, [c[0], y + h + 1.1, c[2]], paint('#6a5a4b', 'metal'));
    block(site, [c[0], c[2]], r + 0.2, y, y + h);
  }
  for (const [u, v, , h] of towers.slice(1)) mesh.tube([at(u, v, h - 1.4), at(u / 2, v / 2, h + 0.4), at(Math.sign(u) * 1.8, 0, h + 1.8)], 0.75, 8, paint('#7d7267', 'louvred'));
  const chute = paint('#c3c8ca', 'metal');
  const slides: V3[][] = [
    [[1.6, 1.6, 8.6], [4.5, 4.6, 8.2], [7.5, 7, 6.6], [7.8, 9.4, 4.8], [5.2, 10, 3.2], [3.4, 11.4, 1.6], [3.2, 13.4, 0.55], [3.2, 14.6, 0.45]],
    [[-1.6, 1.8, 5.8], [-3.6, 4.4, 4.6], [-6, 6.4, 3], [-8.8, 7.2, 1.4], [-11, 7.4, 0.5], [-12, 7.4, 0.45]],
  ];
  for (const path of slides) {
    // Rounded through the corners.
    const smooth = steps((path.length - 1) * 5).map((k): V3 => {
      const f = Math.min(path.length - 1.0001, k * (path.length - 1));
      const i = Math.floor(f);
      const t = f - i;
      const g = (j: number): V3 => path[Math.min(path.length - 1, Math.max(0, j))]!;
      const c = [0, 1, 2].map((d) => 0.5 * (2 * g(i)[d]! + (g(i + 1)[d]! - g(i - 1)[d]!) * t + (2 * g(i - 1)[d]! - 5 * g(i)[d]! + 4 * g(i + 1)[d]! - g(i + 2)[d]!) * t * t + (3 * g(i)[d]! - g(i - 1)[d]! - 3 * g(i + 1)[d]! + g(i + 2)[d]!) * t ** 3));
      return at(c[0]!, c[1]!, c[2]!);
    });
    mesh.tube(smooth, 0.48, 9, chute);
    for (const p of smooth.filter((_, i) => i % 6 === 3)) if (p[1] - y > 1.5) mesh.box(p[0], p[2], 1, 0, 0.12, 0.12, y - 0.2, p[1] - 0.4, stick);
    for (const p of smooth) if (p[1] - y < 1.9) block(site, [p[0], p[2]], 0.55, y, y + 1.6);
  }
}

/** A low fence of three rails beside the road. */
function rails(site: Site, line: P[]): void {
  for (const s of sides(line).slice(0, -1)) for (let u = 0; u + 2 <= s.length; u += 2) {
    const p = spot(s, u + 1);
    if (streetBy(site, p, 1.2)) continue;
    const y = groundAt(site, ...p);
    for (const h of [0.35, 0.65, 0.95]) site.details.box(p[0], p[1], s.t[0], s.t[1], 2, 0.05, y + h - 0.07, y + h + 0.07, TIMBER, TIMBER, true);
    site.mesh.box(...spot(s, u), s.t[0], s.t[1], 0.12, 0.12, y - 0.2, y + 1.1, POST);
    site.blockers.walls.push([...spot(s, u), ...spot(s, u + 2), y - 0.5, y + 1.1]);
  }
}

const why = 'Modelled by hand in siloso-walk.ts';
const HIDDEN = ['baba47d8', '9deb67b8', '6baf7c72', '43e7947e', '84ad25f6', '6cfe73c7', 'a62f4a87', 'ffcf44f7', '08c1130e', 'e7a86b01', '20fce458', '35956ee5', '2c6b3a7f', 'e27e0955', '1e645b78', '13324d22', '48045376', 'b0b6c428', 'b1433fe2', '7cb1eaaf'];
/** Small huts: the map says nothing of their height, so they had come out as tall as houses. */
const HUTS: Record<string, [height: number, roof: string, wall: string]> = {
  '805e9d2b': [6, '#7a5a48', '#d8d2c2'], ed1abc17: [6, '#7a5a48', '#d8d2c2'], '5118f6b3': [3.8, '#6e5a45', '#b89b74'], '7db33e5c': [3.8, '#6e5a45', '#b89b74'],
  dc388b4f: [4.6, '#6e5a45', '#d8d2c2'], a9a463e4: [5, '#6e5a45', '#d8d2c2'], a0317e02: [3.8, '#5d6f57', '#b89b74'], c666dbb9: [3.4, '#6e5a45', '#b89b74'],
  '6fa1d47d': [4.6, '#5d6f57', '#dcd8cc'], '1655c2bc': [4, '#5d6f57', '#b89b74'], ba89d0c6: [5.4, '#6e5a45', '#a98660'], '9425564e': [5, '#5d6f57', '#dcd8cc'],
  '08236049': [5, '#6e5a45', '#b89b74'], e447cf9f: [3.6, '#6e5a45', '#b89b74'], fe23d181: [5.6, '#6e5a45', '#dcd8cc'], '3accdd95': [4.6, '#6e5a45', '#b89b74'],
  '85e40b0e': [3.6, '#6e5a45', '#b89b74'],
  ccc71ea4: [3.4, '#6e5a45', '#b89b74'], b720db23: [3.4, '#6e5a45', '#b89b74'], '19a94086': [3.6, '#6e5a45', '#b89b74'], '7cdf2111': [4.8, '#5d6f57', '#dcd8cc'],
  '7bc88daf': [5, '#5d6f57', '#a98660'], ef9185aa: [4.2, '#6e5a45', '#b89b74'], bb9e13c7: [3.4, '#6e5a45', '#b89b74'], c2704f71: [3.8, '#5d6f57', '#b89b74'],
  c4f922a2: [3.4, '#6e5a45', '#b89b74'], '93d29722': [4.6, '#7fa63c', '#dcd8cc'], '54d0fd2f': [3.8, '#7fa63c', '#dcd8cc'], abe2cba5: [4.4, '#7fa63c', '#dcd8cc'],
  c2db6025: [4, '#7fa63c', '#dcd8cc'], '097da963': [3.8, '#7fa63c', '#dcd8cc'], '6961f53f': [4.6, '#7fa63c', '#dcd8cc'],
  '23055f11': [3.8, '#6e5a45', '#dcd8cc'], '332f762d': [3.8, '#6e5a45', '#b89b74'], '423aafd9': [4.6, '#6e5a45', '#dcd8cc'], '447bdf46': [4.6, '#5d6f57', '#b89b74'],
  '81bd3dad': [4.4, '#5d6f57', '#b89b74'], eda47754: [3.8, '#6e5a45', '#dcd8cc'],
};

export default {
  models: [
    { name: 'Siloso: white pavilion with patterned blocks', tile: '100_103', build: (site) => pavilion(site, '100_103', 'baba47d8', 'PALM TERRACE') },
    { name: 'Siloso: timber bars west', tile: '100_103', build: (site) => { bar(site, '100_103', '9deb67b8', '#6e5a45', 'KELAPA BAR'); bar(site, '100_103', '2c6b3a7f', '#6e5a45'); bar(site, '100_103', '35956ee5', '#5d6f57', 'OMBAK'); bar(site, '100_103', 'e27e0955', '#6e5a45'); } },
    { name: 'Siloso: long white pavilion', tile: '100_102', build: (site) => pavilion(site, '100_102', '43e7947e', 'BEACH TERRACE', 3.8) },
    { name: 'Siloso: peaked tents and the swing', tile: '100_103', build: (site) => { tents(site, [68, 146], [0.707, 0.707], 6); tents(site, [146, 226], [0.6, 0.8], 3); swing(site, [109, 143], [0.71, 0.71]); } },
    { name: 'Siloso: play tower with slides', tile: '101_102', build: (site) => { playTower(site, [6, 53], [0.71, 0.71]); rails(site, [[27, 43], [45, 68]]); } },
    { name: 'Siloso: beach bar', tile: '101_102', build: (site) => bar(site, '101_102', '6baf7c72', '#6e5a45', 'SAND BAR') },
    { name: 'Siloso: white club', tile: '101_102', build: (site) => club(site, '101_102', '84ad25f6') },
    { name: 'Siloso: eastern pavilion', tile: '101_102', build: (site) => { pavilion(site, '101_102', '6cfe73c7', 'SEA PAVILION', 4); bar(site, '101_102', '1e645b78', '#5d6f57', 'RIDES'); } },
    { name: 'Central Beach: painted stalls', tile: '102_101', build: (site) => { stalls(site, '102_101', 'e7a86b01', 'CENTRAL BEACH'); stalls(site, '102_101', 'a62f4a87'); stalls(site, '102_101', 'ffcf44f7'); stalls(site, '102_101', '08c1130e'); } },
    { name: 'Central Beach: stand by the sea', tile: '102_101', build: (site) => stand(site, '102_101', '20fce458') },
    { name: 'Central Beach: luge huts', tile: '102_101', build: (site) => { bar(site, '102_101', '13324d22', '#7fa63c', 'RIDES'); bar(site, '102_101', '48045376', '#7fa63c'); } },
  ],
  corrections: {
    ...Object.fromEntries(HIDDEN.map((id) => [id, { hide: true, why }])),
    ...Object.fromEntries(Object.entries(HUTS).map(([id, [height, roofColour, colour]]): [string, NonNullable<Landmark['corrections']>[string]] =>
      [id, { height, floors: 1, look: { kind: 'block', wall: 'punched', colour, accent: 'timber', street: null, roof: 'hip', roofColour, banners: false }, why: 'A small beach hut. The photos show nothing taller than one floor here' }])),
    '333edbad': { hide: true, why: 'A ticket hut that the map puts across a footpath' },
    '7357c8ab': { height: 8, floors: 2, look: { kind: 'block', wall: 'punched', colour: '#d8d2c2', accent: 'timber', street: null, roof: 'hip', roofColour: '#7a5a48', banners: false }, why: 'Low hotel wing under a tiled roof, not a city block' },
    '5ea97481': { height: 10, floors: 3, look: { kind: 'block', wall: 'punched', colour: '#dcd6c6', accent: 'timber', street: null, roof: 'hip', roofColour: '#96523f', banners: false }, why: 'A low resort among trees' },
    '2c518029': { height: 6, floors: 1, look: { kind: 'block', wall: 'punched', colour: '#dcd6c6', accent: 'timber', street: null, roof: 'hip', roofColour: '#96523f', banners: false }, why: 'The lobby of the low resort' },
    eeddd2ab: { height: 13, floors: 4, look: { kind: 'block', wall: 'climbers', colour: '#cfc8b6', accent: 'planting', street: null, roof: 'flat', roofColour: '#8d8f86', green: true, banners: false }, why: 'The resort in the trees, with planted balconies' },
  },
} satisfies Landmark;
