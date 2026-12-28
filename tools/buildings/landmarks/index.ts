/**
 * Finds every landmark. Each file in this folder, apart from this one and kit.ts,
 * is one landmark or one district, and nothing else has to list it.
 */
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import type { Block, Correction } from '../city.ts';
import type { FrontStyle } from '../fronts.ts';
import type { Site } from '../generic.ts';
import { surveyCorrections, surveyedFront } from '../surveys.ts';

/** Something modelled by hand. */
export interface Model {
  name: string;
  /** The tile it belongs to. Its model uses this tile's metres: x east, z south. */
  tile: string;
  build(site: Site): void;
  /** Nothing drawn here stops the bike by itself, only the blockers that the model adds. For what stands under a bridge or a jetty. */
  under?: true;
}

/** What a file in this folder exports as its default. */
export interface Landmark {
  models?: Model[];
  /** Changes to mapped buildings, by the first eight characters of their id. */
  corrections?: Record<string, Correction>;
  /**
   * Draws a mapped building in place of the usual builder. Return false to leave it
   * alone. The outline still stops the bike, so draw walls where the outline is, or
   * return 'open' to let only what was drawn stop it, as with arches and covered walks.
   */
  draw?(block: Block, site: Site): boolean | 'open';
  /** Changes the upper floors of the shophouses in a district. See fronts.ts. */
  front?: FrontStyle;
}

const files = (await readdir(import.meta.dirname)).filter((f) => f.endsWith('.ts') && f !== 'index.ts' && f !== 'kit.ts').sort();
const landmarks = await Promise.all(files.map(async (file) => ({ file, ...((await import(`./${file}`)) as { default: Landmark }).default })));

export const MODELS: Model[] = landmarks.flatMap(({ models }) => models ?? []);
export const DRAWERS = landmarks.flatMap(({ draw }) => (draw ? [draw] : []));
export const FRONTS = [surveyedFront, ...landmarks.flatMap(({ front }) => (front ? [front] : []))];

/** Everything in corrections.json, the landmark files and the street surveys together. */
export async function allCorrections(): Promise<Record<string, Correction>> {
  const all = JSON.parse(await readFile(join(import.meta.dirname, '../corrections.json'), 'utf8')) as Record<string, Correction>;
  const from = new Map(Object.keys(all).map((id) => [id, 'corrections.json']));
  const found = landmarks.flatMap(({ file, corrections }) => Object.entries(corrections ?? {}).map(([id, correction]) => ({ id, file, correction })));
  for (const { id, file, correction } of [...found, ...surveyCorrections()]) {
    if (from.has(id)) throw new Error(`Building ${id} is corrected in both ${from.get(id)} and ${file}. Keep one.`);
    from.set(id, file);
    all[id] = correction;
  }
  return all;
}
