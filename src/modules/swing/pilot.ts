import type { SwingInput, SwingPhysics } from './physics.ts';

/** Swings by itself through places on the map, for filming and for tests. */
export class Pilot {
  private next = 0;
  private readonly through: readonly (readonly [x: number, z: number])[];
  /** Stops holding on once it is this close to the last place. */
  private readonly end: number;

  constructor(through: readonly (readonly [x: number, z: number])[], end = 30) {
    this.through = through;
    this.end = end;
  }

  get done(): boolean {
    return this.next >= this.through.length;
  }

  steer({ position: p }: Readonly<SwingPhysics>): SwingInput {
    while (!this.done) {
      const [x, z] = this.through[this.next]!;
      const reach = this.next === this.through.length - 1 ? this.end : 26;
      if (Math.hypot(x - p.x, z - p.z) > reach) break;
      this.next++;
    }
    if (this.done) return { x: 0, z: 0, hold: false };
    const to = this.through[this.next]!;
    const [dx, dz] = [to[0] - p.x, to[1] - p.z];
    const far = Math.hypot(dx, dz) || 1;
    // It only holds on and steers, as someone who plays for the first time does.
    return { x: dx / far, z: dz / far, hold: true };
  }
}
