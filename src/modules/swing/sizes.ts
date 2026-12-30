import { browserStorage } from '../stories/found.ts';

/** How many there are, for the Play window, which opens before the otter's files are loaded. */
export const RUNS_IN_ALL = 14;
export const PUPS_IN_ALL = 10;

/** How many are kept in the browser under a name. */
export function countOf(key: 'swing-runs' | 'swing-pups'): number {
  try {
    const words = browserStorage()?.getItem(key);
    // The pups are kept as their names, with spaces between them.
    if (key === 'swing-pups') return words ? words.split(' ').length : 0;
    const kept: unknown = JSON.parse(words ?? '{}');
    return kept && typeof kept === 'object' ? Object.keys(kept).length : 0;
  } catch {
    return 0;
  }
}
