import { STORIES } from './list.ts';

const KEY = 'stories-found';

/** Which stories this person has found, kept in the browser from one ride to the next. */
export class Found {
  private readonly ids: Set<string>;
  private readonly storage: Pick<Storage, 'getItem' | 'setItem'> | null;

  constructor(storage: Pick<Storage, 'getItem' | 'setItem'> | null) {
    this.storage = storage;
    this.ids = new Set(Found.read(storage));
  }

  private static read(storage: Pick<Storage, 'getItem'> | null): string[] {
    try {
      const kept: unknown = JSON.parse(storage?.getItem(KEY) ?? '[]');
      // A story may have been taken out since the last ride.
      return Array.isArray(kept) ? STORIES.map((s) => s.id).filter((id) => kept.includes(id)) : [];
    } catch {
      return [];
    }
  }

  get count(): number {
    return this.ids.size;
  }

  has(id: string): boolean {
    return this.ids.has(id);
  }

  add(id: string): void {
    this.ids.add(id);
    // Storage can be full or switched off. The ride works without it.
    try {
      this.storage?.setItem(KEY, JSON.stringify([...this.ids]));
    } catch {}
  }
}

/** Reading `localStorage` can itself fail, where the browser is set to block it. */
export function browserStorage(): Storage | null {
  try {
    return localStorage;
  } catch {
    return null;
  }
}
