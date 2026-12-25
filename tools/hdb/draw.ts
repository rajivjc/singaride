/** Draws one HDB block, podium, market or car park from its plan. */
import { contained, GROUND_STOREY, SHOP_STOREY, STOREY, type Plan } from './plan.ts';
import { CONCRETE, DARK, fits, lerp, lettering, plain, recess, sidesOf, streetClear, upright, type Side } from './kit.ts';
import { passages, streetsThrough, type Site } from '../buildings/generic.ts';
import type { Street } from '../buildings/city.ts';
import { shop } from '../shopfronts/kit.ts';
import { hash, pick } from '../buildings/look.ts';
import type { Paint, V3 } from '../buildings/mesh.ts';
import { area, boundingBox, circle, rectangle, type Box, type P, type Ring } from '../buildings/shape.ts';
import type { ACCENT } from '../../src/modules/buildings/facades.ts';

const CORRIDOR = 1.4;
const ARCADE = 2.8;
const CEILING = 3.4;
const PARAPET = 1.05;

type Accent = keyof typeof ACCENT;
interface Scheme {
  wall: string;
  second: string;
  accent: Accent;
  /** Paint of the wide bays of windows, where it differs from the wall between them. */
  bays?: string;
}
/** Estates are painted together, so neighbouring numbers on a street share a scheme. Guessed: no open data lists paint. */
const SCHEMES: Scheme[] = [
  { wall: '#dcd6c6', second: '#b8604a', accent: 'coral' },
  { wall: '#dad9d2', second: '#5d8791', accent: 'turquoise' },
  { wall: '#ddd0b4', second: '#b98546', accent: 'ochre' },
  { wall: '#d6dad8', second: '#5a738f', accent: 'blue' },
  { wall: '#ddd4c8', second: '#8d4a40', accent: 'oxblood' },
  { wall: '#d9dccd', second: '#67876a', accent: 'green' },
  { wall: '#d9d4d8', second: '#84759a', accent: 'mauve' },
];

/** Paint seen in photos, by street. Bras Basah Complex, July 2023: red bays between white walls on a podium of bare concrete. */
const SEEN: Record<string, { homes: Scheme; podium: Scheme }> = {
  'BAIN ST': {
    homes: { wall: '#e4e3de', second: '#b3525a', accent: 'charcoal', bays: '#b3525a' },
    podium: { wall: '#d2ccc0', second: '#c5beb1', accent: 'charcoal' },
  },
};

/** Tile metres, worked out once for each block. */
interface Work {
  plan: Plan;
  site: Site;
  ring: Ring;
  holes: Ring[];
  sides: Side[];
  box: Box;
  /** Level it stands on: the ground, or the roof of a podium. */
  base: number;
  wall: Paint;
  second: Paint;
  bays?: string;
  accent: Accent;
  inside(x: number, z: number): boolean;
}

export function levels(plan: Plan, ground: number): { base: number; top: number } {
  const base = plan.on ? levels(plan.on, ground).top : ground;
  if (plan.kind === 'pavilion') return { base, top: base + 4.2 };
  if (plan.kind !== 'homes') return { base, top: base + SHOP_STOREY * plan.storeys };
  return { base, top: base + GROUND_STOREY + STOREY * Math.max(1, plan.storeys - 1 - plan.below) };
}

export function drawPlan(plan: Plan, site: Site): void {
  const shift = (ring: Ring): Ring => ring.map(([x, z]) => [x + site.dx, z + site.dz]);
  const under = plan.on ?? plan;
  const ground = Math.min(...under.ring.map(([x, z]) => site.city.groundAt(x, z)));
  const scheme = SEEN[plan.block.street ?? '']?.[plan.kind === 'homes' ? 'homes' : 'podium'] ?? pick(SCHEMES, hash(`${plan.block.street ?? plan.block.id}/${Math.floor(parseInt(plan.block.block, 10) / 12)}`));
  const [ring, holes] = [shift(plan.ring), plan.holes.map(shift)];
  const work: Work = {
    plan, site, ring, holes, sides: sidesOf(ring), box: boundingBox(ring), base: levels(plan, ground).base, accent: scheme.accent, bays: scheme.bays,
    wall: { facade: 'plain', colour: scheme.wall, accent: scheme.accent, seed: plan.seed % 128 },
    second: { facade: 'plain', colour: scheme.second, accent: 'white', seed: plan.seed % 128 },
    inside: (x, z) => contained(ring, holes, x, z),
  };
  if (plan.kind === 'homes') homes(work);
  else if (plan.kind === 'pavilion') pavilion(work);
  else podium(work);
}

// ---------------------------------------------------------------- homes

function homes(work: Work): void {
  const { plan, site, ring, holes, sides, base, wall } = work;
  const { mesh } = site;
  const { top } = levels(plan, base);
  const first = base + (GROUND_STOREY);
  const bottom = plan.on ? levels({ ...plan, on: undefined }, base).base : base;
  const floors = Math.max(1, Math.round((top - first) / STOREY));
  const corridors = corridorSides(work);
  const inner = recess(sides, corridors, CORRIDOR);
  const roof = first + floors * STOREY;

  const around = walkways(work, roof);

  // The homes. Corridors are really open: the wall with the doors stands back behind a parapet.
  sides.forEach((s, i) => {
    const [a, b] = [inner[i]!, inner[(i + 1) % inner.length]!];
    const windows = s.length > 2.3 && !isGable(work, s);
    const paint: Paint = { ...wall, facade: corridors.has(i) ? 'hdb-corridor' : windows ? 'hdb-windows' : 'plain' };
    // Painted bays take turns with plain wall, and a wall starts and ends plain.
    const parts = work.bays && windows && s.length > 8 ? Math.round(s.length / 7.6) * 2 + 1 : 1;
    for (let k = 0; k < parts; k++) {
      const colour = k % 2 ? work.bays! : paint.colour;
      around(lerp(a, b, k / parts), lerp(a, b, (k + 1) / parts), first, roof, (p, q, low, high) => {
        const storeys = Math.round((high - low) / STOREY);
        mesh.wall(p, q, low, high, storeys ? { ...paint, colour } : wall, { storeys: Math.max(1, storeys) });
      });
    }
  });
  for (const hole of holes) sidesOf(hole).forEach(({ a, b }) => mesh.wall(a, b, first, roof, { ...wall, facade: 'hdb-windows' }, { storeys: floors }));
  for (let f = 0; f < floors; f++) {
    const y = first + f * STOREY;
    corridors.forEach((i) => {
      const [s, a, b] = [sides[i]!, inner[i]!, inner[(i + 1) % inner.length]!];
      const band = f % 4 === 3 ? work.second : wall;
      around(s.a, s.b, y - 0.18, y + PARAPET, (p, q, low, high) => parapet(work, p, q, low, high, band));
      // The ends of a corridor, where the side beside it did not move.
      const n = sides.length;
      if (!corridors.has((i + n - 1) % n)) parapet(work, a, s.a, y - 0.18, y + PARAPET, band);
      if (!corridors.has((i + 1) % n)) parapet(work, s.b, b, y - 0.18, y + PARAPET, band);
      // The ceiling of the corridor below.
      const under: Ring = [s.a, s.b, b, a];
      if (f > 0) mesh.quad(...(under.map(([x, z]): V3 => [x, y - 0.18, z]).reverse() as [V3, V3, V3, V3]), CONCRETE, [0, 0, 0.1, 0.1]);
    });
  }

  // The beam around the ground floor, and its ceiling.
  for (const s of sides) around(s.a, s.b, base + CEILING, first, (p, q, low, high) => mesh.wall(p, q, low, high, work.second));
  mesh.floor(ring, base + CEILING, plain('#d4d1c7'), holes, true);
  for (const h of holes) mesh.walls(h, base + CEILING, first, wall);

  roofTop(work, roof);
  gables(work, roof, first);
  if (plan.ground === 'open') voidDeck(work, bottom);
  else if (plan.ground === 'shops') shops(work);
  else groundHomes(work);
  if (plan.ground !== 'homes') nameBeam(work);

  sides.forEach((s, i) => {
    if (!corridors.has(i) && s.length > 3.2 && !isGable(work, s)) windowLife(work, s, first, floors, (plan.seed + i * 977) % 99991);
  });
  corridorLife(work, corridors, inner, first, floors);
}

type Around = (a: P, b: P, low: number, high: number, draw: (a: P, b: P, low: number, high: number) => void) => void;

/**
 * Lines the streets that run through a part of a block, between two heights. The result
 * draws a wall and leaves out the parts where a street goes through it.
 */
function lined({ site, base }: Work, ring: Ring, holes: Ring[], bottom: number, top: number, paint: Paint): Around {
  const world = ([x, z]: P): P => [x - site.dx, z - site.dz];
  const shell = { ring: ring.map(world), holes: holes.map((h) => h.map(world)), ground: base, bottom, top };
  // Raised walkways are lined from the ceiling of the ground floor up, so the ground floor leaves them out.
  const all = streetsThrough(shell, site.city);
  const through = bottom > base ? all : joined(all.filter((s) => s.level === 0));
  // The lining's ceiling hangs a little below the block's own, or the two would flicker.
  const openings = passages(shell, site, paint, top - 0.03, through);
  return (a, b, low, high, draw) => {
    let t = 0;
    for (const [from, to, y0, y1] of openings({ a: world(a), b: world(b) })) {
      if (y0 >= high || y1 <= low) continue;
      const [p, q] = [lerp(a, b, from), lerp(a, b, to)];
      if (from > t) draw(lerp(a, b, t), p, low, high);
      if (y0 - low > 0.05) draw(p, q, low, y0);
      if (high - y1 > 0.05) draw(p, q, y1, high);
      t = to;
    }
    if (t < 1) draw(lerp(a, b, t), b, low, high);
  };
}

/** The longest part of a street that the map may have lost under a block of homes. */
const LOST = 20;

/**
 * The map leaves out the parts of small streets that lie under a block of homes, also where
 * the block stands on a podium with a road through it. This puts those parts back.
 */
export function joined(streets: Street[]): Street[] {
  const parts: Street[] = [];
  const ends = streets.flatMap((street) => [street.points, [...street.points].reverse()].map((points) => {
    const [[bx, , bz], [ax, , az]] = [points.at(-1)!, points.at(-2)!];
    const length = Math.hypot(bx - ax, bz - az) || 1;
    return { street, end: points.at(-1)!, ux: (bx - ax) / length, uz: (bz - az) / length };
  }));
  ends.forEach((a, i) => {
    for (const b of ends.slice(i + 1)) {
      if (a.street === b.street || a.street.id !== b.street.id) continue;
      const [x, z] = [b.end[0] - a.end[0], b.end[2] - a.end[2]];
      const gap = Math.hypot(x, z);
      // Both ends have to point at each other.
      if (gap < 0.1 || gap > LOST || (x * a.ux + z * a.uz) / gap < 0.9 || (x * b.ux + z * b.uz) / gap > -0.9) continue;
      parts.push({ ...a.street, width: Math.min(a.street.width, b.street.width), points: [a.end, b.end] });
    }
  });
  return [...streets, ...parts];
}

/** The raised walkways that run through the upper floors of some blocks. */
const walkways = (work: Work, top: number): Around => lined(work, work.ring, work.holes, work.base + CEILING, top, work.wall);

/** Which sides carry the common corridor. Point blocks have none that can be seen. */
function corridorSides({ plan, sides, box, ring }: Work): Set<number> {
  const perFloor = (plan.block.units ?? 80) / Math.max(1, plan.storeys - 1);
  const slab = box.along / box.across > 1.7 || area(ring) < box.along * box.across * 4 * 0.6;
  // From the 1990s, lifts serve a few homes each and corridors turned inwards.
  if (perFloor < 5.5 || !slab || ((plan.block.year ?? 1980) > 1992 && perFloor < 14)) return new Set();
  const [ux, uz] = [box.ux, box.uz];
  const full = area(ring) / (4 * box.along * box.across) > 0.62;
  const tries: P[] = full ? [[-uz, ux], [uz, -ux]] : [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([p, q]): P => [(ux * p! - uz * q!) * 0.707, (uz * p! + ux * q!) * 0.707]);
  const scored = tries.map(([dx, dz], k) => {
    const chosen = sides.flatMap((s, i) => (s.nx * dx + s.nz * dz > (full ? 0.85 : 0.6) && s.length > 5 ? [i] : []));
    // A corridor runs straight, and the window side goes in and out.
    const long = chosen.reduce((t, i) => t + sides[i]!.length ** 1.5, 0);
    return { chosen, score: long * (1 + ((plan.seed >>> k) % 2) * 0.05) };
  }).sort((a, b) => b.score - a.score);
  return new Set(scored[0]!.chosen);
}

/** The blank end walls of a slab. */
const isGable = ({ box }: Work, s: Side): boolean => box.along / box.across > 1.5 && Math.abs(s.nx * box.ux + s.nz * box.uz) > 0.9 && s.length > 5;

/** A low wall with a front, a top and a back. */
function parapet({ site: { mesh } }: Work, a: P, b: P, bottom: number, top: number, paint: Paint): void {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (length < 0.05) return;
  const [ix, iz] = [((b[1] - a[1]) / length) * 0.12, (-(b[0] - a[0]) / length) * 0.12];
  const [c, d]: [P, P] = [[a[0] + ix, a[1] + iz], [b[0] + ix, b[1] + iz]];
  upright(mesh, a, b, bottom, top, paint);
  mesh.quad([a[0], top, a[1]], [b[0], top, b[1]], [d[0], top, d[1]], [c[0], top, c[1]], paint, [0, 0, 0.1, 0.1]);
  upright(mesh, d, c, bottom + 0.18, top, paint);
}

function roofTop(work: Work, y: number): void {
  const { site: { mesh }, ring, holes, box, wall, second, plan } = work;
  mesh.floor(ring, y, { facade: 'roof', colour: '#a9a79f', seed: wall.seed! }, holes);
  for (const s of sidesOf(ring)) parapet(work, s.a, s.b, y - 0.1, y + 0.9, wall);
  for (const h of holes) for (const s of sidesOf(h)) parapet(work, s.a, s.b, y - 0.1, y + 0.9, wall);
  if (area(ring) < 120) return;
  // Lift motor rooms and water tanks stand over the lifts.
  for (const [x, z] of cores(work)) {
    const [along, across] = [Math.min(8, box.along), Math.min(5.4, box.across * 1.2)];
    mesh.box(x, z, box.ux, box.uz, along, across, y, y + 3.1, wall);
    mesh.box(x, z, box.ux, box.uz, along + 0.5, across + 0.5, y + 3.1, y + 3.35, second, second, true);
    mesh.box(x, z, box.ux, box.uz, along * 0.62, across * 0.8, y + 3.35, y + 5.4, plain('#c9c6bc'));
    const year = plan.block.year ?? 1980;
    // Pitched hats were the fashion for a while.
    if (year >= 1986 && year <= 2003) mesh.pyramid(rectangle(x, z, box.ux, box.uz, along * 0.75, across * 0.85), y + 5.4, [x, y + 8.6, z], { facade: 'tiles', colour: '#9c4f36' });
  }
}

/** Colour and the block number on the end walls, as large as they are painted in life. */
function gables(work: Work, top: number, first: number): void {
  const { plan, sides, wall, site: { mesh } } = work;
  const ends = sides.filter((s) => isGable(work, s) && s.length > 6).sort((a, b) => b.length - a.length).slice(0, 4);
  const paint: Paint = { ...wall, accent: 'charcoal' };
  for (const s of ends) {
    const off = (t: number): P => {
      const p = lerp(s.a, s.b, t);
      return [p[0] + s.nx * 0.05, p[1] + s.nz * 0.05];
    };
    mesh.wall(off(0.06), off(0.24), first, top, work.second);
    const m = lerp(s.a, s.b, 0.62);
    const tall = Math.min(4.6, s.length * 0.42);
    lettering(mesh, plan.block.block, m[0], m[1], s, top - 1.6 - tall, tall, paint, s.length * 0.66);
  }
  if (ends.length) return;
  for (const s of [...sides].sort((a, b) => b.length - a.length).slice(0, 2)) {
    const m = lerp(s.a, s.b, 0.5);
    lettering(mesh, plan.block.block, m[0], m[1], s, top - 0.75, 1.5, paint, s.length);
  }
}

/** The block number and street over the way in, sized to be read from a bike. */
function nameBeam({ plan, sides, second, site, base }: Work): void {
  const words = `BLK ${plan.block.block}${plan.block.street ? ` ${plan.block.street}` : ''}`;
  for (const s of [...sides].sort((a, b) => b.length - a.length).slice(0, 4)) {
    if (s.length < 7) continue;
    const m = lerp(s.a, s.b, 0.5);
    lettering(site.details, words, m[0], m[1], s, base + CEILING + 0.05, 0.4, { ...second, accent: 'white' }, s.length - 1);
  }
}

const CLOTHES = ['#c9574a', '#4a78a8', '#d8d2c2', '#d9b04a', '#5b8f6a', '#8a6ba0', '#d98a9a', '#3d4a5c'];

/** Washing on poles and air-conditioners. There are hundreds, so each is only the faces that can be seen. */
function windowLife({ plan, site: { details }, wall }: Work, s: Side, first: number, floors: number, seed: number): void {
  const [ux, uz] = [s.nz, -s.nx];
  const at = ([x, z]: P, side: number, out: number, y: number): V3 => [x + ux * side + s.nx * out, y, z + uz * side + s.nz * out];
  const flat: [number, number, number, number] = [0, 0, 0.1, 0.1];
  const bays = Math.max(1, Math.floor(s.length / 3.6));
  const ledges = (plan.block.year ?? 1980) >= 1995;
  const bamboo = plain('#b59a63');
  for (let f = 0; f < floors; f++) {
    const y = first + f * STOREY;
    for (let k = 0; k < bays; k++) {
      const h = hash(`${seed}/${f}/${k}`);
      const p = lerp(s.a, s.b, (k + 0.74) / bays);
      if (h % 11 === 0) {
        const up = y + 1;
        details.quad(at(p, -0.03, 0, up), at(p, -0.03, 2.3, up), at(p, 0.03, 2.3, up + 0.05), at(p, 0.03, 0, up + 0.05), bamboo, flat);
        details.quad(at(p, -0.03, 2.3, up), at(p, -0.03, 0, up), at(p, 0.03, 0, up + 0.05), at(p, 0.03, 2.3, up + 0.05), bamboo, flat);
        for (let i = 0; i < 4; i++) {
          const colour = plain(pick(CLOTHES, h >>> (4 + i * 3)));
          const [o, drop] = [0.35 + i * 0.49, 0.5 + ((h >>> (6 + i * 2)) % 5) * 0.12];
          details.quad(at(p, 0, o, up - drop), at(p, 0, o + 0.42, up - drop), at(p, 0, o + 0.42, up), at(p, 0, o, up), colour, flat);
          details.quad(at(p, 0, o + 0.42, up - drop), at(p, 0, o, up - drop), at(p, 0, o, up), at(p, 0, o + 0.42, up), colour, flat);
        }
      } else if (ledges ? k % 2 === 0 : h % 4 === 1) {
        // Newer blocks have a ledge for the unit, older ones a bracket on the wall.
        const [w, d, low, tall]: [number, number, number, number] = ledges ? [1.1, 0.85, 0, 0.75] : [0.42, 0.42, 0.12, 0.58];
        const unit: Paint = ledges ? { ...wall, facade: 'metal', colour: '#a9acab' } : { facade: 'metal', colour: '#c9c7be' };
        const [b, t] = [y + low, y + low + tall];
        details.quad(at(p, -w, d, b), at(p, w, d, b), at(p, w, d, t), at(p, -w, d, t), unit, [0, 0, w * 0.7, 0.3]);
        details.quad(at(p, w, d, b), at(p, w, 0, b), at(p, w, 0, t), at(p, w, d, t), unit, flat);
        details.quad(at(p, -w, 0, b), at(p, -w, d, b), at(p, -w, d, t), at(p, -w, 0, t), unit, flat);
        details.quad(at(p, -w, 0, b), at(p, w, 0, b), at(p, w, d, b), at(p, -w, d, b), CONCRETE, flat);
        details.quad(at(p, -w, d, t), at(p, w, d, t), at(p, w, 0, t), at(p, -w, 0, t), unit, flat);
      }
    }
  }
}

/** Potted plants and shoe racks along the corridors. */
function corridorLife({ plan, sides, site: { details } }: Work, corridors: Set<number>, inner: Ring, first: number, floors: number): void {
  for (const i of corridors) {
    const s = sides[i]!;
    const [a, b] = [inner[i]!, inner[(i + 1) % inner.length]!];
    const n = Math.floor(s.length / 3.5);
    for (let f = 0; f < Math.min(floors, 9); f++) {
      for (let k = 0; k < n; k++) {
        const h = hash(`${plan.seed}/${i}/${f}/${k}`);
        if (h % 5 > 1) continue;
        const [x, z] = lerp(s.a, s.b, (k + 0.5) / n);
        const y = first + f * STOREY + PARAPET;
        // Pots stand on the parapet or just inside it, and lean over.
        details.box(x - s.nx * 0.3, z - s.nz * 0.3, s.nz, -s.nx, 0.7 + (h % 7) * 0.12, 0.34, y - 0.2, y + 0.25 + ((h >>> 5) % 5) * 0.09, { facade: 'planting', colour: '#4f7a3c', accent: 'planting' });
      }
      // A light by the lift on each floor.
      const [x, z] = lerp(a, b, 0.5);
      details.box(x + s.nx * 0.1, z + s.nz * 0.1, s.nz, -s.nx, 1.2, 0.12, first + (f + 1) * STOREY - 0.34, first + (f + 1) * STOREY - 0.24, plain('#dedbd1'));
    }
  }
}

// ---------------------------------------------------------------- the ground floor

/** Where the lifts are: one core in a short block, more in a long one. Never outside the walls. */
const coresOf = new WeakMap<Work, P[]>();
function cores(work: Work): P[] {
  const known = coresOf.get(work);
  if (known) return known;
  const { ring, box, inside } = work;
  const long = box.along * 2;
  const n = area(ring) < 1300 && long < 62 ? 1 : Math.min(4, Math.max(2, Math.round(long / 45)));
  const [along, across] = [Math.min(4, box.along * 0.6), Math.min(2.4, box.across * 0.45)];
  const spots: P[] = [];
  for (let i = -20; i <= 20; i++) {
    for (let j = -8; j <= 8; j++) {
      const [u, v] = [(i / 20) * box.along, (j / 8) * box.across];
      const [x, z] = [box.cx + box.ux * u - box.uz * v, box.cz + box.uz * u + box.ux * v];
      if (inside(x, z) && fits(inside, x, z, box.ux, box.uz, along + 0.4, across + 0.4)) spots.push([x, z]);
    }
  }
  const out: P[] = [];
  for (let k = 0; k < n && spots.length; k++) {
    const u = ((k + 0.5) / n) * 2 - 1;
    const want: P = [box.cx + box.ux * u * box.along, box.cz + box.uz * u * box.along];
    const best = spots.reduce((p, q) => (Math.hypot(q[0] - want[0], q[1] - want[1]) < Math.hypot(p[0] - want[0], p[1] - want[1]) ? q : p));
    if (!out.some((o) => Math.hypot(o[0] - best[0], o[1] - best[1]) < 14)) out.push(best);
  }
  coresOf.set(work, out);
  return out;
}

const PILLAR = { along: 0.3, across: 0.9 };

/** The open ground floor: pillars, lifts, a room or two, and tables to sit at. All of it can be ridden through. */
function voidDeck(work: Work, bottom: number): void {
  const { plan, site, box, base, wall, second, accent, inside } = work;
  const { mesh, details } = site;
  const { ux, uz } = box;
  const at = (u: number, v: number): P => [box.cx + ux * u - uz * v, box.cz + uz * u + ux * v];
  const level = plan.on ? base : bottom;
  // Off the edge of a podium the pillars go on down to the ground.
  const onPodium = (x: number, z: number): boolean => !plan.on || contained(plan.on.ring, plan.on.holes, x - site.dx, z - site.dz);
  const foot = (x: number, z: number): number => (onPodium(x, z) ? level : site.city.groundAt(x - site.dx, z - site.dz));
  const clear = (x: number, z: number, room: number): boolean => (plan.on !== undefined && onPodium(x, z)) || streetClear(site, x, z, room);
  const taken: { x: number; z: number; along: number; across: number }[] = [];
  const free = (x: number, z: number, room: number): boolean => !taken.some((t) => {
    const [dx, dz] = [x - t.x, z - t.z];
    return Math.abs(dx * ux + dz * uz) < t.along + room && Math.abs(-dx * uz + dz * ux) < t.across + room;
  });

  const lifts = cores(work);
  const core = { along: Math.min(4, box.along * 0.6), across: Math.min(2.4, box.across * 0.45) };
  for (const [x, z] of lifts) {
    const walls = rectangle(x, z, ux, uz, core.along, core.across);
    const from = foot(x, z);
    sidesOf(walls).forEach((s) => {
      const wide = s.length > core.across * 2 + 0.1;
      mesh.wall(s.a, s.b, from, level + CEILING, { ...wall, facade: wide ? 'lift-lobby' : 'plain', accent });
      if (!wide) lettering(details, plan.block.block, ...lerp(s.a, s.b, 0.5), s, level + 1.7, 0.9, { ...wall, accent }, s.length * 0.8);
    });
    taken.push({ x, z, ...core });
    // Letterboxes stand beside the lifts.
    const [lx, lz] = [x + ux * (core.along + 1.9), z + uz * (core.along + 1.9)];
    if (fits(inside, lx, lz, ux, uz, 1.4, 0.4) && clear(lx, lz, 1.2) && onPodium(lx, lz)) {
      const steel = plain('#a7aaa9');
      mesh.box(lx, lz, ux, uz, 2.4, 0.4, level + 0.35, level + 1.55, { ...steel, facade: 'letterboxes', accent: 'aluminium' }, steel, true);
      mesh.box(lx, lz, ux, uz, 2.2, 0.25, level, level + 0.35, DARK);
      taken.push({ x: lx, z: lz, along: 1.2, across: 0.3 });
    }
  }

  // A residents' room or a childcare centre fills part of the deck where HDB's data lists one.
  if (plan.block.uses?.includes('miscellaneous') && box.along > 14) {
    const half = Math.min(8, box.along * 0.26);
    const deep = Math.max(2.2, box.across - 1.6);
    const end = plan.seed % 2 ? 1 : -1;
    search: for (const k of [1, 0.75, 0.55]) {
      for (let u = box.along - half * k - 1; u > 0; u -= 1.5) {
        const [x, z] = at(u * end, 0);
        const [along, across] = [half * k, deep * k];
        const room = rectangle(x, z, ux, uz, along, across);
        if (!fits((p, q) => inside(p, q) && onPodium(p, q), x, z, ux, uz, along, across) || !free(x, z, along + 1.8) || !room.every(([p, q]) => clear(p, q, 0.8)) || !clear(x, z, 3)) continue;
        for (const s of sidesOf(room)) {
          mesh.wall(s.a, s.b, level, level + 1, second);
          mesh.wall(s.a, s.b, level + 1, level + CEILING, { ...wall, facade: s.length > 5 ? 'ribbon' : 'plain' }, { storeys: 1 });
        }
        taken.push({ x, z, along, across });
        break search;
      }
    }
  }

  // Pillars in rows, blade-shaped, as wide as the walls they hold up.
  const rows = Math.max(2, Math.round((box.across * 2) / 6) + 1);
  const bays = Math.max(1, Math.round((box.along * 2) / 6.6));
  for (let i = 0; i <= bays; i++) {
    for (let j = 0; j < rows; j++) {
      const u = (i / bays - 0.5) * 2 * (box.along - 0.5);
      const v = (j / (rows - 1) - 0.5) * 2 * (box.across - 0.9);
      const [x, z] = at(u, v);
      if (!fits(inside, x, z, ux, uz, 0.25, 0.55) || !free(x, z, 0.8) || !clear(x, z, 0.9)) continue;
      const post = rectangle(x, z, ux, uz, PILLAR.along / 2, PILLAR.across / 2);
      const from = foot(x, z);
      mesh.walls(post, from, level + CEILING, wall);
      details.walls(rectangle(x, z, ux, uz, PILLAR.along / 2 + 0.03, PILLAR.across / 2 + 0.03), from, from + 1.2, second);
    }
  }
  if (!plan.on) mesh.floor(work.ring, level + 0.03, { facade: 'roof', colour: '#bdb9ae', seed: wall.seed! }, work.holes);

  // Tables with a chessboard, and benches between the pillars.
  let tables = 0;
  for (let k = 0; k < 40 && tables < Math.min(5, box.along / 7); k++) {
    const h = hash(`${plan.seed}/table${k}`);
    const [x, z] = at((((h % 997) / 997) * 2 - 1) * (box.along - 3), ((((h >>> 10) % 97) / 97) * 2 - 1) * Math.max(0, box.across - 2.4));
    if (!fits((p, q) => inside(p, q) && onPodium(p, q), x, z, ux, uz, 1.2, 1.2) || !free(x, z, 1.8) || !clear(x, z, 2)) continue;
    if (tables % 3 === 2) bench(site, x, z, ux, uz, level);
    else table(site, x, z, level, h);
    taken.push({ x, z, along: 1.2, across: 1.2 });
    tables++;
  }
  for (let i = 0; i < bays; i += 2) {
    const [x, z] = at(((i + 0.5) / bays - 0.5) * 2 * (box.along - 0.5), 0);
    if (inside(x, z)) details.box(x, z, ux, uz, 1.3, 0.16, level + CEILING - 0.1, level + CEILING - 0.02, plain('#dedbd1'), plain('#dedbd1'), true);
  }
}

function table({ mesh, details }: Site, x: number, z: number, y: number, h: number): void {
  const terrazzo = plain('#a9a498');
  mesh.prism(circle(x, z, 0.16, 5), y, y + 0.68, CONCRETE);
  mesh.prism(circle(x, z, 0.5, 8), y + 0.68, y + 0.76, terrazzo, terrazzo, true);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + (h % 10) / 7;
    mesh.prism(circle(x + Math.cos(a) * 0.92, z + Math.sin(a) * 0.92, 0.19, 6), y, y + 0.46, terrazzo);
  }
  for (let i = 0; i < 16; i++) {
    if ((i + Math.floor(i / 4)) % 2) continue;
    const [p, q] = [x - 0.24 + (i % 4) * 0.12, z - 0.24 + Math.floor(i / 4) * 0.12];
    details.floor([[p, q], [p, q + 0.12], [p + 0.12, q + 0.12], [p + 0.12, q]], y + 0.765, DARK);
  }
}

function bench({ mesh }: Site, x: number, z: number, ux: number, uz: number, y: number): void {
  for (const u of [-0.6, 0.6]) mesh.box(x + ux * u, z + uz * u, ux, uz, 0.14, 0.4, y, y + 0.4, CONCRETE);
  mesh.box(x, z, ux, uz, 1.7, 0.45, y + 0.4, y + 0.48, plain('#8a6a4c'), plain('#8a6a4c'), true);
}

/** Before void decks, people lived on the ground floor too. */
function groundHomes(work: Work): void {
  const { site: { mesh }, ring, holes, sides, wall, base } = work;
  const around = lined(work, ring, holes, base, base + CEILING, wall);
  for (const s of sides) around(s.a, s.b, base, base + CEILING, (p, q, low, high) => mesh.wall(p, q, low, high, { ...wall, facade: s.length > 4 ? 'hdb-corridor' : 'plain' }));
}

const BOARDS = ['#7c2f28', '#2f5d50', '#2c4a6b', '#9a6a24', '#5b3a57', '#1f5a66', '#8a4326'];

/** Shops behind a covered walkway, with a coffee shop at one corner. */
function shops(work: Work): void {
  const { plan, site, sides, holes, base, wall, second } = work;
  const { mesh, details } = site;
  const beside = (s: Side, out: number): P => [(s.a[0] + s.b[0]) / 2 + s.nx * out, (s.a[1] + s.b[1]) / 2 + s.nz * out];
  const front = new Set(sides.flatMap((s, i) => (s.length > 2.6 && !solidAt(site, plan, ...beside(s, 1)) ? [i] : [])));
  const inner = recess(sides, front, ARCADE);
  const top = base + CEILING;
  const paint: Paint = { ...wall, facade: 'shopfront', accent: pick(['green', 'blue', 'charcoal', 'timber', 'turquoise'] as const, plan.seed >>> 7) };
  const cafe = [...front].sort((a, b) => sides[b]!.length - sides[a]!.length)[plan.seed % Math.min(2, front.size || 1)];
  mesh.floor(work.ring, base + 0.03, { facade: 'roof', colour: '#b5aa9a', seed: wall.seed! }, holes);
  const around = lined(work, inner, holes, base, top, wall);
  sides.forEach((s, i) => {
    const [a, b] = [inner[i]!, inner[(i + 1) % inner.length]!];
    // The backs have kitchens and stores.
    around(a, b, base, top, (p, q, low, high) => mesh.wall(p, q, low, high, front.has(i) ? paint : s.length > 2.6 ? { ...wall, facade: 'hdb-windows' } : wall));
    if (!front.has(i)) return;
    const n = Math.max(1, Math.round(s.length / 5.4));
    for (let k = 0; k <= n; k++) {
      const p = lerp(s.a, s.b, Math.min(1 - 0.3 / s.length, Math.max(0.3 / s.length, k / n)));
      const [x, z]: P = [p[0] - s.nx * 0.3, p[1] - s.nz * 0.3];
      if (!streetClear(site, x, z, 0.8)) continue;
      mesh.walls(rectangle(x, z, s.nz, -s.nx, 0.25, 0.25), base, top, wall);
      details.walls(rectangle(x, z, s.nz, -s.nx, 0.28, 0.28), base, base + 1.2, second);
    }
    // Real shops stand just in front of the pattern, which is what shows from far away.
    const m = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 5.6));
    const cafeUnits = i === cafe ? Math.min(2, m) : 0;
    const unit = (from: number, to: number, named?: string): void => {
      const [p, q] = [lerp(a, b, from / m), lerp(a, b, to / m)];
      const room = lerp(p, q, 0.5);
      if (![0.05, 0.3, 0.5, 0.7, 0.95].every((t) => streetClear(site, ...lerp(p, q, t), 0.6))) return;
      shop(site, {
        key: `${plan.seed}/${i}/${from}`, a: p, b: q, floor: base + 0.03, head: top - 0.75, quarter: 'heartland', wall: wall.colour,
        street: { a: lerp(s.a, s.b, from / m), b: lerp(s.a, s.b, to / m) }, ...(named ? { shop: named } : {}),
      });
      if (named) coffeeShop(work, s, ...room, hash(`${plan.seed}/${i}/cafe`));
    };
    if (cafeUnits) unit(0, cafeUnits, 'coffee-shop');
    for (let k = cafeUnits; k < m; k++) unit(k, k + 1);
  });
  for (const h of holes) for (const s of sidesOf(h)) around(s.a, s.b, base, top, (p, q, low, high) => mesh.wall(p, q, low, high, wall));
}

/** A name board flat on a wall. */
function board({ details }: Site, x: number, z: number, s: Side, y: number, half: number, colour: string, name: number): void {
  const at = (d: number, h: number): V3 => [x + s.nz * d + s.nx * 0.09, h, z - s.nx * d + s.nz * 0.09];
  details.sign(at(-half, y), at(half, y), at(half, y + 0.66), at(-half, y + 0.66), colour, name);
}

/** Round tables and plastic stools set out from the walkway, under an awning. */
function coffeeShop({ site, base, inside }: Work, s: Side, x: number, z: number, h: number): void {
  const { mesh, details } = site;
  const stools = ['#b5483a', '#2f6f8f', '#d3a13a', '#4f8a5b'];
  for (const side of [-1.4, 1.4]) {
    const [cx, cz] = [x + s.nx * (ARCADE + 1.7) + s.nz * side, z + s.nz * (ARCADE + 1.7) - s.nx * side];
    if (inside(cx, cz) || !streetClear(site, cx, cz, 1.3) || site.city.over(cx - site.dx, cz - site.dz).length) continue;
    const y = site.city.groundAt(cx - site.dx, cz - site.dz);
    if (Math.abs(y - base) > 0.6) continue;
    const marble = plain('#d6d3ca');
    mesh.prism(circle(cx, cz, 0.07, 5), y, y + 0.7, DARK);
    mesh.prism(circle(cx, cz, 0.52, 9), y + 0.7, y + 0.75, marble, marble, true);
    for (let i = 0; i < 4; i++) {
      const a = i * 1.57 + (h % 7);
      mesh.prism(circle(cx + Math.cos(a) * 0.9, cz + Math.sin(a) * 0.9, 0.17, 6), y, y + 0.45, plain(pick(stools, h + (side > 0 ? 1 : 0))));
    }
    details.prism(circle(cx + 0.15, cz + 0.1, 0.045, 5), y + 0.75, y + 0.87, plain('#dcd5c4'));
  }
  const p = (side: number, out: number, y: number): V3 => [x + s.nx * (ARCADE + out) + s.nz * side, y, z + s.nz * (ARCADE + out) - s.nx * side];
  for (let i = 0; i < 6; i++) {
    const [l, r] = [-2.6 + i * 0.867, -2.6 + (i + 1) * 0.867];
    const cloth = plain(i % 2 ? '#dcd8cc' : '#a8483c');
    details.quad(p(l, 2.6, base + 2.6), p(r, 2.6, base + 2.6), p(r, 0.02, base + 3.3), p(l, 0.02, base + 3.3), cloth, [0, 0, 0.1, 0.1]);
    details.quad(p(r, 2.6, base + 2.59), p(l, 2.6, base + 2.59), p(l, 0.02, base + 3.29), p(r, 0.02, base + 3.29), cloth, [0, 0, 0.1, 0.1]);
  }
}

/** Whether another building stands against this one at a point in tile metres. */
const solidAt = (site: Site, plan: Plan, x: number, z: number): boolean =>
  site.city.over(x - site.dx, z - site.dz).length > 0 || neighbours(plan, x - site.dx, z - site.dz);
let neighbours: (plan: Plan, x: number, z: number) => boolean = () => false;
/** Tells the drawing code how to find the other HDB blocks. */
export const setNeighbours = (find: typeof neighbours): void => void (neighbours = find);

// ---------------------------------------------------------------- podiums, markets, car parks

function podium(work: Work): void {
  const { plan, site, ring, holes, sides, base, wall, second } = work;
  const { mesh } = site;
  const { top } = levels(plan, base);
  const first = base + SHOP_STOREY;
  if (plan.kind === 'market' || (plan.ground === 'open' && plan.kind === 'shops')) stalls(work);
  else shops(work);
  const around = walkways(work, top);
  for (const s of sides) around(s.a, s.b, base + CEILING, first, (p, q, low, high) => mesh.wall(p, q, low, high, second));
  mesh.floor(ring, base + CEILING, plain('#cfcbc0'), holes, true);
  const words = plan.block.uses?.includes('market_hawker') ? 'MARKET AND FOOD CENTRE' : `BLK ${plan.block.block}${plan.block.street ? ` ${plan.block.street}` : ''}`;
  for (const s of [...sides].sort((a, b) => b.length - a.length).slice(0, 4)) {
    if (s.length > 9) lettering(site.details, words, ...lerp(s.a, s.b, 0.5), s, base + CEILING + 0.06, 0.48, { ...second, accent: 'white' }, s.length - 1);
  }

  const open = plan.kind === 'carpark' || plan.block.uses?.includes('multistorey_carpark');
  // Upper floors are walkways too: a parapet all round, and the wall behind in shade.
  const chosen = new Set(sides.flatMap((s, i) => (s.length > 1.5 ? [i] : [])));
  const inner = recess(sides, chosen, open ? 0.9 : 2);
  if (plan.storeys > 1) {
    sides.forEach((s, i) => {
      const [a, b] = [inner[i]!, inner[(i + 1) % inner.length]!];
      const upper: Paint = open && plan.kind === 'carpark' ? { ...DARK, facade: 'carpark', colour: '#8f8c84' } : { ...wall, facade: 'shopfront' };
      around(a, b, first, top, (p, q, low, high) => {
        const storeys = Math.round((high - low) / SHOP_STOREY);
        mesh.wall(p, q, low, high, storeys && (chosen.has(i) || s.length > 2.6) ? upper : wall, { storeys: Math.max(1, storeys) });
      });
      if (!chosen.has(i)) return;
      for (let f = 1; f < plan.storeys; f++) {
        const y = base + f * SHOP_STOREY;
        around(s.a, s.b, y - 0.3, y + 1.1, (p, q, low, high) => parapet(work, p, q, low, high, f % 2 ? wall : second));
        if (f > 1) mesh.quad(...([s.a, s.b, b, a].map(([x, z]): V3 => [x, y - 0.3, z]).reverse() as [V3, V3, V3, V3]), CONCRETE, [0, 0, 0.1, 0.1]);
        const n = sides.length;
        if (!chosen.has((i + n - 1) % n)) parapet(work, a, s.a, y - 0.3, y + 1.1, wall);
        if (!chosen.has((i + 1) % n)) parapet(work, s.b, b, y - 0.3, y + 1.1, wall);
      }
      // Fins carry the floors, and break up the long walkways.
      const m = Math.round(s.length / 7.2);
      for (let k = 1; k < m; k++) {
        const [x, z] = lerp(s.a, s.b, k / m);
        mesh.walls(rectangle(x - s.nx * 0.28, z - s.nz * 0.28, s.nx, s.nz, 0.3, 0.14), first, top, wall);
      }
      const eaves: Ring = [s.a, s.b, b, a];
      mesh.quad(...(eaves.map(([x, z]): V3 => [x, top - 0.3, z]).reverse() as [V3, V3, V3, V3]), CONCRETE, [0, 0, 0.1, 0.1]);
    });
  }
  for (const h of holes) mesh.walls(h, base + CEILING, top, { ...wall, facade: 'strata' });
  mesh.floor(ring, top, { facade: 'roof', colour: '#b0a99b', seed: wall.seed! }, holes);
  for (const s of [...sides, ...holes.flatMap(sidesOf)]) parapet(work, s.a, s.b, top - 0.3, top + 1.1, wall);
  if (plan.kind === 'shops' && area(ring) > 1500) roofGarden(work, top);
}

/** The deck on top of a podium, where the homes have their open space. */
function roofGarden({ plan, site, box, inside }: Work, y: number): void {
  for (let k = 0; k < Math.min(26, area(plan.ring) / 260); k++) {
    const h = hash(`${plan.seed}/bed${k}`);
    const [u, v] = [(((h % 991) / 991) * 2 - 1) * box.along, ((((h >>> 11) % 499) / 499) * 2 - 1) * box.across];
    const [x, z] = [box.cx + box.ux * u - box.uz * v, box.cz + box.uz * u + box.ux * v];
    if (!fits(inside, x, z, box.ux, box.uz, 3.6, 2) || neighbours(plan, x - site.dx, z - site.dz)) continue;
    site.mesh.box(x, z, box.ux, box.uz, 6, 2.2, y, y + 0.6, CONCRETE, { facade: 'planting', colour: '#4f7a3c', accent: 'planting' });
    for (const d of [-2, -0.7, 0.9, 2.1]) {
      const tall = 1.1 + ((h >>> (d > 0 ? 3 : 6)) % 6) * 0.25;
      site.mesh.pyramid(circle(x + box.ux * d, z + box.uz * d, 0.85, 5), y + 0.5, [x + box.ux * d, y + 0.5 + tall, z + box.uz * d], { facade: 'planting', colour: '#557f41', accent: 'planting' });
    }
  }
}

/** A market hall: open sides, pillars, and rows of stalls with aisles wide enough to ride down. */
function stalls(work: Work): void {
  const { plan, site, box, base, wall, inside } = work;
  const { mesh, details } = site;
  const { ux, uz } = box;
  mesh.floor(work.ring, base + 0.03, { facade: 'roof', colour: '#aaa59a', seed: wall.seed! }, work.holes);
  const lanes = Math.max(1, Math.floor((box.across * 2 - 5) / 7.6));
  const bays = Math.max(1, Math.floor((box.along * 2 - 5) / 6));
  for (let j = 0; j < lanes; j++) {
    for (let i = 0; i < bays; i++) {
      // A cross aisle every fourth stall.
      if (i % 4 === 3) continue;
      const [u, v] = [((i + 0.5) / bays - 0.5) * (box.along * 2 - 5), ((j + 0.5) / lanes - 0.5) * (box.across * 2 - 5)];
      const [x, z] = [box.cx + ux * u - uz * v, box.cz + uz * u + ux * v];
      const long = (box.along * 2 - 5) / bays;
      if (!fits(inside, x, z, ux, uz, long / 2 + 1, 2.6) || ![-2, 0, 2].every((d) => streetClear(site, x + ux * d, z + uz * d, 2.4))) continue;
      const h = hash(`${plan.seed}/stall${i}/${j}`);
      for (const s of sidesOf(rectangle(x, z, ux, uz, long / 2, 1.5))) {
        mesh.wall(s.a, s.b, base, base + 2.5, { ...wall, facade: s.length > 3.5 ? 'shopfront' : 'plain', accent: 'aluminium' });
        if (s.length > 3.5) board(site, ...lerp(s.a, s.b, 0.5), s, base + 2.5, long / 2 - 0.1, pick(BOARDS, h), h % 32);
      }
      mesh.floor(rectangle(x, z, ux, uz, long / 2, 1.5), base + 2.5, CONCRETE);
      details.box(x - uz * 3.2, z + ux * 3.2, ux, uz, 1.3, 0.16, base + CEILING - 0.1, base + CEILING - 0.02, plain('#dedbd1'), plain('#dedbd1'), true);
    }
  }
  for (const s of work.sides) {
    const n = Math.max(1, Math.round(s.length / 6));
    for (let k = 0; k < n; k++) {
      const p = lerp(s.a, s.b, (k + 0.5) / n);
      const [x, z]: P = [p[0] - s.nx * 0.4, p[1] - s.nz * 0.4];
      if (s.length > 3 && streetClear(site, x, z, 0.9)) mesh.walls(rectangle(x, z, s.nz, -s.nx, 0.25, 0.25), base, base + CEILING, wall);
    }
  }
}

/** The covered shelter that estates hold weddings and wakes in. */
function pavilion({ site, ring, box, base, second }: Work): void {
  const { mesh } = site;
  const { ux, uz } = box;
  const tiles: Paint = { facade: 'tiles', colour: '#9c4f36' };
  const n = Math.max(1, Math.round((box.along * 2) / 5));
  mesh.floor(ring, base + 0.03, { facade: 'roof', colour: '#bdb9ae' });
  for (let i = 0; i <= n; i++) {
    for (const v of [-1, 1]) {
      const [u, w] = [(i / n - 0.5) * 2 * (box.along - 0.4), v * (box.across - 0.4)];
      const [x, z] = [box.cx + ux * u - uz * w, box.cz + uz * u + ux * w];
      if (streetClear(site, x, z, 0.8)) mesh.walls(rectangle(x, z, ux, uz, 0.17, 0.17), base, base + 3.4, second);
    }
  }
  const eaves = rectangle(box.cx, box.cz, ux, uz, box.along + 0.6, box.across + 0.6);
  mesh.floor(eaves, base + 3.4, plain('#d4d1c7'), [], true);
  mesh.walls(eaves, base + 3.4, base + 3.65, second);
  mesh.pyramid(eaves, base + 3.65, [box.cx, base + 3.65 + Math.min(3, box.across * 0.55), box.cz], tiles);
}
