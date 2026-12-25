/**
 * Toa Payoh Town Park as it was before it closed for rebuilding in 2024: the lookout tower of 1973,
 * the ponds with their white bridge and waterfall, and the pavilion and pergolas on the lawn.
 *
 * From photos: the shape of the tower and its head, the arched railing, the stone edge of the ponds,
 * the curved stone wall of the waterfall, the pergola beams with their holes, the gazebo's two roofs.
 * The tower is 25 m high. Other sizes, and where the pavilion, pergolas and waterfall stood, are guesses.
 */
import type { Site } from '../generic.ts';
import type { Mesh, Paint, V3 } from '../mesh.ts';
import { Face } from '../relief.ts';
import { circle, contains, rectangle, type P, type Ring } from '../shape.ts';
import type { Landmark } from './index.ts';
import { groundAt, mix, paint, steps } from './kit.ts';
import { BRIDGES, EAST_POND, FALLS, GAZEBO, ISLANDS, LEVEL, PATH, PATHS, PLANTERS, ROOF, ROUND, TOWER, WEST_POND, arc } from './toa-payoh-town-park/layout.ts';

const TOWER_WHITE = paint('#c2cec6');
const TOWER_SHADE = paint('#a3b0a9');
const INSIDE = paint('#59656a');
const RAIL = paint('#33403f');
const PALE = paint('#dcdad0');
const CONCRETE = paint('#b9b4a6');
const RED_KERB = paint('#93705f');
const UNDER = paint('#23302c');
const WALL_STONE = paint('#77766e', 'brick');
const FALLING = paint('#e3eded');
const BROWN = paint('#4a3a32');
const BROWN_LIGHT = paint('#5e4b40');
const CEILING = paint('#d8d3c4');
const ROOFING = paint('#6d6259', 'metal');
const SHINGLES = paint('#6b5546', 'tiles');
const TIMBER = paint('#6a4c37');
const LILY = ['#7f9a45', '#6d8f42', '#93a04a'].map((c) => paint(c));
const ROCK = ['#8c6d59', '#9b7f6a', '#7b6658', '#a08d7a'].map((c) => paint(c));

/** Always the same number from 0 to 1 for the same seed. */
const chance = (seed: number): number => {
  const s = Math.sin(seed * 12.9898) * 43758.5453;
  return s - Math.floor(s);
};

type Here = (p: P) => P;
const inTile = (tx: number, ty: number): Here => ([e, n]) => [e - tx * 256, (ty + 1) * 256 - n];

/** A boulder that sits a little way into the ground. */
function boulder(mesh: Mesh, [x, z]: P, y: number, size: number, seed: number): void {
  const sides = 7;
  const [long, wide, tall, turn] = [size * (0.9 + chance(seed) * 0.5), size * (0.7 + chance(seed + 1) * 0.3), size * (0.55 + chance(seed + 2) * 0.35), chance(seed + 3) * 6];
  const rows = [[0.92, -0.3], [1, 0.25], [0.72, 0.78], [0.22, 1]].map(([r, h], k): V3[] => {
    const ring = Array.from({ length: sides }, (_, i): V3 => {
      const a = (i / sides) * Math.PI * 2;
      const bump = r! * (0.84 + 0.32 * chance(seed + i * 3.1 + k * 7.7));
      const [u, v] = [Math.cos(a) * long * bump, -Math.sin(a) * wide * bump];
      return [x + u * Math.cos(turn) - v * Math.sin(turn), y + h! * tall, z + u * Math.sin(turn) + v * Math.cos(turn)];
    });
    return [...ring, ring[0]!];
  });
  mesh.sheet(rows, ROCK[Math.floor(chance(seed + 9) * ROCK.length)]!);
  mesh.floor(rows.at(-1)!.slice(1).map(([a, , b]): P => [a, b]).reverse(), y + tall, ROCK[0]!);
}

// ---------------------------------------------------------------- the lookout tower

/** Corners of an eight-sided ring with flat sides to the four winds, anticlockwise on a north-up map. */
const eight = ([x, z]: P, across: number): Ring => circle(x, z, across / 2 / Math.cos(Math.PI / 8), 8).map(([a, b]): P => {
  const [c, s] = [Math.cos(Math.PI / 8), Math.sin(Math.PI / 8)];
  return [x + (a - x) * c - (b - z) * s, z + (a - x) * s + (b - z) * c];
});

function tower(site: Site, at: P): void {
  const { mesh, details, blockers } = site;
  const y = groundAt(site, ...at);
  const [LANDINGS, STOREY] = [6, 3.15];
  const shaft = y + LANDINGS * STOREY;
  const outer = eight(at, 5);
  outer.forEach((a, i) => {
    const b = outer[(i + 1) % 8]!;
    const f = new Face(mesh, a, b);
    if (i % 2 === 0) {
      // A solid panel over the full height, with joints where it was cast in pieces.
      f.block(-0.06, f.length + 0.06, y - 0.3, shaft + 0.25, -0.22, 0.05, TOWER_WHITE, true);
      const fine = f.on(details);
      for (let k = 1; k < LANDINGS; k++) fine.flat(-0.05, f.length + 0.05, y + k * STOREY + 0.35, y + k * STOREY + 0.39, 0.056, TOWER_SHADE);
      return;
    }
    // An open bay: a beam at each landing, a railing above it, and shade behind.
    for (let k = 0; k <= LANDINGS; k++) {
      const floor = y + k * STOREY;
      if (k) f.block(0, f.length, floor - 0.42, floor + 0.04, -0.25, -0.04, TOWER_WHITE, true);
      if (k === LANDINGS || k === 0) continue;
      const fine = f.on(details);
      fine.block(0, f.length, floor + 1.04, floor + 1.1, -0.14, -0.08, RAIL, true);
      for (let n = 1; n < 9; n++) fine.block((n / 9) * f.length - 0.014, (n / 9) * f.length + 0.014, floor, floor + 1.05, -0.125, -0.095, RAIL);
    }
  });
  // Landings and the stairs that wind around a dark core.
  mesh.prism(eight(at, 1.5), y, shaft + 3.2, INSIDE);
  for (let k = 1; k <= LANDINGS; k++) {
    const half = eight(at, 4.6);
    mesh.floor(half, y + k * STOREY, CONCRETE);
    mesh.floor(half, y + k * STOREY - 0.18, TOWER_SHADE, [], true);
  }
  for (let k = 0; k < LANDINGS; k++) {
    for (let n = 0; n < 14; n++) {
      const a = ((n + 0.5) / 14) * Math.PI * 1.7 + k * 0.6;
      const h = y + (k + (n + 1) / 15) * STOREY;
      details.box(at[0] + Math.cos(a) * 1.45, at[1] - Math.sin(a) * 1.45, Math.cos(a), -Math.sin(a), 1.35, 0.5, h - 0.16, h, CONCRETE, CONCRETE, true);
    }
  }
  // A box of a balcony near the top, on the west side.
  const box = rectangle(at[0] - 3.15, at[1], 1, 0, 1.5, 1.9);
  mesh.prism(box, shaft - 3.4, shaft - 1.1, TOWER_WHITE, TOWER_WHITE, true);
  mesh.box(at[0] - 3.92, at[1], 0, 1, 1.3, 0.04, shaft - 2.35, shaft - 1.5, INSIDE);

  // The head: folded triangles open out from a narrow neck to a wide rim, under a low eight-sided roof.
  const neck = eight(at, 4.3);
  const rim = eight(at, 7.6);
  const [low, wide, top] = [shaft + 0.25, y + 22.7, y + 25];
  const v = ([x, z]: P, h: number): V3 => [x, h, z];
  mesh.prism(eight(at, 5), shaft, low, TOWER_WHITE, CONCRETE);
  rim.forEach((a, i) => {
    const b = rim[(i + 1) % 8]!;
    const [c, d] = [neck[i]!, neck[(i + 1) % 8]!];
    const foot: P = [(c[0] + d[0]) / 2, (c[1] + d[1]) / 2];
    // Each triangle is a thin slab that hangs from the rim with its point on the neck.
    const back = ([x, z]: P): P => [x + (at[0] - x) * 0.06, z + (at[1] - z) * 0.06];
    const face = (p: V3, q: V3, r: V3, colour: Paint): void => mesh.quad(p, q, r, r, colour);
    face(v(foot, low), v(b, wide), v(a, wide), TOWER_WHITE);
    face(v(back(foot), low), v(back(a), wide), v(back(b), wide), TOWER_SHADE);
    // A slim rib along each fold stands between them.
    const m = new Face(details, c, d);
    m.block(0, m.length, low, low + 1, -0.1, -0.05, RAIL, true);
  });
  mesh.loft(rim, wide, eight(at, 7.8), wide + 0.75, TOWER_WHITE);
  mesh.floor(rim, wide, TOWER_SHADE, [], true);
  mesh.loft(eight(at, 7.8), wide + 0.75, eight(at, 3), top, TOWER_WHITE);
  mesh.floor(eight(at, 3), top, TOWER_SHADE);
  blockers.circles.push([...at, 2.95, y - 1, shaft]);
}

// ---------------------------------------------------------------- ponds

const near = (line: P[], [x, z]: P): number => Math.min(...line.slice(1).map((b, i) => {
  const a = line[i]!;
  const l = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2;
  const t = Math.max(0, Math.min(1, ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / l));
  return Math.hypot(x - mix(a[0], b[0], t), z - mix(a[1], b[1], t));
}));

/** Evenly spaced points round an outline. */
function stepped(ring: Ring, gap: number): Ring {
  const out: Ring = [];
  let left = 0;
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (; left < l; left += gap) out.push([mix(a[0], b[0], left / l), mix(a[1], b[1], left / l)]);
    left -= l;
  });
  // The last one would nearly touch the first.
  const [first, last] = [out[0]!, out.at(-1)!];
  if (Math.hypot(first[0] - last[0], first[1] - last[1]) < gap / 2) out.pop();
  return out;
}

/** A low pale wall along the water. `sign` is 1 for a pond and -1 for an island. */
function rim(site: Site, ring: Ring, bridges: P[][], sign: number, p: Paint): void {
  const points = stepped(ring, 0.8);
  const n = points.length;
  const turn = points.reduce((sum, [x, z], i) => sum + x * points[(i + 1) % n]![1] - points[(i + 1) % n]![0] * z, 0);
  const way = Math.sign(turn) * sign;
  /** Across the wall, from the lawn to under the water. */
  const profile: P[] = [[-0.34, 2.9], [-0.34, 3.2], [-0.29, 3.25], [0.1, 3.25], [0.15, 3.2], [0.15, LEVEL - 0.25]];
  const row = (i: number): V3[] => {
    const [a, q, b] = [points[(i + n - 1) % n]!, points[i % n]!, points[(i + 1) % n]!];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const [nx, nz] = [(-(b[1] - a[1]) / l) * way, ((b[0] - a[0]) / l) * way];
    return profile.map(([out, h]): V3 => [q[0] + nx * out, h, q[1] + nz * out]);
  };
  const clear = (i: number): boolean => bridges.every((line) => near(line, points[i % n]!) > PATH / 2 + 0.05);
  for (let i = 0; i < n; i++) {
    if (!clear(i) || !clear(i + 1)) continue;
    const [a, b] = way > 0 ? [row(i), row(i + 1)] : [row(i + 1), row(i)];
    for (let k = 0; k + 1 < profile.length; k++) site.mesh.panel(a[k + 1]!, b[k + 1]!, b[k]!, a[k]!, p);
  }
}

/** One side of a bridge: a pale edge beam on short piers, with a railing of small arches. */
function parapet(site: Site, a: P, b: P): void {
  const { mesh, details } = site;
  const f = new Face(mesh, a, b);
  const y = 3.1;
  f.flat(-0.1, f.length + 0.1, LEVEL - 0.1, y - 0.3, 0.03, UNDER);
  f.block(-0.05, f.length + 0.05, y - 0.36, y + 0.14, -0.02, 0.2, PALE, true);
  f.block(-0.05, f.length + 0.05, y + 0.88, y + 1, -0.02, 0.18, PALE, true);
  const n = Math.max(1, Math.round(f.length / 0.62));
  const fine = f.on(details);
  const wide = f.length / n;
  for (let i = 0; i < n; i++) {
    const c = (i + 0.5) * wide;
    const bend = steps(6).map((t): [number, number] => [c - Math.cos(t * Math.PI) * wide * 0.5, y + 0.14 + Math.sin(t * Math.PI) ** 0.75 * 0.74]);
    const thin = steps(6).map((t): [number, number] => [c - Math.cos(t * Math.PI) * wide * 0.36, y + 0.14 + Math.sin(t * Math.PI) ** 0.75 * 0.6]);
    for (let k = 0; k < 6; k++) {
      const corner = ([u, h]: [number, number], d: number): V3 => fine.at(u, h, d);
      details.quad(corner(thin[k]!, 0.13), corner(thin[k + 1]!, 0.13), corner(bend[k + 1]!, 0.13), corner(bend[k]!, 0.13), PALE);
      details.quad(corner(thin[k + 1]!, 0.05), corner(thin[k]!, 0.05), corner(bend[k]!, 0.05), corner(bend[k + 1]!, 0.05), PALE);
    }
  }
}

function bridge(site: Site, line: P[], lines: P[][], water: Ring): void {
  for (const s of [1, -1]) {
    const edge = line.map((p, i): P => {
      const [a, b] = [line[Math.max(0, i - 1)]!, line[Math.min(line.length - 1, i + 1)]!];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      return [p[0] - (s * (b[1] - a[1]) * PATH) / 2 / l, p[1] + (s * (b[0] - a[0]) * PATH) / 2 / l];
    });
    const fine = edge.slice(1).flatMap((b, i) => {
      const a = edge[i]!;
      const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.6));
      return Array.from({ length: n }, (_, k): [P, P] => [[mix(a[0], b[0], k / n), mix(a[1], b[1], k / n)], [mix(a[0], b[0], (k + 1) / n), mix(a[1], b[1], (k + 1) / n)]]);
    });
    // Only where there is water beside it, and no other bridge joins. Pieces in line are joined up again.
    const runs: [P, P][] = [];
    for (const [a, b] of fine) {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const m: P = [(a[0] + b[0]) / 2 - (s * (b[1] - a[1]) * 0.35) / l, (a[1] + b[1]) / 2 + (s * (b[0] - a[0]) * 0.35) / l];
      if (!contains(water, ...m)) continue;
      if (lines.some((other) => near(other, m) < PATH / 2 + 0.1)) continue;
      const last = runs.at(-1);
      const straight = last && Math.hypot(last[1][0] - a[0], last[1][1] - a[1]) < 0.01
        && Math.abs((last[1][0] - last[0][0]) * (b[1] - a[1]) - (last[1][1] - last[0][1]) * (b[0] - a[0])) < 0.02 * l * Math.hypot(last[1][0] - last[0][0], last[1][1] - last[0][1]);
      if (straight) last[1] = b;
      else runs.push([a, b]);
    }
    for (const [a, b] of runs) s > 0 ? parapet(site, a, b) : parapet(site, b, a);
  }
}

const EAST = inTile(116, 135);
const WEST = inTile(115, 135);

/** A curved wall of grey stone that water runs down, with red rocks at its foot. */
function falls(site: Site, here: Here): void {
  const { mesh, details, blockers } = site;
  const { centre, radius, start, end } = FALLS;
  const n = 12;
  const inner = arc(centre, radius, start, end, n).map(here);
  const outer = arc(centre, radius + 0.7, start, end, n).map(here);
  const top = (i: number): number => 4.6 + 1 * Math.sin((i / n) * Math.PI);
  const v = (p: P, h: number): V3 => [p[0], h, p[1]];
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [inner[i]!, inner[i + 1]!, outer[i + 1]!, outer[i]!];
    const [h, k] = [top(i), top(i + 1)];
    // Seen from the water, the wall runs from right to left.
    mesh.panel(v(b, 2), v(a, 2), v(a, h), v(b, k), WALL_STONE);
    mesh.panel(v(d, 2.4), v(c, 2.4), v(c, k), v(d, h), WALL_STONE);
    mesh.panel(v(b, k), v(a, h), v(d, h), v(c, k), CONCRETE);
    if (i === 0) mesh.panel(v(a, 2), v(d, 2), v(d, h), v(a, h), WALL_STONE);
    if (i === n - 1) mesh.panel(v(c, 2), v(b, 2), v(b, k), v(c, k), WALL_STONE);
    blockers.walls.push([...d, ...c, 0, 5]);
    if (i < 2 || i > n - 3) continue;
    // Water in threads of different width.
    for (let j = 0; j < 7; j++) {
      const t = (j + chance(i * 7 + j)) / 7;
      const w = 0.012 + 0.05 * chance(i * 11 + j * 3);
      const p = (s: number, out: number): P => {
        const q: P = [mix(b[0], a[0], s), mix(b[1], a[1], s)];
        const m = here(centre);
        const l = Math.hypot(m[0] - q[0], m[1] - q[1]);
        return [q[0] + ((m[0] - q[0]) / l) * out, q[1] + ((m[1] - q[1]) / l) * out];
      };
      const lip = Math.min(h, k) + 0.02;
      details.quad(v(p(t - w, 0.3), LEVEL), v(p(t + w, 0.3), LEVEL), v(p(t + w, 0.04), lip), v(p(t - w, 0.04), lip), FALLING);
    }
  }
  for (let i = 0; i < 26; i++) {
    const a = mix(start - 0.12, end + 0.12, chance(i * 5.3));
    const r = radius - 0.5 - chance(i * 2.9) * 1.6;
    boulder(mesh, here([centre[0] + Math.cos(a) * r, centre[1] + Math.sin(a) * r]), LEVEL - 0.1, 0.35 + chance(i * 8.1) * 0.5, i * 13.7);
  }
}

function lilies(site: Site, middle: P, reach: number, count: number, seed: number, water: Ring): void {
  for (let i = 0; i < count; i++) {
    const a = i * 2.39996 + seed;
    const r = Math.sqrt((i + 0.5) / count) * reach;
    const p: P = [middle[0] + Math.cos(a) * r * 1.4, middle[1] + Math.sin(a) * r];
    if (!contains(water, ...p)) continue;
    site.details.floor(circle(...p, 0.2 + 0.2 * chance(i + seed), 7), LEVEL + 0.05 + (i % 3) * 0.012, LILY[i % 3]!);
  }
}

// ---------------------------------------------------------------- pavilion, pergolas and gazebo

/** A dark steel beam with a row of six-sided holes. */
function beam(site: Site, a: P, b: P, bottom: number, deep: number): void {
  const f = new Face(site.mesh, a, b);
  const band = deep * 0.2;
  for (const y of [bottom, bottom + deep - band]) f.block(0, f.length, y, y + band, -0.07, 0.07, BROWN, true);
  const n = Math.max(2, Math.round(f.length / (deep * 0.95)));
  const pitch = f.length / n;
  const [low, mid, high] = [bottom + band, bottom + deep / 2, bottom + deep - band];
  for (let i = 0; i <= n; i++) {
    // What is left between two holes is wide at both ends and narrow in the middle.
    const [u, w, t] = [i * pitch, pitch * 0.3, pitch * 0.1];
    const c = (x: number): number => Math.max(0, Math.min(f.length, x));
    for (const [y0, y1, w0, w1] of [[low, mid, w, t], [mid, high, t, w]] as const) {
      for (const s of [1, -1]) {
        const p = (x: number, y: number): V3 => f.at(c(u + s * x), y, s * 0.05);
        site.details.quad(p(-w0, y0), p(w0, y0), p(w1, y1), p(-w1, y1), BROWN);
      }
    }
  }
}

/** A post between two panels of crossed laths, dark steel. */
function pillar(site: Site, at: P, ux: number, uz: number, y: number, top: number): void {
  const { mesh, details, blockers } = site;
  mesh.box(...at, ux, uz, 0.26, 0.26, y - 0.3, top, BROWN);
  for (const s of [-1, 1]) {
    const f = new Face(details, [at[0] + ux * s * 0.6 - ux * 0.4, at[1] + uz * s * 0.6 - uz * 0.4], [at[0] + ux * s * 0.6 + ux * 0.4, at[1] + uz * s * 0.6 + uz * 0.4]);
    new Face(mesh, f.a, f.b).block(s > 0 ? 0.74 : 0, s > 0 ? 0.8 : 0.06, y, top, -0.03, 0.03, BROWN, true);
    const n = 5;
    for (let k = 0; k < n; k++) {
      const [y0, y1] = [mix(y + 0.1, top, k / n), mix(y + 0.1, top, (k + 1) / n)];
      for (const [p, q] of [[0, 0.8], [0.8, 0]] as const) {
        for (const d of [0.012, -0.012]) {
          const [l, r] = d > 0 ? [p, q] : [q, p];
          const [h0, h1] = d > 0 ? [y0, y1] : [y1, y0];
          details.quad(f.at(l, h0, d), f.at(r, h1, d), f.at(r, h1 + 0.05, d), f.at(l, h0 + 0.05, d), BROWN_LIGHT);
        }
      }
    }
  }
  blockers.circles.push([...at, 0.75, y - 1, top]);
}

/** Beams on both sides of the timber deck, with slats across. */
function pergola(site: Site, a: P, b: P): void {
  const { mesh, details } = site;
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [ux, uz] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  const y = groundAt(site, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
  const top = y + 3.7;
  const side = (s: number, u: number): P => [a[0] + ux * u - uz * s * 2.5, a[1] + uz * u + ux * s * 2.5];
  for (const s of [-1, 1]) {
    beam(site, side(s, 0.4), side(s, l - 0.4), top, 0.7);
    for (const u of [0.24, 0.76]) pillar(site, side(s, l * u), ux, uz, y, top);
  }
  const n = Math.round(l / 1.6);
  for (let i = 0; i <= n; i++) {
    const u = mix(0.7, l - 0.7, i / n);
    const p = (i % 4 === 0 ? mesh : details);
    p.box(a[0] + ux * u, a[1] + uz * u, -uz, ux, 5.8, 0.09, top + 0.7, top + 0.86, BROWN, BROWN, true);
  }
}

/** The open pavilion: a sweep of roof around a round step with a tree. */
function pavilion(site: Site, here: Here): void {
  const { mesh, details, blockers } = site;
  const y = groundAt(site, ...here(ROUND));
  const { from, to, start, end } = ROOF;
  const n = 18;
  const curve = (r: number): P[] => arc(ROUND, r, start, end, n).map(here);
  // The roof lifts towards the lawn.
  const height = (r: number): number => y + 3.7 + ((to - r) / (to - from)) * 0.9;
  const loop = (r: number, h: number): V3[] => curve(r).map(([x, z]): V3 => [x, h, z]);
  mesh.sheet([loop(to, height(to) + 0.3), loop(from, height(from) + 0.3)], ROOFING, [8, 1]);
  mesh.sheet([loop(from, height(from)), loop(to, height(to))], CEILING);
  const edge = (a: V3[], b: V3[]): void => { for (let i = 0; i < n; i++) mesh.panel(a[i]!, a[i + 1]!, b[i + 1]!, b[i]!, BROWN); };
  edge(loop(to, height(to) - 0.05), loop(to, height(to) + 0.34));
  edge(loop(from, height(from) - 0.05).reverse(), loop(from, height(from) + 0.34).reverse());
  for (const i of [0, n]) {
    const [p, q] = [curve(from)[i]!, curve(to)[i]!];
    const [a, b] = i ? [q, p] : [p, q];
    const [h, k] = i ? [height(to), height(from)] : [height(from), height(to)];
    for (const flip of [false, true]) {
      const corners: V3[] = [[a[0], h - 0.05, a[1]], [b[0], k - 0.05, b[1]], [b[0], k + 0.34, b[1]], [a[0], h + 0.34, a[1]]];
      const [c, d, e, f] = flip ? [corners[1]!, corners[0]!, corners[3]!, corners[2]!] : (corners as [V3, V3, V3, V3]);
      mesh.panel(c, d, e, f, BROWN);
    }
  }
  const posts = 5;
  for (let i = 0; i <= posts; i++) {
    const a = mix(start + 0.09, end - 0.09, i / posts);
    const at = (r: number): P => here([ROUND[0] + Math.cos(a) * r, ROUND[1] + Math.sin(a) * r]);
    for (const r of [from + 1.7, to - 1.7]) {
      const p = at(r);
      mesh.turned(...p, [[0.16, y + 0.5], [0.14, height(r)]], 10, BROWN);
      mesh.turned(...p, [[0.42, y - 0.2], [0.26, y + 0.62], [0.12, y + 0.63]], 4, CONCRETE);
      blockers.circles.push([...p, 0.45, y - 1, y + 3]);
    }
    const [p, q] = [at(from + 0.2), at(to - 0.2)];
    site.glow?.push(...[at((from + to) / 2)].flatMap(([x, z]) => [x, height(to) - 0.6, z]));
    // Under the sloping ceiling, so it follows the lower end.
    beam(site, p, q, height(to) - 0.55, 0.5);
  }
  // Two round steps with a tree in the middle, where people sit.
  const middle = here(ROUND);
  mesh.prism(circle(...middle, 3.4, 24), y - 0.2, y + 0.17, CONCRETE, paint('#a89a86', 'tiles'));
  mesh.prism(circle(...middle, 2.5, 24), y + 0.17, y + 0.42, CONCRETE, paint('#a89a86', 'tiles'));
  details.turned(...middle, [[3.42, y + 0.1], [3.45, y + 0.17], [3.3, y + 0.18]], 24, BROWN_LIGHT);
  blockers.circles.push([...middle, 3.45, y - 1, y + 0.6]);
}

/** A round planter of pale concrete. Its tree and shrubs come with the other plants. */
function planter(site: Site, at: P): void {
  const y = groundAt(site, ...at);
  site.details.turned(...at, [[1.15, y - 0.2], [1.3, y + 0.5], [1.34, y + 0.6], [1.16, y + 0.6], [1.12, y + 0.48]], 18, CONCRETE);
  site.details.floor(circle(...at, 1.14, 12), y + 0.5, paint('#4a3b2c'));
  site.blockers.circles.push([...at, 1.35, y - 1, y + 0.6]);
}

/** Dark timber posts, benches between them, and two roofs, one above the other. */
function gazebo(site: Site, here: Here): void {
  const { mesh, details, blockers } = site;
  const at = here(GAZEBO.at);
  const [ux, uz] = [GAZEBO.along[0], -GAZEBO.along[1]];
  const { long, wide } = GAZEBO;
  const y = groundAt(site, ...at);
  const ring = (k: number, m: number): Ring => rectangle(...at, ux, uz, k, m);
  mesh.prism(ring(long + 0.8, wide + 0.8), y - 0.3, y + 0.16, CONCRETE, paint('#a79f91', 'tiles'));
  const floor = y + 0.16;
  const roof = (k: number, m: number, k1: number, m1: number, low: number, high: number): void => {
    mesh.loft(ring(k, m), low, ring(k1, m1), high, SHINGLES);
    mesh.loft(ring(k1, m1), high - 0.12, ring(k, m), low - 0.12, TIMBER);
    mesh.walls(ring(k, m), low - 0.12, low, TIMBER);
    mesh.floor(ring(k1, m1), high - 0.12, TIMBER, [], true);
  };
  roof(long + 2, wide + 2, 3.4, 1.9, floor + 2.6, floor + 4);
  mesh.walls(ring(3.1, 1.6), floor + 3.8, floor + 4.5, TIMBER);
  roof(4.6, 3, 1.9, 0.12, floor + 4.4, floor + 5.5);
  for (const s of [-1, 1]) {
    for (const t of [-1, 0, 1]) {
      const p: P = [at[0] + (ux * t * long) / 2.15 - (uz * s * wide) / 2.15, at[1] + (uz * t * long) / 2.15 + (ux * s * wide) / 2.15];
      mesh.box(...p, ux, uz, 0.22, 0.22, floor, floor + 2.85, TIMBER);
      blockers.circles.push([...p, 0.3, y - 1, y + 3]);
      if (!t) continue;
      const q: P = [p[0] - (ux * t * long) / 4.3, p[1] - (uz * t * long) / 4.3];
      details.box(...q, ux, uz, long / 2.3 - 0.4, 0.42, floor + 0.4, floor + 0.47, BROWN_LIGHT, BROWN_LIGHT, true);
      for (const e of [-1, 1]) details.box(q[0] + ux * e * 1.1, q[1] + uz * e * 1.1, ux, uz, 0.1, 0.34, floor, floor + 0.4, TIMBER);
    }
  }
}

// ---------------------------------------------------------------- both halves of the park

/** Groups of large rocks on the lawn, each with its middle in SVY21. */
const ROCKS: P[] = [[29571, 34782], [29610, 34752], [29547, 34775]];

function west(site: Site): void {
  rim(site, WEST_POND.map(WEST), [], 1, PALE);
  lilies(site, WEST([29655, 34710]), 3.2, 26, 2, WEST_POND.map(WEST));
  pavilion(site, WEST);
  const deck = PATHS.find(({ why }) => why.includes('pergolas'))!.line.map(WEST);
  for (let i = 0; i + 1 < deck.length; i++) pergola(site, deck[i]!, deck[i + 1]!);
  for (const p of PLANTERS) planter(site, WEST(p));
  gazebo(site, WEST);
  ROCKS.forEach((middle, g) => {
    for (let i = 0; i < 6; i++) {
      const a = i * 2.4 + g;
      const p = WEST([middle[0] + Math.cos(a) * (0.5 + i * 0.36), middle[1] + Math.sin(a) * (0.4 + i * 0.2)]);
      boulder(site.mesh, p, groundAt(site, ...p), 0.95 - i * 0.08, g * 31 + i * 5.7);
    }
    const [x, z] = WEST(middle);
    site.blockers.circles.push([x, z, 2.2, 2, 4.2]);
  });
}

function east(site: Site): void {
  const water = EAST_POND.map(EAST);
  const lines = BRIDGES.map((l) => l.map(EAST));
  tower(site, EAST(TOWER));
  rim(site, water, lines, 1, PALE);
  for (const island of ISLANDS) rim(site, island.map(EAST), [], -1, RED_KERB);
  for (const line of lines) bridge(site, line, lines, water);
  falls(site, EAST);
  lilies(site, EAST([29735, 34705]), 2.6, 30, 1, water);
  lilies(site, EAST([29712, 34693]), 2.4, 24, 5, water);
}

export default {
  models: [
    { name: 'Toa Payoh Town Park, lawn and west pond', tile: '115_135', build: west },
    { name: 'Toa Payoh Town Park, lookout tower and east pond', tile: '116_135', build: east },
  ],
  corrections: {
    ...Object.fromEntries(['79baa85f', 'e6b8e8b5'].map((id) => [id, { hide: true, why: 'Toa Payoh Town Park is modelled by hand' }])),
    c9817007: { height: 4.6, floors: 1, look: { kind: 'pavilion' }, why: 'A curved building on its own beside the ponds, with no height on the map. One storey is a guess that suits a park' },
  },
} satisfies Landmark;
