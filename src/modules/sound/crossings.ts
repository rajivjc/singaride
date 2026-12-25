import { walkLight } from '../street/catalogue.ts';
import { CROSSING_REACH, type Around, type Crossing } from './places.ts';
import type { Player } from './player.ts';

/** Beeps are booked this far ahead, so that a slow frame can't make them stumble. */
const AHEAD = 0.25;
/** Seconds between beeps for each state of the green man. */
export const BEAT = { wait: 1.1, walk: 0.2, hurry: 0.125 } as const;
const MOST = 2;

/** Only some crossings in Singapore make a sound. The same ones do every time. */
export const beeps = (c: Pick<Crossing, 'start'>): boolean => Math.floor(c.start * 9973) % 2 === 0;

/** The beeping of a pedestrian crossing: slow while the man is red, quick when he is green. */
export class Crossings {
  /** Audio time up to which each pole has been booked. */
  private readonly booked = new Map<string, number>();

  /** `clock` is the time the signals go by. */
  update(around: Around, clock: number, player: Player): void {
    const now = player.context.currentTime;
    const near = around.crossings.filter(beeps).slice(0, MOST);
    const names = new Set<string>();
    for (const c of near) {
      const name = `${c.x},${c.z}`;
      names.add(name);
      let next = this.booked.get(name) ?? now + 0.02;
      if (next < now) next = now + 0.02;
      while (next < now + AHEAD) {
        const light = walkLight(c.start, c.street, clock + next - now);
        player.call(light === 'wait' ? 'crossing-wait' : 'crossing-walk', { x: c.x, y: c.y + 1.1, z: c.z }, {
          away: c.away, reach: CROSSING_REACH, when: next, level: light === 'wait' ? 0.05 : 0.11,
        });
        next += BEAT[light];
      }
      this.booked.set(name, next);
    }
    for (const name of this.booked.keys()) if (!names.has(name)) this.booked.delete(name);
  }
}
