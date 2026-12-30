import { browserStorage } from '../stories/found.ts';

const FOUND = 'spot-found';
const HUNT = 'spot-hunt';

/** What goes on, for a page that the phone ends and starts again. */
export interface Going {
  /** One of ours by its number, or a friend's by its code. */
  id: number | string;
  /** The friend's picture, because making it again would show where it is. */
  url?: string;
  hints: number;
  seconds: number;
  metres: number;
}

/** Storage can be full, broken or switched off. The search works without it. */
export function readFound(ids: readonly number[]): Set<number> {
  try {
    const kept: unknown = JSON.parse(browserStorage()?.getItem(FOUND) ?? '[]');
    return new Set(Array.isArray(kept) ? ids.filter((id) => kept.includes(id)) : []);
  } catch {
    return new Set();
  }
}
export function keepFound(found: ReadonlySet<number>): void {
  try {
    browserStorage()?.setItem(FOUND, JSON.stringify([...found]));
  } catch {}
}

export function readGoing(): Going | null {
  try {
    const it = JSON.parse(sessionStorage.getItem(HUNT) ?? 'null') as Going | null;
    return it && ['number', 'string'].includes(typeof it.id) && [it.hints, it.seconds, it.metres].every(Number.isFinite) ? it : null;
  } catch {
    return null;
  }
}
export function keepGoing(going: Going | null): void {
  try {
    if (going) sessionStorage.setItem(HUNT, JSON.stringify(going));
    else sessionStorage.removeItem(HUNT);
  } catch {}
}
