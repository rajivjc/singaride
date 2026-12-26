/** Parts shared by the downtown towers: shafts, floor bands, fins, crowns and lobbies. */
import { facade } from '../../../src/modules/buildings/facades.ts';
import { lettering } from '../../hdb/kit.ts';
import type { RoomName } from '../../../src/modules/shopfronts/atlas.ts';
import { TOWER_FIRSTS } from '../../shopfronts/catalogue.ts';
import { dice, houseName } from '../../shopfronts/kit.ts';
import { nearestOn } from '../city.ts';
import { halls } from '../halls.ts';
import type { Site } from '../generic.ts';
import type { Mesh, Paint, V3 } from '../mesh.ts';
import { centroid, contains, inset, orient, tidy, type P, type Ring } from '../shape.ts';
import { DARK, STEEL, groundAt, paint } from './kit.ts';

export const ROOF = paint('#a9aba8', 'roof');
export const FRAME = paint('#3c4246', 'metal');
const GLASS_DOOR = paint('#7f8a8e', 'curtain', 'aluminium', 3);
const UNIT = paint('#8d9492', 'metal');
const LAMP = paint('#f2e3bd');
const BOARD = paint('#33393c', 'plain', 'white');

/** What is behind the glass at the foot of a tower, bay by bay, and the metal of its frames. Each tower has one of each. */
const MIXES: readonly (readonly RoomName[])[] = [
  ['lobby'], ['lobby', 'lounge', 'lobby'], ['lobby', 'gallery'], ['gallery', 'lobby', 'lobby'], ['lounge', 'lobby'], ['lobby', 'gallery', 'lounge'],
];
const METALS = ['#33383b', '#8b9092', '#4a4038', '#5b6467'];

export const lowest = (site: Site, ring: Ring): number => Math.min(...ring.map(([x, z]) => groundAt(site, x, z)));

/** Rounds every corner sharper than about 25 degrees. */
export function rounded(ring: Ring, radius: number, steps = 4): Ring {
  const out: Ring = [];
  ring.forEach((p, i) => {
    const a = ring[(i + ring.length - 1) % ring.length]!;
    const b = ring[(i + 1) % ring.length]!;
    const la = Math.hypot(a[0] - p[0], a[1] - p[1]);
    const lb = Math.hypot(b[0] - p[0], b[1] - p[1]);
    const ua: P = [(a[0] - p[0]) / la, (a[1] - p[1]) / la];
    const ub: P = [(b[0] - p[0]) / lb, (b[1] - p[1]) / lb];
    if (ua[0] * ub[0] + ua[1] * ub[1] < -0.9) return void out.push(p);
    const r = Math.min(radius, la * 0.45, lb * 0.45);
    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      const [q, s, w] = [(1 - t) ** 2, t * t, 2 * t * (1 - t)];
      out.push([
        (p[0] + ua[0] * r) * q + p[0] * w + (p[0] + ub[0] * r) * s,
        (p[1] + ua[1] * r) * q + p[1] * w + (p[1] + ub[1] * r) * s,
      ]);
    }
  });
  return tidy(out, 0.02);
}

/** The outline around a set of points. */
export function hull(points: P[]): Ring {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list: P[]): P[] => {
    const out: P[] = [];
    for (const p of list) {
      while (out.length > 1) {
        const [a, b] = [out[out.length - 2]!, out[out.length - 1]!];
        if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break;
        out.pop();
      }
      out.push(p);
    }
    return out.slice(0, -1);
  };
  return orient([...half(sorted), ...half([...sorted].reverse())]);
}

export interface Side { a: P; b: P; length: number; /** Along the wall. */ t: P; /** Away from the building. */ n: P }

export const sides = (ring: Ring): Side[] => ring.map((a, i) => {
  const b = ring[(i + 1) % ring.length]!;
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-6;
  const t: P = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
  return { a, b, length, t, n: [-t[1], t[0]] };
});

export const spot = (s: Side, along: number, out = 0): P => [s.a[0] + s.t[0] * along + s.n[0] * out, s.a[1] + s.t[1] * along + s.n[1] * out];

/** Evenly spaced places around an outline. Long sides start and end on a corner. */
export function around(ring: Ring, gap: number): { at: P; side: Side }[] {
  const out: { at: P; side: Side }[] = [];
  let carried = 0;
  for (const side of sides(ring)) {
    if (side.length > gap * 1.6) {
      const n = Math.round(side.length / gap);
      for (let i = 0; i < n; i++) out.push({ at: spot(side, (side.length * (i + 0.5)) / n), side });
      carried = 0;
    } else {
      carried += side.length;
      if (carried < gap) continue;
      carried -= gap;
      out.push({ at: spot(side, side.length / 2), side });
    }
  }
  return out;
}

/** Upright blades standing proud of the walls. */
export function fins(mesh: Mesh, ring: Ring, y0: number, y1: number, gap: number, deep: number, p: Paint, wide = 0.16): void {
  for (const { at: [x, z], side: { t, n } } of around(ring, gap)) blade(mesh, x, z, t, n, y0, y1, deep, wide, p);
}

export function blade(mesh: Mesh, x: number, z: number, t: P, n: P, y0: number, y1: number, deep: number, wide: number, p: Paint): void {
  const at = (s: number, o: number): P => [x + t[0] * s + n[0] * o, z + t[1] * s + n[1] * o];
  const [a, b, c, d] = [at(-wide / 2, 0), at(-wide / 2, deep), at(wide / 2, deep), at(wide / 2, 0)];
  mesh.wall(a, b, y0, y1, p);
  mesh.wall(b, c, y0, y1, p);
  mesh.wall(c, d, y0, y1, p);
}

/** A ledge running all the way round. */
export function belt(mesh: Mesh, ring: Ring, y: number, tall: number, out: number, p: Paint): void {
  const wide = inset(ring, -out);
  mesh.walls(wide, y, y + tall, p);
  ring.forEach((a, i) => {
    const j = (i + 1) % ring.length;
    const [b, c, d] = [ring[j]!, wide[j]!, wide[i]!];
    mesh.quad([d[0], y + tall, d[1]], [c[0], y + tall, c[1]], [b[0], y + tall, b[1]], [a[0], y + tall, a[1]], p);
    mesh.quad([a[0], y, a[1]], [b[0], y, b[1]], [c[0], y, c[1]], [d[0], y, d[1]], p);
  });
}

export function belts(mesh: Mesh, ring: Ring, y0: number, y1: number, step: number, tall: number, out: number, p: Paint): void {
  const n = Math.max(1, Math.round((y1 - y0) / step));
  for (let i = 0; i <= n; i++) belt(mesh, ring, y0 + ((y1 - y0) * i) / n, tall, out, p);
}

/** A flat roof behind a parapet, with a plant room and cooling fans. */
export function roof(mesh: Mesh, ring: Ring, y: number, edge: Paint, options: { parapet?: number; plant?: number; shrink?: number } = {}): void {
  const { parapet = 1.4, plant = 4, shrink = 5 } = options;
  mesh.floor(ring, y, ROOF);
  if (parapet) {
    const inner = inset(ring, 0.5);
    mesh.walls(ring, y, y + parapet, edge);
    inner.forEach((a, i) => mesh.wall(inner[(i + 1) % inner.length]!, a, y, y + parapet, edge));
    ring.forEach((a, i) => {
      const j = (i + 1) % ring.length;
      const h = y + parapet;
      mesh.quad([a[0], h, a[1]], [ring[j]![0], h, ring[j]![1]], [inner[j]![0], h, inner[j]![1]], [inner[i]![0], h, inner[i]![1]], edge);
    });
  }
  if (plant <= 0) return;
  const room = inset(ring, shrink);
  mesh.prism(room, y, y + plant, paint('#b4b7b5', 'metal'), ROOF);
  const [cx, cz] = centroid(room);
  const long = sides(room).reduce((a, b) => (b.length > a.length ? b : a));
  const on = (along: number, over: number): P => [cx + long.t[0] * along + long.n[0] * over, cz + long.t[1] * along + long.n[1] * over];
  const fits = (along: number, over: number, reach: number): boolean =>
    [-reach, reach].every((d) => contains(room, ...on(along + d, over)) && contains(room, ...on(along, over + d)));
  // Cooling units in a row, each with its fan, and pipes and tanks beside them.
  for (const k of [-0.3, -0.1, 0.1]) {
    if (!fits(long.length * k, 0, 2.2)) continue;
    const [x, z] = on(long.length * k, 0);
    mesh.box(x, z, long.t[0], long.t[1], 3.4, 3.4, y + plant, y + plant + 1.7, UNIT);
    mesh.turned(x, z, [[1.3, y + plant + 1.7], [1.4, y + plant + 2.3], [0.8, y + plant + 2.3], [0, y + plant + 2.1]], 8, DARK);
  }
  if (fits(long.length * 0.3, 0, 2)) {
    mesh.turned(...on(long.length * 0.3, 0), [[1.7, y + plant], [1.7, y + plant + 2.6], [0, y + plant + 3]], 10, paint('#c3c6c4', 'metal'));
  }
  if (parapet) cradle(mesh, inset(ring, 2.2), y);
}

/** The crane that lowers the window cleaners, parked at the edge of a roof. */
function cradle(mesh: Mesh, track: Ring, y: number): void {
  const s = sides(track).reduce((a, b) => (b.length > a.length ? b : a));
  if (s.length < 14) return;
  const [x, z] = spot(s, s.length * 0.3);
  const jib = paint('#d6b04a', 'metal');
  mesh.box(x, z, s.t[0], s.t[1], 2.4, 1.8, y, y + 2.2, jib);
  mesh.box(x, z, s.t[0], s.t[1], 0.7, 0.7, y + 2.2, y + 4.4, jib);
  const [ax, az] = spot(s, s.length * 0.3 + 3.2);
  mesh.box(ax, az, s.t[0], s.t[1], 9, 0.45, y + 4.4, y + 4.9, jib, jib, true);
}

/** Open screens rising above a roof, seen from both sides. */
export function screen(mesh: Mesh, ring: Ring, y0: number, y1: number, p: Paint, thick = 0.6): void {
  const inner = inset(ring, thick);
  mesh.walls(ring, y0, y1, p);
  inner.forEach((a, i) => mesh.wall(inner[(i + 1) % inner.length]!, a, y0, y1, p));
  const cap = { ...p, facade: 'metal' as const };
  ring.forEach((a, i) => {
    const j = (i + 1) % ring.length;
    mesh.quad([a[0], y1, a[1]], [ring[j]![0], y1, ring[j]![1]], [inner[j]![0], y1, inner[j]![1]], [inner[i]![0], y1, inner[i]![1]], cap);
  });
}

/** Walls whose tops follow a slope, closed by a roof at the same slope. */
export function sloped(mesh: Mesh, ring: Ring, y0: number, level: (x: number, z: number) => number, wall: Paint, cover: Paint, storeys?: number): void {
  const low = Math.min(...ring.map(([x, z]) => level(x, z)));
  for (const { a, b } of sides(ring)) {
    mesh.wall(a, b, y0, low, wall, { rise: [level(...a) - low, level(...b) - low], ...(storeys ? { storeys } : {}) });
  }
  mesh.floor(ring, level, cover);
}

export const DRIVE = 4.2;
/** Just above the highest ground surface, so that lawn never shows inside. */
const PAVED = 0.14;
export interface Drive { points: [number, number, number][]; half: number }

/** Streets that run in under a tower, such as drop-offs and car park ramps, in tile metres. */
export function drivesThrough(site: Site, glass: Ring, beside: readonly Ring[] = []): Drive[] {
  const within = (x: number, z: number): boolean => [glass, ...beside].some((r) => contains(r, x, z));
  const [cx, cz] = centroid(glass);
  const reach = Math.max(...[glass, ...beside].flat().map(([x, z]) => Math.hypot(x - cx, z - cz)));
  return site.city.streetsNear(cx - site.dx, cz - site.dz, reach + 260).filter((s) => s.level === 0).map((s) => {
    const points: Drive['points'] = [];
    s.points.forEach(([x, h, z], i) => {
      const q = s.points[i + 1];
      const n = q ? Math.max(1, Math.ceil(Math.hypot(q[0] - x, q[2] - z) / 1.5)) : 1;
      for (let k = 0; k < n; k++) {
        const t = k / n;
        points.push([x + ((q?.[0] ?? x) - x) * t + site.dx, h, z + ((q?.[2] ?? z) - z) * t + site.dz]);
      }
    });
    return { points, half: s.width / 2 + 0.7 };
  }).filter((d) => {
    // A street that only touches the outline with its end does not run in, whatever it joins there.
    const inside = d.points.map(([x, , z]) => within(x, z));
    return inside.some((within, i) => within && (inside.length < 3 || (i > 0 && i < inside.length - 1)));
  });
}

/** Plain walls and a ceiling along the part of a driveway that is under the building, or under the parts of it that stand `beside`. */
export function tunnel(mesh: Mesh, glass: Ring, d: Drive, all: Drive[], y: number, beside: readonly Ring[] = []): void {
  const within = (x: number, z: number): boolean => [glass, ...beside].some((r) => contains(r, x, z));
  const wall = paint('#a9a79f');
  /** Whether no street runs where this piece of wall would stand. */
  const clear = (a: P, b: P): boolean => ![0, 0.5, 1].some((t) => all.some((o) => {
    const near = nearestOn(o, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t);
    // A wider street that goes on from the end of this one does not reach back round its end.
    const last = [o.points[0]!, o.points.at(-1)!].some(([x, , z]) => Math.hypot(x - near.x, z - near.z) < 0.01);
    return near.distance < (last ? Math.min(o.half, d.half) : o.half) - 0.1;
  }));
  /** Where the last piece ended, on both sides. */
  let end: [P, P] | null = null;
  for (let i = 0; i + 1 < d.points.length; i++) {
    const [ax, , az] = d.points[i]!;
    const [bx, , bz] = d.points[i + 1]!;
    const l = Math.hypot(bx - ax, bz - az) || 1;
    const [nx, nz] = [(-(bz - az) / l) * d.half, ((bx - ax) / l) * d.half];
    const [p, q, r, s]: [P, P, P, P] = [[ax + nx, az + nz], [bx + nx, bz + nz], [bx - nx, bz - nz], [ax - nx, az - nz]];
    // A street may run half in and half out, so each side is cut off where it leaves the building.
    const under = (a: P, b: P): [P, P] | null => {
      const [first, second] = [within(...a), within(...b)];
      if (first && second) return [a, b];
      if (!first && !second) return null;
      let [low, high] = first ? [0, 1] : [1, 0];
      for (let k = 0; k < 6; k++) {
        const t = (low + high) / 2;
        if (within(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)) low = t;
        else high = t;
      }
      const cut: P = [a[0] + (b[0] - a[0]) * low, a[1] + (b[1] - a[1]) * low];
      return first ? [a, cut] : [cut, b];
    };
    const inside = within((ax + bx) / 2, (az + bz) / 2);
    const [left, right] = [under(p, q), under(r, s)];
    if (!inside && !left && !right) {
      end = null;
      continue;
    }
    // Only the bit of a side that stands in a street is left out, the rest is needed to close the building.
    const line = ([a, b]: [P, P], turn: boolean): void => {
      const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.15));
      const mark = (k: number): P => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n];
      for (let from = 0; from < n; from++) {
        let to = from;
        while (to < n && clear(mark(to), mark(to + 1))) to++;
        if (to === from) continue;
        if (turn) mesh.wall(mark(to), mark(from), y, y + DRIVE, wall);
        else mesh.wall(mark(from), mark(to), y, y + DRIVE, wall);
        from = to;
      }
    };
    if (left) line(left, true);
    if (right) line([right[1], right[0]], false);
    // On the outside of a bend, the pieces would leave a gap.
    if (end && Math.hypot(end[0][0] - p[0], end[0][1] - p[1]) > 0.05) {
      if (under(end[0], p) && clear(end[0], p)) for (const [a, b] of [[end[0], p], [p, end[0]]] as const) mesh.wall(a, b, y, y + DRIVE, wall);
      if (under(end[1], s) && clear(end[1], s)) for (const [a, b] of [[end[1], s], [s, end[1]]] as const) mesh.wall(a, b, y, y + DRIVE, wall);
    }
    end = [q, r];
    if (inside) mesh.floor(orient([p, q, r, s]), y + DRIVE, wall, [], true);
  }
  // A street that ends inside meets a wall, so that nobody rides on into the empty building.
  const last = d.points.length - 1;
  for (const [i, before] of [[0, 1], [last, last - 1]] as const) {
    const [x, , z] = d.points[i]!;
    const back = d.points[before];
    if (!back) continue;
    const meeting = within(x, z) ? all.filter((o) => o !== d && nearestOn(o, x, z).distance < o.half + 0.5) : [];
    if (meeting.length) {
      // Where streets meet at an angle, a rounded corner joins their walls.
      const reach = Math.max(d.half, ...meeting.map((o) => o.half));
      const corner = (k: number): P => [x + Math.cos((k / 12) * Math.PI) * reach, z + Math.sin((k / 12) * Math.PI) * reach];
      for (let k = 0; k < 24; k++) if (within(...corner(k)) && within(...corner(k + 1)) && clear(corner(k), corner(k + 1))) mesh.wall(corner(k + 1), corner(k), y, y + DRIVE, wall);
      continue;
    }
    const l = Math.hypot(x - back[0], z - back[2]) || 1;
    const [ux, uz] = [(x - back[0]) / l, (z - back[2]) / l];
    const [a, b]: [P, P] = [[x - uz * d.half, z + ux * d.half], [x + uz * d.half, z - ux * d.half]];
    // Another street takes over at the front, so the walls only have to reach it.
    if (!within(x + ux * 1.2, z + uz * 1.2)) {
      for (const [from, turn] of [[a, false], [b, true]] as const) {
        let far = 0;
        while (far < 3 && within(from[0] + ux * far, from[1] + uz * far)) far += 0.1;
        const to: P = [from[0] + ux * far, from[1] + uz * far];
        if (far) mesh.wall(turn ? to : from, turn ? from : to, y, y + DRIVE, wall);
      }
      continue;
    }
    for (const [p, q] of [[a, b], [b, a]] as const) mesh.wall(p, q, y, y + DRIVE, wall);
  }
}

export interface Lobby {
  height?: number;
  /** How far the glass stands back behind the columns. */
  back?: number;
  /** The wall inside, and the colour of the columns. */
  stone?: string;
  column?: Paint;
  gap?: number;
  radius?: number;
  square?: boolean;
  doors?: number;
  canopy?: string;
  /** Over the doors. Left out, the building gets a made-up name. */
  name?: string;
}

/**
 * The foot of a tower: glass set back behind columns, with doors under a canopy on
 * the sides that face a street. Returns the height where the shaft begins.
 */
export function lobby(site: Site, ring: Ring, options: Lobby = {}): number {
  const { mesh, details } = site;
  const { height = 9, back = 2.4, stone = '#cbb48f', gap = 9, radius = 0.55, square = false, doors = 2, canopy = '#c9ccca' } = options;
  const column = options.column ?? STEEL;
  const y = lowest(site, ring);
  const top = y + height;
  // Tiny steps in a mapped outline would fold over themselves when moved inwards.
  const glass = inset(tidy(ring, 0.8), back);
  // Paving under the overhang.
  mesh.floor(ring, y + PAVED, paint('#b5b1a8', 'roof'));
  const inside = paint(stone, 'foyer', 'timber', 5);
  const drives = drivesThrough(site, glass);
  const name = options.name ?? houseName(site, `tower/${Math.round(ring[0]![0] - site.dx)},${Math.round(ring[0]![1] - site.dz)}`, ring[0]!, true, TOWER_FIRSTS).join(' ');
  const roll = dice(name);
  const mix = MIXES[Math.floor(roll(0) * MIXES.length)]!;
  const metal = METALS[Math.floor(roll(1) * METALS.length)]!;
  const hall = (a: P, b: P, n: number): void => {
    halls(site, a, b, y + PAVED, top, { key: `${name}/${n}`, rooms: mix, metal, stone, bay: 8 + roll(2) * 4, deep: 6 + roll(3) * 8, tint: Math.floor(roll(4) * 6) });
  };
  for (const [k, s] of sides(glass).entries()) {
    if (!drives.length) {
      mesh.wall(s.a, s.b, y - 0.5, top, inside, { storeys: 1 });
      hall(s.a, s.b, k);
      continue;
    }
    // Leave the glass open where a driveway goes in.
    const n = Math.max(1, Math.ceil(s.length / 0.6));
    const open = Array.from({ length: n }, (_, i) => drives.some((d) => nearestOn(d, ...spot(s, (s.length * (i + 0.5)) / n)).distance < d.half));
    for (let i = 0; i < n; ) {
      let j = i;
      while (j < n && open[j] === open[i]) j++;
      const [a, b] = [spot(s, (s.length * i) / n), spot(s, (s.length * j) / n)];
      if (open[i]) mesh.wall(a, b, y + DRIVE, top, paint(stone, 'metal'));
      else {
        mesh.wall(a, b, y - 0.5, top, inside, { storeys: 1 });
        hall(a, b, k * 100 + i);
      }
      i = j;
    }
  }
  for (const d of drives) tunnel(mesh, glass, d, drives, y);
  mesh.floor(ring, top, paint('#a39f94', 'metal'), [], true);
  // Lamps set into the ceiling of the overhang, in two rows where there is room.
  for (const reach of back > 3 ? [back * 0.3, back * 0.75] : [back * 0.5]) {
    for (const { at: [x, z], side: { t, n } } of around(inset(tidy(ring, 0.8), reach), 3)) {
      const at = (a: number, b: number): P => [x + t[0] * a + n[0] * b, z + t[1] * a + n[1] * b];
      details.floor(orient([at(-0.22, -0.22), at(0.22, -0.22), at(0.22, 0.22), at(-0.22, 0.22)]), top - 0.03, LAMP, [], true);
    }
  }
  for (const { at: [x, z], side: { t, n } } of around(ring, gap)) {
    const [cx, cz] = [x - n[0] * (radius + 0.15), z - n[1] * (radius + 0.15)];
    if (site.city.streetsNear(cx - site.dx, cz - site.dz, 14).some((o) => o.level === 0 && nearestOn(o, cx - site.dx, cz - site.dz).distance < o.width / 2 + radius + 0.4)) continue;
    if (square) mesh.box(cx, cz, t[0], t[1], radius * 2, radius * 2, y - 0.5, top, column);
    else mesh.turned(cx, cz, [[radius, y - 0.5], [radius, top]], 10, column);
  }

  // Doors go where the nearest street or path is.
  const ranked = sides(glass).filter((s) => s.length > 7).map((s) => {
    const [x, z] = spot(s, s.length / 2, 1);
    const reach = Math.min(40, ...site.city.streetsNear(x - site.dx, z - site.dz, 40)
      .filter((o) => o.level === 0).map((o) => nearestOn(o, x - site.dx, z - site.dz).distance));
    return { s, score: reach - Math.min(s.length, 30) * 0.4 };
  }).sort((p, q) => p.score - q.score);
  const chosen: Side[] = [];
  for (const { s } of ranked) {
    if (chosen.length >= doors) break;
    if (chosen.some((c) => c.n[0] * s.n[0] + c.n[1] * s.n[1] > 0.6)) continue;
    chosen.push(s);
  }
  for (const s of chosen) {
    entrance(site, s, y, back, canopy);
    nameboard(mesh, details, s, y, back, name);
    // Bollards keep cars off the paving. A bike fits between them.
    for (let k = -4; k <= 4; k++) {
      const [x, z] = spot(s, s.length / 2 + k * 1.7, back + 2.6);
      const street = site.city.streetsNear(x - site.dx, z - site.dz, 14);
      if (street.some((o) => o.level === 0 && nearestOn(o, x - site.dx, z - site.dz).distance < o.width / 2 + 0.3)) continue;
      post(site, x, z, y, 0.09, STEEL);
    }
  }
  return top;
}

/** A bollard. It is too thin to be found by the cut that works out what stops the bike, so it says so itself. */
export function post({ mesh, blockers }: Site, x: number, z: number, y: number, radius: number, p: Paint): void {
  mesh.turned(x, z, [[radius, y - 0.1], [radius, y + 0.92], [0, y + 0.96]], 7, p);
  blockers.circles.push([x, z, radius, y - 0.5, y + 0.96]);
}

/** The name of the building, standing on the front edge of the canopy. */
function nameboard(mesh: Mesh, details: Mesh, s: Side, y: number, back: number, name: string): void {
  const wide = Math.min(s.length - 1, name.length * 0.46 + 1);
  const [x, z] = spot(s, s.length / 2, back + 1.45);
  mesh.box(x, z, s.t[0], s.t[1], wide, 0.2, y + 3.85, y + 4.75, BOARD);
  const [fx, fz] = spot(s, s.length / 2, back + 1.55);
  lettering(details, name, fx, fz, { nx: s.n[0], nz: s.n[1] }, y + 3.97, 0.66, BOARD, wide - 0.6);
}

/**
 * A pair of revolving doors between glass leaves, under a thin canopy with lamps.
 * The doors and plants are only drawn close up, so they say themselves that they stop the bike.
 */
export function entrance({ mesh, details, blockers }: Site, s: Side, y: number, back: number, colour: string): void {
  const mid = s.length / 2;
  const half = Math.min(5.2, s.length / 2 - 0.4);
  const slab = paint(colour, 'metal');
  const [cx, cz] = spot(s, mid, (back + 1.6) / 2);
  mesh.box(cx, cz, s.t[0], s.t[1], half * 2 + 1, back + 1.6, y + 3.5, y + 3.85, slab, slab, true);
  // The dark portal around the doors.
  for (const k of [-half, half]) {
    const [x, z] = spot(s, mid + k, 0.2);
    details.box(x, z, s.t[0], s.t[1], 0.35, 0.5, y, y + 3.5, FRAME);
    blockers.circles.push([x, z, 0.25, y - 0.5, y + 3.5]);
  }
  const drum = half > 3.4 ? [-half * 0.45, half * 0.45] : [0];
  for (const k of drum) {
    const [x, z] = spot(s, mid + k, 0.35);
    blockers.circles.push([x, z, 1.34, y - 0.5, y + 2.95]);
    details.turned(x, z, [[1.25, y + 0.05], [1.25, y + 2.5]], 12, GLASS_DOOR, [2, 0.5]);
    details.turned(x, z, [[1.34, y + 2.5], [1.34, y + 2.95], [0, y + 2.95]], 12, FRAME);
    details.turned(x, z, [[1.34, y], [1.34, y + 0.1]], 12, FRAME);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      details.box(x + Math.cos(a) * 1.27, z + Math.sin(a) * 1.27, 1, 0, 0.07, 0.07, y, y + 2.5, STEEL);
    }
  }
  const flat = (from: number, to: number): void => {
    const [a, b] = [spot(s, mid + from, 0.12), spot(s, mid + to, 0.12)];
    const v = (p: P, h: number): V3 => [p[0], h, p[1]];
    details.panel(v(a, y + 0.05), v(b, y + 0.05), v(b, y + 2.6), v(a, y + 2.6), GLASS_DOOR);
    const [mx, mz] = spot(s, mid + (from + to) / 2, 0.22);
    details.box(mx, mz, s.t[0], s.t[1], 0.06, 0.08, y + 0.7, y + 1.8, STEEL);
  };
  if (drum.length > 1) flat(-0.9, 0.9);
  for (let k = -half + 0.8; k <= half - 0.8; k += 1.7) {
    const [x, z] = spot(s, mid + k, back + 0.6);
    details.floor([[x - 0.16, z - 0.16], [x - 0.16, z + 0.16], [x + 0.16, z + 0.16], [x + 0.16, z - 0.16]], y + 3.48, LAMP, [], true);
  }
  // Clipped plants either side.
  for (const k of [-half - 1, half + 1]) {
    if (mid + k < 0.6 || mid + k > s.length - 0.6) continue;
    const [x, z] = spot(s, mid + k, 0.9);
    for (const t of [-0.2, 0.2]) blockers.circles.push([x + s.t[0] * t, z + s.t[1] * t, 0.4, y - 0.5, y + 1.5]);
    details.box(x, z, s.t[0], s.t[1], 1.1, 0.8, y, y + 0.7, paint('#5c6064'), paint('#5a4a3a'));
    details.box(x, z, s.t[0], s.t[1], 1, 0.7, y + 0.7, y + 1.5, paint('#4f7a3c', 'planting', 'planting'));
  }
}

export interface Tower {
  tile: string;
  id: string;
  part?: number;
  /** Use this outline instead of the map's, in tile metres. */
  ring?: Ring;
  top: number;
  skin: Paint;
  lobby?: Lobby | null;
  /** Blades in the pattern's rhythm, drawn only when near unless `far`. */
  fins?: { gap: number; deep: number; colour: string; wide?: number; far?: boolean };
  belts?: { step: number; tall: number; out: number; colour: string; far?: boolean };
  round?: number;
  crown?: 'flat' | 'screen' | 'step' | 'none';
  crownTall?: number;
  /** Where to start if not on the ground, such as on a podium. */
  from?: number;
}

/** An office tower with a lobby, a shaft and a crown. Heights are above the ground. */
export function tower(site: Site, o: Tower): { ring: Ring; ground: number; top: number } {
  const { mesh, details } = site;
  const mapped = o.ring ? orient(o.ring) : site.city.outline(o.tile, o.id, o.part);
  const ring = o.round ? rounded(mapped, o.round) : mapped;
  const ground = lowest(site, ring);
  const top = ground + o.top;
  let y = ground + (o.from ?? 0);
  if (!o.from && o.lobby !== null) y = lobby(site, ring, o.lobby);
  const trim: Paint = { ...o.skin, facade: 'metal' };
  const tall = o.crownTall ?? 8;
  const crown = o.crown ?? 'flat';
  const shaft = crown === 'screen' || crown === 'step' ? top - tall : top - 1.4;
  belt(mesh, ring, y - 0.5, 0.8, 0.25, trim);
  mesh.walls(ring, y, shaft, o.skin);
  if (o.fins) fins(o.fins.far ? mesh : details, ring, y + 0.3, shaft, o.fins.gap, o.fins.deep, paint(o.fins.colour, 'metal'), o.fins.wide);
  if (o.belts) belts(o.belts.far ? mesh : details, ring, y, shaft, o.belts.step, o.belts.tall, o.belts.out, paint(o.belts.colour, 'metal'));
  if (crown === 'flat') roof(mesh, ring, shaft, trim);
  if (crown === 'none') mesh.floor(ring, shaft, ROOF);
  if (crown === 'screen') {
    roof(mesh, ring, shaft, trim, { parapet: 0, plant: tall * 0.55 });
    screen(mesh, ring, shaft, top, o.skin);
    belt(mesh, ring, top - 0.5, 0.5, 0.2, trim);
  }
  if (crown === 'step') {
    const upper = inset(ring, 3);
    belt(mesh, ring, shaft - 0.6, 0.9, 0.4, trim);
    mesh.floor(ring, shaft, ROOF);
    mesh.walls(upper, shaft, top - 1.2, o.skin);
    roof(mesh, upper, top - 1.2, trim, { parapet: 1.2, plant: 0 });
  }
  return { ring, ground, top };
}

/** Walls whose windows stop short of the corners, leaving a plain edge down each long side. */
export function framed(mesh: Mesh, ring: Ring, y0: number, y1: number, skin: Paint, edge: Paint, margin: number): void {
  for (const s of sides(ring)) {
    if (s.length < margin * 4) {
      mesh.wall(s.a, s.b, y0, y1, edge);
      continue;
    }
    const [from, to] = [spot(s, margin), spot(s, s.length - margin)];
    mesh.wall(s.a, from, y0, y1, edge);
    mesh.wall(from, to, y0, y1, skin);
    mesh.wall(to, s.b, y0, y1, edge);
  }
}

export const storeyOf = (p: Paint): number => facade(p.facade).height / facade(p.facade).cells[1];
