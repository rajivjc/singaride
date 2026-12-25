/** Small building blocks for making sounds as arrays of samples. */
export const RATE = 44100;
export type Samples = Float32Array;

export const seconds = (s: number): Samples => new Float32Array(Math.round(s * RATE));

/** Random numbers from 0 to 1, the same every time for the same seed. */
export function dice(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
export const smooth = (t: number): number => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

/** A curve through [time 0 to 1, value] points, with soft corners. */
export function curve(points: readonly (readonly [number, number])[]): (t: number) => number {
  return (t) => {
    if (t <= points[0]![0]) return points[0]![1];
    for (let i = 1; i < points.length; i++) {
      const [t1, v1] = points[i]!;
      const [t0, v0] = points[i - 1]!;
      if (t <= t1) return mix(v0, v1, smooth((t - t0) / (t1 - t0)));
    }
    return points.at(-1)![1];
  };
}

/** Adds `source` into `target` at a time. With `wrap`, what runs past the end comes back at the start. */
export function add(target: Samples, source: Samples, at: number, gain = 1, wrap = false): void {
  const start = Math.round(at * RATE);
  for (let i = 0; i < source.length; i++) {
    let k = start + i;
    if (wrap) k = ((k % target.length) + target.length) % target.length;
    if (k >= 0 && k < target.length) target[k]! += source[i]! * gain;
  }
}

export function noise(length: number, random: () => number): Samples {
  return Float32Array.from({ length }, () => random() * 2 - 1);
}

export type FilterKind = 'low' | 'high' | 'band';
/**
 * A two-pole filter. `loop` runs it over the end first, so that a repeating
 * sound still joins up with itself.
 */
export function filter(x: Samples, kind: FilterKind, frequency: number, q = 0.707, loop = false): Samples {
  const w = (2 * Math.PI * Math.min(frequency, RATE * 0.49)) / RATE;
  const [cos, alpha] = [Math.cos(w), Math.sin(w) / (2 * q)];
  const b = kind === 'low' ? [(1 - cos) / 2, 1 - cos, (1 - cos) / 2]
    : kind === 'high' ? [(1 + cos) / 2, -(1 + cos), (1 + cos) / 2]
      : [alpha, 0, -alpha];
  const a0 = 1 + alpha;
  const [b0, b1, b2, a1, a2] = [b[0]! / a0, b[1]! / a0, b[2]! / a0, (-2 * cos) / a0, (1 - alpha) / a0];
  const y = new Float32Array(x.length);
  let [x1, x2, y1, y2] = [0, 0, 0, 0];
  const run = (i: number): void => {
    const v = b0 * x[i]! + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    [x2, x1, y2, y1] = [x1, x[i]!, y1, v];
    y[i] = v;
  };
  if (loop) for (let i = Math.max(0, x.length - RATE); i < x.length; i++) run(i);
  for (let i = 0; i < x.length; i++) run(i);
  return y;
}

export function rms(x: Samples): number {
  let sum = 0;
  for (const v of x) sum += v * v;
  return Math.sqrt(sum / x.length);
}
export const peak = (x: Samples): number => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);

export function scale(x: Samples, gain: number): Samples {
  return x.map((v) => v * gain);
}
/** Sets the average level, then bends down any peak that would clip. */
export function level(x: Samples, average: number): Samples {
  return scale(x, average / (rms(x) || 1)).map((v) => (Math.abs(v) < 0.7 ? v : Math.sign(v) * (0.7 + 0.28 * Math.tanh((Math.abs(v) - 0.7) / 0.28))));
}
export const toPeak = (x: Samples, top: number): Samples => scale(x, top / (peak(x) || 1));

/** Slow random wandering between 0 and 1 that repeats after the length of the sound. */
export function wander(length: number, perSecond: number, random: () => number): Samples {
  const n = Math.max(3, Math.round((length / RATE) * perSecond));
  const knots = Array.from({ length: n }, random);
  return Float32Array.from({ length }, (_, i) => {
    const p = (i / length) * n;
    const k = Math.floor(p);
    return mix(knots[k % n]!, knots[(k + 1) % n]!, smooth(p - k));
  });
}

/** Cuts a loop out of a longer sound: the end is faded into what came just before the start. */
export function loopFrom(x: Samples, start: number, length: number, fade: number): Samples {
  const [s, n, f] = [start, length, fade].map((v) => Math.round(v * RATE)) as [number, number, number];
  if (s < f || s + n > x.length) throw new Error('The loop needs more sound around it');
  const out = x.slice(s, s + n);
  for (let i = 0; i < f; i++) {
    const t = ((i + 0.5) / f) * (Math.PI / 2);
    out[n - f + i] = out[n - f + i]! * Math.cos(t) + x[s - f + i]! * Math.sin(t);
  }
  return out;
}

/** Joins two sounds into one loop: each fades into the other over `fade` seconds. */
export function joined(a: Samples, b: Samples, fade: number): Samples {
  const f = Math.round(fade * RATE);
  const out = new Float32Array(a.length + b.length - 2 * f);
  const shaped = (x: Samples): Samples => x.map((v, i) => v * Math.sin((Math.min(1, (i + 0.5) / f, (x.length - i - 0.5) / f) * Math.PI) / 2));
  add(out, shaped(a), 0, 1, true);
  add(out, shaped(b), (a.length - f) / RATE, 1, true);
  return out;
}

export interface Whistle {
  /** Seconds. */
  length: number;
  /** Pitch in Hz over the length, 0 to 1. */
  pitch(t: number): number;
  /** Loudness over the length. */
  loud(t: number): number;
  /** Strength of the 2nd, 3rd, ... harmonics. */
  overtones?: readonly number[];
  /** Fast shake in pitch: share of the pitch, and times a second. */
  shake?: readonly [number, number];
  /** Roughness: how much the loudness flutters (0 to 1), and times a second. */
  rasp?: readonly [number, number];
  /** Breath, from 0 to 1. */
  breath?: number;
}

/** One note from a bird: a tone whose pitch and loudness follow curves. */
export function whistle(w: Whistle, random: () => number): Samples {
  const out = seconds(w.length);
  const overtones = [1, ...(w.overtones ?? [])];
  const drift = wander(out.length, 40, random);
  let phase = random();
  let breath = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / out.length;
    const time = i / RATE;
    let f = w.pitch(t) * (1 + (drift[i]! - 0.5) * 0.012);
    if (w.shake) f *= 1 + w.shake[0] * Math.sin(2 * Math.PI * w.shake[1] * time);
    phase += f / RATE;
    let v = 0;
    for (let h = 0; h < overtones.length; h++) {
      if (f * (h + 1) < 15000) v += overtones[h]! * Math.sin(2 * Math.PI * phase * (h + 1));
    }
    if (w.breath) {
      breath = breath * 0.6 + (random() * 2 - 1) * 0.4;
      v += breath * w.breath;
    }
    const rasp = w.rasp ? 1 - w.rasp[0] * (0.5 + 0.5 * Math.sin(2 * Math.PI * w.rasp[1] * time)) : 1;
    // A few milliseconds in and out, or the note clicks.
    const edge = Math.min(1, time / 0.006, (w.length - time) / 0.008);
    out[i] = v * w.loud(t) * rasp * Math.max(0, edge);
  }
  return out;
}

/** The sound of outdoors: a few reflections off walls and leaves, then a short dull tail. */
export function outdoors(x: Samples, wet: number, tail: number, random: () => number): Samples {
  const out = new Float32Array(x.length + Math.round(tail * RATE));
  add(out, x, 0);
  const dull = filter(x, 'low', 3200);
  for (let i = 0; i < 70; i++) {
    const t = random() ** 1.6;
    add(out, dull, 0.012 + t * tail * 0.95, wet * (random() < 0.5 ? -1 : 1) * 0.22 * Math.exp(-4.5 * t));
  }
  return out;
}

/** Struck glass, china or metal: each part is [Hz, loudness, seconds to fade]. */
export function strike(parts: readonly (readonly [number, number, number])[], length: number): Samples {
  const out = seconds(length);
  for (const [f, gain, fade] of parts) {
    for (let i = 0; i < out.length; i++) {
      const t = i / RATE;
      out[i]! += gain * Math.exp((-6.9 * t) / fade) * Math.sin(2 * Math.PI * f * t) * Math.min(1, t / 0.0006);
    }
  }
  return out;
}
