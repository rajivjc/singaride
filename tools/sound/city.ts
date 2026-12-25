import { RATE, add, dice, filter, level, mix, noise, outdoors, scale, seconds, smooth, strike, toPeak, wander, whistle, curve, type Samples } from './dsp.ts';

/** Sounds that repeat without a join. Everything in them wraps round the end. */

/** Many cicadas in the trees. Each one is a fast train of clicks through a ringing body. */
export function cicadas(): Samples {
  const r = dice(21);
  const out = seconds(11);
  const n = out.length;
  for (let k = 0; k < 16; k++) {
    // Whole numbers of clicks and swells, so that each insect joins up with itself.
    const clicks = Math.round(mix(105, 235, r()) * (n / RATE));
    const swells = Math.round(mix(0.25, 0.9, r()) * (n / RATE));
    const start = r();
    const dry = new Float32Array(n);
    for (let i = 0; i < clicks; i++) {
      const at = Math.floor(((i + (r() - 0.5) * 0.16) / clicks) * n + n) % n;
      const swell = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(2 * Math.PI * (start + (i / clicks) * swells))) ** 1.5;
      dry[at]! += swell * (i % 2 ? 0.75 : 1);
    }
    const f = mix(3900, 6400, r());
    const body = filter(filter(dry, 'band', f, 13, true), 'band', f * 1.04, 5, true);
    add(out, level(body, 0.1), 0, mix(0.25, 1, r() ** 2));
  }
  const air = filter(filter(noise(n, r), 'band', 5200, 1.2, true), 'high', 2500, 0.7, true);
  add(out, level(air, 0.05), 0);
  return level(out, 0.13);
}

/** One cicada close by: it winds up, rattles and runs down. */
function cicada(seed: number): Samples {
  const r = dice(seed);
  const out = seconds(6.5);
  const f = mix(4200, 5200, r());
  let at = 0.02;
  while (at < 6.2) {
    const t = at / 6.3;
    const swell = smooth(t / 0.3) * smooth((1 - t) / 0.18);
    out[Math.floor(at * RATE)] = swell * (0.8 + r() * 0.2) * (Math.sin(2 * Math.PI * 7.5 * at) > -0.4 ? 1 : 0.35);
    at += 1 / (mix(70, 190, smooth(t / 0.35)) * (1 + (r() - 0.5) * 0.05));
  }
  return outdoors(filter(filter(out, 'band', f, 12), 'band', f * 1.07, 6), 0.3, 0.3, r);
}

/** Wind in rain trees and palms. */
export function leaves(): Samples {
  const r = dice(31);
  const n = seconds(10).length;
  const gust = wander(n, 0.5, r);
  const flicker = wander(n, 9, r);
  const soft = filter(filter(noise(n, r), 'band', 1900, 0.5, true), 'low', 5200, 0.7, true);
  const crisp = filter(noise(n, r), 'band', 5200, 0.8, true);
  return level(soft.map((v, i) => v * (0.25 + gust[i]!) + crisp[i]! * gust[i]! ** 2 * (0.2 + flicker[i]!) * 0.7), 0.1);
}

/** Water slapping a sea wall: small waves, each with a few bubbles. */
export function lapping(): Samples {
  const r = dice(41);
  const out = seconds(14);
  const n = out.length;
  const swell = wander(n, 0.6, r);
  const wash = filter(filter(noise(n, r), 'low', 900, 0.6, true), 'high', 140, 0.7, true);
  for (let i = 0; i < n; i++) out[i]! += wash[i]! * (0.05 + 0.16 * swell[i]! ** 2);
  for (let at = 0; at < 13.6; at += mix(0.55, 1.7, r())) {
    const size = mix(0.4, 1, r());
    const slap = noise(Math.round(mix(0.25, 0.55, r()) * RATE), r).map((v, i, a) => v * smooth(i / (0.05 * RATE)) * (1 - i / a.length) ** 2.2);
    add(out, filter(filter(slap, 'low', mix(700, 1700, r()), 0.8), 'high', 220), at, size * 0.6, true);
    const bubbles = 3 + Math.floor(r() * 9 * size);
    for (let k = 0; k < bubbles; k++) {
      // A bubble rings at a pitch set by its size, rising as it nears the surface.
      const f = mix(330, 1500, r() ** 1.7);
      const length = mix(0.03, 0.11, r()) * (500 / f + 0.5);
      add(out, whistle({ length, pitch: curve([[0, f], [1, f * mix(1.05, 1.5, r())]]), loud: (t) => Math.exp(-5 * t) * smooth(t / 0.06) }, r), at + 0.05 + r() ** 1.4 * 0.6, mix(0.04, 0.17, r()) * size, true);
    }
  }
  return level(out, 0.1);
}

interface Engine { length: number; firing: number; cylinders: number; growl: number; clatter: number; tyres: number; hum: number; seed: number; average: number }
/** An engine at a steady speed. The app speeds it up and slows it down. */
function engine(e: Engine): Samples {
  const r = dice(e.seed);
  const n = seconds(e.length).length;
  const beats = Math.round((e.firing * e.length) / e.cylinders) * e.cylinders;
  // No two cylinders are quite alike, which gives the throb.
  const strength = Array.from({ length: e.cylinders }, () => mix(0.7, 1, r()));
  const pops = new Float32Array(n);
  const knocks = new Float32Array(n);
  for (let i = 0; i < beats; i++) {
    const at = Math.floor(((i + (r() - 0.5) * 0.05) / beats) * n + n) % n;
    pops[at]! += strength[i % e.cylinders]! * mix(0.9, 1.1, r());
    knocks[(at + 60) % n]! += mix(0.4, 1, r());
  }
  const out = new Float32Array(n);
  for (const [f, q, gain] of [[70, 1.4, 1], [145, 2.2, 0.75], [310, 2.4, 0.4], [620, 2, 0.16]] as const) add(out, level(filter(pops, 'band', f, q, true), 0.1), 0, gain * e.growl);
  for (const [f, q, gain] of [[1500, 3, 1], [2700, 4, 0.6]] as const) add(out, level(filter(knocks, 'band', f, q, true), 0.1), 0, gain * e.clatter);
  const flow = wander(n, 3, r);
  const road = filter(filter(noise(n, r), 'band', 850, 0.6, true), 'low', 3500, 0.7, true).map((v, i) => v * (0.85 + 0.3 * flow[i]!));
  add(out, level(road, 0.1), 0, e.tyres);
  if (e.hum) {
    const cycles = Math.round(410 * e.length);
    for (let i = 0; i < n; i++) out[i]! += 0.05 * e.hum * (Math.sin((2 * Math.PI * cycles * i) / n) + 0.4 * Math.sin((4 * Math.PI * cycles * i) / n));
  }
  return level(out, e.average);
}
export const car = (): Samples => engine({ length: 5, firing: 62, cylinders: 4, growl: 0.45, clatter: 0.03, tyres: 1.1, hum: 0, seed: 51, average: 0.12 });
export const bus = (): Samples => engine({ length: 6, firing: 46, cylinders: 6, growl: 1.1, clatter: 0.2, tyres: 0.5, hum: 0.5, seed: 52, average: 0.13 });
export const motorbike = (): Samples => engine({ length: 4, firing: 44, cylinders: 2, growl: 1, clatter: 0.28, tyres: 0.16, hum: 0, seed: 53, average: 0.13 });
export const bumboat = (): Samples => engine({ length: 5, firing: 17, cylinders: 2, growl: 1.2, clatter: 0.12, tyres: 0.16, hum: 0, seed: 54, average: 0.13 });

const beep = (f: number, length: number, seed: number): Samples => outdoors(whistle({
  length, pitch: () => f, loud: (t) => smooth(t / 0.08) * smooth((1 - t) / 0.25), overtones: [0.05, 0.3, 0.03, 0.12],
}, dice(seed)), 0.18, 0.15, dice(seed + 1));

/** A spoon going round in a glass of kopi. */
function stir(seed: number): Samples {
  const r = dice(seed);
  const out = seconds(1.9);
  const f = mix(2300, 2700, r());
  for (let i = 0, at = 0.03; i < 9; i++, at += mix(0.13, 0.17, r())) {
    const g = f * mix(0.985, 1.015, r());
    add(out, strike([[g, 1, 0.16], [g * 2.31, 0.5, 0.09], [g * 3.87, 0.22, 0.05]], 0.25), at, mix(0.4, 1, r()));
  }
  return outdoors(out, 0.3, 0.3, r);
}
/** A cup put down on its saucer. */
function cup(seed: number): Samples {
  const r = dice(seed);
  const out = seconds(0.6);
  const f = mix(1500, 2300, r());
  for (const [at, gain] of [[0.02, 1], [0.02 + mix(0.05, 0.09, r()), 0.45], [0.16, 0.18]] as const) {
    add(out, strike([[f, 1, 0.2], [f * 1.83, 0.7, 0.14], [f * 2.76, 0.5, 0.1], [f * 4.1, 0.25, 0.05]], 0.4), at, gain);
    add(out, filter(noise(300, r).map((v, i) => v * (1 - i / 300)), 'band', 1100, 0.8), at, gain * 1.4);
  }
  return outdoors(out, 0.35, 0.3, r);
}
/** An iron spatula scraping round a wok. */
function wok(seed: number): Samples {
  const r = dice(seed);
  const out = seconds(2.1);
  for (let i = 0, at = 0.03; i < 5; i++, at += mix(0.28, 0.42, r())) {
    const scrape = noise(Math.round(0.17 * RATE), r).map((v, k, a) => v * Math.sin((Math.PI * k) / a.length) * (0.6 + 0.4 * Math.sin(k * 0.021)));
    add(out, filter(scrape, 'band', mix(2300, 3100, r()), 2), at, 1.2);
    const f = mix(820, 980, r());
    add(out, strike([[f, 0.6, 0.22], [f * 2.4, 0.45, 0.16], [f * 4.3, 0.3, 0.1]], 0.35), at + 0.16, mix(0.4, 0.8, r()));
  }
  return outdoors(out, 0.3, 0.3, r);
}
/** A bus letting the air out of its brakes. */
function airBrake(): Samples {
  const r = dice(81);
  const n = seconds(1.15).length;
  const hiss = filter(noise(n, r), 'high', 1900).map((v, i) => {
    const t = i / RATE;
    return v * smooth(t / 0.012) * (Math.exp(-t * 5.5) + 0.25 * Math.exp(-((t - 0.55) ** 2) / 0.004));
  });
  return outdoors(hiss, 0.2, 0.25, r);
}

/** The big drum at the front of a dragon boat. */
function drum(seed: number): Samples {
  const r = dice(seed);
  const skin = whistle({ length: 0.42, pitch: curve([[0, 158], [0.12, 104], [1, 92]]), loud: (t) => Math.exp(-6 * t), overtones: [0.3, 0.12] }, r);
  add(skin, filter(noise(900, r).map((v, i) => v * (1 - i / 900) ** 2), 'band', 900, 0.8), 0, 0.7);
  return outdoors(skin, 0.4, 0.5, r);
}

export const moments: Record<string, () => Samples> = {
  'cicada-1': () => toPeak(cicada(22), 0.7),
  'cicada-2': () => toPeak(cicada(23), 0.7),
  // Slow for "here is the button", quick for "cross now".
  'crossing-wait': () => toPeak(beep(950, 0.045, 61), 0.7),
  'crossing-walk': () => toPeak(beep(1900, 0.07, 62), 0.7),
  'stir-1': () => toPeak(stir(71), 0.7),
  'stir-2': () => toPeak(stir(72), 0.7),
  'cup-1': () => toPeak(cup(73), 0.7),
  'cup-2': () => toPeak(cup(74), 0.7),
  'cup-3': () => toPeak(cup(75), 0.7),
  'wok-1': () => toPeak(wok(76), 0.7),
  'drum-1': () => toPeak(drum(83), 0.75),
  'drum-2': () => toPeak(drum(84), 0.75),
  'air-brake': () => scale(toPeak(airBrake(), 0.7), 1),
};
