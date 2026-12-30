import { browserStorage } from '../stories/found.ts';

/** How many there are, for the Play window, which opens before the otter's files are loaded. */
export const RUNS_IN_ALL = 13;
export const PUPS_IN_ALL = 10;

/** How many are kept in the browser under a name. */
export function countOf(key: 'swing-runs' | 'swing-pups'): number {
  try {
    const kept: unknown = JSON.parse(browserStorage()?.getItem(key) ?? '{}');
    return kept && typeof kept === 'object' ? Object.keys(kept).length : 0;
  } catch {
    return 0;
  }
}
