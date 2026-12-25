/**
 * One Fullerton: leaves of grey metal roof that rise and dip along the bay over
 * leaning glass walls, with an oval court in the middle. Shapes follow the mapped
 * roof pieces and photos on Wikimedia Commons.
 */
import type { Site } from '../generic.ts';
import type { Mesh, V3 } from '../mesh.ts';
import { Face, railing } from '../relief.ts';
import { inset, orient, strip, triangulate, type P, type Ring } from '../shape.ts';
import type { Landmark } from './index.ts';
import { groundAt, mix, paint } from './kit.ts';

const ROOF = paint('#a3a9ab', 'metal');
const EDGE = paint('#c3c8c9');
const SOFFIT = paint('#8d9395');
const STEEL = paint('#c9cdce');
const GLASS = paint('#4f7f8c', 'curtain', 'white', 12);
const DRUM = paint('#6fa3b5', 'curtain', 'white', 40);
const SLAB = paint('#b9bcb8');
const DARK = paint('#3f4648');

/** Along the building, from its north tip to its south end. */
const NORTH: P = [118, 66];
const AXIS: P = [-0.3315, 0.9435];
const along = ([x, z]: P): number => (x - NORTH[0]) * AXIS[0] + (z - NORTH[1]) * AXIS[1];
/** Across it, growing towards the bay. */
const across = ([x, z]: P): number => (x - NORTH[0]) * AXIS[1] - (z - NORTH[1]) * AXIS[0];

/** One leaf of roof: where it runs, and its height above the ground from its low end to its high end. */
interface Leaf {
  ring: Ring;
  from: number;
  to: number;
  low: number;
  high: number;
  /** True when it climbs towards the north. */
  north: boolean;
}

const LEAVES: Leaf[] = [
  {
    ring: orient([[108.98, 68.77], [102.06, 76.44], [87.11, 118.56], [88.61, 119.23], [98, 122.5], [103.5, 127.5], [108.5, 131.5], [113.47, 130.39], [129.42, 86.76], [128.36, 76.28], [119.02, 68.79]]),
    from: -3, to: 66, low: 4.9, high: 12.6, north: true,
  },
  {
    ring: orient([[82.36, 157.59], [80.2, 149], [81.06, 135.6], [68.4, 171.27], [71.77, 175.74], [78.78, 180.94], [85.2, 181.38], [90.87, 180.34], [94.6, 177.08], [98.61, 171.03], [106.53, 149.37], [100.52, 144.94], [97.14, 151.29], [93.04, 156.03]]),
    from: 76, to: 120, low: 5.1, high: 10.6, north: false,
  },
  {
    ring: orient([[68.4, 171.27], [60.19, 194.4], [66.54, 203.92], [70.58, 205.7], [78.03, 205.99], [88.04, 199.96], [98.61, 171.03], [94.6, 177.08], [90.87, 180.34], [85.2, 181.38], [78.78, 180.94], [71.77, 175.74]]),
    from: 107, to: 147, low: 5.6, high: 11, north: false,
  },
  {
    ring: orient([[60.19, 194.4], [52.22, 216.83], [52.71, 224.91], [57.59, 229.83], [64.18, 232.53], [70.72, 232.19], [77.17, 229.71], [88.04, 199.96], [78.03, 205.99], [70.58, 205.7], [66.54, 203.92]]),
    from: 132, to: 176, low: 6, high: 11.8, north: false,
  },
];

const FIRST_FLOOR = 4.3;
/** The way through from the street to the promenade. */
const PASSAGE: [P, P] = [[70, 159.5], [110, 174]];
const passageWidth = 2.6;
/** The driveway cuts in under the upper floor here: corners from the street edge, round the inside, and back. */
const PORCH: Ring = [[73.4, 157.2], [78, 158.9], [76.2, 165.3], [71.6, 179.3], [65.4, 179.7]];

function roofHeight(leaf: Leaf, p: P): number {
  let t = Math.min(1, Math.max(0, (along(p) - leaf.from) / (leaf.to - leaf.from)));
  if (leaf.north) t = 1 - t;
  // Slow at both ends, with a last flick upwards.
  const wave = t * t * (3 - 2 * t);
  return mix(leaf.low, leaf.high, wave * 0.92 + t ** 6 * 0.08) - across(p) * 0.035 - 0.0016 * across(p) ** 2 * (1 - 0.5 * t);
}

/** Distance from the middle of the way through. */
function offPassage([x, z]: P): number {
  const [[ax, az], [bx, bz]] = PASSAGE;
  const l = Math.hypot(bx - ax, bz - az);
  return Math.abs((x - ax) * (bz - az) - (z - az) * (bx - ax)) / l;
}

function leafRoof({ mesh, details }: Site, leaf: Leaf, y: number): void {
  const eaves = inset(leaf.ring, -1.5);
  const reach = eaves.map((p) => p[0] * AXIS[0] + p[1] * AXIS[1]);
  const [start, end] = [Math.min(...reach), Math.max(...reach)];
  const n = Math.ceil((end - start) / 2.6);
  const up = (p: P, lift = 0): V3 => [p[0], y + roofHeight(leaf, p) + lift, p[1]];
  for (let i = 0; i < n; i++) {
    const piece = strip(eaves, AXIS[0], AXIS[1], start + (i / n) * (end - start), start + ((i + 1) / n) * (end - start));
    if (piece.length < 3) continue;
    for (const [lift, skin, down] of [[0.35, ROOF, false], [0, SOFFIT, true]] as const) {
      // Seams run across the roof.
      const ids = piece.map((p) => mesh.vertex(up(p, lift), [along(p) / 3, across(p) / 3], skin));
      for (const [a, b, c] of triangulate(piece)) down ? mesh.triangle(ids[a]!, ids[c]!, ids[b]!) : mesh.triangle(ids[a]!, ids[b]!, ids[c]!);
    }
  }
  eaves.forEach((a, i) => {
    const b = eaves[(i + 1) % eaves.length]!;
    const steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2.6));
    for (let k = 0; k < steps; k++) {
      const p: P = [mix(a[0], b[0], k / steps), mix(a[1], b[1], k / steps)];
      const q: P = [mix(a[0], b[0], (k + 1) / steps), mix(a[1], b[1], (k + 1) / steps)];
      mesh.panel(up(p), up(q), up(q, 0.35), up(p, 0.35), EDGE);
    }
  });
  // Raised seams catch the light from close by.
  for (let s = Math.ceil(along(eaves[0]!) / 4) * 4 - 80; s < 190; s += 3) {
    const cut = strip(eaves, AXIS[0], AXIS[1], s + NORTH[0] * AXIS[0] + NORTH[1] * AXIS[1], s + 0.12 + NORTH[0] * AXIS[0] + NORTH[1] * AXIS[1]);
    if (cut.length < 3) continue;
    const ids = cut.map((p) => details.vertex(up(p, 0.41), [0, 0], EDGE));
    for (const [a, b, c] of triangulate(cut)) details.triangle(ids[a]!, ids[b]!, ids[c]!);
  }
}

/** Distance from the middle of the pavement along the road. */
const offPavement = ([x, z]: P): number => Math.abs((x - 86.1) * 0.946 + (z - 117.8) * (z < 117.8 ? 0.249 : 0.323));

/** Is there another leaf, or the oval, just outside this wall? Then nobody sees it. */
const hidden = (p: P, leaf: Leaf): boolean => LEAVES.some((o) => o !== leaf && within(o.ring, p)) || inOval(p, 0.4);

function within(ring: Ring, [x, z]: P): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[i]!;
    const [bx, bz] = ring[j]!;
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
  }
  return inside;
}

function leafWalls({ mesh, details }: Site, leaf: Leaf, y: number): void {
  leaf.ring.forEach((a, i) => {
    const whole = new Face(mesh, a, leaf.ring[(i + 1) % leaf.ring.length]!);
    const n = Math.max(1, Math.round(whole.length / 2.4));
    for (let k = 0; k < n; k++) {
      const [u0, u1] = [(k / n) * whole.length, ((k + 1) / n) * whole.length];
      if (hidden(whole.spot((u0 + u1) / 2, 0.5), leaf)) continue;
      const f = new Face(mesh, whole.spot(u0), whole.spot(u1));
      const [t0, t1] = [roofHeight(leaf, f.a) + 0.02, roofHeight(leaf, f.b) + 0.02];
      const w = f.length;
      // The glass leans outwards as it climbs.
      const lean = (h: number): number => Math.max(0, h - FIRST_FLOOR) * 0.13;
      const top = Math.min(FIRST_FLOOR, t0, t1);
      const [mx, mz] = f.spot(w / 2);
      const street = mx < 60.5 + (194.4 - mz) * 0.355 + 1.5;
      const open = Math.min(offPassage(f.a), offPassage(f.b), offPassage([mx, mz])) < passageWidth || (street && mz > PORCH[0]![1] && mz < PORCH[4]![1]);
      if (!open) {
        f.flat(0, w, y, y + 0.35, -1.2, DARK);
        const shop = Math.floor(k / 4) + i * 5;
        if (shop % 4 === 3) f.glass(0, w, y + 0.35, y + top - 0.4, -1.2, paint('#45575c', 'curtain', 'white', 3 + (k % 5)), [1, 1]);
        else restaurant(f, details, y, top - 0.4, shop, k % 4);
        f.flat(0, w, y + top - 0.4, y + top, -1.2, SLAB);
      }
      if (k % 3 === 0 && !open) mesh.turned(...f.spot(0.1, -0.35), [[0.17, y], [0.17, y + top - 0.3]], 8, STEEL);
      f.block(0, w, y + top - 0.35, y + top + 0.12, -1.25, 0.12, SLAB);
      if (Math.max(t0, t1) - top > 0.3) {
        const rows = (h: number): number => (h - top) / 2.7;
        mesh.quad(f.at(0, y + top, lean(top)), f.at(w, y + top, lean(top)), f.at(w, y + t1, lean(t1)), f.at(0, y + t0, lean(t0)), GLASS, [0, 0, 0.5, Math.max(0.5, Math.round(rows(Math.max(t0, t1)) * 2) / 4)]);
        const g = f.on(details);
        // White mullions, with thin rails across.
        details.quad(g.at(-0.05, y + top, lean(top) + 0.12), g.at(0.05, y + top, lean(top) + 0.12), g.at(0.05, y + t0, lean(t0) + 0.12), g.at(-0.05, y + t0, lean(t0) + 0.12), STEEL);
        details.quad(g.at(0.05, y + top, lean(top) + 0.12), g.at(0.05, y + top, lean(top)), g.at(0.05, y + t0, lean(t0)), g.at(0.05, y + t0, lean(t0) + 0.12), STEEL);
        details.quad(g.at(-0.05, y + top, lean(top)), g.at(-0.05, y + top, lean(top) + 0.12), g.at(-0.05, y + t0, lean(t0) + 0.12), g.at(-0.05, y + t0, lean(t0)), STEEL);
        for (let h = top + 1.35; h < Math.min(t0, t1) - 0.3; h += 1.35) g.flat(0, w, y + h, y + h + 0.07, lean(h) + 0.05, STEEL);
      }
    }
  });
}

// --- The oval court -------------------------------------------------------------

const OVAL: P = [93.8, 128.8];
const LONG: P = [-0.27, 0.9629];
const oval = (a: number, b: number, turn: number): P => {
  const [s, c] = [Math.cos(turn) * a, Math.sin(turn) * b];
  return [OVAL[0] + LONG[0] * s + LONG[1] * c, OVAL[1] + LONG[1] * s - LONG[0] * c];
};
const ovalRing = (a: number, b: number, n = 44): Ring => orient(Array.from({ length: n }, (_, i) => oval(a, b, (i / n) * Math.PI * 2)));
function inOval([x, z]: P, slack: number): boolean {
  const [dx, dz] = [x - OVAL[0], z - OVAL[1]];
  return Math.hypot((dx * LONG[0] + dz * LONG[1]) / (31 + slack), (dx * LONG[1] - dz * LONG[0]) / (12.6 + slack)) < 1;
}

function court(site: Site, y: number): void {
  const { mesh, details } = site;
  const wall = ovalRing(31, 12.6);
  const base = ovalRing(27.5, 8.6);
  wall.forEach((a, i) => {
    const f = new Face(mesh, a, wall[(i + 1) % wall.length]!);
    const low = new Face(mesh, base[i]!, base[(i + 1) % base.length]!);
    const covered = LEAVES.some((leaf) => within(leaf.ring, f.spot(f.length / 2, 0.6)));
    if (!covered) {
      if (i % 4 === 1 && offPavement(a) > 2.2) mesh.turned(...f.spot(0, -0.3), [[0.18, y], [0.18, y + 4]], 8, STEEL);
    }
    low.glass(0, low.length, y + 0.3, y + 4, 0, paint('#45575c', 'curtain', 'white', i), [2, 1]);
    low.flat(0, low.length, y, y + 0.3, 0, DARK);
    f.block(0, f.length, y + 3.9, y + 4.4, -1.2, 0.15, SLAB);
    f.glass(0, f.length, y + 4.4, y + 8.6, 0, DRUM, [2, 2]);
    f.block(0, f.length, y + 8.6, y + 8.9, -0.3, 0.2, STEEL);
    f.on(details).flat(-0.04, 0.04, y + 4.4, y + 8.6, 0.06, STEEL);
  });
  mesh.floor(wall, y + 3.95, SLAB, [], true);
  mesh.floor(wall, y + 8.7, paint('#c2b8a4'));
  railing(details, [...ovalRing(30.4, 12), ovalRing(30.4, 12)[0]!], y + 8.7, { post: STEEL, rail: STEEL, gap: 3, cables: 2 });
  // A flat ring of roof floats over the terrace on slim posts.
  const [outer, inner] = [ovalRing(33, 14.6), ovalRing(18.5, 6.4)];
  const hole = [...inner].reverse();
  mesh.floor(outer, y + 11.75, ROOF, [hole]);
  mesh.floor(outer, y + 11.45, SOFFIT, [hole], true);
  mesh.walls(outer, y + 11.45, y + 11.75, EDGE);
  mesh.walls(hole, y + 11.45, y + 11.75, EDGE);
  for (let i = 0; i < 22; i++) {
    for (const [a, b] of [[29.5, 11.6], [20, 7.6]] as const) if (a > 25 || i % 2) mesh.turned(...oval(a, b, (i / 22) * Math.PI * 2), [[0.09, y + 8.7], [0.09, y + 11.5]], 6, STEEL);
  }
  // Louvres under the ring throw stripes of shade.
  for (let i = 0; i < 88; i++) {
    const t = (i / 88) * Math.PI * 2;
    const [p, q] = [oval(31, 12.9, t), oval(20, 7.4, t)];
    const f = new Face(details, p, q);
    f.block(0, f.length, y + 11.2, y + 11.45, -0.04, 0.04, STEEL, true);
  }
}

/** Solid sides to the way through, so that it reads as a passage under the upper floor. */
function passage({ mesh }: Site, y: number): void {
  const [a, b] = PASSAGE;
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [ux, uz] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  const ring = LEAVES[1]!.ring;
  const n = 20;
  for (let i = 0; i < n; i++) {
    const at = (t: number, side: number): P => [a[0] + ux * l * t - uz * side, a[1] + uz * l * t + ux * side];
    const [t0, t1] = [i / n, (i + 1) / n];
    if (!within(ring, at((t0 + t1) / 2, 0))) continue;
    for (const side of [-1, 1]) {
      if (within([...PORCH, [60, 170]], at((t0 + t1) / 2, side * passageWidth))) continue;
      const f = side > 0 ? new Face(mesh, at(t1, passageWidth), at(t0, passageWidth)) : new Face(mesh, at(t0, -passageWidth), at(t1, -passageWidth));
      f.flat(0, f.length, y, y + 0.35, 0, DARK);
      f.glass(0, f.length, y + 0.35, y + FIRST_FLOOR, 0, paint('#5a6d72', 'curtain', 'white', i), [1, 1]);
    }
    const c = [at(t0, -passageWidth), at(t1, -passageWidth), at(t1, passageWidth), at(t0, passageWidth)].map(([x, z]): V3 => [x, y + FIRST_FLOOR - 0.05, z]);
    mesh.panel(c[0]!, c[1]!, c[2]!, c[3]!, SLAB);
    mesh.panel(c[3]!, c[2]!, c[1]!, c[0]!, SLAB);
  }
}

/** The driveway's pocket: glass on the inside, lamps in the ceiling. */
function porch({ mesh, details }: Site, y: number): void {
  for (const [a, b] of [[PORCH[1]!, PORCH[0]!], [PORCH[3]!, PORCH[2]!], [PORCH[4]!, PORCH[3]!]] as const) {
    const f = new Face(mesh, a, b);
    f.flat(0, f.length, y, y + 0.35, 0, DARK);
    f.glass(0, f.length, y + 0.35, y + FIRST_FLOOR, 0, paint('#5a6d72', 'curtain', 'white', 8), [Math.max(1, Math.round(f.length / 2)), 2]);
  }
  const roof = orient([...PORCH]);
  mesh.floor(roof, y + FIRST_FLOOR - 0.06, SLAB, [], true);
  for (let i = 0; i < 6; i++) details.box(mix(73, 68.5, i / 5), mix(161, 176, i / 5), 1, 0, 0.35, 0.35, y + FIRST_FLOOR - 0.12, y + FIRST_FLOOR - 0.07, paint('#efe2bd'), paint('#efe2bd'), true);
}

const TINTS = ['#9c8466', '#8f7a63', '#a8967a', '#857060', '#8d8474'];
/** Seen through the glass: a lit back wall, shelves or pictures, lamps, and people's tables. The first bay carries the name. */
function restaurant(f: Face, small: Mesh, y: number, top: number, shop: number, bay: number): void {
  const w = f.length;
  const warm = TINTS[shop % TINTS.length]!;
  f.flat(0, w, y + 0.35, y + top, -1.2, paint(warm));
  const g = f.on(small);
  g.flat(0, w, y + 0.35, y + 1.35, -1.19, paint('#5b4030'));
  g.flat(0, w, y + top - 0.55, y + top, -1.19, paint('#6d5340'));
  if (bay % 2) for (const h of [1.75, 2.2, 2.65]) {
    g.flat(w * 0.15, w * 0.85, y + h, y + h + 0.05, -1.17, paint('#4a3527'));
    for (let u = w * 0.2, n = shop; u < w * 0.8; u += 0.26, n++) g.flat(u, u + 0.13, y + h + 0.05, y + h + 0.22 + (n % 3) * 0.05, -1.165, paint(['#6f8c6a', '#c9b27a', '#8d4a3a', '#d8d2c2'][n % 4]!));
  } else g.flat(w * 0.25, w * 0.75, y + 1.75, y + 2.75, -1.17, paint(['#5d7f86', '#8c5f4a', '#6b7b54'][shop % 3]!));
  g.block(w * 0.3, w * 0.7, y + 1.05, y + 1.1, -1.19, -1.1, paint('#d8c7a6'));
  for (const u of [0.3, 0.7]) {
    g.flat(w * u - 0.012, w * u + 0.012, y + 2.9, y + top, -1.15, DARK);
    g.flat(w * u - 0.16, w * u + 0.16, y + 2.72, y + 2.92, -1.1, paint('#f3deaa'));
  }
  g.flat(-0.03, 0.03, y + 0.35, y + top, -1.1, STEEL);
  g.flat(0, w, y + 2.55, y + 2.6, -1.1, STEEL);
  if (bay === 1) {
    const long = Math.min(w * 1.1, 2.9);
    g.block(w / 2 - long / 2 - 0.05, w / 2 + long / 2 + 0.05, y + 3.55, y + 4.2, -0.1, 0.17, DARK, true);
    small.sign(g.at(w / 2 - long / 2, y + 3.58, 0.18), g.at(w / 2 + long / 2, y + 3.58, 0.18), g.at(w / 2 + long / 2, y + 4.17, 0.18), g.at(w / 2 - long / 2, y + 4.17, 0.18), ['#3f5a52', '#7a3a2e', '#35465c', '#6a4f2c'][shop % 4]!, shop * 3 + 4);
  }
}

/** Tables under sunshades between the glass and the promenade. */
function terrace({ mesh }: Site, y: number): void {
  const edge = new Face(mesh, [79.5, 224.5], [128.3, 91]);
  let n = 0;
  for (let u = 4; u < edge.length - 3; u += 4.3, n++) {
    const [x, z] = edge.spot(u, 3 + (n % 2) * 1.3);
    if (n % 9 === 8 || inOval([x, z], 1) || (offPassage([x, z]) < 3.6)) continue;
    const shade = paint(['#d9cfb8', '#b5523f', '#d9cfb8', '#4f6f69'][Math.floor(n / 5) % 4]!);
    mesh.turned(x, z, [[0.15, y], [0.13, y + 0.7], [0.55, y + 0.72], [0.55, y + 0.76], [0, y + 0.76]], 8, paint('#8f7355'));
    mesh.turned(x, z, [[0.03, y + 0.76], [0.03, y + 2.7]], 5, STEEL);
    mesh.turned(x, z, [[1.5, y + 2.25], [0.7, y + 2.55], [0, y + 2.75]], 8, shade);
    mesh.turned(x, z, [[0, y + 2.6], [1.5, y + 2.25]], 8, paint('#a99f8c'));
    for (let k = 0; k < 3; k++) {
      const a = k * 2.1 + n;
      const [cx, cz] = [x + Math.cos(a) * 0.95, z + Math.sin(a) * 0.95];
      mesh.box(cx, cz, Math.cos(a), Math.sin(a), 0.42, 0.42, y + 0.42, y + 0.47, DARK, DARK, true);
      mesh.box(cx + Math.cos(a) * 0.2, cz + Math.sin(a) * 0.2, Math.cos(a), Math.sin(a), 0.04, 0.42, y + 0.47, y + 0.88, DARK, DARK, true);
      mesh.box(cx, cz, Math.cos(a), Math.sin(a), 0.3, 0.3, y, y + 0.42, DARK);
    }
  }
}

/** The promenade's edge: a stone coping with a low steel railing. */
function promenade({ mesh, details }: Site): void {
  const edge: P[] = [[143.4, 86.6], [90.1, 237.3], [88.8, 239.2], [87.7, 242.1], [81, 242.9]];
  railing(details, edge, 3.1, { post: STEEL, rail: STEEL, gap: 2.4, cables: 3, high: 1 });
  for (let i = 0; i + 1 < edge.length; i++) {
    const f = new Face(mesh, edge[i + 1]!, edge[i]!);
    f.block(0, f.length, 2.5, 3.14, -0.35, 0.22, paint('#b5ab97'));
    for (let u = 4; u < f.length; u += 8) f.on(details).flat(u, u + 0.05, 0.8, 2.5, 0.03, paint('#7d7565'));
  }
}

function oneFullerton(site: Site): void {
  const y = groundAt(site, 92, 128);
  for (const leaf of LEAVES) {
    leafRoof(site, leaf, y);
    leafWalls(site, leaf, y);
  }
  court(site, y);
  passage(site, y);
  porch(site, y);
  terrace(site, y);
  promenade(site);
}

export default {
  models: [{ name: 'One Fullerton', tile: '118_116', build: oneFullerton }],
  corrections: { '01d10428': { hide: true, why: 'One Fullerton, modelled by hand' } },
} satisfies Landmark;
