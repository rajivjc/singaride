/**
 * Reads and checks the buildings written down in surveys/, one file for each street.
 * survey-format.ts says how to write one down, and survey-walls.ts draws them.
 */
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import type { Correction } from './city.ts';
import type { FrontStyle } from './fronts.ts';
import type { Building, Design, Floor, Known, Street } from './survey-format.ts';

const FOLDER = join(import.meta.dirname, 'surveys');
const KNOWN: Known[] = ['photo', 'text', 'guess'];
const UPPER = ['holes', 'strip', 'glass', 'louvres', 'openings', 'balconies', 'blank'];
const GROUND = ['shops', 'lobby', 'arcade', 'columns', 'shutters', 'openings', 'blank'];

/** Everything in a survey that corrections.json doesn't have. */
type Drawn = Pick<Building, 'design' | 'sides' | 'top' | 'edge' | 'podium'>;

/** What is wrong with an entry, in words. */
export function faults(id: string, building: Building): string[] {
  const found: string[] = [];
  const say = (text: string): void => void found.push(`${id}: ${text}`);
  if (!/^[0-9a-f]{8}$/.test(id)) say('the id must be the first eight characters');
  if (!building.front) say('`front` is missing: say what it looks like');
  for (const [fact, how] of Object.entries(building.known ?? {})) if (!KNOWN.includes(how)) say(`known.${fact} is "${how}"`);
  if (building.tower) {
    const { from, back } = building.tower;
    if (!(from > 2)) say(`tower.from is ${from}`);
    if (![typeof back === 'object' ? Object.values(back ?? {}) : back].flat().some((by) => by > 0)) say('tower.back needs at least one number above 0');
  }
  const colours = (value: unknown, path: string): void => {
    if (Array.isArray(value)) value.forEach((v, i) => colours(v, `${path}[${i}]`));
    else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) colours(v, `${path}.${k}`);
    else if (typeof value === 'string' && value.startsWith('#') && !/^#[0-9a-f]{6}$/i.test(value)) say(`${path} is "${value}", not #rrggbb`);
  };
  colours({ ...building, sources: [] }, '');
  const floors = (list: Floor[] | undefined, where: string): void => list?.forEach((floor, i) => {
    if (!(floor.height >= 0.3 && floor.height < 40)) say(`${where} floor ${i} has height ${floor.height}`);
    if (!(i ? UPPER : [...GROUND, ...UPPER]).includes(floor.kind)) say(`${where} floor ${i} is "${floor.kind}", which an ${i ? 'upper' : 'ground'} floor can't be`);
  });
  building.design?.forEach((design, i) => {
    if (!design.floors && !design.sections) say(`design ${i} has neither floors nor sections`);
    floors(design.floors, `design ${i}`);
    design.sections?.forEach((section, k) => {
      if (typeof section.wide === 'string' && !/^\d+\/\d+$/.test(section.wide)) say(`design ${i} section ${k} is "${section.wide}" wide`);
      if (!section.floors && !design.floors) say(`design ${i} section ${k} has no floors`);
      floors(section.floors, `design ${i} section ${k}`);
    });
  });
  return found;
}

const kinds = await readKinds();

/** Kinds of building that streets share, when there are any. */
async function readKinds(): Promise<Record<string, Partial<Building>>> {
  if (!(await readdir(import.meta.dirname)).includes('types.ts')) return {};
  const path = './types.ts';
  return ((await import(path)) as { TYPES: Record<string, Partial<Building>> }).TYPES;
}

/** Every surveyed building by its id, with what its kind says filled in. */
export const SURVEYED = new Map<string, Building & { file: string }>();
const problems: string[] = [];
for (const file of (await readdir(FOLDER)).filter((f) => f.endsWith('.json')).sort()) {
  const { buildings } = JSON.parse(await readFile(join(FOLDER, file), 'utf8')) as Street;
  for (const [id, entry] of Object.entries(buildings)) {
    const other = SURVEYED.get(id);
    if (other) problems.push(`${id}: in both ${other.file} and ${file}`);
    if (entry.like && !kinds[entry.like]) problems.push(`${id}: there is no kind "${entry.like}" in types.ts`);
    problems.push(...faults(id, entry).map((text) => `${file} ${text}`));
    SURVEYED.set(id, { ...kinds[entry.like ?? ''], ...entry, file });
  }
}
if (problems.length) throw new Error(`The street surveys have mistakes:\n${problems.join('\n')}`);

const everyFloor = (design: Design[] = []): Floor[] => design.flatMap((d) => [...(d.floors ?? []), ...(d.sections ?? []).flatMap((s) => s.floors ?? [])]);
const first = <T>(design: Design[] | undefined, get: (d: Design) => T | undefined): T | undefined =>
  design?.flatMap((d) => [d, ...((d.sections ?? []) as Design[])]).map(get).find((v) => v !== undefined);

/** The part of an entry that works like corrections.json. */
function correction(entry: Building & { file: string }): Correction | null {
  const { base, height, floors, wallColour, roofColour, class: kind, roofShape, hide, ignoreParts, podium, tower, design } = entry;
  const colour = first(design, (d) => d.wall);
  // Wooden shutters upstairs are for shophouses, which have a builder of their own.
  const shuttered = everyFloor(design).some((f) => f.shutters);
  const look = { ...(design && !shuttered ? { kind: 'block' as const } : {}), ...(colour ? { colour } : {}), ...entry.look };
  const all = { base, height, floors, wallColour, roofColour, class: kind, roofShape, hide, ignoreParts, podium, tower, ...(Object.keys(look).length ? { look } : {}) };
  const said = Object.entries(all).filter(([, value]) => value !== undefined);
  return said.length ? (Object.fromEntries(said) as Correction) : null;
}

export const surveyCorrections = (): { id: string; file: string; correction: Correction }[] =>
  [...SURVEYED].flatMap(([id, entry]) => { const c = correction(entry); return c ? [{ id, file: `surveys/${entry.file}`, correction: c }] : []; });

/** The entry for a building or for the part of one, whichever says how it looks. */
export function surveyOf(feature: { id: string }, owner: { id: string }): (Drawn & { id: string }) | null {
  for (const { id } of [feature, owner]) {
    const entry = SURVEYED.get(id.slice(0, 8));
    if (entry) return { ...entry, id: id.slice(0, 8) };
  }
  return null;
}

const hex = (colour: string): number => parseInt(colour.slice(1), 16);
/** Paints the upper floors of shophouses as their entries say. */
export const surveyedFront: FrontStyle = (block, front) => {
  const design = surveyOf(block.feature, block.owner)?.design;
  if (!design) return undefined;
  const [wall, trim, shutter] = [first(design, (d) => d.wall), first(design, (d) => d.trim), everyFloor(design).find((f) => f.shutters)?.shutters];
  // A ledge under the first floor's windows is the row of tiles over the five-foot way.
  const under = everyFloor(design).find((f) => f.shutters)?.ledge;
  // A front with arches has mouldings there instead.
  const arched = design[0]?.floors?.[0]?.kind === 'arcade';
  const tiles = under?.at === 'sill' ? under.colour : undefined;
  return { ...front, ...(wall ? { body: hex(wall) } : {}), ...(trim ? { trim: hex(trim) } : {}), ...(shutter ? { shutter: hex(shutter) } : {}), ...(tiles ? { tiles: hex(tiles) } : arched ? { tiles: null } : {}) };
};

const met = new Set<string>();
export const meet = (id: string): boolean => { const before = met.has(id); met.add(id); return before; };
/** Entries that the builder never came across. A mistyped id is the usual reason. */
export const unmet = (): string[] => [...SURVEYED].filter(([id, { hide }]) => !met.has(id) && !hide).map(([id, { file, name }]) => `${id} ${name ?? ''} (${file})`);
