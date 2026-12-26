/**
 * Kampong Bahru Road from the viaduct to the junction by the warehouses, from street photos: a long
 * hedge between the lanes, pink homes with red roofs above the trees, white homes with green bay
 * windows, a depot in a patchwork of white and ochre, and the big warehouses whose blue panels
 * have diamonds on them, behind a wall of red brick. The green sides are in green-walls.ts.
 * Guessed: the backs of all buildings, and which panels of the depot have which colour.
 */
import { svy21ToWorld, tileOrigin } from '../../../src/world/grid.ts';
import { nearestOn, type City } from '../city.ts';
import type { Site } from '../generic.ts';
import type { V3 } from '../mesh.ts';
import { inset, orient, setBack, tidy, type P } from '../shape.ts';
import { ROOF, belt, lowest, sides, spot, type Side } from './downtown-kit.ts';
import { within } from './green-walls.ts';
import type { Landmark } from './index.ts';
import { STYLES, block } from './keppel-bay-homes.ts';
import { groundAt, mix, paint } from './kit.ts';
import { patch, slab } from './marina-kit.ts';
import { GREEN, bush } from './sentosa-gateway-beds.ts';

const ROAD = 'Kampong Bahru Road';
const hash = (a: number, b: number): number => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); };

const PINK = paint('#b27c70');
const PINK_TRIM = paint('#d6b3a6');
const RED_TILES = paint('#9c4f47', 'tiles');
const WINDOW = paint('#8f9da1', 'curtain', 'white');

/** Ten floors in pink, arches below, and two floors of windows in a steep red roof. */
function pinkHomes(site: Site): void {
  const { mesh, details, city } = site;
  const ring = tidy(city.outline('105_109', '25bae6ba'), 1.6);
  const y = lowest(site, ring);
  const storey = 3.2;
  const eaves = y + 0.6 + storey * 8;
  mesh.walls(ring, y - 0.2, eaves, PINK);
  for (const s of sides(ring)) {
    if (s.length < 3) continue;
    const n = Math.max(1, Math.round(s.length / 4));
    for (let i = 0; i < n; i++) {
      const m = ((i + 0.5) * s.length) / n;
      const half = Math.min(1.2, s.length / n / 2 - 0.4);
      for (let f = 0; f < 8; f++) {
        const low = y + 0.9 + f * storey;
        const arch = f % 4 === 3 || f < 2;
        patch(mesh, s, m - half, m + half, low, low + (arch ? 1.6 : 2), 0.04, WINDOW);
        if (arch) for (let k = 0; k < 4; k++) {
          const at = (j: number): V3 => { const a = (j / 4) * Math.PI; const [x, z] = spot(s, m + Math.cos(a) * half, 0.04); return [x, low + 1.6 + Math.sin(a) * 0.7, z]; };
          const [x, z] = spot(s, m, 0.04);
          const corner: V3 = [x, low + 1.6, z];
          mesh.quad(corner, at(k), at(k + 1), corner, WINDOW, [0, 0, 0.1, 0.1]);
        }
        slab(details, s, m - half - 0.15, m + half + 0.15, low - 0.9, low, 0, 0.7, PINK_TRIM);
      }
    }
  }
  belt(mesh, ring, eaves - 0.3, 0.4, 0.5, PINK_TRIM);
  const top = inset(ring, 3.4);
  mesh.loft(ring, eaves + 0.1, top, eaves + 5.6, RED_TILES);
  mesh.floor(top, eaves + 5.6, RED_TILES);
}

const PANEL = paint('#d6d7d1');
const OCHRE = paint('#c9a45e');
const MAROON = paint('#8a5a50');
const PALE = paint('#b9bcb4');
const BLUE_GLASS = paint('#5f8ca3', 'curtain', 'white');

/** Panels of white and ochre over the whole depot, with dark red bands and a row of blue windows on top. */
function depot(site: Site, tile: string, id: string, floors: number): void {
  const { mesh, city } = site;
  const ring = tidy(city.outline(tile, id), 0.8);
  const y = lowest(site, ring);
  const storey = 3.7;
  const top = y + floors * storey;
  mesh.walls(ring, y - 0.2, top, PANEL);
  for (const [j, s] of sides(ring).entries()) {
    const n = Math.max(1, Math.round(s.length / 2.3));
    const wide = s.length / n;
    for (let f = 0; f < floors * 2; f++) for (let i = 0; i < n; i++) {
      const low = y + (f * storey) / 2;
      const floor = Math.floor(f / 2);
      const inner = i > 2 && i < n - 2;
      const window = floor === floors - 1 && f % 2 === 0 && inner && i % 7 !== 0;
      // Bands of three or four panels, with gaps.
      const band = !window && floor > 0 && floor < floors - 2 && f % 2 === 0 && inner && hash(Math.floor(i / 4) + j * 17, floor) < 0.7;
      const ochre = hash(i + j * 31, Math.floor(f / (1 + Math.floor(hash(i, j) * 3))) + 5) < 0.34;
      const p = window ? BLUE_GLASS : band ? (hash(Math.floor(i / 2) + j, floor + 9) < 0.5 ? MAROON : PALE) : ochre ? OCHRE : undefined;
      if (p) patch(mesh, s, i * wide, (i + 1) * wide, low + (band || window ? 0.3 : 0), low + storey / 2, 0.03, p);
    }
    for (let i = 7; i < n - 2; i += 7) slab(mesh, s, i * wide - 0.35, i * wide + 0.35, y - 0.2, top, 0, 0.35, PANEL);
  }
  mesh.floor(ring, top, ROOF);
  belt(mesh, ring, top - 0.1, 0.5, 0.15, PALE);
}

const WALL = paint('#d3d6d5');
const LIGHT = paint('#5b9cc0');
const DARK = paint('#2b5c74');
const SHADE = paint('#3c474c');
const BAR = paint('#cfd6d8');

/** One bay of a warehouse: a light blue panel with a dark diamond, white lines from corner to corner and a small white pattern in the middle. */
function diamond(site: Site, s: Side, from: number, to: number, y0: number, y1: number): void {
  const { mesh, details } = site;
  const at = (u: number, v: number, out: number): V3 => { const [x, z] = spot(s, mix(from, to, u), out); return [x, mix(y0, y1, v), z]; };
  patch(mesh, s, from, to, y0, y1, 0.05, LIGHT);
  mesh.quad(at(0.5, 0.06, 0.08), at(0.92, 0.5, 0.08), at(0.5, 0.94, 0.08), at(0.08, 0.5, 0.08), DARK, [0, 0, 1, 1]);
  const line = (m: typeof mesh, a: P, b: P, wide: number): void => {
    const [l, h] = [to - from, y1 - y0];
    const [dx, dy] = [(b[0] - a[0]) * l, (b[1] - a[1]) * h];
    const d = Math.hypot(dx, dy);
    const [ox, oy] = [((-dy / d) * wide) / 2 / l, ((dx / d) * wide) / 2 / h];
    m.quad(at(a[0] - ox, a[1] - oy, 0.12), at(b[0] - ox, b[1] - oy, 0.12), at(b[0] + ox, b[1] + oy, 0.12), at(a[0] + ox, a[1] + oy, 0.12), BAR, [0, 0, 1, 1]);
  };
  line(mesh, [0, 0], [1, 1], 0.3);
  line(mesh, [0, 1], [1, 0], 0.3);
  for (const [cx, cy, r] of [[0.5, 0.5, 0.13], [0.5, 0.61, 0.09], [0.5, 0.39, 0.09]] as const) {
    const corners: P[] = [[cx, cy - r], [cx + r, cy], [cx, cy + r], [cx - r, cy]];
    corners.forEach((c, i) => line(details, c, corners[(i + 1) % 4]!, 0.16));
  }
}

function warehouse(site: Site, tile: string, id: string): void {
  const { mesh, details, city } = site;
  // On the map a drive runs just inside the outline on the south-west side.
  const outline = orient(tidy(city.outline(tile, id), 2));
  const ring = setBack(outline, sides(outline).map(({ n }) => (n[0] < 0 && n[1] > 0 ? 7 : 0.5))) ?? inset(outline, 7);
  const y = lowest(site, ring);
  const [ledge, low, high, top] = [y + 4.2, y + 7.2, y + 14, y + 15.6];
  mesh.walls(ring, y - 0.2, top, WALL);
  for (const s of sides(ring)) {
    if (s.length < 6) continue;
    // Loading bays below, in the shade of the ledge.
    patch(mesh, s, 0.6, s.length - 0.6, y + 0.4, ledge - 0.4, 0.04, SHADE);
    const n = Math.max(1, Math.round(s.length / 9.5));
    for (let i = 0; i < n; i++) {
      const [a, b] = [(i * s.length) / n, ((i + 1) * s.length) / n];
      diamond(site, s, a + 1, b - 1, low, high);
      patch(mesh, s, a + 1, b - 1, ledge + 0.7, low - 0.35, 0.04, SHADE);
      // Two posts with rungs between them, like a ladder.
      for (const u of [a + 0.15, a + 0.95, b - 0.95, b - 0.15]) slab(u === a + 0.95 || u === b - 0.95 ? details : mesh, s, u - 0.14, u + 0.14, ledge, top - 0.7, 0, 0.55, BAR);
      for (let up = ledge + 0.9; up < top - 1; up += 0.95) slab(details, s, a, a + 0.9, up, up + 0.22, 0.1, 0.45, BAR);
    }
  }
  belt(mesh, ring, ledge - 0.5, 1, 0.9, WALL);
  belt(mesh, ring, top - 0.7, 0.8, 1.3, paint('#a9b1b3', 'metal'));
  mesh.floor(ring, top + 0.05, ROOF);
}

const BRICK = paint('#8e4436', 'brick');
/** The wall in front of the warehouses, between the footpath and the drive behind it. */
const FRONT: [number, number][] = [[27216, 28134.5], [27257, 28156.5], [27298, 28187], [27336, 28222.5], [27368, 28251]];

/** Red brick between pairs of white posts with rungs, and a clipped hedge at its foot. */
function brickWall(site: Site, tx: number, ty: number): void {
  const { city, mesh, details, dx, dz } = site;
  for (let i = 0; i + 1 < FRONT.length; i++) {
    const [a, b] = [svy21ToWorld(...FRONT[i]!), svy21ToWorld(...FRONT[i + 1]!)];
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    const t: P = [(b.x - a.x) / length, (b.z - a.z) / length];
    // Towards the road.
    const n: P = [t[1], -t[0]];
    const count = Math.round(length / 8);
    const bay = length / count;
    for (let k = 0; k < count; k++) {
      const at = (along: number, out = 0): P => [a.x + t[0] * (along + k * bay) + n[0] * out, a.z + t[1] * (along + k * bay) + n[1] * out];
      const middle = at(bay / 2);
      if (!within(tx, ty, middle) || ![0, 0.5, 1].every((u) => city.isOpenGround(...at(bay * u)))) continue;
      const inTile = ([x, z]: P): P => [x + dx, z + dz];
      const y = city.groundAt(...middle);
      mesh.box(...inTile(middle), ...t, bay - 1.1, 0.3, y - 0.2, y + 3.2, BRICK);
      for (const u of [0.15, 0.95]) mesh.box(...inTile(at(u - 0.55)), ...t, 0.26, 0.6, y - 0.2, y + 3.5, WALL);
      for (let up = 0.4; up < 3.3; up += 0.7) details.box(...inTile(at(0)), ...t, 0.7, 0.3, y + up, y + up + 0.2, WALL);
      for (const u of [0.25, 0.75]) {
        const foot = at(bay * u, 1);
        if (city.isOpenGround(...foot) && hash(k, i + u) < 0.85) bush(site, ...inTile(foot), y, t, bay / 2 + 0.1, 1.1, 0.95, 5, GREEN);
      }
    }
  }
}

const PIECE = 4.6;
/** Places along the strip between the lanes. Where it is wide, there is a row beside each of the roads. */
function middle(city: City, tx: number, ty: number): { at: P; t: P; wide: number; k: number }[] {
  const o = tileOrigin(tx, ty);
  const all = city.streetsNear(o.x + 128, o.z + 128, 190).filter((s) => s.level === 0);
  const found: { at: P; t: P; wide: number; k: number }[] = [];
  for (const own of all.filter((s) => s.name === ROAD)) for (let i = 0; i + 1 < own.points.length; i++) {
    const [a, b] = [own.points[i]!, own.points[i + 1]!];
    const length = Math.hypot(b[0] - a[0], b[2] - a[2]);
    const t: P = [(b[0] - a[0]) / length, (b[2] - a[2]) / length];
    const n = Math.max(1, Math.round(length / 0.5));
    for (let j = 0; j < n; j++) {
      const [x, z] = [mix(a[0], b[0], (j + 0.5) / n), mix(a[2], b[2], (j + 0.5) / n)];
      for (const other of all) {
        if (other.name !== ROAD || other.id === own.id) continue;
        const q = nearestOn(other, x, z);
        const wide = q.distance - own.width / 2 - other.width / 2;
        if (wide < 1.5 || wide > 24) continue;
        const [ux, uz] = [(q.x - x) / q.distance, (q.z - z) / q.distance];
        // Straight across only: at the ends of a strip the nearest point lies ahead.
        if (Math.abs(ux * t[0] + uz * t[1]) > 0.25) continue;
        const by = own.width / 2 + (wide < 6 ? wide / 2 : 1.6);
        const at: P = [x + ux * by, z + uz * by];
        if (found.some((p) => Math.hypot(p.at[0] - at[0], p.at[1] - at[1]) < (Math.abs((p.at[0] - at[0]) * t[1] - (p.at[1] - at[1]) * t[0]) > 2 ? 2 : PIECE + 0.05))) continue;
        const clear = [-1, -0.5, 0, 0.5, 1].every((s) => {
          const [px, pz] = [at[0] + (t[0] * s * PIECE) / 2, at[1] + (t[1] * s * PIECE) / 2];
          return city.isOpenGround(px, pz) && !all.some((s2) => nearestOn(s2, px, pz).distance < s2.width / 2 + 0.6);
        });
        if (clear) found.push({ at, t, wide: Math.min(wide, 3.4), k: Math.floor((at[0] * 0.5 - at[1]) / PIECE) });
      }
    }
  }
  return found;
}

/** The strip between the lanes: a clipped hedge of climbers up to the junction, then low bushes beside the railings. */
function median(site: Site, tx: number, ty: number): void {
  const { city, dx, dz } = site;
  const junction = svy21ToWorld(27125, 28110).x;
  // From here on the strip is an open lawn with trees.
  const lawn = svy21ToWorld(27400, 28300).x;
  for (const { at, t, wide, k } of middle(city, tx, ty)) {
    if (!within(tx, ty, at) || at[0] > lawn) continue;
    const y = city.groundAt(...at);
    if (at[0] < junction && k % 9) bush(site, at[0] + dx, at[1] + dz, y, t, 4.85, Math.min(1.7, wide - 0.8), 1, 6, GREEN);
    // The street layer has the railings, where LTA lists them.
    else if (at[0] >= junction && k % 3) bush(site, at[0] + dx - t[1] * 0.6, at[1] + dz + t[0] * 0.6, y, t, 3.4, 0.8, 0.45, 3, GREEN);
  }
}

/** Old stained concrete above the hedge, with a railing along the top. */
function oldWall(site: Site): void {
  const { mesh, dx, dz } = site;
  const line: [number, number][] = [[27137.5, 27963], [27129.8, 27984.5], [27124.8, 28008]];
  const concrete = paint('#6f6d65', 'roof');
  for (let i = 0; i + 1 < line.length; i++) {
    const [a, b] = [svy21ToWorld(...line[i]!), svy21ToWorld(...line[i + 1]!)];
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    const t: P = [(b.x - a.x) / length, (b.z - a.z) / length];
    const [x, z] = [(a.x + b.x) / 2 + dx, (a.z + b.z) / 2 + dz];
    const y = groundAt(site, x, z);
    mesh.box(x, z, ...t, length + 0.6, 1, y - 0.2, y + 6, concrete);
    mesh.tube([[a.x + dx, y + 7, a.z + dz], [b.x + dx, y + 7, b.z + dz]], 0.05, 4, SHADE);
    for (let d = 0; d <= length; d += 2.4) mesh.tube([[a.x + dx + t[0] * d, y + 5.9, a.z + dz + t[1] * d], [a.x + dx + t[0] * d, y + 7, a.z + dz + t[1] * d]], 0.04, 4, SHADE);
  }
}

const HOMES: { tile: string; ids: string[] }[] = [
  { tile: '105_109', ids: ['3128c22d', '6b5e6f4f'] },
  { tile: '105_110', ids: ['56f4eb37', '79512ebf', 'bed823bf'] },
];
/** White towers with deep balconies north of the warehouses. */
const TOWERS = [{ id: '10ed7fcc', floors: 13 }, { id: '16e3922b', floors: 13 }];
const why = 'Modelled by hand in kampong-bahru-road.ts';
const HIDDEN = ['25bae6ba', 'df8719d6', 'b7b08036', 'eba0fb6e', 'db928a17', 'd2952463', ...HOMES.flatMap(({ ids }) => ids),
  // Sheds which photos show nothing of.
  '0773a29e', 'a311bbb1', '2388553c', 'dfc40088', 'e654fea5',
  // A hut on the map that stands half on a drive.
  '314b6488', ...TOWERS.map(({ id }) => id)];
const each = (name: string, tiles: string[], build: (site: Site, tx: number, ty: number) => void): NonNullable<Landmark['models']> => tiles.map((tile) => {
  const [tx, ty] = tile.split('_').map(Number) as [number, number];
  return { name: `Kampong Bahru Road: ${name} in ${tile}`, tile, build: (site) => build(site, tx, ty) };
});
export default {
  models: [
    { name: 'Kampong Bahru Road: pink homes with red roofs', tile: '105_109', build: pinkHomes },
    { name: 'Kampong Bahru Road: old concrete wall', tile: '105_109', build: oldWall },
    { name: 'Kampong Bahru Road: depot in white and ochre', tile: '106_109', build: (site) => depot(site, '106_109', 'df8719d6', 7) },
    { name: 'Kampong Bahru Road: low part of the depot', tile: '106_108', build: (site) => depot(site, '106_108', 'b7b08036', 3) },
    { name: 'Kampong Bahru Road: warehouse with blue diamonds, west', tile: '106_109', build: (site) => warehouse(site, '106_109', 'eba0fb6e') },
    { name: 'Kampong Bahru Road: warehouse with blue diamonds, south', tile: '106_109', build: (site) => warehouse(site, '106_109', 'db928a17') },
    { name: 'Kampong Bahru Road: warehouse with blue diamonds, east', tile: '107_110', build: (site) => warehouse(site, '107_110', 'd2952463') },
    ...HOMES.map(({ tile, ids }) => ({ name: `Kampong Bahru Road: white homes in ${tile}`, tile, build: (site: Site) => { for (const id of ids) block(site, tile, id, 10, STYLES.marina); } })),
    ...TOWERS.map(({ id, floors }) => ({ name: `Kampong Bahru Road: white tower ${id}`, tile: '106_110', build: (site: Site) => block(site, '106_110', id, floors, STYLES.dock) })),
    ...each('brick wall', ['106_109', '106_110'], brickWall),
    ...each('hedge between the lanes', ['105_109', '106_108', '106_109', '106_110', '107_110'], median),
  ],
  corrections: Object.fromEntries(HIDDEN.map((id) => [id, { hide: true as const, why }])),
} satisfies Landmark;
