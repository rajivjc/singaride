/**
 * Districts where people live in houses. The map gives most of them an outline and nothing
 * else, and the usual rules would make garden cafés and rows of shops out of them. Here they
 * become houses of two or three storeys, unless they stand on a street of shops.
 * Surveys and corrections win over this.
 */
import { nearestOn, type Block, type City } from './city.ts';
import { SHED } from './generic.ts';
import { hash, pick, TERRACOTTA, type Look } from './look.ts';
import { centroid } from './shape.ts';

interface District {
  /** Tiles west, south, east and north, inclusive. */
  tiles: [number, number, number, number];
  /** Streets that do have rows of shops. */
  shops: RegExp;
  /** Stretches of those streets with private houses all the same: west, north, east and south in metres. */
  quiet?: [number, number, number, number][];
}

/** To add an estate, name its tiles and its streets of shops. */
const DISTRICTS: District[] = [
  // Mountbatten, Katong, Joo Chiat, Telok Kurau, Siglap and Frankel.
  { tiles: [128, 119, 156, 129], shops: /^(Upper )?East Coast Road$|^Joo Chiat (Road|Place)$|^Tanjong Katong Road|Geylang|^(Changi|Guillemard|Paya Lebar|Still) Road$|^Sims Avenue$|^Marine Parade (Road|Central)$|^Roxy Square$/,
    // The north side of East Coast Road between the school and Siglap.
    quiet: [[7490, -2725, 7810, -2545]] },
];

/** Uses that a house can have on the map. Most have none. */
const USES = new Set([undefined, 'house', 'detached', 'semidetached_house', 'terrace', 'residential', 'bungalow']);
/** A house on its own: smaller is a shed or a guardhouse, and larger is flats or a school. */
const [LEAST, MOST] = [SHED, 900];
const STOREY = 3.3;

const WALLS = ['#efece4', '#e9e4d8', '#f1eee6', '#e2dccd', '#e6dcc6', '#dfe0dc', '#ece3d0', '#d9d3c6'];
const SLATE = ['#6d6f70', '#7d7a74', '#5f6467'];

/** The street a building belongs to: the nearest one with a name. */
function streetOf([x, z]: readonly [number, number], city: City): string | undefined {
  let best: { name?: string; distance: number } = { distance: 70 };
  for (const street of city.streetsNear(x, z, 70)) {
    if (street.kind !== 'road' || street.level !== 0 || !street.name) continue;
    const distance = nearestOn(street, x, z).distance - street.width / 2;
    if (distance < best.distance) best = { name: street.name, distance };
  }
  return best.name;
}

/** The roofs over cars and front doors are mapped as small buildings beside the house. */
function isPorch(block: Block, city: City, looked: (block: Block) => boolean): boolean {
  if (block.area < 8 || block.area >= LEAST || block.feature.name || block.feature.base > 0 || !USES.has(block.feature.class) || looked(block)) return false;
  return block.ring.some((a, i) => {
    const b = block.ring[(i + 1) % block.ring.length]!;
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [1, 2.5, 4].some((out) => {
      const [x, z] = [(a[0] + b[0]) / 2 - ((b[1] - a[1]) / long) * out, (a[1] + b[1]) / 2 + ((b[0] - a[0]) / long) * out];
      return city.over(x, z, block).some((o) => o.area >= LEAST && o.area <= MOST);
    });
  });
}

export function asHomes(tx: number, ty: number, blocks: Block[], city: City, looked: (block: Block) => boolean): void {
  const district = DISTRICTS.find(({ tiles: [w, s, e, n] }) => tx >= w && tx <= e && ty >= s && ty <= n);
  if (!district) return;
  for (const block of blocks) {
    if (isPorch(block, city, looked)) {
      block.look = { ...block.look, kind: 'canopy', wall: 'plain', roof: 'flat', colour: '#dedbd2' };
      block.top = block.ground + 3;
      continue;
    }
    if (block.look.kind === 'hut') block.look = { ...block.look, home: true };
    const { feature, owner, look } = block;
    if (looked(block) || feature.id !== owner.id || feature.name || feature.base > 0 || !USES.has(feature.class)) continue;
    if (block.area < LEAST || block.area > MOST || block.top - block.ground > 14 || look.kind === 'canopy') continue;
    const [x, z] = centroid(block.ring);
    const street = streetOf([x, z], city);
    const quiet = district.quiet?.some(([w, n, e, s]) => x > w && x < e && z > n && z < s);
    if (!street || (district.shops.test(street) && !quiet)) continue;
    if (look.kind === 'shophouse' && !quiet) {
      block.look = { ...look, ground: 'home' };
      continue;
    }
    const own = hash(`${feature.id}home`);
    // Newer houses are white boxes with a flat roof, a storey higher as often as not.
    const modern = own % 10 < 3;
    const floors = Math.min(3, Math.max(2, feature.floors ?? (modern && own & 64 ? 3 : 2)));
    const roof: Look['roof'] = modern ? 'flat' : 'hip';
    block.look = {
      ...look, kind: 'house', wall: 'punched', street: null, roof, colour: pick(WALLS, own >>> 7),
      roofColour: modern ? '#b9b6ae' : (own >>> 11) % 4 ? pick(TERRACOTTA, own >>> 13) : pick(SLATE, own >>> 13), home: true,
    };
    block.top = block.bottom + floors * STOREY + (modern ? 0.9 : 2.6);
    // A low roof, so that the walls keep their storeys.
    if (!modern) block.feature = { ...feature, roofHeight: 2.6 };
  }
}
