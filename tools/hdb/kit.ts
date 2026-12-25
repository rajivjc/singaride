/** Small shapes and measurements that HDB blocks share. Everything here is in tile metres. */
import { GLYPHS } from '../../src/modules/buildings/facades.ts';
import { nearestOn } from '../buildings/city.ts';
import type { Site } from '../buildings/generic.ts';
import type { Mesh, Paint, V3 } from '../buildings/mesh.ts';
import { contains, type P, type Ring } from '../buildings/shape.ts';

export const plain = (colour: string): Paint => ({ facade: 'plain', colour });
export const lerp = (a: P, b: P, t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
export const CONCRETE = plain('#b9b6ad');
export const DARK = plain('#4b5054');
export const STEEL = plain('#a7aaa9');
/** Shines after dark. */
export const LAMP: Paint = { facade: 'plain', colour: '#e4e1d6', accent: 'lamp' };
export const LEAF: Paint = { facade: 'planting', colour: '#4f7a3c', accent: 'planting' };
export const FLAT: [number, number, number, number] = [0, 0, 0.1, 0.1];

export interface Side {
  a: P;
  b: P;
  length: number;
  /** Unit vector pointing out of the building. */
  nx: number;
  nz: number;
}

export const sidesOf = (ring: Ring): Side[] => ring.map((a, i) => {
  const b = ring[(i + 1) % ring.length]!;
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-6;
  return { a, b, length, nx: -(b[1] - a[1]) / length, nz: (b[0] - a[0]) / length };
});

/**
 * Moves the chosen sides inwards and joins up the rest. Sides that would turn
 * inside out or leave the outline are dropped from `chosen` and stay where they are.
 */
export function recess(sides: Side[], chosen: Set<number>, by: number): Ring {
  const ring = sides.map((s) => s.a);
  const n = sides.length;
  for (;;) {
    const out = sides.map((s, i): P => {
      const before = sides[(i + n - 1) % n]!;
      const [p, q] = [chosen.has((i + n - 1) % n) ? by : 0, chosen.has(i) ? by : 0];
      const k = before.nx * s.nz - before.nz * s.nx;
      if (Math.abs(k) < 0.12) return [s.a[0] - s.nx * Math.max(p, q), s.a[1] - s.nz * Math.max(p, q)];
      return [s.a[0] + (-p * s.nz + q * before.nz) / k, s.a[1] + (p * s.nx - q * before.nx) / k];
    });
    let bad = -1;
    for (let i = 0; i < n && bad < 0; i++) {
      const [s, a, b] = [sides[i]!, out[i]!, out[(i + 1) % n]!];
      const along = ((b[0] - a[0]) * (s.b[0] - s.a[0]) + (b[1] - a[1]) * (s.b[1] - s.a[1])) / s.length;
      const near = [(i + n - 1) % n, i, (i + 1) % n].filter((k) => chosen.has(k));
      if (!near.length) continue;
      const strayed = chosen.has(i) && [0.02, 0.5, 0.98].some((t) => {
        const m = lerp(a, b, t);
        return !contains(ring, m[0] + s.nx * 0.05, m[1] + s.nz * 0.05);
      });
      if (along < Math.min(0.05, s.length * 0.2) || strayed) bad = chosen.has(i) ? i : near.sort((p, q) => sides[p]!.length - sides[q]!.length)[0]!;
    }
    if (bad < 0) return out;
    chosen.delete(bad);
  }
}

/** Whether a rectangle lies inside a shape, with its long side along (ux, uz). Half lengths. */
export function fits(inside: (x: number, z: number) => boolean, x: number, z: number, ux: number, uz: number, along: number, across: number): boolean {
  const n = Math.max(1, Math.ceil(along));
  const m = Math.max(1, Math.ceil(across));
  for (let i = -n; i <= n; i++) {
    for (let j = -m; j <= m; j++) {
      if (Math.abs(i) !== n && Math.abs(j) !== m) continue;
      const [u, v] = [(i / n) * along, (j / m) * across];
      if (!inside(x + ux * u - uz * v, z + uz * u + ux * v)) return false;
    }
  }
  return true;
}

/** True where no street at ground level runs. Points are tile metres. */
export function streetClear(site: Site, x: number, z: number, room = 0.4): boolean {
  const [wx, wz] = [x - site.dx, z - site.dz];
  return !site.city.streetsNear(wx, wz, 14).some((s) => s.level === 0 && nearestOn(s, wx, wz).distance < s.width / 2 + room);
}

/** A flat upright panel from p to q, seen from its left. */
export function upright(mesh: Mesh, p: P, q: P, bottom: number, top: number, paint: Paint): void {
  mesh.quad([p[0], bottom, p[1]], [q[0], bottom, q[1]], [q[0], top, q[1]], [p[0], top, p[1]], paint, [0, 0, 0.1, 0.1]);
}

/** Letters standing just off a wall, centred on (x, z). The paint is the wall's, the accent the letters'. */
export function lettering(mesh: Mesh, words: string, x: number, z: number, s: { nx: number; nz: number }, bottom: number, tall: number, paint: Paint, longest = Infinity): void {
  const letters = [...words.toUpperCase()];
  const wide = Math.min(tall * 0.66, longest / letters.length);
  const [ux, uz] = [s.nz, -s.nx];
  letters.forEach((letter, i) => {
    const n = (GLYPHS.letters as string).indexOf(letter);
    if (n < 0) return;
    const from = (i - letters.length / 2) * wide;
    const at = (d: number, y: number): V3 => [x + ux * d + s.nx * 0.04, y, z + uz * d + s.nz * 0.04];
    const [u, v] = [(n % GLYPHS.across) / GLYPHS.across, Math.floor(n / GLYPHS.across) / GLYPHS.up];
    mesh.quad(at(from, bottom), at(from + wide, bottom), at(from + wide, bottom + tall), at(from, bottom + tall), { ...paint, facade: 'glyphs' },
      [u, v, u + 1 / GLYPHS.across, v + 1 / GLYPHS.up]);
  });
}

/** A lamp or tray seen only from below: an underside and the two long sides. Half `along` and `across` as in a box. */
export function hanging(mesh: Mesh, x: number, z: number, ux: number, uz: number, along: number, across: number, bottom: number, top: number, paint: Paint): void {
  const at = (u: number, v: number, y: number): V3 => [x + (ux * u - uz * v) / 2, y, z + (uz * u + ux * v) / 2];
  const flat: [number, number, number, number] = [0, 0, 0.1, 0.1];
  const [a, c] = [along, across];
  mesh.quad(at(-a, -c, bottom), at(a, -c, bottom), at(a, c, bottom), at(-a, c, bottom), paint, flat);
  mesh.quad(at(a, -c, bottom), at(-a, -c, bottom), at(-a, -c, top), at(a, -c, top), paint, flat);
  mesh.quad(at(-a, c, bottom), at(a, c, bottom), at(a, c, top), at(-a, c, top), paint, flat);
}
