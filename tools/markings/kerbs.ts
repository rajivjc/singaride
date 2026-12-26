/**
 * The pale concrete channel along the edge of the drawn road, and a coat for the
 * kerb stones beside it: joints, stains, and black and white paint. The stones
 * themselves are in the ground tiles, which decide where they stand and how high.
 */
import { KerbPaint, isYellow } from './kerb-paint.ts';
import { Path } from './line.ts';
import { GROUND, type Point, type RoadTile, type Roads } from './road.ts';
import type { Ink, Sheet } from './sheet.ts';
import { KIND } from './wear.ts';
import { TILE_SIZE } from '../../src/world/grid.ts';

const LAND = 3;
/** As in tools/map/tiles.py. */
const KERB_TOP = 0.125;
const CHANNEL = 0.3;
const STONE = 0.15;
/** The coat stands this far off the stone, to stay in front after the tiles' rounding. */
const COAT = 0.008;
const GRATE_EVERY = 16;
const WRAP = 140;
/** Going round, in metres. An edge that closes within this is an island, painted all round or not at all. */
const ISLAND = 160;
/** A divider up to this wide is one row of stones. */
const NARROW = 0.45;
/** Metres of kerb. Shorter painted stretches, and shorter gaps in them, are evened out. */
const SHORTEST_COAT = 8;
/** How often to look at what is beside the road. */
const LOOK = 0.25;

/** Read by src/modules/markings/materials.ts. */
export const PART = { channel: 0, stone: 0.5 } as const;

/** Beside the road: a kerb stone, a lowered kerb or none, or more road. */
type Edge = 'kerb' | 'low' | 'none';
interface Run {
  edge: Edge;
  painted: boolean;
  /** Width of stone that this side coats. */
  deep: number;
  from: number;
  to: number;
}

export class KerbLayer {
  private readonly roads: Roads;
  private readonly concrete: Sheet;
  private readonly iron: Sheet;
  private readonly paint: KerbPaint;

  constructor(roads: Roads, concrete: Sheet, iron: Sheet) {
    this.roads = roads;
    this.concrete = concrete;
    this.iron = iron;
    this.paint = new KerbPaint(roads);
  }

  build(): void {
    for (const road of this.roads.tiles.values()) for (const path of edges(road)) this.along(road, path);
  }

  private along(road: RoadTile, path: Path): void {
    if (path.length < 0.5) return;
    let next = GRATE_EVERY * 0.6;
    for (const run of this.runs(path)) {
      if (run.edge === 'none') continue;
      const paint = run.painted ? 1 : 0;
      const yellow = paint && isYellow(path.spot(run.from).point) ? 1 : 0;
      const ink = (u: number, v: number, part: number): Ink => ({ uv: [u, v], color: [part, paint, yellow] });
      for (const s of path.strips(-CHANNEL, 0, run.from, run.to, 60)) {
        const [li, le, re, ri] = s.shape as [Point, Point, Point, Point];
        const [lf, lo, ro, rf] = [...path.strips(-COAT, run.deep === STONE ? STONE : run.deep + COAT, s.from, s.to, 1e6)][0]!.shape as [Point, Point, Point, Point];
        const at = ([x, z]: Point, y: number): [number, number, number] => [x - road.x, y, z - road.z];
        const inside = (p: Point) => p[0] >= road.x - 0.4 && p[0] <= road.x + TILE_SIZE + 0.4 && p[1] >= road.z - 0.4 && p[1] <= road.z + TILE_SIZE + 0.4;
        if (![li, le, re, ri, lo, ro].every(inside)) continue;
        // Distance along, wrapped at a whole number of kerb stones to keep it small.
        const a = s.from % WRAP;
        const b = a + s.to - s.from;
        const quad = (p: Point, q: Point, r: Point, t: Point, y0: number, y1: number, u0: number, u1: number, part: number) =>
          this.concrete.quad(road, [at(p, y0), at(q, y1), at(r, y1), at(t, y0)], [ink(u0, a, part), ink(u1, a, part), ink(u1, b, part), ink(u0, b, part)]);
        quad(li, le, re, ri, LAND, LAND, -CHANNEL, 0, PART.channel);
        if (run.edge !== 'kerb') continue;
        const top = LAND + KERB_TOP + COAT;
        if (!run.deep) continue;
        quad(lf, lf, rf, rf, LAND, top, -0.12, 0, PART.stone);
        quad(lf, lo, ro, rf, top, top, 0, run.deep, PART.stone);
        if (run.deep !== STONE) quad(lo, lo, ro, ro, top, LAND, 0, -0.12, PART.stone);
      }
      for (; next < run.to; next += GRATE_EVERY * (0.8 + 0.4 * Math.abs(Math.sin(next)))) if (next > run.from + 1 && next < run.to - 1) this.grate(path, next);
    }
  }

  private grate(path: Path, s: number): void {
    const { point: middle, way } = path.spot(s, -CHANNEL / 2 - 0.02);
    const [w, l] = [0.17, 0.3];
    const corner = (u: number, v: number): Point => [middle[0] - way[1] * u + way[0] * v, middle[1] + way[0] * u + way[1] * v];
    for (const laid of this.roads.lay([corner(-w, -l), corner(w, -l), corner(w, l), corner(-w, l)], GROUND)) {
      this.iron.add(laid, (x, z) => {
        const [dx, dz] = [x - middle[0], z - middle[1]];
        return { uv: [dz * way[0] - dx * way[1], dx * way[0] + dz * way[1]], color: [KIND.grate / 10, w / 5, l / 10] };
      });
    }
  }

  /** What lies behind the kerb, step by step, joined into stretches of the same kind. */
  private runs(path: Path): Run[] {
    const n = Math.max(1, Math.round(path.length / LOOK));
    const shortest = (SHORTEST_COAT * n) / path.length;
    let painted = false;
    const kinds = Array.from({ length: n }, (_, k) => {
      const s = (path.length * (k + 0.5)) / n;
      const edge = this.behind(path.spot(s, STONE / 2).point);
      const deep = edge === 'kerb' ? this.deep(path, s) : STONE;
      // Which road is nearest changes slowly, and is slower to look up.
      if (k % 4 === 0) painted = edge !== 'none' && this.paint.at(path.spot(s).point);
      return { edge, painted, deep };
    });
    // Crews paint a whole island or a good length of road, never a stray stone.
    const share = kinds.filter((o) => o.painted).length / n;
    if (path.closed && path.length < ISLAND) for (const o of kinds) o.painted = share > 0.4;
    else for (const wanted of [true, false]) {
      for (let k = 0, start = 0; k <= n; k++) {
        if (k < n && kinds[k]!.painted === kinds[start]!.painted) continue;
        if (kinds[start]!.painted !== wanted && k - start < shortest && (start > 0 || k < n)) for (let i = start; i < k; i++) kinds[i]!.painted = wanted;
        start = k;
      }
    }
    const out: Run[] = [];
    kinds.forEach(({ edge, painted, deep }, k) => {
      const last = out.at(-1);
      const to = (path.length * (k + 1)) / n;
      if (last && last.edge === edge && last.painted === painted && last.deep === deep) last.to = to;
      else out.push({ edge, painted, deep, from: last?.to ?? 0, to });
    });
    return out;
  }

  /** One side of a narrow divider coats all of it, so that its colours meet at the corners. The other coats nothing. */
  private deep(path: Path, s: number): number {
    const road = (d: number) => this.onRoad(path.spot(s, d).point);
    let width = STONE;
    while (width < NARROW && !road(width)) width += 0.06;
    if (width >= NARROW) return STONE;
    while (road(width - 0.02)) width -= 0.02;
    const { way } = path.spot(s);
    return way[0] + 0.37 * way[1] > 0 ? Math.round(width * 100) / 100 : 0;
  }

  /** Roads in tunnels run below grass and paving, and don't count. */
  private onRoad(p: Point): boolean {
    const height = this.roads.heightAt(p, GROUND);
    return height !== null && Math.abs(height - LAND) < 0.3;
  }

  private behind(p: Point): Edge {
    if (this.onRoad(p)) return 'none';
    const tile = this.roads.tileAt(...p);
    if (!tile) return 'none';
    return tile.kerbAt(p[0] - tile.x, p[1] - tile.z) ? 'kerb' : 'low';
  }
}

/** The outline of a tile's ground-level road, with the road on the left. */
function edges(road: RoadTile): Path[] {
  const key = (x: number, z: number) => `${Math.round(x * 64)},${Math.round(z * 64)}`;
  const open = new Map<string, [Point, Point]>();
  for (const { p, flat } of road.triangles) {
    if (!flat) continue;
    const c: Point[] = [[p[0]!, p[2]!], [p[3]!, p[5]!], [p[6]!, p[8]!]];
    // Triangles face up, so going round one keeps it on the left as seen from above.
    for (let k = 0; k < 3; k++) {
      const [a, b] = [c[k]!, c[(k + 1) % 3]!];
      const back = `${key(...b)}|${key(...a)}`;
      if (!open.delete(back)) open.set(`${key(...a)}|${key(...b)}`, [a, b]);
    }
  }
  const onEdge = (v: number, w: number) => v === w && (v === 0 || v === TILE_SIZE);
  const from = new Map<string, [Point, Point][]>();
  const heads = new Set<string>();
  for (const [a, b] of open.values()) {
    if (onEdge(a[0], b[0]) || onEdge(a[1], b[1])) continue;
    const k = key(...a);
    const list = from.get(k);
    if (list) list.push([a, b]);
    else from.set(k, [[a, b]]);
    heads.add(key(...b));
  }
  const out: Path[] = [];
  const world = ([x, z]: Point): Point => [x + road.x, z + road.z];
  // Open chains start where nothing leads in. Whatever is left after them goes round in rings.
  for (const start of [...[...from.keys()].filter((k) => !heads.has(k)), ...from.keys()]) {
    let edge = from.get(start)?.pop();
    if (!edge) continue;
    const points = [world(edge[0])];
    while (edge) {
      points.push(world(edge[1]));
      edge = from.get(key(...edge[1]))?.pop();
    }
    out.push(new Path(points));
  }
  return out;
}
