/**
 * Serangoon Road, Buffalo Road and Campbell Lane: rows of shophouses in strong colours, upright
 * boards crowding over the pavement, and stalls that thread flower garlands. Colours and boards
 * follow the look of photos, not particular houses, and where each stall stands is made up.
 * The trades and names on the boards are the invented ones of tools/shopfronts.
 */
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { smallCell, uprightCell } from '../../../src/modules/shopfronts/atlas.ts';
import { tileId, tileOrigin } from '../../../src/world/grid.ts';
import { small } from '../../hawker/small.ts';
import { TRADES } from '../../shopfronts/catalogue.ts';
import { choose, dice } from '../../shopfronts/kit.ts';
import { Frame, art, type Coat } from '../../shopfronts/mesh.ts';
import { Place } from '../chinese.ts';
import { ROOT, type City, type Correction, type Feature } from '../city.ts';
import type { Site } from '../generic.ts';
import type { Mesh, Paint, V3 } from '../mesh.ts';
import { area, centroid, toRing, type P } from '../shape.ts';
import type { Landmark } from './index.ts';
import { paint } from './kit.ts';
import { BUFFALO, CAMPBELL, SERANGOON, beside, lengthOf, spot, toWall, type Line } from './little-india/road.ts';

/** A wall and the shutters that go with it. */
type Scheme = readonly [wall: string, shutters: NonNullable<Paint['accent']>];
const STREET: readonly Scheme[] = [
  ['#e2b93c', 'blue'], ['#efe6d0', 'timber'], ['#4f86b5', 'white'], ['#d98a4a', 'oxblood'], ['#b9d6c4', 'green'], ['#ebdfc2', 'green'], ['#b8453a', 'ochre'],
  ['#f0ebdf', 'charcoal'], ['#7fb7b0', 'timber'], ['#e8b7a4', 'turquoise'], ['#e6c65c', 'green'], ['#dcd5c6', 'blue'], ['#8f6aa0', 'white'], ['#e4a13f', 'turquoise'],
  ['#a9c8dc', 'oxblood'], ['#e9dfc8', 'turquoise'], ['#c65f6a', 'white'], ['#93b36a', 'timber'],
];
/** Buffalo Road is yellow with green shutters nearly all along. */
const MARKET: readonly Scheme[] = [['#e6cf8a', 'green'], ['#dfc276', 'green'], ['#ead9a6', 'green'], ['#e3b878', 'turquoise'], ['#e8d28e', 'green']];

const [WEST, EAST, SOUTH, NORTH] = [115, 120, 124, 128];
const LARGEST = 420;

/** Every shophouse with its front on one of the streets, painted so that no two neighbours match. */
async function colours(): Promise<{ styles: Record<string, Correction>; rich: Set<string> }> {
  const taken = new Set(Object.keys(JSON.parse(await readFile(join(import.meta.dirname, '../corrections.json'), 'utf8')) as object));
  // Houses that were looked up in street photos keep their real colours.
  const surveys = join(import.meta.dirname, '../surveys');
  for (const file of (await readdir(surveys)).filter((name) => name.endsWith('.json'))) {
    const { buildings } = JSON.parse(await readFile(join(surveys, file), 'utf8')) as { buildings: Record<string, unknown> };
    for (const id of Object.keys(buildings)) taken.add(id.slice(0, 8));
  }
  // Other files here have a say about these: the temple, the house of Tan Teng Niah and Tekka Centre.
  for (const id of ['fb8002a2', '74b50eb2', 'a68c817e', '3f4afac9', 'da56a283', '984dab3c', '72dab213', 'e7a08860', '744011f5']) taken.add(id);
  const houses: { id: string; street: 0 | 1 | 2; along: number; side: number }[] = [];
  for (let tx = WEST; tx <= EAST; tx++) for (let ty = SOUTH; ty <= NORTH; ty++) {
    let features: Feature[];
    try {
      features = JSON.parse(await readFile(join(ROOT, 'data/map/buildings', `${tileId(tx, ty)}.json`), 'utf8')) as Feature[];
    } catch (error) {
      // Tiles that the map does not have yet.
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
      continue;
    }
    const o = tileOrigin(tx, ty);
    for (const { id, height, parts, polygons } of features) {
      const key = id.slice(0, 8);
      const ring = toRing(polygons[0]?.[0] ?? []).map(([x, z]): P => [x + o.x, z + o.z]);
      if (ring.length < 3 || parts?.length || height > 14 || area(ring) > LARGEST || taken.has(key)) continue;
      const near = [SERANGOON, BUFFALO, CAMPBELL].map((line) => {
        const { along, side } = beside(line, centroid(ring));
        return { along, side, gap: Math.min(...ring.map((p) => beside(line, p).distance)) };
      });
      const street = near.findIndex(({ gap }) => gap < 12.5) as 0 | 1 | 2 | -1;
      if (street >= 0) houses.push({ id: key, street: street as 0 | 1 | 2, ...near[street]! });
    }
  }
  const styles: Record<string, Correction> = {};
  const rich = new Set<string>();
  const row = (h: (typeof houses)[number]): number => h.street * 2 + (h.side > 0 ? 1 : 0);
  houses.sort((a, b) => row(a) - row(b) || a.along - b.along);
  houses.forEach((h, i) => {
    const schemes = h.street === 1 ? MARKET : STREET;
    // Steps of seven go through the whole list before a colour comes back.
    const [colour, accent] = schemes[(i * (h.street === 1 ? 2 : 7) + row(h) * 4) % schemes.length]!;
    styles[h.id] = { look: { colour, accent }, why: 'Painted like the rows in photos of Little India' };
    if (i % 3) rich.add(h.id);
  });
  return { styles, rich };
}
const { styles, rich } = await colours();

const STEEL = paint('#a9adad');
const POLE = paint('#6f6a62');
const CLOTHS = [['#c9582f', '#dccfb4'], ['#2f6f5a', '#d9d0b8'], ['#b23a4a', '#e0c79a'], ['#3a64a0', '#dcd5c4']].map((pair) => pair.map((c) => paint(c)));
const MARIGOLD = paint('#e08a1e');
const YELLOW = paint('#e6bd32');
const JASMINE = paint('#e9e6d6');
const ROSE = paint('#a8263c');
const PINK = paint('#d06a94');
const LEAF = paint('#4f7d3c');
const THREADS: readonly (readonly Paint[])[] = [[MARIGOLD, YELLOW], [JASMINE], [JASMINE, ROSE], [YELLOW], [MARIGOLD], [JASMINE, PINK, LEAF], [ROSE, YELLOW], [MARIGOLD, JASMINE]];

/** A string of flower heads that runs through the points, thick where a flower sits and thin between two. */
function string(mesh: Mesh, line: readonly V3[], radius: number, colours: readonly Paint[]): void {
  line.slice(1).forEach((b, i) => {
    const a = line[i]!;
    const p = colours[i % colours.length]!;
    const ring = (c: V3, r: number): V3[] => [[r, 0], [0, r], [-r, 0], [0, -r]].map(([dx, dz]): V3 => [c[0] + dx!, c[1], c[2] + dz!]);
    const middle: V3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
    const [low, wide, high] = a[1] < b[1] ? [ring(a, radius * 0.45), ring(middle, radius), ring(b, radius * 0.45)] : [ring(b, radius * 0.45), ring(middle, radius), ring(a, radius * 0.45)];
    for (const [from, to] of [[low, wide], [wide, high]] as const) {
      for (let k = 0; k < 4; k++) {
        const n = (k + 1) % 4;
        mesh.quad(from[n]!, from[k]!, to[k]!, to[n]!, p, [0, 0, 0.1, 0.1]);
      }
    }
  });
}

/**
 * A stall where garlands are threaded and sold. `at` is the middle of its back edge on the ground,
 * and it looks out along v. It is 2.5 m wide, and 1.5 m deep with the roof.
 */
function garlands(site: Site, at: Place, key: string): void {
  const { mesh, details } = site;
  const roll = dice(key);
  const n = Math.floor(roll(0) * 64);
  const [half, deep, high] = [1.25, 1.05, 0.8];
  // The front may stand on the lane, below the kerb.
  const foot = (u: number, v: number): number => {
    const [x, z] = at.p(u, v);
    return Math.max(-0.3, Math.min(0, site.city.pavingAt(x - site.dx, z - site.dz) - at.y));
  };
  // A table on steel legs behind a painted board, and a frame of poles.
  at.box(mesh, 0, deep / 2 + 0.05, half * 2, deep - 0.1, high - 0.05, high, STEEL, STEEL, true);
  at.box(mesh, 0, deep - 0.03, half * 2 - 0.06, 0.03, 0.06, high - 0.05, paint(['#2f6b52', '#a63f34', '#35608f'][n % 3]!), undefined, false);
  for (const u of [-half + 0.03, half - 0.03]) for (const v of [0.08, deep]) at.box(mesh, u, v, 0.045, 0.045, foot(u, v), v > 0.5 ? 2.3 : 2.62, POLE, POLE, false);
  for (const [v, h] of [[deep, 2.18], [0.55, 2.3]] as const) at.box(details, 0, v, half * 2, 0.03, h, h + 0.03, POLE, POLE, true);

  // A cloth roof in stripes, its edge cut in points.
  const [back, front, out] = [2.66, 2.3, deep + 0.45];
  const cloth = CLOTHS[n % CLOTHS.length]!;
  const strips = 8;
  for (let i = 0; i < strips; i++) {
    const [u0, u1] = [(i / strips) * 2 - 1, ((i + 1) / strips) * 2 - 1].map((t) => t * (half + 0.12)) as P;
    const p = cloth[i % 2]!;
    const [a, b, c, d]: V3[] = [at.at(u0, out, front), at.at(u1, out, front), at.at(u1, -0.05, back), at.at(u0, -0.05, back)];
    mesh.quad(a!, b!, c!, d!, p, [0, 0, 0.1, 0.1]);
    mesh.quad(b!, a!, d!, c!, p, [0, 0, 0.1, 0.1]);
    const tip = at.at((u0 + u1) / 2, out, front - 0.2);
    details.quad(tip, b!, a!, a!, p, [0, 0, 0.1, 0.1]);
    details.quad(tip, a!, b!, b!, p, [0, 0, 0.1, 0.1]);
  }

  small(site.goods, (goods) => {
    // Loops of flowers side by side along both rails. Long ones for a doorway or a god, short ones for hair.
    for (const [row, v, top] of [[0, deep, 2.17], [1, 0.55, 2.29]] as const) {
      const count = row ? 11 : 13;
      for (let i = 0; i < count; i++) {
        const u = -half + 0.14 + (i * (half * 2 - 0.28)) / (count - 1);
        // The front row leaves the middle free, so the seller can be seen.
        const drop = (row ? 0.95 : Math.abs(u) < 0.6 ? 0.34 : 0.82) * (0.8 + roll(10 + row * 20 + i) * 0.3);
        const colours = THREADS[(i * 3 + n + row) % THREADS.length]!;
        const beads = Math.max(4, Math.round(drop / 0.095));
        const w = 0.055;
        const line = Array.from({ length: beads * 2 + 1 }, (_, k): V3 => {
          const t = k / (beads * 2);
          // Down one side and up the other.
          return at.at(u + (t - 0.5) * 2 * w, v + 0.02, top - drop * (1 - Math.abs(t * 2 - 1) ** 3));
        });
        string(goods, line, 0.031, colours);
        if (roll(60 + row * 20 + i) < 0.45) {
          const [x, y, z] = at.at(u, v + 0.02, top - drop - 0.12);
          goods.turned(x, z, [[0, y - 0.05], [0.05, y + 0.02], [0.03, y + 0.1], [0, y + 0.13]], 6, colours.length > 1 ? colours[1]! : ROSE);
        }
      }
    }
    // Heaps of loose flowers on round trays, and coils of threaded jasmine.
    for (let i = 0; i < 4; i++) {
      const [x, y, z] = at.at(-half + 0.35 + i * 0.6, deep - 0.33, high);
      goods.turned(x, z, [[0.25, y], [0.27, y + 0.04], [0.24, y + 0.04]], 10, STEEL);
      const p = [MARIGOLD, JASMINE, ROSE, YELLOW, PINK][(i + n) % 5]!;
      if (p === JASMINE) for (const r of [0.2, 0.13, 0.06]) goods.turned(x, z, [[r - 0.03, y + 0.04], [r + 0.02, y + 0.08], [r - 0.03, y + 0.12 + (0.2 - r) * 0.3]], 10, p);
      else goods.turned(x, z, [[0.23, y + 0.04], [0.21, y + 0.11], [0.12, y + 0.18], [0, y + 0.21]], 9, p);
    }
  });
  // Buckets of cut flowers in front, with the same painted bunches as the florists.
  const near = new Frame(site.goods, at.p(-half, 0), at.p(half, 0));
  for (const s of [0.3, 0.72, 1.85, 2.25]) {
    const [x, y, z] = near.at(s, deep + 0.22, at.y + foot(s - half, deep + 0.22));
    const tall = 0.32 + roll(90 + Math.round(s * 10)) * 0.08;
    site.goods.turned(x, z, [[0.12, y], [0.16, y + tall]], 8, { colour: ['#8f9694', '#3f6a86', '#a8503f'][Math.round(s * 9 + n) % 3]!, finish: 'metal' });
    for (let k = 0; k < 3; k++) {
      const a = k * 2.09 + s;
      site.goods.turned(x + Math.cos(a) * 0.09, z + Math.sin(a) * 0.09, [[0.05, y + tall - 0.04], [0.14, y + tall + 0.16], [0, y + tall + 0.24 + roll(100 + k) * 0.1]], 6, art(smallCell('flowers')));
    }
  }
  // Two bare bulbs, a seller on a stool behind the table and somebody choosing.
  for (const u of [-0.6, 0.6]) {
    const [x, y, z] = at.at(u, 0.75, 2.12);
    site.goods.turned(x, z, [[0, y - 0.05], [0.045, y], [0.02, y + 0.09], [0, y + 0.2]], 6, { colour: '#f6dfa8', glow: 9 });
    site.glow?.push(...[x, y, z].map((k) => Math.round(k * 100) / 100));
  }
  const person = (u: number, v: number, sells: 0 | 1): void => {
    const [x, y, z] = at.at(u, v, 0);
    site.standing?.push(...[x, y, z, sells ? Math.atan2(at.uz, -at.ux) : Math.atan2(-at.uz, at.ux)].map((k) => Math.round(k * 100) / 100), sells);
  };
  person(0, 0.02, 1);
  if (roll(5) < 0.6) person((roll(6) - 0.5) * 1.2, deep + 0.75, 0);
  site.blockers.rings.push({ points: at.moved(0, deep / 2 + 0.15).ring(half * 2, deep + 0.4), bottom: at.y - 0.3, top: at.y + 2 });
}

/** An upright board on brackets, standing out from the upper floor. */
function board(site: Site, wall: Place, low: number, tall: number, key: string): void {
  const roll = dice(key);
  const shop = choose('little-india', roll, wall.x - site.dx, wall.z - site.dz, site.placed);
  const [, , w, h] = uprightCell(0);
  const f = new Frame(site.shops, wall.p(-1, 0), wall.p(1, 0));
  const [o0, o1] = [0.28, 0.28 + (tall * w) / h];
  const [y0, y1] = [wall.y + low, wall.y + low + tall];
  const face: Coat = art(uprightCell(TRADES.indexOf(shop.trade)), { colour: shop.board, ink: shop.ink, glow: shop.style === 'lightbox' ? 2 : 1 });
  const edge: Coat = { colour: shop.board };
  f.side(1.07, o0, o1, y0, y1, true, face);
  f.side(0.93, o0, o1, y0, y1, false, face);
  f.front(0.93, 1.07, y0, y1, o1, edge);
  f.top(0.93, 1.07, o0, o1, y1, edge);
  f.under(0.93, 1.07, o0, o1, y0, edge);
  for (const y of [y0 + 0.3, y1 - 0.35]) f.box(0.97, 1.03, 0, o0, y, y + 0.05, { colour: '#4b4f52' }, { bottom: true });
}

/** A spot beside a street that looks across it. `room` is how far it stands from the middle. */
function facing(site: Site, line: Line, along: number, way: 1 | -1, room: number): Place {
  const { at: [x, z], ux, uz } = spot(line, along, room * way);
  const y = site.city.pavingAt(x, z);
  // The wall is behind, so it looks back to the middle.
  return new Place(x + site.dx, z + site.dz, y, way > 0 ? -ux : ux, way > 0 ? -uz : uz);
}

const inTile = ({ dx, dz }: Site, [x, z]: P): boolean => x + dx >= 0 && x + dx < 256 && z + dz >= 0 && z + dz < 256;
/** Metres in from the end of the first street and from the crossing lanes, where nothing should stand. */
const clearOfWays = (city: City, x: number, z: number, own: string): boolean =>
  !city.streetsNear(x, z, 9).some((s) => s.kind === 'road' && s.name !== own && s.points.some((a, i) => {
    const b = s.points[i + 1];
    if (!b) return false;
    const [ex, ez] = [b[0] - a[0], b[2] - a[2]];
    const t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (z - a[2]) * ez) / (ex * ex + ez * ez || 1)));
    return Math.hypot(a[0] + ex * t - x, a[2] + ez * t - z) < s.width / 2 + 1.6;
  }));

function street(site: Site): void {
  // Boards along Serangoon Road, about one for every second shop, at changing heights.
  for (const way of [1, -1] as const) {
    for (let d = 20, i = 0; d < lengthOf(SERANGOON); d += 6.3, i++) {
      const roll = dice(`serangoon/${way}/${i}`);
      const along = d + roll(1) * 3;
      if (roll(2) < 0.3 || !inTile(site, spot(SERANGOON, along, 10 * way).at)) continue;
      const wall = toWall(site.city, SERANGOON, along, way);
      if (!wall?.shophouse || wall.top < 6.5) continue;
      const tall = 1.9 + roll(3) * 0.9;
      const low = 4.15 + roll(4) * Math.max(0, wall.top - 1.3 - tall - 4.15);
      if (low + tall > wall.top - 0.4) continue;
      const at = facing(site, SERANGOON, along, way, wall.room);
      board(site, new Place(at.x, at.z, site.city.groundAt(at.x - site.dx, at.z - site.dz), at.ux, at.uz), low, tall, `serangoon/board/${way}/${i}`);
    }
  }
  // Garland stalls: near Campbell Lane and Buffalo Road, beside the temple, and further up the road.
  const stand = (line: Line, name: string, along: number, way: 1 | -1, kerb: number): void => {
    const wall = Math.min(...[-1.3, 0, 1.3].map((k) => toWall(site.city, line, along + k, way)?.room ?? 0));
    // Deep enough for the stall and somebody in front of it, short of the kerb.
    if (wall - 1.8 < kerb) return;
    const at = facing(site, line, along, way, wall - 0.12);
    const middle: P = [at.x - site.dx, at.z - site.dz];
    if (inTile(site, middle) && clearOfWays(site.city, ...middle, name)) garlands(site, at, `garlands/${name}/${way}/${Math.round(along)}`);
  };
  for (const along of [70, 92, 134, 178, 214, 262, 318, 372, 430, 505, 580, 660]) for (const way of [1, -1] as const) {
    if (dice(`stand/${along}`)(way + 2) < 0.62) stand(SERANGOON, 'Serangoon Road', along + way * 4, way, 7.3);
  }
  for (const [i, along] of [14, 22, 31, 43, 58, 69, 82, 96].entries()) stand(CAMPBELL, 'Campbell Lane', along, i % 3 === 2 ? -1 : 1, 1.2);
}

export default {
  models: ['117_124', '117_125', '117_126', '118_126', '118_127', '119_127', '119_128'].map((tile) => ({ name: `Serangoon Road ${tile}`, tile, build: street })),
  corrections: styles,
  front(block, was) {
    const id = block.owner.id.slice(0, 8);
    if (!(id in styles)) return undefined;
    return { ...was, trim: 0xe9e2d2, ornament: rich.has(id) && was.kind !== 'early' ? 2 : was.ornament };
  },
} satisfies Landmark;
