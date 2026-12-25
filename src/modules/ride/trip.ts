import type { Rider } from '../../core/module.ts';

/** World metres, as x and z in turn. */
export type Line = number[];

export interface Stretch {
  /** A jump on the map starts a new line. */
  lines: Line[];
  metres: number;
  /** Time spent riding. Standing still doesn't count. */
  seconds: number;
}

export interface Mark {
  line: number;
  /** Numbers in that line before the mark. */
  at: number;
  metres: number;
  seconds: number;
}

/** Metres a second. Slower than this, the rider stands still. */
export const MOVING = 0.5;
/** Metres between the points that are kept. */
const APART = 5;
/** Metres in one frame. Nobody rides that fast, so it was a jump. */
const JUMP = 4;

const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Where the rider has been on this visit, how far, and for how long. */
export class Trip {
  metres = 0;
  seconds = 0;
  private lines: Line[] = [];
  private last: { x: number; z: number } | null = null;

  /** The rider was put somewhere else. */
  jump(): void {
    this.last = null;
  }

  /** Once a frame, while the rider has the bike. */
  update(dt: number, { position: { x, z }, speed }: Readonly<Pick<Rider, 'position' | 'speed'>>): void {
    if (dt <= 0) return;
    const moved = this.last ? Math.hypot(x - this.last.x, z - this.last.z) : Infinity;
    if (moved > JUMP) {
      this.closeLine();
      this.lines.push([x, z]);
      this.last = { x, z };
      return;
    }
    if (Math.abs(speed) < MOVING) return;
    this.metres += moved;
    this.seconds += dt;
    this.last = { x, z };
    const line = this.lines.at(-1)!;
    if (Math.hypot(x - line.at(-2)!, z - line.at(-1)!) >= APART) line.push(x, z);
  }

  /** A line that never got anywhere is not worth keeping, but its place in the list is, for the marks. */
  private closeLine(): void {
    const line = this.lines.at(-1);
    if (line && line.length === 2) line.length = 0;
  }

  mark(): Mark {
    const line = Math.max(0, this.lines.length - 1);
    return { line, at: this.lines[line]?.length ?? 0, metres: this.metres, seconds: this.seconds };
  }

  since(mark: Mark): Stretch {
    const lines = this.lines.slice(mark.line).map((line, i) => (i === 0 ? line.slice(Math.max(0, mark.at - 2)) : [...line]));
    // As far as the rider is now, not only to the last point kept.
    const end = lines.at(-1);
    if (this.last && end?.length && (end.at(-2) !== this.last.x || end.at(-1) !== this.last.z)) end.push(this.last.x, this.last.z);
    return { lines: lines.filter((line) => line.length >= 4), metres: this.metres - mark.metres, seconds: this.seconds - mark.seconds };
  }

  /** For getting back to a ride that the browser has cut short. */
  save(): unknown {
    return { metres: Math.round(this.metres), seconds: Math.round(this.seconds), lines: this.lines.map((line) => line.map(Math.round)) };
  }

  /** Returns false if that can't be used. */
  restore(saved: unknown): boolean {
    const { metres, seconds, lines } = (saved ?? {}) as Partial<Record<'metres' | 'seconds' | 'lines', unknown>>;
    if (!isNumber(metres) || !isNumber(seconds) || !Array.isArray(lines)) return false;
    if (!lines.every((line) => Array.isArray(line) && line.length % 2 === 0 && line.every(isNumber))) return false;
    Object.assign(this, { metres, seconds, lines, last: null });
    return true;
  }
}

/** Everyone's: marks from here stay good for the whole visit. */
export const trip = new Trip();
