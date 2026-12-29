import type { SwingPhysics } from './physics.ts';

/** What an otter is doing at one moment of its way. */
export type Doing = SwingPhysics['mode'] | 'glide';
export interface Step { x: number; y: number; z: number; doing: Doing }
/** Where it was at every full second of a mission, from the start. */
export type Trail = readonly Step[];

/** Its place in here is what it is called in a link, so nothing ever moves. */
const DOINGS: readonly Doing[] = ['ground', 'air', 'rope', 'wall', 'swim', 'glide'];
const SIGNS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const VERSION = '1';
/** Seconds. No mission takes longer. */
const LONGEST = 600;
/** Metres in one second. Whatever is faster was never swung. */
const FASTEST = 150;

/** Short enough for a link: whole metres, each second as the way from the one before. */
export function packTrail(trail: Trail): string {
  let text = VERSION;
  const was = { x: 0, y: 0, z: 0 };
  for (const step of trail) {
    text += SIGNS[DOINGS.indexOf(step.doing)];
    for (const axis of ['x', 'y', 'z'] as const) {
      const now = Math.round(step[axis]);
      const by = now - was[axis];
      was[axis] = now;
      let n = by < 0 ? -by * 2 - 1 : by * 2;
      for (; n >= 32; n = Math.floor(n / 32)) text += SIGNS[32 + (n % 32)];
      text += SIGNS[n];
    }
  }
  return text;
}

/** Null if it is anything else. Links come from strangers. */
export function readTrail(text: string | null): Trail | null {
  if (!text?.startsWith(VERSION)) return null;
  const trail: Step[] = [];
  let at = 1;
  const at3 = [0, 0, 0];
  while (at < text.length) {
    const doing = DOINGS[SIGNS.indexOf(text[at++]!)];
    if (!doing || trail.length > LONGEST) return null;
    for (let axis = 0; axis < 3; axis++) {
      let n = 0;
      for (let unit = 1; ; unit *= 32) {
        const sign = at < text.length ? SIGNS.indexOf(text[at++]!) : -1;
        if (sign < 0 || unit > 32 ** 4) return null;
        n += (sign % 32) * unit;
        if (sign < 32) break;
      }
      at3[axis]! += n % 2 ? -(n + 1) / 2 : n / 2;
    }
    const [x, y, z] = at3 as [number, number, number];
    const last = trail.at(-1);
    if (last && Math.hypot(x - last.x, y - last.y, z - last.z) > FASTEST) return null;
    trail.push({ x, y, z, doing });
  }
  return trail.length > 1 ? trail : null;
}

/** Writes down a mission while it goes. */
export class Recorder {
  private steps: Step[] = [];

  get trail(): Trail {
    return this.steps;
  }

  clear(): void {
    this.steps = [];
  }

  /** Each frame. `time` is how long the mission has gone on. */
  update(time: number, { position: { x, y, z }, mode, gliding }: Pick<SwingPhysics, 'position' | 'mode' | 'gliding'>): void {
    if (time < this.steps.length || this.steps.length > LONGEST) return;
    this.steps.push({ x, y, z, doing: gliding ? 'glide' : mode });
  }
}
