import { keyCap } from '../screens/element.ts';
import type { SwingControls } from './input.ts';
import type { Happening, SwingPhysics } from './physics.ts';

type Words = (Node | string)[];
interface Step {
  touch: string;
  keys: () => Words;
  /** What to point at on a phone. */
  mark: 'stick' | 'button';
  /** Seconds or metres, or how often something has to happen, until it has been understood. */
  enough: number;
  /** Adds to that. */
  frame?: (dt: number, physics: Readonly<SwingPhysics>, controls: Readonly<SwingControls>) => number;
  happening?: (what: Happening, physics: Readonly<SwingPhysics>) => number;
  /** Goes on without it after so many seconds. */
  patience?: number;
}

const STEPS: readonly Step[] = [
  {
    touch: 'Slide your left thumb to walk', mark: 'stick', enough: 7,
    keys: () => ['Walk with ', keyCap('KeyW'), keyCap('KeyA'), keyCap('KeyS'), keyCap('KeyD')],
    frame: (dt, { mode, speed }) => (mode === 'ground' ? speed * dt : 0),
  },
  {
    touch: 'Tap the button to jump', mark: 'button', enough: 1,
    keys: () => ['Tap ', keyCap('Space'), ' to jump'],
    happening: (what) => Number(what === 'jump'),
  },
  {
    touch: 'Now hold the button down to swing', mark: 'button', enough: 1,
    keys: () => ['Now hold ', keyCap('Space'), ' down to swing'],
    happening: (what) => Number(what === 'tie'),
  },
  {
    touch: 'Keep holding, and steer with your left thumb', mark: 'stick', enough: 0.9,
    keys: () => ['Keep holding, and steer with ', keyCap('KeyA'), keyCap('KeyD')],
    frame: (dt, { mode }, { aside }) => (mode === 'rope' || mode === 'air' ? Math.abs(aside) * dt : 0),
  },
  {
    touch: 'Hold on to glide. Let go to dive', mark: 'button', enough: 1.2, patience: 12,
    keys: () => ['Hold on to glide. Let go to dive'],
    frame: (dt, { gliding }) => (gliding ? dt : 0),
  },
];
/** The step about swinging, and how high up in the air nobody is told to walk. */
const SWING = 2;
const HIGH = 8;
/** Each line stays at least this long, and its tick this long after. */
const READ = 0.9;
const TICK = 0.7;

/** The first minute: one thing at a time, each to be done before the next one is said. */
export class Lesson {
  private index = STEPS.length;
  private much = 0;
  private time = 0;
  private ticked = 0;
  private readonly touch: boolean;
  private readonly show: (words: Words, done: boolean) => void;
  private readonly finish: () => void;
  private readonly learned: () => void;

  constructor(touch: boolean, on: { show: (words: Words, done: boolean) => void; learned: () => void; finish: () => void }) {
    this.touch = touch;
    this.show = on.show;
    this.learned = on.learned;
    this.finish = on.finish;
  }

  get active(): boolean {
    return this.index < STEPS.length;
  }

  start(): void {
    this.index = 0;
    this.say();
  }

  stop(): void {
    this.index = STEPS.length;
    this.mark(null);
  }

  happening(what: Happening, physics: Readonly<SwingPhysics>): void {
    // Whoever swings already needn't be told how to walk and jump.
    if (what === 'tie' && this.index < SWING) this.skip();
    this.much += STEPS[this.index]?.happening?.(what, physics) ?? 0;
  }

  update(dt: number, physics: Readonly<SwingPhysics>, controls: Readonly<SwingControls>): void {
    const step = STEPS[this.index];
    if (!step) return;
    if (this.index < SWING && physics.mode === 'air' && physics.height > HIGH) return this.skip();
    this.time += dt;
    this.much += step.frame?.(dt, physics, controls) ?? 0;
    if (this.ticked > 0) {
      this.ticked -= dt;
      if (this.ticked > 0) return;
      this.index++;
      if (this.active) this.say();
      else {
        this.mark(null);
        this.finish();
      }
    } else if (this.time > READ && this.much >= step.enough) {
      this.ticked = TICK;
      this.mark(null);
      this.show(this.words(step), true);
      this.learned();
    } else if (step.patience && this.time > step.patience) this.ticked = 1e-6;
  }

  private skip(): void {
    this.index = SWING;
    this.say();
  }

  private words(step: Step): Words {
    return this.touch ? [step.touch] : step.keys();
  }

  private say(): void {
    const step = STEPS[this.index]!;
    this.much = this.time = this.ticked = 0;
    this.show(this.words(step), false);
    this.mark(step.mark);
  }

  /** Has the stick or the button beat, so that nobody has to look for it. */
  private mark(what: Step['mark'] | null): void {
    for (const one of ['stick', 'button'] as const) document.body.classList.toggle(`swing-mark-${one}`, what === one);
  }
}
