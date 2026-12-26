/** Builds ordinary buildings: everything that is not modelled by hand. */
import { surveyOf } from './surveys.ts';
import { ACCENT, ACCENTS, facade, type FacadeName } from '../../src/modules/buildings/facades.ts';
import { nearestOn, type Block, type City, type Street } from './city.ts';
import { SHOPHOUSE, hash, pick, type Look } from './look.ts';
import { Mesh, type Paint, type V3 } from './mesh.ts';
import { boundingBox, centroid, circle, contains, inset, isConvex, meets, rectangle, signedArea, strip, triangulate, within, type P, type Ring } from './shape.ts';
import { blockModel, blockOutline } from './blocking.ts';
import type { Sculpture } from './sculpture.ts';
import type { Shade } from './shade.ts';
import { crown, ribs, streetLevel } from './extras.ts';
import { banners, posterCases } from './banners.ts';
import { home } from './homes.ts';
import { bed, hut, inTheRoad } from './huts.ts';
import { pavilion } from './pavilions.ts';
import { garden } from './unseen.ts';
import { Face } from './relief.ts';
import { facing } from './faces.ts';
import { rooftop } from './rooftops.ts';
import { laundry, sills } from './details.ts';
import { shopFront, shopRear, type Fronts } from './fronts.ts';
import type { Quarter } from '../shopfronts/catalogue.ts';
import { holesIn } from '../shopfronts/closed.ts';
import { dice, quarterAt, shop, type ShopSite } from '../shopfronts/kit.ts';
import { chineseTemple, church, hinduTemple, mosque } from './worship.ts';

const PASSAGE = 4.5;
const FIRST_FLOOR = 3.6;
const UPPER_FLOOR = 3.7;
/** The lowest that the edge of a sloping roof comes above the ground. */
const EAVES = 2.9;
const ARCADE = 2.3;
/** The floor of the five-foot way. Lower than real, because the bike rides on the ground below it. */
const KERB = 0.05;
const PITCH = 0.42;
/** A ramp lower than this has no way through beneath it, in metres. */
const UNDER_RAMP = 2.6;
/** How far passage walls run past each other, in steps of about 0.4 m. */
const LAP = 0.7;
const LAPS = [LAP, 0.5, 0.35, 0.2, 0.1];
/** How far the pieces of a passage's ceiling lie over each other, in metres, so that no light shows between them. */
const SEAM = 0.06;

/** Everything that stops the bike at a building. blocking.ts fills most of it. */
export interface Blockers {
  /** Solid outlines, in tile metres. */
  rings: { points: P[]; bottom: number; top: number }[];
  /** x, z, radius, bottom y, top y. */
  circles: [number, number, number, number, number][];
  /** ax, az, bx, bz, bottom y, top y. */
  walls: [number, number, number, number, number, number][];
}

export interface Site extends ShopSite {
  mesh: Mesh;
  /** The same buildings, much plainer, for shadows far away. */
  shade: Shade;
  /** Small things that are only loaded near the rider. */
  details: Mesh;
  /** Rounded sculpture with a material of its own, seen from far off and only from near. Few landmarks need it. */
  carved?: Sculpture;
  carvedDetails?: Sculpture;
  /** Upper floors of shophouses, built by the app near the rider. */
  fronts: Fronts;
  /** Copies of models that the app registers, as x, y, z, yaw and scale. Loaded only near the rider. */
  copies: Map<string, number[]>;
  /** Places where people may sit, as x, y, z and yaw. y is the top of the seat, and the sitter faces local -z. */
  seats?: number[];
  /** Lamps under ceilings that light the floor after dark, as x, y and z. */
  glow?: number[];
  /** Round places without blades of grass, as x, z and radius. */
  bare?: number[];
  city: City;
  blockers: Blockers;
  /** Moves world points into the tile. */
  dx: number;
  dz: number;
}

export interface Edge {
  a: P;
  b: P;
  length: number;
  /** Unit vector pointing away from the building. */
  nx: number;
  nz: number;
  /** Walls below this height are hidden by something else. */
  hidden: number;
  neighbour?: Block;
}

const wallPaint = (look: Look): Paint => ({ facade: look.wall, colour: look.colour, accent: look.accent, seed: look.seed });
const lerp = (a: P, b: P, t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/**
 * What hides a wall at one point of it: the buildings that stand against it, and those that overlap
 * this one there and are lower, or the same and listed first, which hide its foot.
 */
function against(block: Block, city: City, x: number, z: number, nx: number, nz: number, open: (other: Block) => boolean): { beside: Block[]; foot: Block[] } {
  const solid = (other: Block): boolean => other.look.kind !== 'canopy' && other.bottom <= block.bottom + 0.2 && !open(other) && !leftOut(other, city);
  return {
    beside: city.over(x + nx * 0.35, z + nz * 0.35, block).filter(solid),
    foot: city.over(x - nx * 0.35, z - nz * 0.35, block).filter((o) => solid(o) && (o.top < block.top || (o.top === block.top && o.order < block.order))),
  };
}

/** Works out which parts of each wall can be seen. */
export function edgesOf(ring: Ring, block: Block, city: City): Edge[] {
  return ring.map((a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-6;
    const nx = -(b[1] - a[1]) / length;
    const nz = (b[0] - a[0]) / length;
    let hidden = Infinity;
    let neighbour: Block | undefined;
    for (const t of [0.1, 0.3, 0.5, 0.7, 0.9]) {
      const [x, z] = lerp(a, b, t);
      const { beside, foot } = against(block, city, x, z, nx, nz, (other) => inPassage(other, city, x, z));
      if (t === 0.5) neighbour = beside.reduce<Block | undefined>((best, other) => (!best || other.top > best.top ? other : best), undefined);
      hidden = Math.min(hidden, Math.max(-Infinity, ...beside.map((o) => o.top - (o.look.kind === 'shophouse' ? 1 : 0)), ...foot.map((o) => o.top)));
    }
    return { a, b, length, nx, nz, hidden, neighbour };
  });
}

/**
 * The stretches of a hidden wall that nothing covers after all, in metres along it: the building
 * beside it ends sooner, or a street runs through that one right along the wall.
 */
export function bareParts({ a, b, length, nx, nz, hidden }: Edge, block: Block, city: City): [number, number][] {
  if (hidden < block.bottom + 0.5) return [];
  const steps = Math.max(1, Math.round(length / 0.2));
  const parts: [number, number][] = [];
  for (let k = 0; k < steps; k++) {
    const [x, z] = lerp(a, b, (k + 0.5) / steps);
    const { beside, foot } = against(block, city, x, z, nx, nz, (other) => inPassage(other, city, x, z, -0.05));
    if (beside.length || foot.length || inPassage(block, city, x, z, 0)) continue;
    const [from, to] = [(k / steps) * length, ((k + 1) / steps) * length];
    const last = parts.at(-1);
    if (last && from - last[1] < 0.01) last[1] = to;
    else parts.push([from, to]);
  }
  return parts.filter(([from, to]) => to - from > 0.3);
}

/** A hole in a wall: from and to along it (0 to 1), then its bottom and top. */
type Opening = [number, number, number, number];
/** The holes in the wall from a to b. */
export type Openings = (a: P, b: P) => Opening[];

/** As much of a building as a passage through it needs to know. */
export type Shell = Pick<Block, 'ring' | 'holes' | 'ground' | 'bottom' | 'top'> & Partial<Pick<Block, 'order'>>;

/** The streets that cross a building's outline, at a height where it has walls. */
export const streetsThrough = (block: Shell, city: City): Street[] => {
  const c = centroid(block.ring);
  const reach = Math.max(...block.ring.map((p) => Math.hypot(p[0] - c[0], p[1] - c[1])));
  // Whatever lies wholly on one side of this box, a metre wider than the building, doesn't touch it.
  const [west, east] = [Math.min(...block.ring.map((p) => p[0])) - 1, Math.max(...block.ring.map((p) => p[0])) + 1];
  const [north, south] = [Math.min(...block.ring.map((p) => p[1])) - 1, Math.max(...block.ring.map((p) => p[1])) + 1];
  return city.streetsNear(c[0], c[1], reach).filter((s) => s.level >= 0 && s.points.some(([x, y, z], i) => {
    if (y + 2 < block.bottom || y > block.top) return false;
    const next = s.points[i + 1];
    const [x2, , z2] = next ?? [x, y, z];
    if ((x < west && x2 < west) || (x > east && x2 > east) || (z < north && z2 < north) || (z > south && z2 > south)) return false;
    return contains(block.ring, x, z) || (next !== undefined && (alongWall(block, city, [x, z], [next[0], next[2]]) || block.ring.some((a, k) =>
      crossing(a, block.ring[(k + 1) % block.ring.length]!, [x, z], [next[0], next[2]]) !== null)));
  }));
};

/**
 * Whether a driveway from p to q goes through the building next door right along the wall
 * that the two share. It needs room on both sides of the wall.
 */
const alongWall = (block: Shell, city: City, p: P, q: P): boolean => {
  const middle = lerp(p, q, 0.5);
  if (Math.hypot(q[0] - p[0], q[1] - p[1]) < 5) return false;
  const along = block.ring.some((a, k) => {
    const wall = { points: [a, block.ring[(k + 1) % block.ring.length]!].map(([x, z]): [number, number, number] => [x, 0, z]) };
    return [lerp(p, q, 0.1), middle, lerp(p, q, 0.9)].every(([x, z]) => nearestOn(wall, x, z).distance < 0.5);
  });
  return along && city.over(...middle).some((b) => b.look.kind !== 'canopy' && b.bottom <= b.ground + 0.5);
};

const crossesBelow = (block: Block, city: City): boolean => {
  const c = centroid(block.ring);
  const reach = Math.max(...block.ring.map((p) => Math.hypot(p[0] - c[0], p[1] - c[1])));
  return city.streetsNear(c[0], c[1], reach).some((s) => s.points.some(([x, y, z]) => y + 2 < block.bottom && contains(block.ring, x, z)));
};

/** Whether a rider going through a building can come by here, or within `near` metres of it. */
export const inPassage = (block: Block, city: City, x: number, z: number, near = 0.4): boolean => {
  let all = passageOf.get(block);
  if (!all) passageOf.set(block, all = tunnels(streetsThrough(block, city)));
  return all.some((tunnel) => into(tunnel, x, z)[0] < tunnel.r + near);
};
const passageOf = new WeakMap<Block, Tunnel[]>();

/** One straight piece of a street through a building: everything within `r` of the line from p to q. */
interface Tunnel {
  p: P;
  q: P;
  r: number;
  /** Height of the street at p and q. */
  y0: number;
  y1: number;
  level: number;
}

const tunnels = (through: Street[]): Tunnel[] => through.flatMap((s) => s.points.slice(1).map(([x, y, z], i): Tunnel => {
  const [px, py, pz] = s.points[i]!;
  return { p: [px, pz], q: [x, z], r: s.width / 2 + 0.4, y0: py, y1: y, level: s.level };
})).filter(({ p, q }) => Math.hypot(q[0] - p[0], q[1] - p[1]) > 0.01);

/** How far a point is from the middle of a tunnel, and the street's height there. */
function into({ p, q, y0, y1 }: Tunnel, x: number, z: number): [number, number] {
  const [dx, dz] = [q[0] - p[0], q[1] - p[1]];
  const t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (z - p[1]) * dz) / (dx * dx + dz * dz)));
  return [Math.hypot(x - p[0] - dx * t, z - p[1] - dz * t), y0 + (y1 - y0) * t];
}

/** The bottom and top of the hole that a street at height y needs. */
const span = (block: Shell, level: number, y: number): [number, number] =>
  level === 0 ? [Math.min(block.ground, y), y + PASSAGE] : [y - 0.3, y + 3.4];

/**
 * Where streets run through a building: openings in the walls, and the passage inside.
 * The passage's walls are the outline of all its tunnels taken together, so that
 * bends, junctions and dead ends leave no gaps to slip through.
 */
export function passages(block: Shell, { city, mesh, details, blockers, dx, dz }: Site, paint: Paint, eaves: number, through = streetsThrough(block, city)): (edge: Pick<Edge, 'a' | 'b'>) => Opening[] {
  const all = tunnels(through);
  const inBlock = (x: number, z: number): boolean => contains(block.ring, x, z) && !block.holes.some((h) => contains(h, x, z));
  for (const tunnel of all) {
    const { p, q, r } = tunnel;
    const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const [ux, uz] = [(q[0] - p[0]) / length, (q[1] - p[1]) / length];
    const others = all.filter((o) => o !== tunnel && Math.abs(o.y0 - tunnel.y0) < 3);
    const ends = (x: number, z: number): [number, number] => {
      const [low, high] = span(block, tunnel.level, into(tunnel, x, z)[1]);
      return [Math.max(block.bottom, low), Math.min(eaves, high)];
    };
    /** Follows a line and builds a wall wherever it is inside the building and outside the other tunnels. */
    const follow = (at: (t: number) => P, steps: number, longest: number): void => {
      const keep = (k: number): boolean => {
        const [x, z] = at((k + 0.5) / steps);
        // Of two tunnels that lie exactly on each other, the first draws the wall.
        return inBlock(x, z) && !others.some((o) => into(o, x, z)[0] < o.r - (all.indexOf(o) < all.indexOf(tunnel) ? -0.01 : 0.01));
      };
      for (let k = 0; k < steps; k++) {
        const from = k;
        while (k < steps && k - from < longest && keep(k)) k++;
        if (k === from) continue;
        // Drawn a little over each end, so that walls meeting at a bend or junction leave no slit,
        // but not out of the building, where the end would stand in the way of bikes going past.
        const end = (step: number, way: number): P => at((step + way * (LAPS.find((lap) => inBlock(...at((step + way * lap) / steps))) ?? 0)) / steps);
        const [a, b] = [end(from, -1), end(k, 1)];
        const [edge] = ends((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
        // Up to the higher end of the ceiling, which slopes with the street.
        const high = Math.max(ends(...a)[1], ends(...b)[1]);
        // A bike that slips off the side of a low ramp must not get under the wall.
        const low = edge - block.ground < UNDER_RAMP ? Math.max(block.bottom, Math.min(edge, block.ground)) : edge;
        if (high - low > 0.2) {
          const move = ([x, z]: P): P => [x + dx, z + dz];
          mesh.wall(move(b), move(a), low, high, paint);
          blockers.walls.push([...move(at(k / steps)), ...move(at(from / steps)), low, high]);
          if (tunnel.level === 0) backOfHouse(new Face(details, move(at(k / steps)), move(at(from / steps))), into(tunnel, ...at((from + k) / 2 / steps))[1], high, paint);
        }
        k--;
      }
    };
    // Round the tunnel with its outside on the right: along one side, round the end, back and round again.
    const side = (from: P, to: P, k: number) => (t: number): P => [from[0] + (to[0] - from[0]) * t - uz * r * k, from[1] + (to[1] - from[1]) * t + ux * r * k];
    const turn = (c: P, k: number) => (t: number): P => {
      const a = Math.PI * (t - 0.5);
      const [out, across] = [Math.cos(a) * r * k, -Math.sin(a) * r * k];
      return [c[0] + ux * out - uz * across, c[1] + uz * out + ux * across];
    };
    const steps = Math.ceil(length / 0.4);
    follow(side(p, q, 1), steps, 12);
    follow(turn(q, 1), 10, 2);
    follow(side(q, p, -1), steps, 12);
    follow(turn(p, -1), 10, 2);

    // Under a raised path, a wall from side to side. A bike that rolled off the low end can't go on beneath it.
    const [x, z] = p;
    const beam = tunnel.y0 - 0.3;
    const foot = Math.max(block.ground, block.bottom);
    if (tunnel.level > 0 && beam - foot > 0.3 && inBlock(x, z) && !all.some((o) => o.y0 < beam - 1 && into(o, x, z)[0] < o.r + r)) {
      const [left, right]: [P, P] = [[x + dx - uz * r, z + dz + ux * r], [x + dx + uz * r, z + dz - ux * r]];
      mesh.wall(left, right, foot, beam, paint);
      mesh.wall(right, left, foot, beam, paint);
      blockers.walls.push([...left, ...right, foot, beam]);
    }

    // Where two mapped buildings lie on each other, the one listed first draws the ceiling.
    const mine = (x: number, z: number): boolean => inBlock(x, z) && !city.over(x, z).some((other) =>
      other.look.kind !== 'canopy' && other.order < (block.order ?? -Infinity) && other.bottom <= block.bottom + 0.2 && other.top > ends(x, z)[1] + 1 && inPassage(other, city, x, z));
    // The ceiling, cut up finely only where the outline crosses it.
    const spot = (along: number, over: number): P => [p[0] + ux * along - uz * over, p[1] + uz * along + ux * over];
    const lid = (corners: P[]): void => {
      const middle: P = [0, 1].map((n) => corners.reduce((sum, c) => sum + c[n]!, 0) / corners.length) as P;
      const [low, high] = ends(...middle);
      if (high - low < 1) return;
      const [a, b, c, d] = corners.map(([x, z]): V3 => [x + dx, ends(x, z)[1], z + dz]) as [V3, V3, V3, V3 | undefined];
      mesh.panel(a, b, c, d ?? c, paint);
    };
    const cover = (from: number, to: number, left: number, right: number): void => {
      const [long, wide] = [to - from, right - left];
      const [n, m] = [Math.ceil(long / 0.8), Math.ceil(wide / 0.8)];
      let inside = 0;
      for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) if (mine(...spot(from + (long * i) / n, left + (wide * j) / m))) inside++;
      if (!inside) return;
      if (inside === (n + 1) * (m + 1) || Math.max(long, wide) < 0.5) {
        const [w, e, l, g] = [from - SEAM, to + SEAM, left - SEAM, right + SEAM];
        lid([spot(w, l), spot(e, l), spot(e, g), spot(w, g)]);
      } else if (long > wide) {
        cover(from, from + long / 2, left, right);
        cover(from + long / 2, to, left, right);
      } else {
        cover(from, to, left, left + wide / 2);
        cover(from, to, left + wide / 2, right);
      }
    };
    const pieces = Math.ceil(length / 3);
    for (let k = 0; k < pieces; k++) cover((length * k) / pieces, (length * (k + 1)) / pieces, -r, r);
    if (tunnel.level === 0) {
      const lamps = Math.max(1, Math.round(length / 6));
      for (let k = 0; k < lamps; k++) {
        const [x, z] = spot((length * (k + 0.5)) / lamps, 0);
        const [low, high] = ends(x, z);
        const first = all.find((o) => o.level === 0 && into(o, x, z)[0] < o.r);
        if (high - low > 2.4 && first === tunnel && [-0.8, 0.8].every((t) => inBlock(x + ux * t, z + uz * t))) {
          details.box(x + dx, z + dz, ux, uz, 1.3, 0.16, high - 0.1, high - 0.02, TUBE, TUBE, true);
        }
      }
    }
    // And over the round ends, unless another tunnel goes on from there.
    for (const [c, k] of [[q, 1], [p, -1]] as [P, number][]) {
      const slices = Math.max(6, Math.ceil(r * 2));
      for (let i = 0; i < slices; i++) {
        const [a, b] = [turn(c, k)((i - 0.1) / slices), turn(c, k)((i + 1.1) / slices)];
        const rim = lerp(a, b, 0.5);
        // A slice that is only partly under the next tunnel stays, or a corner of sky shows on the outside of a bend.
        if (mine(...lerp(c, rim, 0.6)) && ![a, rim, b].every((s) => others.some((o) => into(o, ...s)[0] < o.r - 0.05))) lid([c, b, a]);
      }
    }
  }
  return ({ a, b }) => openingsIn(block, all, a, b);
}

const TUBE: Paint = { facade: 'plain', colour: '#e4e1d6', accent: 'lamp' };
const STEEL_DOOR = ['#5d6a66', '#6b6f73', '#4f6377', '#7a5a45'];

/** What the wall of a driveway has on it: a painted band against knocks, and now and then a service door or a vent. */
function backOfHouse(f: Face, ground: number, ceiling: number, paint: Paint): void {
  const flat = (colour: string): Paint => ({ facade: 'plain', colour });
  const [dark, trim] = [flat('#6f716d'), flat('#b9bab5')];
  if (ceiling - ground < 2.6) return;
  // As far over each end as the wall itself, so that the rail has no gaps at the joints.
  f.block(-LAP * 0.4, f.length + LAP * 0.4, ground + 0.92, ground + 1.04, 0, 0.05, dark);
  if (f.length < 4) return;
  const n = hash(`${Math.round(f.a[0] * 2)}/${Math.round(f.a[1] * 2)}/${paint.seed ?? 0}`);
  const u = f.length / 2;
  if (n % 3 === 0) {
    f.block(u - 0.62, u + 0.62, ground, ground + 2.22, 0, 0.07, trim);
    f.flat(u - 0.53, u + 0.53, ground + 0.03, ground + 2.13, 0.1, flat(STEEL_DOOR[(n >>> 5) % 4]!));
    f.block(u + 0.32, u + 0.44, ground + 0.98, ground + 1.04, 0.1, 0.15, trim);
    f.block(u - 0.16, u + 0.16, ground + 2.34, ground + 2.46, 0, 0.12, TUBE);
  } else if (n % 3 === 1) {
    const y = Math.min(ceiling - 0.85, ground + 2.3);
    f.block(u - 0.75, u + 0.75, y, y + 0.6, 0, 0.05, trim);
    for (let k = 0; k < 5; k++) f.flat(u - 0.68, u + 0.68, y + 0.06 + k * 0.105, y + 0.12 + k * 0.105, 0.08, dark);
  }
}

/** Where tunnels cross the wall from a to b. */
function openingsIn(block: Shell, all: Tunnel[], a: P, b: P): Opening[] {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const steps = Math.max(1, Math.ceil(length / 0.2));
  const found: Opening[] = [];
  for (let k = 0; k < steps; k++) {
    const [x, z] = lerp(a, b, (k + 0.5) / steps);
    let hole: [number, number] | null = null;
    for (const tunnel of all) {
      const [distance, y] = into(tunnel, x, z);
      if (distance > tunnel.r) continue;
      const [low, high] = span(block, tunnel.level, y);
      hole = hole ? [Math.min(hole[0], low), Math.max(hole[1], high)] : [low, high];
    }
    if (!hole) continue;
    const last = found.at(-1);
    // Holes at different heights stay apart, so that a ramp along a wall doesn't open all of it.
    if (last && last[1] > (k - 0.5) / steps && Math.abs(last[2] - hole[0]) < 0.3 && Math.abs(last[3] - hole[1]) < 0.3) {
      last[1] = (k + 1) / steps;
      last[2] = Math.min(last[2], hole[0]);
      last[3] = Math.max(last[3], hole[1]);
    } else found.push([k / steps, (k + 1) / steps, ...hole]);
  }
  return found;
}

function crossing(a: P, b: P, c: P, d: P): number | null {
  const r: P = [b[0] - a[0], b[1] - a[1]];
  const s: P = [d[0] - c[0], d[1] - c[1]];
  const k = r[0] * s[1] - r[1] * s[0];
  if (Math.abs(k) < 1e-9) return null;
  const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / k;
  const u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / k;
  return t > 0 && t < 1 && u >= 0 && u <= 1 ? t : null;
}

/** Kinds whose shadow is that of their outline, pulled up to the roof. */
const PLAIN = new Set<Look['kind']>(['block', 'tower', 'house', 'pavilion', 'hut', 'shophouse']);

type Drawer = (block: Block, site: Site) => boolean | 'open';

/** The streets that run into a building, rather than up to its wall or past its corner. */
const crossed = (block: Block, city: City): Street[] => streetsThrough(block, city).filter((s) => {
  let inside = 0;
  for (const [i, [x, , z]] of s.points.slice(1).entries()) {
    const [px, , pz] = s.points[i]!;
    const steps = Math.ceil(Math.hypot(x - px, z - pz) / 0.25);
    for (let k = 0; k < steps; k++) if (contains(block.ring, ...lerp([px, pz], [x, z], (k + 0.5) / steps)) && (inside += 0.25) > 1) return true;
  }
  return false;
});

/** Whether an outline is one of the map's small mistakes that stand in the middle of a road, unless somebody looked it up. */
const misplaced = (block: Block, city: City): boolean =>
  block.feature.heightSource === 'guess' && city.correction(block.feature)?.height === undefined && block.look.kind !== 'shophouse' && block.area < 360 && inTheRoad(block, city);

/** Whether a small building nobody knows anything about has a street running through it. */
const onStreet = (block: Block, city: City): boolean => {
  if (block.feature.heightSource !== 'guess' || block.feature.name || block.area >= 150) return false;
  const through = crossed(block, city);
  return through.some((s) => s.kind === 'road') || (block.area < 40 && through.length > 0);
};

/** Whether a building is left out, so that it hides nothing of the ones beside it. */
const leftOut = (block: Block, city: City): boolean => {
  let out = leftOutOf.get(block);
  if (out === undefined) leftOutOf.set(block, out = misplaced(block, city) || (!city.correction(block.feature) && onStreet(block, city)));
  return out;
};
const leftOutOf = new WeakMap<Block, boolean>();

/** Builds one mapped building, unless one of `drawers` takes it, or `surveyed`, which keeps to the outline. */
export function build(block: Block, site: Site, drawers: Drawer[] = [], surveyed: (block: Block, site: Site) => 'no' | 'solid' | 'open' = () => 'no', hasOpenPodium: (owner: { id: string }) => boolean = () => false): void {
  // The outlines include a few small mistakes that stand in the middle of a road, unless somebody looked one up.
  if (misplaced(block, site.city)) return;
  const from = site.mesh.triangles;
  let special: boolean | 'open' = false;
  for (const d of drawers) if ((special = d(block, site))) break;
  const seen = special === 'open' ? 'open' : special ? 'no' : surveyed(block, site);
  if (!special && seen === 'no' && !draw(block, site)) return;
  if (special || !PLAIN.has(block.look.kind)) site.shade.shape(site.mesh.drawn(from));
  else {
    const height = block.look.kind === 'shophouse' ? shophouseEaves(block) + 1 : block.top - roofHeight(block) / 2;
    site.shade.prism(shift(block.ring, site), block.holes.map((h) => shift(h, site)), block.bottom, height, block.bottom > block.ground + 0.5);
  }
  if (block.look.kind === 'canopy') return;
  // A podium with a covered walk goes round these, so only what is drawn of them stops the bike.
  if (block.feature.id !== block.owner.id && block.bottom < block.ground + 0.5 && hasOpenPodium(block.owner)) return blockModel(site.mesh.drawn(from), site);
  // People ride and walk behind the columns of a covered walk.
  // Every wall that shows stops the bike, the backs of the walks too, so nothing more is needed inside.
  if (seen === 'open') return blockModel(site.mesh.drawn(from), site);
  const through = tunnels(block.look.kind === 'shophouse' ? crossed(block, site.city) : streetsThrough(block, site.city));
  const covered = under(block, site, hasOpenPodium);
  // A shophouse adds its own, because the five-foot way in front of it is open.
  if (block.look.kind === 'shophouse' && !through.length) return;
  const gaps = (a: P, b: P): ReturnType<Openings> => covered.has(a) ? [[0, 1, block.bottom - 0.5, covered.get(a)!]] : openingsIn(block, through, a, b);
  blockOutline(block, site, through.length || covered.size ? gaps : null);
  // Towers and porches that stand outside the outline.
  if (['church', 'mosque', 'chinese-temple', 'hindu-temple'].includes(block.look.kind)) blockModel(site.mesh.drawn(from), site);
}

/**
 * The walls of a building that stand under the podium of another one, by the corner they start
 * at, with the height of that podium. Nobody sees them, and the back of its covered walk is
 * what stops the bike.
 */
export function under(block: Block, site: Site, hasOpenPodium: (owner: { id: string }) => boolean): Map<P, number> {
  return new Map(edgesOf(block.ring, block, site.city)
    .filter((e) => e.hidden > block.ground + 1 && e.neighbour && e.neighbour.top >= e.hidden && hasOpenPodium(e.neighbour.feature))
    .map((e) => [e.a, e.hidden]));
}

/** False when the outline is a mistake and nothing was drawn. */
function draw(block: Block, site: Site): boolean {
  if (onStreet(block, site.city)) return false;
  // A slab lower than a rider with a path across it is paving, not a building.
  if (block.bottom <= block.ground + 0.1 && block.top - block.ground < 1.6 && streetsThrough(block, site.city).length) return false;
  if (block.look.kind !== 'canopy' && block.bottom <= block.ground + 0.1 && block.top - block.ground < 1.7) {
    // The entrances of MRT stations are sometimes mapped this low.
    if (block.feature.class === 'train_station') return false;
    bed(block, site);
    return true;
  }
  switch (block.look.kind) {
    case 'canopy': canopy(block, site); break;
    case 'shophouse':
      // A lane through it makes it a gatehouse, which has no five-foot way.
      // Its roof stays that of a shophouse, also over a whole row.
      if (crossed(block, site.city).length) solid({ ...block, feature: { ...block.feature, roofHeight: Math.min(block.feature.roofHeight ?? 2.5, 2.5) } }, site);
      else shophouse(block, site);
      break;
    case 'hut': if (!hut(block, site)) solid(block, site); break;
    case 'pavilion': if (streetsThrough(block, site.city).length || !pavilion(block, site)) solid(block, site); break;
    case 'house':
      if (block.look.wall !== 'plain' || !hut(block, site)) solid(block, site);
      if (block.look.home) garden(block, site, block.look.colour);
      break;
    case 'church': church(block, site); break;
    case 'mosque': mosque(block, site); break;
    case 'chinese-temple': chineseTemple(block, site); break;
    case 'hindu-temple': hinduTemple(block, site); break;
    default: solid(block, site);
  }
  return true;
}

const shift = (ring: Ring, { dx, dz }: Site): Ring => ring.map(([x, z]) => [x + dx, z + dz]);

const LEDGED = new Set<FacadeName>(['sunshade', 'strata', 'terrace', 'breeze', 'mosaic']);

/** Walls going up in bands, with a roof on top. */
export function solid(block: Block, site: Site): void {
  const { mesh, city, dx, dz } = site;
  const { look, bottom, ground } = block;
  const roofRise = roofHeight(block);
  const top = Math.max(bottom + 0.3, block.top - roofRise);
  const height = top - bottom;
  const onGround = bottom < ground + 0.5;
  const parapet = look.roof === 'flat' && block.area > 60 && height > 5 ? Math.min(1.1, height * 0.1) : 0;
  const body = wallPaint(look);
  const plain: Paint = { ...body, facade: 'plain' };

  // Bands from the ground up: street level, floors, a crown on tall towers, the parapet.
  const bands: [number, number, Paint][] = [];
  let level = bottom;
  if (look.street && onGround && height > 7) {
    const tall = Math.min(facade(look.street).height, height * 0.4);
    bands.push([level, level + tall, { ...body, facade: look.street }]);
    level += tall;
  }
  const crown = look.kind === 'tower' && height > 70 && block.area > 250 && look.wall !== 'hdb' && look.wall !== 'condo' ? 4.5 : 0;
  const end = top - parapet - crown;
  bands.push([level, end, look.wall === 'plain' || end - level < 2 ? plain : body]);
  if (crown) bands.push([end, end + crown, { ...body, facade: 'metal' }]);
  if (parapet) bands.push([top - parapet, top, plain]);

  const openings = passages(block, site, { facade: 'plain', colour: look.colour, seed: look.seed }, block.top - roofHeight(block));
  for (const [ring, hole] of [[block.ring, false], ...block.holes.map((h) => [h, true])] as [Ring, boolean][]) {
    for (const edge of edgesOf(ring, block, city)) {
      const a: P = [edge.a[0] + dx, edge.a[1] + dz];
      const b: P = [edge.b[0] + dx, edge.b[1] + dz];
      if (parapet && !hole) mesh.wall(b, a, top - parapet, top, plain);
      for (const [from, to] of bareParts(edge, block, city)) mesh.wall(lerp(a, b, from / edge.length), lerp(a, b, to / edge.length), bottom, Math.min(edge.hidden, top), plain);
      if (edge.hidden >= top) continue;
      const gaps = openings(edge);
      for (const [y0, y1, paint] of bands) {
        const from = Math.max(y0, edge.hidden);
        if (y1 - from < 0.05) continue;
        // Keep the windows lined up when the foot of the wall is hidden.
        const storey = facade(paint.facade).height / facade(paint.facade).cells[1];
        const storeys = Math.max(1, Math.round((y1 - from) / storey));
        const holes = gaps.filter(([, , low, high]) => low < y1 - 0.05 && high > from + 0.05);
        if (!holes.length) {
          mesh.wall(a, b, from, y1, paint, { storeys });
          if (paint.facade === 'mall' && storeys === 1 && edge.length > 6 && onGround) posterCases(block, new Face(mesh, a, b), from, y1, ring.indexOf(edge.a));
          if (edge.length > 6 && from === y0 && !gaps.length) {
            if (paint.facade === 'hdb') laundry(site, edge, a, b, from, y1, storeys, look.seed);
            if (paint.facade === 'punched' || paint.facade === 'grid' || paint.facade === 'condo' || LEDGED.has(paint.facade)) sills(site, edge, a, b, from, y1, storeys, paint);
          }
          continue;
        }
        let t = 0;
        for (const [g0, g1, low, high] of holes) {
          mesh.wall(lerp(a, b, t), lerp(a, b, g0), from, y1, paint, { storeys });
          const [p, q] = [lerp(a, b, g0), lerp(a, b, g1)];
          const over = Math.max(from, high);
          mesh.wall(p, q, from, Math.min(low, y1), { ...paint, facade: low - from < 2.5 ? 'plain' : paint.facade });
          mesh.wall(p, q, over, y1, { ...paint, facade: y1 - over < 2.5 ? 'plain' : paint.facade });
          t = g1;
        }
        mesh.wall(lerp(a, b, t), b, from, y1, paint, { storeys });
      }
    }
  }
  const edges = edgesOf(block.ring, block, city);
  const taken = onGround ? streetLevel(block, site, edges) : new Set<Edge>();
  if (!passing(block, site)) ribs(block, site, edges, bands[0]![1] < bands.at(-1)![1] && look.street ? bands[0]![1] : bottom, end);
  if (onGround && !block.holes.length) dress(block, site, bands[0]![1], top, taken);
  // Seen from the street below it, or from a road that dips under it.
  if (!onGround || crossesBelow(block, city)) mesh.floor(shift(block.ring, site), bottom, plain, block.holes.map((h) => shift(h, site)), true);
  roof(block, site, top, parapet);
  if (parapet) rooftop(block, site, edges, parapet);
  if (site.city.correction(block.feature)?.base) piers(block, site);
  if (onGround) banners(block, site, [...fronts(edges, city, look)], bands[0]![1], end);
}

const passing = (block: Block, site: Site): boolean => streetsThrough(block, site.city).length > 0;

/** What stands proud of the walls of an ordinary block: a canopy over the pavement and a stair tower. */
function dress(block: Block, site: Site, streetTop: number, top: number, taken: Set<Edge>): void {
  const { look, ground } = block;
  const height = top - ground;
  if ((look.kind !== 'block' && look.kind !== 'tower') || height < 10 || block.area < 180 || block.area > 9000) return;
  const h = hash(block.feature.id);
  const open = edgesOf(block.ring, block, site.city).filter((e) => e.hidden === -Infinity && e.length > 7 && ![...taken].some((t) => t.a === e.a));
  const at = (e: Edge, t: number, out: number): P => [
    e.a[0] + (e.b[0] - e.a[0]) * t + e.nx * out + site.dx, e.a[1] + (e.b[1] - e.a[1]) * t + e.nz * out + site.dz,
  ];
  const slab: Paint = { facade: 'plain', colour: look.wall === 'curtain' || look.wall === 'fins' ? '#8d9294' : '#c3beb1' };
  if (look.street && streetTop < top - 3) {
    for (const e of open) {
      const [x, z] = at(e, 0.5, 0.9);
      // Not over a road that hugs the wall.
      const near = site.city.streetsNear(x - site.dx, z - site.dz, 12)
        .some((s) => s.level === 0 && s.kind === 'road' && nearestOn(s, x - site.dx, z - site.dz).distance < s.width / 2 + 0.9);
      if (!near) site.mesh.box(x, z, e.nz, -e.nx, e.length, 1.8, streetTop - 0.35, streetTop - 0.05, slab, slab, true);
    }
  }
  if (height > 90 || OLD.has(look.wall) || look.wall === 'curtain' || look.wall === 'fins' || h % 5 === 0) return;
  const wall = [...open].sort((a, b) => b.length - a.length)[h % Math.min(2, open.length)];
  if (!wall || wall.length < 14) return;
  const [x, z] = at(wall, h % 2 ? 0.16 : 0.84, 0);
  if (site.city.streetsNear(x - site.dx, z - site.dz, 12).some((s) => nearestOn(s, x - site.dx, z - site.dz).distance < s.width / 2 + 2)) return;
  const paint: Paint = { ...wallPaint(look), facade: h % 3 ? 'plain' : 'brick', colour: h % 3 ? pick(STAIRS, h >>> 6) : '#9a6a52' };
  // It stands on the canopy where there are shops below, and reaches the ground elsewhere.
  const foot = look.street && streetTop < top - 3 ? streetTop - 0.05 : ground;
  site.mesh.box(x, z, wall.nz, -wall.nx, 3.4, 1.4, foot, top + 2.4, paint, { facade: 'roof', colour: '#aaa8a1' }, foot > ground);
  const [ux, uz] = [wall.nz, -wall.nx];
  const side = (u: number): P => [x + ux * u + wall.nx * 0.7, z + uz * u + wall.nz * 0.7];
  const face = new Face(site.mesh, side(-1.7), side(1.7));
  const joint: Paint = { ...paint, facade: 'plain', colour: '#6f6d67' };
  // A strip of stair windows, a joint at every floor, and a door at the foot.
  for (let y = foot + (foot > ground ? 0.9 : 3.4); y + 2 < top + 1; y += 3.6) {
    face.glass(1.15, 2.25, y, y + 2.1, 0.03, { facade: 'curtain', colour: '#8fa0a6', seed: look.seed }, [2, 2]);
    face.block(1.05, 2.35, y - 0.12, y, 0, 0.12, { ...paint, facade: 'plain' });
    face.flat(0, 3.4, y - 0.5, y - 0.45, 0.02, joint);
  }
  if (foot === ground) {
    face.block(1.05, 2.35, ground, ground + 2.35, 0, 0.08, { facade: 'plain', colour: '#bdb9ae' });
    face.flat(1.15, 2.25, ground + 0.04, ground + 2.22, 0.1, { facade: 'plain', colour: '#5f6f73' });
    face.block(0.8, 2.6, ground + 2.5, ground + 2.62, 0, 0.8, { facade: 'plain', colour: '#bdb9ae' });
  }
}
const OLD = new Set<FacadeName>(['church', 'arcade', 'colonial', 'police', 'columns', 'brick']);
const STAIRS = ['#c9c2b2', '#a9744f', '#8c9a9c', '#d2c8ae', '#b3765e', '#7f8f86', '#c9c2b2'];

/** How much the roof of a house rises, unless the map says. */
const HOME_ROOF = 2.4;
/** Outlines in square metres up to this are sheds and porches. */
export const SHED = 70;

/** The wall of a house with its front door, on the nearest street. */
export function homeFront(block: Block, city: City): { edge: Edge; row: boolean } | null {
  if (!block.look.home || block.look.kind !== 'house') return null;
  const edges = edgesOf(block.ring, block, city);
  const away = (e: Edge): number => streetOn(e, city)?.distance ?? Infinity;
  const edge = edges.filter((e) => e.length > 3.5 && e.hidden < block.ground + 2).sort((p, q) => away(p) - away(q))[0];
  // Joined to the next house, so it is one of a row or half of a pair.
  const row = edges.some((e) => e.neighbour && e.neighbour.area > SHED && e.length > 5 && e.hidden > block.ground + 2);
  return edge && away(edge) < Infinity ? { edge, row } : null;
}

/** How many houses stand under one outline, by the width of its front. */
export const baysOf = (front: number): number => (front > 11 ? Math.round(front / 6.5) : 1);

export function roofHeight(block: Block): number {
  const { look, feature } = block;
  if (look.roof === 'flat') return 0;
  const height = block.top - block.bottom;
  if (look.home && look.kind === 'house' && !feature.roofHeight) return Math.min(HOME_ROOF, height * 0.35);
  const box = boundingBox(block.ring);
  const natural = {
    gable: look.ridge ? box.along * 0.25 : box.across * 0.5, hip: box.across * 0.5, pyramid: Math.max(box.across * 0.6, 2), dome: Math.min(box.across, height * 0.6),
    round: box.across * 0.5, slope: Math.min(3, box.across * 0.3),
  }[look.roof];
  // A piece that starts high up with a pointed roof is usually all roof.
  if (look.roof === 'pyramid' && block.bottom > block.ground + 1) return height;
  // Eaves stay above a rider's head, however low the house.
  const spare = block.bottom < block.ground + 0.5 ? height - EAVES : height * 0.6;
  return Math.min(feature.roofHeight ?? natural, height * 0.6, Math.max(spare, height * 0.25));
}

export function roof(block: Block, site: Site, top: number, parapet: number): void {
  const { mesh } = site;
  const { look } = block;
  const ring = shift(block.ring, site);
  const holes = block.holes.map((h) => shift(h, site));
  const rise = block.top - top;
  const cover: Paint = {
    facade: brightnessOfTiles(look.roofColour) ? 'tiles' : 'metal', colour: look.roofColour, seed: look.seed,
  };
  const found = boundingBox(ring);
  const box = look.ridge ? { ...found, along: found.across, across: found.along, ux: -found.uz, uz: found.ux } : found;
  if (rise > 0.2 && !holes.length) {
    const home = look.roof === 'hip' || look.roof === 'gable' ? homeFront(block, site.city) : null;
    if (home?.row && look.roof === 'hip') {
      const front = home.edge;
      // The ridge runs along the row, so that the tiles slope down to the street. A `gable` keeps its point at the front.
      const reach = ring.map(([x, z]) => x * front.nx + z * front.nz);
      const [low, high] = [Math.min(...reach), Math.max(...reach)];
      const plain = wallPaint({ ...look, wall: 'plain' });
      ridged(mesh, ring, front.nx, front.nz, [[low, top], [(low + high) / 2, block.top], [high, top]], cover, plain, top);
      const f = new Face(mesh, [front.a[0] + site.dx, front.a[1] + site.dz], [front.b[0] + site.dx, front.b[1] + site.dz]);
      return overhang(mesh, f, top + 0.02, cover, plain, cover.colour);
    }
    const bays = home && look.roof === 'gable' ? baysOf(home.edge.length) : 1;
    if (home && bays > 1) {
      // Several houses under one outline: a ridge along the street, and a point over each front door.
      const front = home.edge;
      const reach = ring.map(([x, z]) => x * front.nx + z * front.nz);
      const [low, high] = [Math.min(...reach), Math.max(...reach)];
      const plain = wallPaint({ ...look, wall: 'plain' });
      ridged(mesh, ring, front.nx, front.nz, [[low, top], [(low + high) / 2, block.top], [high, top]], cover, plain, top);
      const f = new Face(mesh, [front.a[0] + site.dx, front.a[1] + site.dz], [front.b[0] + site.dx, front.b[1] + site.dz]);
      const wide = f.length / bays;
      const peak = Math.min(block.top - 0.1, top + wide * 0.36);
      // Behind the point its tiles run back until they meet the slope.
      const back = -((high - low) / 2) * ((peak - top) / rise);
      for (let k = 0; k < bays; k++) {
        const [u0, u1] = [k * wide + wide * 0.08, (k + 1) * wide - wide * 0.08];
        const end = f.at((u0 + u1) / 2, peak, 0);
        mesh.panel(f.at(u0, top, 0), f.at(u1, top, 0), end, end, plain);
        gableEnd(f, f.on(site.details), u0, u1, back, 0.5, top, peak, cover, look.timbers);
      }
      return;
    }
    if (look.roof === 'pyramid') return mesh.pyramid(ring, top, [...withHeight(centroid(ring), block.top)] as V3, cover);
    if (look.roof === 'dome') {
      const c = centroid(ring);
      const rows = [0, 0.2, 0.4, 0.6, 0.8, 0.95].map((t) => ({ k: Math.cos((t * Math.PI) / 2), y: top + Math.sin((t * Math.PI) / 2) * rise }));
      const loop = [...ring, ring[0]!];
      return mesh.sheet([...rows, { k: 0, y: block.top }].map(({ k, y }) =>
        loop.map(([x, z]): V3 => [c[0] + (x - c[0]) * k, y, c[1] + (z - c[1]) * k])), { ...cover, facade: 'plain' });
    }
    if (look.roof === 'hip' && ring.length <= 6 && fills(ring, box) > 0.92) return hip(mesh, box, top, rise, cover);
    const across = -box.cx * box.uz + box.cz * box.ux;
    const w = box.across;
    const profile = {
      gable: (d: number) => 1 - Math.abs(d) / w,
      hip: (d: number) => 1 - Math.abs(d) / w,
      round: (d: number) => Math.sqrt(Math.max(0, 1 - (d / w) ** 2)),
      slope: (d: number) => (d / w + 1) / 2,
    }[look.roof as 'gable' | 'hip' | 'round' | 'slope'];
    const breaks = look.roof === 'slope' ? [-w, w] : look.roof === 'round' ? [-1, -0.92, -0.7, -0.4, 0, 0.4, 0.7, 0.92, 1].map((t) => t * w) : [-w, 0, w];
    ridged(mesh, ring, -box.uz, box.ux, breaks.map((d) => [d + across, top + profile(d) * rise]), cover, wallPaint({ ...look, wall: look.wall === 'brick' ? 'brick' : 'plain' }), top);
    const front = look.roof === 'gable' ? home?.edge : undefined;
    // The point looks at the street when the ridge runs away from it.
    if (front && Math.abs(front.nx * box.ux + front.nz * box.uz) > 0.95 && front.length > w) {
      const f = new Face(mesh, [front.a[0] + site.dx, front.a[1] + site.dz], [front.b[0] + site.dx, front.b[1] + site.dz]);
      const reach = ring.map(([x, z]) => (x - f.a[0]) * f.ux + (z - f.a[1]) * f.uz);
      // Where part of the front stands back, the tiles stop with the wall that is in front.
      gableEnd(f, f.on(site.details), Math.min(...reach), Math.max(...reach), 0, 0.5, top, block.top, cover, look.timbers, [0, f.length]);
    }
    return;
  }

  const planted = look.green || (hash(block.owner.id) >>> 9) % 9 === 0;
  mesh.floor(ring, top - parapet, { facade: planted ? 'planting' : 'roof', colour: look.roofColour, accent: 'planting', seed: look.seed }, holes);
  if (block.area < 90 || top - block.bottom < 9) return;
  if (!crown(block, site, top - parapet)) plantRoom(block, site, top - parapet);
}

const withHeight = ([x, z]: P, y: number): V3 => [x, y, z];
const fills = (ring: Ring, box: ReturnType<typeof boundingBox>): number => Math.abs(signedArea(ring)) / (4 * box.along * box.across);
const brightnessOfTiles = (colour: string): boolean => {
  const n = parseInt(colour.slice(1), 16);
  return (n >> 16) > (n & 255) * 1.35;
};

function hip(mesh: Mesh, box: ReturnType<typeof boundingBox>, y: number, rise: number, paint: Paint): void {
  const eaves = 0.6;
  const along = box.along + eaves;
  const across = box.across + eaves;
  const [a, b, c, d] = rectangle(box.cx, box.cz, box.ux, box.uz, along, across) as [P, P, P, P];
  const ridge = Math.max(0, along - across);
  const r1: V3 = [box.cx - box.ux * ridge, y + rise, box.cz - box.uz * ridge];
  const r2: V3 = [box.cx + box.ux * ridge, y + rise, box.cz + box.uz * ridge];
  const v = (p: P): V3 => [p[0], y, p[1]];
  // `rectangle` starts at one end of a long side, but may have been turned around.
  const corners = [a, b, c, d];
  const { width, height } = facade(paint.facade);
  const slope = Math.hypot(across, rise);
  corners.forEach((p, i) => {
    const q = corners[(i + 1) % 4]!;
    const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const near = (m: P): V3 => (Math.hypot(m[0] - r1[0], m[1] - r1[2]) < Math.hypot(m[0] - r2[0], m[1] - r2[2]) ? r1 : r2);
    const s = near(p);
    const t = near(q);
    if (s === t || ridge < 0.05) {
      const i0 = mesh.vertex(v(p), [0, 0], paint);
      mesh.vertex(v(q), [length / width, 0], paint);
      mesh.vertex(s, [length / 2 / width, slope / height], paint);
      mesh.triangle(i0, i0 + 1, i0 + 2);
    } else {
      const inner = across / width;
      const i0 = mesh.vertex(v(p), [0, 0], paint);
      mesh.vertex(v(q), [length / width, 0], paint);
      mesh.vertex(t, [length / width - inner, slope / height], paint);
      mesh.vertex(s, [inner, slope / height], paint);
      mesh.triangle(i0, i0 + 1, i0 + 2);
      mesh.triangle(i0, i0 + 2, i0 + 3);
    }
  });
  mesh.floor(corners, y, { facade: 'plain', colour: '#cfc8b8' }, [], true);
}

/**
 * A roof made of straight folds. `folds` lists distances along (nx, nz) with the
 * height there. Also closes the gap between `eaves` and the roof at the edges.
 */
export function ridged(mesh: Mesh, ring: Ring, nx: number, nz: number, folds: [number, number][], paint: Paint, walls: Paint | ((i: number) => Paint), eaves: number, party?: (i: number) => boolean): void {
  const { width, height } = facade(paint.facade);
  const levelAt = (d: number): number => {
    if (d <= folds[0]![0]) return folds[0]![1];
    for (let i = 0; i + 1 < folds.length; i++) {
      const [d0, h0] = folds[i]!;
      const [d1, h1] = folds[i + 1]!;
      if (d <= d1) return h0 + ((h1 - h0) * (d - d0)) / (d1 - d0);
    }
    return folds.at(-1)![1];
  };
  // Cutting a crooked outline into strips would join its arms, so it is cut into triangles first.
  const shapes = isConvex(ring) ? [ring] : triangulate(ring).map((t) => t.map((n) => ring[n]!));
  for (let i = 0; i + 1 < folds.length; i++) for (const shape of shapes) {
    const [d0, h0] = folds[i]!;
    const [d1, h1] = folds[i + 1]!;
    const piece = strip(shape, nx, nz, i === 0 ? -1e6 : d0, i + 2 === folds.length ? 1e6 : d1);
    if (piece.length < 3) continue;
    const stretch = Math.hypot(d1 - d0, h1 - h0) / (d1 - d0);
    const up = h1 >= h0 ? 1 : -1;
    const at = piece.map(([x, z]) => {
      const d = x * nx + z * nz;
      return mesh.vertex([x, levelAt(d), z], [(x * nz - z * nx) * -up / width, (d * stretch * up) / height], paint);
    });
    for (const [a, b, c] of triangulate(piece)) mesh.triangle(at[a]!, at[b]!, at[c]!);
  }
  ring.forEach((p, i) => {
    const wall = typeof walls === 'function' ? walls(i) : walls;
    const q = ring[(i + 1) % ring.length]!;
    const dp = p[0] * nx + p[1] * nz;
    const dq = q[0] * nx + q[1] * nz;
    const cuts = [0, 1];
    for (const [d] of folds) {
      const t = (d - dp) / (dq - dp);
      if (t > 0.001 && t < 0.999) cuts.push(t);
    }
    cuts.sort((a, b) => a - b);
    for (let k = 0; k + 1 < cuts.length; k++) {
      const a = lerp(p, q, cuts[k]!);
      const b = lerp(p, q, cuts[k + 1]!);
      const ha = levelAt(a[0] * nx + a[1] * nz);
      const hb = levelAt(b[0] * nx + b[1] * nz);
      mesh.wall(a, b, eaves, eaves, wall, { rise: [ha - eaves, hb - eaves] });
      if (!party?.(i) || Math.abs(dq - dp) < 0.7 * Math.hypot(q[0] - p[0], q[1] - p[1])) continue;
      // Party walls stand a little above the tiles.
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const ox = ((q[1] - p[1]) / l) * 0.25;
      const oz = (-(q[0] - p[0]) / l) * 0.25;
      const lift = 0.35;
      const cap: Paint = { ...wall, facade: 'plain' };
      const v = (m: P, y: number, inner: boolean): V3 => [m[0] + (inner ? ox : 0), y, m[1] + (inner ? oz : 0)];
      mesh.panel(v(a, ha, false), v(b, hb, false), v(b, hb + lift, false), v(a, ha + lift, false), cap);
      mesh.panel(v(b, hb, true), v(a, ha, true), v(a, ha + lift, true), v(b, hb + lift, true), cap);
      mesh.panel(v(a, ha + lift, false), v(b, hb + lift, false), v(b, hb + lift, true), v(a, ha + lift, true), cap);
    }
  });
}

/** Columns under a building that spans a road, wherever they are out of the way. */
function piers(block: Block, { mesh, blockers, city, dx, dz }: Site): void {
  const ring = inset(block.ring, 1.1);
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.max(1, Math.round(length / 8));
    for (let k = 0; k < n; k++) {
      const [x, z] = lerp(a, b, k / n);
      if ([[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([u, v]) => city.isRoad(x + u!, z + v!)) || city.over(x, z, block).length) continue;
      if (city.streetsNear(x, z, 12).some((s) => nearestOn(s, x, z).distance < s.width / 2 + 0.9)) continue;
      const ground = city.groundAt(x, z);
      mesh.walls(circle(x + dx, z + dz, 0.45, 12), ground, block.bottom, { facade: 'plain', colour: '#c9c5ba' });
      blockers.circles.push([x + dx, z + dz, 0.45, ground - 0.5, block.bottom]);
    }
  });
}

/** Lift motor rooms, water tanks and cooling units. */
function plantRoom(block: Block, site: Site, y: number): void {
  const h = hash(block.feature.id);
  const ring = shift(block.ring, site);
  const box = boundingBox(ring);
  const c = centroid(ring);
  if (!contains(ring, ...c) || block.holes.some((hole) => contains(shift(hole, site), ...c))) return;
  if (site.city.over(c[0] - site.dx, c[1] - site.dz, block).some((b) => b.top > block.top)) return;
  const paint: Paint = { facade: 'metal', colour: '#c4c3bd' };
  const cap: Paint = { facade: 'roof', colour: '#aaa8a1' };
  // Smaller on a crooked roof, so that no part of it hangs over the edge.
  for (let scale = 0.7 * (0.7 + (h % 7) * 0.08); scale > 0.12; scale *= 0.75) {
    const room = rectangle(c[0], c[1], box.ux, box.uz, box.along * scale, box.across * scale);
    if (!within(ring, room) || block.holes.some((h) => meets(shift(h, site), room))) continue;
    site.mesh.prism(room, y, y + 2.6 + (h % 4) * 0.7, { ...paint, facade: 'plain', colour: block.look.colour }, cap);
    break;
  }
  for (let i = 0; i < 4; i++) {
    const u = (((h >>> (i * 3)) % 8) / 7 - 0.5) * 1.3 * box.along;
    const v = (i % 2 ? 0.62 : -0.62) * box.across;
    const x = c[0] + box.ux * u - box.uz * v;
    const z = c[1] + box.uz * u + box.ux * v;
    if (contains(inset(ring, 1.5), x, z)) site.mesh.box(x, z, box.ux, box.uz, 2.6, 1.6, y, y + 1.7, paint, cap);
  }
}

function canopy(block: Block, site: Site): void {
  const { mesh } = site;
  const ring = shift(block.ring, site);
  const paint: Paint = { facade: 'plain', colour: block.look.colour };
  const top = block.top;
  const under = block.bottom > block.ground + 0.5 ? block.bottom : top - 0.3;
  mesh.walls(ring, under, top, paint);
  mesh.floor(ring, top, { ...paint, facade: 'metal' });
  mesh.floor(ring, under, paint, [], true);
  if (under !== top - 0.3) return;
  const post: Paint = { facade: 'plain', colour: '#8d9294' };
  const line = inset(ring, 0.5);
  line.forEach((p, i) => {
    const q = line[(i + 1) % line.length]!;
    const n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 7));
    for (let k = 0; k < n; k++) {
      const [x, z] = lerp(p, q, k / n);
      const width = site.city.streetsNear(x - site.dx, z - site.dz, 8);
      if (width.some((s) => nearestOn(s, x - site.dx, z - site.dz).distance < s.width / 2 + 0.3)) continue;
      mesh.walls(circle(x, z, 0.12, 5), block.ground, under, post);
      site.blockers.circles.push([x, z, 0.12, block.ground - 0.5, under]);
    }
  });
}

const isBare = (edge: Edge, look: Look): boolean => !!look.bare?.some(([x, z]) => (edge.nx * x + edge.nz * z) / Math.hypot(x, z) > 0.97);

/** Which walls of a shophouse face a street rather than a back lane. */
function fronts(edges: Edge[], city: City, look: Look, street?: string): Set<Edge> {
  const open = edges.filter((e) => e.length > 2.8 && e.hidden === -Infinity && !isBare(e, look));
  const scored = open.map((edge) => {
    const [x, z] = lerp(edge.a, edge.b, 0.5);
    let score = Infinity;
    for (const s of city.streetsNear(x, z, 30)) {
      if (s.level !== 0 || !['road', 'plaza', 'footpath'].includes(s.kind)) continue;
      const p = nearestOn(s, x, z);
      if (p.distance > 28) continue;
      const facing = ((p.x - x) * edge.nx + (p.z - z) * edge.nz) / (p.distance || 1);
      if (facing < 0.6) continue;
      // Back lanes are mapped as service roads without a name.
      const back = s.kind === 'footpath' ? 14 : s.class === 'service' || s.class === 'unknown' ? 18 : 0;
      score = Math.min(score, p.distance - s.width / 2 + back - Math.min(edge.length, 6) * 0.3);
    }
    return { edge, score };
  });
  const best = Math.min(...scored.map((s) => s.score));
  if (best === Infinity) {
    const longest = [...open].sort((a, b) => b.length - a.length)[0];
    return new Set(longest ? [longest] : []);
  }
  // A home has one front, on the street that a survey names. Its back lane may be nearer.
  if (look.ground === 'home') return new Set([(scored.find(({ edge }) => street && streetName(edge, city) === street) ?? scored.find((s) => s.score === best)!).edge]);
  const chosen = new Set(scored.filter((s) => s.score < Math.max(best + 3, 11)).map((s) => s.edge));
  // Cut-off corners belong to the street front too.
  edges.forEach((edge, i) => {
    if (edge.length > 2.8 || edge.length < 0.8 || edge.hidden !== -Infinity) return;
    const near = [edges[(i + edges.length - 1) % edges.length]!, edges[(i + 1) % edges.length]!];
    if (near.some((e) => chosen.has(e) && e.length > 2.8 && e.nx * edge.nx + e.nz * edge.nz > 0.35)) chosen.add(edge);
  });
  return chosen;
}

/** The line of the shop doors: street edges move in by `by`, and the others stay. */
function doorLine(edges: Edge[], front: Set<Edge>, by: number): P[] {
  return edges.map((edge, i) => {
    const last = edges[(i + edges.length - 1) % edges.length]!;
    const [p, q] = [front.has(last) ? by : 0, front.has(edge) ? by : 0];
    const k = last.nx * edge.nz - last.nz * edge.nx;
    if (Math.abs(k) < 0.12) return [edge.a[0] - edge.nx * Math.max(p, q), edge.a[1] - edge.nz * Math.max(p, q)];
    // Where the two moved lines meet.
    return [edge.a[0] + (-p * edge.nz + q * last.nz) / k, edge.a[1] + (p * edge.nx - q * last.nx) / k];
  });
}

const nearRing = (ring: Ring, [x, z]: P): boolean => ring.some((a, i) => {
  const b = ring[(i + 1) % ring.length]!;
  return nearestOn({ points: [[a[0], 0, a[1]], [b[0], 0, b[1]]] }, x, z).distance < 0.05;
});

/** Streets of shops, where nearly every ground floor is open. */
const SHOPPING = new Set([
  'Pagoda Street', 'Trengganu Street', 'Smith Street', 'Temple Street', 'Sago Street', 'Haji Lane', 'Arab Street', 'Bussorah Street', 'Baghdad Street', 'Muscat Street',
  'Serangoon Road', 'Buffalo Road', 'Campbell Lane', 'Dunlop Street', 'Upper Dickson Road', 'Boat Quay', 'Lorong Telok', 'Circular Road',
]);
/** Streets with hardly an open front. */
const QUIET = new Set(['Duxton Road']);
/** Of ten houses on any other street, how many have a closed front. From street photos of 2023. */
const CLOSED: Record<Quarter, number> = { city: 7, lanes: 7, chinatown: 6.5, 'kampong-glam': 4, 'little-india': 2.5, quays: 3, heartland: 1, mall: 0 };

/** The kind of district that a front is in. Away from the streets of shops, downtown shophouses are bars, cafes and offices. */
function quarterOf(edge: Edge, city: City): { quarter: Quarter; closed: number } {
  const quarter = quarterAt(...lerp(edge.a, edge.b, 0.5));
  if (SHOPPING.has(streetName(edge, city) ?? '')) return { quarter, closed: 0 };
  return { quarter: quarter === 'chinatown' || quarter === 'city' ? 'lanes' : quarter, closed: QUIET.has(streetName(edge, city) ?? '') ? 0.9 : CLOSED[quarter] / 10 };
}

/** A point behind a wall: `t` along it from 0 to 1, and `by` metres in. */
const inwardOf = ({ a, b, nx, nz }: Edge, t: number, by: number): P => {
  const [x, z] = lerp(a, b, t);
  return [x - nx * by, z - nz * by];
};

/** The named street that a wall looks on. */
const streetName = (edge: Edge, city: City): string | undefined => streetOn(edge, city)?.name;

function streetOn(edge: Edge, city: City): { name: string; distance: number } | undefined {
  const [x, z] = lerp(edge.a, edge.b, 0.5);
  let found: string | undefined;
  let best = 24;
  for (const s of city.streetsNear(x, z, 30)) {
    if (!s.name) continue;
    const p = nearestOn(s, x, z);
    if (p.distance < best && (p.x - x) * edge.nx + (p.z - z) * edge.nz > p.distance * 0.6) [best, found] = [p.distance, s.name];
  }
  return found === undefined ? undefined : { name: found, distance: best };
}

const PILLAR = 0.3;
/** The same where arches stand on them. */
const PIER = 0.36;
const AWNINGS = ['#4a2c2a', '#2b2c2e', '#d9d5ca', '#4a2c2a', '#5e2f33'];
/** A wide round arch from u0 to u1 that fills the front of the walk up to the beam, with mouldings and sometimes a half-round awning in it. */
function archway(f: Face, close: Face, [u0, u1]: P, ground: number, lintel: number, wall: Paint, trim: Paint, awning: string | null): void {
  const steps = 14;
  const [middle, half] = [(u0 + u1) / 2, (u1 - u0) / 2];
  const spring = lintel - Math.min(1.25, half * 0.62);
  const rise = lintel - 0.16 - spring;
  const at = (i: number, more = 0): P => {
    const a = Math.PI * (1 - i / steps);
    return [middle + Math.cos(a) * (half + more), spring + Math.sin(a) * (rise + more)];
  };
  const deep = -0.36;
  for (let i = 0; i < steps; i++) {
    const [[p, y0], [q, y1]] = [at(i), at(i + 1)];
    f.mesh.panel(f.at(p, y0), f.at(q, y1), f.at(q, lintel), f.at(p, lintel), wall);
    f.mesh.panel(f.at(q, y1, deep), f.at(p, y0, deep), f.at(p, lintel, deep), f.at(q, lintel, deep), wall);
    f.mesh.panel(f.at(p, y0, deep), f.at(q, y1, deep), f.at(q, y1), f.at(p, y0), wall);
    // A raised band round the arch, which stops short of the beam at the top.
    const [[p2, z0], [q2, z1]] = [at(i, 0.15), at(i + 1, 0.15)];
    const face = 0.06;
    close.mesh.panel(close.at(p, y0, face), close.at(q, y1, face), close.at(q2, z1, face), close.at(p2, z0, face), trim);
    close.mesh.panel(close.at(p2, z0, face), close.at(q2, z1, face), close.at(q2, z1), close.at(p2, z0), trim);
    close.mesh.panel(close.at(p, y0), close.at(q, y1), close.at(q, y1, face), close.at(p, y0, face), trim);
    // A second, narrower moulding outside it, which stands out further.
    const [[p3, w0], [q3, w1]] = [at(i, 0.23), at(i + 1, 0.23)];
    close.mesh.panel(close.at(p2, z0, 0.11), close.at(q2, z1, 0.11), close.at(q3, w1, 0.11), close.at(p3, w0, 0.11), trim);
    close.mesh.panel(close.at(p2, z0, face), close.at(q2, z1, face), close.at(q2, z1, 0.11), close.at(p2, z0, 0.11), trim);
    close.mesh.panel(close.at(p3, w0, 0.11), close.at(q3, w1, 0.11), close.at(q3, w1), close.at(p3, w0), trim);
    // Cloth in the top of the arch, down to a straight edge that stands out over the pavement.
    const [foot, out] = [spring + rise * 0.3, 0.45];
    if (!awning || Math.max(y0, y1) <= foot) continue;
    const cloth: Paint = { facade: 'plain', colour: awning };
    const hang = (u: number): number => out * (0.55 + 0.45 * Math.sqrt(Math.max(0, 1 - ((u - middle) / half) ** 2)));
    const [lift0, lift1] = [Math.max(y0, foot), Math.max(y1, foot)];
    close.mesh.panel(close.at(p, foot, hang(p)), close.at(q, foot, hang(q)), close.at(q, lift1, 0.03), close.at(p, lift0, 0.03), cloth);
    close.mesh.panel(close.at(q, foot, hang(q)), close.at(p, foot, hang(p)), close.at(p, lift0, 0.02), close.at(q, lift1, 0.02), cloth);
  }
  // Each pillar has a capital where the arches start, and raised panels above and below it. The one on the right may be the next house's.
  for (const [from, to] of [[u0 - PIER, u0], [u1, u1 + PIER]] as const) {
    if (to > f.length + 0.01) continue;
    for (const [y0, y1, out] of [[-0.34, -0.29, 0.05], [-0.29, -0.13, 0.07], [-0.13, -0.07, 0.1], [-0.07, 0, 0.13]] as const) close.block(from - out / 2, to + out / 2, spring + y0, spring + y1, 0, out, trim);
    for (const [y0, y1] of [[spring + 0.12, lintel - 0.2], [ground + 0.45, spring - 0.5]] as const) {
      if (y1 - y0 < 0.25) continue;
      close.block(from + 0.07, to - 0.07, y0, y1, 0, 0.045, trim);
      close.block(from + 0.12, to - 0.12, y0 + 0.06, y1 - 0.06, 0, 0.07, wall);
    }
  }
  close.block(middle - 0.13, middle + 0.13, spring + rise - 0.04, lintel + 0.14, 0, 0.11, trim);
}

/** Carved brackets in the upper corners of a porch, and a moulding along its beam. */
function porch(f: Face, side: number, lintel: number, trim: Paint): void {
  const [far, steps] = [0.55, 5];
  for (const [from, way] of [[side, 1], [f.length - side, -1]] as const) for (let i = 0; i < steps; i++) {
    // A quarter circle, hollow towards the middle.
    const at = (k: number): P => { const t = (k / steps) * (Math.PI / 2); return [from + way * far * (1 - Math.cos(t)), lintel - far * (1 - Math.sin(t))]; };
    const [[u0, y0], [u1, y1]] = [at(i), at(i + 1)];
    for (const [out, turn] of [[-0.02, way], [-0.14, -way]] as const) {
      const corners = [f.at(u0, y0, out), f.at(u1, y1, out), f.at(u1, lintel, out), f.at(u0, lintel, out)] as const;
      if (turn > 0) f.mesh.panel(...corners, trim); else f.mesh.panel(corners[1], corners[0], corners[3], corners[2], trim);
    }
  }
  f.block(0, f.length, lintel + 0.04, lintel + 0.12, 0, 0.05, trim);
  f.block(0, f.length, lintel + 0.26, lintel + 0.36, 0, 0.09, trim);
}

/** The lowest tiles of a roof, out over the street, with the gutter under them. */
export function overhang(mesh: Mesh, f: Face, eaves: number, tiles: Paint, trim: Paint, edge?: string): void {
  const [out, drop, w] = [0.62, 0.62 * PITCH, f.length];
  const { width, height } = facade('tiles');
  const slope = Math.hypot(out, drop) / height;
  mesh.quad(f.at(0, eaves - drop, out), f.at(w, eaves - drop, out), f.at(w, eaves, 0), f.at(0, eaves, 0), tiles, [0, 0, w / width, slope]);
  mesh.panel(f.at(0, eaves - 0.08, 0), f.at(w, eaves - 0.08, 0), f.at(w, eaves - drop - 0.1, out), f.at(0, eaves - drop - 0.1, out), { facade: 'plain', colour: '#8b8272' });
  f.flat(0, w, eaves - drop - (edge ? 0.22 : 0.1), eaves - drop, out, { facade: 'plain', colour: edge ?? '#6d6a64' });
  f.block(0, w, eaves - 0.5, eaves - 0.22, 0, 0.16, trim);
}

/** Tiles that hang out past a pointed gable from `from` to `out`, their edge, and dark timbers on the wall below. */
export function gableEnd(f: Face, near: Face, u0: number, u1: number, from: number, out: number, eaves: number, peak: number, tiles: Paint, timbers?: boolean, only?: [number, number]): void {
  const middle = (u0 + u1) / 2;
  const { width, height } = facade('tiles');
  const slope = Math.hypot(middle - u0, peak - eaves);
  const edge: Paint = { facade: 'plain', colour: tiles.colour };
  const under: Paint = { facade: 'plain', colour: '#8b8272' };
  const high = peak + 0.05;
  const map = [0, 0, (out - from) / width, slope / height] as [number, number, number, number];
  for (const side of [-1, 1]) {
    const end = side < 0 ? Math.max(u0, only?.[0] ?? u0) : Math.min(u1, only?.[1] ?? u1);
    if ((end - middle) * side < 0.2) continue;
    const low = high - ((peak - eaves) * Math.abs(end - middle)) / (middle - u0);
    const [first, last] = side < 0 ? [from, out] : [out, from];
    f.mesh.quad(f.at(end, low, first), f.at(end, low, last), f.at(middle, high, last), f.at(middle, high, first), tiles, map);
    const [[a, ya], [b, yb]] = side < 0 ? [[end, low], [middle, high]] as const : [[middle, high], [end, low]] as const;
    f.mesh.panel(f.at(a, ya - 0.22, out), f.at(b, yb - 0.22, out), f.at(b, yb, out), f.at(a, ya, out), edge);
    f.mesh.panel(f.at(a, ya - 0.22, from), f.at(b, yb - 0.22, from), f.at(b, yb - 0.22, out), f.at(a, ya - 0.22, out), under);
  }
  if (!timbers || (only && u1 - u0 > (only[1] - only[0]) * 1.1)) return;
  const wood: Paint = { facade: 'plain', colour: '#3a2f2a' };
  const [wide, tall] = [(u1 - u0) / 2, peak - eaves];
  const wall = from > 0 ? from : 0;
  const beam = (a: number, ya: number, b: number, yb: number): void => near.mesh.panel(
    near.at(a, ya - 0.09, wall + 0.04), near.at(b, yb - 0.09, wall + 0.04), near.at(b, yb + 0.09, wall + 0.04), near.at(a, ya + 0.09, wall + 0.04), wood);
  near.flat(u0 + 0.1, u1 - 0.1, eaves, eaves + 0.18, wall + 0.04, wood);
  near.flat(middle - 0.09, middle + 0.09, eaves, peak - 0.3, wall + 0.04, wood);
  beam(middle - wide * 0.5, eaves + tall * 0.42, middle, eaves + 0.15);
  beam(middle, eaves + 0.15, middle + wide * 0.5, eaves + tall * 0.42);
}

const shophouseFloors = (block: Block): number => Math.max(2, Math.min(5, block.feature.floors ?? Math.round((block.top - block.ground) / 5)));
const shophouseEaves = (block: Block): number => block.ground + FIRST_FLOOR + UPPER_FLOOR * (shophouseFloors(block) - 1) + 0.3;

export function shophouse(block: Block, site: Site): void {
  const { mesh, city, dx, dz } = site;
  const { look, ground } = block;
  const floors = shophouseFloors(block);
  const eaves = shophouseEaves(block);
  const edges = edgesOf(block.ring, block, city);
  const design = surveyOf(block.feature, block.owner)?.design;
  const front = fronts(edges, city, look, [design?.[0]?.faces ?? []].flat()[0]);
  const box = boundingBox(block.ring);
  const deep = Math.min(box.across, box.along) * 2 > 6.5 || box.along * 2 > 12;
  const body = wallPaint(look);
  const plain: Paint = { ...body, facade: 'plain' };
  /** A survey may paint an end wall in a colour of its own. */
  const painted = (edge: Edge): Paint => {
    const own = design?.find((d) => d.wall && d.faces && !front.has(edge) && [d.faces].flat().some((face) => facing(edge, city, face)));
    return own ? { ...plain, colour: own.wall! } : plain;
  };
  const trim: Paint = { facade: 'plain', colour: '#f3efe4' };
  const long = [...front].sort((a, b) => b.length - a.length)[0];

  /** The way the roof falls towards the street. */
  const down: P = long ? [long.nx, long.nz] : [box.uz, -box.ux];
  const doors = doorLine(edges, front, deep ? ARCADE : 0.25);
  // The shop itself is solid. Where the outline is too narrow or crooked to set back, all of it is.
  const core = signedArea(doors) < signedArea(block.ring) * 0.3 && doors.every((p) => contains(block.ring, ...p) || nearRing(block.ring, p)) ? doors : block.ring;
  site.blockers.rings.push({ points: core.map(([x, z]) => [x + dx, z + dz]), bottom: block.bottom - 0.5, top: block.top });
  const pillar = (x: number, z: number, lintel: number): void => {
    if (core === doors) site.blockers.circles.push([x, z, 0.24, ground - 0.5, lintel]);
  };
  /** Round arches between the pillars, where a survey says so. */
  const arched = core === doors && design?.[0]?.floors?.[0]?.kind === 'arcade';
  const thick = arched ? PIER : PILLAR;
  const housed = look.ground === 'home';
  const cheek = (p: P, q: P, lintel: number): void => {
    mesh.wall(p, q, ground, lintel, plain);
    if (core === doors) site.blockers.walls.push([...p, ...q, ground - 0.5, lintel]);
  };
  edges.forEach((edge, i) => {
    const a: P = [edge.a[0] + dx, edge.a[1] + dz];
    const b: P = [edge.b[0] + dx, edge.b[1] + dz];
    if (!front.has(edge)) {
      const from = Math.max(ground, edge.hidden);
      const rear = edge.hidden === -Infinity && edge.length > 3 && !isBare(edge, look);
      // Every fourth one was done up with wide modern windows.
      const back = (['back-shutters', 'back-casements', 'back-shutters', 'punched'] as const)[look.seed % 4]!;
      mesh.wall(a, b, from, eaves, rear ? { ...painted(edge), facade: back, accent: back === 'back-shutters' ? look.accent : 'white' } : painted(edge));
      if (rear) shopRear(site, edge, a, b, ground, floors - 1, UPPER_FLOOR, look.seed);
      if (edge.hidden === -Infinity) return;
      // Where this house stands further out than the next one, part of the wall between them shows.
      const [first, last] = [front.has(edges[(i + edges.length - 1) % edges.length]!), front.has(edges[(i + 1) % edges.length]!)];
      const at = (s: number): P => lerp(a, b, s / edge.length);
      const show = (s0: number, s1: number, y0: number): void => void (s1 - s0 > 0.05 && mesh.wall(at(s0), at(s1), y0, Math.min(from, eaves), painted(edge)));
      for (const [s0, s1] of bareParts(edge, block, city)) {
        // The walk behind the pillars stays open.
        const walk = core === doors ? ARCADE : 0;
        const p = first ? Math.max(s0, Math.min(s1, walk)) : s0;
        const q = last ? Math.min(s1, Math.max(p, edge.length - walk)) : s1;
        show(s0, p, ground + FIRST_FLOOR - 0.35);
        show(p, q, ground);
        show(q, s1, ground + FIRST_FLOOR - 0.35);
      }
      return;
    }
    const units = Math.max(1, Math.round(edge.length / 5.6));
    const lintel = ground + FIRST_FLOOR - 0.35;
    const inward = (p: P, by: number): P => [p[0] - edge.nx * by, p[1] - edge.nz * by];
    const before = front.has(edges[(i + edges.length - 1) % edges.length]!);
    const after = front.has(edges[(i + 1) % edges.length]!);
    const ia: P = [doors[i]![0] + dx, doors[i]![1] + dz];
    const ib: P = [doors[(i + 1) % doors.length]![0] + dx, doors[(i + 1) % doors.length]![1] + dz];
    const { quarter, closed: share } = quarterOf(edge, city);
    // The floor of the walk lies just above the pavement, where that runs in under the building.
    const step = Math.max(KERB, ...[0.2, 0.5, 0.8].map((t) => city.pavingAt(...inwardOf(edge, t, 0.6)) - ground + 0.015));
    for (let k = 0; k < units; k++) {
      const p = lerp(a, b, k / units);
      const q = lerp(a, b, (k + 1) / units);
      const n = units > 1 ? hash(`${block.feature.id}${k}`) : 0;
      // Long rows are several shops, so vary them, unless a survey gives their colours.
      const own: Look = units > 1 && block.area > 250 ? { ...look, ...(design ? { seed: n % 128 } : unitLook(n, look)) } : look;
      const paint = wallPaint(own);
      mesh.wall(p, q, ground + FIRST_FLOOR, eaves - 0.3, paint, { storeys: floors - 1 });
      shopFront(site, block, edge, p, q, ground + FIRST_FLOOR, eaves - 0.3, floors - 1, own, n || hash(block.feature.id));
      mesh.wall(p, q, lintel, ground + FIRST_FLOOR, { ...paint, facade: 'plain' });
      const width = edge.length / units;
      const ux = (b[0] - a[0]) / edge.length;
      const uz = (b[1] - a[1]) / edge.length;
      const m = lerp(p, q, 0.5);
      // Where the roof comes down to the street its tiles hang out over the wall. Newer houses end in a cornice, and some have a raised gable above it.
      const tiled = own.wall !== 'deco' && edge.nx * down[0] + edge.nz * down[1] > 0.8;
      if (tiled) overhang(mesh, new Face(mesh, p, q), eaves, { facade: 'tiles', colour: look.roofColour, seed: look.seed }, trim);
      else mesh.box(m[0] + edge.nx * 0.05, m[1] + edge.nz * 0.05, ux, uz, width, 0.55, eaves - 0.3, eaves + 0.15, trim, trim, true);
      if (!tiled && !look.home && (n % 3 === 0 || (units === 1 && look.seed % 3 === 0))) {
        const back = inward(m, 0.2);
        mesh.box(back[0], back[1], ux, uz, width, 0.3, eaves + 0.15, eaves + 1, { ...paint, facade: 'plain' }, trim);
        mesh.box(back[0], back[1], ux, uz, width * 0.45, 0.36, eaves + 1, eaves + 1.6, { ...paint, facade: 'plain' }, trim);
      }
      // The five-foot way: a covered walk behind pillars.
      const s = lerp(ia, ib, k / units);
      const e = lerp(ia, ib, (k + 1) / units);
      const forwards = (e[0] - s[0]) * ux + (e[1] - s[1]) * uz > 0;
      if (forwards) {
        const place = { key: `${block.feature.id}/${i}/${k}`, a: s, b: e, floor: ground + step, head: lintel, street: { a: p, b: q }, wall: own.colour, wood: ACCENTS[ACCENT[own.accent]] };
        if (own.home) {
          mesh.wall(s, e, ground + step, lintel, { ...paint, facade: 'plain' });
          home(site, place);
        } else {
          const closed = look.ground ? look.ground !== 'shop' : design?.[0]?.floors?.[0]?.back === 'wall' || dice(place.key)(39) < (arched ? 0.85 : share);
          // The pattern is what shows from far away. The real shop stands just in front of it.
          mesh.wall(s, e, ground + step, lintel, { ...paint, facade: closed ? 'plain' : 'shopfront' });
          if (closed) {
            const wall = new Face(mesh, s, e);
            for (const h of holesIn(wall.length, dice(place.key), housed ? false : arched || undefined)) wall.flat(h.s0, h.s1, ground + step + h.y0, ground + step + h.y1, 0.015, { facade: 'plain', colour: '#2b2c2d' });
          }
          shop(site, {
            ...place, pillars: { wide: thick, deep: 0.42, last: k === units - 1 }, closed, home: housed, quarter, arched,
          });
        }
      }
      for (const [end, way] of (k === units - 1 ? [[p, 1], [q, -1]] as const : [[p, 1]] as const)) {
        const [x, z] = [end[0] - edge.nx * 0.21 + ux * (thick / 2) * way, end[1] - edge.nz * 0.21 + uz * (thick / 2) * way];
        mesh.box(x, z, ux, uz, thick, 0.42, ground, lintel, { ...paint, facade: 'plain' });
        pillar(x, z, lintel);
      }
    }
    if (arched) for (let k = 0; k < units; k++) {
      const f = new Face(mesh, lerp(a, b, k / units), lerp(a, b, (k + 1) / units));
      const n = hash(`${block.feature.id}/${k}`);
      archway(f, f.on(site.details), [thick, f.length - (k === units - 1 ? thick : 0)], ground, lintel, plain, { facade: 'plain', colour: design![0]!.trim ?? trim.colour }, n % 5 < 2 ? AWNINGS[(n >>> 4) % AWNINGS.length]! : null);
    }
    if (housed) porch(new Face(site.details, a, b), thick, lintel, { facade: 'plain', colour: design?.[0]?.trim ?? trim.colour });
    if (!deep) return;
    const up = (p: P, y: number): V3 => [p[0], y, p[1]];
    mesh.panel(up(ia, ground + step), up(a, ground + step), up(b, ground + step), up(ib, ground + step), { facade: 'plain', colour: '#b98d74' });
    mesh.wall(a, b, ground, ground + step, { facade: 'plain', colour: '#a8a297' });
    mesh.panel(up(a, lintel), up(ia, lintel), up(ib, lintel), up(b, lintel), { facade: 'plain', colour: '#e9e4d6' });
    const open = (next: Edge): boolean => next.neighbour?.look.kind === 'shophouse';
    if (!before && !open(edges[(i + edges.length - 1) % edges.length]!)) cheek(ia, a, lintel);
    if (!after && !open(edges[(i + 1) % edges.length]!)) cheek(b, ib, lintel);
  });

  // Tiled roofs that rise and fall going back from the street.
  const ring = shift(block.ring, site);
  const [nx, nz] = [-down[0], -down[1]];
  const reach = ring.map(([x, z]) => x * nx + z * nz);
  const near = Math.min(...reach);
  const depth = Math.max(...reach) - near;
  const half = depth <= 15 ? depth / 2 : depth / (2 * Math.round(depth / 12));
  const folds: [number, number][] = [];
  for (let k = 0; k * half < depth + 0.01; k++) folds.push([near + k * half, eaves + (k % 2 ? Math.min(half * PITCH, 3.4) : 0)]);
  ridged(mesh, ring, nx, nz, folds, { facade: 'tiles', colour: look.roofColour, seed: look.seed }, (i) => painted(edges[i]!), eaves - 0.05, block.area < 500 ? (i) => {
    // Two houses share a party wall, so only one of them draws it.
    const next = edges[i]!.neighbour;
    return next?.look.kind !== 'shophouse' || Math.abs(next.top - block.top) > 0.5 || next.order > block.order;
  } : undefined);
}

function unitLook(n: number, look: Look): Partial<Look> {
  return {
    colour: n % 4 === 0 ? look.colour : pick(SHOPHOUSE, n >>> 3),
    wall: pick(['shutters', 'arches', 'deco', 'shutters'] as const, n >>> 7),
    accent: pick(['green', 'timber', 'blue', 'oxblood', 'turquoise', 'white'] as const, n >>> 11),
    seed: n % 128,
  };
}
