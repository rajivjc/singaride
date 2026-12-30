import type { Blocker } from '../../core/module.ts';

export interface Limits {
  /** Metres free between somebody and what they pass, for it to be close, and for it to be behind them. */
  near: number;
  clear: number;
  /** Metres a second. Slower than this takes no courage. */
  fast: number;
}
/** Seconds without a touch, after the closest moment, until it counts. */
const SAFE = 0.3;
/** Seconds after a touch in which nothing begins, and after one that counted. */
const SPOILT = 1;
const AGAIN = 5;

/** Tells a near miss from a hit: it only counts once whatever it was is behind, and nothing was touched on the way. */
export class NearMiss {
  private since: number | null = null;
  private wait = 0;
  /** Touched something, and not away from it yet. */
  private spoilt = false;
  private readonly limits: Limits;

  constructor(limits: Limits) {
    this.limits = limits;
  }

  /** `gap` is what is free to the nearest thing, in metres, or Infinity. True at the moment that one counts. */
  update(dt: number, gap: number, speed: number, touches: boolean): boolean {
    const { near, clear, fast } = this.limits;
    this.wait -= dt;
    if (touches) {
      this.since = null;
      this.spoilt = true;
      this.wait = Math.max(this.wait, SPOILT);
      return false;
    }
    if (this.spoilt) {
      // However long one slides along it after a touch, that is no near miss.
      if (gap > clear) this.spoilt = false;
      return false;
    }
    if (speed < fast) this.since = null;
    else if (gap < near && this.wait <= 0) this.since = 0;
    else if (this.since !== null) {
      this.since += dt;
      if (gap > clear && this.since >= SAFE) {
        this.since = null;
        this.wait = AGAIN;
        return true;
      }
    }
    return false;
  }

  /** Somewhere else, or somebody else. */
  forget(): void {
    this.since = null;
    this.wait = SPOILT;
  }
}

/** Metres from a point to the nearest wall, building or vehicle that reaches from the knees up. Posts and trees are too thin to count. */
export function gapTo(blockers: Iterable<Blocker>, x: number, y: number, z: number): number {
  let least = Infinity;
  const side = (ax: number, az: number, bx: number, bz: number): void => {
    const [ex, ez] = [bx - ax, bz - az];
    const t = Math.min(1, Math.max(0, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1)));
    least = Math.min(least, Math.hypot(x - ax - ex * t, z - az - ez * t));
  };
  for (const b of blockers) {
    // Kerbs and railings that one looks over are no walls.
    if (b.kind === 'circle' || b.bottom > y + 1 || b.top < y + 1.35) continue;
    if (b.kind === 'wall') side(b.ax, b.az, b.bx, b.bz);
    else for (let i = 0, j = b.points.length - 2; i < b.points.length; j = i, i += 2) side(b.points[j]!, b.points[j + 1]!, b.points[i]!, b.points[i + 1]!);
  }
  return least;
}
