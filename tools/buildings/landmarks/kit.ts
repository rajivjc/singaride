import type { Site } from '../generic.ts';
import type { Mesh, Paint, V3 } from '../mesh.ts';
import { centroid, circle, inset, scaled, type P, type Ring } from '../shape.ts';

export const paint = (colour: string, facade: Paint['facade'] = 'plain', accent: Paint['accent'] = 'white', seed = 0): Paint =>
  ({ colour, facade, accent, seed });

/** Glass drawn as a plain surface: looks the same by day, and has a lit room behind it after dark. */
export const lit = (p: Paint): Paint => ({ ...p, accent: 'window' });
/** Whether someone is in the room behind a window, for a share of the windows. The same window always gets the same answer. */
export const someoneIn = ([x, y, z]: V3, share: number): boolean => {
  const n = Math.sin(Math.round(x * 4) * 12.9898 + Math.round(y * 4) * 37.719 + Math.round(z * 4) * 78.233) * 43758.5453;
  return n - Math.floor(n) < share;
};

export const WHITE = paint('#dedbd1');
export const STONE = paint('#d8d0bf');
export const STEEL = paint('#d6d9da');
export const DARK = paint('#4b5054');

export const groundAt = (site: Site, x: number, z: number): number => site.city.groundAt(x - site.dx, z - site.dz);

export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
export const along = (a: P, b: P, t: number): P => [mix(a[0], b[0], t), mix(a[1], b[1], t)];
export const steps = (n: number): number[] => Array.from({ length: n + 1 }, (_, i) => i / n);

/** A dome shaped by an outline: `profile` gives [share of the outline, height]. */
export function shell(mesh: Mesh, ring: Ring, profile: P[], p: Paint, repeat: P, centre: P = centroid(ring)): void {
  const loop = [...ring, ring[0]!];
  mesh.sheet(profile.map(([k, y]) => loop.map(([x, z]): V3 => [centre[0] + (x - centre[0]) * k, y, centre[1] + (z - centre[1]) * k])), p, repeat);
}

/** Splits an outline into evenly spaced points. */
export function resample(ring: Ring, n: number): Ring {
  const lengths = ring.map((p, i) => Math.hypot(ring[(i + 1) % ring.length]![0] - p[0], ring[(i + 1) % ring.length]![1] - p[1]));
  const total = lengths.reduce((a, b) => a + b, 0);
  const out: Ring = [];
  let i = 0;
  let passed = 0;
  for (let k = 0; k < n; k++) {
    const want = (k / n) * total;
    while (passed + lengths[i]! < want) passed += lengths[i++]!;
    out.push(along(ring[i]!, ring[(i + 1) % ring.length]!, (want - passed) / lengths[i]!));
  }
  return out;
}

/** Round columns standing in front of a wall, with a beam across their tops. */
export function colonnade(mesh: Mesh, a: P, b: P, options: { y: number; height: number; radius: number; gap: number; out: number; p: Paint }): void {
  const { y, height, radius, gap, out, p } = options;
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const ux = (b[0] - a[0]) / length;
  const uz = (b[1] - a[1]) / length;
  const n = Math.max(1, Math.round(length / gap));
  for (let i = 0; i <= n; i++) {
    const [x, z] = along(a, b, Math.min(1 - radius / length, Math.max(radius / length, i / n)));
    const cx = x - uz * out;
    const cz = z + ux * out;
    mesh.turned(cx, cz, [[radius, y], [radius * 0.84, y + height * 0.95]], 10, p);
    mesh.box(cx, cz, ux, uz, radius * 2.7, radius * 2.7, y, y + height * 0.04, p);
    mesh.box(cx, cz, ux, uz, radius * 2.7, radius * 2.7, y + height * 0.93, y + height, p, p, true);
  }
  const m = along(a, b, 0.5);
  const deep = out + radius * 1.5;
  mesh.box(m[0] - (uz * deep) / 2, m[1] + (ux * deep) / 2, ux, uz, length + radius * 2, deep, y + height, y + height * 1.12, p, p, true);
}

/** A triangular gable over a porch. The front runs from a to b, facing left of travel. */
export function pediment(mesh: Mesh, a: P, b: P, deep: number, y: number, rise: number, wall: Paint, tiles: Paint): void {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const back = (p: P): P => [p[0] + ((b[1] - a[1]) / length) * deep, p[1] - ((b[0] - a[0]) / length) * deep];
  const m = along(a, b, 0.5);
  const c = back(b);
  const d = back(a);
  const n = back(m);
  const v = (p: P, h: number): V3 => [p[0], h, p[1]];
  const i = mesh.vertex(v(a, y), [0, 0], wall);
  mesh.vertex(v(b, y), [1, 0], wall);
  mesh.vertex(v(m, y + rise), [0.5, 0.3], wall);
  mesh.triangle(i, i + 1, i + 2);
  const j = mesh.vertex(v(c, y), [0, 0], wall);
  mesh.vertex(v(d, y), [1, 0], wall);
  mesh.vertex(v(n, y + rise), [0.5, 0.3], wall);
  mesh.triangle(j, j + 1, j + 2);
  mesh.panel(v(b, y), v(c, y), v(n, y + rise), v(m, y + rise), tiles);
  mesh.panel(v(d, y), v(a, y), v(m, y + rise), v(n, y + rise), tiles);
}

/** A square clock face on each side of a tower. */
export function clocks(mesh: Mesh, cx: number, cz: number, ux: number, uz: number, half: number, y: number, radius: number): void {
  for (const [nx, nz] of [[ux, uz], [-ux, -uz], [-uz, ux], [uz, -ux]] as const) {
    const disc = (r: number, off: number, p: Paint): void => {
      const x = cx + nx * (half + off);
      const z = cz + nz * (half + off);
      const c = mesh.vertex([x, y, z], [0.5, 0.5], p);
      const n = 16;
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * Math.PI * 2;
        mesh.vertex([x + nz * Math.cos(a) * r, y + Math.sin(a) * r, z - nx * Math.cos(a) * r], [0.5, 0.5], p);
      }
      for (let i = 1; i <= n; i++) mesh.triangle(c, c + i, c + i + 1);
    };
    disc(radius * 1.12, 0.04, DARK);
    disc(radius, 0.08, WHITE);
    for (const [turn, long, wide] of [[0.35, 0.8, 0.08], [2.4, 0.55, 0.11]] as const) {
      const tip = (r: number, side: number): V3 => {
        const s = Math.cos(turn) * r - Math.sin(turn) * side;
        const t = Math.sin(turn) * r + Math.cos(turn) * side;
        return [cx + nx * (half + 0.12) + nz * s, y + t, cz + nz * (half + 0.12) - nx * s];
      };
      mesh.quad(tip(0, -wide * radius), tip(long * radius, -wide * radius), tip(long * radius, wide * radius), tip(0, wide * radius), DARK);
    }
  }
}

/** A flagpole or spire. */
export function mast(mesh: Mesh, x: number, z: number, y: number, height: number, radius: number, p: Paint): void {
  mesh.turned(x, z, [[radius, y], [radius * 0.3, y + height]], 6, p);
}

/** A stretched ball, turned by `yaw` about the upright axis. */
export function ball(mesh: Mesh, [x, y, z]: V3, [rx, ry, rz]: V3, p: Paint, yaw = 0, sides = 12): void {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const rows = sides / 2;
  mesh.sheet(steps(rows).map((t) => {
    const up = -Math.cos(t * Math.PI);
    const wide = Math.sin(t * Math.PI);
    return Array.from({ length: sides + 1 }, (_, i): V3 => {
      const a = (i / sides) * Math.PI * 2;
      const u = Math.cos(a) * wide * rx;
      const v = -Math.sin(a) * wide * rz;
      return [x + u * c - v * s, y + up * ry, z + u * s + v * c];
    });
  }), p);
}

/** The part of an outline from the corner nearest `from` to the corner nearest `to`. */
export function side(ring: Ring, from: P, to: P): [P, P] {
  const nearest = (q: P): P => ring.reduce((best, p) => (Math.hypot(p[0] - q[0], p[1] - q[1]) < Math.hypot(best[0] - q[0], best[1] - q[1]) ? p : best));
  const a = nearest(from);
  const b = nearest(to);
  // Outlines run so that the outside is on the left of travel on a map with north up.
  const i = ring.indexOf(a);
  const j = ring.indexOf(b);
  return (j - i + ring.length) % ring.length <= ring.length / 2 ? [a, b] : [b, a];
}

/** A church tower with a spire, for churches whose own shape matters less than their steeple. */
export function steeple(site: Site, [x, z]: P, [ux, uz]: P, wide: number, shoulder: number, top: number): void {
  const { mesh } = site;
  const y = groundAt(site, x, z);
  mesh.box(x, z, ux, uz, wide, wide, y, y + shoulder, paint('#f4f1e8', 'church'), WHITE);
  mesh.box(x, z, ux, uz, wide * 1.15, wide * 1.15, y + shoulder, y + shoulder + 0.6, WHITE, WHITE, true);
  mesh.prism(circle(x, z, wide * 0.42, 8), y + shoulder + 0.6, y + mix(shoulder, top, 0.3), WHITE);
  mesh.pyramid(circle(x, z, wide * 0.46, 8), y + mix(shoulder, top, 0.3), [x, y + top, z], WHITE);
  mast(mesh, x, z, y + top - 0.5, 2, 0.08, WHITE);
  mesh.box(x, z, ux, uz, 0.9, 0.12, y + top + 0.7, y + top + 0.85, WHITE, WHITE, true);
}

export const LEAVES = paint('#4f7a3c', 'planting', 'planting');

export interface Garden {
  from: number;
  to: number;
}

/** A tower with whole floors left open for trees. Heights are above the ground. */
export function gardenTower(site: Site, ring: Ring, height: number, gardens: Garden[], skin: Paint, frame: Paint, lobby: number): number {
  const { mesh } = site;
  const ground = Math.min(...ring.map(([x, z]) => groundAt(site, x, z)));
  const core = scaled(ring, 0.55);
  mesh.walls(ring, ground, ground + lobby, { ...skin, facade: 'lobby' });
  let level = lobby;
  for (const { from, to } of [...gardens, { from: height, to: height }]) {
    mesh.walls(ring, ground + level, ground + from, skin);
    mesh.floor(ring, ground + from, { ...frame, facade: 'roof' });
    if (level > lobby) mesh.floor(ring, ground + level, frame, [], true);
    if (to > from) {
      mesh.walls(core, ground + from, ground + to, paint('#8ea5b1', 'curtain'));
      const edge = inset(ring, 1.4);
      mesh.prism(edge, ground + from, ground + from + 1.3, LEAVES);
      for (const [x, z] of resample(inset(ring, 0.9), 14)) mesh.box(x, z, 1, 0, 0.9, 0.9, ground + from, ground + to, frame);
      resample(inset(ring, 4), 11).forEach(([x, z], i) => {
        const tall = Math.min((to - from) * 0.6, 4 + (i % 3) * 1.6);
        mesh.turned(x, z, [[0.2, ground + from], [0.14, ground + from + tall]], 5, paint('#75614a'));
        ball(mesh, [x, ground + from + tall + 1, z], [2.1, 1.7, 2.1], LEAVES, i, 8);
      });
    }
    level = to;
  }
  return ground + height;
}
