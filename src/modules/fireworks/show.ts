import { Vector3 } from 'three';
import { CLIMBS, open, rise, type Shape, type Shell } from './shells.ts';
import type { Sparks } from './sparks.ts';

/** The barges that it goes up from, in a line across the bay, and the height of the water. */
export const BARGE = { x: 735, z: 150, along: { x: 0.35, z: 0.94 }, water: 0 };
/** Seconds until the last shell goes up. */
export const LASTS = 42;
/** Seconds of the show at which each part begins: a greeting, the long middle, the otter, and everything at once. */
const PARTS = { middle: 5, face: 30, last: 35 } as const;
/** Seconds between two shells in the middle, and at the end. */
const EVERY = { middle: 0.62, last: 0.4 };
/** For whoever asked for less: nothing opens close by, and there is more time between two. */
const CALMER = 1.7;
/** Ahead of the otter, in metres, and how wide. It flies in while the sparks still hang there. */
const NEAR = { ahead: 62, wide: 40, every: 2.6 };
/** Seconds for which one can fly through a burst, and the share of its width that counts. */
const THROUGH = { from: 0.15, until: 2.3, share: 0.85 };

const PALETTES: readonly (readonly [string, string])[] = [
  ['#ff3b30', '#ffd27a'], ['#ffb638', '#fff0c8'], ['#36d86b', '#ffe08a'], ['#3d8bff', '#e6f0ff'], ['#d04bff', '#ffc2f2'], ['#ff5fa2', '#fff'], ['#22d6d0', '#ffd27a'],
];
const GOLD = ['#ffbf57', '#fff1cf'] as const;
const MIDDLE: readonly Shape[] = ['peony', 'double', 'ring', 'willow', 'peony', 'palm', 'double', 'ring'];

export interface Watcher { position: Readonly<Vector3>; velocity: Readonly<Vector3>; /** In the air or on the string. */ flies: boolean }

export interface ShowOn {
  /** One has opened. */
  opened: (at: Readonly<Vector3>, wide: number) => void;
  /** The otter has flown through one. */
  through: () => void;
}

interface Live { at: Vector3; wide: number; age: number; met: boolean }

/** What goes up when, and where. It lasts as long for everybody, and fills the sky for whoever flies through it. */
export class Show {
  time = 0;
  /** Bursts flown through. */
  met = 0;
  private readonly rising: { shell: Shell; left: number }[] = [];
  private readonly live: Live[] = [];
  private wait = 0;
  private near = NEAR.every;
  private count = 0;
  private faced = false;
  private readonly sparks: Sparks;
  private readonly share: number;
  private readonly calm: boolean;
  private readonly broad: number;
  private readonly on: ShowOn;

  /** `share` is how many sparks there are of what a fast computer draws, and `broad` how far apart they go up: less on a phone held upright, or half of them would be out of view. */
  constructor(sparks: Sparks, share: number, calm: boolean, broad: number, on: ShowOn) {
    this.sparks = sparks;
    this.share = share;
    this.calm = calm;
    this.broad = broad;
    this.on = on;
  }

  /** All that went up has burnt out. */
  get over(): boolean {
    return this.time > LASTS && this.rising.length === 0 && this.sparks.time > this.sparks.out;
  }

  update(dt: number, watcher: Watcher): void {
    const { sparks } = this;
    this.time += dt;
    sparks.time += dt;
    if (this.time < LASTS) this.launch(dt, watcher);
    for (let i = this.rising.length - 1; i >= 0; i--) {
      const it = this.rising[i]!;
      if ((it.left -= dt) > 0) continue;
      this.rising.splice(i, 1);
      this.burst(it.shell);
    }
    for (let i = this.live.length - 1; i >= 0; i--) {
      const it = this.live[i]!;
      it.age += dt;
      if (it.age > THROUGH.until) this.live.splice(i, 1);
      else if (!it.met && watcher.flies && it.age > THROUGH.from && it.at.distanceTo(watcher.position) < it.wide * THROUGH.share) {
        it.met = true;
        this.met++;
        this.on.through();
      }
    }
    sparks.send();
  }

  private launch(dt: number, watcher: Watcher): void {
    const { time, calm } = this;
    const eye = watcher.position;
    if (time > PARTS.face && !this.faced) {
      this.faced = true;
      // In the middle, larger than anything else, looking at whoever lit the roofs.
      this.send({ shape: 'face', x: BARGE.x, y: 205, z: BARGE.z, wide: 118 * Math.min(1, 0.45 + 0.55 * this.broad), colours: GOLD, share: 1, eye });
      this.wait = 2.6;
    }
    this.wait -= dt;
    if (this.wait <= 0) {
      const slow = calm ? CALMER : 1;
      if (time < PARTS.middle) {
        // A row along the barges, from one end to the other.
        const at = (this.count % 5) - 2;
        this.wait = (this.count % 5 === 4 ? 1.1 : 0.32) * slow;
        this.shell('palm', at * 85, 130 + 22 * (2 - Math.abs(at)), 62, GOLD, eye);
      } else if (time < PARTS.last) {
        this.wait = EVERY.middle * slow * (0.8 + 0.4 * Math.random());
        const shape = MIDDLE[this.count % MIDDLE.length]!;
        this.shell(shape, (Math.random() - 0.5) * 360, 160 + 120 * Math.random(), shape === 'willow' ? 115 : 75 + 40 * Math.random(), shape === 'willow' ? GOLD : PALETTES[this.count % PALETTES.length]!, eye);
      } else {
        this.wait = EVERY.last * slow;
        const large = this.count % 3 === 0;
        this.shell(large ? 'willow' : this.count % 2 ? 'double' : 'peony', (Math.random() - 0.5) * 420, large ? 270 : 130 + 110 * Math.random(), large ? 165 : 88, large ? GOLD : PALETTES[this.count % PALETTES.length]!, eye);
      }
    }
    if (calm || time < PARTS.middle) return;
    this.near -= dt;
    const { velocity: v, flies } = watcher;
    const flat = Math.hypot(v.x, v.z);
    if (this.near > 0 || !flies || flat < 8 || eye.y < 25) return;
    this.near = NEAR.every;
    // Right on the way, and not into a wall: only over the bay.
    const [x, z] = [eye.x + (v.x / flat) * NEAR.ahead, eye.z + (v.z / flat) * NEAR.ahead];
    if (Math.hypot(x - BARGE.x, z - BARGE.z) > 330) return;
    this.burst({ shape: 'peony', x, y: Math.max(45, eye.y + v.y * 0.8), z, wide: NEAR.wide, colours: PALETTES[(this.count * 3 + 1) % PALETTES.length]!, share: this.share * 0.8, eye, near: true });
  }

  private shell(shape: Shape, along: number, y: number, wide: number, colours: readonly [string, string], eye: Readonly<Vector3>): void {
    this.count++;
    const aside = (Math.random() - 0.5) * 50;
    this.send({ shape, x: BARGE.x + BARGE.along.x * along * this.broad + BARGE.along.z * aside, y, z: BARGE.z + BARGE.along.z * along * this.broad - BARGE.along.x * aside, wide, colours, share: this.share, eye });
  }

  private send(shell: Shell): void {
    rise(this.sparks, shell, BARGE.water);
    this.rising.push({ shell, left: CLIMBS });
  }

  private burst(shell: Shell): void {
    open(this.sparks, shell);
    const at = new Vector3(shell.x, shell.y, shell.z);
    this.live.push({ at, wide: shell.wide, age: 0, met: false });
    this.on.opened(at, shell.wide);
  }
}
