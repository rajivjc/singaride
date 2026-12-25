/**
 * Feels its way over all the ground a bike can get to from the streets, and compares
 * what stops the bike with what is drawn there. This finds problems between the roads,
 * where a rider may go but the robot's rides do not.
 */
import { TILE_SIZE, parseTileId, tileId, tileOrigin, worldToTile } from '../../src/world/grid.ts';
import { TUNING as T } from '../../src/modules/bike/tuning.ts';
import { type City, type Side, toSegment } from './city.ts';

export interface Spot {
  /**
   * invisible: stops the bike with nothing drawn. low: what is drawn is far lower
   * than what stops the bike. ghost: drawn, but the bike goes through it.
   * shore: an unfenced drop or water's edge, which stops the bike without a railing.
   * floor: the wheels are not on the drawn ground, or none is drawn.
   */
  what: 'invisible' | 'hollow' | 'low' | 'ghost' | 'shore' | 'floor';
  layer: string;
  x: number;
  y: number;
  z: number;
  /** Faces the trouble from where a bike can stand. */
  heading: number;
  /** Metres of edge, or square metres of floor. */
  size: number;
  detail: string;
}

/** Parts of a long model, such as a bus shelter, are this far from its middle. */
const LONG_MODEL = 8;

/** Heights a bike can be at in one square metre, such as under and on a bridge. */
const LEVELS = 3;
const CELL = 4;
/** A bike held off this far from what is drawn still feels right. */
const CLOSE = 0.6;
/** Shop windows and doors are often set this far back from the wall that stops the bike. */
const SET_BACK = 1;
/** The wheels may be this far from the drawn floor. */
const FLOOR = 0.15;
/** Trouble within this distance is one spot. */
const GROUP = 12;

export interface Touched {
  spots: Spot[];
  /** Square metres reached, and metres of solid edge touched. */
  area: number;
  edge: number;
}

/** `part` does only the solid edges or only the open floor, so that two processor cores can share the work. */
export function touch(city: City, part?: 'edges' | 'floor'): Touched {
  const cells = new Map<number, Side[]>();
  const keyOf = (x: number, z: number): number => Math.floor(z / CELL) * 1e6 + Math.floor(x / CELL);
  for (const s of city.sides) {
    const pad = s.radius + 1;
    for (let z = Math.floor((Math.min(s.az, s.bz) - pad) / CELL); z <= Math.floor((Math.max(s.az, s.bz) + pad) / CELL); z++) {
      for (let x = Math.floor((Math.min(s.ax, s.bx) - pad) / CELL); x <= Math.floor((Math.max(s.ax, s.bx) + pad) / CELL); x++) {
        // Long slanting walls cross only some of the squares around them.
        const reach = CELL * 0.71 + pad;
        if (toSegment((x + 0.5) * CELL, (z + 0.5) * CELL, s.ax, s.az, s.bx, s.bz) > reach) continue;
        const list = cells.get(z * 1e6 + x);
        if (list) list.push(s);
        else cells.set(z * 1e6 + x, [s]);
      }
    }
  }
  const solidAt = (x: number, z: number, y: number, reach: number): boolean => {
    for (const s of cells.get(keyOf(x, z)) ?? []) {
      if (s.bottom <= y + T.bodyTop && s.top >= y + T.bodyBottom && toSegment(x, z, s.ax, s.az, s.bx, s.bz) < s.radius + reach) return true;
    }
    return false;
  };

  const reached = new Map<string, Float32Array>();
  for (const id of city.tiles) reached.set(id, new Float32Array(TILE_SIZE * TILE_SIZE * LEVELS).fill(NaN));
  const slot = (x: number, z: number): { levels: Float32Array; at: number } | null => {
    const { tx, ty } = worldToTile(x, z);
    const levels = reached.get(tileId(tx, ty));
    if (!levels) return null;
    const o = tileOrigin(tx, ty);
    return { levels, at: (Math.floor(z - o.z) * TILE_SIZE + Math.floor(x - o.x)) * LEVELS };
  };

  let area = 0;
  const queue: number[] = [];
  const visit = (x: number, z: number, y: number, up: number): void => {
    const hit = city.world.groundAt(x, z, y);
    if (!hit?.surface.rideable) return;
    const rise = hit.height - y;
    if (rise > up || rise < -T.maxDrop) return;
    const found = slot(x, z)!;
    for (let k = 0; k < LEVELS; k++) {
      const known = found.levels[found.at + k]!;
      if (Math.abs(known - hit.height) < 0.7) return;
      if (!Number.isNaN(known)) continue;
      if (solidAt(x, z, hit.height, T.bodyRadius)) return;
      found.levels[found.at + k] = hit.height;
      area++;
      queue.push(x, z, hit.height);
      return;
    }
  };
  const middle = (v: number): number => Math.floor(v) + 0.5;
  for (const line of city.lines) {
    if (line.kind === 'steps') continue;
    for (let i = 0; i < line.points.length; i += 3) {
      const [x, y, z] = [middle(line.points[i]!), line.points[i + 1]!, middle(line.points[i + 2]!)];
      // Some paths run on inside a building. Whether a bike can get in there is the question.
      // The middle of its square may lie on the other side of a wall.
      if (solidAt(line.points[i]!, line.points[i + 2]!, y, T.bodyRadius)) continue;
      if (!city.drawn.hollowAt(x, z, y)) visit(x, z, y, 0.6);
    }
  }
  while (queue.length) {
    const y = queue.pop()!;
    const z = queue.pop()!;
    const x = queue.pop()!;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      // A railing can stand between the middles of two squares.
      if (solidAt(x + dx * 0.5, z + dz * 0.5, y, T.bodyRadius)) continue;
      visit(x + dx, z + dz, y, T.maxStepUp);
    }
  }
  /** Height a bike can be at here while touching something between two heights. */
  const standing = (x: number, z: number, bottom: number, top: number): number | null => {
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const found = slot(x + dx, z + dz);
        for (let k = 0; found && k < LEVELS; k++) {
          const y = found.levels[found.at + k]!;
          if (bottom <= y + T.bodyTop && top >= y + T.bodyBottom) return y;
        }
      }
    }
    return null;
  };

  const groups = new Map<string, Spot[]>();
  const add = (spot: Spot): void => {
    const key = `${spot.what} ${spot.layer}`;
    const list = groups.get(key) ?? [];
    groups.set(key, list);
    const near = list.find((s) => Math.hypot(s.x - spot.x, s.z - spot.z) < GROUP && Math.abs(s.y - spot.y) < 3);
    if (near) near.size += spot.size;
    else list.push(spot);
  };

  let edge = 0;
  for (const s of part === 'floor' ? [] : city.sides) {
    const length = Math.hypot(s.bx - s.ax, s.bz - s.az);
    const post = s.radius > 0;
    const n = post ? 1 : Math.max(1, Math.round(length));
    if (!post && length < 0.05) continue;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const [x, z] = [s.ax + (s.bx - s.ax) * t, s.az + (s.bz - s.az) * t];
      const [nx, nz] = post ? [1, 0] : [-(s.bz - s.az) / length, (s.bx - s.ax) / length];
      let y: number | null = null;
      let beyond: [number, number] = [0, 0];
      for (const side of post ? [0, 1, 2, 3] : [0, 2]) {
        const [ux, uz] = side % 2 ? [-nz, nx] : [nx, nz];
        const out = (s.radius + T.bodyRadius + 0.02) * (side < 2 ? 1 : -1);
        const [bx, bz] = [x + ux * out, z + uz * out];
        const at = standing(bx, bz, s.bottom, s.top);
        if (at === null || solidAt(bx, bz, at, T.bodyRadius)) continue;
        y = at;
        beyond = [-ux * Math.sign(out), -uz * Math.sign(out)];
        break;
      }
      if (y === null) continue;
      const size = post ? 1 : length / n;
      edge += size;
      if (!city.drawn.visible.has(s.layer)) continue;
      const seen = city.drawn.near(x, z, y + 0.15, y + T.bodyTop, CLOSE + s.radius);
      if (!seen) {
        if (city.drawn.near(x, z, y + 0.15, y + T.bodyTop, SET_BACK + s.radius)) continue;
        // Reported once, as the way in rather than as every wall inside.
        if (city.drawn.hollowAt(x - beyond[0], z - beyond[1], y)) continue;
        if (city.drawn.copyNear(x, z, y, LONG_MODEL, s.layer)) continue;
        const height = y;
        const heading = Math.atan2(beyond[0], -beyond[1]);
        const shore = [0.5, 1, 1.5].some((d) => {
          const hit = city.world.groundAt(x + beyond[0] * d, z + beyond[1] * d, height);
          return !hit?.surface.rideable || hit.height < height - T.maxDrop;
        });
        add({ what: shore ? 'shore' : 'invisible', layer: s.layer, x, y, z, heading, size, detail: `solid from ${s.bottom.toFixed(1)} to ${s.top.toFixed(1)} m` });
      } else if (seen.top < Math.min(s.top, y + 1) - 0.4) {
        // A flight of steps is low at its foot, and rises just behind.
        const behind = city.drawn.near(x + beyond[0] * 1.2, z + beyond[1] * 1.2, y + 0.15, y + T.bodyTop, CLOSE);
        if (behind && behind.top > seen.top + 0.15) continue;
        if (city.drawn.copyNear(x, z, y, LONG_MODEL, s.layer)) continue;
        add({ what: 'low', layer: s.layer, x, y, z, heading: Math.atan2(beyond[0], -beyond[1]), size, detail: `drawn ${(seen.top - y).toFixed(1)} m high, stops the bike to ${(s.top - y).toFixed(1)} m` });
      }
    }
  }

  for (const [id, levels] of part === 'edges' ? [] : reached) {
    const { tx, ty } = parseTileId(id);
    const o = tileOrigin(tx, ty);
    for (let i = 0; i < levels.length; i++) {
      const y = levels[i]!;
      if (Number.isNaN(y)) continue;
      const cell = Math.floor(i / LEVELS);
      const [x, z] = [o.x + (cell % TILE_SIZE) + 0.5, o.z + Math.floor(cell / TILE_SIZE) + 0.5];
      const seen = city.drawn.near(x, z, y + 0.45, y + 1.5, 0.5);
      if (seen && !solidAt(seen.x, seen.z, y, CLOSE)) {
        add({ what: 'ghost', layer: seen.layer, x: seen.x, y, z: seen.z, heading: Math.atan2(seen.x - x, z - seen.z), size: 1, detail: 'the bike goes through it' });
      }
      if (city.drawn.hollowAt(x, z, y)) {
        add({ what: 'hollow', layer: 'buildings', x, y, z, heading: 0, size: 1, detail: 'the rider is inside, where nothing is drawn' });
      }
      const floor = city.drawn.floorAt(x, z, y);
      if ((floor === null || Math.abs(floor - y) > FLOOR) && !city.onModuleDeck(x, z, y)) {
        const detail = floor === null ? 'no ground drawn' : `drawn ground is ${Math.abs(floor - y).toFixed(2)} m ${floor > y ? 'above' : 'below'} the wheels`;
        add({ what: 'floor', layer: 'ground', x, y, z, heading: 0, size: 1, detail });
      }
    }
  }
  // A single stray square is a rounding error at a kerb.
  const spots = [...groups.values()].flat().filter((s) => (s.what !== 'floor' && s.what !== 'hollow') || s.size >= 3);
  return { spots: spots.sort((a, b) => b.size - a.size), area, edge };
}
