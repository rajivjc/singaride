import { tileId, tileOrigin, worldToTile } from '../../world/grid.ts';

/** The parts of a ground tile's `data.lines` used here. See docs/interfaces.md, section 3. */
export interface StreetLine {
  kind: string;
  name?: string;
  width?: number;
  points: number[];
}

export interface Street {
  name: string;
  /** False for a path, a promenade or a footbridge. */
  road: boolean;
}

interface Segment extends Street {
  half: number;
  /** Metres added to the distance, so that a road beats a path running beside it. */
  handicap: number;
  ax: number;
  ay: number;
  az: number;
  bx: number;
  by: number;
  bz: number;
}

/** Names in the map data that aren't streets, and one shop's. */
const NOT_A_STREET = /drop.?off|pick.?up|car ?park|drive-through|^cp |bus only|entrance|terminal|desalination|fountain|tower|^rocks$|^bencoolen$/i;
const REACH = 22;
/** How much closer another street must be before the sign changes. */
const STICK = 4;
/** At a crossing, prefer the street the rider is going along. */
const ACROSS = 9;
/** A road this far above or below is a flyover or a tunnel. */
const STOREY = 3.5;

/** Which street the rider is on, from the street lines of the loaded ground. */
export class Streets {
  private tiles = new Map<string, Segment[]>();
  private current: Street | null = null;

  add(tx: number, ty: number, lines: readonly StreetLine[]): void {
    const { x, z } = tileOrigin(tx, ty);
    const segments: Segment[] = [];
    for (const { name, kind, width, points } of lines) {
      if (!name || NOT_A_STREET.test(name)) continue;
      const road = kind === 'road';
      for (let i = 0; i + 5 < points.length; i += 3) {
        segments.push({
          name, road, half: (width ?? 3) / 2, handicap: road ? 0 : 1.5,
          ax: points[i]! + x, ay: points[i + 1]!, az: points[i + 2]! + z,
          bx: points[i + 3]! + x, by: points[i + 4]!, bz: points[i + 5]! + z,
        });
      }
    }
    this.tiles.set(tileId(tx, ty), segments);
  }

  remove(tx: number, ty: number): void {
    this.tiles.delete(tileId(tx, ty));
  }

  at(x: number, y: number, z: number, heading: number): Street | null {
    const forwardX = Math.sin(heading);
    const forwardZ = -Math.cos(heading);
    let best: Street | null = null;
    let bestScore = REACH;
    const from = worldToTile(x - REACH, z + REACH);
    const to = worldToTile(x + REACH, z - REACH);
    for (let ty = from.ty; ty <= to.ty; ty++) {
      for (let tx = from.tx; tx <= to.tx; tx++) {
        for (const s of this.tiles.get(tileId(tx, ty)) ?? []) {
          const dx = s.bx - s.ax;
          const dz = s.bz - s.az;
          const length = Math.hypot(dx, dz);
          if (length < 0.01) continue;
          const t = Math.min(1, Math.max(0, ((x - s.ax) * dx + (z - s.az) * dz) / (length * length)));
          if (Math.abs(s.ay + (s.by - s.ay) * t - y) > STOREY) continue;
          const away = Math.max(0, Math.hypot(s.ax + dx * t - x, s.az + dz * t - z) - s.half);
          const across = Math.abs(dx * forwardZ - dz * forwardX) / length;
          const score = away + s.handicap + across * ACROSS - (s.name === this.current?.name ? STICK : 0);
          if (score < bestScore) [best, bestScore] = [s, score];
        }
      }
    }
    this.current = best;
    return best;
  }
}

