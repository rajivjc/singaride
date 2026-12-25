import { RATE, add, curve, dice, filter, mix, noise, outdoors, seconds, smooth, toPeak, whistle, type Samples } from './dsp.ts';

/** The animals that src/modules/animals shows. Close sounds stay dry; far ones get a little of the outdoors. */

/** One stroke of a wing: a soft clap of air. */
function flap(length: number, tone: number, r: () => number): Samples {
  const x = noise(Math.round(length * RATE), r).map((v, k, a) => v * smooth(k / a.length / 0.25) * (1 - k / a.length) ** 1.6);
  return filter(filter(x, 'low', tone, 0.7), 'high', 180);
}

/** One small bird taking off: quick strokes that fade as it goes. */
function wingsSmall(seed: number): Samples {
  const r = dice(seed);
  const out = seconds(0.95);
  for (let i = 0, at = 0.01; i < 10; i++, at += 0.066 + i * 0.002) add(out, flap(0.05, mix(1500, 2300, r()), r), at, 1 - i / 11);
  return out;
}

/** Pigeons going up together: a clatter that spreads out. Pigeons clap their wings on the way up. */
function wingsFlock(seed: number): Samples {
  const r = dice(seed);
  const out = seconds(2.6);
  for (let bird = 0; bird < 14; bird++) {
    const start = 0.02 + r() ** 1.5 * 0.55;
    const beat = mix(0.088, 0.115, r());
    const near = mix(0.3, 1, r());
    for (let i = 0; i < 16; i++) {
      const at = start + i * beat + r() * 0.006;
      if (at > 2.4) break;
      const fade = near * (1 - i / 17) ** 1.2;
      add(out, flap(0.06, mix(1300, 2600, r()), r), at, fade);
      if (i < 5) add(out, filter(noise(220, r).map((v, k) => v * (1 - k / 220) ** 2), 'band', mix(1500, 2300, r()), 1), at, fade * 1.3);
    }
  }
  return outdoors(out, 0.3, 0.4, r);
}

/** Smooth-coated otters: high, bright chirps, one answering another. */
function otter(seed: number): Samples {
  const r = dice(seed);
  const out = seconds(1.9);
  const calls = 3 + Math.floor(r() * 3);
  for (let i = 0, at = 0.03; i < calls && at < 1.5; i++) {
    const f = mix(2500, 3500, r());
    const length = mix(0.11, 0.2, r());
    add(out, whistle({
      length, pitch: curve([[0, f * 0.8], [0.3, f * 1.12], [0.65, f], [1, f * 0.72]]), loud: curve([[0, 0], [0.18, 1], [0.6, 0.75], [1, 0]]),
      overtones: [0.45, 0.2, 0.08], shake: [0.018, 38], breath: 0.06,
    }, r), at, mix(0.55, 1, r()));
    at += length + mix(0.06, 0.24, r());
  }
  return outdoors(out, 0.35, 0.4, r);
}

/** Something the size of an otter slipping into the water. */
function splash(seed: number): Samples {
  const r = dice(seed);
  const out = seconds(1.3);
  const burst = noise(Math.round(0.75 * RATE), r).map((v, k) => v * smooth(k / RATE / 0.012) * Math.exp((-k / RATE) * 7));
  add(out, filter(filter(burst, 'low', 2600, 0.6), 'high', 260), 0.02, 1);
  add(out, whistle({ length: 0.16, pitch: curve([[0, 230], [1, 420]]), loud: (t) => Math.exp(-3 * t) * smooth(t / 0.1) }, r), 0.05, 0.5);
  for (let k = 0; k < 26; k++) {
    const f = mix(600, 2600, r() ** 1.4);
    add(out, whistle({ length: mix(0.02, 0.06, r()), pitch: curve([[0, f], [1, f * 1.3]]), loud: (t) => Math.exp(-4 * t) * smooth(t / 0.08) }, r), 0.1 + r() ** 1.5 * 0.95, mix(0.05, 0.2, r()));
  }
  return outdoors(out, 0.25, 0.3, r);
}

/** A voice from a throat: a buzz of harmonics shaped by a mouth that opens and closes. */
function voice(length: number, pitch: (t: number) => number, loud: (t: number) => number, mouth: (t: number) => readonly [number, number][], breath: number, r: () => number): Samples {
  const out = seconds(length);
  let phase = 0;
  let air = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / out.length;
    const f = pitch(t) * (1 + 0.006 * Math.sin((i / RATE) * 2 * Math.PI * 6.2));
    phase += f / RATE;
    const shape = mouth(t);
    let v = 0;
    for (let h = 1; h * f < 9000; h++) {
      let gain = 0.03;
      for (const [centre, width] of shape) gain += Math.exp(-(((h * f - centre) / width) ** 2));
      v += (gain / h ** 0.55) * Math.sin(2 * Math.PI * phase * h);
    }
    air = air * 0.5 + (r() * 2 - 1) * 0.5;
    out[i] = (v + air * breath) * loud(t) * Math.min(1, (length - i / RATE) / 0.02);
  }
  return out;
}

/** "Mee-ow": the mouth opens on the way through and closes again. */
function meow(seed: number): Samples {
  const r = dice(seed);
  const base = mix(520, 640, r());
  const length = mix(0.55, 0.8, r());
  const first = curve([[0, 480], [0.28, 850], [0.55, 1350], [1, 750]]);
  const second = curve([[0, 2700], [0.3, 2500], [0.6, 1900], [1, 1300]]);
  const x = voice(length, curve([[0, base * 0.86], [0.3, base * 1.12], [0.55, base * 1.06], [1, base * 0.72]]), curve([[0, 0], [0.14, 0.7], [0.45, 1], [0.8, 0.5], [1, 0]]),
    (t) => [[first(t), 330], [second(t), 420], [3900, 500]], 0.05, r);
  return outdoors(x, 0.2, 0.25, r);
}

/** Purring runs through breathing out and in, about 26 beats a second. */
function purr(): Samples {
  const r = dice(931);
  const n = seconds(3).length;
  const beats = seconds(3);
  for (let at = 0.01; at < 2.97; at += (1 / 26) * mix(0.96, 1.04, r())) {
    const out = at < 1.55;
    const t = out ? at / 1.55 : (at - 1.55) / 1.45;
    add(beats, noise(420, r).map((v, k) => (v * 0.6 + 1) * Math.exp(-k / 90)), at, (out ? 1 : 0.62) * Math.sin(Math.PI * Math.min(1, Math.max(0, t))) ** 0.5);
  }
  const x = new Float32Array(n);
  for (const [f, q, gain] of [[95, 1, 1], [240, 1.4, 0.7], [620, 1.5, 0.4], [1500, 1.2, 0.2]] as const) add(x, filter(beats, 'band', f, q), 0, gain);
  return x;
}

/** Little egret: a harsh, nasal "kraak". */
function egret(seed: number): Samples {
  const r = dice(seed);
  const length = mix(0.38, 0.52, r());
  const x = voice(length, curve([[0, 175], [0.3, 205], [1, 150]]), curve([[0, 0], [0.1, 1], [0.7, 0.8], [1, 0]]), () => [[900, 300], [1750, 380], [2900, 600]], 0.9, r);
  const rough = x.map((v, i) => v * (0.45 + 0.55 * Math.abs(Math.sin((i / RATE) * Math.PI * 47))));
  return outdoors(filter(rough, 'high', 380), 0.35, 0.4, r);
}

export const animals: Record<string, () => Samples> = {
  'wings-small-1': () => toPeak(wingsSmall(901), 0.6),
  'wings-small-2': () => toPeak(wingsSmall(902), 0.6),
  'wings-flock-1': () => toPeak(wingsFlock(903), 0.75),
  'otter-squeak-1': () => toPeak(otter(911), 0.75),
  'otter-squeak-2': () => toPeak(otter(912), 0.75),
  'otter-squeak-3': () => toPeak(otter(913), 0.75),
  'splash-1': () => toPeak(splash(921), 0.75),
  'splash-2': () => toPeak(splash(922), 0.75),
  'cat-meow-1': () => toPeak(meow(932), 0.75),
  'cat-meow-2': () => toPeak(meow(933), 0.75),
  'cat-purr-1': () => toPeak(purr(), 0.7),
  'egret-croak-1': () => toPeak(egret(941), 0.75),
  'egret-croak-2': () => toPeak(egret(942), 0.75),
};
