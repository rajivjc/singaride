/** The void deck: the open ground floor of a block, which a bike can ride through. */
import type { Site } from '../buildings/generic.ts';
import { hash, pick } from '../buildings/look.ts';
import type { Paint, V3 } from '../buildings/mesh.ts';
import { circle, rectangle, type P } from '../buildings/shape.ts';
import { CONCRETE, DARK, FLAT, LAMP, LEAF, STEEL, fits, hanging, lerp, lettering, plain, sidesOf, streetClear, type Side } from './kit.ts';
import { contained, spread } from './plan.ts';
import { CEILING, cores, type Work } from './work.ts';

const PILLAR = { along: 0.32, across: 0.95 };
/** Height of the darker paint that hides scuffs. */
const DADO = 1.25;
const TERRAZZO = plain('#a9a498');
const TIMBER = plain('#8a6a4c');

/** One thing on the deck, so that the next keeps its distance. */
interface Taken { x: number; z: number; along: number; across: number; waiting?: boolean }

/** Upright panel on a wall. `out` is how far it stands off. */
function panel(work: Work, s: { nx: number; nz: number }, x: number, z: number, wide: number, bottom: number, top: number, out: number, paint: Paint): void {
  const at = (d: number, y: number): V3 => [x + s.nz * d + s.nx * out, y, z - s.nx * d + s.nz * out];
  work.site.details.quad(at(-wide / 2, bottom), at(wide / 2, bottom), at(wide / 2, top), at(-wide / 2, top), paint);
}

export function voidDeck(work: Work, bottom: number): void {
  const { plan, site, box, base, wall, second, accent, inside } = work;
  const { mesh, details } = site;
  const { ux, uz } = box;
  const at = (u: number, v: number): P => [box.cx + ux * u - uz * v, box.cz + uz * u + ux * v];
  const level = plan.on ? base : bottom;
  const ceiling = level + CEILING;
  // Off the edge of a podium the pillars go on down to the ground.
  const onPodium = (x: number, z: number): boolean => !plan.on || contained(plan.on.ring, plan.on.holes, x - site.dx, z - site.dz);
  const foot = (x: number, z: number): number => (onPodium(x, z) ? level : site.city.groundAt(x - site.dx, z - site.dz));
  const clear = (x: number, z: number, room: number): boolean => (plan.on !== undefined && onPodium(x, z)) || streetClear(site, x, z, room);
  const within = (x: number, z: number): boolean => inside(x, z) && onPodium(x, z);
  const taken: Taken[] = [];
  const free = (x: number, z: number, room: number): boolean => !taken.some((t) => {
    const [dx, dz] = [x - t.x, z - t.z];
    return Math.abs(dx * ux + dz * uz) < t.along + room && Math.abs(-dx * uz + dz * ux) < t.across + room;
  });

  // The floor lies just over the paving, which is higher than the grass beside it.
  let floor = level;
  if (!plan.on) {
    const heights = spread(plan.ring, plan.holes, 8).map(([x, z]) => site.city.pavingAt(x, z)).sort((a, b) => a - b);
    floor = (heights[Math.floor(heights.length / 2)] ?? level) + 0.015;
    details.floor(work.ring, floor, { facade: 'void-floor', colour: '#b5ada0', seed: wall.seed! }, work.holes, false, [ux, uz]);
  }

  const lifts = cores(work);
  const core = { along: Math.min(4, box.along * 0.6), across: Math.min(2.4, box.across * 0.45) };
  lifts.forEach(([x, z], n) => {
    const from = foot(x, z);
    const long = sidesOf(rectangle(x, z, ux, uz, core.along, core.across));
    let front = true;
    long.forEach((s) => {
      const wide = s.length > core.across * 2 + 0.1;
      const m = lerp(s.a, s.b, 0.5);
      if (wide && front) {
        front = false;
        mesh.wall(s.a, s.b, from, ceiling, { ...wall, facade: 'lift-lobby', accent });
        // A number board hangs where people wait.
        const [sx, sz] = [m[0] + s.nx * 1.5, m[1] + s.nz * 1.5];
        details.box(sx, sz, ux, uz, 1.9, 0.08, ceiling - 0.6, ceiling - 0.12, second);
        for (const k of [1, -1]) lettering(details, `BLK ${plan.block.block}`, sx + s.nx * 0.01 * k, sz + s.nz * 0.01 * k, { nx: s.nx * k, nz: s.nz * k }, ceiling - 0.56, 0.4, { ...second, accent: 'white' }, 1.7);
        return;
      }
      if (wide) {
        // Behind the lifts: a painted wall on some blocks, the stairs on the others.
        mesh.wall(s.a, s.b, from, ceiling, plan.seed % 3 && n === 0 ? { ...wall, facade: 'mural', colour: work.soft.colour, accent } : wall);
        if (!(plan.seed % 3 && n === 0)) {
          panel(work, s, ...lerp(s.a, s.b, 0.22), 1, from, from + 2.1, 0.03, plain('#6d757a'));
          panel(work, s, ...lerp(s.a, s.b, 0.22), 0.5, from + 2.2, from + 2.4, 0.03, { ...LAMP, colour: '#5fa274' });
        }
        return;
      }
      mesh.wall(s.a, s.b, from, from + DADO, second);
      mesh.wall(s.a, s.b, from + DADO, ceiling, wall);
      if (s.length > 2.8) panel(work, s, ...m, 2.4, from + 1.3, from + 2.5, 0.04, { ...wall, facade: 'notices', accent });
    });
    taken.push({ x, z, ...core });
    // Room to wait for a lift.
    taken.push({ x, z, along: core.along, across: core.across + 1.4, waiting: true });
    // Letterboxes stand beside the lifts, with a bin next to them.
    for (const way of [1, -1]) {
      const [lx, lz] = [x + ux * (core.along + 2.4) * way, z + uz * (core.along + 2.4) * way];
      if (!fits(within, lx, lz, ux, uz, 1.4, 0.4) || !clear(lx, lz, 1.2) || !free(lx, lz, 0.4)) continue;
      mesh.box(lx, lz, ux, uz, 2.4, 0.4, floor + 0.35, floor + 1.55, { ...STEEL, facade: 'letterboxes', accent: 'aluminium' }, STEEL, true);
      mesh.box(lx, lz, ux, uz, 2.2, 0.25, floor, floor + 0.35, DARK);
      taken.push({ x: lx, z: lz, along: 1.2, across: 0.3 });
      const [bx, bz] = [lx + ux * 1.7 * way, lz + uz * 1.7 * way];
      if (within(bx, bz) && clear(bx, bz, 0.8)) {
        details.prism(circle(bx, bz, 0.24, 8), floor, floor + 0.85, plain('#3f7a4f'), DARK);
        site.blockers.circles.push([bx, bz, 0.24, floor - 0.3, floor + 0.85]);
        taken.push({ x: bx, z: bz, along: 0.3, across: 0.3 });
      }
      break;
    }
  });

  residentsRoom(work, { level: floor, ceiling, at, within, free, clear, taken });

  // Pillars in rows, blade-shaped, as wide as the walls they hold up.
  const rows = Math.max(2, Math.round((box.across * 2) / 6) + 1);
  const bays = Math.max(1, Math.round((box.along * 2) / 6.6));
  const row = (j: number): number => (j / (rows - 1) - 0.5) * 2 * (box.across - 0.9);
  const line = (i: number): number => (i / bays - 0.5) * 2 * (box.along - 0.5);
  const pillars: P[] = [];
  const solid = taken.filter((t) => !t.waiting);
  for (let i = 0; i <= bays; i++) {
    for (let j = 0; j < rows; j++) {
      const [x, z] = at(line(i), row(j));
      if (!fits(inside, x, z, ux, uz, 0.25, 0.55) || solid.some((t) => Math.abs((x - t.x) * ux + (z - t.z) * uz) < t.along + 0.6 && Math.abs(-(x - t.x) * uz + (z - t.z) * ux) < t.across + 0.6) || !clear(x, z, 0.9)) continue;
      const from = foot(x, z);
      const [half, deep] = [PILLAR.along / 2, PILLAR.across / 2];
      // The darker foot stands out a little, as a coat of tiles does.
      mesh.walls(rectangle(x, z, ux, uz, half, deep), from, ceiling, wall);
      details.walls(rectangle(x, z, ux, uz, half + 0.03, deep + 0.03), from, from + DADO, second);
      pillars.push([x, z]);
    }
    // A beam from pillar to pillar holds the homes up. It stops at the walls.
    const spans: [number, number][] = [];
    for (let v = -box.across; v < box.across; v += 1) {
      if (!within(...at(line(i), v)) || !within(...at(line(i), v + 1))) continue;
      const last = spans.at(-1);
      if (last && last[1] === v) last[1] = v + 1;
      else spans.push([v, v + 1]);
    }
    for (const [v0, v1] of spans) if (v1 - v0 > 1.5) hanging(details, ...at(line(i), (v0 + v1) / 2), -uz, ux, v1 - v0, 0.3, ceiling - 0.38, ceiling, plain('#c9c5b9'));
  }

  // Tube lights down the middle of every other bay, and a pipe along the ceiling.
  for (let i = 0; i < bays; i++) {
    const u = (line(i) + line(i + 1)) / 2;
    for (let j = 0; j + 1 < rows; j++) {
      const [x, z] = at(u, (row(j) + row(j + 1)) / 2);
      if ((i + j) % 2 || !within(x, z) || !free(x, z, 0)) continue;
      hanging(details, x, z, ux, uz, 1.3, 0.16, ceiling - 0.1, ceiling - 0.02, LAMP);
      site.glow?.push(x, ceiling, z);
    }
    const [x, z] = at(u, row(0) + 1.3);
    if (fits(within, x, z, ux, uz, box.along / bays, 0.2) && free(x, z, 0)) hanging(details, x, z, ux, uz, (box.along * 2) / bays, 0.09, ceiling - 0.2, ceiling - 0.11, STEEL);
  }

  furniture(work, { level: floor, ceiling, at, within, free, clear, taken }, pillars);
}

interface Deck {
  level: number;
  ceiling: number;
  at(u: number, v: number): P;
  within(x: number, z: number): boolean;
  free(x: number, z: number, room: number): boolean;
  clear(x: number, z: number, room: number): boolean;
  taken: Taken[];
}

const ROOMS = ["RESIDENTS' CORNER", 'CHILDCARE CENTRE', 'SENIOR ACTIVITY CENTRE', 'STUDENT CARE', 'STUDY CORNER'];

/** A residents' room or a childcare centre fills part of the deck where HDB's data lists one. */
function residentsRoom(work: Work, { level, ceiling, at, within, free, clear, taken }: Deck): void {
  const { plan, site: { mesh, details }, box, wall, second, accent } = work;
  if (!plan.block.uses?.includes('miscellaneous') || box.along <= 14) return;
  const { ux, uz } = box;
  const half = Math.min(8, box.along * 0.26);
  const deep = Math.max(2.2, box.across - 1.6);
  const end = plan.seed % 2 ? 1 : -1;
  for (const k of [1, 0.75, 0.55]) {
    for (let u = box.along - half * k - 1; u > 0; u -= 1.5) {
      const [x, z] = at(u * end, 0);
      const [along, across] = [half * k, deep * k];
      const room = rectangle(x, z, ux, uz, along, across);
      if (!fits(within, x, z, ux, uz, along, across) || !free(x, z, along + 1.8) || !room.every(([p, q]) => clear(p, q, 0.8)) || !clear(x, z, 3)) continue;
      const name = pick(ROOMS, plan.seed >>> 5);
      sidesOf(room).forEach((s: Side, i) => {
        const long = s.length > 5;
        mesh.wall(s.a, s.b, level, level + 1, second);
        mesh.wall(s.a, s.b, level + 1, ceiling, i === 1 || (!long && s.length > 3) ? { ...wall, facade: 'mural', colour: work.soft.colour, accent } : { ...wall, facade: long ? 'ribbon' : 'plain' }, { storeys: 1 });
        if (!long || i === 1) return;
        const door = lerp(s.a, s.b, 0.14);
        panel(work, s, ...door, 1.7, level, level + 2.2, 0.03, plain('#59656b'));
        for (const d of [-0.42, 0.42]) panel(work, s, door[0] + s.nz * d, door[1] - s.nx * d, 0.7, level + 0.9, level + 2.05, 0.05, { ...plain('#8fa3a8'), facade: 'metal' });
        const board = lerp(s.a, s.b, 0.5);
        panel(work, s, ...board, Math.min(s.length - 1, 6.4), ceiling - 0.62, ceiling - 0.16, 0.06, second);
        lettering(details, name, board[0] + s.nx * 0.05, board[1] + s.nz * 0.05, s, ceiling - 0.57, 0.36, { ...second, accent: 'white' }, Math.min(s.length - 1.4, 6));
      });
      taken.push({ x, z, along, across });
      return;
    }
  }
}

/** Tables, benches, bicycles and plants between the pillars. */
function furniture({ plan, site, box, second }: Work, deck: Deck, pillars: P[]): void {
  const { level, at, within, free, clear, taken } = deck;
  const { ux, uz } = box;
  const wanted = Math.min(7, Math.round(box.along / 5));
  for (let k = 0, n = 0; k < 70 && n < wanted; k++) {
    const h = hash(`${plan.seed}/table${k}`);
    const kind = n % 4;
    const [x, z] = at((((h % 997) / 997) * 2 - 1) * (box.along - 2.6), ((((h >>> 10) % 97) / 97) * 2 - 1) * Math.max(0, box.across - 1.8));
    const [along, across] = kind === 1 ? [1.5, 0.9] : [1.2, 1.2];
    if (!fits(within, x, z, ux, uz, along, across) || !free(x, z, 1.7) || !clear(x, z, 2)) continue;
    if (pillars.some(([px, pz]) => Math.hypot(px - x, pz - z) < 1.7)) continue;
    if (kind === 1) bicycles(site, x, z, ux, uz, level, h);
    else if (kind === 3) bench(site, x, z, ux, uz, level);
    else table(site, x, z, level, h);
    taken.push({ x, z, along, across });
    n++;
  }
  // Somebody's pots, against a few of the outer pillars.
  pillars.forEach(([x, z], i) => {
    const h = hash(`${plan.seed}/pot${i}`);
    if (h % 7) return;
    for (const d of [-0.62, 0.62]) {
      const [px, pz] = [x + ux * d, z + uz * d];
      if (!within(px, pz) || !clear(px, pz, 1) || !free(px, pz, 0.2)) continue;
      pot(site, px, pz, level, h >>> (d > 0 ? 4 : 8), second);
    }
  });
}

/** A pot with long leaves that arch outwards. */
export function pot({ details, blockers }: Site, x: number, z: number, y: number, h: number, glazed: Paint): void {
  details.prism(circle(x, z, 0.2, 7), y, y + 0.36, h % 3 ? plain('#8f5f49') : glazed, DARK);
  const leaves = 5;
  for (let i = 0; i < leaves; i++) {
    const a = (i / leaves) * Math.PI * 2 + (h % 13);
    const tall = 0.55 + ((h >>> (i % 5)) % 5) * 0.14;
    const reach = 0.3 + (i % 3) * 0.1;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const p = (out: number, side: number, up: number): V3 => [x + c * out - s * side, y + 0.34 + up, z + s * out + c * side];
    details.sheet([[p(0.02, -0.05, 0), p(0.02, 0.05, 0)], [p(reach * 0.55, -0.1, tall * 0.9), p(reach * 0.55, 0.1, tall * 0.9)], [p(reach * 1.4, -0.01, tall * 0.85), p(reach * 1.4, 0.01, tall * 0.85)]], LEAF, [0.2, 0.3], true);
  }
  blockers.circles.push([x, z, 0.22, y - 0.3, y + 0.9]);
}

function table({ details, seats, blockers }: Site, x: number, z: number, y: number, h: number): void {
  const chairs = h % 2 === 0;
  details.walls(circle(x, z, 0.16, 6), y, y + 0.68, CONCRETE);
  blockers.circles.push([x, z, 0.16, y - 0.3, y + 0.76]);
  details.prism(circle(x, z, 0.52, 12), y + 0.68, y + 0.76, TERRAZZO, TERRAZZO, true);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + (h % 10) / 7;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const [px, pz] = [x + c * 0.95, z + s * 0.95];
    if (chairs) details.walls(circle(px, pz, 0.11, 6), y, y + 0.4, TERRAZZO);
    else details.prism(circle(px, pz, 0.19, 8), y, y + 0.46, TERRAZZO);
    blockers.circles.push([px, pz, chairs ? 0.21 : 0.19, y - 0.3, y + 0.46]);
    if (chairs) {
      // A round seat with a bent steel back.
      details.prism(circle(px, pz, 0.21, 8), y + 0.4, y + 0.46, plain('#4a3f38'));
      const back = (t: number, up: number): V3 => [px + c * 0.2 * Math.cos(t) - s * 0.24 * Math.sin(t), y + up, pz + s * 0.2 * Math.cos(t) + c * 0.24 * Math.sin(t)];
      details.tube([back(-1.3, 0.46), back(-1.1, 0.8), back(0, 0.86), back(1.1, 0.8), back(1.3, 0.46)], 0.016, 3, STEEL);
    }
    seats?.push(px, y + 0.46, pz, Math.atan2(c, s));
  }
  // Squares for a game of chess.
  for (let i = 0; i < 16; i++) {
    if ((i + Math.floor(i / 4)) % 2) continue;
    const [p, q] = [x - 0.24 + (i % 4) * 0.12, z - 0.24 + Math.floor(i / 4) * 0.12];
    details.floor([[p, q], [p, q + 0.12], [p + 0.12, q + 0.12], [p + 0.12, q]], y + 0.765, DARK);
  }
}

export function bench({ mesh, details, seats }: Site, x: number, z: number, ux: number, uz: number, y: number): void {
  for (const u of [-0.65, 0.65]) mesh.box(x + ux * u, z + uz * u, ux, uz, 0.14, 0.42, y, y + 0.41, CONCRETE);
  for (const v of [-0.16, 0, 0.16]) details.box(x - uz * v, z + ux * v, ux, uz, 1.8, 0.13, y + 0.41, y + 0.46, TIMBER, TIMBER, true);
  // The sitters face across the bench.
  for (const u of [-0.45, 0.45]) seats?.push(x + ux * u, y + 0.46, z + uz * u, Math.atan2(uz, -ux));
}

const FRAMES = ['#b03a34', '#2f5f8f', '#3a3f43', '#4d8a66', '#c98a2b', '#d8d5cc'];

/** A steel rack with a few bicycles, each only as many triangles as it takes to be known for one. */
export function bicycles({ details, blockers }: Site, x: number, z: number, ux: number, uz: number, y: number, h: number): void {
  const spot = (u: number, v: number): P => [x + ux * u - uz * v, z + uz * u + ux * v];
  for (const v of [-0.25, 0.25]) details.box(...spot(0, v), ux, uz, 2.6, 0.05, y + 0.02, y + 0.07, STEEL);
  for (let i = 0; i < 4; i++) {
    const u = -1.1 + i * 0.72;
    const e = (v: number, up: number): V3 => [spot(u, v)[0], y + up, spot(u, v)[1]];
    details.tube([e(-0.25, 0.05), e(-0.25, 0.55), e(0.05, 0.55), e(0.05, 0.05)], 0.02, 3, STEEL);
    if ((h >>> i) % 4 === 0) continue;
    const paint = plain(pick(FRAMES, h >>> (i * 2)));
    for (const v of [-0.5, 0.5]) wheel(details, e, v);
    const [rear, crank, seat, head, front]: V3[] = [e(-0.5, 0.33), e(-0.05, 0.3), e(-0.18, 0.8), e(0.36, 0.78), e(0.5, 0.33)];
    details.tube([rear!, crank!, head!, seat!, crank!], 0.022, 3, paint);
    details.tube([rear!, seat!], 0.014, 3, paint);
    details.tube([front!, head!, e(0.31, 0.98)], 0.02, 3, paint);
    details.box(...spot(u, 0.3), ux, uz, 0.5, 0.05, y + 0.97, y + 1.01, DARK, DARK, true);
    details.box(...spot(u, -0.2), ux, uz, 0.14, 0.26, y + 0.84, y + 0.9, DARK, DARK, true);
    if ((h >>> (i + 6)) % 2) details.box(...spot(u, 0.52), ux, uz, 0.3, 0.24, y + 0.72, y + 0.95, STEEL, DARK, true);
  }
  for (const u of [-1, 0, 1]) blockers.circles.push([...spot(u, 0), 0.62, y - 0.3, y + 1]);
}

function wheel(details: Site['details'], e: (v: number, up: number) => V3, centre: number): void {
  const n = 8;
  const p = (i: number, r: number): V3 => e(centre + Math.cos((i / n) * Math.PI * 2) * r, 0.34 + Math.sin((i / n) * Math.PI * 2) * r);
  for (let i = 0; i < n; i++) {
    details.quad(p(i, 0.29), p(i, 0.34), p(i + 1, 0.34), p(i + 1, 0.29), DARK, FLAT);
    details.quad(p(i, 0.34), p(i, 0.29), p(i + 1, 0.29), p(i + 1, 0.34), DARK, FLAT);
  }
}
