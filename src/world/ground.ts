import type { GroundHit } from '../core/module.ts';
import { TILE_SIZE, tileId, tileOrigin, worldToTile } from './grid.ts';
import { HOLE, SURFACES } from './surfaces.ts';
import type { Tile, TileDeck, TileGround } from './tilefile.ts';

export const HEIGHT_SAMPLES = 65;
/** On a hill there are more of them, and the ground between them is two triangles, as it is drawn. See hills.ts. */
const HILL_SAMPLES = 129;
/** How far above the rider a surface can be and still be ridden onto. */
const STEP_UP = 0.6;
const DECK_CELL = 16;
const DECK_CELLS = TILE_SIZE / DECK_CELL;
const EDGE = 1e-4;

/** A deck with its triangles sorted into cells, so a lookup tests only a few. */
interface IndexedDeck {
  deck: TileDeck;
  cells: Map<number, number[]>;
}

interface TileSurfaces {
  ground?: TileGround;
  decks: IndexedDeck[];
}

const clampCell = (v: number): number => Math.min(DECK_CELLS - 1, Math.max(0, Math.floor(v / DECK_CELL)));

function indexDeck(deck: TileDeck): IndexedDeck {
  const { position: p, index } = deck;
  const cells = new Map<number, number[]>();
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [index[t]! * 3, index[t + 1]! * 3, index[t + 2]! * 3];
    const x0 = clampCell(Math.min(p[a]!, p[b]!, p[c]!));
    const x1 = clampCell(Math.max(p[a]!, p[b]!, p[c]!));
    const z0 = clampCell(Math.min(p[a + 2]!, p[b + 2]!, p[c + 2]!));
    const z1 = clampCell(Math.max(p[a + 2]!, p[b + 2]!, p[c + 2]!));
    for (let z = z0; z <= z1; z++) {
      for (let x = x0; x <= x1; x++) {
        const key = z * DECK_CELLS + x;
        const list = cells.get(key);
        if (list) list.push(t);
        else cells.set(key, [t]);
      }
    }
  }
  return { deck, cells };
}

/** Everything with wheels on it: the ground and the decks of all loaded tiles. */
export class GroundIndex {
  private tiles = new Map<string, Map<string, TileSurfaces>>();

  add(tile: Tile): void {
    if (!tile.ground && !tile.decks?.length) return;
    const id = tileId(tile.tx, tile.ty);
    const layers = this.tiles.get(id) ?? new Map<string, TileSurfaces>();
    layers.set(tile.layer, { ground: tile.ground, decks: (tile.decks ?? []).map(indexDeck) });
    this.tiles.set(id, layers);
  }

  remove(layer: string, tx: number, ty: number): void {
    const id = tileId(tx, ty);
    const layers = this.tiles.get(id);
    layers?.delete(layer);
    if (layers?.size === 0) this.tiles.delete(id);
  }

  groundAt(x: number, z: number, y: number): GroundHit | null {
    const { tx, ty } = worldToTile(x, z);
    const layers = this.tiles.get(tileId(tx, ty));
    if (!layers) return null;
    const origin = tileOrigin(tx, ty);
    const lx = x - origin.x;
    const lz = z - origin.z;

    let ground: GroundHit | null = null;
    let best: GroundHit | null = null;
    let lowest: GroundHit | null = null;
    const consider = (hit: GroundHit): void => {
      if (hit.height <= y + STEP_UP && (!best || hit.height > best.height)) best = hit;
      if (!lowest || hit.height < lowest.height) lowest = hit;
    };

    for (const s of layers.values()) {
      if (s.ground) {
        const hit = sampleGround(s.ground, lx, lz);
        if (hit) {
          ground = hit;
          consider(hit);
        }
      }
      for (const d of s.decks) {
        for (const hit of sampleDeck(d, lx, lz)) consider(hit);
      }
    }
    // Nothing within reach means the rider is under the map. Bring them back up.
    return best ?? ground ?? lowest;
  }
}

/** Whether a point is in one of these convex rings. */
export function inOpening(openings: readonly [number, number][][], x: number, z: number): boolean {
  return openings.some((ring) => {
    let sides = 0;
    ring.forEach(([ax, az], i) => {
      const [bx, bz] = ring[(i + 1) % ring.length]!;
      sides += Math.sign((bx - ax) * (z - az) - (bz - az) * (x - ax));
    });
    return Math.abs(sides) === ring.length;
  });
}

export function sampleGround(ground: TileGround, lx: number, lz: number): GroundHit | null {
  const cell = Math.min(255, Math.floor(lz)) * TILE_SIZE + Math.min(255, Math.floor(lx));
  const id = ground.surface[cell]!;
  if (id === HOLE || (ground.openings && inOpening(ground.openings, lx, lz))) return null;
  const surface = SURFACES[id] ?? SURFACES[0]!;

  const hill = ground.height.length === HILL_SAMPLES ** 2;
  const samples = hill ? HILL_SAMPLES : HEIGHT_SAMPLES;
  const step = TILE_SIZE / (samples - 1);
  const gx = Math.min(samples - 2, Math.floor(lx / step));
  const gz = Math.min(samples - 2, Math.floor(lz / step));
  const fx = lx / step - gx;
  const fz = lz / step - gz;
  const i = gz * samples + gx;
  let nw = ground.height[i]!;
  const ne = ground.height[i + 1]!;
  const sw = ground.height[i + samples]!;
  let se = ground.height[i + samples + 1]!;
  if (hill) {
    // The corner across the diagonal has no say.
    if (fx + fz <= 1) se = ne + sw - nw;
    else nw = ne + sw - se;
  }

  const north = nw + (ne - nw) * fx;
  const south = sw + (se - sw) * fx;
  const dx = ((ne - nw) * (1 - fz) + (se - sw) * fz) / step;
  const dz = (south - north) / step;
  const len = Math.hypot(dx, 1, dz);
  return {
    height: north + (south - north) * fz + surface.rise,
    surface,
    nx: -dx / len,
    ny: 1 / len,
    nz: -dz / len,
    deck: false,
  };
}

function* sampleDeck({ deck, cells }: IndexedDeck, x: number, z: number): Generator<GroundHit> {
  const { position: p, index } = deck;
  for (const t of cells.get(clampCell(z) * DECK_CELLS + clampCell(x)) ?? []) {
    const a = index[t]! * 3;
    const b = index[t + 1]! * 3;
    const c = index[t + 2]! * 3;
    const abx = p[b]! - p[a]!;
    const aby = p[b + 1]! - p[a + 1]!;
    const abz = p[b + 2]! - p[a + 2]!;
    const acx = p[c]! - p[a]!;
    const acy = p[c + 1]! - p[a + 1]!;
    const acz = p[c + 2]! - p[a + 2]!;
    const area = abx * acz - acx * abz;
    if (Math.abs(area) < 1e-9) continue;
    const px = x - p[a]!;
    const pz = z - p[a + 2]!;
    const u = (px * acz - acx * pz) / area;
    const v = (abx * pz - px * abz) / area;
    if (u < -EDGE || v < -EDGE || u + v > 1 + EDGE) continue;

    let nx = aby * acz - abz * acy;
    let ny = abz * acx - abx * acz;
    let nz = abx * acy - aby * acx;
    const len = Math.hypot(nx, ny, nz) * (ny < 0 ? -1 : 1);
    nx /= len;
    ny /= len;
    nz /= len;
    yield {
      height: p[a + 1]! + u * aby + v * acy,
      surface: SURFACES[deck.surface] ?? SURFACES[0]!,
      nx,
      ny,
      nz,
      deck: true,
    };
  }
}
