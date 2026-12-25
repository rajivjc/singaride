import type { Spot } from './places.ts';
import type { Player } from './player.ts';

const REACH = 130;

/** `strokes` grows steadily, and the paddles enter the water at every whole number. */
export interface Paddled extends Spot { kind: string; strokes: number }

/** The drummer in each dragon boat near the rider, who beats as the paddles go in. */
export class Drums {
  private readonly last = new WeakMap<Paddled, number>();

  update(ear: Spot, boats: readonly Paddled[], player: Pick<Player, 'call'>): void {
    for (const b of boats) {
      if (b.kind !== 'dragon') continue;
      const stroke = Math.floor(b.strokes);
      const last = this.last.get(b);
      this.last.set(b, stroke);
      if (last === undefined || stroke <= last) continue;
      const away = Math.hypot(b.x - ear.x, b.y - ear.y, b.z - ear.z);
      player.call(stroke % 2 ? 'drum-1' : 'drum-2', { x: b.x, y: b.y + 1, z: b.z }, { away, level: 0.42, reach: REACH });
    }
  }
}
