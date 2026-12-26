/**
 * Ngee Ann City: two towers of red granite with stepped corners behind a low curved front,
 * around a paved forecourt with a fountain. The outline and the heights come from the map.
 * The front, the towers and the forecourt were checked against photos; the back, the shops
 * and where exactly the fountain and the lamps stand are guessed.
 */
import { lettering } from '../../hdb/kit.ts';
import type { Site } from '../generic.ts';
import { halls } from '../halls.ts';
import type { V3 } from '../mesh.ts';
import { circle, inset, orient, rectangle, type P, type Ring } from '../shape.ts';
import { ROOF, belt, lowest, roof, sides, spot, type Side } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { ball, paint, steps } from './kit.ts';
import { joints, patch, roomRow, slab } from './marina-kit.ts';
import { boutiques, curve, driveways, on, pane, run, trough, withDrives, type Boutique } from './orchard-kit.ts';

const TILE = '109_123';
const ID = 'bc50d2f6';
const TENT = '58ae6545';
/** Heights above the pavement. */
const BASE = 7.2;
const WINGS = 18.5;
const MIDDLE = 25.5;
const CROWN = 31.5;

const GRANITE = '#8f655a';
const RED = paint(GRANITE);
const ROSE = paint('#a88679');
const POLISHED = paint('#5f3f38');
const TOWER = paint(GRANITE, 'punched', 'charcoal', 12);
const GLASS = paint('#2c3a3e', 'sheer', 'charcoal', 31);
const TEAL = paint('#4f8a88', 'sheer', 'charcoal', 8);
const JADE = paint('#5d8f82');
const JOINT = paint('#74514a');
const CHROME = paint('#c9ced0', 'metal');
const SPRAY = paint('#d3dfe0');

/** The middle of the entrance, the way along the front and the way out to the road. */
const DOOR: P = [259.5, 69.4];
const EAST: P = [0.8896, 0.4567];
const OUT: P = [0.4567, -0.8896];
const at = (east: number, out: number): P => [DOOR[0] + EAST[0] * east + OUT[0] * out, DOOR[1] + EAST[1] * east + OUT[1] * out];

const SHOPS: Boutique[] = [
  { wide: 7, colour: '#5f3f38', room: 'gallery', open: 0.66 },
  { wide: 7, colour: '#5f3f38', room: 'jewels', open: 0.66 },
  { wide: 7, colour: '#5f3f38', room: 'cloth', open: 0.66 },
  { wide: 7, colour: '#5f3f38', room: 'lounge', open: 0.66 },
];
const WING_SHOPS: Boutique[] = [
  { wide: 10, colour: '#5d3a32', room: 'gallery', name: 'SERI', open: 0.78 },
  { wide: 8, colour: '#c4b59c', room: 'jewels', name: 'DELIMA', open: 0.7 },
  { wide: 10, colour: '#5d3a32', room: 'cloth', open: 0.78 },
  { wide: 9, colour: '#2f3335', room: 'gallery', name: 'KENCANA', open: 0.74 },
  { wide: 10, colour: '#5d3a32', room: 'lounge', name: 'PANDAN', open: 0.78 },
];

/** Granite in bands of two reds, with rows of square windows and jade panels under the top. */
function storeys(site: Site, s: Side, y0: number, y1: number): void {
  const { mesh, details } = site;
  mesh.wall(s.a, s.b, y0, y1, RED);
  const rows = Math.max(1, Math.round((y1 - y0 - 1) / 3.5));
  const tall = (y1 - y0 - 0.8) / rows;
  for (let r = 0; r < rows; r++) {
    const h = y0 + 0.3 + r * tall;
    patch(mesh, s, 0, s.length, h + tall - 0.62, h + tall - 0.12, 0.04, ROSE);
    if (s.length < 4) continue;
    const last = r === rows - 1 && rows > 1;
    const n = Math.max(1, Math.round((s.length - 1) / (last ? 6.6 : 3.3)));
    for (let k = 0; k < n; k++) {
      const m = (s.length * (k + 0.5)) / n;
      const half = 0.85;
      if (last) {
        // A square set in a paler square, with a small window either side.
        patch(mesh, s, m - 1.15, m + 1.15, h + 0.35, h + 2.65, 0.05, ROSE);
        slab(details, s, m - 0.75, m + 0.75, h + 0.75, h + 2.25, 0, 0.12, JADE);
        slab(details, s, m - 0.3, m + 0.3, h + 1.2, h + 1.8, 0.1, 0.2, POLISHED);
      }
      for (const c of last ? [m - 2.25, m + 2.25] : [m]) {
        if (c < 1 || c > s.length - 1) continue;
        roomRow(mesh, spot(s, c - half, 0.05), spot(s, c + half, 0.05), h + 0.7, h + 2.4, GLASS);
        slab(details, s, c - half - 0.12, c + half + 0.12, h + 0.55, h + 0.72, 0, 0.16, ROSE);
      }
    }
  }
}

/** The ledge that ends a wall, and the roof behind it. */
function top(site: Site, ring: Ring, y: number): void {
  belt(site.mesh, ring, y - 0.7, 0.7, 0.35, ROSE);
  roof(site.mesh, ring, y - 0.7, ROSE, { parapet: 0.7, plant: 0 });
}

function low(site: Site): { y: number } {
  const { mesh, details, city } = site;
  const outer = city.outline(TILE, ID);
  const y = lowest(site, outer);
  const drives = driveways(site, outer, y);
  const front = run(outer, [368.8, 86.4], [160.6, -11.4]);
  const isFront = (p: P): boolean => front.includes(p);
  let shop = 0;

  // The foot of the building: polished stone and shops along the front, plain at the back.
  for (const s of sides(outer)) {
    const mid = spot(s, s.length / 2);
    if (isFront(s.a) && isFront(s.b)) {
      if (Math.hypot(mid[0] - DOOR[0], mid[1] - DOOR[1]) < 24) continue;
      if (s.length < 30) continue;
      const n = Math.round(s.length / 34);
      for (let k = 0; k < n; k++) {
        const piece = sides([spot(s, (s.length * k) / n), spot(s, (s.length * (k + 1)) / n)])[0]!;
        boutiques(site, piece, y, y + BASE, WING_SHOPS.map((_, j) => WING_SHOPS[(j + k * 2 + shop) % 5]!), `nac/wing/${shop++}`);
      }
      continue;
    }
    withDrives(site, s, y, y + BASE, drives, RED, (c) => {
      mesh.wall(c.a, c.b, y - 0.4, y + BASE, RED);
      patch(mesh, c, 0, c.length, y - 0.3, y + 1.1, 0.04, POLISHED);
      patch(mesh, c, 0, c.length, y + 4.9, y + 5.4, 0.04, ROSE);
      joints(details, c, y + 1.1, y + BASE - 0.8, 1.8, 0.9, JOINT);
      const n = Math.floor(c.length / 11);
      for (let k = 0; k < n; k++) {
        const m = (c.length * (k + 0.5)) / n;
        boutiques(site, sides([spot(c, m - 3.4, 0.05), spot(c, m + 3.4, 0.05)])[0]!, y, y + 4.8, [{ ...SHOPS[(k + shop) % 4]!, open: 0.84 }], `nac/back/${shop++}`);
      }
    });
  }

  // The two hollow curves either side of the entrance, cut into tall doorways.
  for (const [from, to, name] of [[[318.4, 58.4], [268.1, 74.6], 'TOWER A'], [[249.4, 67.1], [237.15, 14.5], 'TOWER B']] as [P, P, string][]) {
    const line = curve(run(outer, from, to), 1.4, 3);
    const n = Math.round(line.length / 6.6);
    for (let k = 0; k < n; k++) {
      const s = sides([on(line, k / n), on(line, (k + 1) / n)])[0]!;
      const door = k === Math.floor(n / 2);
      boutiques(site, s, y, y + BASE, [door ? { ...SHOPS[0]!, room: 'lobby', open: 0.7 } : SHOPS[k % 4]!], `nac/${name}/${k}`);
      slab(mesh, s, 0, s.length, y + 5.15, y + 5.5, 0.2, 0.42, ROSE);
      for (const d of [0.5, s.length - 0.5]) ball(details, [...((p: P): V3 => [p[0], y + 3.3, p[1]])(spot(s, d, 0.55))] as V3, [0.17, 0.17, 0.17], paint('#f2e3bd', 'plain', 'lamp'), 0, 8);
      if (door) {
        const [x, z] = spot(s, s.length / 2, 0.36);
        lettering(details, name, x, z, { nx: s.n[0], nz: s.n[1] }, y + 5.75, 0.75, paint('#5f3f38', 'plain', 'white'), 6);
      }
    }
  }
  // The doorway of the entrance is taller than this storey, so its roof stops behind it.
  const ledge = curve(run(outer, [268.1, 74.6], [249.4, 67.1]), 1.1, 2);
  const deck = outer.filter((p) => !ledge.points.slice(1, -1).some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.9));
  mesh.floor(deck.flatMap((p) => (Math.hypot(p[0] - 268.1, p[1] - 74.6) < 0.5 ? [p, at(7, -6), at(-7, -6)] : [p])), y + BASE - 0.05, ROOF);
  for (const s of sides(outer)) {
    const [x, z] = spot(s, s.length / 2);
    if (Math.hypot(x - DOOR[0], z - DOOR[1]) > 9.5) slab(mesh, s, -0.2, s.length + 0.2, y + BASE - 0.45, y + BASE + 0.45, -0.3, 0.6, ROSE);
  }

  // The storeys above, set back from the front.
  const wings = city.outline(TILE, ID, 8);
  for (const s of sides(wings)) storeys(site, s, y + BASE, y + WINGS);
  top(site, wings, y + WINGS + 0.7);
  const middle = city.outline(TILE, ID, 6);
  for (const s of sides(middle)) storeys(site, s, y + WINGS, y + MIDDLE);
  top(site, middle, y + MIDDLE + 0.6);
  const crown = orient([[223.92, 115.96], [246.6, 127.29], [268.27, 84.51], [245.59, 73.18]]);
  for (const s of sides(crown)) {
    if (s.n[0] * OUT[0] + s.n[1] * OUT[1] < 0.9) { mesh.wall(s.a, s.b, y + MIDDLE, y + CROWN, RED); continue; }
    // Over the entrance a broad teal window looks out between two shoulders.
    mesh.wall(s.a, s.b, y + WINGS, y + CROWN, RED);
    const m = s.length / 2;
    slab(mesh, s, m - 9.6, m + 9.6, y + WINGS, y + CROWN - 1.4, -0.2, 1.1, RED);
    slab(mesh, s, m - 8.2, m + 8.2, y + CROWN - 1.4, y + CROWN + 0.9, -3, 1.1, RED);
    slab(mesh, s, m - 8.6, m + 8.6, y + CROWN + 0.9, y + CROWN + 1.5, -3.2, 1.5, ROSE);
    slab(mesh, s, m - 9.9, m + 9.9, y + CROWN - 1.4, y + CROWN - 0.9, -0.2, 1.4, ROSE);
    patch(mesh, s, m - 7.4, m + 7.4, y + WINGS + 2.6, y + CROWN - 2.2, 1.16, TEAL);
    for (let k = 0; k <= 14; k++) slab(details, s, m - 7.4 + k * 1.057 - 0.05, m - 7.4 + k * 1.057 + 0.05, y + WINGS + 2.6, y + CROWN - 2.2, 1.1, 1.32, CHROME);
    for (const h of [2.6, 4.6, 7, 9]) slab(details, s, m - 7.5, m + 7.5, y + WINGS + h, y + WINGS + h + 0.12, 1.1, 1.34, CHROME);
    for (const d of [-11.2, 11.2]) {
      slab(mesh, s, m + d - 1.1, m + d + 1.1, y + WINGS + 7.4, y + WINGS + 9.6, 0, 0.08, ROSE);
      slab(details, s, m + d - 0.7, m + d + 0.7, y + WINGS + 7.8, y + WINGS + 9.2, 0, 0.18, JADE);
    }
  }
  top(site, crown, y + CROWN + 0.6);
  return { y };
}

/** The bowed wall of the entrance, with its tall doorway. */
function entrance(site: Site, y: number): void {
  const { mesh, details } = site;
  const line = curve(run(site.city.outline(TILE, ID), [268.1, 74.6], [249.4, 67.1]), 1.1, 2);
  const n = 20;
  const piece = (a: number, b: number, out = 0): Side => sides([on(line, a, out), on(line, b, out)])[0]!;
  const [l, r] = [0.27, 0.73];
  const door = 9.6;
  const tall = y + WINGS - 1.2;
  for (let k = 0; k < n; k++) {
    const [a, b] = [k / n, (k + 1) / n];
    const s = piece(a, b, 0.7);
    const open = a > l - 0.03 && b < r + 0.03;
    mesh.wall(s.a, s.b, open ? y + door : y - 0.3, tall, RED);
    for (const h of [BASE + 0.1, 11.4]) if (!open || h > door) patch(mesh, s, 0, s.length, y + h, y + h + 0.45, 0.05, ROSE);
    if (!open) patch(mesh, s, 0, s.length, y - 0.2, y + 1.2, 0.05, POLISHED);
    joints(details, s, open ? y + door : y + 1.2, tall - 1.2, 1.1, 1.1, JOINT);
    slab(mesh, s, -0.05, s.length + 0.05, tall - 0.9, tall + 0.3, -1.2, 0.5, ROSE);
    if (open) slab(mesh, s, -0.05, s.length + 0.05, y + door - 0.05, y + door + 0.55, -0.4, 0.22, POLISHED);
  }
  // The roof over the bow, back to the wall behind it.
  mesh.floor(orient([...steps(n).map((t) => on(line, t, 0.7)), at(-12, -9), at(12, -9)]), tall - 0.1, ROOF);
  for (const [t, back] of [[l - 0.02, 1], [r + 0.02, -1]] as const) {
    const [a, b] = [on(line, t, 0.7), on(line, t, -3)];
    if (back > 0) mesh.wall(b, a, y, y + door, POLISHED); else mesh.wall(a, b, y, y + door, POLISHED);
    if (back > 0) mesh.wall(a, b, y, y + door, POLISHED); else mesh.wall(b, a, y, y + door, POLISHED);
  }
  const inner = piece(l - 0.02, r + 0.02, -2.6);
  mesh.wall(inner.a, inner.b, y - 0.2, y + door + 0.2, paint('#b9a88c', 'foyer', 'timber', 5));
  halls(site, spot(inner, 0, 0.1), spot(inner, inner.length, 0.1), y + 0.13, y + door, { key: 'nac/door', rooms: ['lobby', 'gallery', 'lobby'], metal: '#2c3133', stone: '#5f3f38', bay: 3.6, deep: 9 });
  mesh.floor(orient([on(line, l - 0.02, 0.7), on(line, 0.5, 0.7), on(line, r + 0.02, 0.7), inner.b, inner.a]), y + door, POLISHED, [], true);
  for (const t of [0.4, 0.6]) {
    const [x, z] = on(line, t, -0.5);
    mesh.turned(x, z, [[0.62, y - 0.1], [0.62, y + 0.3], [0.45, y + 0.4], [0.45, y + door]], 14, CHROME);
  }
  // Letters one by one, so that they follow the bow.
  const words = 'CIVIC PLAZA';
  [...words].forEach((c, i) => {
    if (c === ' ') return;
    const t = 0.5 + (i - (words.length - 1) / 2) * 0.046;
    const s = piece(t - 0.02, t + 0.02, 0.78);
    const [x, z] = spot(s, s.length / 2);
    lettering(mesh, c, x, z, { nx: s.n[0], nz: s.n[1] }, y + 12.8, 1.5, paint(GRANITE, 'plain', 'white'), 1.3);
  });
}

/** A tower: four long walls of square windows, with corners that step in, drawing back three times near the top. */
function shaft(site: Site, parts: [number, number, number, number], y: number): void {
  const { mesh, details, city } = site;
  const levels = [WINGS, 71, 78, 81.5, 85];
  parts.forEach((part, i) => {
    const ring = city.outline(TILE, ID, part);
    const [from, to] = [y + levels[i]!, y + levels[i + 1]!];
    const floors = Math.max(1, Math.round((to - from) / 3.4));
    const step = (to - from) / floors;
    for (const s of sides(ring)) {
      if (s.length < 5) {
        // The stepped corners are plain, paler stone with a slit of glass.
        mesh.wall(s.a, s.b, from, to, s.length < 3 ? ROSE : RED);
        continue;
      }
      mesh.wall(s.a, s.b, from, to, TOWER, { storeys: floors });
      for (let f = 0; f < floors; f++) {
        const h = from + f * step;
        patch(mesh, s, 0, s.length, h + step * 0.86, h + step, 0.05, ROSE);
        slab(details, s, 0, s.length, h - 0.02, h + 0.1, 0, 0.14, POLISHED);
      }
    }
    if (i < 3) top(site, ring, to + 0.5);
    else {
      belt(mesh, ring, to - 0.6, 0.6, 0.5, ROSE);
      const cap = inset(ring, 4);
      mesh.loft(ring, to, cap, to + 4.2, paint('#77534a', 'tiles'));
      roof(mesh, cap, to + 4.2, RED, { parapet: 0.4, plant: 2.2, shrink: 3 });
    }
  });
}

/** Two rings of polished steel with a creature curling through each, on blocks of stone. */
function sculpture(site: Site, [x, z]: P, y: number, turn: number): void {
  const { mesh, details } = site;
  mesh.box(x, z, ...EAST, 3.6, 2.6, y - 0.2, y + 2.4, POLISHED);
  mesh.box(x, z, ...EAST, 3.9, 2.9, y + 2.4, y + 2.7, ROSE, ROSE, true);
  const v = (u: number, h: number, w: number): V3 => [x + EAST[0] * u * turn + OUT[0] * w, y + 2.7 + h, z + EAST[1] * u * turn + OUT[1] * w];
  mesh.tube(steps(20).map((t) => v(Math.cos(t * Math.PI * 2) * 1.75, 2.9 + Math.sin(t * Math.PI * 2) * 1.75, 0)), 0.13, 6, CHROME);
  const body = steps(22).map((t) => {
    const a = t * Math.PI * 3.1 - 0.7;
    const r = 1.55 - t * 0.75;
    return v(Math.cos(a) * r, 0.2 + t * 3.1 + Math.sin(a) * 0.55, Math.sin(a * 1.4) * 0.55);
  });
  mesh.tube(body, (t) => 0.16 + 0.24 * Math.sin(Math.min(1, t * 1.15 + 0.1) * Math.PI), 7, CHROME);
  ball(mesh, body.at(-1)!, [0.36, 0.3, 0.3], CHROME, 0.4, 8);
  for (const k of [4, 8, 12, 16]) {
    const [a, b] = [body[k]!, v(Math.cos(k) * 1.6, 1 + k * 0.17, k % 8 ? 0.7 : -0.7)];
    details.tube([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 0.35, (a[2] + b[2]) / 2], b], (t) => 0.17 - t * 0.14, 5, CHROME);
  }
}

function lamp(site: Site, [x, z]: P, y: number): void {
  const { mesh, details } = site;
  mesh.turned(x, z, [[0.24, y - 0.1], [0.24, y + 0.7], [0.1, y + 0.9], [0.08, y + 5]], 8, paint('#4a4f50', 'metal'));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.5;
    const [gx, gz] = [x + Math.cos(a) * 0.62, z + Math.sin(a) * 0.62];
    details.tube([[x, y + 4.4, z], [(x + gx) / 2, y + 4.3, (z + gz) / 2], [gx, y + 4.7, gz]], 0.04, 5, CHROME);
    ball(mesh, [gx, y + 5.05, gz], [0.36, 0.36, 0.36], paint('#ece6d6', 'plain', 'lamp'), 0, 8);
  }
}

/** A glass house over the stairs down to the shops below ground. */
function stairs(site: Site, [x, z]: P, y: number): void {
  const { mesh, details } = site;
  const ring = orient(rectangle(x, z, ...EAST, 5.4, 5.4));
  mesh.prism(orient(rectangle(x, z, ...EAST, 5.8, 5.8)), y - 0.2, y + 0.55, POLISHED);
  mesh.walls(ring, y + 0.55, y + 3.6, paint('#8fa8a6', 'sheer', 'charcoal', 3));
  mesh.pyramid(orient(rectangle(x, z, ...EAST, 6, 6)), y + 3.75, [x, y + 5.6, z], paint('#8fa8a6', 'curtain', 'white', 3));
  belt(mesh, ring, y + 3.5, 0.28, 0.3, CHROME);
  for (const s of sides(ring)) for (const k of [0, 0.33, 0.67]) slab(details, s, s.length * k - 0.07, s.length * k + 0.07, y + 0.5, y + 3.6, -0.02, 0.14, CHROME);
}

function forecourt(site: Site, y: number): void {
  const { mesh, details, blockers } = site;
  const [cx, cz] = at(0, 18);
  const r = 6.6;
  mesh.turned(cx, cz, [[r + 0.5, y - 0.2], [r + 0.5, y + 0.72], [r - 0.15, y + 0.78], [r - 0.2, y + 0.5]], 36, POLISHED);
  circle(cx, cz, r, 24).forEach((a, i, all) => {
    const b = all[(i + 1) % all.length]!;
    pane(mesh, [[cx, y + 0.58, cz], [a[0], y + 0.58, a[1]], [b[0], y + 0.58, b[1]]], paint('#6f9496', 'greenhouse'), 7);
  });
  mesh.turned(cx, cz, [[2.6, y + 0.5], [2.6, y + 1.05], [2.3, y + 1.1], [0, y + 1.02]], 24, POLISHED);
  blockers.circles.push([cx, cz, r + 0.5, y - 1, y + 2]);
  // Water goes up in a loose bundle of threads and falls outwards.
  const jet = (x: number, z: number, from: number, high: number, wide: number): void => {
    for (let k = 0; k < 4; k++) {
      const a = k * 1.7 + x;
      const reach = wide * (k ? 1.6 : 0.2);
      const up = high * (1 - k * 0.09);
      details.tube([0, 0.3, 0.5, 0.68, 0.95].map((t): V3 => [x + Math.cos(a) * reach * t * t * 1.6, from + up * 4 * t * (1 - t), z + Math.sin(a) * reach * t * t * 1.6]), (t) => 0.014 + wide * 0.12 * t, 3, SPRAY);
    }
  };
  for (let i = 0; i < 16; i++) jet(cx + Math.cos((i / 16) * Math.PI * 2) * 4.9, cz + Math.sin((i / 16) * Math.PI * 2) * 4.9, y + 0.55, 1.5 + (i % 3) * 0.25, 0.13);
  for (let i = 0; i < 6; i++) jet(cx + Math.cos((i / 6) * Math.PI * 2) * 1.5, cz + Math.sin((i / 6) * Math.PI * 2) * 1.5, y + 1, 2.6, 0.17);
  jet(cx, cz, y + 1, 3.6, 0.22);

  sculpture(site, at(-9.6, 13), y, 1);
  sculpture(site, at(9.6, 13), y, -1);
  // Five flagpoles in a shallow bow, each with the national colours.
  for (let i = -2; i <= 2; i++) {
    const [x, z] = at(i * 2.7, 9.4 + (4 - i * i) * 0.18);
    mesh.turned(x, z, [[0.09, y], [0.05, y + 12.4], [0.1, y + 12.5], [0, y + 12.7]], 7, CHROME);
    blockers.circles.push([x, z, 0.12, y - 0.5, y + 3]);
    for (const [h, colour] of [[11.55, '#b8322c'], [10.85, '#dcdad4']] as const) {
      const row = (up: number): V3[] => steps(5).map((t): V3 => [x + EAST[0] * (0.07 + t * 0.75) + OUT[0] * Math.sin(t * 5 + i) * 0.13, y + h + up - t * 0.75, z + EAST[1] * (0.07 + t * 0.75) + OUT[1] * Math.sin(t * 5 + i) * 0.13]);
      details.sheet([row(0), row(0.7)], paint(colour), [1, 1], true);
    }
  }
  for (const k of [-1, 1]) {
    for (const [e, o] of [[20, 20], [27, 34], [14, 31]] as const) lamp(site, at(e * k, o), y);
    stairs(site, at(36.5 * k, 29), y);
  }
}

function city(site: Site): void {
  const { y } = low(site);
  entrance(site, y);
  forecourt(site, y);
  // Bushes along both wings.
  const ring = site.city.outline(TILE, ID);
  for (const [a, b] of [[[237.15, 14.5], [171.5, -19]], [[368.8, 86.4], [318.4, 58.4]]] as [P, P][]) {
    const s = sides([run(ring, a, b)[0]!, run(ring, a, b).at(-1)!])[0]!;
    for (let d = 3; d + 9 < s.length; d += 13) trough(site, s, d, d + 9, y, 3.4, 5, '#5f3f38');
  }
}

const towers = (site: Site): void => {
  const y = lowest(site, site.city.outline(TILE, ID));
  shaft(site, [15, 16, 12, 13], y);
  shaft(site, [1, 3, 0, 4], y);
};

export default {
  models: [
    { name: 'Ngee Ann City', tile: TILE, build: city },
    { name: 'The towers of Ngee Ann City', tile: TILE, build: towers },
  ],
  corrections: {
    [ID]: { hide: true, why: 'Modelled by hand in ngee-ann-city.ts' },
    [TENT]: { hide: true, why: 'Photos show an open forecourt here, with a tent only during fairs' },
  },
} satisfies Landmark;
