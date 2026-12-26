/**
 * Lane lines for the roads of Changi Airport, which LTA's survey leaves out. Photos of 2023 show
 * white dashes between the lanes and two yellow lines along both kerbs. Where the kerbs are is
 * read from the ground, and lines stop wherever a road widens, so junctions stay plain.
 */
import type { Point, Roads } from './road.ts';
import { GROUND } from './road.ts';
import { isYellow, type RoadLine } from './kerb-paint.ts';
import { Path } from './line.ts';
import type { PaintedLine } from './survey.ts';

const LAND = 3;
const RAISED = 3;
const LANE = 3.5;
const STEP = 4;
/** Metres between readings across the road, and how far a kerb may be from the mapped line. */
const FINE = 0.25;
const WIDEST = 20;
/** Metres that a kerb may move from one reading to the next. */
const JUMP = 0.5;
/** Shorter stretches get nothing. */
const SHORTEST = 16;
/** Metres kept free around lines that are already there. */
const APART = 5;

interface Spot { left: number; right: number; at: Point; side: Point }

const key = (x: number, z: number): string => `${Math.floor(x / APART)},${Math.floor(z / APART)}`;

export function airportLines(roads: Roads, surveyed: PaintedLine[]): PaintedLine[] {
  const taken = new Map<string, unknown>();
  const free = ([x, z]: Point, level: number, by: unknown): boolean => {
    for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) {
      const other = taken.get(`${level} ${key(x + i * APART, z + j * APART)}`);
      if (other !== undefined && other !== by) return false;
    }
    return true;
  };
  for (const { level, path } of surveyed) for (let s = 0; s < path.length; s += APART) taken.set(`${level === GROUND ? GROUND : RAISED} ${key(...path.spot(s).point)}`, path);

  const out: PaintedLine[] = [];
  for (const { x, z, tile } of roads.tiles.values()) {
    if (!isYellow([x + 128, z + 128])) continue;
    for (const line of (tile.data?.lines ?? []) as RoadLine[]) {
      const p = line.points;
      const heights = p.filter((_, i) => i % 3 === 1);
      if (line.kind !== 'road' || line.class === 'service' || Math.min(...heights) < LAND - 0.1) continue;
      const level = Math.max(...heights) > LAND + 0.2 ? RAISED : GROUND;
      const path = new Path(Array.from({ length: p.length / 3 }, (_, i): Point => [p[i * 3]! + x, p[i * 3 + 2]! + z]));
      const here = (at: Point): boolean => {
        const height = roads.heightAt(at, level);
        return height !== null && (level === RAISED || Math.abs(height - LAND) < 0.3);
      };
      const reach = (s: number, way: number): number => {
        for (let d = FINE; d <= WIDEST; d += FINE) if (!here(path.spot(s, way * d).point)) return d - FINE;
        return Infinity;
      };
      const stretch: Spot[] = [];
      const finish = (): void => {
        if ((stretch.length - 1) * STEP >= SHORTEST) out.push(...lines(stretch, level));
        stretch.length = 0;
      };
      for (let s = 0; s <= path.length + 0.01; s += path.length / Math.max(1, Math.round(path.length / STEP))) {
        const { point, way } = path.spot(Math.min(s, path.length));
        const spot: Spot = { left: reach(s, -1), right: reach(s, 1), at: point, side: [-way[1], way[0]] };
        const last = stretch.at(-1);
        if (last && (Math.abs(last.left - spot.left) > JUMP || Math.abs(last.right - spot.right) > JUMP)) finish();
        if (spot.left + spot.right > 28 || spot.left + spot.right < 4 || !free(point, level, line)) finish();
        else {
          stretch.push(spot);
          taken.set(`${level} ${key(...point)}`, line);
        }
      }
      finish();
    }
  }
  return out;
}

function lines(stretch: Spot[], level: number): PaintedLine[] {
  const width = stretch.reduce((sum, s) => sum + s.left + s.right, 0) / stretch.length;
  const lanes = Math.max(1, Math.round((width - 0.8) / LANE));
  /** A line at a share of the way across, moved in by so many metres from the kerbs. */
  const across = (share: number): Path => new Path(stretch.map(({ left, right, at, side }): Point => {
    const v = -left + 0.45 + (left + right - 0.9) * share;
    return [at[0] + side[0] * v, at[1] + side[1] * v];
  }));
  return Array.from({ length: lanes + 1 }, (_, i) => ({ code: i === 0 || i === lanes ? 'I' : 'B', level, path: across(i / lanes) }));
}
