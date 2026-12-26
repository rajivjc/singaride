/**
 * The homes round Keppel Bay below the glass towers: low white blocks that step along the
 * water, with a deep balcony to every room. Photos show them from Mount Faber, from the cable
 * cars and from Keppel Bay Drive. Guessed: which block has which colour, and everything on the ground floor.
 */
import type { Site } from '../generic.ts';
import type { Paint, V3 } from '../mesh.ts';
import { inset, tidy, type P } from '../shape.ts';
import { belt, lowest, roof, sides, spot, type Side } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { LEAVES, paint } from './kit.ts';
import { HOTEL, balconies, patch, slab, streetBy } from './marina-kit.ts';
import { pierced } from './sentosa-kit.ts';

export interface Style { wall: Paint; glass: Paint; deep: number; storey: number; green?: boolean; /** Stacks of small bay windows in plain walls, or balconies with a folded edge. */ front?: 'stacks' | 'folds' }
const PANES = paint('#7c939a', 'curtain', 'aluminium', HOTEL);
export const STYLES = {
  villas: { wall: paint('#d6d6d1'), glass: PANES, deep: 2, storey: 3.5, green: true },
  marina: { wall: paint('#dededa'), glass: paint('#33797c'), deep: 1.5, storey: 3.1, front: 'stacks' },
  steps: { wall: paint('#dfdfdb'), glass: paint('#66787d', 'curtain', 'charcoal', HOTEL), deep: 2.2, storey: 3.4, front: 'folds' },
  dock: { wall: paint('#cfcfc9'), glass: PANES, deep: 1.7, storey: 3.4 },
} satisfies Record<string, Style>;

/** Blocks in each tile, with their number of floors. */
const BLOCKS: { tile: string; style: keyof typeof STYLES; ids: string }[] = [
  { tile: '99_107', style: 'villas', ids: '95f6fe27:7 d96629a6:8' },
  { tile: '99_108', style: 'villas', ids: '19d497e9:7 365cf7b2:8 701c87aa:7' },
  { tile: '100_108', style: 'villas', ids: '1a8641d4:7 56cd538f:7 59cfaec2:8 603bc4e3:8 94387d6c:7 af33fab7:8 ca706709:8' },
  { tile: '101_108', style: 'villas', ids: '066dacba:8 1b6bc47c:8' },
  { tile: '100_107', style: 'marina', ids: 'c44ed6de:5' },
  { tile: '100_108', style: 'marina', ids: '60cffaa6:6' },
  { tile: '101_107', style: 'marina', ids: '106072b8:6 180e14af:4 1e038227:9 5444eba4:5 5664f4c4:8 62696172:7 c4f812ac:6 cffd1c9b:8 db83d192:9 fbe25e8a:5' },
  { tile: '101_108', style: 'marina', ids: '1599395e:9 1efdb8c2:8 2b363ca6:10' },
  { tile: '101_108', style: 'marina', ids: '81b7fb63:9 e9ca692e:10 fa102f04:10 fc0c0b12:10' },
  { tile: '102_108', style: 'marina', ids: '72685013:10 9c791f76:10 ca74b577:10 f28003b3:10' },
  { tile: '101_107', style: 'steps', ids: '16a4fe9a:10 1a4a04cc:10 29c667e9:10 36b2bd76:10 a1c7e4c1:10 b6b2f280:10 f445d152:10' },
  { tile: '102_107', style: 'steps', ids: '1121ec7a:10 16bf5365:10 362b592d:10 3de9a76e:10 6c162ad0:10' },
  { tile: '102_108', style: 'steps', ids: '775b33fb:10 efdd0096:10' },
  { tile: '102_107', style: 'dock', ids: '001f5ab0:3 5ad276b9:10 734e365a:10 a3c8d905:3 b0824c6f:10 d44e3735:10 d89a8690:3 f69a137e:3' },
];
const list = (ids: string): { id: string; floors: number }[] => ids.split(' ').map((s) => ({ id: s.slice(0, 8), floors: Number(s.slice(9)) }));

export function block(site: Site, tile: string, id: string, floors: number, o: Style): void {
  const { mesh } = site;
  const ring = tidy(site.city.outline(tile, id), 1.6);
  const y = lowest(site, ring);
  const base = y + 3.6;
  const top = base + (floors - 1) * o.storey;
  // Homes start one floor up, over a hall set back behind planting.
  const hall = inset(ring, 1.6);
  pierced(site, hall, y - 0.2, base, paint('#a9a295', 'foyer', 'aluminium', 5));
  mesh.floor(ring, base - 0.3, o.wall, [], true);
  for (const s of sides(ring)) {
    if (o.front === 'stacks') { stacks(site, s, base, floors - 1, o); continue; }
    if (o.front === 'folds' && s.length > 5) { folds(site, s, base, floors - 1, o); continue; }
    if (s.length < 6) { mesh.wall(s.a, s.b, base - 0.3, top, { ...o.wall, facade: 'punched', seed: HOTEL }); continue; }
    const edge: P[] = [spot(s, 0.3), spot(s, s.length - 0.3)];
    balconies(mesh, edge, base, top, { deep: o.deep, white: o.wall, glass: o.glass, bay: 6.5, parapet: 0.95 }, o.storey);
    for (const [a, b] of [[0.04, 0.32], [s.length - 0.32, s.length - 0.04]] as const) slab(mesh, s, a, b, streetBy(site, spot(s, a, -o.deep / 2), 1.8) ? base - 0.28 : y - 0.2, top, -o.deep - 0.1, 0, o.wall);
    if (o.green) slab(site.details, s, 1, s.length - 1, top + 0.9, top + 1.4, -1, -0.3, LEAVES);
  }
  roof(mesh, ring, top, o.wall, { parapet: 1, plant: 0 });
  belt(mesh, ring, top - 0.3, 0.55, 0.3, o.wall);
}

/** A plain wall with small bay windows one above the other. Close up they stand out from the wall. */
function stacks({ mesh, details }: Site, s: Side, y: number, floors: number, o: Style): void {
  mesh.wall(s.a, s.b, y - 0.3, y + floors * o.storey, o.wall);
  if (s.length < 3) return;
  const n = Math.max(1, Math.round(s.length / 4.2));
  for (let i = 0; i < n; i++) {
    const m = ((i + 0.5) * s.length) / n;
    const half = Math.min(0.95, s.length / n / 2 - 0.35);
    for (let f = 0; f < floors; f++) {
      const low = y + f * o.storey + 0.75;
      patch(mesh, s, m - half, m + half, low, low + 1.5, 0.05, o.glass);
      const at = (d: number, out: number, up: number): V3 => { const [x, z] = spot(s, m + d, out); return [x, low + up, z]; };
      details.quad(at(-half, 0.45, 0), at(half, 0.45, 0), at(half, 0.45, 1.5), at(-half, 0.45, 1.5), o.glass);
      details.quad(at(-half, 0.45, 1.5), at(half, 0.45, 1.5), at(half, 0, 1.6), at(-half, 0, 1.6), o.wall);
      details.quad(at(-half, 0, -0.1), at(half, 0, -0.1), at(half, 0.45, 0), at(-half, 0.45, 0), o.wall);
      details.quad(at(-half, 0, 0), at(-half, 0.45, 0), at(-half, 0.45, 1.5), at(-half, 0, 1.5), o.glass);
      details.quad(at(half, 0.45, 0), at(half, 0, 0), at(half, 0, 1.5), at(half, 0.45, 1.5), o.glass);
    }
  }
}

/** Balconies whose white edge folds in and out, the other way round on every second floor. */
function folds({ mesh }: Site, s: Side, y: number, floors: number, o: Style): void {
  const [a, b] = [spot(s, 0, -o.deep), spot(s, s.length, -o.deep)];
  mesh.wall(a, b, y - 0.3, y + floors * o.storey, o.glass, { storeys: floors });
  const n = Math.max(2, Math.round(s.length / 4));
  for (let f = 0; f <= floors; f++) {
    const low = y + f * o.storey - 0.3;
    const at = (k: number, up: number): V3 => {
      const out = k === 0 || k === n ? 0 : (k + f) % 2 ? 0.75 : -0.55;
      const [x, z] = spot(s, (k / n) * s.length, out);
      return [x, low + up, z];
    };
    const back = (k: number, up: number): V3 => { const [x, z] = spot(s, (k / n) * s.length, -o.deep); return [x, low + up, z]; };
    const tall = f === floors ? 0.6 : 1.15;
    for (let k = 0; k < n; k++) {
      mesh.quad(at(k, 0), at(k + 1, 0), at(k + 1, tall), at(k, tall), o.wall);
      mesh.quad(back(k, 0), back(k + 1, 0), at(k + 1, 0), at(k, 0), o.wall);
      if (f < floors) mesh.quad(at(k, 0.3), at(k + 1, 0.3), back(k + 1, 0.3), back(k, 0.3), o.wall);
    }
  }
}

const why = 'Modelled by hand in keppel-bay-homes.ts';
export default {
  models: BLOCKS.map(({ tile, style, ids }, i) => ({
    name: `Keppel Bay homes ${i + 1}: ${style} ${tile}`, tile,
    build: (site: Site) => { for (const { id, floors } of list(ids)) block(site, tile, id, floors, STYLES[style]); },
  })),
  corrections: Object.fromEntries(BLOCKS.flatMap(({ ids }) => list(ids).map(({ id }) => [id, { hide: true as const, why }]))),
} satisfies Landmark;
