import type { BufferGeometry } from 'three';
import { paintFacades } from '../modules/buildings/art.ts';
import { sculpt, type Detail } from '../modules/people/body.ts';
import { DETAILS, buildModels } from '../modules/traffic/models.ts';
import { paintLeafPixels } from '../modules/trees/leaves.ts';
import { flatten, type Flat } from './shapes.ts';

/** What takes long to make when the app starts. Each gives plain numbers and nothing else, always the same ones. `small` asks for less memory where that can be done. */
export const RECIPES = {
  facades: paintFacades,
  /** By model, then by level of detail. */
  vehicles: (): Record<string, Flat[]> =>
    Object.fromEntries(Object.entries(buildModels()).map(([name, levels]) => [name, DETAILS.map((d) => flatten(levels[d] as BufferGeometry))])),
  /** By level of detail. */
  people: (): Flat[] => ([0, 1, 2, 3] as Detail[]).map((d) => flatten(sculpt(d))),
  leaves: paintLeafPixels,
};

export type Recipes = typeof RECIPES;
export type Name = keyof Recipes;
