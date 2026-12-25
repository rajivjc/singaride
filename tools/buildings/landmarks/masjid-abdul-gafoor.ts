/**
 * Masjid Abdul Gafoor, between Dunlop Street and Mayo Street (1907 to 1910, restored 2003).
 *
 * The map gives one low outline for the whole plot, and the two tiled pavilions. The
 * prayer hall, its newer wing, the gatehouse, heights and ornament follow photographs.
 * White and green, as in 2022 and 2023. Before that the columns were yellow.
 */
import type { Site } from '../generic.ts';
import { WallFace, archPath, course, faces, type Opening } from '../arches.ts';
import type { Mesh, Paint, V3 } from '../mesh.ts';
import { circle, type P, type Ring } from '../shape.ts';
import type { Landmark } from './index.ts';
import { groundAt, paint } from './kit.ts';

const WALL = paint('#e6e4dc');
const TRIM = paint('#eceae2');
const GREEN = paint('#2f5c47');
const PALE = paint('#6f9a82');
const COPPER: Paint = { facade: 'metal', colour: '#6f9a82' };
const TEAL = paint('#1c5a50');
const SHADE = paint('#2b3230');
const IRON = paint('#22262a');
const SILVER = paint('#c9c4b6');
const BLUE = paint('#2c5a78');
const TIMBER = paint('#6d4a33');
const STONE: Paint = { facade: 'roof', colour: '#a9a498' };
const PAVING: Paint = { facade: 'roof', colour: '#b9ab98' };
const TILES: Paint = { facade: 'tiles', colour: '#b05c3c' };

/** The mosque's own axes: u runs along both streets to the south-east, w towards Mayo Street. */
const CENTRE: P = [64.54, 140.58];
const U: P = [0.7747, 0.6329];
const spot = ([u, w]: P): P => [CENTRE[0] + U[0] * u - U[1] * w, CENTRE[1] + U[1] * u + U[0] * w];
/** A block. Its sides are, in order: towards the forecourt, Dunlop Street, the back, Mayo Street. */
const block = (u0: number, u1: number, w0: number, w1: number): Ring => ([[u1, w1], [u1, w0], [u0, w0], [u0, w1]] as P[]).map(spot);

/** Floor of the prayer hall, the foot of the ornament above its arches, and the top of its balustrade. */
const FLOOR = 1.1;
const EAVES = 5.5;
const TOP = 7.4;
/** Middle of the prayer hall, from Dunlop Street to the newer wing. */
const MIDDLE = -5.2;

type Kind = 'window' | 'door' | 'glass' | 'open';

/** Half an arch of five round lobes with a drawn-out point. Widths count from the middle. */
const LOBES: P[] = [[0.5, 0], [0.555, 0.09], [0.55, 0.19], [0.43, 0.27], [0.46, 0.37], [0.42, 0.46], [0.27, 0.49], [0.25, 0.58], [0.17, 0.64], [0.06, 0.68], [0, 0.8]];
/** An outline from the bottom left, over the top, to the bottom right. */
function foil(s: number, y: number, width: number, height: number): P[] {
  const spring = height - 0.8 * width;
  const left = LOBES.map(([x, h]): P => [-x * width, spring + h * width]);
  const right = left.slice(0, -1).reverse().map(([x, h]): P => [-x, h]);
  return [[-width / 2, 0] as P, ...left, ...right, [width / 2, 0] as P].map(([x, h]): P => [s + x, y + h]);
}

/** A flat shape on a wall with a short edge that catches the light. */
const star = (s: number, y: number, r: number, points: number): P[] =>
  Array.from({ length: points * 2 }, (_, i): P => {
    const a = Math.PI / 2 - (i / points) * Math.PI;
    const k = i % 2 ? r * 0.42 : r;
    return [s + Math.cos(a) * k, y + Math.sin(a) * k];
  });

/** A crescent, open to the upper right. */
function moon(s: number, y: number, r: number): P[] {
  const n = 9;
  const arc = (k: number, shift: number): P[] => Array.from({ length: n + 1 }, (_, i): P => {
    const a = Math.PI * (0.02 - (1.54 * i) / n);
    return [s + shift + Math.cos(a) * k, y + shift + Math.sin(a) * k];
  });
  return [...arc(r, 0), ...arc(r * 0.78, r * 0.19).reverse()];
}

/** One bay of an arcade: a scalloped arch in a white wall sown with stars. */
function bay(site: Site, wall: WallFace, s0: number, s1: number, y1: number, arch: { width: number; height: number; kind: Kind }): void {
  const { mesh, details } = site;
  const s = (s0 + s1) / 2;
  const { width, height, kind } = arch;
  const path = foil(s, FLOOR, width, height);
  // Openings that start at the foot of the wall would touch its edge.
  wall.plate(mesh, [[s0, FLOOR - 0.02], [s1, FLOOR - 0.02], [s1, y1], [s0, y1]], 0, WALL, [path]);
  const deep = 0.55;
  for (let i = 0; i + 1 < path.length; i++) {
    const [p, q] = [path[i]!, path[i + 1]!];
    mesh.quad(wall.at(...q, 0), wall.at(...p, 0), wall.at(...p, -deep), wall.at(...q, -deep), WALL, [0, 0, 0.1, 0.1]);
  }
  wall.plate(mesh, path, -deep, kind === 'glass' ? TEAL : SHADE);
  // The green outline round the lobes, a little larger than they are.
  const spring = FLOOR + height - 0.8 * width;
  const t = 0.13;
  const inner = path.slice(1, -1);
  const outer = inner.map(([x, y]): P => [s + (x - s) * (1 + (2 * t) / width), spring + (y - spring) * (1 + (2.2 * t) / width)]);
  wall.plate(details, [...outer, ...[...inner].reverse()], 0.05, GREEN);
  for (const d of [-1, 1]) {
    // A green line where the arch springs, and the frame of the pier below it.
    const [a, b] = d < 0 ? [s0, s - width / 2] : [s + width / 2, s1];
    wall.block(details, a, b, spring - 0.12, spring, 0.06, GREEN);
  }
  if (kind === 'window') {
    // A balustrade closes the foot, and an iron grille the rest.
    wall.block(mesh, s - width / 2, s + width / 2, FLOOR + 0.86, FLOOR + 1, -0.05, TRIM, -0.3);
    balusters(details, wall, s - width / 2, s + width / 2, FLOOR, 0.86, -0.12, TRIM);
    wall.block(details, s - width / 2, s + width / 2, FLOOR, FLOOR + 0.12, 0.07, GREEN);
  }
  const bars = kind === 'glass' ? 4 : Math.round(width / 0.34);
  for (let i = 1; i < bars; i++) {
    const x = s + (i / bars - 0.5) * width;
    const top = spring + width * (0.42 - Math.abs(i / bars - 0.5) * 0.4);
    wall.plate(details, [[x - 0.025, FLOOR], [x + 0.025, FLOOR], [x + 0.025, top], [x - 0.025, top]], -deep + 0.06, kind === 'glass' ? PALE : IRON);
  }
  wall.block(details, s - width / 2, s + width / 2, spring - 0.04, spring + 0.05, -deep + 0.1, kind === 'glass' ? PALE : IRON, -deep);
  // Stars where the wall is clear of the arch.
  const reach = (x: number): number => spring + Math.max(0, 1 - Math.abs(x - s) / (width * 0.62)) * width * 0.85;
  for (let row = 0; row < 6; row++) {
    const y = y1 - 0.22 - row * 0.38;
    if (y < spring + 0.2) break;
    for (let x = s0 + 0.52 + (row % 2) * 0.23; x < s1 - 0.42; x += 0.46) {
      if (y < reach(x) + 0.26) continue;
      const big = row === 1 && Math.abs(Math.abs(x - s) - width * 0.42) < 0.18;
      wall.plate(details, star(x, y, big ? 0.18 : 0.085, 5), 0.02, GREEN);
    }
  }
}

/** Flat turned posts, seen from both sides. */
function balusters(to: Mesh, wall: WallFace, s0: number, s1: number, y: number, tall: number, out: number, colour: Paint): void {
  const n = Math.max(1, Math.round((s1 - s0) / 0.34));
  for (let i = 0; i < n; i++) {
    const s = s0 + ((i + 0.5) / n) * (s1 - s0);
    for (const [k0, k1, h0, h1] of [[0.055, 0.1, 0, 0.3], [0.1, 0.045, 0.3, 0.75], [0.045, 0.08, 0.75, 1]] as const) {
      const [a, b, c, d] = [[s - k0, y + h0 * tall], [s + k0, y + h0 * tall], [s + k1, y + h1 * tall], [s - k1, y + h1 * tall]] as [P, P, P, P];
      to.quad(wall.at(...a, out), wall.at(...b, out), wall.at(...c, out), wall.at(...d, out), colour);
      to.quad(wall.at(...b, out - 0.08), wall.at(...a, out - 0.08), wall.at(...d, out - 0.08), wall.at(...c, out - 0.08), colour);
    }
  }
}

/** A column against a wall, on a pedestal and under a leafy green capital. */
function column(site: Site, wall: WallFace, s: number, y1: number, r = 0.33): void {
  const { mesh, details } = site;
  const base = wall.at(0, 0)[1];
  const [x, , z] = wall.at(s, 0, 0.12);
  mesh.turned(x, z, [[r, base + FLOOR + 0.2], [r * 0.9, base + y1 - 0.5]], 8, TRIM);
  mesh.turned(x, z, [[r * 0.95, base + y1 - 0.55], [r * 1.12, base + y1 - 0.3], [r * 1.55, base + y1 - 0.06], [r * 1.55, base + y1 + 0.04]], 8, GREEN);
  details.turned(x, z, [[r * 1.02, base + y1 - 0.68], [r * 1.12, base + y1 - 0.62], [r * 1.02, base + y1 - 0.56]], 8, GREEN);
  wall.block(mesh, s - r * 1.35, s + r * 1.35, 0, FLOOR + 0.06, 0.12 + r * 1.3, WALL);
  wall.block(details, s - r * 1.45, s + r * 1.45, FLOOR + 0.06, FLOOR + 0.2, 0.12 + r * 1.4, GREEN);
}

/** Brackets, ledges and the balustrade that run round the top of the hall and its wing. */
function crown(site: Site, wall: WallFace, s0: number, s1: number, y0: number, y1: number, posts: number[], tint: Paint): void {
  const { mesh, details } = site;
  const line = (to: Mesh, a: number, b: number, out: number, p: Paint): void => wall.block(to, s0, s1, a, b, out, p);
  wall.plate(mesh, [[s0, y0], [s1, y0], [s1, y1 - 0.9], [s0, y1 - 0.9]], 0, WALL);
  line(details, y0 + 0.02, y0 + 0.1, 0.1, GREEN);
  line(details, y0 + 0.2, y0 + 0.26, 0.08, GREEN);
  line(mesh, y1 - 1.14, y1 - 1.0, 0.5, GREEN);
  line(mesh, y1 - 1.0, y1 - 0.88, 0.6, TRIM);
  const n = Math.max(1, Math.round((s1 - s0) / 0.58));
  for (let i = 0; i < n; i++) {
    const s = s0 + ((i + 0.5) / n) * (s1 - s0);
    wall.block(details, s - 0.1, s + 0.1, y1 - 1.42, y1 - 1.14, 0.38, GREEN);
  }
  line(mesh, y1 - 0.14, y1, 0.14, TRIM);
  wall.block(mesh, s0, s1, y1 - 0.14, y1, 0, TRIM, -0.16);
  line(details, y1 - 0.2, y1 - 0.14, 0.17, GREEN);
  const stops = [s0, ...posts.filter((s) => s > s0 && s < s1), s1];
  stops.forEach((s, i) => {
    if (i + 1 < stops.length) balusters(details, wall, s + 0.26, stops[i + 1]! - 0.26, y1 - 0.88, 0.68, 0.03, tint);
    if (s === s0 || s === s1) return;
    wall.block(mesh, s - 0.26, s + 0.26, y1 - 0.88, y1 + 0.05, 0.24, TRIM, -0.24);
  });
}

/** A crescent on a thin stem, facing the forecourt. */
function crescent(to: Mesh, [x, z]: P, y: number, r: number, withStar = false): void {
  // Turned part of the way between the streets and the forecourt, so that it shows from all of them.
  const [dx, dz] = [0.99, -0.15];
  const face = new WallFace([x - dx * 2, z - dz * 2], [x + dx * 2, z + dz * 2], 0);
  face.cutout(to, moon(2, y, r), -0.03, 0.03, SILVER);
  if (withStar) face.cutout(to, star(2 + r * 0.42, y + r * 0.1, r * 0.5, 5), -0.03, 0.03, SILVER);
}

/** A slim white tower with green rings. `y` is where it stands and `tall` its height to the knob. */
function minaret(site: Site, at: P, y: number, tall: number, r: number, rings: number, mooned = true): void {
  const { mesh, details } = site;
  const [x, z] = spot(at);
  const shaft = tall * 0.74;
  mesh.turned(x, z, [[r, y], [r * 0.84, y + shaft]], 8, TRIM);
  for (let i = 0; i < rings; i++) {
    const h = y + ((i + 0.35) / rings) * shaft;
    const k = r * (1 - 0.16 * ((i + 0.35) / rings));
    details.turned(x, z, [[k * 1.1, h - 0.06], [k * 1.03, h + 0.06]], 8, GREEN);
  }
  const t = y + shaft;
  const k = r * 0.84;
  // A flared collar, a ball on a waist, and a spike.
  mesh.turned(x, z, [[k, t - k * 0.25], [k * 1.32, t + k * 0.15], [k * 1.32, t + k * 0.35], [k * 0.8, t + k * 0.7], [k * 0.34, t + k * 1.05], [k * 0.62, t + k * 1.5], [k * 0.5, t + k * 1.95], [k * 0.12, t + k * 2.4], [0, t + k * 3.2]], 8, GREEN);
  if (mooned) crescent(details, [x, z], t + k * 3.2 + r * 0.3, Math.min(0.24, r * 0.55));
}

/** The group of columns at a corner, and the wide green ledge over it. */
function corner(site: Site, ring: Ring, i: number, base: number, y0: number, y1: number): void {
  const { mesh, details } = site;
  const n = ring.length;
  const [before, after] = [faces(ring, base)[(i + n - 1) % n]!, faces(ring, base)[i]!];
  const wide = 1.7;
  for (const [wall, near] of [[before, before.length - wide], [after, 0]] as const) {
    wall.plate(mesh, [[near - 0.02, 0], [near + wide + 0.02, 0], [near + wide + 0.02, y0], [near - 0.02, y0]], 0, WALL);
    const edge = near === 0 ? 0.32 : wide - 0.32;
    column(site, wall, near + edge, y0, 0.3);
    column(site, wall, near + (near === 0 ? 1.05 : wide - 1.05), y0, 0.3);
    wall.block(mesh, near, near + wide, y0 - 0.02, y0 + 0.1, 0.42, GREEN);
    wall.plate(details, star(near + wide / 2, y0 + 0.36, 0.17, 8), 0.03, GREEN);
  }
  // A square base for the minaret, flaring outwards.
  const [a, b] = [before.at(before.length - wide * 0.82, 0), after.at(wide * 0.82, 0)];
  const c = ring[i]!;
  const m: P = [(a[0] + b[0]) / 2, (a[2] + b[2]) / 2];
  const square = (k: number): Ring => {
    const [p, q] = [[(a[0] - c[0]) / 2, (a[2] - c[1]) / 2], [(b[0] - c[0]) / 2, (b[2] - c[1]) / 2]] as [P, P];
    return ([[-1, -1], [-1, 1], [1, 1], [1, -1]] as P[]).map(([g, h]): P => [m[0] + (p[0] * g + q[0] * h) * k, m[1] + (p[1] * g + q[1] * h) * k]).reverse();
  };
  mesh.loft(square(1.05), base + y1 - 0.9, square(1.5), base + y1 - 0.05, TRIM);
  mesh.prism(square(1.55), base + y1 - 0.05, base + y1 + 0.1, GREEN, TRIM, true);
}

/** The prayer hall with its forecourt front towards the south-east. */
function hall(site: Site, base: number): void {
  const { mesh, details } = site;
  const ring = block(-19.5, 6.2, MIDDLE - 9.4, MIDDLE + 9.4);
  const [front, dunlop, back, mayo] = faces(ring, base) as [WallFace, WallFace, WallFace, WallFace];
  const plinth = (wall: WallFace): void => {
    wall.plate(mesh, [[0, 0], [wall.length, 0], [wall.length, FLOOR], [0, FLOOR]], 0.06, WALL);
    wall.block(mesh, 0, wall.length, FLOOR - 0.12, FLOOR, 0.14, GREEN);
  };
  const run = (wall: WallFace, widths: number[], door = -1): number[] => {
    plinth(wall);
    let s = 1.7;
    const posts: number[] = [s];
    widths.forEach((w, i) => {
      const width = w > 3 ? 2.25 : 1.35;
      bay(site, wall, s, s + w, EAVES, { width, height: i === door ? 3.55 : w > 3 ? 3.7 : 3, kind: i === door ? 'door' : 'window' });
      s += w;
      posts.push(s);
      if (i + 1 < widths.length) column(site, wall, s, EAVES);
    });
    return posts;
  };
  const across = [2.6, 3.35, 3.5, 3.35, 2.6];
  const along = [2.6, 4.275, 4.275, 4.275, 4.275, 2.6];
  crown(site, front, 0, front.length, EAVES, TOP, run(front, across, 2), TRIM);
  crown(site, dunlop, 0, dunlop.length, EAVES, TOP, run(dunlop, along), TRIM);
  crown(site, back, 0, back.length, EAVES, TOP, run(back, across), TRIM);
  // Only its top shows above the newer wing.
  mayo.plate(mesh, [[0, 5.5], [mayo.length, 5.5], [mayo.length, TOP], [0, TOP]], 0, WALL);
  for (const i of [1, 2]) corner(site, ring, i, base, EAVES, TOP);
  corner(site, ring, 0, base, EAVES, TOP);
  mesh.floor(ring, base + TOP - 0.9, STONE);

  // Large minarets at the corners, and slim ones over the columns.
  for (const at of [[5.4, MIDDLE - 8.6], [5.4, MIDDLE + 8.6], [-18.7, MIDDLE - 8.6], [-18.7, MIDDLE + 8.6]] as P[]) minaret(site, at, base + TOP + 0.05, 3.7, 0.56, 3);
  for (const w of [-5.2, 5.2]) for (const u of [6, -19.3]) minaret(site, [u, MIDDLE + w], base + TOP - 0.1, 2.5, 0.33, 4);
  for (const u of [1.9, -2.37, -6.65, -10.9, -15.2]) for (const w of [-9.2, 9.2]) minaret(site, [u, MIDDLE + w], base + TOP - 0.1, 2.5, 0.31, 4);

  // Two arched kiosks with little domes behind the front.
  for (const w of [-6.4, 6.4]) kiosk(site, [2.2, MIDDLE + w], base + TOP - 0.9);
  entrance(site, front, base);
  lantern(site, [-7, MIDDLE], base + TOP - 0.9);

  // Broad steps up to the door on three sides.
  for (let i = 0; i < 6; i++) {
    const h = FLOOR - i * 0.18;
    const d = 0.7 + i * 0.36;
    mesh.prism(block(6.2, 6.2 + d + 0.6, MIDDLE - 1.6 - i * 0.36, MIDDLE + 1.6 + i * 0.36), base, base + h, paint('#a58f80'), paint('#b7a294'));
  }
  const rail = [[6.9, 2.1], [8.9, 0.95]].map(([u, h]): V3 => { const [x, z] = spot([u!, MIDDLE + 0.9]); return [x, base + h!, z]; });
  details.tube(rail, 0.05, 5, TIMBER);
  for (const [x, y, z] of rail) details.turned(x, z, [[0.03, y - 0.95], [0.03, y]], 4, IRON);
}

function kiosk(site: Site, [u, w]: P, y: number): void {
  const { mesh, details } = site;
  const ring = block(u - 0.95, u + 0.95, w - 0.95, w + 0.95);
  const tall = 2.7;
  for (const wall of faces(ring, y)) {
    const s = wall.length / 2;
    const path = foil(s, 0.02, 1.15, 2.3);
    for (const back of [false, true]) wall.plate(mesh, [[0, 0], [wall.length, 0], [wall.length, tall], [0, tall]], back ? -0.22 : 0, WALL, [path], back);
    for (let i = 0; i + 1 < path.length; i++) mesh.quad(wall.at(...path[i + 1]!, 0), wall.at(...path[i]!, 0), wall.at(...path[i]!, -0.22), wall.at(...path[i + 1]!, -0.22), GREEN, [0, 0, 0.1, 0.1]);
  }
  course(mesh, ring, y + tall, y + tall + 0.16, 0.14, TRIM);
  mesh.floor(ring, y + tall + 0.16, TRIM);
  const [x, z] = spot([u, w]);
  const d = y + tall + 0.16;
  mesh.turned(x, z, [[0.86, d], [0.8, d + 0.32], [0.55, d + 0.58], [0.2, d + 0.72]], 12, COPPER);
  details.turned(x, z, [[0.1, d + 0.68], [0.22, d + 0.86], [0.18, d + 1], [0, d + 1.25]], 8, GREEN);
}

/** The tall middle of the front: a green panel with a sun of 25 rays, one for each prophet, under a curved gable. */
function entrance(site: Site, front: WallFace, base: number): void {
  const { mesh, details } = site;
  const m = front.length / 2;
  const [y0, y1] = [TOP - 1.45, 9.7];
  front.block(mesh, m - 2.35, m + 2.35, TOP - 0.95, y1, 0.3, WALL, -0.7);
  front.block(mesh, m - 1.05, m + 1.05, y0 - 0.55, y1 - 0.12, 0.62, GREEN);
  front.block(details, m - 0.62, m + 0.62, y0 - 0.45, y0 - 0.08, 0.65, SILVER);
  front.block(details, m - 0.55, m + 0.55, y0 - 0.4, y0 - 0.13, 0.67, GREEN);
  const c = y0 + 1.5;
  const rays = 25;
  for (let i = 0; i < rays; i++) {
    const a = (i / rays) * Math.PI * 2 + Math.PI / 2;
    const at = (r: number, d: number): P => [m + Math.cos(a + d) * r, c + Math.sin(a + d) * r];
    front.plate(details, [at(0.45, -0.1), at(0.45, 0.1), at(0.86, 0.045), at(0.95, 0), at(0.86, -0.045)], 0.65, SILVER);
  }
  front.plate(details, circle(m, c, 0.47, 20), 0.66, SILVER, [circle(m, c, 0.4, 20)]);
  front.plate(details, moon(m - 0.03, c, 0.24), 0.66, SILVER);
  front.block(details, m - 0.6, m + 0.6, y1 - 0.75, y1 - 0.4, 0.65, SILVER);
  front.block(details, m - 0.52, m + 0.52, y1 - 0.7, y1 - 0.45, 0.67, GREEN);
  for (const d of [-1, 1]) {
    // Pairs of small columns beside the panel, a turret above them, and a slim minaret outside.
    for (const s of [1.25, 1.62, 2.1]) {
      const [x, , z] = front.at(m + d * s, 0, 0.42);
      mesh.turned(x, z, [[0.12, base + TOP], [0.1, base + y1 - 0.4]], 6, TRIM);
      details.turned(x, z, [[0.12, base + y1 - 0.42], [0.2, base + y1 - 0.2]], 6, GREEN);
      details.turned(x, z, [[0.17, base + TOP - 0.02], [0.17, base + TOP + 0.12], [0.12, base + TOP + 0.2]], 6, GREEN);
    }
    front.block(mesh, m + d * 1.88 - 0.52, m + d * 1.88 + 0.52, y1 + 0.16, y1 + 1.35, 0.46, WALL, -0.56);
    front.block(mesh, m + d * 1.88 - 0.64, m + d * 1.88 + 0.64, y1 + 1.35, y1 + 1.48, 0.58, GREEN, -0.68);
    front.plate(details, circle(m + d * 1.88, y1 + 0.78, 0.22, 10), 0.48, GREEN);
    const [x, , z] = front.at(m + d * 1.88, 0, -0.05);
    const h = base + y1 + 1.48;
    mesh.turned(x, z, [[0.5, h], [0.36, h + 0.18], [0.14, h + 0.38], [0.27, h + 0.58], [0.2, h + 0.76], [0.05, h + 0.98], [0, h + 1.2]], 8, GREEN);
    crescent(details, [x, z], h + 1.36, 0.16);
    const [a, , b] = front.at(m + d * 2.7, 0, -0.1);
    const [q, r] = [a - CENTRE[0], b - CENTRE[1]];
    minaret(site, [q * U[0] + r * U[1], r * U[0] - q * U[1]], base + TOP - 0.1, 2.9, 0.34, 4);
  }
  front.block(mesh, m - 2.55, m + 2.55, y1, y1 + 0.16, 0.55, GREEN, -0.8);
  // The gable swells and then draws in to a point.
  const half: P[] = [[1.36, 0], [1.36, 0.45], [1.1, 0.62], [0.95, 1.02], [0.72, 1.5], [0.38, 1.95], [0.16, 2.4], [0, 2.75]];
  const gable = [...half.map(([x, h]): P => [m - x, y1 + 0.16 + h]), ...half.slice(0, -1).reverse().map(([x, h]): P => [m + x, y1 + 0.16 + h])];
  front.cutout(mesh, gable, -0.35, 0.2, WALL);
  for (let i = 1; i + 2 < gable.length; i++) {
    const [p, q] = [gable[i]!, gable[i + 1]!];
    details.tube([front.at(...p, 0.2), front.at(...q, 0.2)], 0.075, 5, GREEN);
  }
  front.plate(details, foil(m, y1 + 0.3, 1, 1.6), 0.22, GREEN);
  front.plate(details, foil(m, y1 + 0.36, 0.84, 1.36), 0.24, WALL);
  front.plate(details, circle(m, y1 + 0.95, 0.32, 14), 0.26, GREEN, [circle(m, y1 + 0.95, 0.24, 14)]);
  front.plate(details, moon(m, y1 + 0.95, 0.15), 0.26, GREEN);
  const [x, , z] = front.at(m, 0, -0.08);
  const h = base + y1 + 2.85;
  mesh.turned(x, z, [[0.24, h - 0.15], [0.1, h + 0.1], [0.22, h + 0.28], [0.15, h + 0.44], [0, h + 0.7]], 8, GREEN);
  crescent(details, [x, z], h + 0.88, 0.19);
}

/** The eight-sided lantern over the prayer hall, ringed by turrets, under a bell-shaped green dome. */
function lantern(site: Site, at: P, y: number): void {
  const { mesh, details } = site;
  const [x, z] = spot(at);
  const ring = (r: number): Ring => circle(x, z, r, 8);
  mesh.walls(ring(2.85), y, y + 3, WALL);
  course(details, ring(2.85), y + 1.2, y + 1.32, 0.1, GREEN);
  for (const wall of faces(ring(2.85), y)) {
    // A green zigzag, then small dark openings with a moon or a star between them.
    const n = 5;
    const step = wall.length / n;
    for (let i = 0; i < n; i++) {
      const s = i * step;
      wall.plate(details, [[s, 1.5], [s + step / 2, 1.78], [s + step, 1.5], [s + step, 1.62], [s + step / 2, 1.9], [s, 1.62]], 0.03, GREEN);
    }
    for (const s of [0.25, 0.5, 0.75]) wall.plate(details, archPath('round', 0.26, 0.62).map(([a, b]): P => [a + s * wall.length, b + 2.15]), 0.03, SHADE);
  }
  mesh.loft(ring(2.85), y + 2.8, ring(3.35), y + 3.25, TRIM);
  mesh.prism(ring(3.4), y + 3.25, y + 3.4, GREEN, STONE);
  mesh.loft(ring(3), y + 3.4, ring(3.1), y + 4.1, WALL);
  course(mesh, ring(3.1), y + 4.1, y + 4.24, 0.12, GREEN);
  mesh.walls(ring(2.95), y + 4.24, y + 4.95, WALL);
  faces(ring(2.95), y).forEach((wall) => {
    for (const s of [0.24, 0.41, 0.59, 0.76]) wall.plate(details, archPath('round', 0.2, 0.44).map(([a, b]): P => [a + s * wall.length, b + 4.34]), 0.02, SHADE);
  });
  faces(ring(3), y).forEach((wall, i) => {
    const s = wall.length / 2;
    wall.plate(details, i % 2 ? star(s, 3.75, 0.2, 8) : moon(s, 3.75, 0.19), 0.13, GREEN);
  });
  course(mesh, ring(2.95), y + 4.95, y + 5.08, 0.14, GREEN);
  mesh.floor(ring(3.05), y + 5.08, STONE);
  // Coloured glass under the dome, behind stubby posts.
  mesh.walls(ring(2.35), y + 5.08, y + 5.85, TEAL);
  for (const wall of faces(ring(2.42), y)) for (const k of [0.2, 0.4, 0.6, 0.8]) wall.block(details, k * wall.length - 0.05, k * wall.length + 0.05, 5.08, 5.8, 0.03, TRIM);
  mesh.prism(ring(2.7), y + 5.8, y + 5.95, TRIM, TRIM, true);
  const d = y + 5.95;
  mesh.turned(x, z, [[2.45, d], [2.25, d + 0.35], [1.8, d + 0.8], [1.25, d + 1.35], [0.85, d + 1.95], [0.6, d + 2.6], [0.45, d + 3.25], [0.4, d + 3.5]], 16, COPPER);
  mesh.turned(x, z, [[0.42, d + 3.4], [0.56, d + 3.52], [0.3, d + 3.72], [0.46, d + 4.05], [0.38, d + 4.32], [0.12, d + 4.6], [0.05, d + 5.5]], 10, GREEN);
  crescent(details, [x, z], d + 5.95, 0.5, true);
  ring(2.95).forEach((p) => {
    const [q, r] = [p[0] - CENTRE[0], p[1] - CENTRE[1]];
    minaret(site, [q * U[0] + r * U[1], r * U[0] - q * U[1]], y + 4.1, 4, 0.27, 4);
  });
}

/** The newer wing along Mayo Street, in the same style with green glass. */
function wing(site: Site, base: number): void {
  const { mesh } = site;
  const ring = block(-19.5, 6.6, MIDDLE + 9.4, 14.9);
  const [, , back, mayo] = faces(ring, base) as [WallFace, WallFace, WallFace, WallFace];
  for (const wall of [back, mayo]) {
    wall.plate(mesh, [[0, 0], [wall.length, 0], [wall.length, FLOOR], [0, FLOOR]], 0.06, WALL);
    wall.block(mesh, 0, wall.length, FLOOR - 0.12, FLOOR, 0.14, GREEN);
  }
  const glazed = (wall: WallFace, s0: number, w: number): void => bay(site, wall, s0, s0 + w, EAVES + 0.2, { width: Math.min(2.5, w * 0.62), height: Math.min(3.9, 2 + w * 0.42), kind: 'glass' });
  // From the corner: three arches, an open bay, and a narrow one beside the gatehouse.
  let s = 1.7;
  const posts = [s];
  for (let i = 0; i < 3; i++) {
    glazed(mayo, s, 4.6);
    s += 4.6;
    posts.push(s);
    column(site, mayo, s, EAVES + 0.2, 0.36);
  }
  for (const w of [5.5, mayo.length - s - 5.5]) {
    // Deep, dim openings under a white beam.
    const head = EAVES - 0.2;
    mayo.plate(mesh, [[s, FLOOR], [s + w, FLOOR], [s + w, head], [s, head]], -2.6, paint('#6c716a'));
    mesh.quad(mayo.at(s, head, -2.6), mayo.at(s + w, head, -2.6), mayo.at(s + w, head, 0), mayo.at(s, head, 0), WALL);
    mesh.quad(mayo.at(s, FLOOR, 0), mayo.at(s + w, FLOOR, 0), mayo.at(s + w, FLOOR, -2.6), mayo.at(s, FLOOR, -2.6), PAVING);
    mesh.quad(mayo.at(s, FLOOR, 0), mayo.at(s, FLOOR, -2.6), mayo.at(s, head, -2.6), mayo.at(s, head, 0), WALL);
    mesh.quad(mayo.at(s + w, FLOOR, -2.6), mayo.at(s + w, FLOOR, 0), mayo.at(s + w, head, 0), mayo.at(s + w, head, -2.6), WALL);
    mayo.block(mesh, s, s + w, head, EAVES + 0.2, 0.05, TRIM, -0.3);
    mayo.block(mesh, s + 0.5, s + w - 0.5, FLOOR, FLOOR + 1.5, -2.45, paint('#9a6a3e'), -2.6);
    s += w;
    if (s < mayo.length - 1) { posts.push(s); column(site, mayo, s, EAVES + 0.2, 0.36); }
  }
  crown(site, mayo, 0, mayo.length, EAVES + 0.2, TOP + 0.2, posts, PALE);
  const rest = back.length - 1.7;
  const half = rest / 2;
  for (const i of [0, 1]) {
    glazed(back, i * half, half);
    if (i) column(site, back, half, EAVES + 0.2);
  }
  crown(site, back, 0, back.length, EAVES + 0.2, TOP + 0.2, [half, rest], PALE);
  corner(site, ring, 3, base, EAVES + 0.2, TOP + 0.2);
  mesh.floor(ring, base + TOP - 0.7, STONE);
  minaret(site, [-18.8, 14.2], base + TOP + 0.25, 3, 0.4, 4);
  for (const u of [1.5, 5.6]) minaret(site, [u, 14.6], base + TOP + 0.1, 3, 0.34, 5);
}

/** The old gatehouse on Mayo Street: a tall block, an arched gate between two turrets, and stairs on both sides. */
function gatehouse(site: Site, base: number): void {
  const { mesh, details } = site;
  const high = 10.4;
  const ring = block(6.6, 19.9, 4.6, 14.6);
  const [side, yard, back, street] = faces(ring, base) as [WallFace, WallFace, WallFace, WallFace];
  for (const wall of [side, yard, back, street]) wall.plate(mesh, [[0, 0], [wall.length, 0], [wall.length, high - 0.9], [0, high - 0.9]], 0, WALL);
  course(mesh, ring, base + high - 1.05, base + high - 0.85, 0.32, TRIM);
  course(mesh, ring, base + high - 2.3, base + high - 2.12, 0.1, GREEN);
  course(details, ring, base + high - 1.4, base + high - 1.32, 0.12, GREEN);
  course(mesh, ring, base + high - 0.14, base + high, 0.1, TRIM);
  mesh.floor(ring, base + high - 0.86, STONE);
  for (const wall of [side, yard, back, street]) {
    const n = Math.round(wall.length / 3.2);
    const step = wall.length / n;
    const teeth = Math.round(wall.length / 0.3);
    if (wall !== back) for (let i = 0; i < teeth; i++) wall.block(details, (i + 0.25) * (wall.length / teeth), (i + 0.75) * (wall.length / teeth), high - 1.24, high - 1.05, 0.2, TRIM);
    for (let i = 0; i < n; i++) balusters(details, wall, i * step + 0.25, (i + 1) * step - 0.25, high - 0.85, 0.72, 0, PALE);
    for (let i = 0; i <= n; i++) {
      const s = Math.min(wall.length - 0.25, Math.max(0.25, i * step));
      wall.block(mesh, s - 0.25, s + 0.25, high - 0.85, high + 0.05, 0.16, TRIM, -0.3);
      const [x, , z] = wall.at(s, 0, -0.07);
      if (i < n && wall !== side) details.turned(x, z, [[0.1, base + high + 0.05], [0.2, base + high + 0.2], [0.15, base + high + 0.34], [0, base + high + 0.55]], 6, GREEN);
    }
  }
  for (const w of [11.6, 8.2, 5]) minaret(site, [19.6, w], base + high, 2.6, 0.33, 5);

  // Towards the street: pilasters, a triangle with a wreath, and small deep-blue windows.
  const l = street.length;
  for (const s of [0.45, 3.4, l - 3.4, l - 0.45]) {
    street.block(mesh, s - 0.32, s + 0.32, 0, high - 1.4, 0.14, TRIM);
    street.block(details, s - 0.4, s + 0.4, high - 2.0, high - 1.5, 0.24, GREEN);
  }
  for (const s of [l / 2 - 4.7, l / 2 + 4.7]) {
    street.plate(details, [[s - 0.95, high - 2.1], [s + 0.95, high - 2.1], [s, high - 1.42]], 0.05, GREEN, [[[s - 0.62, high - 2.02], [s + 0.62, high - 2.02], [s, high - 1.58]]]);
    street.plate(details, moon(s, high - 1.88, 0.12), 0.05, GREEN);
  }
  for (const [s, y] of [[1.4, 6.9], [2.5, 7.4], [l - 2.5, 7.4], [l - 1.4, 6.9], [l / 2 - 1.2, 8], [l / 2 + 1.2, 8]] as P[]) {
    street.frame(details, s - 0.3, s + 0.3, y - 0.3, y + 0.3, 0.07, TRIM, 0.07);
    street.plate(details, [[s - 0.23, y - 0.23], [s + 0.23, y - 0.23], [s + 0.23, y + 0.23], [s - 0.23, y + 0.23]], 0.02, BLUE);
  }

  // Towards the forecourt it has two floors under tiled canopies.
  const doors = 4;
  for (let i = 0; i < doors; i++) {
    const s = ((i + 0.5) / doors) * yard.length;
    for (const [a, b, p] of [[0.05, 2.5, TIMBER], [4.6, 5.9, paint('#7c3a2f')]] as const) yard.block(mesh, s - 1.25, s + 1.25, a, b, 0.05, p);
  }
  for (const y of [2.9, 6.5]) {
    mesh.panel(yard.at(0, y, 1.1), yard.at(yard.length, y, 1.1), yard.at(yard.length, y + 0.6, 0), yard.at(0, y + 0.6, 0), TILES);
    mesh.quad(yard.at(0, y + 0.55, 0), yard.at(yard.length, y + 0.55, 0), yard.at(yard.length, y - 0.05, 1.1), yard.at(0, y - 0.05, 1.1), WALL);
    yard.block(details, 0, yard.length, y - 0.25, y, 1.1, TEAL, 1.05);
  }

  // The gate stands forward, flush with the wall along the street.
  const g = block(10.6, 16, 14.6, FENCE);
  const [east, , west, gate] = faces(g, base) as [WallFace, WallFace, WallFace, WallFace];
  const sill = 6.4;
  const m = gate.length / 2;
  const arch: Opening = { s: m, y: 0, width: 2.5, height: 4.9, kind: 'pointed', deep: 0.5, fill: SHADE, band: 0.16 };
  gate.pierced(mesh, details, 0, gate.length, 0, sill, [arch], WALL, GREEN);
  for (let i = 1; i < 8; i++) {
    const s = m + (i / 8 - 0.5) * 2.5;
    const top = 4.6 - Math.abs(i / 8 - 0.5) * 2.7;
    gate.plate(details, [[s - 0.025, 0], [s + 0.025, 0], [s + 0.025, top], [s - 0.025, top]], -0.42, PALE);
  }
  for (const y of [0.9, 1.9, 3.1]) gate.block(details, m - 1.25, m + 1.25, y, y + 0.06, -0.4, PALE, -0.5);
  for (const wall of [east, west]) wall.plate(mesh, [[0, 0], [wall.length, 0], [wall.length, sill], [0, sill]], 0, WALL);
  course(mesh, g, base + sill - 0.12, base + sill + 0.12, 0.26, TRIM);
  course(mesh, g, base + sill - 0.42, base + sill - 0.32, 0.1, GREEN);
  mesh.floor(g, base + sill + 0.1, STONE);
  for (const s of [0.55, gate.length - 0.55]) gate.block(mesh, s - 0.55, s + 0.55, 0, sill, 0.16, WALL);
  gate.block(mesh, 1.2, gate.length - 1.2, sill + 0.1, sill + 1.35, 0.02, WALL, -0.25);
  // Three panels. The outer two carry white script on green, drawn only as a round shape.
  for (const d of [-1, 0, 1]) {
    const s = m + d * 0.98;
    gate.plate(details, [[s - 0.4, sill + 0.3], [s + 0.4, sill + 0.3], [s + 0.4, sill + 1.15], [s - 0.4, sill + 1.15]], 0.04, d ? GREEN : paint('#b9b9b2'));
    if (d) gate.plate(details, circle(s, sill + 0.72, 0.25, 9), 0.06, TRIM, [circle(s, sill + 0.7, 0.15, 7)]);
  }
  for (const u of [11.2, 15.4]) for (const w of [FENCE - 0.6, 15.2]) minaret(site, [u, w], base + sill + 0.1, w > 16 ? 5.4 : 4.4, w > 16 ? 0.55 : 0.42, 5, false);

  // Stairs climb to it from both sides behind sloping walls edged in green.
  for (const d of [-1, 1]) {
    const [near, far] = d < 0 ? [10.6, 6.4] : [16, 19.9];
    for (const [w, lift, foot] of [[FENCE - 0.15, 0, 0], [16.2, 1.5, 0]] as const) {
      const [a, b] = d < 0 ? [far, near] : [near, far];
      const wall = new WallFace(spot([a, w]), spot([b, w]), base);
      // `t` runs from the gate down to the foot.
      const top = (t: number): number => 1.9 + lift + 3.2 * (1 - t) ** 1.35;
      const s = (t: number): number => (d < 0 ? wall.length * (1 - t) : wall.length * t);
      const ts = [0, 0.2, 0.4, 0.6, 0.8, 1];
      const ridge = ts.map((t): P => [s(t), top(t)]);
      const ordered = d < 0 ? [...ridge].reverse() : ridge;
      wall.cutout(mesh, [[0, foot], ...ordered, [wall.length, foot]], -0.25, 0, WALL);
      for (let i = 0; i + 1 < ordered.length; i++) details.tube([wall.at(...ordered[i]!, 0), wall.at(...ordered[i + 1]!, 0)], 0.09, 5, GREEN);
      if (lift === 0) lamp(details, wall, s(0.5), 2.6);
    }
  }
  for (const s of [0.55, gate.length - 0.55]) lamp(details, gate, s, 5.1, 0.16);
}

/** Where the wall along Mayo Street stands. */
const FENCE = 17.9;

/** A black lantern on a bracket. */
function lamp(to: Mesh, wall: WallFace, s: number, y: number, out = 0): void {
  const [x, h, z] = wall.at(s, y, out + 0.28);
  wall.block(to, s - 0.03, s + 0.03, y - 0.1, y - 0.04, out + 0.28, IRON, out);
  to.turned(x, z, [[0.05, h - 0.12], [0.1, h], [0.17, h + 0.3]], 6, paint('#cfc8b0'));
  to.turned(x, z, [[0.22, h + 0.3], [0.1, h + 0.44], [0.03, h + 0.6]], 6, IRON);
}

/** The street wall: stepped pillars, a wall that sags between them, and arched ironwork above it. */
function fence(site: Site, posts: P[], base: number, gate = -1, ajar = false): void {
  const { mesh, details } = site;
  posts.forEach((at) => {
    const [x, z] = spot(at);
    const box = (half: number, y0: number, y1: number, p: Paint, to = mesh): void => to.box(x, z, U[0], U[1], half * 2, half * 2, base + y0, base + y1, p, p, true);
    box(0.52, 0, 1.75, WALL);
    box(0.6, 1.75, 2.05, GREEN);
    for (let i = 0; i < 3; i++) {
      box(0.36 - i * 0.03, 2.05 + i * 0.52, 2.57 + i * 0.52, TRIM);
      box(0.4 - i * 0.03, 2.5 + i * 0.52, 2.58 + i * 0.52, GREEN, details);
    }
    // Four small green horns round a cap.
    box(0.36, 3.6, 3.72, GREEN);
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
      const [p, q] = [x + (U[0] * a - U[1] * b) * 0.27, z + (U[1] * a + U[0] * b) * 0.27];
      details.pyramid(circle(p, q, 0.13, 4), base + 3.72, [p, base + 3.98, q], GREEN);
    }
  });
  posts.slice(0, -1).forEach((at, i) => {
    const wall = new WallFace(spot(at), spot(posts[i + 1]!), base);
    const [a, b] = [0.5, wall.length - 0.5];
    const n = 8;
    const sag = (t: number): number => 1.8 - 0.5 * Math.sin(t * Math.PI);
    const arch = (t: number): number => 2.05 + 0.75 * Math.sin(t * Math.PI);
    const pts = (f: (t: number) => number): P[] => Array.from({ length: n + 1 }, (_, k): P => [a + ((b - a) * k) / n, f(k / n)]);
    const open = i === gate;
    if (open && ajar) {
      // The driveway runs through here, so the leaves stand open, folded inwards.
      for (const s of [a, b]) leaf(site, wall, s);
      return;
    }
    if (!open) {
      const top = pts(sag);
      wall.cutout(mesh, [[a, 0], ...top, [b, 0]], -0.14, 0.14, WALL);
      for (let k = 0; k < n; k++) details.tube([wall.at(...top[k]!), wall.at(...top[k + 1]!)], 0.17, 6, GREEN);
    }
    const rail = pts(arch);
    for (let k = 0; k < n; k++) details.tube([wall.at(...rail[k]!), wall.at(...rail[k + 1]!)], 0.03, 4, IRON);
    const bars = Math.round((b - a) / 0.2);
    for (let k = 0; k <= bars; k++) {
      const t = k / bars;
      const s = a + (b - a) * t;
      const [y0, y1] = [open ? 0.08 : sag(t), arch(t) + 0.16];
      for (const back of [false, true]) wall.plate(details, [[s - 0.018, y0], [s + 0.018, y0], [s + 0.018, y1], [s, y1 + 0.1], [s - 0.018, y1]], back ? -0.012 : 0.012, IRON, [], back);
    }
    if (open) {
      for (const y of [0.15, 1.2]) wall.block(details, a, b, y, y + 0.06, 0.03, IRON, -0.03);
      // The leaves are shut.
      mesh.panel(wall.at(a, 0.1, 0.02), wall.at(b, 0.1, 0.02), wall.at(b, 0.9, 0.02), wall.at(a, 0.9, 0.02), IRON);
      mesh.panel(wall.at(b, 0.1, -0.02), wall.at(a, 0.1, -0.02), wall.at(a, 0.9, -0.02), wall.at(b, 0.9, -0.02), IRON);
    }
  });
}

/** One leaf of an open gate, at right angles to the wall. */
function leaf(site: Site, wall: WallFace, s: number): void {
  const [h, k] = [wall.at(s, 0, -0.4), wall.at(s, 0, -1.9)];
  const face = new WallFace([h[0], h[2]], [k[0], k[2]], h[1]);
  face.block(site.mesh, 0, face.length, 0.1, 0.9, 0.02, IRON, -0.02);
  for (const y of [1.2, 2.1]) face.block(site.details, 0, face.length, y, y + 0.05, 0.02, IRON, -0.02);
  for (let i = 0; i <= 7; i++) {
    const x = (i / 7) * (face.length - 0.04);
    face.block(site.details, x, x + 0.036, 0.9, 2.3 + Math.sin((i / 7) * Math.PI) * 0.12, 0.015, IRON, -0.015);
  }
}

/** A small open pavilion under a tiled roof. */
function pavilion(site: Site, u0: number, u1: number, w0: number, w1: number): void {
  const { mesh, details } = site;
  const [u, w] = [(u0 + u1) / 2, (w0 + w1) / 2];
  const y = groundAt(site, ...spot([u, w]));
  for (const a of [u0 + 0.4, u1 - 0.4]) for (const b of [w0 + 0.4, w1 - 0.4]) mesh.box(...spot([a, b]), U[0], U[1], 0.32, 0.32, y, y + 2.6, TRIM);
  const eaves = block(u0 - 0.1, u1 + 0.1, w0 - 0.1, w1 + 0.1);
  mesh.prism(block(u0 + 0.2, u1 - 0.2, w0 + 0.2, w1 - 0.2), y + 2.4, y + 2.6, WALL, WALL, true);
  mesh.floor(eaves, y + 2.6, WALL, [], true);
  const [x, z] = spot([u, w]);
  mesh.pyramid(eaves, y + 2.6, [x, y + 4, z], TILES);
  details.turned(x, z, [[0.14, y + 3.92], [0.2, y + 4.08], [0, y + 4.35]], 6, TILES);
  mesh.prism(block(u0 + 0.3, u1 - 0.3, w0 + 0.3, w1 - 0.3), y, y + 0.35, WALL, PAVING);
}

function mosque(site: Site): void {
  const { mesh } = site;
  const base = groundAt(site, ...CENTRE);
  hall(site, base);
  wing(site, base);
  gatehouse(site, base);
  // The forecourt, from the Dunlop Street gate to the steps.
  mesh.floor(block(1.9, 21, -31.8, -15), base + 0.05, PAVING);
  mesh.floor(block(6.3, 20.3, -15, 4.6), base + 0.05, PAVING);
  // Seen from outside, each run goes from left to right.
  fence(site, [-28.3, -24.1, -20.4, -15.2, -10.6, -6, -1.4, 3.1, 6.4].map((u): P => [u, FENCE]), base, 0);
  fence(site, [21, 16.4, 10.2, 6, 2.2].map((u): P => [u, -32]), base, 2, true);
  pavilion(site, -27.8, -24, 11.5, 15.3);
  pavilion(site, 11.1, 15.6, -24.3, -19.9);
}

const why = 'Masjid Abdul Gafoor is modelled by hand';
export default {
  models: [{ name: 'Masjid Abdul Gafoor', tile: '118_124', build: mosque }],
  corrections: {
    da9c18ff: { hide: true, why: `${why}. The map has the whole plot as one low block` },
    c77be02d: { hide: true, why: `${why}, with its tiled pavilion on Mayo Street` },
    ca5a952e: { hide: true, why: `${why}, with its tiled pavilion on Dunlop Street` },
  },
} satisfies Landmark;
