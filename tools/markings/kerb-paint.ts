/**
 * Which kerbs are painted black and white. No open data says, so this is a rule read
 * from street photos of 2022 and 2023: big roads are painted on both sides and along
 * their islands, quiet streets are not. The roads that break the rule are named here.
 * At Changi Airport the paint is black and yellow.
 */
import type { Point, Roads } from './road.ts';

const PAINTED = new Set(['trunk', 'primary', 'secondary']);
/** Big, but plain in the photos: the shopping belt and the old civic centre. */
const PLAIN_ROADS = new Set(['Orchard Road', 'Bras Basah Road', 'Stamford Road', 'Esplanade Drive']);
/** Small, but painted in the photos. */
const PAINTED_ROADS = new Set(['Bencoolen Link', 'Handy Road', 'Zubir Said Drive', 'Temasek Boulevard', 'Waterloo Link', 'Koon Seng Road', 'Changi Village Road', 'Lorong Bekukong', 'Netheravon Road', 'Telok Paku Road', 'Nicoll Drive', 'Loyang Avenue', 'Changi Coast Road', 'Tanjong Beach Walk', 'Artillery Avenue South']);
/** Islands and corners painted in the photos, whose roads have no name: easting, northing and metres around. */
const PAINTED_PLACES = [[27063.7, 25544.2, 14]] as const;
/** Painted only north of this SVY21 northing. */
const PAINTED_NORTH_OF = new Map([['Queen Street', 31180]]);

/** Roads of Changi Airport, west, south, east and north in SVY21 metres. */
const AIRPORT = [43900, 35000, 46300, 38600] as const;

export function isYellow([x, z]: Point): boolean {
  const [e, n] = [x + 29952, 29952 - z];
  return e > AIRPORT[0] && n > AIRPORT[1] && e < AIRPORT[2] && n < AIRPORT[3];
}

const LAND = 3;
const CELL = 32;
/** Kerbs further than this from the edge of any road are not beside one. */
const REACH = 12;

/** The parts of a ground tile's `data.lines` used here. See docs/interfaces.md, section 3. */
export interface RoadLine {
  kind: string;
  class?: string;
  name?: string;
  width: number;
  points: number[];
}

export function isPainted({ name = '', class: size = '' }: Pick<RoadLine, 'name' | 'class'>, northing: number): boolean {
  if (PLAIN_ROADS.has(name)) return false;
  if (PAINTED_ROADS.has(name)) return true;
  const from = PAINTED_NORTH_OF.get(name);
  return from === undefined ? PAINTED.has(size) : northing > from;
}

interface Piece {
  a: Point;
  b: Point;
  half: number;
  line: RoadLine;
}

/** Finds the road that a kerb belongs to. */
export class KerbPaint {
  private readonly cells = new Map<string, Piece[]>();

  constructor(roads: Pick<Roads, 'tiles'>) {
    for (const { x, z, tile } of roads.tiles.values()) {
      for (const line of (tile.data?.lines ?? []) as RoadLine[]) {
        if (line.kind !== 'road') continue;
        const p = line.points;
        for (let i = 3; i < p.length; i += 3) {
          // Bridges and tunnels have no kerb at street level.
          if (Math.abs(p[i - 2]! - LAND) > 0.5 || Math.abs(p[i + 1]! - LAND) > 0.5) continue;
          this.add({ a: [p[i - 3]! + x, p[i - 1]! + z], b: [p[i]! + x, p[i + 2]! + z], half: line.width / 2, line });
        }
      }
    }
  }

  at(p: Point): boolean {
    if (PAINTED_PLACES.some(([e, n, r]) => Math.hypot(p[0] + 29952 - e, 29952 - p[1] - n) < r)) return true;
    let best = REACH;
    let road: RoadLine | undefined;
    for (const piece of this.cells.get(`${Math.floor(p[0] / CELL)},${Math.floor(p[1] / CELL)}`) ?? []) {
      const gap = distance(p, piece) - piece.half;
      if (gap < best) [best, road] = [gap, piece.line];
    }
    return road !== undefined && isPainted(road, 29952 - p[1]);
  }

  private add(piece: Piece): void {
    const { a, b, half } = piece;
    const far = half + REACH;
    const span = (k: 0 | 1) => [Math.floor((Math.min(a[k], b[k]) - far) / CELL), Math.floor((Math.max(a[k], b[k]) + far) / CELL)] as const;
    const [x0, x1] = span(0);
    const [z0, z1] = span(1);
    for (let x = x0; x <= x1; x++) {
      for (let z = z0; z <= z1; z++) {
        const cell = this.cells.get(`${x},${z}`);
        if (cell) cell.push(piece);
        else this.cells.set(`${x},${z}`, [piece]);
      }
    }
  }
}

function distance([x, z]: Point, { a, b }: Piece): number {
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
}
