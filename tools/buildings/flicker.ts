/**
 * Finds walls that would flicker: two surfaces that face the same way, lie in the same
 * place and have different paint. The graphics card can't tell which one is in front,
 * so they swap from frame to frame as the bike moves.
 *
 *     node tools/buildings/flicker.ts                 # every tile
 *     node tools/buildings/flicker.ts 118_116         # one tile, with a list
 */
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { COLOUR_STEP, ON_TOP, facadeId } from '../../src/modules/buildings/facades.ts';
import { parseTileId, svy21ToWgs84, tileOrigin, worldToSvy21 } from '../../src/world/grid.ts';
import { decodeTile } from '../../src/world/tilefile.ts';
import { ROOT } from './city.ts';

export type V = [number, number, number];
export interface Triangle { p: [V, V, V]; n: V; area: number; paint: string; layer: string }
export interface Flicker { at: V; area: number; layers: [string, string]; paints: [string, string]; n: V }

/** Closer than this, two surfaces swap places at the distances one rides past them. */
const CLOSE = 0.003;
/** Square metres. Smaller overlaps can't be seen while riding. */
const SMALLEST = 0.01;
const CELL = 4;
const LAYERS = ['buildings', 'building-details'];

export const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const dot = (a: V, b: V): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const crossed = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** What a surface looks like. Plain walls differ in colour only. */
export function paintOf(colour: ArrayLike<number>, at: number): string {
  const [r, g, b] = [colour[at]!, colour[at + 1]!, colour[at + 2]! % (COLOUR_STEP * ON_TOP)];
  const parts = r < COLOUR_STEP * (PLAIN + 1) && r >= COLOUR_STEP * PLAIN ? [r, g % COLOUR_STEP, b % COLOUR_STEP] : [r, g, b];
  return parts.map((c) => c.toFixed(2)).join();
}

export function triangles(mesh: { position: ArrayLike<number>; color?: ArrayLike<number>; index: ArrayLike<number> }, layer: string): Triangle[] {
  const out: Triangle[] = [];
  const at = (i: number): V => [mesh.position[i * 3]!, mesh.position[i * 3 + 1]!, mesh.position[i * 3 + 2]!];
  for (let i = 0; i < mesh.index.length; i += 3) {
    const p: [V, V, V] = [at(mesh.index[i]!), at(mesh.index[i + 1]!), at(mesh.index[i + 2]!)];
    const n = crossed(sub(p[1], p[0]), sub(p[2], p[0]));
    const l = Math.hypot(...n);
    if (l < 0.01) continue;
    const k = mesh.index[i]! * 3;
    const paint = mesh.color ? paintOf(mesh.color, k) : '';
    out.push({ p, n: [n[0] / l, n[1] / l, n[2] / l], area: l / 2, paint, layer });
  }
  return out;
}

/** The part of polygon `shape` inside triangle `by`, both seen along axis `axis`. */
function clip(shape: V[], by: V[], u: number, v: number): V[] {
  const turn = (by[1]![u]! - by[0]![u]!) * (by[2]![v]! - by[0]![v]!) - (by[1]![v]! - by[0]![v]!) * (by[2]![u]! - by[0]![u]!) > 0 ? 1 : -1;
  for (let i = 0; i < 3 && shape.length; i++) {
    const [a, b] = [by[i]!, by[(i + 1) % 3]!];
    const side = (p: V): number => turn * ((b[u]! - a[u]!) * (p[v]! - a[v]!) - (b[v]! - a[v]!) * (p[u]! - a[u]!));
    shape = shape.flatMap((p, k) => {
      const q = shape[(k + 1) % shape.length]!;
      const [s, t] = [side(p), side(q)];
      const kept = s >= 0 ? [p] : [];
      if (s >= 0 === t >= 0) return kept;
      const f = s / (s - t);
      return [...kept, [0, 1, 2].map((c) => p[c]! + (q[c]! - p[c]!) * f) as V];
    });
  }
  return shape;
}

const PLAIN = facadeId('plain');

/** Numbers kept by a key, in the order they came. A Map of lists does the same, but takes most of the build's time. */
class Cells {
  /** For each place in the table a key, and where its list starts and ends. */
  private keys: Int32Array;
  private starts: Int32Array;
  private ends: Int32Array;
  private used = 0;
  private count = 1;
  ids: Int32Array;
  next: Int32Array;

  constructor(expected: number) {
    const size = 1 << Math.max(8, Math.ceil(Math.log2(expected * 4 + 1)));
    this.keys = new Int32Array(size).fill(-1);
    this.starts = new Int32Array(size);
    this.ends = new Int32Array(size);
    this.ids = new Int32Array(size);
    this.next = new Int32Array(size);
  }

  private slot(key: number): number {
    const mask = this.keys.length - 1;
    let at = Math.imul(key, 0x9e3779b1) >>> 7 & mask;
    while (this.keys[at] !== key && this.keys[at] !== -1) at = (at + 1) & mask;
    return at;
  }

  /** The first entry for a key, or 0. `next` leads on from there. */
  first(key: number): number {
    return this.starts[this.slot(key)]!;
  }

  add(key: number, id: number): void {
    if (this.count === this.ids.length) [this.ids, this.next] = [grown(this.ids), grown(this.next)];
    const entry = this.count++;
    this.ids[entry] = id;
    const at = this.slot(key);
    if (this.starts[at]) this.next[this.ends[at]!] = entry;
    else {
      this.keys[at] = key;
      this.starts[at] = entry;
      this.used++;
    }
    this.ends[at] = entry;
    if (this.used * 2 > this.keys.length) this.widen();
  }

  private widen(): void {
    const { keys, starts, ends } = this;
    const size = keys.length * 2;
    [this.keys, this.starts, this.ends] = [new Int32Array(size).fill(-1), new Int32Array(size), new Int32Array(size)];
    keys.forEach((key, i) => {
      if (key === -1) return;
      const at = this.slot(key);
      [this.keys[at], this.starts[at], this.ends[at]] = [key, starts[i]!, ends[i]!];
    });
  }
}
function grown(list: Int32Array): Int32Array<ArrayBuffer> {
  const out = new Int32Array(list.length * 2);
  out.set(list);
  return out;
}

/** What `pairs` needs to know of each triangle over and over: the box round it, and which ways it faces. */
export class Outlines {
  /** Least x, y and z, then the most. */
  readonly box: Float64Array;
  readonly nx: Float64Array;
  readonly ny: Float64Array;
  readonly nz: Float64Array;
  /** The sides of a cube it faces, the closest one last, as digits of a number: each side plus one, in base eight. */
  readonly ways: Int32Array;

  constructor(all: Triangle[]) {
    this.box = new Float64Array(all.length * 6);
    [this.nx, this.ny, this.nz] = [new Float64Array(all.length), new Float64Array(all.length), new Float64Array(all.length)];
    this.ways = new Int32Array(all.length);
    for (let i = 0; i < all.length; i++) this.set(i, all[i]!);
  }

  /** Call this when a triangle has moved. */
  set(i: number, { p: [p, q, r], n }: Triangle): void {
    for (let c = 0; c < 3; c++) {
      this.box[i * 6 + c] = Math.min(p[c]!, q[c]!, r[c]!);
      this.box[i * 6 + 3 + c] = Math.max(p[c]!, q[c]!, r[c]!);
    }
    [this.nx[i], this.ny[i], this.nz[i]] = n;
    const steep = Math.max(Math.abs(n[0]), Math.abs(n[1]), Math.abs(n[2]));
    // From the side it faces least to the one it faces most. Of two alike, the first one counts as closer.
    let [ways, below, last] = [0, -Infinity, -1];
    for (let done = 0; done < 3; done++) {
      let [value, way] = [Infinity, -1];
      for (let w = 5; w >= 0; w--) {
        const v = w & 1 ? -n[w >> 1]! : n[w >> 1]!;
        if (v <= steep - 0.2 || v <= 0 || v < below || (v === below && w >= last) || v >= value) continue;
        [value, way] = [v, w];
      }
      if (way < 0) break;
      [below, last] = [value, way];
      ways = ways * 8 + way + 1;
    }
    this.ways[i] = ways;
  }
}

export interface Pair { a: number; b: number; at: V; area: number; least: number; most: number; big: number }

/**
 * Pairs of triangles that face the same way and overlap, no further apart than `reach`.
 * `least` and `most` say how far the smaller one stands in front of the bigger one.
 * With `among`, only pairs with at least one of those triangles. `smallest` is the area that both
 * triangles of a wanted pair have at least, so that smaller ones needn't be looked at.
 */
export function pairs(all: Triangle[], reach: number, wanted: (a: number, b: number) => boolean, among?: Set<number>, smallest = 0, outlines = new Outlines(all)): Pair[] {
  // Two that face within eight degrees of each other never share more than 1.25 times the area of the smaller one.
  const least = Math.max(smallest, SMALLEST * 0.75);
  const cells = new Cells(among ? among.size : all.length);
  const found: Pair[] = [];
  const seen = new Set<number>();
  const key = (x: number, y: number, z: number, way: number): number => ((x & 511) << 20) | ((y & 255) << 12) | ((z & 511) << 3) | way;
  const { box, nx, ny, nz, ways } = outlines;
  // Two whose boxes are further apart than this can't be a pair: the clip below looks along one axis,
  // which makes a gap longer, but never by more than the square root of three.
  const apart = reach * 1.75 + 1e-6;
  /** Which columns of cells have anything in them. Most triangles are nowhere near one that has moved. */
  const columns = new Uint8Array(1 << 18);
  const column = (x: number, z: number): number => ((x & 511) << 9) | (z & 511);
  const place = (id: number, stays: boolean): void => {
    const t = all[id]!;
    if (t.area < least) return;
    const [ax, ay, az, bx, by, bz] = [box[id * 6]!, box[id * 6 + 1]!, box[id * 6 + 2]!, box[id * 6 + 3]!, box[id * 6 + 4]!, box[id * 6 + 5]!];
    const [x0, y0, z0] = [Math.floor((ax - reach) / CELL), Math.floor((ay - reach) / CELL), Math.floor((az - reach) / CELL)];
    const [x1, y1, z1] = [Math.floor((bx + reach) / CELL), Math.floor((by + reach) / CELL), Math.floor((bz + reach) / CELL)];
    const level = dot(t.p[0], t.n);
    const [tx, ty, tz] = t.n;
    if (!stays) {
      let any = 0;
      for (let x = x0; x <= x1 && !any; x++) for (let z = z0; z <= z1; z++) any |= columns[column(x, z)]!;
      if (!any) return;
    }
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) {
      if (!stays && !columns[column(x, z)]) continue;
      if (Math.abs(((x + 0.5) * tx + (y + 0.5) * ty + (z + 0.5) * tz) * CELL - level) > CELL) continue;
      // Sorted by the way they face, as only surfaces that face the same way can meet.
      for (let way = ways[id]!; way; way >>= 3) for (let entry = cells.first(key(x, y, z, (way & 7) - 1)); entry; entry = cells.next[entry]!) {
        const other = cells.ids[entry]!;
        const o6 = other * 6;
        if (box[o6]! > bx + apart || box[o6 + 3]! < ax - apart || box[o6 + 1]! > by + apart || box[o6 + 4]! < ay - apart || box[o6 + 2]! > bz + apart || box[o6 + 5]! < az - apart) continue;
        if (nx[other]! * tx + ny[other]! * ty + nz[other]! * tz < 0.99 || !wanted(other, id)) continue;
        const o = all[other]!;
        const [big, small, bigId] = o.area > t.area ? [o, t, other] : [t, o, id];
        const base = dot(big.p[0], big.n);
        const [g, h, i] = [dot(small.p[0], big.n) - base, dot(small.p[1], big.n) - base, dot(small.p[2], big.n) - base];
        if (Math.min(g, h, i) > reach || Math.max(g, h, i) < -reach) continue;
        const pair = other * all.length + id;
        if (seen.has(pair)) continue;
        seen.add(pair);
        const axis = [0, 1, 2].reduce((m, n) => (Math.abs(big.n[n]!) > Math.abs(big.n[m]!) ? n : m));
        const [u, v] = [(axis + 1) % 3, (axis + 2) % 3] as [number, number];
        const shape = clip([...small.p], big.p, u, v);
        if (shape.length < 3) continue;
        const area = Math.abs(shape.reduce((sum, c, n) => {
          const d = shape[(n + 1) % shape.length]!;
          return sum + c[u]! * d[v]! - d[u]! * c[v]!;
        }, 0)) / 2 / Math.abs(big.n[axis]!);
        if (area < SMALLEST) continue;
        const gaps = shape.map((c) => dot(c, big.n) - base);
        const [least, most] = [Math.min(...gaps), Math.max(...gaps)];
        if (least > reach || most < -reach) continue;
        const at = [0, 1, 2].map((c) => shape.reduce((sum, d) => sum + d[c]!, 0) / shape.length) as V;
        found.push({ a: other, b: id, at, area, least, most, big: bigId });
      }
      if (!stays) continue;
      cells.add(key(x, y, z, (ways[id]! & 7) - 1), id);
      columns[column(x, z)] = 1;
    }
  };
  for (const id of among ?? all.keys()) place(id, true);
  if (among) for (let id = 0; id < all.length; id++) if (!among.has(id)) place(id, false);
  return found;
}

export function meeting(all: Triangle[]): Flicker[] {
  return pairs(all, CLOSE, (a, b) => all[a]!.paint !== all[b]!.paint).flatMap(({ a, b, at, area, least, most, big }) => {
    const share = most - least < CLOSE ? 1 : (Math.min(most, CLOSE) - Math.max(least, -CLOSE)) / (most - least);
    if (area * share < SMALLEST) return [];
    const [o, t] = [all[a]!, all[b]!];
    return [{ at, area: area * share, layers: [o.layer, t.layer], paints: [o.paint, t.paint], n: all[big]!.n } satisfies Flicker];
  });
}

export async function readTriangles(id: string, layers = LAYERS): Promise<Triangle[]> {
  const all: Triangle[] = [];
  for (const layer of layers) {
    const file = await readFile(join(ROOT, 'public/tiles', layer, `${id}.tile`)).catch(() => null);
    if (!file) continue;
    const tile = decodeTile(new Uint8Array(gunzipSync(file)).buffer as ArrayBuffer);
    (tile.meshes ?? []).forEach((m) => {
      if (!m.shadowOnly && m.index) for (const t of triangles(m as never, `${layer}:${m.material}`)) all.push(t);
    });
  }
  return all;
}

if (import.meta.main) {
  const ids = process.argv.slice(2);
  const one = ids.length > 0;
  if (!one) ids.push(...(await readdir(join(ROOT, 'public/tiles/buildings'))).filter((f) => f.endsWith('.tile')).map((f) => f.slice(0, -5)));
  let sum = 0;
  const rows: { line: string; area: number }[] = [];
  for (const id of ids) {
    const found = meeting(await readTriangles(id));
    const { tx, ty } = parseTileId(id);
    const o = tileOrigin(tx, ty);
    const area = found.reduce((s, f) => s + f.area, 0);
    sum += area;
    if (!one) rows.push({ line: `${id}  ${area.toFixed(1)} m² in ${found.length}`, area });
    else for (const f of found) {
      const s = worldToSvy21(f.at[0] + o.x, f.at[2] + o.z);
      const w = svy21ToWgs84(s.e, s.n);
      rows.push({ area: f.area, line: `${w.lat.toFixed(5)},${w.lon.toFixed(5)}  y ${f.at[1].toFixed(1)}  ${f.area.toFixed(2)} m²  ${f.layers.join(' / ')}  ${f.paints.join(' / ')}  facing ${f.n.map((c) => c.toFixed(2)).join()}` });
    }
  }
  rows.sort((a, b) => b.area - a.area);
  console.log(rows.slice(0, 40).map((r) => r.line).join('\n'));
  console.log(`${sum.toFixed(1)} m² of wall would flicker, in ${ids.length} tiles.`);
}
