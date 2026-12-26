/** The flats of 1949: four white floors with long windows, and stair towers with a round balcony on every floor. */
import { Place } from '../buildings/chinese.ts';
import type { Site } from '../buildings/generic.ts';
import { hash, pick } from '../buildings/look.ts';
import type { Mesh, Paint, V3 } from '../buildings/mesh.ts';
import { Face } from '../buildings/relief.ts';
import { circle, tidy, type P, type Ring } from '../buildings/shape.ts';
import { bicycles, pot } from '../hdb/deck.ts';
import { hanging, recess, sidesOf, streetClear, type Side } from '../hdb/kit.ts';
import { dot, type Flat } from './blocks.ts';
import { Line } from './line.ts';
import { CEILING, FASCIA, FIN, FRAME, GRILLE, LAMP, PALE_FRAME, POST, ROOF, TRIM, WALKWAY, WHITE, glass, plain } from './paint.ts';
import { DOORS, airCon, awning, diamond, laundry, near, pane, planter, window } from './parts.ts';

const GROUND = 3.1;
const FLOOR = 3.05;
/** How far the ground floor stands back behind its round posts, on the side of the stairs. */
const WALK = 1.25;
const BAY = 3.9;

/** A stair tower: the middle of its foot on the wall, half its width, and how far it stands out. */
export interface Tower {
  at: Place;
  half: number;
  reach: number;
}

/** Takes the stair towers off an outline. They are the narrow parts that stand out from a straight wall. */
export function split(ring: Ring): { slab: Ring; towers: Tower[] } {
  const towers: Tower[] = [];
  let slab = ring;
  for (;;) {
    const sides = sidesOf(slab);
    const n = sides.length;
    let found = false;
    for (let i = 0; i < n && !found; i++) {
      const s = sides[i]!;
      if (s.length < 1.5) continue;
      const normal: P = [s.nx, s.nz];
      for (let k = 4; k < Math.min(n - 1, 22); k++) {
        const t = sides[(i + k) % n]!;
        if (t.length < 1.5 || dot(normal, [t.nx, t.nz]) < 0.98 || Math.abs(dot([t.a[0] - s.b[0], t.a[1] - s.b[1]], normal)) > 0.7) continue;
        const wide = Math.hypot(t.a[0] - s.b[0], t.a[1] - s.b[1]);
        const between = Array.from({ length: k - 1 }, (_, j) => sides[(i + 1 + j) % n]!.b);
        const reach = Math.max(...between.map((p) => dot([p[0] - s.b[0], p[1] - s.b[1]], normal)));
        if (wide < 1.5 || wide > 6 || reach < 2) continue;
        const middle: P = [(s.b[0] + t.a[0]) / 2, (s.b[1] + t.a[1]) / 2];
        towers.push({ at: new Place(...middle, 0, s.nz, -s.nx), half: wide / 2, reach });
        // The outline goes straight on from one side to the other.
        slab = tidy(slab.filter((p) => !between.includes(p) && p !== s.b && p !== t.a), 0.25);
        found = true;
        break;
      }
    }
    if (!found) return { slab: tidy(slab, 0.3), towers };
  }
}

export function postwar(flat: Flat, site: Site): void {
  const { mesh, details } = site;
  const { slab, towers } = split(flat.ring);
  const seed = hash(`${flat.number}/${flat.street}`);
  const y = Math.min(...flat.ring.map(([x, z]) => site.city.groundAt(x - site.dx, z - site.dz))) + 0.16;
  const floors = Array.from({ length: flat.storeys - 1 }, (_, i) => y + GROUND + i * FLOOR);
  const top = y + GROUND + (flat.storeys - 1) * FLOOR;
  const sides = sidesOf(slab);
  const own = sides.map((s) => towers.filter(({ at }) => {
    const [u, v] = along(s, [at.x, at.z]);
    return u > 0 && u < s.length && Math.abs(v) < 1;
  }));
  const long = sides.map((s) => s.length > 14);

  const open = new Set(sides.flatMap((_, i) => (own[i]!.length ? [i] : [])));
  const inner = recess(sides, open, WALK);
  mesh.floor(slab, y, WALKWAY);
  if (open.size) mesh.floor(slab, y + GROUND - 0.32, CEILING, [], true);
  mesh.floor(slab, top + 0.1, { ...ROOF, seed: seed % 128 });

  sides.forEach((s, i) => {
    const line = new Line([s.a, s.b]);
    line.band(mesh, -0.12, s.length + 0.12, top, top + 0.34, -0.2, 0.3, FASCIA);
    line.flat(mesh, 0, s.length, y - 0.4, y, 0, WALKWAY);
    const taken = own[i]!.map((t): P => {
      const [u] = along(s, [t.at.x, t.at.z]);
      return [u - t.half, u + t.half];
    });
    if (long[i]) windows({ site, line, floors, top, seed: seed + i * 31, taken, street: !open.has(i) });
    else gable({ site, line, floors, top, y, seed: seed + i * 31 });
    const [a, b] = [inner[i]!, inner[(i + 1) % inner.length]!];
    homes(site, a, b, y, open.has(i), long[i]!, seed + i * 17, taken);
    if (open.has(i)) posts(site, line, y, taken, seed + i);
  });
  for (const [n, tower] of towers.entries()) stairs(site, tower, y, floors, top, seed + n);
  if (!towers.length) entrance(site, sides, y, floors, seed);

  // The number of the block, on the end wall and beside the first stair.
  sides.forEach((s, i) => {
    if (s.length > 8 && s.length <= 14) diamond(details, new Face(details, s.a, s.b), s.length * 0.65, floors.at(-1)! + 1.7, flat.number);
    if (long[i] && own[i]!.length) {
      const f = new Face(details, s.a, s.b);
      const [u] = along(s, [own[i]![0]!.at.x, own[i]![0]!.at.z]);
      diamond(details, f, u + own[i]![0]!.half + 0.9, floors[0]! + 0.45, flat.number);
    }
  });
}

/** Distance along a side and out from it. */
const along = (s: Side, [x, z]: P): P => [(x - s.a[0]) * s.nz - (z - s.a[1]) * s.nx, (x - s.a[0]) * s.nx + (z - s.a[1]) * s.nz];

interface Part { site: Site; line: Line; floors: number[]; top: number; seed: number }

/** Runs of windows between round posts, on the upper floors of a long side. */
function windows({ site, line, floors, top, seed, taken, street }: Part & { taken: P[]; street: boolean }): void {
  const { mesh, details } = site;
  const L = line.length;
  floors.forEach((y0, k) => {
    const [low, high, y1] = [y0 + 0.92, y0 + 2.62, floors[k + 1] ?? top];
    const bottom = y0 - (k ? 0.12 : 0.34);
    line.flat(mesh, 0, L, bottom, low, 0, WHITE);
    line.shelf(mesh, 0, L, low, -0.3, 0, WHITE);
    line.shelf(mesh, 0, L, high, -0.3, -0.06, WHITE, true);
    line.flat(mesh, 0, L, high, y1 - 0.12, -0.06, WHITE);
    line.shelf(mesh, 0, L, y1 - 0.12, -0.06, 0, WHITE, true);
    let u = 0.18;
    for (const [from, to] of [...taken, [L - 0.18, L] as P]) {
      const bays = Math.max(1, Math.round((from - u) / BAY));
      const bay = (from - u) / bays;
      if (from - u > 0.8) for (let n = 0; n < bays; n++) {
        const h = hash(`${seed}/${k}/${n}/${Math.round(u)}`);
        const [l, r] = [u + n * bay, u + (n + 1) * bay];
        window(line, site, l + 0.02, r - 0.02, low, high, h);
        post(mesh, line, l, low, high);
        const f = new Face(details, ...([l, r].map((v): P => [line.at(v, 0)[0], line.at(v, 0)[2]]) as [P, P]));
        if (h % 7 === 1) airCon(f, bay * 0.3, y0 + 0.12);
        if (h % 11 === 2) laundry(f, bay / 2, low, h);
        if (street && h % 5 === 3) near(site, (s) => planter(f.on(s.details), bay * 0.1, bay * 0.85, low, h));
        if (h % 13 === 0) awning(details, line, l + 0.1, r - 0.1, high + 0.02, h);
      }
      post(mesh, line, from, low, high);
      // Behind a stair tower is the landing, with the doors of two homes.
      if (to < L) {
        line.flat(mesh, from, to, low, high, -0.05, WHITE);
        for (const s of [0.27, 0.73]) line.flat(details, from + (to - from) * s - 0.42, from + (to - from) * s + 0.42, y0, y0 + 2.05, 0.02, plain(pick(DOORS, seed + k + Math.round(s * 9))));
      }
      u = to;
    }
    line.flat(mesh, 0, 0.18, low, high, 0, WHITE);
    line.flat(mesh, L - 0.18, L, low, high, 0, WHITE);
  });
}

/** A post between two windows. Flat, because there are thousands and all are on upper floors. */
function post(mesh: Mesh, line: Line, u: number, low: number, high: number): void {
  line.flat(mesh, u - 0.13, u + 0.13, low, high, -0.05, POST);
}

/** An end wall: plain, with a few small windows under slabs. */
function gable({ site, line, floors, top, seed, y }: Part & { y: number }): void {
  const { mesh, details } = site;
  const f = new Face(mesh, line.points[0]!, line.points[1]!);
  const L = f.length;
  f.flat(0, L, y + GROUND - 0.34, top, 0, WHITE);
  if (L < 3) return;
  const close = f.on(details);
  const spots = L > 8 ? [0.2, 0.5, 0.8] : [0.5];
  floors.forEach((y0, k) => spots.forEach((s, n) => {
    pane(f, close, L * s, y0 + 1, y0 + 2.3, n === 1 ? 0.8 : 1.5, seed + k + n);
    if (hash(`${seed}/${k}/${n}`) % 4 === 0) airCon(close, L * s + 1.35, y0 + 0.2);
  }));
}

/** The homes on the ground floor: a low wall, tall windows with pale curtains or grilles, and doors behind gates. */
function homes(site: Site, a: P, b: P, y: number, open: boolean, long: boolean, seed: number, taken: P[]): void {
  const { mesh, details } = site;
  const f = new Face(mesh, a, b);
  const close = f.on(details);
  const [L, high] = [f.length, y + GROUND - 0.32];
  if (!long) return f.flat(0, L, y - 0.05, high, 0, WHITE);
  const bays = Math.max(1, Math.round(L / BAY));
  const bay = L / bays;
  const [low, head] = [y + 0.85, y + 2.4];
  // Windows level with the wall: they are in the shade of the walk, and there are hundreds.
  f.flat(0, L, y - 0.05, low, 0, WHITE);
  f.flat(0, L, head, high, 0, WHITE);
  for (let n = 0; n <= bays; n++) f.flat(Math.max(0, bay * (n - 0.16)), Math.min(L, bay * (n + 0.16)), low, head, 0, WHITE);
  for (let n = 0; n < bays; n++) f.glass(bay * (n + 0.16), bay * (n + 0.84), low, head, 0, glass(seed), [4, 1]);
  for (let n = 0; n < bays; n++) {
    const h = hash(`${seed}/home/${n}`);
    const [l, r] = [bay * (n + 0.16), bay * (n + 0.84)];
    if (h % 3) close.flat(l, r, low + 0.02, head - 0.32, 0.01, plain(pick(['#a9bfb2', '#c9c6b8', '#b8c3c6'], h >>> 4)));
    for (let k = 0; k <= 2; k++) close.flat(l + ((r - l) * k) / 2 - 0.025, l + ((r - l) * k) / 2 + 0.025, low, head, 0.03, h % 5 ? PALE_FRAME : FRAME);
    close.flat(l, r, head - 0.35, head - 0.3, 0.03, PALE_FRAME);
    if (open && n % 2 === 1) {
      const u = n * bay;
      if (taken.some(([p, q]) => u > p - 1 && u < q + 1)) continue;
      close.flat(u - 0.46, u + 0.46, y, y + 2.08, 0.02, plain(pick(DOORS, h >>> 7)));
      for (let k = 0; k < 6; k++) close.flat(u - 0.42 + k * 0.16, u - 0.39 + k * 0.16, y, y + 2.08, 0.06, k % 2 ? GRILLE : FIN);
    } else if (h % 4 === 1) {
      const [x, z] = f.spot(bay * n + 0.5, 0.35);
      if (streetClear(site, x, z, 0.4)) near(site, (s) => pot(s, x, z, open ? y : y - 0.16, h, plain('#8f5b40')));
    }
  }
}

/** Round posts in front of the ground floor, and lamps between them. */
function posts(site: Site, line: Line, y: number, taken: P[], seed: number): void {
  const { mesh, details } = site;
  const n = Math.round(line.length / BAY);
  for (let i = 0; i <= n; i++) {
    const u = Math.min(line.length - 0.25, Math.max(0.25, (line.length * i) / n));
    if (taken.some(([a, b]) => u > a - 0.3 && u < b + 0.3)) continue;
    const [x, , z] = line.at(u, 0, -0.2);
    mesh.walls(circle(x, z, 0.15, 5), y - 0.2, y + GROUND - 0.3, POST);
    if (i === n) continue;
    const v = u + BAY / 2;
    const [p, , q] = line.at(v, 0, -WALK * 0.55);
    const [s, t] = [line.points[0]!, line.points[1]!];
    const [ux, uz] = [(t[0] - s[0]) / line.length, (t[1] - s[1]) / line.length];
    hanging(details, p, q, ux, uz, 0.6, 0.16, y + GROUND - 0.42, y + GROUND - 0.34, LAMP);
    const h = hash(`${seed}/post/${i}`);
    if (h % 9 === 4 && !taken.some(([a, b]) => v > a - 2 && v < b + 2) && streetClear(site, p, q, 0.8)) near(site, (site) => bicycles(site, p, q, ux, uz, y, h));
  }
}

const SIDES = 8;
/** A stair between two walls with portholes, that turns on a round balcony at every floor. */
export function stairs({ mesh, details, blockers }: Site, { at, half, reach }: Tower, y: number, floors: number[], top: number, seed: number): void {
  const round = half + 0.32;
  const tip = Math.max(1.4, reach - half - 0.1);
  const thick = 0.14;
  const wall = tip - 0.15;
  const roof = top + 0.42;
  // Two walls, each with an outside, an inside and an edge.
  for (const s of [-1, 1]) {
    const [out, into] = [s * half, s * (half - thick)];
    const face = (u: number, v0: number, v1: number, flip: boolean): void => {
      const c = [at.at(u, v0, y - 0.3), at.at(u, v1, y - 0.3), at.at(u, v1, roof), at.at(u, v0, roof)] as const;
      if (flip) mesh.panel(c[1], c[0], c[3], c[2], WHITE);
      else mesh.panel(...c, WHITE);
    };
    face(out, 0, wall, s > 0);
    face(into, 0, wall, s < 0);
    mesh.panel(at.at(Math.min(out, into), wall, y - 0.3), at.at(Math.max(out, into), wall, y - 0.3), at.at(Math.max(out, into), wall, roof), at.at(Math.min(out, into), wall, roof), WHITE);
    for (const y0 of floors) porthole(details, at, out, wall * 0.55, y0 + 1.5, s);
    // A string course where the ground floor ends.
    at.box(details, s * (half + 0.02), wall / 2, 0.06, wall, y + GROUND - 0.34, y + GROUND - 0.24, TRIM);
  }
  const arc = (r: number, h: number): V3[] => Array.from({ length: SIDES + 1 }, (_, i) => {
    const a = Math.PI * 1.12 * (0.5 - i / SIDES);
    return at.at(Math.sin(-a) * r, tip + Math.cos(a) * r, h);
  });
  const plan = (r: number): Ring => arc(r, 0).map(([x, , z]) => [x, z]);
  for (const h of floors) {
    // The balcony: a round slab with a solid side and a thin rail.
    mesh.sheet([arc(round, h - 0.3), arc(round, h + 0.78)], WHITE, [1, 1]);
    details.sheet([arc(round - 0.02, h + 0.78), arc(round - 0.02, h)], WHITE, [1, 1]);
    mesh.floor(plan(round), h - 0.3, WHITE, [], true);
    mesh.floor(plan(round - 0.1), h, WALKWAY);
    details.sheet([arc(round - 0.02, h + 0.94), arc(round - 0.02, h + 0.99)], plain('#b9bdbd'), [1, 1], true);
    mesh.panel(at.at(-half, 0.05, h - 0.16), at.at(half, 0.05, h - 0.16), at.at(half, 0.05, h), at.at(-half, 0.05, h), WHITE);
  }
  // Two flights from floor to floor, by way of a landing at the wall.
  const inner = half - thick;
  const levels = [y, ...floors];
  const slope = (u0: number, u1: number, v0: number, v1: number, h0: number, h1: number): void => {
    const c = (d: number): [V3, V3, V3, V3] => [at.at(u0, v1, h1 + d), at.at(u1, v1, h1 + d), at.at(u1, v0, h0 + d), at.at(u0, v0, h0 + d)];
    const [p, q, r, s] = c(0);
    mesh.quad(p, q, r, s, WALKWAY);
    const [e, f, g, k] = c(-0.18);
    mesh.quad(k, g, f, e, WHITE);
  };
  levels.slice(1).forEach((h1, i) => {
    const h0 = levels[i]!;
    const middle = (h0 + h1) / 2;
    slope(-inner, -0.04, tip - 0.2, 1, h0, middle);
    slope(0.04, inner, 1, tip - 0.2, middle, h1);
    at.box(mesh, 0, 0.5, inner * 2, 1, middle - 0.16, middle, WHITE);
  });
  // A round roof on a post, and a round plinth below.
  at.column(mesh, 0, tip, y - 0.2, roof, 0.14, POST, 7);
  const lid: Ring = [...plan(round + 0.5), at.p(half + 0.1, 0.32), at.p(-half - 0.1, 0.32)];
  mesh.floor(lid, roof + 0.16, { ...ROOF, colour: '#c4c2ba' });
  mesh.floor(lid, roof, WHITE, [], true);
  mesh.walls(lid, roof, roof + 0.16, WHITE);
  mesh.floor(plan(round + 0.25), y - 0.03, WALKWAY);
  mesh.sheet([arc(round + 0.25, y - 0.35), arc(round + 0.25, y - 0.03)], WALKWAY, [1, 1]);
  const [x, z] = at.p(0, tip);
  blockers.circles.push([x, z, half * 0.8, y - 0.3, y + 1.4]);
  if (seed % 2) pot({ details, blockers } as Site, ...at.p(half * 0.6, tip + half * 0.7), y - 0.03, seed, plain('#4b5a7a'));
}

/** A round window with bars in the side of a stair tower. */
function porthole(mesh: Mesh, at: Place, u: number, v: number, h: number, s: number): void {
  const ring = (r: number, out: number): V3[] => Array.from({ length: 9 }, (_, i) => {
    const a = (i / 8) * Math.PI * 2 * -s;
    return at.at(u + s * out, v + Math.cos(a) * r, h + Math.sin(a) * r);
  });
  const fan = (points: V3[], paint: Paint): void => {
    for (let i = 1; i < points.length - 2; i += 2) mesh.quad(points[0]!, points[i]!, points[i + 1]!, points[i + 2]!, paint);
  };
  fan(ring(0.46, 0.02), TRIM);
  fan(ring(0.36, 0.05), plain('#4b5254'));
  for (const d of [-0.12, 0.12]) {
    const reach = Math.sqrt(0.34 ** 2 - d * d);
    const c = [at.at(u + s * 0.08, v - s * -0.02 + d, h - reach), at.at(u + s * 0.08, v + s * -0.02 + d, h - reach), at.at(u + s * 0.08, v + s * -0.02 + d, h + reach), at.at(u + s * 0.08, v - s * -0.02 + d, h + reach)] as const;
    mesh.quad(...c, PALE_FRAME);
  }
}

/** The way in to a block whose stairs are inside: a tall strip of small openings over a door with a hood. */
function entrance({ mesh, details }: Site, sides: Side[], y: number, floors: number[], seed: number): void {
  const s = [...sides].sort((a, b) => b.length - a.length)[0]!;
  const [x, z]: P = [(s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2];
  const at = new Place(x, z, 0, s.nz, -s.nx);
  const top = floors.at(-1)! + FLOOR;
  at.box(mesh, 0, 0.12, 2.6, 0.5, y - 0.2, top + 0.9, WHITE, WHITE);
  at.box(mesh, 0, 0.12, 2.9, 0.8, top + 0.9, top + 1.1, FASCIA, FASCIA);
  for (const y0 of [y, ...floors].slice(1)) for (let k = 0; k < 4; k++) at.patch(details, -0.8, 0.8, y0 - 0.9 + k * 0.42, y0 - 0.66 + k * 0.42, 0.39, plain('#5a6163'));
  at.patch(details, -0.75, 0.75, y, y + 2.15, 0.39, plain(pick(DOORS, seed)));
  at.box(mesh, 0, 0.9, 2.8, 1.2, y + 2.4, y + 2.55, WHITE);
}
