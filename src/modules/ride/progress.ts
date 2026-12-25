import { resume } from '../../core/resume.ts';
import { kept } from './keep.ts';
import { trip, type Mark, type Stretch } from './trip.ts';

/** All rides on this device together. */
export interface Totals {
  metres: number;
  seconds: number;
}

const isAmount = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;
export function checkTotals(value: unknown): Totals | null {
  const { metres, seconds } = (value ?? {}) as Partial<Totals>;
  return isAmount(metres) && isAmount(seconds) ? { metres, seconds } : null;
}

const totals = kept<Totals>('ride-totals', 1, { metres: 0, seconds: 0 }, checkTotals);
const KEY = 'ride-now';
/** Seconds between notes. A phone may end the page without a word. */
const EVERY = 15;

interface Now {
  trip: unknown;
  mark: Mark;
  startedAt: number;
}

/** This tab's own store, so that two tabs are two rides. */
function tabStore(): Storage | null {
  try {
    return sessionStorage;
  } catch {
    return null;
  }
}

/** The ride that is going on, from the start of the visit or since the rider began a new one. */
class Ride {
  private mark: Mark = trip.mark();
  startedAt = Date.now();
  private added: Totals = { metres: 0, seconds: 0 };
  private wait = EVERY;

  constructor() {
    // Only when the page comes back to a ride that was cut short.
    if (resume.from) this.restore();
    this.added = { metres: trip.metres, seconds: trip.seconds };
    addEventListener('pagehide', () => this.save());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.save();
    });
  }

  get sofar(): Stretch {
    return trip.since(this.mark);
  }

  get metres(): number {
    return trip.metres - this.mark.metres;
  }

  get lifetime(): Totals {
    this.save();
    return totals.get();
  }

  begin(): void {
    this.mark = trip.mark();
    this.startedAt = Date.now();
    this.save(true);
  }

  forgetAll(): void {
    this.added = { metres: trip.metres, seconds: trip.seconds };
    totals.set({ metres: 0, seconds: 0 });
  }

  update(dt: number): void {
    this.wait -= dt;
    if (this.wait <= 0) this.save();
  }

  private save(always = false): void {
    this.wait = EVERY;
    const [metres, seconds] = [trip.metres - this.added.metres, trip.seconds - this.added.seconds];
    if (metres <= 0 && !always) return;
    if (metres > 0) {
      // Adds only what is new, because another tab may have added its own.
      const before = totals.get();
      totals.set({ metres: before.metres + metres, seconds: before.seconds + seconds });
      this.added = { metres: trip.metres, seconds: trip.seconds };
    }
    try {
      tabStore()?.setItem(KEY, JSON.stringify({ trip: trip.save(), mark: this.mark, startedAt: this.startedAt } satisfies Now));
    } catch {}
  }

  private restore(): void {
    try {
      const { trip: saved, mark, startedAt } = JSON.parse(tabStore()?.getItem(KEY) ?? '{}') as Partial<Now>;
      if (!mark || ![mark.line, mark.at, mark.metres, mark.seconds, startedAt].every(isAmount) || !trip.restore(saved)) return;
      this.mark = mark;
      this.startedAt = startedAt!;
    } catch {}
  }
}

export const ride = new Ride();
