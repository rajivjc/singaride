/** The playground between the blocks: a soft floor, a tower with slides, swings, things on springs, and a fitness corner. */
import { nearestOn } from '../buildings/city.ts';
import type { Site } from '../buildings/generic.ts';
import { pick } from '../buildings/look.ts';
import type { Paint, V3 } from '../buildings/mesh.ts';
import { centroid, circle, contains, rectangle, type P } from '../buildings/shape.ts';
import { bench } from './deck.ts';
import { DARK, LAMP, STEEL, plain, streetClear } from './kit.ts';
import type { Playground } from './plan.ts';

/** Slides, panels, roofs and posts. */
const SETS = [
  ['#c0983f', '#3f6d8f', '#a54e42', '#395279'],
  ['#7b5a91', '#c19446', '#3d7788', '#4e5660'],
  ['#af6144', '#588959', '#3f6d8f', '#456449'],
  ['#3c7d7a', '#c27a50', '#c3a652', '#5d5176'],
];
const FLOORS = [['#965b4a', '#b78a5c', '#657c86'], ['#496e7a', '#8da36d', '#b99f6a'], ['#6e865b', '#a46a50', '#c3ad78'], ['#7b708e', '#689397', '#b6855e']];

interface Pen {
  site: Site;
  /** Tile metres from metres along and across the playground. */
  at(u: number, v: number): P;
  up(u: number, v: number, t: number): V3;
  ux: number;
  uz: number;
  y: number;
  slide: Paint;
  panel: Paint;
  roof: Paint;
  post: Paint;
}

/** A round clearing, in world metres. */
export interface Clearing { x: number; z: number; r: number }

type Solid = (x: number, z: number) => boolean;

/** Whether nothing stands and nobody rides within `r` metres. */
function open(site: Site, solid: Solid, x: number, z: number, r: number): boolean {
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    for (const d of [r, r * 0.55]) {
      const [px, pz] = [x + Math.cos(a) * d, z + Math.sin(a) * d];
      if (solid(px, pz) || !streetClear(site, px + site.dx, pz + site.dz, 0.4)) return false;
    }
  }
  return !solid(x, z);
}

/** The middle of a mapped playground, or the nearest place beside it with room. */
export function clearing({ at, outline }: Playground, site: Site, solid: Solid): Clearing | null {
  for (const r of [9, 7.5, 6.2, 5]) {
    for (let d = 0; d <= 12; d += 1.5) {
      for (let k = 0; k < 10; k++) {
        const [x, z]: P = [at[0] + Math.cos(k * 0.628) * d, at[1] + Math.sin(k * 0.628) * d];
        if ((!outline || contains(outline, x, z)) && open(site, solid, x, z, r)) return { x, z, r };
      }
    }
  }
  return null;
}

/** A place for a playground beside a block that the map shows none near, on its own side of the road. */
export function unmapped(ring: P[], site: Site, solid: Solid, h: number): Clearing | null {
  const [mx, mz] = centroid(ring);
  const reach = Math.max(...ring.map(([x, z]) => Math.hypot(x - mx, z - mz)));
  for (const r of [8.5, 7.5]) {
    for (let out = r + 3; out < 34; out += 4) {
      for (let k = 0; k < 16; k++) {
        const a = ((k * 5 + h) % 16) * (Math.PI / 8);
        const [ux, uz] = [Math.cos(a), Math.sin(a)];
        // The wall in this direction, then outwards from there.
        let wall = 0;
        for (let d = 0; d < reach; d += 1) if (contains(ring, mx + ux * d, mz + uz * d)) wall = d;
        const [x, z] = [mx + ux * (wall + out), mz + uz * (wall + out)];
        if (!open(site, solid, x, z, r) || site.city.pavingAt(x, z) < 2.5) continue;
        let crosses = false;
        for (let d = wall; d < wall + out; d += 2) {
          const [px, pz] = [mx + ux * d, mz + uz * d];
          crosses ||= site.city.streetsNear(px, pz, 8).some((s) => s.kind === 'road' && nearestOn(s, px, pz).distance < s.width / 2 + 1);
        }
        if (!crosses) return { x, z, r };
      }
    }
  }
  return null;
}

export function drawPlayground(spot: Clearing, h: number, site: Site): void {
  const { mesh, details } = site;
  const { r } = spot;
  const [x, z] = [spot.x + site.dx, spot.z + site.dz];
  const turn = (h % 628) / 100;
  const [ux, uz] = [Math.cos(turn), Math.sin(turn)];
  const at = (u: number, v: number): P => [x + ux * u - uz * v, z + uz * u + ux * v];
  // The soft floor lies over the highest paving under it, or grass would show through.
  let paving = -Infinity;
  for (let a = 0; a < 24; a++) for (const d of [0, 0.35, 0.7, 1]) paving = Math.max(paving, site.city.pavingAt(spot.x + Math.cos(a * 0.262) * r * d, spot.z + Math.sin(a * 0.262) * r * d));
  const y = paving + 0.05;
  const set = pick(SETS, h).map(plain) as [Paint, Paint, Paint, Paint];
  const pen: Pen = { site, at, ux, uz, y, up: (u, v, t) => [at(u, v)[0], y + t, at(u, v)[1]], slide: set[0], panel: set[1], roof: set[2], post: set[3] };

  // A wavy edge, and pools of other colours in the floor.
  const wavy = (cu: number, cv: number, size: number, wave: number, n: number): P[] => Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    const d = size * (1 + Math.sin(a * 3 + (h % 7)) * wave + Math.sin(a * 2 + (h % 5)) * wave);
    return at(cu + Math.cos(a) * d, cv + Math.sin(a) * d);
  });
  const [base, second, third] = pick(FLOORS, h >>> 4);
  const edge = wavy(0, 0, r * 0.94, 0.035, 28);
  mesh.floor(edge, y, plain(base!));
  // No blades of grass come up through it.
  site.bare?.push(x, z, r + 0.3);
  mesh.walls(edge, y - 0.2, y, plain('#a7a397'));
  details.floor(wavy(-r * 0.25, 0, r * 0.52, 0.1, 22), y + 0.012, plain(second!));
  details.floor(wavy(-r * 0.25, 0, r * 0.2, 0.06, 14), y + 0.022, plain(third!));
  details.floor(wavy(r * 0.5, -r * 0.42, r * 0.24, 0.05, 14), y + 0.012, plain(third!));
  details.floor(wavy(r * 0.42, r * 0.45, r * 0.3, 0.07, 16), y + 0.012, plain(second!));

  tower(pen, -r * 0.3, 0, r, h);
  spring(pen, r * 0.5, -r * 0.42, h);
  if (r > 5.5) {
    if ((h >>> 9) % 3) swings(pen, r * 0.42, r * 0.45);
    else net(pen, r * 0.45, r * 0.4);
  }
  if (r > 7) {
    fitness(pen, r * 0.08, -r * 0.74, h);
    spring(pen, r * 0.72, -r * 0.1, h >>> 3);
  }
  // Seats for whoever is watching, looking in.
  for (const a of [0.2, 3.5]) {
    const [bu, bv] = [Math.cos(a) * (r * 0.84), Math.sin(a) * (r * 0.84)];
    bench(site, ...at(bu, bv), ux * -Math.sin(a) - uz * Math.cos(a), uz * -Math.sin(a) + ux * Math.cos(a), y);
  }
  // A lamp on a post at the edge, for the evenings.
  const [lx, lz] = at(Math.cos(1.9) * r * 0.9, Math.sin(1.9) * r * 0.9);
  mesh.walls(circle(lx, lz, 0.06, 6), y, y + 3.6, DARK);
  details.prism(circle(lx, lz, 0.2, 8), y + 3.6, y + 3.8, LAMP, DARK, true);
  site.blockers.circles.push([lx, lz, 0.12, y - 0.3, y + 3]);
  site.glow?.push(lx, y + 3.6, lz);
}

const rod = ({ site }: Pen, path: V3[], thick: number, paint: Paint, solid = false): void => (solid ? site.mesh : site.details).tube(path, thick, 5, paint);

/** Two decks at different heights with a bridge between them, a wavy slide, a steep one, and nets to climb. */
function tower(pen: Pen, cu: number, cv: number, r: number, h: number): void {
  const { site: { mesh, details }, at, up, ux, uz, y, slide, panel, roof, post } = pen;
  const big = r > 6;
  const decks: { u: number; v: number; high: number; roofed: boolean }[] = [{ u: cu, v: cv - (big ? 1.5 : 0), high: 1.5, roofed: true }];
  if (big) decks.push({ u: cu, v: cv + 1.7, high: 1.1, roofed: h % 2 === 0 });
  const half = 0.72;
  for (const d of decks) {
    for (const [a, b] of [[-half, -half], [half, -half], [half, half], [-half, half]] as const) mesh.walls(circle(...at(d.u + a, d.v + b), 0.065, 6), y, y + (d.roofed ? d.high + 2 : d.high + 1.05), post);
    mesh.prism(rectangle(...at(d.u, d.v), ux, uz, half + 0.05, half + 0.05), y + d.high - 0.1, y + d.high, DARK, DARK, true);
    if (!d.roofed) continue;
    const eaves = rectangle(...at(d.u, d.v), ux, uz, half + 0.35, half + 0.35);
    if (h % 3) mesh.pyramid(eaves, y + d.high + 1.9, up(d.u, d.v, d.high + 2.85), roof);
    else {
      // A half barrel.
      const arc = Array.from({ length: 7 }, (_, i) => (i / 6) * Math.PI);
      mesh.sheet(arc.map((a) => [up(d.u - Math.cos(a) * (half + 0.3), d.v + half + 0.3, d.high + 1.9 + Math.sin(a) * 0.75), up(d.u - Math.cos(a) * (half + 0.3), d.v - half - 0.3, d.high + 1.9 + Math.sin(a) * 0.75)]), roof, [0.1, 0.1], true);
    }
    mesh.floor(eaves, y + d.high + 1.9, roof, [], true);
  }
  const [first, other] = [decks[0]!, decks[1]];
  // Panels with a round window.
  const board = (u: number, v: number, along: boolean, high: number, paint: Paint): void => {
    const [cx, cz] = at(u, v);
    details.box(cx, cz, along ? ux : -uz, along ? uz : ux, half * 1.8, 0.05, y + high + 0.06, y + high + 0.78, paint, paint, true);
    for (const side of [0.032, -0.032]) {
      const ring = Array.from({ length: 10 }, (_, i): V3 => {
        const a = (i / 10) * Math.PI * 2 * (side > 0 ? 1 : -1);
        return along ? up(u + Math.cos(a) * 0.24, v + side, high + 0.44 + Math.sin(a) * 0.24) : up(u + side, v - Math.cos(a) * 0.24, high + 0.44 + Math.sin(a) * 0.24);
      });
      const c: V3 = along ? up(u, v + side, high + 0.44) : up(u + side, v, high + 0.44);
      ring.forEach((p, i) => details.quad(c, p, ring[(i + 1) % 10]!, c, slide, [0, 0, 0.1, 0.1]));
    }
  };
  board(first.u, first.v - half, true, first.high, panel);
  if (other) board(other.u, other.v + half, true, other.high, roof);
  else board(first.u, first.v + half, true, first.high, roof);

  chute(pen, first.u + half, first.v, first.high, 3.1, true);
  if (other) {
    chute(pen, other.u + half, other.v, other.high, 2.1, false);
    // The bridge, hung between the decks, with rails.
    const [v0, v1] = [first.v + half, other.v - half];
    const planks = [0, 0.25, 0.5, 0.75, 1].map((t): [number, number] => [v0 + (v1 - v0) * t, first.high + (other.high - first.high) * t - Math.sin(t * Math.PI) * 0.12]);
    mesh.sheet(planks.map(([v, t]) => [up(first.u + 0.45, v, t), up(first.u - 0.45, v, t)]), DARK, [0.1, 0.1], true);
    for (const side of [-0.5, 0.5]) for (const high of [0.45, 0.85]) rod(pen, planks.map(([v, t]) => up(first.u + side, v, t + high)), 0.022, slide);
  }
  // A net to climb on the back, and an arched ladder.
  const reach = 1.35;
  for (let i = 0; i <= 4; i++) rod(pen, [up(first.u - half - reach, first.v - 0.6 + i * 0.3, 0), up(first.u - half, first.v - 0.6 + i * 0.3, first.high)], 0.018, DARK);
  for (let i = 1; i <= 4; i++) rod(pen, [up(first.u - half - reach * (1 - i / 5), first.v - 0.6, (first.high * i) / 5), up(first.u - half - reach * (1 - i / 5), first.v + 0.6, (first.high * i) / 5)], 0.018, DARK);
  if (other) {
    const bow = [0, 0.3, 0.6, 0.85, 1].map((t): [number, number] => [other.u - half - 1.1 * Math.cos((t * Math.PI) / 2), (other.high + 0.05) * Math.sin((t * Math.PI) / 2)]);
    for (const side of [-0.4, 0.4]) rod(pen, bow.map(([u, t]) => up(u, other.v + side, t)), 0.035, panel);
    for (const [u, t] of bow.slice(1, -1)) rod(pen, [up(u, other.v - 0.4, t), up(u, other.v + 0.4, t)], 0.028, panel);
  }
  // What stops the bike: the decks, the feet of the slides and the net.
  const stop = (u: number, v: number, size: number): void => void pen.site.blockers.circles.push([...at(u, v), size, y - 0.3, y + 1.6]);
  for (const d of decks) stop(d.u, d.v, half + 0.1);
  stop(first.u - half - 0.6, first.v, 0.6);
}

/** A slide with raised sides, straight or wavy, that ends just over the floor. */
function chute({ site: { mesh }, up, slide }: Pen, u: number, v: number, high: number, long: number, waves: boolean): void {
  const n = waves ? 9 : 6;
  const line = Array.from({ length: n + 1 }, (_, i): [number, number] => {
    const t = i / n;
    const fall = t < 0.12 ? 1 : t > 0.86 ? 0.17 / high : 1 - ((t - 0.12) / 0.74) * (1 - 0.17 / high);
    return [u + t * long, high * fall + (waves ? Math.sin(t * Math.PI * 4) * 0.08 : 0)];
  });
  const across = [[-0.36, 0.24], [-0.3, 0.02], [-0.15, -0.02], [0.15, -0.02], [0.3, 0.02], [0.36, 0.24]] as const;
  mesh.sheet(line.map(([a, t]) => across.map(([b, lift]) => up(a, v - b, t + lift))), slide, [0.1, 0.1], true);
}

function swings(pen: Pen, su: number, sv: number): void {
  const { site: { details, blockers }, at, up, ux, uz, y, slide, post } = pen;
  for (const e of [-1.7, 1.7]) {
    for (const lean of [-0.75, 0.75]) rod(pen, [up(su + e, sv + lean, 0), up(su + e, sv, 2.35)], 0.05, post, true);
    blockers.circles.push([...at(su + e, sv), 0.3, y - 0.3, y + 2]);
  }
  rod(pen, [up(su - 1.75, sv, 2.35), up(su + 1.75, sv, 2.35)], 0.055, post);
  [-0.8, 0.8].forEach((e, i) => {
    const back = i ? 0.28 : 0;
    for (const k of [-0.22, 0.22]) rod(pen, [up(su + e + k, sv, 2.33), up(su + e + k, sv + back, 0.5 + back * 0.14)], 0.013, STEEL);
    details.box(...at(su + e, sv + back), ux, uz, 0.48, 0.2, y + 0.45 + back * 0.14, y + 0.5 + back * 0.14, slide, slide, true);
  });
}

/** A pyramid of ropes on a mast. */
function net(pen: Pen, u: number, v: number): void {
  const { up, at, y, slide, site } = pen;
  const [n, reach, high] = [6, 1.9, 2.9];
  rod(pen, [up(u, v, 0), up(u, v, high + 0.15)], 0.06, slide, true);
  const p = (i: number, t: number): V3 => up(u + Math.cos((i / n) * Math.PI * 2) * reach * (1 - t), v + Math.sin((i / n) * Math.PI * 2) * reach * (1 - t), high * t);
  for (let i = 0; i < n; i++) {
    rod(pen, [p(i, 0), p(i, 1)], 0.018, DARK);
    for (const t of [0.15, 0.32, 0.49, 0.66, 0.83]) rod(pen, [p(i, t), p(i + 1, t)], 0.014, plain('#a8402f'));
  }
  site.blockers.circles.push([...at(u, v), reach * 0.8, y - 0.3, y + 1.5]);
}

/** A horse, a car or a fish: a flat cut-out on each side of a seat, on a spring. */
function spring(pen: Pen, u: number, v: number, h: number): void {
  const { site: { mesh, details, blockers }, at, up, ux, uz, y, slide, panel, roof } = pen;
  const [side, seat] = h % 2 ? [slide, roof] : [panel, slide];
  mesh.turned(...at(u, v), [[0.17, y], [0.12, y + 0.1], [0.15, y + 0.2], [0.12, y + 0.3], [0.15, y + 0.42]], 7, DARK);
  const cut: P[] = h % 3 === 0 ? [[-0.5, 0.45], [0.45, 0.45], [0.6, 0.6], [0.58, 0.82], [0.35, 0.9], [0.2, 1.12], [-0.2, 1.12], [-0.35, 0.85], [-0.55, 0.8]]
    : [[-0.42, 0.45], [0.35, 0.45], [0.42, 0.75], [0.66, 0.95], [0.6, 1.12], [0.42, 1.24], [0.24, 1.05], [0.12, 0.8], [-0.3, 0.8], [-0.52, 0.98]];
  const middle: P = [0, 0.66];
  for (const w of [-0.17, 0.17]) {
    cut.forEach((p, i) => {
      const q = cut[(i + 1) % cut.length]!;
      const [a, b, c] = [up(u + middle[0], v + w, middle[1]), up(u + p[0], v + w, p[1]), up(u + q[0], v + w, q[1])];
      details.quad(a, b, c, a, side, [0, 0, 0.1, 0.1]);
      details.quad(a, c, b, a, side, [0, 0, 0.1, 0.1]);
    });
  }
  details.box(...at(u - 0.08, v), ux, uz, 0.4, 0.34, y + 0.62, y + 0.7, seat, seat, true);
  rod(pen, [up(u + 0.25, v - 0.32, 0.98), up(u + 0.25, v + 0.32, 0.98)], 0.022, STEEL);
  blockers.circles.push([...at(u, v), 0.35, y - 0.3, y + 1]);
}

/** Machines for the grown-ups: a bar to hang from, a leg press and a pair of wheels to turn. */
function fitness(pen: Pen, u: number, v: number, h: number): void {
  const { site: { details, blockers }, at, up, ux, uz, y } = pen;
  const [green, yellow] = [plain('#3f7f5a'), plain('#d3a83a')];
  const stop = (a: number, size: number): void => void blockers.circles.push([...at(u + a, v), size, y - 0.3, y + 1.8]);
  for (const e of [-0.55, 0.55]) {
    rod(pen, [up(u - 2.4 + e, v, 0), up(u - 2.4 + e, v, 2.2)], 0.045, green, true);
    stop(-2.4 + e, 0.1);
  }
  rod(pen, [up(u - 2.95, v, 2.15), up(u - 1.85, v, 2.15)], 0.025, STEEL);
  rod(pen, [up(u, v, 0), up(u, v, 1.6)], 0.06, green, true);
  for (const k of [-1, 1]) {
    details.box(...at(u + 0.62 * k, v), ux, uz, 0.42, 0.42, y + 0.45, y + 0.52, yellow, yellow, true);
    details.box(...at(u + 0.84 * k, v), ux, uz, 0.06, 0.42, y + 0.52, y + 1.05, yellow, yellow, true);
    rod(pen, [up(u + 0.05 * k, v, 1.1), up(u + 0.62 * k, v, 0.45)], 0.03, green);
    details.box(...at(u + 0.12 * k, v), ux, uz, 0.05, 0.4, y + 0.3, y + 0.6, DARK, DARK, true);
  }
  stop(0, 0.7);
  rod(pen, [up(u + 2.3, v, 0), up(u + 2.3, v, 1.35)], 0.05, green, true);
  for (const k of [-0.36, 0.36]) {
    const wheel = Array.from({ length: 13 }, (_, i): V3 => up(u + 2.3 + k + Math.cos((i / 12) * Math.PI * 2) * 0.3, v + 0.14, 1.25 + Math.sin((i / 12) * Math.PI * 2) * 0.3));
    rod(pen, wheel, 0.022, yellow);
    rod(pen, [wheel[1 + (h % 4)]!, wheel[7 + (h % 4) > 12 ? 7 : 7 + (h % 4)]!], 0.018, yellow);
  }
  rod(pen, [up(u + 1.94, v + 0.1, 1.25), up(u + 2.66, v + 0.1, 1.25)], 0.035, green);
  stop(2.3, 0.4);
}
