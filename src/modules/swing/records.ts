import type { Records } from './missions.ts';
import { medalFor, RUNS } from './runs.ts';
import { STARS } from './towels.ts';
import { packTrail, readTrail, type Trail } from './trail.ts';

/** Reads and keeps small things in this browser. Both fail where it is set to block that. */
export const kept = {
  get(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key: string, value: string): void {
    try {
      localStorage.setItem(key, value);
    } catch {
      // Then it only counts until the page is closed.
    }
  },
};

const KEY = 'swing-runs';

export function readRecords(): Records {
  const records: Records = {};
  try {
    const saved = JSON.parse(kept.get(KEY) ?? '{}') as Record<string, unknown> | null;
    for (const { id } of RUNS) {
      const value = saved?.[id];
      if (typeof value === 'number' && value >= 0) records[id] = value;
    }
  } catch {
    // Someone else's words under this name.
  }
  return records;
}
export const keepRecords = (records: Records): void => kept.set(KEY, JSON.stringify(records));

/** The way of the best round, to fly against. */
export const readWay = (id: string): Trail | null => readTrail(kept.get(`swing-way-${id}`));
export const keepWay = (id: string, trail: Trail): void => kept.set(`swing-way-${id}`, packTrail(trail));

/** All stars so far. */
export function starsIn(records: Records): number {
  let stars = 0;
  for (const run of RUNS) {
    const value = records[run.id];
    const medal = value === undefined ? null : medalFor(run, value);
    if (medal) stars += STARS[medal];
  }
  return stars;
}
