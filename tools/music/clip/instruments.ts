/** Instruments made from scratch, for those that the instrument file doesn't have. Each returns one note. */
import { RATE, add, dice, filter, noise, scale, seconds, smooth, strike, toPeak, type Samples } from '../../sound/dsp.ts';

export const hz = (pitch: number): number => 440 * 2 ** ((pitch - 69) / 12);

/** A bronze bar struck with a wooden mallet, as in a gamelan. Two bars tuned a hair apart make it shimmer. */
export function bronze(pitch: number, length: number): Samples {
  const f = hz(pitch);
  const ring = Math.min(3, 0.9 + 500 / f);
  const bar = (k: number, g: number) => [[f * k, g, ring], [f * k * 2.756, g * 0.28, ring * 0.35], [f * k * 5.404, g * 0.1, ring * 0.12]] as const;
  const out = strike([...bar(1, 0.6), ...bar(1 + 3.2 / f, 0.4)], Math.min(length + 0.5, ring));
  // The hand damps it as the next note is struck.
  return damp(out, length, 0.12);
}

/** A hanging gong, touched softly: it swells for a moment, then beats slowly. */
export function gong(pitch: number, length: number): Samples {
  const f = hz(pitch);
  const out = strike([[f, 1, 7], [f * 1.006, 0.6, 7], [f * 1.51, 0.35, 4], [f * 2.02, 0.4, 3.5], [f * 2.74, 0.18, 2.2], [f * 3.76, 0.1, 1.4], [f * 5.1, 0.05, 0.8]], length);
  return out.map((v, i) => v * smooth(i / RATE / 0.05));
}

/** Tuned bamboo tubes in a frame, shaken: many small knocks, an octave ringing in each. */
export function angklung(pitch: number, length: number, seed: number): Samples {
  const random = dice(seed);
  const out = seconds(length + 0.35);
  const f = hz(pitch);
  for (let t = 0; t < length - 0.02; t += 0.071 + random() * 0.018) {
    const knock = strike([[f, 1, 0.3], [f * 2, 0.55, 0.22], [f * 2.93, 0.12, 0.07], [f * 4.1, 0.06, 0.04]], 0.3);
    const click = scale(filter(noise(Math.round(0.012 * RATE), random), 'band', 2600, 1.2), 0.22);
    const loud = (t === 0 ? 1 : 0.55 + 0.3 * random()) * (0.75 + 0.25 * Math.sin((Math.PI * t) / length));
    add(out, knock, t, loud);
    add(out, click, t, loud);
  }
  return out;
}

/** A plucked string, as on a guzheng. `bend` slides up to the note from this many semitones below. */
export function pluck(pitch: number, length: number, seed: number, bend = 0): Samples {
  const random = dice(seed);
  const f = hz(pitch);
  const size = Math.ceil(RATE / hz(pitch - Math.abs(bend) - 1)) + 4;
  const line = new Float32Array(size);
  const start = filter(noise(size, random), 'low', 5200);
  // Plucked near one end, which thins the tone.
  const nail = Math.round((RATE / f) * 0.13);
  for (let i = 0; i < size; i++) line[i] = start[i]! - (start[(i - nail + size) % size]!) * 0.8;
  const out = seconds(length + 0.25);
  const keep = 0.001 ** (1 / (f * Math.min(4, 1.2 + 500 / f)));
  let last = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / RATE;
    const now = f * 2 ** ((-bend * (1 - smooth(t / 0.09))) / 12) * (1 + 0.004 * Math.sin(2 * Math.PI * 5.6 * t) * smooth((t - 0.2) / 0.3));
    const back = RATE / now - 0.5;
    const at = (((i - back) % size) + size) % size;
    const k = Math.floor(at);
    const v = line[k]! + (line[(k + 1) % size]! - line[k]!) * (at - k);
    const next = i < size ? line[i]! : keep * (v * 0.72 + last * 0.28);
    last = v;
    line[i % size] = next;
    out[i] = next;
  }
  return damp(out, length, 0.18);
}

/** A frame drum: `dung` in the middle of the skin, `tak` at its rim. */
export function frameDrum(stroke: 'dung' | 'tak', seed: number): Samples {
  const random = dice(seed);
  const low = stroke === 'dung';
  const out = seconds(low ? 0.5 : 0.22);
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / RATE;
    phase += (low ? 92 + 38 * Math.exp(-t / 0.03) : 310) / RATE;
    const ring = low ? Math.exp(-t / 0.11) : 0.6 * Math.exp(-t / 0.03);
    out[i] = ring * (Math.sin(2 * Math.PI * phase) + 0.35 * Math.sin(2 * Math.PI * phase * 1.59) * Math.exp(-t / 0.04)) * Math.min(1, t / 0.002);
  }
  const slap = filter(noise(Math.round(0.05 * RATE), random), 'band', low ? 700 : 2300, 0.8).map((v, i) => v * Math.exp(-i / RATE / (low ? 0.008 : 0.014)));
  add(out, slap, 0, low ? 0.5 : 1.6);
  return toPeak(out, 0.8);
}

/** A few people clapping together, so not all at the same moment. */
export function claps(seed: number): Samples {
  const random = dice(seed);
  const out = seconds(0.35);
  for (let i = 0; i < 6; i++) {
    const one = filter(noise(Math.round(0.12 * RATE), random), 'band', 1100 + random() * 900, 1.1).map((v, k) => v * Math.exp(-k / RATE / 0.016));
    add(out, one, random() * 0.022, 0.5 + random() * 0.5);
  }
  return toPeak(out, 0.7);
}

/** The kick of a dance track: a click, a quick fall in pitch and a firm, short body. */
export function kick(): Samples {
  const out = seconds(0.32);
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / RATE;
    phase += (49 + 150 * Math.exp(-t / 0.018) + 900 * Math.exp(-t / 0.0022)) / RATE;
    out[i] = Math.tanh(1.7 * Math.sin(2 * Math.PI * phase) * Math.exp(-Math.max(0, t - 0.05) / 0.09)) * Math.min(1, t / 0.0008, (0.32 - t) / 0.06);
  }
  return out;
}

/** Many saw waves a little out of tune with each other, through a filter that opens to `bright` Hz. */
export function saws(pitch: number, length: number, seed: number, bright: number, { voices = 5, spread = 0.12, attack = 0.006, close = 0 }: { voices?: number; spread?: number; attack?: number; /** Seconds in which the filter closes again, for a pluck. */ close?: number } = {}): Samples {
  const random = dice(seed);
  const phases = Array.from({ length: voices }, random);
  const steps = phases.map((_, v) => hz(pitch + (voices > 1 ? (v / (voices - 1) - 0.5) * 2 * spread : 0)) / RATE);
  const out = seconds(length + 0.09);
  let [low, band] = [0, 0];
  for (let i = 0; i < out.length; i++) {
    const t = i / RATE;
    let v = 0;
    for (let k = 0; k < voices; k++) {
      const step = steps[k]!;
      const p = (phases[k] = (phases[k]! + step) % 1);
      // Rounds the corner of each wave, which would otherwise whistle.
      const corner = p < step ? 2 * (p / step) - (p / step) ** 2 - 1 : p > 1 - step ? ((p - 1) / step) ** 2 + 2 * ((p - 1) / step) + 1 : 0;
      v += 2 * p - 1 - corner;
    }
    const cut = close ? 250 + (bright - 250) * Math.exp(-t / close) : bright;
    const f = 2 * Math.sin((Math.PI * Math.min(cut, 9000)) / RATE);
    low += f * band;
    band += f * (v / Math.sqrt(voices) - low - 0.9 * band);
    out[i] = low * smooth(t / attack) * smooth((length + 0.09 - t) / 0.09);
  }
  return out;
}

/** A clean, low bass with enough edge to be heard on a phone. `from` slides into the note. */
export function deep(pitch: number, length: number, { edge = 1.2, from = 0 }: { edge?: number; from?: number } = {}): Samples {
  const f = hz(pitch);
  let phase = 0;
  return seconds(length + 0.03).map((_, i) => {
    const t = i / RATE;
    phase += (f * 2 ** ((from * Math.exp(-t / 0.035)) / 12)) / RATE;
    const v = Math.sin(2 * Math.PI * phase) + 0.3 * Math.sin(4 * Math.PI * phase) + 0.12 * Math.sin(6 * Math.PI * phase);
    return Math.tanh(v * edge) * smooth(t / 0.006) * smooth((length + 0.03 - t) / 0.03);
  });
}

/** A crisp snare: a short tone, a burst of air and a clap on top. */
export function snare(seed: number): Samples {
  const random = dice(seed);
  const out = seconds(0.24);
  for (let i = 0; i < out.length; i++) {
    const t = i / RATE;
    out[i] = 0.5 * Math.sin(2 * Math.PI * (185 * t + 1.6 * (1 - Math.exp(-t / 0.012)))) * Math.exp(-t / 0.045);
  }
  add(out, filter(noise(Math.round(0.2 * RATE), random), 'high', 1800).map((v, i) => v * Math.exp(-i / RATE / 0.05)), 0, 0.6);
  add(out, claps(seed), 0, 0.5);
  return toPeak(out, 0.8);
}

export function hat(open: boolean, seed: number): Samples {
  const raw = filter(filter(noise(Math.round((open ? 0.22 : 0.06) * RATE), dice(seed)), 'high', 7200), 'high', 6000);
  return toPeak(raw.map((v, i) => v * Math.min(1, i / 60) * Math.exp(-i / RATE / (open ? 0.07 : 0.014))), 0.5);
}

/** Air that opens up over `length` seconds, to lead into something. */
export function rise(length: number, seed: number): Samples {
  const raw = noise(Math.round(length * RATE), dice(seed));
  const [low, high] = [filter(raw, 'band', 700, 0.7), filter(raw, 'band', 3600, 0.6)];
  return low.map((v, i) => {
    const t = i / raw.length;
    return (v * (1 - t) + high[i]! * t) * t ** 2.2 * smooth((1 - t) / 0.03);
  });
}

function damp(x: Samples, length: number, fade: number): Samples {
  return x.map((v, i) => v * Math.exp(-Math.max(0, i / RATE - length) / fade * 3) * smooth((x.length - i) / (0.02 * RATE)));
}
