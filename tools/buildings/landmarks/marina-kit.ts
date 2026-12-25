/** Parts shared by Marina Centre: hotel balconies, blank tiled walls and the fronts of the malls. */
import { facade } from '../../../src/modules/buildings/facades.ts';
import { blockModel } from '../blocking.ts';
import { nearestOn, type Block } from '../city.ts';
import { edgesOf, solid, type Edge, type Site } from '../generic.ts';
import { hash } from '../look.ts';
import type { Mesh, Paint, V3 } from '../mesh.ts';
import { tidy, type P, type Ring } from '../shape.ts';
import { sides, spot, type Side } from './downtown-kit.ts';
import { along, paint } from './kit.ts';

export const PLASTER = paint('#d6d5cf');
export const LEAF = paint('#4f7a3c', 'planting', 'planting');
const DECK = paint('#a7a49b');

/** Moves an open line sideways, away from the building when `by` is positive. */
export function shifted(line: P[], by: number): P[] {
  const pieces = line.slice(1).map((b, i): P => {
    const a = line[i]!;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
  });
  return line.map(([x, z], i) => {
    const m = pieces[Math.max(0, i - 1)]!;
    const n = pieces[Math.min(pieces.length - 1, i)]!;
    const k = Math.max(0.35, 1 + m[0] * n[0] + m[1] * n[1]);
    return [x + ((m[0] + n[0]) * by) / k, z + ((m[1] + n[1]) * by) / k];
  });
}

/** Evenly spaced points along an open line, both ends included. */
export function divided(line: P[], n: number): P[] {
  const l = line.slice(1).map((b, i) => Math.hypot(b[0] - line[i]![0], b[1] - line[i]![1]));
  const total = l.reduce((a, b) => a + b, 0);
  return Array.from({ length: n + 1 }, (_, k) => {
    let left = (k / n) * total;
    let i = 0;
    while (i < l.length - 1 && left > l[i]!) left -= l[i++]!;
    return along(line[i]!, line[i + 1]!, Math.min(1, left / (l[i]! || 1)));
  });
}

const strip = (mesh: Mesh, a: P[], ya: number, b: P[], yb: number, p: Paint): void => {
  for (let i = 0; i + 1 < a.length; i++) {
    const [s, t, u, v] = [a[i]!, a[i + 1]!, b[i + 1]!, b[i]!];
    mesh.quad([s[0], ya, s[1]], [t[0], ya, t[1]], [u[0], yb, u[1]], [v[0], yb, v[1]], p, [0, 0, 0.3, 0.3]);
  }
};

/** The seed that gives curtain walls the warm, calm rooms of a hotel after dark. */
export const HOTEL = 77;

/** Where the window pattern starts for the room at (x, z) and height y, so that lit rooms differ from floor to floor. */
export function roomAt([x, z]: P, y: number, p: Paint): P {
  const { cells } = facade(p.facade);
  const row = Math.round(y / 3.5);
  return [(Math.abs(Math.round(x * 0.7 + z * 0.9)) + row * 7) % 61 / cells[0], (row % 48) / cells[1]];
}

/** One storey of windows from a to b. */
export function roomRow(mesh: Mesh, a: P, b: P, y0: number, y1: number, p: Paint): void {
  const { width, cells } = facade(p.facade);
  const [u, v] = roomAt(a, y0, p);
  const bays = Math.max(1, Math.round((Math.hypot(b[0] - a[0], b[1] - a[1]) / width) * cells[0])) / cells[0];
  mesh.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], p, [u, v, u + bays, v + 1 / cells[1]]);
}

export interface Balconies {
  /** From the front of the parapet to the glass. */
  deep: number;
  parapet?: number;
  white?: Paint;
  glass: Paint;
  /** Metres between the walls that part one room from the next. */
  bay?: number;
  /** Those walls slope back from the parapet to the ceiling. */
  slanted?: boolean;
  /** Closes this share of every bay with a white panel, starting this far along it. Both count in bays. */
  closed?: { from: number; wide: number };
}

/** One floor of balconies along an open line that has the outside on the side `sides` calls away. */
export function balcony(mesh: Mesh, line: P[], y: number, tall: number, o: Balconies): void {
  const white = o.white ?? PLASTER;
  const rail = o.parapet ?? 1.05;
  const back = shifted(line, -o.deep);
  const inner = shifted(line, -0.22);
  strip(mesh, line, y - 0.28, line, y + rail, white);
  strip(mesh, line, y + rail, inner, y + rail, white);
  strip(mesh, inner, y + 0.02, back, y + 0.02, DECK);
  strip(mesh, back, y - 0.28, line, y - 0.28, white);
  for (let i = 0; i + 1 < back.length; i++) roomRow(mesh, back[i]!, back[i + 1]!, y, y + tall - 0.28, o.glass);
  if (!o.bay) return;
  for (let i = 0; i + 1 < line.length; i++) {
    const [a, b, c, d] = [line[i]!, line[i + 1]!, back[i]!, back[i + 1]!];
    const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / o.bay));
    for (let k = 0; o.closed && k < n; k++) {
      const from = (k + o.closed.from) / n;
      const [p, q] = [along(a, b, from), along(a, b, Math.min(1, from + o.closed.wide / n))];
      strip(mesh, [p, q], y + rail, [p, q], y + tall - 0.28, white);
    }
    for (let k = i ? 0 : 1; k < n; k++) {
      const [f, r] = [along(a, b, k / n), along(c, d, k / n)];
      const top = y + tall - 0.28;
      const high: P = o.slanted ? along(r, f, 0.25) : f;
      const front: V3[] = [[f[0], y + rail, f[1]], [r[0], y + rail, r[1]], [r[0], top, r[1]], [high[0], top, high[1]]];
      mesh.quad(front[0]!, front[1]!, front[2]!, front[3]!, white, [0, 0, 0.2, 0.2]);
      mesh.quad(front[1]!, front[0]!, front[3]!, front[2]!, white, [0, 0, 0.2, 0.2]);
    }
  }
}

/** Floors of balconies one above the other. */
export function balconies(mesh: Mesh, line: P[], y0: number, y1: number, o: Balconies, storey = 3.5): void {
  const n = Math.max(1, Math.round((y1 - y0) / storey));
  for (let i = 0; i < n; i++) balcony(mesh, line, y0 + ((y1 - y0) * i) / n, (y1 - y0) / n, o);
  ceiling(mesh, line, y1, o);
}

/** Closes the top of the highest balcony, seen from below. */
export function ceiling(mesh: Mesh, line: P[], y: number, o: Balconies): void {
  strip(mesh, shifted(line, -o.deep), y - 0.28, line, y - 0.28, o.white ?? PLASTER);
}

/** Thin lines between the slabs of a clad wall, across every `up` metres and upright every `over`. */
export function joints(mesh: Mesh, s: Side, y0: number, y1: number, over: number, up: number, p: Paint): void {
  const v = (d: number, y: number): V3 => {
    const [x, z] = spot(s, d, 0.03);
    return [x, y, z];
  };
  for (let y = y0 + up; y < y1 - 0.3; y += up) mesh.quad(v(0, y), v(s.length, y), v(s.length, y + 0.05), v(0, y + 0.05), p, [0, 0, 0.1, 0.1]);
  const n = Math.round(s.length / over);
  for (let i = 1; i < n; i++) {
    const d = (s.length * i) / n;
    mesh.quad(v(d - 0.025, y0), v(d + 0.025, y0), v(d + 0.025, y1), v(d - 0.025, y1), p, [0, 0, 0.1, 0.1]);
  }
}

/** A flat patch on a wall, `out` metres in front of it. */
export function patch(mesh: Mesh, s: Side, from: number, to: number, y0: number, y1: number, out: number, p: Paint): void {
  const [a, b] = [spot(s, from, out), spot(s, to, out)];
  mesh.panel([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], p);
}

/** Something solid fixed to a wall. */
export function slab(mesh: Mesh, s: Side, from: number, to: number, y0: number, y1: number, near: number, far: number, p: Paint, cap = p): void {
  const [x, z] = spot(s, (from + to) / 2, (near + far) / 2);
  mesh.box(x, z, s.t[0], s.t[1], to - from, far - near, y0, y1, p, cap, true);
}

export interface MallStyle {
  /** More of the front is clad in long bands. */
  metal?: boolean;
  /** Boxes of plain cladding over the glass. */
  cladding: Paint;
  /** The ledge over the shops and the line along the roof. */
  trim: Paint;
  banners: string[];
  /** Metres from one upright to the next. */
  bay: number;
  uprights: Paint;
  /** Height of the ledge above the ground. */
  ledge: number;
  planted?: boolean;
}

/** The outer walls of a mapped mall that can be seen, in tile metres. */
export function seen(block: Block, site: Site, ring: Ring = tidy(block.ring, 0.8)): (Side & { edge: Edge })[] {
  return edgesOf(ring, block, site.city).filter((e) => e.length > 1.2 && e.hidden < block.top - 2).map((edge) => {
    const move = ([x, z]: P): P => [x + site.dx, z + site.dz];
    return { ...sides([move(edge.a), move(edge.b)])[0]!, edge };
  });
}

/** True where a street runs close enough to a wall that nothing may stand out from it at riding height. */
export const streetBy = (site: Site, [x, z]: P, room: number): boolean =>
  site.city.streetsNear(x - site.dx, z - site.dz, 24).some((o) => o.level >= 0 && nearestOn(o, x - site.dx, z - site.dz).distance < o.width / 2 + room);

/**
 * The usual builder, without the plain stair tower it puts on walls of middling size.
 * It leaves that out on the largest buildings, so this one is called large meanwhile.
 */
export function smooth(block: Block, site: Site): void {
  const { area } = block;
  block.area = Math.max(area, 9001);
  solid(block, site);
  block.area = area;
}

/**
 * A mall drawn by the usual builder, with what its long walls lack: uprights, a ledge
 * with planting, boxes of cladding, hanging banners and a proper roof line.
 */
export function mall(block: Block, site: Site, o: MallStyle): void {
  const { mesh, details } = site;
  smooth(block, site);
  const { ground, top } = block;
  if (block.bottom > ground + 1 || top - ground < 8) return;
  const drawn = mesh.triangles;
  for (const s of seen(block, site)) {
    const foot = Math.max(ground, s.edge.hidden);
    slab(mesh, s, -0.35, s.length + 0.35, top - 0.9, top + 0.12, -0.1, 0.45, o.trim);
    if (foot > ground + 1 || s.length < 4) continue;
    const ledge = ground + o.ledge;
    const n = Math.max(1, Math.round(s.length / o.bay));
    const wide = s.length / n;
    for (let i = 0; i <= n; i++) {
      const at = spot(s, i * wide, 0.3);
      const from = streetBy(site, at, 0.9) ? ledge + 0.3 : ground;
      slab(mesh, s, Math.max(0, i * wide - 0.35), Math.min(s.length, i * wide + 0.35), from, top - 0.9, 0, 0.5, o.uprights);
    }
    for (let i = 0; i < n; i++) {
      const [from, to] = [i * wide, (i + 1) * wide];
      if (!streetBy(site, spot(s, (from + to) / 2, 1), 1.5)) {
        slab(mesh, s, from, to, ledge, ledge + 0.28, 0, 1.7, o.trim);
        if (o.planted) {
          slab(details, s, from + 0.5, to - 0.5, ledge + 0.28, ledge + 0.75, 1, 1.65, o.uprights);
          slab(details, s, from + 0.6, to - 0.6, ledge + 0.72, ledge + 1.25, 0.95, 1.75, LEAF);
        }
      }
      if (wide < 4) continue;
      const pick = hash(`${block.feature.id}${s.a.join()}${i}`);
      const [low, high] = [ledge + 1.6, top - 1.5];
      if (high - low < 2.4) continue;
      if (pick % 5 < 3 && (o.metal || pick % 5 < 2)) {
        slab(mesh, s, from + 0.6, to - 0.6, low, high, 0.05, 0.42, o.cladding);
        for (let y = low + 0.45; y < high - 0.2; y += 0.45) patch(details, s, from + 0.6, to - 0.6, y, y + 0.05, 0.45, paint('#77786f'));
      } else if (pick % 5 === 2 && o.banners.length) {
        const mid = (from + to) / 2;
        for (const k of [-1.5, 0, 1.5]) {
          const colour = o.banners[(pick + Math.round(k)) % o.banners.length]!;
          slab(details, s, mid + k - 0.55, mid + k + 0.55, low + 0.2, high - 0.3, 0.75, 0.8, paint(colour));
          slab(details, s, mid + k - 0.65, mid + k + 0.65, high - 0.3, high - 0.22, 0, 0.84, paint('#6d7173', 'metal'));
        }
      } else if (pick % 5 === 3 && o.planted) {
        slab(details, s, from + 0.8, to - 0.8, low, low + 0.5, 0.05, 0.75, o.uprights);
        slab(details, s, from + 0.9, to - 0.9, low + 0.1, low + 1.3, 0.1, 0.9, LEAF);
      }
    }
  }
  // The uprights stand outside the mapped outline.
  blockModel(mesh.drawn(drawn), site);
}
