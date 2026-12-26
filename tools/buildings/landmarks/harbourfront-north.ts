/**
 * The north side of Telok Blangah Road at HarbourFront, from street photos: the wall of
 * creepers with stairs below Seah Im food centre, the planted shelter and the grey station
 * building beside it, the open shed for coaches, and the rail works opposite the mall.
 *
 * In life the food centre stands on a terrace some three metres above the road. The land here
 * is level, so the wall stands in front of it instead, with a walk along its top.
 * Guessed: the backs of everything, and where things stand inside the works.
 */
import { lettering } from '../../hdb/kit.ts';
import { dice } from '../../shopfronts/kit.ts';
import type { Site } from '../generic.ts';
import type { V3 } from '../mesh.ts';
import { orient, tidy, type P, type Ring } from '../shape.ts';
import { lowest, sides, spot, type Side } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { LEAVES, ball, paint, steps } from './kit.ts';
import { streetBy } from './marina-kit.ts';
import { curve } from './orchard-kit.ts';
import { railing } from './sentosa-kit.ts';

const IVY = paint('#5f7f48', 'planting', 'moss');
const CONCRETE = paint('#aaa69b');
const RED = paint('#a8503f', 'metal');
const STEEL = paint('#b9bdbd', 'metal');
const YELLOW = paint('#e0a020', 'metal');
const WHITE = paint('#dfe0dd', 'metal');
const DARK = paint('#33373a');
const NET = paint('#4f8a78');
const HEDGE = paint('#6a8a44', 'planting', 'moss');

/** A box between two distances along a wall, `near` and `far` metres out from it. */
function block(site: Site, s: Side, from: number, to: number, near: number, far: number, low: number, high: number, p: ReturnType<typeof paint>, cap = p): void {
  const ring = orient([spot(s, from, near), spot(s, to, near), spot(s, to, far), spot(s, from, far)]);
  site.mesh.prism(ring, low, high, p, cap);
}

/** The wall below the food centre. */
function terrace(site: Site): void {
  const { mesh, details } = site;
  const ring = tidy(site.city.outline('103_108', 'abbdbe5c'), 1);
  const y = lowest(site, ring);
  const long = sides([[95, 264], [23, 213]])[0]!;
  // Whichever way round, the road is on the south side.
  const s = long.n[1] > 0 ? long : sides([long.b, long.a])[0]!;
  const top = y + 3.1;
  const [near, far] = [0.35, 1.9];
  const flip = s.t[0] < 0;
  /** Metres from the west end. */
  const at = (west: number): number => (flip ? s.length - west : west);
  const [west, east] = [-13, s.length + 9];
  const bar = (a: number, b: number, n0: number, n1: number, low: number, high: number, p: ReturnType<typeof paint>, cap = p): void =>
    block(site, s, Math.min(at(a), at(b)), Math.max(at(a), at(b)), n0, n1, low, high, p, cap);
  // The wall opens where the map has a path through it.
  const free = (a: number, b: number): boolean => steps(Math.ceil((b - a) * 2)).every((t) => [0, 0.8, 1.5].every((o) => !streetBy(site, spot(s, at(a + (b - a) * t), near + o), 0.4)));
  const pieces: [number, number][] = [];
  for (let u = west; u < east; u++) {
    if (!free(u, u + 1)) continue;
    const last = pieces.at(-1);
    if (last && last[1] === u) last[1] = u + 1; else pieces.push([u, u + 1]);
  }
  for (const [a, b] of pieces) {
    bar(a, b, near, far, y - 0.3, top, IVY, CONCRETE);
    bar(a, b, far - 0.3, far + 0.12, top, top + 0.14, CONCRETE);
    const line = [spot(s, at(a), far - 0.1), spot(s, at(b), far - 0.1)];
    railing(site, curve(flip ? [line[1]!, line[0]!] : line, 6, 0), 0, top + 0.1, false);
  }
  // Stairs down the face of the wall, with the hedge left open at the foot.
  const [rise, going] = [3.1 / 12, 0.42];
  const flights = [-12, 24, 60].map((u) => [0, 2, 4, 6, 8, -2, -4, -6].map((d) => u + d).find((v) => free(v - 0.5, v + 7))).filter((v) => v !== undefined);
  const deep = 1.35;
  for (const from of flights) {
    bar(from, from + 1.4, far, far + deep, y - 0.2, top, CONCRETE);
    for (let i = 0; i < 12; i++) bar(from + 1.4 + i * going, from + 1.4 + (i + 1) * going, far, far + deep, y - 0.2, top - (i + 1) * rise + 0.02, CONCRETE);
    const rail = [[from, top + 1], [from + 1.4, top + 1], [from + 1.4 + 12 * going, y + 1]].map(([u, h]): V3 => { const [x, z] = spot(s, at(u!), far + deep - 0.06); return [x, h!, z]; });
    details.tube(rail, 0.035, 5, STEEL);
    details.tube(rail.map(([x, h, z]): V3 => [x, h - 0.45, z]), 0.025, 4, STEEL);
    for (const u of steps(6)) {
      const run = 1.4 + u * 12 * going;
      const [x, z] = spot(s, at(from + run), far + deep - 0.06);
      const h = top - u * 3.1;
      details.box(x, z, 1, 0, 0.05, 0.05, h, h + 1, STEEL);
    }
  }
  const open = flights.map((from): [number, number] => [from - 0.4, from + 8.8]);
  const hedges: [number, number][] = [];
  let u = west;
  for (const [a, b] of open) { if (a > u) hedges.push([u, a]); u = b; }
  if (u < east) hedges.push([u, east]);
  for (const [a, b] of hedges) {
    for (const [c, d] of pieces) {
      const [from, to] = [Math.max(a, c), Math.min(b, d)];
      if (to - from > 1) bar(from, to, far + 0.15, far + 0.95, y - 0.1, y + 0.8, HEDGE);
    }
  }
  // Red metal along the front of the roof, broken by gaps where the grey roof shows.
  const panels: [number, number, string?][] = [[2, 27], [32, 58, 'FOOD CENTRE'], [63, s.length - 1]];
  for (const [a, b, name] of panels) {
    const face = [-0.4, -0.7].map((o, i): V3[] => [a, b].map((v) => { const [x, z] = spot(s, at(v), 1.6 + o); return [x, y + (i ? 7.6 : 5.2), z]; }));
    const [low, high] = flip ? face.map((row) => [...row].reverse()) : face;
    mesh.quad(low![0]!, low![1]!, high![1]!, high![0]!, RED, [0, 0, (b - a) / 3, 0.8]);
    mesh.quad(low![1]!, low![0]!, high![0]!, high![1]!, STEEL, [0, 0, (b - a) / 3, 0.8]);
    if (name) {
      const [x, z] = spot(s, at((a + b) / 2), 1.32);
      lettering(details, name, x, z, { nx: s.n[0], nz: s.n[1] }, y + 5.9, 1.05, paint('#a8503f', 'plain', 'white'), 14);
    }
  }
  // Thin poles for the strings of lamps.
  const lamp = paint('#f2e3bd', 'plain', 'lamp');
  for (let v = 2; v < s.length; v += 9) {
    const [x, z] = spot(s, at(v), 1.75);
    details.turned(x, z, [[0.045, top], [0.045, y + 7.7]], 5, STEEL);
  }
  for (let v = 2; v < s.length; v += 1.8) {
    const [x, z] = spot(s, at(v), 1.75);
    const sag = Math.sin((((v - 2) % 9) / 9) * Math.PI) * 0.35;
    details.turned(x, z, [[0.06, y + 7.5 - sag], [0.06, y + 7.62 - sag]], 5, lamp);
  }
}

/** A low shelter with creepers over its edge, and behind it the grey building with louvres. */
function station(site: Site): void {
  const { mesh, details } = site;
  const ring = tidy(site.city.outline('103_107', '39c515a2'), 0.4);
  const y = lowest(site, ring);
  const front = sides(ring).reduce((a, b) => (b.n[1] * b.length > a.n[1] * a.length ? b : a));
  const slab = ring;
  mesh.prism(slab, y + 2.9, y + 3.35, CONCRETE, HEDGE, true);
  // The dark room stands back from the edge.
  const room = orient([spot(front, 0.5, -3), spot(front, front.length - 0.5, -3), spot(front, front.length - 0.5, -11.5), spot(front, 0.5, -11.5)]);
  mesh.walls(room, y - 0.2, y + 2.95, DARK);
  for (let u = 0.6; u < front.length; u += 2.9) {
    const [x, z] = spot(front, u, -0.35);
    if (streetBy(site, [x, z], 0.4)) continue;
    mesh.box(x, z, front.t[0], front.t[1], 0.22, 0.22, y - 0.2, y + 2.95, CONCRETE);
  }
  const roll = dice('hbf/creeper');
  for (let u = 0.4, i = 0; u < front.length; u += 0.85, i++) {
    const [x, z] = spot(front, u, 0.05);
    ball(details, [x, y + 3.1 - roll(i) * 0.35, z], [0.65, 0.4 + roll(i + 50) * 0.3, 0.4], LEAVES, i, 6);
  }
}

/** Three floors of grey panels and car park openings, with a tower of louvres at one end. */
function plant(site: Site): void {
  const { mesh } = site;
  const ground = lowest(site, [[192, 198], [224, 208]]);
  const grey = paint('#a9aeb1', 'tiles', 'aluminium', 6);
  const [x0, x1, z0, z1] = [192, 216, 198, 208];
  const box: Ring = orient([[x0, z0], [x1, z0], [x1, z1], [x0, z1]]);
  mesh.walls(box, ground - 0.2, ground + 11, grey);
  mesh.floor(box, ground + 11, paint('#8f9496', 'roof'));
  for (const h of [4.2, 7.8]) mesh.wall([x0 + 1, z1 + 0.05], [x1 - 1, z1 + 0.05], ground + h, ground + h + 1.5, DARK);
  const tower: Ring = orient([[x1, z0 + 0.5], [x1 + 8, z0 + 0.5], [x1 + 8, z1 - 0.5], [x1, z1 - 0.5]]);
  mesh.walls(tower, ground - 0.2, ground + 12.5, paint('#c3c7c8', 'louvred', 'aluminium', 2));
  mesh.floor(tower, ground + 12.5, paint('#8f9496', 'roof'));
}

/** The curved shed where coaches wait, on posts striped yellow and black. */
function coaches(site: Site): void {
  const { mesh, details, blockers } = site;
  const ring = tidy(site.city.outline('104_107', '3a81e7e5'), 0.5);
  const y = lowest(site, ring);
  const [x0, x1, z0, z1] = [31, 60, 32, 42.5];
  const lift = (t: number): number => y + 4.1 + Math.sin((0.12 + t * 0.75) * Math.PI) * 1.1;
  const roof = (more: number): V3[][] => steps(6).map((t) => [x0, x1].map((x): V3 => [x, lift(t) + more, z1 + (z0 - z1) * t]));
  mesh.sheet(roof(0.12), paint('#7c868c', 'metal'), [9, 4]);
  mesh.sheet(roof(0).map((row) => [...row].reverse()), paint('#a7adae', 'metal'), [9, 4]);
  for (const x of steps(5).map((t) => x0 + 0.6 + t * (x1 - x0 - 1.2))) {
    details.tube(steps(6).map((t): V3 => [x, lift(t) - 0.12, z1 + (z0 - z1) * t]), 0.1, 5, DARK);
    for (const z of [z0 + 1.2, z1 - 1.2]) {
      if (streetBy(site, [x, z], 0.5)) continue;
      for (let i = 0; i < 9; i++) mesh.turned(x, z, [[0.13, y - 0.1 + i * 0.5], [0.13, y + 0.4 + i * 0.5]], 7, i % 2 ? DARK : YELLOW);
      blockers.circles.push([x, z, 0.16, y - 0.5, y + 4]);
    }
  }
}

/** Boards and a green net around a yard with a white shed, a yellow travelling crane, silos and cabins. */
function works(site: Site): void {
  const { mesh, details } = site;
  const y = lowest(site, [[80, 30], [120, 28]]);
  const boards = paint('#d9dbd8', 'metal');
  const blue = paint('#2f6f9f', 'metal');
  const fence: P[] = [[146, -26], [142.5, 33.6], [95, 36.4], [69, 39.2], [61, 24], [51, 10], [47, -4], [60, -14], [104, -22], [146, -26]];
  sides(fence).slice(0, -1).forEach((side, i) => {
    // Seen from outside. The walls are shown on both faces.
    const n = Math.max(1, Math.round(side.length / 6));
    for (let k = 0; k < n; k++) {
      const [a, b] = [spot(side, (side.length * k) / n), spot(side, (side.length * (k + 1)) / n)];
      const p = (i * 3 + k) % 5 === 2 ? blue : boards;
      for (const [q, r] of [[a, b], [b, a]] as const) mesh.wall(q, r, y - 0.2, y + 3, p);
      if (i > 0 && i < 4) for (const [q, r] of [[a, b], [b, a]] as const) mesh.wall(q, r, y + 3, y + 4.7, NET);
    }
  });
  // Tall sheets of steel towards the flats next door.
  const sheets = paint('#b4b4ab', 'metal');
  for (let k = 0; k < 13; k++) {
    const z = 12 - k * 2.9;
    mesh.box(141 + (k % 2) * 0.35, z, 0, 1, 2.9, 0.3, y - 0.2, y + 9.4 - k * 0.12, sheets);
  }
  // The white shed.
  mesh.box(76, 15, 1, -0.06, 12, 10, y, y + 11.5, WHITE, paint('#9ba1a3', 'metal'));
  for (let k = 0; k < 4; k++) details.box(70.2 + k * 3.9, 20.6, 1, -0.06, 0.12, 0.12, y, y + 11.4, paint('#9ba1a3', 'metal'));
  // Silos on legs.
  for (const [x, z] of [[92, 6], [95.4, 5.4], [98.8, 4.8]] as const) {
    mesh.turned(x, z, [[0.4, y + 2.6], [1.4, y + 4.2], [1.4, y + 10.4], [0.5, y + 11.2], [0, y + 11.3]], 12, WHITE);
    for (const a of [0.8, 2.4, 3.9, 5.5]) details.turned(x + Math.cos(a) * 1.25, z + Math.sin(a) * 1.25, [[0.08, y], [0.08, y + 4.3]], 4, STEEL);
  }
  // The crane runs north and south on two rails.
  const [cx, cz] = [116, 14];
  for (const dx of [-6.5, 6.5]) {
    for (const dz of [-5, 5]) mesh.tube([[cx + dx, y, cz + dz], [cx + dx * 0.96, y + 11, cz + dz * 0.45]], 0.3, 4, YELLOW);
    mesh.box(cx + dx, cz, 0, 1, 12, 0.7, y + 0.2, y + 0.9, YELLOW);
    details.tube([[cx + dx, y + 4.2, cz + 3.4], [cx + dx, y + 4.2, cz - 3.4]], 0.14, 4, YELLOW);
    details.tube([[cx + dx, y + 4.2, cz + 3.4], [cx + dx, y + 10.6, cz - 2.3]], 0.1, 4, YELLOW);
  }
  for (const dz of [-2, 2]) mesh.box(cx, cz + dz, 1, 0, 19, 0.8, y + 10.8, y + 12, YELLOW, YELLOW, true);
  mesh.box(cx + 1.5, cz, 1, 0, 3, 4.4, y + 12, y + 13.6, YELLOW, paint('#8c9294', 'metal'));
  details.tube([[cx + 1.5, y + 10.8, cz], [cx + 1.5, y + 5, cz]], 0.04, 3, DARK);
  // Cabins and boxes, some of them two high.
  const colours = ['#c9ccc9', '#3f77a8', '#b9bcb8', '#4c8a78', '#d8d9d4'];
  const cabins: [number, number, number, number][] = [[60, 4, 0, 2], [66.5, -4, 0, 1], [104, -10, 0, 2], [111, -11, 0, 2], [124, -14, 0, 1], [131, -14.5, 0, 2], [131, 25, 1, 1], [89, 24, 0, 1], [96, 26, 0, 1], [84, -9, 0, 2], [134, 5, 1, 2], [67, 28, 0, 1]];
  cabins.forEach(([x, z, turn, high], i) => {
    for (let k = 0; k < high; k++) mesh.box(x, z, turn ? 0 : 1, turn ? 1 : 0, 6, 2.5, y + k * 2.65, y + k * 2.65 + 2.6, paint(colours[(i + k) % colours.length]!, 'metal'));
  });
}

/** Balconies and gables on the front of HarbourLights, and the wall and covered path before it. */
function flats(site: Site): void {
  const { mesh, details, blockers } = site;
  const ring = tidy(site.city.outline('104_107', '7706ba10'), 0.4);
  const y = lowest(site, ring);
  const front = sides(ring).reduce((a, b) => (b.n[1] * b.length > a.n[1] * a.length ? b : a));
  const white = paint('#ecece8');
  const black = paint('#3d4246', 'metal');
  for (const share of [0.25, 0.77]) {
    const mid = front.length * share;
    for (const off of [-3.6, 3.6]) {
      for (let k = 1; k < 7; k++) {
        const h = y + 3.5 + (k - 1) * 3.2;
        const line = steps(6).map((t): P => spot(front, mid + off - 2 + t * 4, 0.35 + Math.sin(t * Math.PI) * 0.75));
        const slab = orient([...line, spot(front, mid + off + 2, 0), spot(front, mid + off - 2, 0)]);
        mesh.prism(slab, h, h + 0.22, black, black, true);
        for (const up of [0.45, 0.75, 1.05]) details.tube(line.map(([x, z]): V3 => [x, h + up, z]), 0.035, 4, black);
      }
    }
    // The gable: a low triangle over a cornice.
    const [a, b] = [spot(front, mid - 6, 0.35), spot(front, mid + 6, 0.35)];
    const [c, d] = [spot(front, mid - 6, -0.6), spot(front, mid + 6, -0.6)];
    const top = y + 24.2;
    const [m, n] = [spot(front, mid, 0.35), spot(front, mid, -0.6)];
    for (const [p, q, w] of [[a, b, m], [d, c, n]] as const) {
      // Its own corners for each face, or their light would even out to none.
      for (const face of [[p, w, q], [p, q, w]] as const) {
        const [i, j, k] = face.map((at) => mesh.vertex([at[0], at === w ? top + 2.4 : top, at[1]], [at === p ? 0 : at === q ? 3 : 1.5, at === w ? 0.6 : 0], white));
        mesh.triangle(i!, j!, k!);
      }
    }
    for (const [p, q] of [[a, c], [b, d]] as const) {
      details.quad([p[0], top, p[1]], [q[0], top, q[1]], [n[0], top + 2.4, n[1]], [m[0], top + 2.4, m[1]], white);
      details.quad([q[0], top, q[1]], [p[0], top, p[1]], [m[0], top + 2.4, m[1]], [n[0], top + 2.4, n[1]], white);
    }
  }
  // The wall towards the road, with a bed of shrubs behind and a covered path in front.
  const wall: [P, P] = [[152, 36.3], [234, 35.4]];
  const s = sides(wall)[0]!;
  const out = s.n[1] > 0 ? 1 : -1;
  const [brown, post] = [paint('#a39c90'), paint('#b9b4a9')];
  for (let u = 0; u < s.length - 1; u += 5.5) {
    const to = Math.min(s.length, u + 5.5);
    const ends = [spot(s, u, 0), spot(s, to, 0)];
    if (ends.some((q) => streetBy(site, q, 0.3)) || streetBy(site, spot(s, (u + to) / 2, 0), 0.3)) continue;
    block(site, s, u, to, -0.1, 0.1, y - 0.2, y + 2, brown);
    block(site, s, u - 0.2, u + 0.2, -0.22, 0.22, y - 0.2, y + 2.7, post);
    for (const h of [2.2, 2.4, 2.6]) details.tube([[ends[0]![0], y + h, ends[0]![1]], [ends[1]![0], y + h, ends[1]![1]]], 0.03, 4, black);
    for (let k = 0.8; k < to - u; k += 1.6) { const [x, z] = spot(s, u + k, -1.3 * out); ball(details, [x, y + 1.7, z], [1.1, 1.2, 0.9], LEAVES, u + k, 6); }
  }
  const [mx, mz] = spot(s, s.length / 2 - 4, 2.6 * out);
  mesh.box(mx, mz, s.t[0], s.t[1], s.length + 8, 2.7, y + 2.75, y + 2.9, paint('#d7dad9', 'metal'), undefined, true);
  for (let u = -7; u < s.length; u += 5.5) {
    const p = spot(s, u, 1.45 * out);
    if (streetBy(site, p, 0.3)) continue;
    mesh.turned(...p, [[0.07, y - 0.2], [0.07, y + 2.8]], 6, STEEL);
    blockers.circles.push([...p, 0.1, y - 0.5, y + 2.8]);
  }
}

/** On the island below the flyover: the station's white vent building with a rounded end, a white box with steps, and a green railing. */
function vents(site: Site): void {
  const { mesh, details } = site;
  const y = lowest(site, [[180, 58], [198, 64]]);
  const panels = paint('#d5d8d9', 'metal');
  const shape = (more: number): Ring => orient(Array.from({ length: 28 }, (_, i): P => {
    const a = (i / 28) * Math.PI * 2;
    const [c, z] = [Math.cos(a), Math.sin(a)];
    return [189 + Math.sign(c) * 7 + c * (4.2 + more), 60.5 + z * (4.2 + more)];
  }));
  const body = shape(0);
  mesh.walls(body, y - 0.2, y + 2.3, panels);
  mesh.walls(shape(-0.12), y + 2.3, y + 4.3, paint('#4a4038', 'louvred', 'aluminium', 1));
  mesh.prism(shape(0.12), y + 4.3, y + 5, panels, paint('#a9adae', 'roof'), true);
  mesh.box(136, 61.5, 1, -0.04, 11, 7, y - 0.2, y + 4.4, panels, paint('#a9adae', 'roof'));
  for (let i = 0; i < 6; i++) mesh.box(129.6 - i * 0.32, 61.5, 0, 1, 3.2, 0.34, y - 0.1, y + 1 - i * 0.17, CONCRETE);
  for (const z of [59.9, 63.1]) for (const h of [0.5, 0.95]) details.tube([[130.4, y + 1 + h, z], [129.6, y + 1 + h, z], [127.8, y + h, z]], 0.035, 5, panels);
  const green = paint('#3f8463', 'metal');
  const edge: P[] = [[84, 72.4], [100, 71.4], [120, 70.4], [140, 69.4], [160, 67.4], [180, 66.4], [194, 65.4]];
  for (const h of [0.15, 1]) details.tube(edge.map(([x, z]): V3 => [x, y + h, z]), 0.035, 4, green);
  for (const s of sides(edge).slice(0, -1)) for (let u = 0; u < s.length; u += 0.45) {
    const [x, z] = spot(s, u);
    const main = Math.round(u / 0.45) % 6 === 0;
    details.box(x, z, 1, 0, main ? 0.07 : 0.025, main ? 0.07 : 0.025, y, y + (main ? 1.08 : 1), green);
  }
}

const WORKS = {
  '104_107': ['df270e73', 'd9a26013', 'a4dbc368', 'f319f7cf', '67cb0cd8', '03017d6c', '5feac51d', '4bfd0011', '98991e8c', '5e04f85d'],
  '104_108': ['1c07bf1c', '4830521b', '94d38861', 'aaf0b587', '13c9e128', 'd43e5e06', 'e10c543d', '86229b45', '42e60dfe'],
};

export default {
  models: [
    { name: 'Wall of creepers below Seah Im food centre', tile: '103_108', build: terrace },
    { name: 'Grey station building behind HarbourFront', tile: '103_108', build: plant },
    { name: 'Planted shelter at HarbourFront station', tile: '103_107', build: station },
    { name: 'Coach shed at HarbourFront', tile: '104_107', build: coaches },
    { name: 'Front of HarbourLights', tile: '104_107', build: flats },
    { name: 'Vent building below the flyover', tile: '104_107', build: vents },
    { name: 'Rail works opposite the mall', tile: '104_107', build: works },
  ],
  corrections: {
    ...Object.fromEntries(Object.values(WORKS).flat().map((id) => [id, { hide: true, why: 'A cabin inside the rail works, modelled by hand in harbourfront-north.ts' }])),
    '39c515a2': { hide: true, why: 'A planted shelter, modelled by hand in harbourfront-north.ts' },
    '3a81e7e5': { hide: true, why: 'An open shed for coaches, modelled by hand in harbourfront-north.ts' },
    '8b015fc5': { hide: true, why: 'Part of the grey station building in harbourfront-north.ts' },
    '771116a6': { height: 3.4, floors: 1, look: { kind: 'block', wall: 'plain', colour: '#d6d6d0', accent: 'aluminium', street: null, roof: 'flat', roofColour: '#4f8a78', banners: false }, why: 'A low site office in the photos from the flyover' },
    e3b0b778: { height: 3.4, floors: 1, look: { kind: 'block', wall: 'plain', colour: '#d6d6d0', accent: 'aluminium', street: null, roof: 'flat', roofColour: '#6f8fae', banners: false }, why: 'A low site office in the photos from the flyover' },
  },
} satisfies Landmark;
