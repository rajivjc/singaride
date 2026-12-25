import type { TimeOfDay } from '../../look/evening.ts';

/** What may come between the start and the end of a piece. Each part leads into any other. */
const MIDDLES = [
  ['a', 'b', 'a', 'c'],
  ['a', 'b', 'c', 'a'],
  ['a', 'c', 'b', 'a'],
  ['a', 'c', 'a', 'b'],
] as const;
const ORDER: readonly TimeOfDay[] = ['morning', 'dusk', 'night'];

export type Part = 'start' | 'a' | 'b' | 'c' | 'end';
export interface Step { file: `${TimeOfDay}-${Part}`; piece: TimeOfDay; part: Part; /** Seconds of quiet before it. */ rest: number }

/** Seconds with only the city between two pieces, so that the music stays welcome on a long ride. */
export const REST = [18, 40] as const;

/**
 * What to play, one part after another, for ever. It begins with the piece for this time of day
 * and comes back to it every second time, never twice in the same shape.
 */
export function* playlist(time: TimeOfDay, random: () => number = Math.random): Generator<Step, never> {
  const others = ORDER.filter((t) => t !== time);
  let before = -1;
  for (let n = 0; ; n++) {
    const piece = n % 2 === 0 ? time : others[((n - 1) / 2) % others.length]!;
    let shape = Math.floor(random() * (MIDDLES.length - (before < 0 ? 0 : 1)));
    if (before >= 0 && shape >= before) shape++;
    before = shape;
    const parts: Part[] = ['start', ...MIDDLES[shape]!, 'end'];
    for (const part of parts) {
      const rest = part === 'start' && n > 0 ? REST[0] + random() * (REST[1] - REST[0]) : 0;
      yield { file: `${piece}-${part}`, piece, part, rest };
    }
  }
}
