import type { Spot } from './places.ts';
import { fade, type CallName, type Loop, type LoopName, type Player } from './player.ts';

/** What this needs to know of a vehicle or a boat. `dwell` is above 0 while a bus waits at a stop. */
export interface Runner extends Spot { kind: string; speed: number; dwell?: number }

const REACH = 70;
/** Each one costs a little, and more than this can't be told apart. */
const MOST = 6;
const SOUND_SPEED = 343;

/** `top` is the speed in m/s at which it is loudest, and `reach` how many metres it carries. */
interface Engine { loop: LoopName; level: number; idle: number; top?: number; reach?: number; rates: [slow: number, fast: number] }
const CAR: Engine = { loop: 'car', level: 0.34, idle: 0.1, rates: [0.62, 1.25] };
const BUS: Engine = { loop: 'bus', level: 0.5, idle: 0.42, rates: [0.6, 1.2] };
const ENGINES: Record<string, Engine> = {
  bus: BUS, decker: BUS,
  lorry: { ...BUS, level: 0.45, rates: [0.66, 1.3] },
  van: { ...CAR, level: 0.38, idle: 0.16, rates: [0.55, 1.15] },
  bumboat: { loop: 'bumboat', level: 0.42, idle: 0.5, top: 4, reach: 100, rates: [0.8, 1.1] },
  // Electric: hardly more than the water along its sides.
  cruiser: { loop: 'car', level: 0.16, idle: 0.3, top: 4, rates: [0.45, 0.6] },
  launch: { loop: 'motorbike', level: 0.4, idle: 0.4, top: 6, reach: 150, rates: [0.7, 1.05] },
  sweeper: { loop: 'bumboat', level: 0.3, idle: 0.6, top: 1.5, rates: [1.15, 1.3] },
  motorbike: { loop: 'motorbike', level: 0.36, idle: 0.35, rates: [0.6, 1.7] },
};

/** Boats that are paddled have no engine. */
export const hasEngine = (v: Runner): boolean => v.kind in ENGINES;

const reachOf = (v: Runner): number => ENGINES[v.kind]?.reach ?? REACH;

interface Heard { loop: Loop; away: number; stopping: boolean }

/** Gives the nearest moving vehicles and boats an engine that goes past with them. */
export class Engines {
  private readonly heard = new Map<Runner, Heard>();
  private wait = 0;

  update(dt: number, ear: Spot, list: () => readonly Runner[], player: Player): void {
    this.wait -= dt;
    if (this.wait > 0) return;
    const step = 0.1 - this.wait;
    this.wait = 0.1;
    const nearest = list()
      .map((v) => ({ v, away: Math.hypot(v.x - ear.x, v.y - ear.y, v.z - ear.z) }))
      // Those already heard keep their place a little longer, so that two at the same distance don't swap.
      .filter(({ v, away }) => away < reachOf(v) + (this.heard.has(v) ? 8 : 0))
      .sort((a, b) => a.away - (this.heard.has(a.v) ? 5 : 0) - (b.away - (this.heard.has(b.v) ? 5 : 0)))
      .slice(0, MOST);
    const keep = new Set(nearest.map(({ v }) => v));
    for (const [v, h] of this.heard) {
      if (keep.has(v)) continue;
      h.loop.stop();
      this.heard.delete(v);
    }
    for (const { v, away } of nearest) this.hear(v, away, step, player);
  }

  private hear(v: Runner, away: number, step: number, player: Player): void {
    const engine = ENGINES[v.kind] ?? CAR;
    let h = this.heard.get(v);
    const arrived = !h;
    if (!h) {
      const loop = player.loop(engine.loop, true);
      if (!loop) return;
      h = { loop, away, stopping: (v.dwell ?? 0) > 0 };
      this.heard.set(v, h);
    }
    const pace = Math.min(1, Math.abs(v.speed) / (engine.top ?? 15));
    // Pitch rises as it comes and falls as it goes.
    const coming = Math.max(-22, Math.min(22, (h.away - away) / step));
    h.loop.speed((engine.rates[0] + (engine.rates[1] - engine.rates[0]) * pace) * (SOUND_SPEED / (SOUND_SPEED - coming)));
    h.loop.set(engine.level * (engine.idle + (1 - engine.idle) * pace ** 0.8) * fade(away, reachOf(v)), 0.35);
    h.loop.move({ x: v.x, y: v.y + 0.8, z: v.z }, arrived ? 0 : 0.2);
    h.away = away;
    const stopping = (v.dwell ?? 0) > 0;
    if (stopping && !h.stopping) player.call('air-brake' satisfies CallName, v, { away, level: 0.3, reach: REACH });
    h.stopping = stopping;
  }
}
