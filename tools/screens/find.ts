import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { FindIndex, SpotKind } from '../../src/modules/screens/finder.ts';
import { svy21ToWorld, tileId, tileOrigin, worldToTile } from '../../src/world/grid.ts';
import type { Tile } from '../../src/world/tilefile.ts';

/** What the big map searches and snaps to: lines to ride along, stations and buildings with a name. */

interface Line {
  kind: string;
  class?: string;
  name?: string;
  level?: number;
  /** x, y, z in world metres. */
  points: number[];
}
interface Named {
  name?: string;
  height: number;
  base: number;
  polygons: number[][][];
}
interface Entrance {
  name: string;
  /** Eastings and northings. */
  ring: number[];
  /** A spot in front of the doors, where that is known. */
  at: [number, number] | null;
}

const RIDE_ON = new Set(['road', 'cyclepath', 'footpath', 'plaza']);
/** Names in the map data that aren't streets, or not ones to be dropped on. */
const NOT_A_STREET = /drop.?off|pick.?up|car ?park|drive-through|^cp |bus only|entrance|terminal|desalination|fountain|flagstaff|lighthouse|tower|^rocks$|^bencoolen$|express?way|cad's alley|^70 /i;
/** Parts of buildings, building sites, and names that say nothing. */
const NOT_A_PLACE = /^\W*\d+$|^bl(oc)?k\b|^(office|court) tower|utility|showflat|temporary|telephone exchange|substation|sub station|[^\p{Script=Latin}\p{N}\p{P}\p{Zs}+]/iu;
const CLEARLY_A_PLACE = /temple|masjid|mosque|church|cathedral|synagogue|museum|gallery|theatre|hawker|food cent|market|hotel|house|hall|centre|fort/i;
/** Metres a line may be off when it is made simpler. */
const OFF = 1;
/** Square metres. Smaller buildings with a name are mostly single shops. */
const LARGE = 700;

const key = (x: number, z: number): string => `${Math.round(x * 2)},${Math.round(z * 2)}`;

/** Lines are cut at tile edges and crossings. Joins those that carry on from each other. */
function joined(lines: Line[]): Line[] {
  const groups = new Map<string, Line[]>();
  for (const line of lines) {
    const id = `${line.name ?? ''}|${line.kind === 'road'}|${line.level ?? 0}`;
    groups.set(id, [...(groups.get(id) ?? []), line]);
  }
  const out: Line[] = [];
  for (const group of groups.values()) {
    const starts = new Map<string, Line[]>();
    for (const line of group) {
      const k = key(line.points[0]!, line.points[2]!);
      starts.set(k, [...(starts.get(k) ?? []), line]);
    }
    const left = new Set(group);
    const ends = new Set(group.map((l) => key(l.points.at(-3)!, l.points.at(-1)!)));
    // Begin with lines that nothing leads into, then take what is left, such as rings.
    const first = group.filter((l) => !ends.has(key(l.points[0]!, l.points[2]!)));
    for (const line of [...first, ...group]) {
      if (!left.delete(line)) continue;
      const points = [...line.points];
      for (;;) {
        const next = starts.get(key(points.at(-3)!, points.at(-1)!))?.find((l) => left.has(l));
        if (!next) break;
        left.delete(next);
        points.push(...next.points.slice(3));
      }
      out.push({ ...line, points });
    }
  }
  return out;
}

/** Leaves out points that hardly change the line. */
function simpler(points: number[]): number[] {
  const keep = new Set([0, points.length / 3 - 1]);
  const split = (from: number, to: number): void => {
    const [ax, az, bx, bz] = [points[from * 3]!, points[from * 3 + 2]!, points[to * 3]!, points[to * 3 + 2]!];
    const [dx, dz] = [bx - ax, bz - az];
    let far = OFF;
    let at = -1;
    for (let i = from + 1; i < to; i++) {
      const [px, pz] = [points[i * 3]! - ax, points[i * 3 + 2]! - az];
      const t = Math.min(1, Math.max(0, (px * dx + pz * dz) / (dx * dx + dz * dz || 1)));
      const away = Math.hypot(px - t * dx, pz - t * dz);
      if (away > far) [far, at] = [away, i];
    }
    if (at < 0) return;
    keep.add(at);
    split(from, at);
    split(at, to);
  };
  split(0, points.length / 3 - 1);
  return [...keep].sort((a, b) => a - b).flatMap((i) => points.slice(i * 3, i * 3 + 3));
}

function area(ring: number[]): number {
  let sum = 0;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) sum += ring[j]! * ring[i + 1]! - ring[i]! * ring[j + 1]!;
  return Math.abs(sum) / 2;
}

const tidy = (name: string): string => name.replace(/'S\b/g, "'s").replace(/\s*\(.*\)$/, '').replace(/, Singapore$/, '').trim();

export async function findIndex(tiles: Map<string, Tile>, outlines: Map<string, unknown[]>, root: string): Promise<FindIndex> {
  const lines: Line[] = [];
  for (const { tx, ty, data } of tiles.values()) {
    const { x, z } = tileOrigin(tx, ty);
    for (const line of (data as { lines?: Line[] } | undefined)?.lines ?? []) {
      if (!RIDE_ON.has(line.kind) || (line.level ?? 0) < 0 || /motorway/.test(line.class ?? '') || NOT_A_STREET.test(line.name ?? '')) continue;
      lines.push({ ...line, points: line.points.map((v, i) => (i % 3 === 0 ? v + x : i % 3 === 2 ? v + z : v)) });
    }
  }
  const names = [...new Set(lines.flatMap((l) => l.name ?? []))].sort();
  const number = new Map(names.map((n, i) => [n, i]));
  const packed = joined(lines).map(({ name, kind, level = 0, points }): number[] => {
    const p = simpler(points);
    const row = [name ? number.get(name)! : -1, kind === 'road' ? 1 : 0, level > 0 ? Math.round(p[1]!) : -1];
    // Half metres, each point as steps from the last.
    let [x, z] = [0, 0];
    for (let i = 0; i < p.length; i += 3) {
      const [nx, nz] = [Math.round(p[i]! * 2), Math.round(p[i + 2]! * 2)];
      row.push(nx - x, nz - z);
      [x, z] = [nx, nz];
    }
    return row;
  });

  const spots = new Map<string, [string, number, number, SpotKind, number]>();
  const add = (name: string, x: number, z: number, kind: SpotKind, size: number): void => {
    const { tx, ty } = worldToTile(x, z);
    if (!tiles.has(tileId(tx, ty))) return;
    const id = `${kind} ${name.toLowerCase()}`;
    if ((spots.get(id)?.[4] ?? -1) < size) spots.set(id, [name, Math.round(x), Math.round(z), kind, size]);
  };
  for (const { name, at, ring } of JSON.parse(await readFile(join(root, 'data/transit/entrances.json'), 'utf8')) as Entrance[]) {
    if (!name) continue;
    const { x, z } = svy21ToWorld(...(at ?? [ring[0]!, ring[1]!] as const));
    add(name, x, z, 'station', 0);
  }
  for (const [id, list] of outlines) {
    const [tx, ty] = id.split('_').map(Number) as [number, number];
    const corner = tileOrigin(tx, ty);
    for (const { name, polygons } of list as Named[]) {
      const ring = polygons[0]?.[0];
      if (!name || !ring || NOT_A_PLACE.test(name)) continue;
      const size = area(ring);
      if (size < LARGE && !CLEARLY_A_PLACE.test(name)) continue;
      let [x, z] = [0, 0];
      for (let i = 0; i < ring.length; i += 2) [x, z] = [x + ring[i]!, z + ring[i + 1]!];
      const n = ring.length / 2;
      add(tidy(name), corner.x + x / n, corner.z + z / n, 'building', size);
    }
  }
  return {
    names, lines: packed,
    spots: [...spots.values()].map(([name, x, z, kind]) => [name, x, z, kind] as [string, number, number, SpotKind]).sort((a, b) => a[0].localeCompare(b[0])),
  };
}
