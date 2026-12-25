/**
 * Whether the rider's view keeps still while the bike rocks and shakes, for
 * people who feel sick from it. On from the start for those who ask their
 * device for less movement. It can be read as soon as this file is imported.
 */
const STORE = 'steady-view';

function remembered(): boolean | null {
  // Storage can be switched off in the browser. The ride works without it.
  try {
    const stored = localStorage.getItem(STORE);
    return stored === null ? null : stored === '1';
  } catch {
    return null;
  }
}

let on: boolean | null = null;
const listeners = new Set<(on: boolean) => void>();

export const steadyView = {
  get on(): boolean {
    on ??= remembered() ?? matchMedia('(prefers-reduced-motion: reduce)').matches;
    return on;
  },
  set on(value: boolean) {
    if (value === steadyView.on) return;
    on = value;
    try {
      localStorage.setItem(STORE, value ? '1' : '0');
    } catch {}
    for (const fn of listeners) fn(value);
  },
  /** Calls back whenever it is switched. Call the result to stop. */
  onChange(fn: (on: boolean) => void): () => void {
    listeners.add(fn);
    return () => void listeners.delete(fn);
  },
};
