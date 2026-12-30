import { browserStorage } from '../stories/found.ts';

const KEY = 'fireworks-seen';

/** How often the bay has been lit in this browser. */
export const timesLit = (): number => Number(browserStorage()?.getItem(KEY)) || 0;
export function keepLit(): void {
  try {
    browserStorage()?.setItem(KEY, String(timesLit() + 1));
  } catch {
    // Then it only counts until the page is closed.
  }
}
