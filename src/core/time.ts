import type { PerspectiveCamera } from 'three';
import { isTime, type TimeOfDay } from '../look/evening.ts';
import type { Arrivals } from './arrivals.ts';
import type { Environment } from './environment.ts';
import type { Emitter } from './events.ts';
import type { Time } from './module.ts';

/** Seconds for the picture to fade out, and in again, between day and evening. */
const FADE = 0.45;
/** How dark it gets while the new light is rehearsed. One can still see where one is going. */
const DIM = 0.72;
/** How dark it gets as soon as another time is asked for, and in how many seconds. */
const HEARD = 0.4;
const ANSWER = 0.5;
/** About how long one thing takes to rehearse, in seconds. The picture dims little by little over that time. */
const EACH = 0.03;

/** `?time=dusk` and `?time=night` start in the evening. */
export function timeAsked(params: URLSearchParams): TimeOfDay {
  const asked = params.get('time');
  return isTime(asked) ? asked : 'morning';
}

export interface AppTime extends Time {
  /** True while a change is on its way. */
  readonly changing: boolean;
  /** The one that was asked for last. It may still be on its way. */
  readonly wanted: TimeOfDay;
  /** Prepares the other light in the background, once. Call it as often as you like. */
  getReady(): void;
}

interface Options {
  start: TimeOfDay;
  environment: Pick<Environment, 'setTime' | 'prepare' | 'rehearsals'>;
  camera: PerspectiveCamera;
  arrivals: Pick<Arrivals, 'ready' | 'rehearse' | 'left'>;
  events: Emitter;
  /** Where to put the cover that hides the change, or null to do without. */
  cover: HTMLElement | null;
  /** Called as soon as another time is asked for, before any of the work. */
  onAsked?: () => void;
}

const isEvening = (time: TimeOfDay): boolean => time !== 'morning';

const seconds = (s: number): Promise<void> => new Promise((done) => setTimeout(done, s * 1000));

/** Two frames, so that the first one in the new light has been drawn. */
const drawn = (): Promise<void> =>
  Promise.race([new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))), seconds(0.5)]);

/** A dark sheet over the picture. */
function createShade(cover: HTMLElement): { dim(to: number, time: number, how?: string): void; lift(): void } {
  const sheet = document.createElement('div');
  sheet.style.cssText = 'position:absolute;inset:0;background:#0b0f1c;opacity:0;pointer-events:none;transition:opacity 0s ease';
  cover.prepend(sheet);
  // Reading a size makes the browser start from 0 rather than skip to the end.
  void sheet.offsetWidth;
  const dim = (to: number, time: number, how = 'ease'): void => {
    sheet.style.transitionTimingFunction = how;
    sheet.style.transitionDuration = `${time}s`;
    sheet.style.opacity = `${to}`;
  };
  return {
    dim,
    lift() {
      dim(0, FADE);
      setTimeout(() => sheet.remove(), FADE * 1000);
    },
  };
}

/** Changes the time of day. What only the evening needs is prepared while the ride goes on. */
export function createTime({ start, environment, camera, arrivals, events, cover, onAsked }: Options): AppTime {
  let now = start;
  let wanted = start;
  let working: Promise<void> | null = null;
  let ahead: Promise<void> | null = null;
  let readied = false;

  const prepare = async (next: TimeOfDay): Promise<void> => {
    const clouds = environment.prepare(next, camera);
    await arrivals.ready();
    await clouds;
  };
  const rehearse = (next: TimeOfDay): Promise<void> | null =>
    arrivals.rehearse(environment.rehearsals(next, camera));

  const change = async (): Promise<void> => {
    while (now !== wanted) {
      const next = wanted;
      const sameSky = isEvening(now) === isEvening(next);
      const shade = !sameSky && cover ? createShade(cover) : null;
      try {
        if (!sameSky) {
          // Getting ready can take a while, so show at once that the key was heard, quickly at first.
          shade?.dim(HEARD, ANSWER, 'ease-out');
          const heard = seconds(ANSWER);
          await ahead;
          await prepare(next);
          if (shade) {
            const rehearsed = rehearse(next);
            if (rehearsed) {
              // Any sooner, and the slow dimming would take the place of the quick one.
              await Promise.race([rehearsed, heard]);
              shade.dim(DIM, Math.max(FADE, arrivals.left * EACH), 'linear');
              await rehearsed;
            }
            shade.dim(1, FADE);
            await seconds(FADE);
          }
        }
        environment.setTime(next);
        now = next;
        events.emit('time', { now });
        if (shade) await drawn();
      } finally {
        shade?.lift();
      }
    }
  };

  return {
    get now() {
      return now;
    },
    get preparing() {
      return ahead !== null || arrivals.left > 0;
    },
    get wanted() {
      return wanted;
    },
    get changing() {
      return working !== null;
    },
    getReady() {
      if (working || ahead || readied) return;
      readied = true;
      const next = now === 'morning' ? 'dusk' : 'morning';
      ahead = prepare(next).then(() => void rehearse(next)).finally(() => {
        ahead = null;
      });
    },
    set(time) {
      wanted = time;
      onAsked?.();
      working ??= change().finally(() => {
        working = null;
      });
      return working;
    },
  };
}
