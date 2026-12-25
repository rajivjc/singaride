import { kept, type Kept } from '../ride/keep.ts';
import type { District } from '../stories/list.ts';
import { PAGE_IDS, STAMPS, stampsOn, type StampPlace } from './places.ts';

/** When each stamp was given, in milliseconds since 1970. */
type Stamped = Record<string, number>;

export function checkStamps(value: unknown): Stamped | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  // Those that this version doesn't know are kept too, for when it is older than the last one.
  return Object.fromEntries(Object.entries(value).filter(([, at]) => typeof at === 'number' && Number.isFinite(at)));
}

export class Passport {
  private readonly store: Kept<Stamped>;

  constructor(store: Kept<Stamped> = kept('ride-passport', 1, {}, checkStamps)) {
    this.store = store;
  }

  /** When this place was stamped, or null. */
  at(id: string): number | null {
    return this.store.get()[id] ?? null;
  }

  get count(): number {
    const stamped = this.store.get();
    return STAMPS.filter(({ id }) => id in stamped).length;
  }

  countOn(page: District): number {
    const stamped = this.store.get();
    return stampsOn(page).filter(({ id }) => id in stamped).length;
  }

  hasBadge(page: District): boolean {
    return this.countOn(page) === stampsOn(page).length;
  }

  get badges(): number {
    return PAGE_IDS.filter((page) => this.hasBadge(page)).length;
  }

  /** In the order they were given. */
  since(from: number): StampPlace[] {
    const stamped = this.store.get();
    return STAMPS.filter(({ id }) => (stamped[id] ?? -1) >= from).sort((a, b) => stamped[a.id]! - stamped[b.id]!);
  }

  /** Stamps the places close to the rider that have no stamp yet, and returns them. */
  pass(x: number, z: number, now = Date.now()): StampPlace[] {
    const near = STAMPS.filter((s) => Math.hypot(s.x - x, s.z - z) < s.reach);
    if (near.length === 0) return near;
    const stamped = this.store.get();
    const fresh = near.filter(({ id }) => !(id in stamped));
    if (fresh.length) this.store.set({ ...stamped, ...Object.fromEntries(fresh.map(({ id }) => [id, now])) });
    return fresh;
  }

  clear(): void {
    this.store.set({});
  }
}

const COMPASS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];

/** Such as "350 m to the north-east". */
export function wayTo(from: { x: number; z: number }, to: { x: number; z: number }): string {
  const [dx, dz] = [to.x - from.x, to.z - from.z];
  const metres = Math.hypot(dx, dz);
  const eighth = Math.round((Math.atan2(dx, -dz) / Math.PI) * 4 + 8) % 8;
  return `${metres < 950 ? `${Math.max(1, Math.round(metres / 50)) * 50} m` : `${(metres / 1000).toFixed(1)} km`} to the ${COMPASS[eighth]}`;
}
