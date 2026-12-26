/** The flats of 1937 and 1938: streamlined fronts, rounded corners, and stairs in the yards behind. */
import { MURALS } from '../../src/modules/murals/list.ts';
import { Place } from '../buildings/chinese.ts';
import type { Street } from '../buildings/city.ts';
import { passages, streetsThrough, type Edge, type Site } from '../buildings/generic.ts';
import { hash, pick } from '../buildings/look.ts';
import type { Paint } from '../buildings/mesh.ts';
import { Face } from '../buildings/relief.ts';
import { small } from '../hawker/small.ts';
import { contains, tidy, type P, type Ring } from '../buildings/shape.ts';
import { bicycles, pot } from '../hdb/deck.ts';
import { hanging, recess, sidesOf, streetClear } from '../hdb/kit.ts';
import { shop } from '../shopfronts/kit.ts';
import type { Flat } from './blocks.ts';
import { Line } from './line.ts';
import { BAY, BRICK, CEILING, FOOT, FIN, FRAME, GRILLE, LAMP, MAROON, TRIM, PALE_FRAME, ROOF, WHITE, glass, plain } from './paint.ts';
import { DOORS, airCon, awning, diamond, laundry, near, pane, planter, shutter, window } from './parts.ts';
import { shapeOf, type Shape, type Wall, type Yard } from './shape.ts';
import { shelter, spiral, zigzag } from './stairs.ts';

/** Floor to floor, with a covered walk in front at the ground. */
export const GROUND = 3.7;
export const FLOOR = 3.2;
/** Underside of the beam over the covered walk. */
const HEAD = 3.05;
const WALK = 2.4;
const LOW = 2.95;

interface Job {
  flat: Flat;
  site: Site;
  shape: Shape;
  /** Level of the floor. */
  y: number;
  /** Where the roof is. */
  top: number;
  floors: number[];
  seed: number;
  brick: 'none' | 'one' | 'all';
}

/** Blocks with balustrades of bare brick: 78 on every floor, and some others on one. */
const BRICKED = new Set(['82', '81', '64', '57', '72']);

export function prewar(flat: Flat, site: Site, others: Flat[] = [], court: Ring | null = null): void {
  const shape = shapeOf(flat, others, court);
  const ground = Math.min(...flat.ring.map(([x, z]) => site.city.groundAt(x - site.dx, z - site.dz)));
  const y = ground + 0.13;
  const floors = Array.from({ length: flat.storeys - 1 }, (_, i) => y + GROUND + i * FLOOR);
  const job: Job = { flat, site, shape, y, top: y + GROUND + (flat.storeys - 1) * FLOOR, floors, seed: hash(`${flat.number}/${flat.street}`), brick: flat.number === '78' ? 'all' : BRICKED.has(flat.number) ? 'one' : 'none' };
  shape.walls.forEach((wall, i) => {
    if (wall.kind === 'party') return;
    if (wall.kind === 'ribbon') ribbon(job, wall, i);
    else if (wall.kind === 'punched') punched(job, wall, i);
    else if (wall.kind === 'corner') corner(job, wall);
    else if (wall.kind === 'nook') wall.line.flat(site.mesh, 0, wall.line.length, y + GROUND - 0.65, job.top, 0, BAY);
    else rear(job, wall, i);
    crown(job, wall);
  });
  roof(job);
  groundFloor(job, court !== null);
  if (court) for (const wall of shape.walls) if (wall.kind === 'rear') courtStairs(job, wall);
  if (shape.yard) yard(job, shape.yard);
}

const isFront = ({ kind }: Wall): boolean => kind === 'ribbon' || kind === 'punched' || kind === 'corner' || kind === 'nook';

/** The low wall along the edge of the roof, with its maroon hood. */
function crown({ site: { mesh, details }, top }: Job, { kind, line }: Wall): void {
  const up = kind === 'corner' ? 0.95 : 0.55;
  line.flat(mesh, 0, line.length, top, top + up, 0, kind === 'corner' || kind === 'nook' ? BAY : WHITE);
  const [out, tall] = isFront({ kind } as Wall) ? [0.2, 0.42] : [0.1, 0.16];
  line.band(mesh, 0, line.length, top + up, top + up + tall, -0.25, out, MAROON);
  line.flat(details, 0, line.length, top + up - 0.08, top + up, 0.05, TRIM);
}

/** A thin ledge that runs along a front over its windows. */
const ledge = ({ site: { mesh } }: Job, line: Line, y: number, from = 0, to = line.length): void =>
  line.band(mesh, from, to, y, y + 0.13, 0, 0.48, TRIM);

/** Separate windows, three to a room, under long ledges. */
function punched(job: Job, wall: Wall, i: number): void {
  const { site: { mesh, details }, floors, flat, seed } = job;
  const { line, from, to } = wall;
  const [a, b] = [line.at(from, 0), line.at(to, 0)].map(([x, , z]): P => [x, z]) as [P, P];
  const f = new Face(mesh, a, b);
  const close = f.on(details);
  const bays = Math.max(1, Math.round(f.length / 4.3));
  const bay = f.length / bays;
  const wide = Math.min(2.15, bay * 0.7);
  const third = wide / 3;
  floors.forEach((y0, k) => {
    const [low, high, y1] = [y0 + 1, y0 + 2.4, y0 + FLOOR];
    const bottom = k ? y0 : y0 - 0.65;
    line.flat(mesh, 0, from, bottom, y1, 0, WHITE);
    line.flat(mesh, to, line.length, bottom, y1, 0, WHITE);
    f.storey(bottom, y1, { bays, wide, low, high, deep: 0.2, wall: WHITE, glass: glass(seed + i + k), panes: [3, 1] });
    ledge(job, line, high + 0.12);
    for (let n = 0; n < bays; n++) {
      const u = (n + 0.5) * bay - wide / 2;
      const h = hash(`${seed}/${i}/${k}/${n}`);
      for (const s of [1, 2]) f.flat(u + s * third - 0.12, u + s * third + 0.12, low, high, -0.01, WHITE);
      for (const s of [0, 1, 2]) {
        const [l, r] = [u + s * third + (s ? 0.12 : 0), u + (s + 1) * third - (s < 2 ? 0.12 : 0)];
        // A bar across, the vent over the ledge, and the shutters of a few that stand open.
        close.flat(l, r, y0 + 1.92, y0 + 1.97, -0.16, FRAME);
        close.flat(l + 0.02, r - 0.02, high + 0.27, high + 0.4, 0.03, TRIM);
        if ((h >>> (s * 3)) % 4 === 0) shutter(close, s === 2 ? r : l, s === 2 ? 1 : -1, low, high, h);
      }
      if (h % 3 === 0 && !(k === floors.length - 1 && n === 0)) airCon(close, u + wide + 0.5, y0 + 0.35);
      if (h % 7 === 2) laundry(close, u + wide / 2, low - 0.05, h);
    }
  });
  if (bays > 2) diamond(details, f, bay, floors.at(-1)! + 1.15, flat.number);
}

/** Where the stairs come to the front: a strip with three fins. */
const STAIR = 2.7;
function stairsIn(wall: Wall): number[] {
  if (!isFront(wall)) return [];
  const long = wall.to - wall.from;
  const n = long > 60 ? 3 : long > 34 ? 2 : long > 24 ? 1 : 0;
  return Array.from({ length: n }, (_, i) => wall.from + (long * (i + 0.5)) / n);
}

/** Windows from end to end between long white bands. Balconies once, closed in over the years. */
function ribbon(job: Job, wall: Wall, i: number): void {
  const { site, floors, seed, brick } = job;
  const { mesh, details } = site;
  const { line } = wall;
  const [from, to] = [Math.max(wall.from, 0.35), Math.min(wall.to, line.length - 0.35)];
  const stairs = stairsIn(wall);
  const cuts = [from, ...stairs.flatMap((u) => [u - STAIR / 2, u + STAIR / 2]), to];
  floors.forEach((y0, k) => {
    const [low, high, y1] = [y0 + 1.02, y0 + 2.5, y0 + FLOOR];
    const bottom = k ? y0 - 0.02 : y0 - 0.65;
    const skin = brick === 'all' || (brick === 'one' && k === 1) ? BRICK : WHITE;
    line.flat(mesh, 0, line.length, bottom, low, 0, skin);
    line.flat(mesh, 0, line.length, high, y1, 0, WHITE);
    line.flat(mesh, 0, from, low, high, 0, WHITE);
    line.flat(mesh, to, line.length, low, high, 0, WHITE);
    line.shelf(mesh, from, to, low, -0.3, 0, WHITE);
    line.shelf(mesh, from, to, high, -0.3, 0, WHITE, true);
    ledge(job, line, high + 0.08);
    for (let s = 0; s < cuts.length; s += 2) {
      const [a, b] = [cuts[s]!, cuts[s + 1]!];
      if (b - a < 0.6) continue;
      const bays = Math.max(1, Math.round((b - a) / 3.3));
      const bay = (b - a) / bays;
      for (let n = 0; n < bays; n++) {
        const h = hash(`${seed}/${i}/${k}/${s}/${n}`);
        const [l, r] = [a + n * bay, a + (n + 1) * bay];
        window(line, site, l, r, low, high, h);
        if (n) line.flat(mesh, l - 0.09, l + 0.09, low, high, -0.03, WHITE);
        if (h % 5 === 0) awning(details, line, l + 0.05, r - 0.05, high + 0.02, h);
        const f = new Face(details, ...([line.at(l, 0), line.at(r, 0)].map(([x, , z]): P => [x, z]) as [P, P]));
        if (h % 6 === 1) airCon(f, bay * 0.3, y0 + 0.2);
        if (h % 9 === 2) laundry(f, bay / 2, low, h);
        if (h % 7 === 3) small(site.goods, (goods) => planter(f.on(goods), bay * 0.2, bay * 0.75, low, h));
      }
    }
  });
  for (const u of stairs) stairBay(job, line, u);
}

/** The stair behind a front, with fins that run up past the roof and a hood over the door. */
function stairBay(job: Job, line: Line, u: number): void {
  const { site: { mesh, details }, y, top, floors } = job;
  const [x, , z] = line.at(u, 0);
  const [p, q] = [line.at(u - 0.5, 0), line.at(u + 0.5, 0)];
  const at = new Place(x, z, 0, q[0] - p[0], q[2] - p[2]);
  const [low, high] = [y + GROUND - 0.05, top + 1.25];
  at.box(mesh, 0, -0.05, STAIR, 0.6, low, high, BAY, BAY);
  at.box(mesh, 0, -0.05, STAIR + 0.3, 1, high, high + 0.4, MAROON, MAROON);
  for (const s of [-1, 0, 1]) {
    at.box(mesh, s * 0.62, 0.33, 0.24, 0.24, low + 0.7, high + 0.75, FIN, FIN);
    // Narrow lights between the fins.
    if (s < 1) for (const f of floors) at.patch(details, s * 0.62 + 0.19, s * 0.62 + 0.43, f + 0.7, f + 2.3, 0.27, glass(3));
  }
  hood(mesh, at, STAIR + 1, 1.15, low - 0.1);
}

/** A flat slab over a door or a corner, on two brackets. */
function hood(mesh: Site['mesh'], at: Place, wide: number, deep: number, h: number): void {
  at.box(mesh, 0, deep / 2, wide, deep, h, h + 0.15, TRIM);
  for (const s of [-1, 1]) {
    const u = s * (wide / 2 - 0.55);
    for (const side of [-0.12, 0.12]) {
      const [a, b, c] = [at.at(u + side, 0, h - 1.15), at.at(u + side, deep * 0.72, h), at.at(u + side, 0, h)];
      if (side > 0) mesh.quad(b, a, c, c, TRIM);
      else mesh.quad(a, b, c, c, TRIM);
    }
    mesh.quad(at.at(u - 0.12, 0, h - 1.15), at.at(u + 0.12, 0, h - 1.15), at.at(u + 0.12, deep * 0.72, h), at.at(u - 0.12, deep * 0.72, h), TRIM);
  }
}

/** The bay on a cut-off corner: beige, with three tall windows a floor, and an arch below. */
function corner(job: Job, { line }: Wall): void {
  const { site: { mesh, details }, y, floors, seed, top } = job;
  const [a, b] = [line.at(0, 0), line.at(line.length, 0)].map(([x, , z]): P => [x, z]) as [P, P];
  const f = new Face(mesh, a, b);
  const close = f.on(details);
  const L = f.length;
  const wide = Math.min(L - 0.7, 3.4);
  const [l, r] = [(L - wide) / 2, (L + wide) / 2];
  const at = new Place((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0, f.ux, f.uz);
  floors.forEach((y0, k) => {
    const [low, high] = [y0 + 0.62, y0 + 2.42];
    f.storey(k ? y0 : y0 - 0.65, y0 + FLOOR, { bays: 1, from: 0, to: L, wide, low, high, deep: 0.32, wall: BAY, glass: glass(seed + k), panes: [6, 1] });
    for (const t of [1 / 3, 2 / 3]) f.block(l + wide * t - 0.13, l + wide * t + 0.13, low - 0.12, high + 0.12, -0.3, 0.07, WHITE);
    for (let n = 0; n < 3; n++) {
      const m = l + (wide * (n + 0.5)) / 3;
      close.flat(l + (wide * n) / 3, l + (wide * (n + 1)) / 3, y0 + 1.85, y0 + 1.9, -0.28, FRAME);
      close.flat(m - 0.28, m + 0.28, high + 0.32, high + 0.44, 0.03, TRIM);
    }
    close.flat(l, r, low - 0.06, low, 0.03, TRIM);
    if (k < floors.length - 1) awning(details, line, l - 0.1, r + 0.1, high + 0.55, (seed + k) << 7);
  });
  // The ledge over the top windows is short and stands on its own.
  f.block(l - 0.2, r + 0.2, top - 0.52, top - 0.38, 0, 0.5, TRIM);
  hood(mesh, at, L + 0.5, 0.95, y + GROUND - 0.42);
  // The way in, with rounded shoulders.
  const [arch, round] = [y + HEAD - 0.05, 0.75];
  f.flat(0, L, y + HEAD - 0.05, y + GROUND - 0.6, 0, WHITE);
  for (const [edge, way] of [[0, 1], [L, -1]] as const) {
    const n = 5;
    for (let i = 0; i < n; i++) {
      const spot = (k: number): P => {
        const t = (k / n) * (Math.PI / 2);
        return [edge + way * round * (1 - Math.cos(t)), arch - round * (1 - Math.sin(t))];
      };
      const [[u0, h0], [u1, h1]] = [spot(i), spot(i + 1)];
      const c = [f.at(u0, h0), f.at(u1, h1), f.at(u1, arch), f.at(u0, arch)] as const;
      if (way > 0) mesh.quad(c[0], c[1], c[2], c[3], WHITE);
      else mesh.quad(c[1], c[0], c[3], c[2], WHITE);
    }
  }
}

/** Small windows towards the yard, and pipes. */
function rear(job: Job, wall: Wall, i: number): void {
  const { site: { mesh, details }, floors, seed, y } = job;
  const { line, kind } = wall;
  const foot = kind === 'gable' || !job.shape.yard ? y + HEAD : y + LOW - 0.3;
  if (line.points.length > 2 || line.length < 2.6) {
    if (line.length < 5) return line.flat(mesh, 0, line.length, foot, job.top, 0, WHITE);
    return ribbon(job, { ...wall, from: 0, to: line.length }, i);
  }
  const f = new Face(mesh, line.points[0]!, line.points[1]!);
  const close = f.on(details);
  const bays = Math.max(1, Math.round(f.length / 3.9));
  const bay = f.length / bays;
  f.flat(0, f.length, foot, job.top, 0, WHITE);
  floors.forEach((y0, k) => {
    for (let n = 0; n < bays; n++) {
      const u = (n + 0.5) * bay;
      const h = hash(`${seed}/${i}/rear/${k}/${n}`);
      pane(f, close, u, y0 + 1.05, y0 + 2.3, 1.25, seed + i + k * 3);
      if (h % 3 === 0 && bay > 3) airCon(close, u + 1.2, y0 + 0.4);
      if (h % 5 === 1) laundry(close, u, y0 + 1, h);
    }
  });
  for (let n = 1; n < bays; n += 2) close.block(n * bay - 0.05, n * bay + 0.05, foot, job.top, 0, 0.12, plain('#c4bfb0'));
}

function roof({ site: { mesh }, shape, top, seed }: Job): void {
  mesh.floor(shape.upper, top + 0.12, { ...ROOF, seed: seed % 128 });
}

/** Leaves out points of the fronts that are less than `by` off a straight line, so that the wall behind the covered walk is simpler than the front. */
function straighter(ring: Ring, front: (a: P, b: P) => boolean, by: number): Ring {
  const n = ring.length;
  const points = ring.map((p, i) => ({ p, free: front(ring[(i + n - 1) % n]!, p) && front(p, ring[(i + 1) % n]!) }));
  for (;;) {
    let best = [by, -1] as [number, number];
    points.forEach(({ p, free }, i) => {
      if (!free) return;
      const [a, b] = [points[(i + points.length - 1) % points.length]!.p, points[(i + 1) % points.length]!.p];
      const off = Math.abs((p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0])) / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1);
      if (off < best[0]) best = [off, i];
    });
    if (best[1] < 0 || points.length < 5) return points.map(({ p }) => p);
    points.splice(best[1], 1);
  }
}

type Gate = (a: P, b: P, low: number, high: number, draw: (a: P, b: P, low: number, high: number) => void) => void;

/** Lines the lane that runs through the ground floor, if there is one. What comes back draws a wall and leaves the lane open. */
function through(site: Site, ring: Ring, bottom: number, top: number): { gate: Gate; open: boolean } {
  const world = ([x, z]: P): P => [x - site.dx, z - site.dz];
  const shell = { ring: ring.map(world), holes: [], ground: bottom, bottom, top };
  // Lanes that only brush past a wall don't go through it.
  const deep = (s: Street): number => s.points.slice(1).reduce((sum, [x, , z], i) => {
    const [px, , pz] = s.points[i]!;
    const n = Math.ceil(Math.hypot(x - px, z - pz));
    return sum + Array.from({ length: n }, (_, k) => (k + 0.5) / n).filter((t) => contains(shell.ring, px + (x - px) * t, pz + (z - pz) * t)).length;
  }, 0);
  const streets = streetsThrough(shell, site.city).filter((s) => s.level === 0 && deep(s) > 8);
  if (!streets.length) return { open: false, gate: (a, b, low, high, draw) => draw(a, b, low, high) };
  const openings = passages(shell, site, WHITE, top, streets);
  const gate: Gate = (a, b, low, high, draw) => {
    const at = (t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    let t = 0;
    for (const [from, to, y0, y1] of openings({ a: world(a), b: world(b) })) {
      if (y0 >= high || y1 <= low) continue;
      if (from > t) draw(at(t), at(from), low, high);
      if (y0 - low > 0.05) draw(at(from), at(to), low, y0);
      if (high - y1 > 0.05) draw(at(from), at(to), y1, high);
      t = to;
    }
    if (t < 1) draw(at(t), b, low, high);
  };
  return { gate, open: true };
}

/** The covered walk along the fronts, with doors, windows and shops behind it. */
function groundFloor(job: Job, court: boolean): void {
  const { site, shape, y, flat, seed } = job;
  const { mesh, details } = site;
  const simple = tidy(shape.upper, 0.3);
  const kindAt = (p: P): Wall['kind'] => {
    let best: [number, Wall['kind']] = [Infinity, 'rear'];
    for (const { kind, line } of shape.walls) for (let i = 1; i < line.points.length; i++) {
      const [a, b] = [line.points[i - 1]!, line.points[i]!];
      const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
      const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1)));
      const d = Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dz * t);
      if (d < best[0]) best = [d, kind];
    }
    return best[1];
  };
  const kindOf = (s: Pick<Edge, 'a' | 'b'>): Wall['kind'] => kindAt([(s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2]);
  const front = (kind: Wall['kind']): boolean => isFront({ kind } as Wall);
  const sides = sidesOf(straighter(simple, (a, b) => front(kindOf({ a, b })), WALK / 2));
  const kinds = sides.map(kindOf);
  const chosen = new Set(sides.flatMap((_, i) => (front(kinds[i]!) ? [i] : [])));
  const inner = recess(sides, chosen, WALK);
  mesh.floor(simple, y + HEAD, CEILING, [], true);
  const { gate, open } = through(site, inner, y - 0.15, y + HEAD - 0.03);
  // Where a lane runs through, its road has to show.
  mesh.floor(simple, open ? y - 0.15 : y, { facade: 'void-floor', colour: '#a58a74' });
  let units = 0;
  sides.forEach((_, i) => {
    if (kinds[i] === 'party') return;
    const [a, b] = [inner[i]!, inner[(i + 1) % inner.length]!];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const home: Paint = { facade: long > 3 && chosen.has(i) ? 'hdb-corridor' : 'plain', colour: WHITE.colour, accent: pick(['green', 'timber', 'turquoise', 'charcoal'] as const, seed + i) };
    gate(a, b, y - 0.15, y + HEAD, (p, q, low, high) => mesh.wall(p, q, low, high, home));
    if (!chosen.has(i)) {
      if (court && long > 4) laneWall(job, new Face(details, a, b));
      return;
    }
    const f = new Face(details, a, b);
    // The foot of the wall is painted, as on the pillars.
    if (long > 0.5) f.flat(0, long, y, y + 0.16, 0.02, FOOT);
    for (let u = 2.2; u < long - 1; u += 5) {
      const [x, z] = f.spot(u, WALK / 2);
      hanging(details, x, z, f.ux, f.uz, 1.1, 0.14, y + HEAD - 0.09, y + HEAD - 0.02, LAMP);
      const h = hash(`${seed}/walk/${i}/${u}`);
      if (h % 3 === 0 && streetClear(site, ...f.spot(u + 1.1, 0.38), 0.5)) near(site, (s) => pot(s, ...f.spot(u + 1.1, 0.38), y, h, plain(pick(['#8f5b40', '#3f6f6a', '#4b5a7a'], h >>> 5))));
      else if (h % 7 === 1 && streetClear(site, ...f.spot(u, 0.5), 0.8)) near(site, (s) => bicycles(s, ...f.spot(u, 0.5), f.ux, f.uz, y, h));
    }
    if (!flat.shops || long < 3) return;
    const m = Math.max(1, Math.round(long / 5.4));
    for (let k = 0; k < m; k++) {
      const h = hash(`${seed}/shop/${i}/${k}`);
      // Homes and shops take turns, with the shops towards the corners.
      if (long > 24 && h % 5 < 2 && k > 1 && k < m - 2) continue;
      const [p, q] = [f.spot((long * k) / m + 0.05), f.spot((long * (k + 1)) / m - 0.05)];
      if (![0.1, 0.5, 0.9].every((t) => streetClear(site, ...f.spot((long * (k + t)) / m, -0.5), 0.6))) continue;
      shop(site, {
        key: `${seed}/${i}/${k}`, a: p, b: q, floor: y + 0.01, head: y + HEAD - 0.42, quarter: 'heartland', wall: WHITE.colour,
        street: { a: f.spot((long * k) / m, WALK - 0.4), b: f.spot((long * (k + 1)) / m, WALK - 0.4) },
        ...(kinds[i] === 'corner' && !units++ ? { shop: 'coffee-shop' } : {}),
      });
    }
  });
  for (const wall of shape.walls) if (isFront(wall)) pillars(job, wall);
}

/** The pillars and the beam along the edge of the covered walk. */
function pillars({ site, y, shape }: Job, wall: Wall): void {
  const { mesh, details } = site;
  const { line, from, to, kind } = wall;
  if (kind === 'corner') return;
  const L = line.length;
  line.flat(mesh, 0, L, y + HEAD, y + GROUND - 0.65, 0, WHITE);
  const deep = 0.46;
  // The rounded ends are solid, down to the ground.
  const solid = (a: number, b: number): void => {
    if (b - a < 0.05) return;
    line.flat(mesh, a, b, y - 0.2, y + HEAD, 0, WHITE);
    line.flat(details, a, b, y - 0.2, y + 0.95, 0.012, FOOT);
    const round = (into: typeof mesh, low: number, high: number, by: number, paint: Paint): void => {
      const p = (u: number, d: number, h: number) => line.at(u, h, d);
      into.panel(p(b + by, 0, low), p(b + by, -deep, low), p(b + by, -deep, high), p(b + by, 0, high), paint);
      into.panel(p(a - by, -deep, low), p(a - by, 0, low), p(a - by, 0, high), p(a - by, -deep, high), paint);
      into.panel(p(b, -deep - by, low), p(a, -deep - by, low), p(a, -deep - by, high), p(b, -deep - by, high), paint);
    };
    round(mesh, y - 0.2, y + HEAD, 0, WHITE);
    round(details, y - 0.2, y + 0.95, 0.012, FOOT);
  };
  const wide = 0.62;
  const [first, last] = [from > 0 ? Math.min(from, L) : wide, to < L ? to : L - wide];
  solid(0, Math.min(first, L / 2));
  solid(Math.max(last, L / 2), L);
  const clear = stairsIn(wall);
  const n = Math.max(1, Math.round((last - first) / 4.3));
  for (let i = 1; i < n; i++) {
    let u = first + ((last - first) * i) / n;
    // Not in front of the door to a stair.
    const door = clear.find((c) => Math.abs(c - u) < 1.1);
    if (door !== undefined && kind === 'ribbon') u = door + (u < door ? -1.35 : 1.35);
    const [x, , z] = line.at(u, 0, -deep / 2);
    if (!streetClear(site, x, z, 0.5) && shape.yard === null) continue;
    solid(u - wide / 2, u + wide / 2);
  }
}

/** The round stairs in the court of the horseshoe, wherever there is room for them beside the road. */
function courtStairs({ site, y, floors }: Job, { line }: Wall): void {
  if (line.length < 7) return;
  const n = Math.max(1, Math.round(line.length / 17));
  for (let i = 0; i < n; i++) {
    // Look along the wall for a free place.
    for (const by of [0, 2, -2, 4, -4]) {
      const u = (line.length * (i + 0.5)) / n + by;
      if (u < 2.4 || u > line.length - 2.4) continue;
      const [x, , z] = line.at(u, 0, 1.35);
      if (!streetClear(site, x, z, 1.2)) continue;
      const [p, q] = [line.at(u - 0.5, 0), line.at(u + 0.5, 0)];
      stairTower(site, new Place(x, z, 0, q[0] - p[0], q[2] - p[2]), y - 0.1, floors);
      break;
    }
  }
}

/** A round stair against a wall that is 1.35 m behind its axis, with a landing on every floor. */
function stairTower({ mesh, details }: Site, at: Place, low: number, floors: readonly number[]): void {
  spiral(mesh, details, at, low, floors);
  for (const y0 of floors) {
    at.box(mesh, -1.05, -0.65, 1.2, 1.4, y0 - 0.16, y0, plain('#a5a39a'));
    at.box(mesh, -1.05, 0.02, 1.2, 0.1, y0 - 0.16, y0 + 0.95, TRIM);
    at.box(details, -1.62, -0.65, 0.1, 1.4, y0 - 0.16, y0 + 0.95, TRIM);
    at.patch(details, -1.5, -0.65, y0, y0 + 2.05, -1.31, plain('#7a4f38'));
  }
  shelter(mesh, at, -0.5, -0.4, 2.2, 1.9, floors.at(-1)!, 2.35, [[-1, 1], [1, 1]]);
}

/** The yard behind: a low white wall with doors to the lane, wings, and the stairs. */
function yard(job: Job, { ring, a, b, deep }: Yard): void {
  const { site, y, top, floors, seed } = job;
  const { mesh, details } = site;
  const at = new Place(...a, 0, b[0] - a[0], b[1] - a[1]);
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  mesh.floor(ring, y + LOW - 0.35, { ...ROOF, colour: '#8f8a80' });
  for (const s of sidesOf(ring)) {
    const m: P = [(s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2];
    const v = -(m[0] - a[0]) * at.uz + (m[1] - a[1]) * at.ux;
    // The other sides are the back walls of the block.
    if (v < 0.3 || (deep === 9 && v < deep - 0.3)) continue;
    const line = new Line([s.a, s.b]);
    line.flat(mesh, 0, s.length, y - 0.3, y + LOW, 0, WHITE);
    line.band(mesh, 0, s.length, y + LOW, y + LOW + 0.14, -0.22, 0.07, TRIM);
    if (s.length > 6) laneWall(job, new Face(details, s.a, s.b));
  }

  const n = Math.max(1, Math.round(long / 12.5));
  const round = seed % 3 !== 0;
  for (let i = 0; i < n; i++) {
    // A wing with the kitchens, and the stair in the corner beside it.
    const u = (long * (i + 0.5)) / n;
    const [wide, reach] = [4.4, Math.min(deep * 0.52, 4.7)];
    const wing = [at.p(u - wide / 2, 0), at.p(u - wide / 2, reach), at.p(u + wide / 2, reach), at.p(u + wide / 2, 0)] as [P, P, P, P];
    // The yard of some blocks ends before the block does.
    if (![-1, 1].every((k) => contains(ring, ...at.p(u + k * (wide / 2 - 0.2), reach - 0.2)))) continue;
    const height = top - 0.35;
    mesh.floor([...wing], height, { ...ROOF, colour: '#8f8a80' });
    for (const [k, [p, q]] of ([[wing[0], wing[1]], [wing[1], wing[2]], [wing[2], wing[3]]] as const).entries()) {
      const f = new Face(mesh, p, q);
      f.flat(0, f.length, y + LOW - 0.35, height, 0, WHITE);
      // The side with the stair has doors.
      for (const [j, y0] of floors.entries()) {
        if (k === 2) f.flat(f.length - reach + 0.2, f.length - reach + 1.05, y0, y0 + 2.05, 0.02, plain(pick(DOORS, seed + i + j)));
        else for (const t of k === 1 ? [0.27, 0.73] : [0.5]) pane(f, f.on(details), f.length * t, y0 + 1.05, y0 + 2.2, 1.1, seed + i + j + k);
      }
      new Line([p, q]).band(mesh, 0, f.length, height, height + 0.18, -0.2, 0.12, MAROON);
    }
    const low = y + LOW - 0.35;
    if (round) {
      const axis = at.moved(u + wide / 2 + 1.35, reach - 0.4);
      spiral(mesh, details, axis, low, floors);
      for (const y0 of floors) {
        axis.box(mesh, -0.62, -1.75, 1.35, 1.35, y0 - 0.16, y0, plain('#a5a39a'));
        axis.box(mesh, 0.05, -1.75, 0.1, 1.35, y0 - 0.16, y0 + 0.95, TRIM);
        axis.box(details, -0.62, -2.4, 1.35, 0.1, y0 - 0.16, y0 + 0.95, TRIM);
      }
      shelter(mesh, axis, -0.55, -1.7, 1.4, 1.5, floors.at(-1)!, 2.35, [[1, 1], [1, -1]]);
    } else {
      const axis = at.moved(u + wide / 2 + 3.1, reach - 1.1);
      zigzag(mesh, axis, low, floors);
      shelter(mesh, axis, -1.75, 0, 1.1, 1.9, floors.at(-1)!);
    }
  }
}

/** Whether a mural covers this part of a wall, or a door here would cut into it. */
const painted = ([x, z]: P, site: Site): boolean => MURALS.some(({ wall }) => {
  if (!('a' in wall)) return false;
  const { a, b } = wall;
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [px, pz] = [x - site.dx - a[0], z - site.dz - a[1]];
  const along = (px * (b[0] - a[0]) + pz * (b[1] - a[1])) / long;
  return along > -1.5 && along < long + 0.8 && Math.abs(px * (b[1] - a[1]) - pz * (b[0] - a[0])) / long < 0.5;
});

/** Doors, vents, pipes, meters and bins along the back lane. */
function laneWall({ y, seed, site }: Job, f: Face): void {
  const unit = 3.1;
  const n = Math.floor(f.length / unit);
  for (let i = 0; i < n; i++) {
    const u = ((i + 0.5) * f.length) / n;
    const h = hash(`${seed}/lane/${i}`);
    if (!streetClear(site, ...f.spot(u, -1.2), 0)) continue;
    if (painted(f.spot(u), site)) continue;
    if (h % 4 < 2) {
      const door = plain(pick(DOORS, h >>> 4));
      f.block(u - 0.52, u + 0.52, y - 0.05, y + 2.16, 0, 0.05, PALE_FRAME);
      f.flat(u - 0.44, u + 0.44, y, y + 2.08, 0.07, door);
      // A folding gate in front of some.
      if (h % 8 < 2) for (let k = 0; k < 8; k++) f.flat(u - 0.42 + k * 0.115, u - 0.385 + k * 0.115, y, y + 2.08, 0.1, GRILLE);
      f.block(u - 0.6, u + 0.6, y + 2.3, y + 2.38, 0, 0.42, WHITE);
      if (h % 5 === 0) {
        const [x, z] = f.spot(u + 0.95, 0.32);
        if (streetClear(site, x, z, 0.35)) near(site, (s) => pot(s, x, z, y - 0.1, h, plain('#8f5b40')));
      }
    } else if (h % 4 === 2) {
      f.flat(u - 0.5, u + 0.5, y + 1.5, y + 2.1, 0.02, { facade: 'metal', colour: '#7d8078' });
      f.block(u - 0.55, u + 0.55, y + 1.42, y + 1.5, 0, 0.08, TRIM);
    } else airCon(f, u, y + 1.55);
    if (h % 3 === 0) f.block(u + 1.2, u + 1.29, y - 0.1, y + 2.9, 0.02, 0.12, plain('#b8b3a5'));
  }
  f.flat(0, f.length, y - 0.1, y + 0.32, 0.015, plain('#8f8b82'));
}
