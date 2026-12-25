import { browserStorage } from '../stories/found.ts';

type Store = Pick<Storage, 'getItem' | 'setItem'>;

export interface Kept<T> {
  /** Reads it again each time, because another tab may have written since. */
  get(): T;
  set(value: T): void;
}

/**
 * Something the app remembers on this device, from one visit to the next. Nothing is sent anywhere.
 * `check` returns what can be used of a stored value, or null. Where the browser keeps nothing, it lasts for this visit.
 */
export function kept<T>(key: string, version: number, fallback: T, check: (value: unknown) => T | null, store: Store | null = browserStorage()): Kept<T> {
  let here = fallback;
  /** Set once storing has failed, so that what is stored is out of date. */
  let alone = store === null;
  return {
    get() {
      if (alone) return here;
      try {
        const { v, value } = JSON.parse(store!.getItem(key) ?? '{}') as { v?: number; value?: unknown };
        return (v === version ? check(value) : null) ?? here;
      } catch {
        return here;
      }
    },
    set(value) {
      here = value;
      try {
        store?.setItem(key, JSON.stringify({ v: version, value }));
      } catch {
        alone = true;
      }
    },
  };
}
