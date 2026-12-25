import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { expect, test } from 'vitest';

const HEIGHTS = 'data/heights';
const MAP = 'data/map/buildings';
interface Entry { height: number; floors: number; source: string; confidence: string }
const read = <T>(path: string): T => JSON.parse(readFileSync(path, 'utf8')) as T;
const tiles = readdirSync(HEIGHTS).filter((f) => /^\d+_\d+\.json$/.test(f));

test('every entry has a sensible height, a source and a confidence', () => {
  expect(tiles.length).toBeGreaterThan(100);
  const wrong = tiles.flatMap((tile) => Object.entries(read<Record<string, Entry>>(`${HEIGHTS}/${tile}`)).filter(([id, e]) =>
    !/^[0-9a-f]{8}$/.test(id) || !(e.height >= 2.5 && e.height < 300) || !Number.isInteger(e.floors) || e.floors < 1
    || e.height / e.floors < 2.4 || !['looked-up', 'hdb', 'map-floors', 'satellite', 'plans'].includes(e.source)
    || !['high', 'medium', 'low'].includes(e.confidence)).map(([id, e]) => `${tile} ${id} ${JSON.stringify(e)}`));
  expect(wrong).toEqual([]);
});

test('entries belong to buildings in the same tile of the map', () => {
  const lost = tiles.filter((tile) => existsSync(`${MAP}/${tile}`)).flatMap((tile) => {
    const ids = new Set(read<{ id: string }[]>(`${MAP}/${tile}`).map((f) => f.id.slice(0, 8)));
    return Object.keys(read<Record<string, Entry>>(`${HEIGHTS}/${tile}`)).filter((id) => !ids.has(id));
  });
  // The map leaves out a few that lie underground or were changed by hand.
  expect(lost.length).toBeLessThan(10);
});
