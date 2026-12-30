import { TILE_SIZE, tileId, tileOrigin } from '../../world/grid.ts';
import type { Tile } from '../../world/tilefile.ts';

/** Metres along each side of a cell of triangles. */
const CELL = 8;
/** And up. A tower has thousands of triangles over one cell, and only a few of them at any height. */
const LEVEL = 12;
/** Shapes further away than this can't be reached in the next few seconds, so they aren't sorted yet. */
const NEAR = 260;
/** Milliseconds a frame for sorting. */
const MOMENT = 1.5;
/** Tile layers whose walls and roofs one can hold on to and stand on. */
export const SOLID_LAYERS: readonly string[] = ['buildings', 'tunnels'];

interface Shape { position: Float32Array; index: ArrayLike<number> }
interface Piece { shape: Shape; ox: number; oz: number; /** Triangles by how high they are, from the ground up. A tall one is on several levels. */ levels: number[][]; seen: Uint32Array }
interface Waiting { id: string; tile: { tx: number; ty: number }; shapes: Shape[] }

export interface Hit { x: number; y: number; z: number; nx: number; ny: number; nz: number; distance: number }

const levelOf = (y: number): number => Math.max(0, Math.floor(y / LEVEL));
const keyOf = (cx: number, cz: number): number => (cx + 32768) * 65536 + cz + 32768;

/**
 * The buildings exactly as they are drawn. What stops the bike only has to be right at street
 * level, but up here every ledge counts, and Marina Bay Sands leans.
 */
export class Solid {
  private readonly cells = new Map<number, Piece[]>();
  private readonly made = new Map<string, number[]>();
  private readonly waiting = new Map<string, Waiting>();
  /** The tile that is being sorted, a little in each frame. */
  private job: { id: string; work: Iterator<void> } | null = null;
  private search = 0;
  /** Fetches walls near a spot that nobody has told of yet. The otter's city sets it. */
  more: ((x: number, z: number) => void) | null = null;

  add(tile: Tile): void {
    if (!SOLID_LAYERS.includes(tile.layer)) return;
    const shapes = (tile.meshes ?? []).filter((m) => !m.shadowOnly).map(({ position, index }) => ({ position, index }));
    const id = `${tile.layer}/${tileId(tile.tx, tile.ty)}`;
    this.waiting.set(id, { id, tile: { tx: tile.tx, ty: tile.ty }, shapes });
  }

  remove(layer: string, tx: number, ty: number): void {
    const id = `${layer}/${tileId(tx, ty)}`;
    this.waiting.delete(id);
    if (this.job?.id === id) this.job = null;
    // Each piece remembers its tile by the shapes it shares.
    const keys = this.made.get(id);
    if (!keys) return;
    this.made.delete(id);
    const o = tileOrigin(tx, ty);
    for (const key of keys) {
      const left = this.cells.get(key)?.filter((p) => p.ox !== o.x || p.oz !== o.z);
      if (left?.length) this.cells.set(key, left);
      else this.cells.delete(key);
    }
  }

  clear(): void {
    this.cells.clear();
    this.made.clear();
    this.waiting.clear();
    this.job = null;
  }

  /** Goes on sorting the nearest tiles, for no more than a moment. Gives how many are left within `near` metres. */
  prepare(x: number, z: number, near = NEAR): number {
    this.more?.(x, z);
    const until = performance.now() + MOMENT;
    let best: Waiting | null = null;
    let nearest = near;
    let left = 0;
    for (const w of this.waiting.values()) {
      const o = tileOrigin(w.tile.tx, w.tile.ty);
      const away = Math.hypot(Math.max(o.x - x, 0, x - o.x - TILE_SIZE), Math.max(o.z - z, 0, z - o.z - TILE_SIZE));
      if (away >= near) continue;
      left++;
      if (away <= nearest) [best, nearest] = [w, away];
    }
    if (!this.job && best) this.job = { id: best.id, work: this.sort(best) };
    if (!this.job) return left;
    while (performance.now() < until) {
      if (!this.job.work.next().done) continue;
      this.job = null;
      break;
    }
    return left + (this.job ? 1 : 0);
  }

  private *sort({ id, tile, shapes }: Waiting): Generator<void, void> {
    this.waiting.delete(id);
    const o = tileOrigin(tile.tx, tile.ty);
    const keys: number[] = [];
    this.made.set(id, keys);
    for (const shape of shapes) {
      const { position: p, index } = shape;
      const seen = new Uint32Array(index.length / 3);
      const own = new Map<number, Piece>();
      for (let t = 0; t + 2 < index.length; t += 3) {
        if (t % 1500 === 1497) yield;
        const [a, b, c] = [index[t]! * 3, index[t + 1]! * 3, index[t + 2]! * 3];
        const x0 = Math.floor((Math.min(p[a]!, p[b]!, p[c]!) + o.x) / CELL);
        const x1 = Math.floor((Math.max(p[a]!, p[b]!, p[c]!) + o.x) / CELL);
        const z0 = Math.floor((Math.min(p[a + 2]!, p[b + 2]!, p[c + 2]!) + o.z) / CELL);
        const z1 = Math.floor((Math.max(p[a + 2]!, p[b + 2]!, p[c + 2]!) + o.z) / CELL);
        const y0 = levelOf(Math.min(p[a + 1]!, p[b + 1]!, p[c + 1]!));
        const y1 = levelOf(Math.max(p[a + 1]!, p[b + 1]!, p[c + 1]!));
        for (let cz = z0; cz <= z1; cz++) {
          for (let cx = x0; cx <= x1; cx++) {
            const key = keyOf(cx, cz);
            let piece = own.get(key);
            if (!piece) {
              piece = { shape, ox: o.x, oz: o.z, levels: [], seen };
              own.set(key, piece);
              keys.push(key);
              const cell = this.cells.get(key);
              if (cell) cell.push(piece);
              else this.cells.set(key, [piece]);
            }
            while (piece.levels.length <= y1) piece.levels.push([]);
            for (let level = y0; level <= y1; level++) piece.levels[level]!.push(t);
          }
        }
      }
    }
  }

  /** The first wall or roof along a line. The direction has length 1. */
  ray(x: number, y: number, z: number, dx: number, dy: number, dz: number, reach: number, out: Hit): boolean {
    const search = ++this.search;
    let best = reach;
    let cx = Math.floor(x / CELL);
    let cz = Math.floor(z / CELL);
    const [sx, sz] = [Math.sign(dx), Math.sign(dz)];
    const [stepX, stepZ] = [sx ? CELL / Math.abs(dx) : Infinity, sz ? CELL / Math.abs(dz) : Infinity];
    let nextX = sx ? ((cx + (sx > 0 ? 1 : 0)) * CELL - x) / dx : Infinity;
    let nextZ = sz ? ((cz + (sz > 0 ? 1 : 0)) * CELL - z) / dz : Infinity;
    for (let at = 0; at <= best;) {
      const next = Math.min(nextX, nextZ, best);
      const from = levelOf(Math.min(y + dy * at, y + dy * next) - TINY);
      const to = levelOf(Math.max(y + dy * at, y + dy * next) + TINY);
      for (const piece of this.cells.get(keyOf(cx, cz)) ?? NONE) {
        const { shape: { position: p, index }, levels, seen } = piece;
        const [ox, oz] = [x - piece.ox, z - piece.oz];
        for (let level = from; level <= to && level < levels.length; level++) for (const t of levels[level]!) {
          if (seen[t / 3] === search) continue;
          seen[t / 3] = search;
          const [a, b, c] = [index[t]! * 3, index[t + 1]! * 3, index[t + 2]! * 3];
          const [e1x, e1y, e1z] = [p[b]! - p[a]!, p[b + 1]! - p[a + 1]!, p[b + 2]! - p[a + 2]!];
          const [e2x, e2y, e2z] = [p[c]! - p[a]!, p[c + 1]! - p[a + 1]!, p[c + 2]! - p[a + 2]!];
          const [hx, hy, hz] = [dy * e2z - dz * e2y, dz * e2x - dx * e2z, dx * e2y - dy * e2x];
          const det = e1x * hx + e1y * hy + e1z * hz;
          if (!(Math.abs(det) > 1e-9)) continue;
          const [tx, ty, tz] = [ox - p[a]!, y - p[a + 1]!, oz - p[a + 2]!];
          const u = (tx * hx + ty * hy + tz * hz) / det;
          if (!(u >= 0 && u <= 1)) continue;
          const [qx, qy, qz] = [ty * e1z - tz * e1y, tz * e1x - tx * e1z, tx * e1y - ty * e1x];
          const v = (dx * qx + dy * qy + dz * qz) / det;
          if (!(v >= 0 && u + v <= 1)) continue;
          const far = (e2x * qx + e2y * qy + e2z * qz) / det;
          if (!(far > 1e-4 && far < best)) continue;
          best = far;
          let [nx, ny, nz] = [e1y * e2z - e1z * e2y, e1z * e2x - e1x * e2z, e1x * e2y - e1y * e2x];
          const long = Math.hypot(nx, ny, nz) * (nx * dx + ny * dy + nz * dz > 0 ? -1 : 1);
          out.nx = nx / long;
          out.ny = ny / long;
          out.nz = nz / long;
        }
      }
      if (nextX < nextZ) {
        at = nextX;
        nextX += stepX;
        cx += sx;
      } else {
        at = nextZ;
        nextZ += stepZ;
        cz += sz;
      }
      if (at === Infinity) break;
    }
    if (best >= reach) return false;
    out.distance = best;
    out.x = x + dx * best;
    out.y = y + dy * best;
    out.z = z + dz * best;
    return true;
  }

  /** Calls back with the way out for everything a ball touches: the direction, and how deep it is in. */
  touching(x: number, y: number, z: number, radius: number, found: (nx: number, ny: number, nz: number, depth: number) => void): void {
    const search = ++this.search;
    for (let cz = Math.floor((z - radius) / CELL); cz <= Math.floor((z + radius) / CELL); cz++) {
      for (let cx = Math.floor((x - radius) / CELL); cx <= Math.floor((x + radius) / CELL); cx++) {
        for (const piece of this.cells.get(keyOf(cx, cz)) ?? NONE) {
          const { shape: { position: p, index }, levels, seen } = piece;
          const [px, pz] = [x - piece.ox, z - piece.oz];
          for (let level = levelOf(y - radius); level <= levelOf(y + radius) && level < levels.length; level++) for (const t of levels[level]!) {
            if (seen[t / 3] === search) continue;
            seen[t / 3] = search;
            const [a, b, c] = [index[t]! * 3, index[t + 1]! * 3, index[t + 2]! * 3];
            if (Math.min(p[a + 1]!, p[b + 1]!, p[c + 1]!) > y + radius || Math.max(p[a + 1]!, p[b + 1]!, p[c + 1]!) < y - radius) continue;
            if (Math.min(p[a]!, p[b]!, p[c]!) > px + radius || Math.max(p[a]!, p[b]!, p[c]!) < px - radius) continue;
            if (Math.min(p[a + 2]!, p[b + 2]!, p[c + 2]!) > pz + radius || Math.max(p[a + 2]!, p[b + 2]!, p[c + 2]!) < pz - radius) continue;
            closest(p, a, b, c, px, y, pz);
            const [dx, dy, dz] = [px - near[0]!, y - near[1]!, pz - near[2]!];
            const d = Math.hypot(dx, dy, dz);
            if (d < radius && d > 1e-6) found(dx / d, dy / d, dz / d, radius - d);
          }
        }
      }
    }
  }
}

/** Metres. A hit right between two levels must not be lost to rounding. */
const TINY = 1e-3;
const NONE: readonly Piece[] = [];
const near = new Float64Array(3);

/** The closest point of a triangle, into `near`. */
function closest(p: Float32Array, a: number, b: number, c: number, x: number, y: number, z: number): void {
  const [ax, ay, az] = [p[a]!, p[a + 1]!, p[a + 2]!];
  const [abx, aby, abz] = [p[b]! - ax, p[b + 1]! - ay, p[b + 2]! - az];
  const [acx, acy, acz] = [p[c]! - ax, p[c + 1]! - ay, p[c + 2]! - az];
  const put = (v: number, w: number): void => {
    near[0] = ax + abx * v + acx * w;
    near[1] = ay + aby * v + acy * w;
    near[2] = az + abz * v + acz * w;
  };
  const [apx, apy, apz] = [x - ax, y - ay, z - az];
  const d1 = abx * apx + aby * apy + abz * apz;
  const d2 = acx * apx + acy * apy + acz * apz;
  if (d1 <= 0 && d2 <= 0) return put(0, 0);
  const [bpx, bpy, bpz] = [x - p[b]!, y - p[b + 1]!, z - p[b + 2]!];
  const d3 = abx * bpx + aby * bpy + abz * bpz;
  const d4 = acx * bpx + acy * bpy + acz * bpz;
  if (d3 >= 0 && d4 <= d3) return put(1, 0);
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) return put(d1 / (d1 - d3), 0);
  const [cpx, cpy, cpz] = [x - p[c]!, y - p[c + 1]!, z - p[c + 2]!];
  const d5 = abx * cpx + aby * cpy + abz * cpz;
  const d6 = acx * cpx + acy * cpy + acz * cpz;
  if (d6 >= 0 && d5 <= d6) return put(0, 1);
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) return put(0, d2 / (d2 - d6));
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) {
    const w = (d4 - d3) / (d4 - d3 + (d5 - d6));
    return put(1 - w, w);
  }
  const sum = va + vb + vc;
  put(vb / sum, vc / sum);
}
