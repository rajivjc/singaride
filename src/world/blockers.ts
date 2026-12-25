import type { Blocker } from '../core/module.ts';
import { tileId, tileOrigin } from './grid.ts';
import type { Tile } from './tilefile.ts';

const CELL = 32;

interface Entry {
  blocker: Blocker;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** The last search that came across this, so that none finds it twice. */
  search: number;
}

function* readBlockers(tile: Tile): Generator<Entry> {
  const b = tile.blockers;
  if (!b) return;
  const o = tileOrigin(tile.tx, tile.ty);

  if (b.points && b.starts && b.heights) {
    for (let r = 0; r < b.starts.length; r++) {
      const from = b.starts[r]! * 2;
      const to = r + 1 < b.starts.length ? b.starts[r + 1]! * 2 : b.points.length;
      const points = b.points.slice(from, to);
      let [minX, maxX, minZ, maxZ] = [Infinity, -Infinity, Infinity, -Infinity];
      for (let i = 0; i < points.length; i += 2) {
        const x = (points[i]! += o.x);
        const z = (points[i + 1]! += o.z);
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minZ = Math.min(minZ, z);
        maxZ = Math.max(maxZ, z);
      }
      if (points.length < 6) continue;
      const blocker = { kind: 'ring', points, bottom: b.heights[r * 2]!, top: b.heights[r * 2 + 1]! } as const;
      yield { blocker, minX, maxX, minZ, maxZ, search: 0 };
    }
  }

  const w = b.walls ?? [];
  for (let i = 0; i + 5 < w.length; i += 6) {
    const ax = w[i]! + o.x;
    const az = w[i + 1]! + o.z;
    const bx = w[i + 2]! + o.x;
    const bz = w[i + 3]! + o.z;
    yield {
      blocker: { kind: 'wall', ax, az, bx, bz, bottom: w[i + 4]!, top: w[i + 5]! },
      minX: Math.min(ax, bx),
      maxX: Math.max(ax, bx),
      minZ: Math.min(az, bz),
      maxZ: Math.max(az, bz),
      search: 0,
    };
  }

  const c = b.circles ?? [];
  for (let i = 0; i + 4 < c.length; i += 5) {
    const x = c[i]! + o.x;
    const z = c[i + 1]! + o.z;
    const radius = c[i + 2]!;
    yield {
      blocker: { kind: 'circle', x, z, radius, bottom: c[i + 3]!, top: c[i + 4]! },
      minX: x - radius,
      maxX: x + radius,
      minZ: z - radius,
      maxZ: z + radius,
      search: 0,
    };
  }
}

const cellOf = (v: number): number => Math.floor(v / CELL);

/** All loaded blockers, sorted into cells across tile edges. */
export class BlockerIndex {
  private cells = new Map<number, Set<Entry>>();
  private searches = 0;
  private tiles = new Map<string, Entry[]>();

  add(tile: Tile): void {
    const entries = [...readBlockers(tile)];
    if (entries.length === 0) return;
    this.tiles.set(`${tile.layer}/${tileId(tile.tx, tile.ty)}`, entries);
    for (const e of entries) {
      for (const key of keys(e)) {
        const cell = this.cells.get(key) ?? new Set();
        this.cells.set(key, cell.add(e));
      }
    }
  }

  remove(layer: string, tx: number, ty: number): void {
    const id = `${layer}/${tileId(tx, ty)}`;
    for (const e of this.tiles.get(id) ?? []) {
      for (const key of keys(e)) {
        const cell = this.cells.get(key);
        cell?.delete(e);
        if (cell?.size === 0) this.cells.delete(key);
      }
    }
    this.tiles.delete(id);
  }

  near(x: number, z: number, radius: number): Blocker[] {
    const found: Blocker[] = [];
    const search = ++this.searches;
    // This runs many times a frame, so it makes nothing that has to be cleared away.
    for (let cz = cellOf(z - radius); cz <= cellOf(z + radius); cz++) {
      for (let cx = cellOf(x - radius); cx <= cellOf(x + radius); cx++) {
        const cell = this.cells.get(keyOf(cx, cz));
        if (!cell) continue;
        for (const e of cell) {
          if (e.search === search) continue;
          e.search = search;
          const dx = x - Math.min(e.maxX, Math.max(e.minX, x));
          const dz = z - Math.min(e.maxZ, Math.max(e.minZ, z));
          if (dx * dx + dz * dz <= radius * radius) found.push(e.blocker);
        }
      }
    }
    return found;
  }
}

/** One number for each cell. The world is far smaller than 65,536 cells across. */
const keyOf = (cx: number, cz: number): number => (cx + 32768) * 65536 + cz + 32768;

function* keys(b: Entry): Generator<number> {
  for (let cz = cellOf(b.minZ); cz <= cellOf(b.maxZ); cz++) {
    for (let cx = cellOf(b.minX); cx <= cellOf(b.maxX); cx++) yield keyOf(cx, cz);
  }
}
