/**
 * What other agents have asked for: places to leave clear, and plants at exact
 * spots. Both are JSON files, one for each place, in SVY21 metres.
 * See README.md.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { KINDS, type KindId } from '../../src/modules/trees/catalogue.ts';
import { svy21ToWorld } from '../../src/world/grid.ts';

/** A place with no trees, in world metres. */
export interface Clearing {
  /** x and z of each corner in turn. */
  ring: number[];
  /** Whether trees that are on the map go too. */
  mappedToo: boolean;
}
/** One plant at an exact spot, in world metres. */
export interface Placed {
  kind: KindId;
  x: number;
  z: number;
  scale: number;
  /** Metres from the ground up to the soil, for a raised bed. */
  lift: number;
  /** Which way it is turned, or left to chance. */
  yaw?: number;
  /** Has yellow-green leaves. */
  yellow?: boolean;
}
export interface Requests {
  clearings: Clearing[];
  placed: Placed[];
}

interface ClearingEntry {
  name: string;
  circle?: [e: number, n: number, radius: number];
  polygon?: number[];
  mappedToo?: boolean;
}
interface PlacedEntry {
  name: string;
  kind: string;
  scale?: number;
  lift?: number;
  heading?: number;
  yellow?: boolean;
  at: [e: number, n: number][];
}

const toWorld = (e: number, n: number): [number, number] => {
  const { x, z } = svy21ToWorld(e, n);
  return [x, z];
};

export function readClearing({ name, circle, polygon, mappedToo = false }: ClearingEntry): Clearing {
  if (circle) {
    const [e, n, r] = circle;
    const corners = Array.from({ length: 48 }, (_, i) => (i / 48) * 2 * Math.PI);
    return { ring: corners.flatMap((a) => toWorld(e + r * Math.cos(a), n + r * Math.sin(a))), mappedToo };
  }
  if (!polygon || polygon.length < 6 || polygon.length % 2) throw new Error(`The clearing "${name}" needs a circle or a polygon`);
  return { ring: Array.from({ length: polygon.length / 2 }, (_, i) => toWorld(polygon[i * 2]!, polygon[i * 2 + 1]!)).flat(), mappedToo };
}

export function readPlaced({ name, kind, scale = 1, lift = 0, heading, yellow, at }: PlacedEntry): Placed[] {
  if (!(kind in KINDS)) throw new Error(`"${name}" asks for "${kind}", which is not one of ${Object.keys(KINDS).join(', ')}`);
  if (!(lift >= 0)) throw new Error(`"${name}" has a lift of ${lift}, which should be metres above the ground`);
  // Models have their long side along x, which is a heading of 90 degrees.
  const yaw = heading === undefined ? undefined : ((90 - heading) * Math.PI) / 180;
  return at.map(([e, n]) => {
    const [x, z] = toWorld(e, n);
    return { kind: kind as KindId, x, z, scale, lift, yaw, yellow };
  });
}

/** Every request in data/trees. */
export function readRequests(root: string): Requests {
  const entries = <T>(folder: string): T[] => {
    const path = join(root, 'data/trees', folder);
    if (!existsSync(path)) return [];
    return readdirSync(path).filter((f) => f.endsWith('.json')).sort().flatMap((f) => JSON.parse(readFileSync(join(path, f), 'utf8')) as T[]);
  };
  return {
    clearings: entries<ClearingEntry>('clearings').map(readClearing),
    placed: entries<PlacedEntry>('placed').flatMap(readPlaced),
  };
}
