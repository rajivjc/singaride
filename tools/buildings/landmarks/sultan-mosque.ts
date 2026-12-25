/**
 * Sultan Mosque, Kampong Glam (Swan & Maclaren, 1932).
 *
 * The plan, the 29 m domes and minarets and the 12 m walls come from the map.
 * Windows, mouldings, pinnacles and colours follow photographs of the real one.
 */
import type { Site } from '../generic.ts';
import { WallFace, course, faces, type Opening } from '../arches.ts';
import type { Mesh, Paint, V3 } from '../mesh.ts';
import { circle, type P, type Ring } from '../shape.ts';
import type { Landmark } from './index.ts';
import { groundAt, paint } from './kit.ts';

const WALL = paint('#e9e3d3');
const TRIM = paint('#efeadc');
const DARK = paint('#5f5855');
const CREST = paint('#6d6d70');
const OCHRE = paint('#c8932f');
const TIMBER = paint('#a97f4c');
const LOUVRE = paint('#cfc8b4');
const IRON = paint('#24282a');
const STONE: Paint = { facade: 'roof', colour: '#a9a498' };
const TILES: Paint = { facade: 'metal', colour: '#43655a' };
const EAVE: Paint = { facade: 'metal', colour: '#8f9290' };
const COPPER: Paint = { facade: 'metal', colour: '#96694f' };
const GOLD: Paint = { facade: 'gold', colour: '#d9a441' };
const BOTTLES = paint('#1d2023');

/** The mosque's own axes: u runs from the west dome to the east one, v towards Arab Street. */
const CENTRE: P = [135.885, 124.385];
const U: P = [0.9179, 0.3972];
const spot = ([u, v]: P): P => [CENTRE[0] + U[0] * u - U[1] * v, CENTRE[1] + U[1] * u + U[0] * v];
const plan = (points: P[]): Ring => points.map(spot);

const TOP = 12;
const HIGH = 17;
const MINARETS: P[] = [[23.2, 18.2], [23.2, -18], [-20.2, 18], [-20.1, -17.6]];

const window = (s: number, y: number, width: number, height: number, more: Partial<Opening> = {}): Opening => ({
  s, y, width, height, kind: 'pointed', deep: 0.3, fill: 'glass', band: 0.14, leaves: { wood: TIMBER, stone: TRIM }, ...more,
});
/** The wide, low arches of the ground floor, with pale louvres behind them. */
const low = (s: number, y: number, width: number, height: number): Opening => ({
  s, y, width, height, kind: 'pointed', deep: 0.4, fill: LOUVRE, band: 0.2, bars: { across: 3, up: 3, paint: DARK },
});

/** Where the two storeys meet, marked by a yellow band all the way round. */
const STOREY = 6.9;
function band(site: Site, wall: WallFace, s0 = 0, s1 = wall.length): void {
  wall.block(site.mesh, s0, s1, STOREY, STOREY + 0.2, 0.17, OCHRE);
  wall.block(site.details, s0, s1, STOREY + 0.2, STOREY + 0.27, 0.23, OCHRE);
  wall.block(site.details, s0, s1, 6.05, 6.17, 0.08, DARK);
}

/** A slim white shaft with a dark spire, one of dozens round the roof. */
function pinnacle(site: Site, [x, z]: P, y: number, tall = 1.7): void {
  const r = 0.27;
  const s = y + tall;
  site.mesh.turned(x, z, [[r, y - 1], [r * 0.86, s]], 6, TRIM);
  site.mesh.turned(x, z, [[r * 0.8, s - 0.12], [r * 1.35, s + 0.08], [r * 0.7, s + 0.24], [r * 0.95, s + 0.42], [r * 0.7, s + 0.62], [0, s + 1.55]], 6, DARK);
  site.details.turned(x, z, [[r * 1.02, s - 0.34], [r * 1.12, s - 0.26], [r * 0.98, s - 0.2]], 6, DARK);
}

/** A sloping canopy on brackets over the upper windows. */
function canopy(site: Site, wall: WallFace, bays: number): void {
  const { mesh, details } = site;
  const [s0, s1, out] = [0.25, wall.length - 0.25, 1.15];
  const q = (a: V3, b: V3, c: V3, d: V3, p: Paint): void => mesh.panel(a, b, c, d, p);
  q(wall.at(s0, 10.62, out), wall.at(s1, 10.62, out), wall.at(s1, 11.2, 0), wall.at(s0, 11.2, 0), EAVE);
  q(wall.at(s0, 10.5, out), wall.at(s1, 10.5, out), wall.at(s1, 10.62, out), wall.at(s0, 10.62, out), CREST);
  q(wall.at(s0, 11.0, 0), wall.at(s1, 11.0, 0), wall.at(s1, 10.5, out), wall.at(s0, 10.5, out), TRIM);
  for (let i = 0; i <= bays; i++) {
    const s = Math.min(s1 - 0.1, Math.max(s0 + 0.1, (i / bays) * wall.length));
    wall.block(details, s - 0.08, s + 0.08, 10.3, 10.75, 0.7, TRIM);
    wall.block(details, s - 0.08, s + 0.08, 9.95, 10.3, 0.4, TRIM);
  }
}

/** Two storeys: a wide arch below, and a pair of shuttered windows above. */
function bays(site: Site, wall: WallFace, count: number, top = TOP): void {
  const { mesh, details } = site;
  const step = wall.length / count;
  const pair = step > 2.6 ? [-step * 0.215, step * 0.215] : [0];
  const w = Math.min(0.98, step * 0.4);
  for (let i = 0; i < count; i++) {
    const s = (i + 0.5) * step;
    const wide = Math.min(2.3, step - 1.1);
    wall.pierced(mesh, details, i * step, s + step / 2, 0, STOREY, [low(s, 1.1, wide, Math.min(4, wide * 1.7))], WALL, DARK);
    wall.pierced(mesh, details, i * step, s + step / 2, STOREY, top, pair.map((d) => window(s + d, 7.3, w, 3)), WALL, DARK);
    if (step > 2.6) wall.frame(details, s - step / 2 + 0.4, s + step / 2 - 0.4, 0.55, 5.75, 0.09, DARK);
  }
  for (let i = 0; i <= count; i++) {
    const s = Math.min(wall.length - 0.22, Math.max(0.22, i * step));
    wall.block(mesh, s - 0.22, s + 0.22, 0, top - 0.2, 0.14, TRIM);
    wall.block(details, s - 0.3, s + 0.3, 0, 0.5, 0.2, DARK);
  }
  band(site, wall);
  if (wall.length > 9) canopy(site, wall, count);
}

/** A dark moulding and spade-shaped cresting round the top of a block, with pinnacles at the corners named. */
function crown(site: Site, ring: Ring, base: number, top: number, corners: number[] = [], size = 0.92): void {
  course(site.mesh, ring, base + top - 0.22, base + top + 0.06, 0.2, DARK);
  course(site.details, ring, base + top - 0.4, base + top - 0.22, 0.1, CREST);
  faces(ring, base).forEach((wall) => {
    wall.merlons(site.details, 0, wall.length, top + 0.06, size, CREST, 0.12);
    // The inner face of the parapet, seen across the roof.
    const [a, b] = [wall.at(0, 0, -0.2), wall.at(wall.length, 0, -0.2)];
    site.mesh.wall([b[0], b[2]], [a[0], a[2]], base + top - 0.9, base + top + 0.06, WALL);
    const y = top + 0.06;
    site.mesh.quad(wall.at(0, y), wall.at(wall.length, y), wall.at(wall.length, y, -0.2), wall.at(0, y, -0.2), DARK, [0, 0, 0.1, 0.1]);
  });
  for (const i of corners) pinnacle(site, ring[i]!, base + top);
  site.mesh.floor(ring, base + top - 0.9, STONE);
}

/** Small leaves hanging from a dome's collar. */
function scallops(mesh: Mesh, [x, z]: P, y: number, radius: number, drop: number, n: number): void {
  const at = (a: number, r: number, h: number): V3 => [x + Math.cos(a) * r, h, z - Math.sin(a) * r];
  for (let i = 0; i < n; i++) {
    const [a, b] = [i, i + 1].map((k) => (k / n) * Math.PI * 2) as [number, number];
    const v = [at(a, radius, y), at((a + b) / 2, radius * 1.08, y - drop), at(b, radius, y)].map((p) => mesh.vertex(p, [0, 0], GOLD)) as [number, number, number];
    mesh.triangle(v[0], v[1], v[2]);
    mesh.triangle(v[0], v[2], v[1]);
  }
}

/** The crescent lies open side up, facing the street, with a star inside. */
function crescent(details: Mesh, [x, z]: P, c: number, k: number): void {
  const face = new WallFace([x + U[1] * 2, z - U[0] * 2], [x - U[1] * 2, z + U[0] * 2], 0);
  const moon: P[] = [];
  const n = 12;
  for (let i = 0; i <= n; i++) {
    const a = Math.PI * (0.32 - (1.64 * i) / n);
    moon.push([2 + Math.cos(a) * k * 1.35, c + Math.sin(a) * k * 1.35]);
  }
  for (let i = n - 1; i > 0; i--) {
    const a = Math.PI * (0.32 - (1.64 * i) / n);
    moon.push([2 + Math.cos(a) * k * 1.02, c + k * 0.28 + Math.sin(a) * k * 1.02]);
  }
  face.cutout(details, moon, -0.04, 0.04, GOLD);
  const star = Array.from({ length: 10 }, (_, i): P => {
    const a = Math.PI / 2 - (i / 10) * Math.PI * 2;
    const r = (i % 2 ? 0.2 : 0.48) * k;
    return [2 + Math.cos(a) * r, c + k * 0.45 + Math.sin(a) * r];
  });
  face.cutout(details, star, -0.04, 0.04, GOLD);
}

/** The drum under a great dome, its belt of glass bottle ends, and the dome itself. */
function greatDome(site: Site, centre: P, base: number): void {
  const { mesh, details } = site;
  const R = 5.2;
  const y = base + HIGH - 0.9;
  const belt = y + 2;
  mesh.turned(...centre, [[R * 0.9, y], [R * 0.86, belt]], 32, DARK);
  mesh.turned(...centre, [[R * 0.875, belt], [R * 0.85, belt + 1.35]], 32, BOTTLES);
  // The bottles were given by poorer members of the congregation.
  const rows = 4;
  for (let row = 0; row < rows; row++) {
    const n = 48;
    for (let i = 0; i < n; i++) {
      const a = ((i + (row % 2) / 2) / n) * Math.PI * 2;
      const [c, s] = [Math.cos(a), -Math.sin(a)];
      const [r, h, w] = [R * 0.88, belt + 0.2 + row * 0.32, 0.13];
      const at = (side: number, up: number, out: number): V3 => [centre[0] + c * (r + out) + s * side, h + up, centre[1] + s * (r + out) - c * side];
      const tint = paint((['#2c3436', '#232a2c', '#39423f'] as const)[(i * 7 + row) % 3]!);
      const tip = details.vertex(at(0, 0, 0.08), [0, 0], tint);
      const rim = [0, 1, 2, 3].map((k) => details.vertex(at(-Math.cos((k / 4) * Math.PI * 2) * w, Math.sin((k / 4) * Math.PI * 2) * w, 0), [0, 0], tint));
      rim.forEach((v, k) => details.triangle(tip, v, rim[(k + 3) % 4]!));
    }
  }
  // Nearly a ball, drawn in at the foot, with only a hint of a point.
  const foot = belt + 1.35;
  const shape: P[] = [
    [0.87, 0], [0.85, 0.03], [0.925, 0.14], [0.98, 0.3], [1, 0.48], [0.985, 0.66], [0.93, 0.85], [0.83, 1.03], [0.69, 1.18], [0.52, 1.3], [0.33, 1.4],
  ];
  mesh.turned(...centre, shape.map(([r, h]): P => [r * R, foot + h * R]), 40, GOLD, [10, 3]);
  const top = foot + 1.39 * R;
  mesh.turned(...centre, [[1.75, top - 0.05], [1.85, top + 0.08], [1.4, top + 0.22], [0.95, top + 0.6], [0.6, top + 1.05], [0.3, top + 1.4], [0.12, top + 1.7], [0.08, top + 4.1]], 16, GOLD);
  scallops(details, centre, top + 0.05, 1.8, 0.3, 26);
  scallops(details, centre, top + 0.7, 0.98, 0.18, 16);
  for (const [h, r] of [[1.75, 0.3], [2.35, 0.2], [2.85, 0.26], [3.5, 0.16]] as const) {
    details.turned(...centre, [[0.05, top + h - r], [r * 0.8, top + h - r * 0.5], [r, top + h], [r * 0.8, top + h + r * 0.5], [0.05, top + h + r]], 10, GOLD);
  }
  crescent(details, centre, top + 4.6, 0.42);
}

/** An open eight-sided kiosk under a wide sloping eave and a low gold cap. */
function kiosk(site: Site, centre: P, y: number, radius: number, tall: number): void {
  const { mesh, details } = site;
  const ring = circle(...centre, radius, 8);
  faces(ring, y).forEach((wall) => {
    const open: Opening = { s: wall.length / 2, y: 0, width: wall.length * 0.66, height: tall * 0.84, kind: 'foil', deep: 0.16, fill: 'open' };
    wall.pierced(mesh, details, 0, wall.length, 0, tall, [open], TRIM, TRIM);
  });
  // The far side is seen through the arches, so close it with a dim core.
  mesh.walls(circle(...centre, radius * 0.62, 8), y, y + tall, paint('#8d8a80'));
  course(details, ring, y + tall * 0.42, y + tall * 0.42 + 0.09, 0.05, DARK);
  const eave = circle(...centre, radius * 1.72, 8);
  const t = y + tall;
  mesh.prism(eave, t - 0.28, t - 0.16, CREST, TRIM, true);
  mesh.loft(eave, t - 0.16, circle(...centre, radius * 0.95, 8), t + 0.3, EAVE);
  const r = radius * 0.95;
  const cap: P[] = [[1, 0], [0.98, 0.22], [0.87, 0.48], [0.66, 0.7], [0.42, 0.83], [0.47, 0.88], [0.34, 0.95], [0.18, 1.1], [0.07, 1.3], [0.05, 2.3], [0, 2.4]];
  mesh.turned(...centre, cap.map(([a, h]): P => [a * r, t + 0.3 + h * r]), 16, GOLD, [8, 3]);
  scallops(details, centre, t + 0.3 + r * 0.87, r * 0.46, r * 0.1, 14);
  for (const [h, b] of [[1.38, 0.13], [1.7, 0.09], [2.0, 0.11]] as const) {
    details.turned(...centre, [[0.03, h - b], [b, h], [0.03, h + b]].map(([a, c]): P => [a! * r, t + 0.3 + c! * r]), 8, GOLD);
  }
}

function minaret(site: Site, at: P): void {
  const { mesh, details } = site;
  const centre = spot(at);
  const base = groundAt(site, ...centre);
  const ring = (r: number): Ring => circle(...centre, r, 8);
  mesh.walls(ring(1.95), base, base + 0.7, DARK);
  mesh.walls(ring(1.8), base + 0.5, base + TOP, WALL);
  course(mesh, ring(1.8), base + STOREY, base + STOREY + 0.22, 0.16, OCHRE);
  course(details, ring(1.8), base + 6.05, base + 6.2, 0.1, DARK);
  // A crested collar where the shaft clears the roof.
  mesh.loft(ring(1.8), base + TOP - 0.7, ring(2.35), base + TOP + 0.1, TRIM);
  mesh.prism(ring(2.42), base + TOP + 0.1, base + TOP + 0.3, DARK, DARK);
  faces(ring(2.42), base).forEach((wall) => wall.merlons(details, 0, wall.length, TOP + 0.3, 0.8, CREST, 0));

  mesh.loft(ring(1.5), base + TOP, ring(1.42), base + 21.6, WALL);
  course(mesh, ring(1.42), base + 21.5, base + 21.65, 0.08, DARK);
  mesh.loft(ring(1.42), base + 21.65, ring(2.2), base + 22.75, TRIM);
  const deck = ring(2.2);
  mesh.prism(deck, base + 22.75, base + 22.9, TRIM, STONE);
  faces(deck, base + 22.9).forEach((wall, i) => {
    const l = wall.length;
    wall.block(mesh, 0, l, 0, 1.05, 0, TRIM, -0.12);
    wall.block(details, -0.02, l + 0.02, 1.05, 1.15, 0.05, DARK, -0.16);
    // A square of pierced ironwork in the middle of each side.
    wall.plate(details, [[l * 0.27, 0.16], [l * 0.73, 0.16], [l * 0.73, 0.94], [l * 0.27, 0.94]], 0.015, IRON);
    wall.plate(details, circle(l / 2, 0.55, 0.3, 8), 0.03, TRIM, [circle(l / 2, 0.55, 0.2, 8)]);
    // The brackets below it stand on the corners of the shaft.
    const [a, b] = [ring(1.42)[i]!, ring(2.2)[i]!];
    details.tube([[a[0], base + 21.75, a[1]], [(a[0] + b[0]) / 2, base + 22, (a[1] + b[1]) / 2], [b[0], base + 22.7, b[1]]], 0.11, 4, TRIM);
  });
  kiosk(site, centre, base + 22.9, 1.2, 2.9);
}

/** Two dark lines with a chain of diamonds between them, as on the street fronts. */
function lattice(site: Site, wall: WallFace, a: P, b: P): void {
  const { mesh, details } = site;
  const upright = a[0] === b[0];
  const w = 0.24;
  const long = upright ? b[1] - a[1] : b[0] - a[0];
  const at = (along: number, side: number): P => (upright ? [a[0] - side, a[1] + along] : [a[0] + along, a[1] + side]);
  for (const side of [-w, w]) {
    const [p, q] = [at(0, side), at(long, side)];
    wall.block(mesh, Math.min(p[0], q[0]) - 0.045, Math.max(p[0], q[0]) + 0.045, Math.min(p[1], q[1]) - 0.045, Math.max(p[1], q[1]) + 0.045, 0.07, DARK);
  }
  const n = Math.round(long / 0.62);
  const step = long / n;
  for (let i = 0; i < n; i++) {
    const diamond = (k: number): P[] => [at((i + 0.5 - 0.5 * k) * step, 0), at((i + 0.5) * step, w * k), at((i + 0.5 + 0.5 * k) * step, 0), at((i + 0.5) * step, -w * k)];
    wall.plate(details, diamond(1), 0.05, DARK, [diamond(0.62)]);
  }
}

/** A curved copper roof on columns, over the doors on Bussorah Street. */
function entrance(site: Site, wall: WallFace): void {
  const { mesh, details } = site;
  const m = wall.length / 2;
  const [half, out] = [3.5, 3];
  const flat = (s: number, o: number): P => { const [x, , z] = wall.at(s, 0, o); return [x, z]; };
  const slab = (k: number): Ring => [flat(m - half * k, 0), flat(m + half * k, 0), flat(m + half * k, out * k), flat(m - half * k, out * k)];
  const base = wall.at(0, 0)[1];
  const y = (h: number): number => base + h;
  const facing = slab(1).reverse();
  mesh.prism(facing, y(0), y(0.3), paint('#b9b3a4'), paint('#c9c3b4'));
  // The eave dips outwards, and the roof swells over it.
  const levels: [number, number][] = [[1.14, 3.55], [1.02, 3.85], [0.98, 4.35], [0.88, 4.85], [0.7, 5.25], [0.44, 5.5], [0.1, 5.62]];
  mesh.floor(slab(1.14).reverse(), y(3.5), TRIM, [], true);
  mesh.walls(slab(1.14).reverse(), y(3.43), y(3.55), DARK);
  for (let i = 0; i + 1 < levels.length; i++) {
    const [[a, p], [b, q]] = [levels[i]!, levels[i + 1]!];
    mesh.loft(slab(a).reverse(), y(p), slab(b).reverse(), y(q), COPPER);
  }
  const front = new WallFace(flat(m - half * 0.94, out * 0.94), flat(m + half * 0.94, out * 0.94), base);
  const n = 3;
  const step = front.length / n;
  front.pierced(mesh, details, 0, front.length, 2, 3.5, Array.from({ length: n }, (_, i): Opening => ({
    s: (i + 0.5) * step, y: 2, width: step - 0.36, height: 1.2, kind: 'foil', deep: 0.2, fill: 'open', band: 0.09,
  })), TRIM, DARK);
  for (let i = 0; i <= n; i++) {
    for (const o of i % n === 0 ? [0.94, 0.45] : [0.94]) {
      const [x, z] = flat(m - half * 0.94 + i * step, out * o - 0.1);
      mesh.turned(x, z, [[0.24, y(0.3)], [0.24, y(0.55)], [0.15, y(0.62)], [0.13, y(1.8)], [0.24, y(2.02)], [0.18, y(3.5)]], 8, TRIM);
      details.turned(x, z, [[0.2, y(1.72)], [0.23, y(1.78)], [0.2, y(1.84)]], 8, OCHRE);
    }
  }
}

/** One of the two domed ends, whose middle projects towards the street. */
function end(site: Site, base: number, side: 1 | -1): void {
  const { mesh, details } = site;
  const [far, near] = [30, 19].map((u) => u * side) as [number, number];
  const block = plan(side > 0 ? [[far, 5.4], [far, -5.4], [near, -5.4], [near, 5.4]] : [[far, -5.4], [far, 5.4], [near, 5.4], [near, -5.4]]);
  const [front, right, back, left] = faces(block, base) as [WallFace, WallFace, WallFace, WallFace];
  const middle = front.length / 2;
  const TALL = 13.1;

  // Towards Bussorah Street three scalloped arches stand over a balcony. On North Bridge Road one great window fills the frame.
  const door = (s: number, width: number, height: number): Opening => ({
    s, y: 0.3, width, height, kind: 'pointed', deep: 0.6, fill: TIMBER, band: 0.18, bars: { across: 4, up: 4, paint: DARK },
  });
  const openings: Opening[] = side > 0
    ? [door(middle - 2, 1.4, 2.9), door(middle, 1.6, 3), door(middle + 2, 1.4, 2.9),
      ...[-1.62, 0, 1.62].map((d) => window(middle + d, 8.1, 1.3, 4, { kind: 'foil', deep: 0.45, band: 0.16 }))]
    : [door(middle, 2.2, 3.7),
      { s: middle, y: 5, width: 3.2, height: 6, kind: 'pointed', deep: 0.5, fill: 'glass', band: 0.28, bars: { across: 5, up: 6, paint: TIMBER } }];
  front.pierced(mesh, details, 0, front.length, 0, HIGH, openings, WALL, DARK);
  const f = 3.15;
  lattice(site, front, [middle - f, 0.6], [middle - f, TALL]);
  lattice(site, front, [middle + f, 0.6], [middle + f, TALL]);
  lattice(site, front, [middle - f, TALL], [middle + f, TALL]);
  band(site, front, 0, middle - f - 0.35);
  band(site, front, middle + f + 0.35, front.length);
  for (const s of [0.3, front.length - 0.3]) front.block(mesh, s - 0.3, s + 0.3, 0, HIGH - 0.2, 0.18, TRIM);
  for (const d of [-1, 1]) {
    // Blank panels either side of the frame.
    const s = middle + d * 4.3;
    front.frame(details, s - 0.55, s + 0.55, 7.6, 12.6, 0.09, DARK);
    front.frame(details, s - 0.55, s + 0.55, 1, 5.6, 0.09, DARK);
  }
  if (side > 0) {
    front.block(mesh, middle - 1.5, middle + 1.5, 7.05, 7.22, 0.95, TRIM);
    for (const d of [-1.2, 0, 1.2]) front.block(details, middle + d - 0.1, middle + d + 0.1, 6.55, 7.05, 0.6, TRIM);
    front.block(mesh, middle - 1.5, middle + 1.5, 7.22, 8.05, 0.95, DARK, 0.87);
    for (const d of [-1.46, 1.46]) front.block(mesh, middle + d - 0.04, middle + d + 0.04, 7.22, 8.05, 0.9, DARK);
    for (const d of [-1, 1]) front.frame(details, middle + d - 0.36, middle + d + 0.36, 7.32, 7.95, 0.05, OCHRE, 0.98);
    front.plate(details, circle(middle, 7.64, 0.36, 16), 0.97, OCHRE);
    front.plate(details, circle(middle + 0.03, 7.64, 0.26, 16), 0.98, DARK);
    front.plate(details, circle(middle + 0.12, 7.64, 0.2, 16), 0.99, OCHRE);
    entrance(site, front);
  } else {
    // A panel of low white carving above the window.
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < 6; i++) {
        const s = middle + (i - 2.5) * 0.88;
        const y = 11.55 + row * 0.8;
        if (row === 0 && Math.abs(s - middle) < 1) continue;
        front.star(details, s, y, 0.36, TRIM, 0.05);
        front.star(details, s, y, 0.16, WALL, 0.08);
      }
    }
  }

  // The walls that rise beside and behind it.
  for (const wall of [right, back, left]) {
    const free = side < 0 && wall !== back;
    const clear = free ? 5.7 : 0;
    const start = wall === right ? 0 : wall.length - clear;
    if (free) {
      // On North Bridge Road the middle stands well forward of the stair towers.
      wall.plate(mesh, [[start, 0], [start + clear, 0], [start + clear, 13.4], [start, 13.4]], 0, WALL);
      wall.frame(details, start + 0.8, start + clear - 0.8, 7.6, 12.2, 0.1, DARK);
      wall.frame(details, start + 0.8, start + clear - 0.8, 1, 5.6, 0.1, DARK);
      band(site, wall, start, start + clear);
      wall.block(mesh, start, start + clear, 12.9, 13.12, 0.14, DARK);
    }
    const [p, q] = free ? (wall === right ? [clear, wall.length] : [0, start]) : [0, wall.length];
    wall.plate(mesh, [[p, TOP - 1], [q, TOP - 1], [q, 13.4], [p, 13.4]], 0, WALL);
    wall.plate(mesh, [[0, 13.4], [wall.length, 13.4], [wall.length, HIGH], [0, HIGH]], 0, WALL);
  }
  course(mesh, block, base + 14.7, base + 14.95, 0.2, DARK);
  course(details, block, base + 14.95, base + 15.1, 0.28, DARK);
  course(details, block, base + 14, base + 14.09, 0.08, DARK);
  crown(site, block, base, HIGH, [0, 1, 2, 3], 0.98);
  greatDome(site, spot([24.6 * side, 0]), base);

  // Stair towers either side, each with its own small dome.
  const [u0, u1] = side > 0 ? [24.85, 30] : [-24.3, -19];
  for (const v of [-1, 1]) {
    const [v0, v1] = v > 0 ? [5.4, 10.85] : [-10.85, -5.4];
    const tower = plan([[u1, v1], [u1, v0], [u0, v0], [u0, v1]]);
    faces(tower, base).forEach((wall, i) => {
      const inner = i === (v > 0 ? 1 : 3) || i === (side > 0 ? 2 : 0);
      if (inner) {
        // Hidden below the main roof.
        wall.plate(mesh, [[0, TOP - 1], [wall.length, TOP - 1], [wall.length, 13], [0, 13]], 0, WALL);
        return;
      }
      const s = wall.length / 2;
      wall.pierced(mesh, details, 0, wall.length, 0, STOREY, [low(s, 1.1, 2.2, 3.6)], WALL, DARK);
      wall.pierced(mesh, details, 0, wall.length, STOREY, 13, [window(s - 0.62, 7.4, 0.86, 3.9), window(s + 0.62, 7.4, 0.86, 3.9)], WALL, DARK);
      band(site, wall);
      wall.frame(details, s - 1.35, s + 1.35, 7.25, 11.9, 0.1, DARK);
      for (const d of [-1.95, 1.95]) wall.frame(details, s + d - 0.36, s + d + 0.36, 7.5, 11.9, 0.08, DARK);
      wall.frame(details, 0.65, wall.length - 0.65, 0.6, 5.8, 0.09, DARK);
      for (const e of [0.25, wall.length - 0.25]) wall.block(mesh, e - 0.25, e + 0.25, 0, 12.8, 0.16, TRIM);
    });
    crown(site, tower, base, 13, [0, 1, 2, 3]);
    const middle2 = spot([(u0 + u1) / 2, (v0 + v1) / 2]);
    mesh.prism(circle(...middle2, 1.75, 8), base + 12.1, base + 13.2, WALL, TRIM);
    kiosk(site, middle2, base + 13.2, 1.45, 2.1);
  }
}

/** A black street lantern standing on a gate post. */
function lantern(mesh: Mesh, x: number, z: number, y: number): void {
  mesh.turned(x, z, [[0.12, y], [0.04, y + 0.1], [0.04, y + 0.4], [0.11, y + 0.46]], 6, IRON);
  mesh.turned(x, z, [[0.1, y + 0.46], [0.19, y + 0.86]], 6, paint('#f0e2bd'));
  mesh.turned(x, z, [[0.24, y + 0.85], [0.2, y + 0.95], [0.07, y + 1.08], [0.05, y + 1.14], [0, y + 1.28]], 6, IRON);
}

/** Iron railings on a low wall, from a to b. */
function railings(site: Site, a: P, b: P, base: number): void {
  const { mesh, details } = site;
  const wall = new WallFace(spot(a), spot(b), base);
  wall.block(mesh, 0, wall.length, 0, 0.55, 0.13, WALL, -0.13);
  wall.block(details, 0, wall.length, 0.55, 0.63, 0.18, TRIM, -0.18);
  const posts = Math.max(1, Math.round(wall.length / 2.9));
  for (let i = 0; i <= posts; i++) {
    const s = (i / posts) * wall.length;
    wall.block(mesh, s - 0.22, s + 0.22, 0, 1.75, 0.22, WALL, -0.22);
    wall.block(details, s - 0.29, s + 0.29, 1.75, 1.87, 0.29, TRIM, -0.29);
    const [x, , z] = wall.at(s, 0);
    if (i % 2) details.turned(x, z, [[0.13, base + 1.87], [0.2, base + 2.02], [0.15, base + 2.16], [0, base + 2.34]], 8, TRIM);
    else lantern(details, x, z, base + 1.87);
  }
  for (const y of [0.72, 1.42]) wall.block(details, 0, wall.length, y, y + 0.05, 0.025, IRON, -0.025);
  const n = Math.round(wall.length / 0.24);
  for (let i = 0; i < n; i++) {
    const s = ((i + 0.5) / n) * wall.length;
    // Flat bars with a gilded point, drawn on both sides.
    wall.plate(details, [[s - 0.018, 0.63], [s + 0.018, 0.63], [s + 0.018, 1.5], [s - 0.018, 1.5]], 0.012, IRON);
    wall.plate(details, [[s - 0.018, 0.63], [s + 0.018, 0.63], [s + 0.018, 1.5], [s - 0.018, 1.5]], -0.012, IRON, [], true);
    for (const back of [false, true]) wall.plate(details, [[s - 0.03, 1.5], [s + 0.03, 1.5], [s, 1.66]], back ? -0.012 : 0.012, GOLD, [], back);
  }
}

/** Where people wash before prayers, under a tiled roof. Set back to leave the footpath clear. */
function ablutions(site: Site): void {
  const { mesh, details } = site;
  const [cx, cz] = [141.6, 160.3];
  const [ux, uz] = [0.65, 0.76];
  const y = groundAt(site, cx, cz);
  const at = (a: number, b: number): P => [cx + ux * a - uz * b, cz + uz * a + ux * b];
  const ring = [at(-3.5, 2.1), at(-3.5, -2.1), at(3.5, -2.1), at(3.5, 2.1)].reverse();
  faces(ring, y).forEach((wall) => {
    const n = Math.round(wall.length / 1.75);
    const step = wall.length / n;
    wall.pierced(mesh, details, 0, wall.length, 0, 3.2, Array.from({ length: n }, (_, i): Opening => ({
      s: (i + 0.5) * step, y: 1.05, width: 1.25, height: 1.8, kind: 'pointed', deep: 0.2, fill: paint('#5f6a5c'), band: 0.12,
    })), WALL, DARK);
    wall.block(details, 0, wall.length, 0.93, 1.05, 0.1, TRIM);
    wall.block(details, 0, wall.length, 0, 0.9, 0.02, paint('#3f7f6d'));
  });
  course(mesh, ring, y + 3.05, y + 3.2, 0.5, TRIM);
  const eaves = [at(-4, 2.6), at(-4, -2.6), at(4, -2.6), at(4, 2.6)].reverse();
  const top = [at(-1.6, 0.05), at(-1.6, -0.05), at(1.6, -0.05), at(1.6, 0.05)].reverse();
  mesh.loft(eaves, y + 3.2, top, y + 4.7, { facade: 'tiles', colour: '#a9573a' });
}

function sultanMosque(site: Site): void {
  const { mesh, details } = site;
  const base = groundAt(site, ...CENTRE);

  const body = plan([
    [24.85, 16.75], [24.85, -16.5], [10.4, -16.5], [10.4, -21.3], [-2.9, -21.3], [-2.9, -16.5],
    [-19, -16.5], [-19, 17.2], [-2.7, 17.2], [-2.7, 21.4], [11, 21.4], [11, 16.75],
  ]);
  const walls = faces(body, base);
  const count: Record<number, number> = { 1: 4, 2: 1, 3: 4, 4: 1, 5: 5, 7: 5, 8: 1, 9: 4, 10: 1, 11: 4 };
  for (const [i, n] of Object.entries(count)) {
    const wall = walls[Number(i)]!;
    bays(site, wall, n);
    if (wall.length < 9) continue;
    const [x, , z] = wall.at(wall.length / 2, 0, -0.1);
    pinnacle(site, [x, z], base + TOP);
  }
  // The ends show only beside the stair towers.
  for (const [u, vs] of [[24.85, [16.75, 10.85, -10.85, -16.5]], [-19, [-16.5, -10.85, 10.85, 17.2]]] as const) {
    for (const k of [0, 2] as const) bays(site, new WallFace(spot([u, vs[k]]), spot([u, vs[k + 1]!]), base), 2);
  }
  crown(site, body, base, TOP, [2, 3, 4, 5, 8, 9, 10, 11]);

  // The prayer hall rises through the roof under a pitched one of green tiles.
  const hall = plan([[19, 7.8], [19, -7.8], [-19, -7.8], [-19, 7.8]]);
  faces(hall, base).forEach((wall, i) => {
    if (i % 2 === 0) return;
    const n = 13;
    wall.pierced(mesh, details, 0, wall.length, TOP - 1, 13.7, Array.from({ length: n }, (_, k) =>
      window(((k + 0.5) / n) * wall.length, 11.7, 1.2, 1.55, { deep: 0.2, band: 0.09, leaves: undefined })), WALL, DARK);
  });
  course(mesh, hall, base + 13.7, base + 13.85, 0.4, DARK);
  const h = (u: number, v: number, y: number): V3 => { const [x, z] = spot([u, v]); return [x, base + y, z]; };
  mesh.panel(h(-19, 8.2, 13.8), h(19, 8.2, 13.8), h(19, 0, 16.2), h(-19, 0, 16.2), TILES);
  mesh.panel(h(19, -8.2, 13.8), h(-19, -8.2, 13.8), h(-19, 0, 16.2), h(19, 0, 16.2), TILES);

  // Porches on the long sides. The map puts the one towards Arab Street 2.4 m further
  // out, where its corner would close the footpath behind the shophouses.
  for (const [v0, v1] of [[24, 21.4], [-27.4, -21.3]] as const) {
    const out = Math.sign(v0);
    const porch = plan(out > 0 ? [[11, v1], [-2.8, v1], [-2.8, v0], [11, v0]] : [[10.4, v0], [-2.8, v0], [-2.8, v1], [10.4, v1]]);
    faces(porch, base).forEach((wall) => {
      const [x, , z] = wall.at(wall.length / 2, 0, 0.5);
      const v = (x - CENTRE[0]) * -U[1] + (z - CENTRE[1]) * U[0];
      if (Math.abs(v) < Math.abs(v1)) return;
      const n = Math.max(1, Math.round(wall.length / 2.75));
      const step = wall.length / n;
      wall.pierced(mesh, details, 0, wall.length, 0, 4.6, Array.from({ length: n }, (_, i): Opening => low((i + 0.5) * step, 0.25, 1.8, 3.3)), WALL, DARK);
      for (let i = 0; i <= n; i++) wall.block(mesh, Math.max(0, i * step - 0.18), Math.min(wall.length, i * step + 0.18), 0, 4.4, 0.12, TRIM);
    });
    crown(site, porch, base, 4.6, [], 0.8);
  }

  for (const side of [1, -1] as const) end(site, base, side);
  for (const at of MINARETS) minaret(site, at);

  ablutions(site);

  // The forecourt on Muscat Street, with a gate in the middle.
  mesh.floor(plan([[34.6, 16.5], [34.6, -16.5], [30, -16.5], [30, 16.5]]), base + 0.04, { facade: 'roof', colour: '#c9bda6' });
  for (const v of [-1, 1]) {
    railings(site, v > 0 ? [34.6, 16.5] : [34.6, -2.6], v > 0 ? [34.6, 2.6] : [34.6, -16.5], base);
  }
}

const minaretOutline = { hide: true, why: 'Minaret of Sultan Mosque, modelled by hand' };

export default {
  models: [{ name: 'Sultan Mosque', tile: '120_123', build: sultanMosque }],
  corrections: {
    b1f45cd5: { hide: true, why: 'Sultan Mosque is modelled by hand' },
    '32a79cee': minaretOutline,
    '426c2e96': minaretOutline,
    '7b783a2e': minaretOutline,
    d17937f1: minaretOutline,
    a0c2d477: { hide: true, why: 'An outbuilding of the mosque that stood on the footpath' },
  },
} satisfies Landmark;
