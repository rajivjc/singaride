import type { Quality, QualityLevel } from './module.ts';

interface Step {
  level: QualityLevel;
  /** Pixels drawn for each point of the screen, at most. */
  pixels: number;
}

/** From the lightest to the best. Fewer pixels are tried before less detail, because they show less. */
export const STEPS: readonly Step[] = [
  { level: 'low', pixels: 0.75 },
  { level: 'low', pixels: 1 },
  { level: 'medium', pixels: 1 },
  { level: 'medium', pixels: 1.35 },
  { level: 'high', pixels: 1.5 },
  { level: 'high', pixels: 2 },
];
const BEST = STEPS.length - 1;

/** Milliseconds of riding judged at a time. */
const WINDOW = 2000;
/** Slow windows in a row before stepping down, so that one busy junction doesn't do it. */
const PATIENCE = 2;
/** Smooth windows in a row before trying the next step up. */
const TRIAL = 10;
/** Slower than this is never fine, in milliseconds a frame. */
const SIXTY = 1000 / 60;
/** Longer gaps are a hidden tab or a dialog, not a slow computer. */
const PAUSE = 250;

/** Decides when to step up or down from the time between frames. */
export class Governor {
  step: number;
  /** A step that turned out too heavy isn't tried again. */
  private ceiling: number;
  private frames: number[] = [];
  private total = 0;
  private slow = 0;
  private smooth = 0;

  constructor(step: number, ceiling = BEST) {
    this.step = step;
    this.ceiling = ceiling;
  }

  /** Call with the milliseconds since the frame before. Returns true if the step has changed. */
  frame(ms: number): boolean {
    if (ms > PAUSE) return false;
    this.frames.push(ms);
    this.total += ms;
    if (this.total < WINDOW) return false;
    const sorted = this.frames.sort((a, b) => a - b);
    const typical = sorted[Math.floor(sorted.length / 2)]!;
    // The quickest frames show what the screen can do: 8.3 ms on a 120 Hz one.
    const screen = Math.min(sorted[Math.floor(sorted.length / 10)]!, SIXTY);
    this.frames = [];
    this.total = 0;

    if (typical > screen * 1.3) {
      this.smooth = 0;
      if (++this.slow < PATIENCE || this.step === 0) return false;
      this.slow = 0;
      this.ceiling = --this.step;
      return true;
    }
    this.slow = 0;
    if (++this.smooth < TRIAL || this.step >= this.ceiling) return false;
    this.smooth = 0;
    this.step++;
    return true;
  }
}

/** A first guess, before there are any frames to go by. */
export function guessStep(gpu: string, touch: boolean, memory?: number): number {
  if (/swiftshader|llvmpipe|basic render/i.test(gpu)) return 0;
  // Phones with a small graphics processor or little memory. The ride steps up by itself if it runs well.
  if (touch) return (memory ?? 8) < 4 || /mali-(4|t|g[35])|adreno \(tm\) ([1-5]|6[01])\d|powervr/i.test(gpu) ? 1 : 2;
  // Built into the processor of an ordinary laptop.
  if (/intel|radeon\(tm\) graphics|vega \d+ graphics/i.test(gpu)) return 3;
  return BEST;
}

const isLevel = (value: string | null): value is QualityLevel => value === 'low' || value === 'medium' || value === 'high';

const STORE = 'quality-step';
/** Browsers can refuse storage, and the ride doesn't depend on it. */
function remembered(): number | null {
  try {
    const stored = localStorage.getItem(STORE);
    const step = Number(stored);
    return stored !== null && STEPS[step] ? step : null;
  } catch {
    return null;
  }
}
function remember(step: number): void {
  try {
    localStorage.setItem(STORE, String(step));
  } catch {
    // It will be worked out again next time.
  }
}

/** `lighter` starts a step down and stays there. */
function createGovernor(step: number, lighter: boolean): Governor {
  if (!lighter) return new Governor(step);
  const down = Math.max(0, step - 1);
  remember(down);
  return new Governor(down, down);
}

export interface AppQuality extends Quality {
  readonly pixels: number;
  /** Once a frame while riding, with the milliseconds since the frame before. */
  frame(ms: number): void;
}

/**
 * How much to draw. It starts from a guess and what worked last time, then follows how
 * smooth the ride is. `asked` fixes it: low, medium or high. `lighter`: the last ride was
 * too much for this device.
 */
export function createQuality(gl: WebGL2RenderingContext, asked: string | null, fixed: boolean, lighter = false): AppQuality {
  const listeners = new Set<() => void>();
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const gpu = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  const governor = isLevel(asked) || fixed
    ? null
    : createGovernor(remembered() ?? guessStep(gpu, matchMedia('(pointer: coarse)').matches, (navigator as { deviceMemory?: number }).deviceMemory), lighter);
  const wanted = isLevel(asked) ? asked : 'high';
  const still = STEPS.findLastIndex((s) => s.level === wanted);
  const now = (): Step => STEPS[governor?.step ?? still]!;

  return {
    get level() {
      return now().level;
    },
    get pixels() {
      return now().pixels;
    },
    pick: (options) => options[now().level],
    onChange(fn) {
      listeners.add(fn);
    },
    frame(ms) {
      if (!governor?.frame(ms)) return;
      remember(governor.step);
      for (const fn of listeners) fn();
    },
  };
}
