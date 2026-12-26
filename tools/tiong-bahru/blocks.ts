/** Which HDB blocks are the old flats of Tiong Bahru, and their outlines. */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ROOT } from '../buildings/city.ts';
import { orient, tidy, toRing, type P, type Ring } from '../buildings/shape.ts';
import type { HdbBlock } from '../hdb/types.ts';

/** The flats are the only homes that HDB has from before 1950, so the year is enough to know them. */
export const isOldFlat = ({ year }: Pick<HdbBlock, 'year'>): boolean => (year ?? 9999) < 1950;

/** The tiles that hold them. */
export const TILES = ['108_115', '108_116', '109_115', '109_116'] as const;

export interface Flat {
  tile: string;
  /** As painted on the wall. Block 78 comes in three pieces. */
  number: string;
  street: string;
  year: number;
  storeys: number;
  shops: boolean;
  /** Tile metres. */
  ring: Ring;
}

/** Empty for a tile that the map does not have yet. */
export async function flatsIn(tile: string): Promise<Flat[]> {
  let blocks: HdbBlock[];
  try {
    blocks = JSON.parse(await readFile(join(ROOT, 'data/map/hdb', `${tile}.json`), 'utf8')) as HdbBlock[];
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw error;
  }
  return blocks.filter(isOldFlat).map((b) => ({
    tile, number: b.block, street: b.street ?? '', year: b.year!, storeys: b.storeys ?? 3, shops: b.uses?.includes('commercial') ?? false,
    ring: orient(tidy(toRing(b.polygons[0]![0]!), 0.04)),
  }));
}

export const dot = (a: P, b: P): number => a[0] * b[0] + a[1] * b[1];
