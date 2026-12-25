import { RATE, add, curve, dice, mix, outdoors, seconds, toPeak, whistle, type Samples } from './dsp.ts';

/**
 * Singapore's street and garden birds, written from descriptions of their calls
 * and knowledge of what they sound like. See README.md for what is judged.
 */

/** Asian koel: "ko-EL, ko-EL", each one higher and louder, until it breaks off. */
function koel(seed: number, calls: number): Samples {
  const r = dice(seed);
  const out = seconds(calls * 0.98 + 0.6);
  let at = 0.05;
  for (let i = 0; i < calls; i++) {
    const t = i / (calls - 1);
    const top = mix(1130, 1640, t ** 0.85) * (1 + (r() - 0.5) * 0.02);
    const length = mix(0.62, 0.54, t);
    const call = whistle({
      length,
      // A short low "ko", then a leap and a swell on "EL" that sags at the end.
      pitch: curve([[0, top * 0.66], [0.2, top * 0.7], [0.3, top * 0.74], [0.47, top * 0.97], [0.68, top], [0.88, top * 0.96], [1, top * 0.83]]),
      loud: curve([[0, 0], [0.07, 0.42], [0.22, 0.4], [0.29, 0.2], [0.45, 0.85], [0.62, 1], [0.84, 0.7], [1, 0]]),
      overtones: [0.16 + t * 0.16, 0.05 + t * 0.08, 0.02 + t * 0.03],
      breath: 0.025,
    }, r);
    add(out, call, at, mix(0.35, 1, t ** 0.8));
    at += mix(1.0, 0.8, t);
  }
  return outdoors(out.slice(0, Math.round((at + 0.05) * RATE)), 0.5, 0.7, r);
}

/** Javan myna: a jumble of short harsh notes, most said two or three times. */
function myna(seed: number): Samples {
  const r = dice(seed);
  const out = seconds(3.4);
  let at = 0.04;
  while (at < 2.2) {
    const kind = Math.floor(r() * 5);
    const times = 1 + Math.floor(r() * 3);
    const f = mix(1500, 2900, r());
    const length = mix(0.07, 0.17, r());
    const bend = mix(0.7, 1.5, r());
    for (let k = 0; k < times; k++) {
      const voice = kind === 0
        // Creaky "krrk".
        ? whistle({ length: length * 1.3, pitch: curve([[0, f * 0.5], [0.5, f * 0.58], [1, f * 0.45]]), loud: curve([[0, 0], [0.15, 1], [0.7, 0.8], [1, 0]]), overtones: [0.8, 0.6, 0.45, 0.3, 0.2], rasp: [0.85, mix(70, 115, r())], breath: 0.35 }, r)
        : kind === 1
          // Clear falling whistle.
          ? whistle({ length: length * 1.7, pitch: curve([[0, f * 1.35], [0.35, f * 1.25], [1, f * 0.8]]), loud: curve([[0, 0], [0.2, 1], [0.6, 0.7], [1, 0]]), overtones: [0.12, 0.04], breath: 0.03 }, r)
          // Chirps up or down.
          : whistle({ length, pitch: curve([[0, f], [0.45, f * bend], [1, f * mix(0.8, 1.2, r())]]), loud: curve([[0, 0], [0.2, 1], [0.65, 0.75], [1, 0]]), overtones: [0.42, 0.24, 0.12], rasp: [r() * 0.5, 140], breath: 0.12 }, r);
      add(out, voice, at, mix(0.55, 1, r()) * (kind === 0 ? 0.42 : 0.8));
      at += length * (kind < 2 ? 1.8 : 1.35) + 0.02;
    }
    at += mix(0.03, 0.22, r());
  }
  return outdoors(out.slice(0, Math.round((at + 0.05) * RATE)), 0.4, 0.4, r);
}

/** What a myna says to someone close by: two or three small, clear notes. */
function mynaChirp(seed: number): Samples {
  const r = dice(seed);
  const out = seconds(0.7);
  const f = mix(1900, 2500, r());
  for (let i = 0, at = 0.02; i < 2 + Math.floor(r() * 2); i++, at += 0.17) {
    add(out, whistle({ length: 0.1, pitch: curve([[0, f], [0.4, f * 1.25], [1, f * 0.9]]), loud: curve([[0, 0], [0.25, 1], [1, 0]]), overtones: [0.3, 0.14, 0.05], breath: 0.06 }, r), at, i ? 0.8 : 1);
  }
  return out;
}

/** Black-naped oriole: rich, fluting whistles, "wee-wee-wee-leeow". */
function oriole(seed: number): Samples {
  const r = dice(seed);
  const notes = 3 + Math.floor(r() * 2);
  const base = mix(1500, 1850, r());
  const out = seconds(2.2);
  let at = 0.05;
  for (let i = 0; i < notes; i++) {
    const last = i === notes - 1;
    const f = base * (last ? 1.12 : mix(0.88, 1.15, r()));
    const length = last ? 0.44 : mix(0.13, 0.21, r());
    add(out, whistle({
      length,
      pitch: last ? curve([[0, f * 0.86], [0.25, f * 1.22], [0.6, f], [1, f * 0.64]]) : curve([[0, f * 0.86], [0.5, f * 1.1], [1, f * 0.94]]),
      loud: curve([[0, 0], [0.22, 1], [0.7, 0.8], [1, 0]]),
      overtones: [0.2, 0.06], breath: 0.02,
    }, r), at, last ? 1 : 0.75);
    at += length + mix(0.03, 0.08, r());
  }
  return outdoors(out.slice(0, Math.round(at * RATE)), 0.55, 0.7, r);
}

/** Common tailorbird: a tiny bird with a loud, endless "chee-up, chee-up". */
function tailorbird(seed: number): Samples {
  const r = dice(seed);
  const calls = 9 + Math.floor(r() * 5);
  const f = mix(3500, 4100, r());
  const out = seconds(calls * 0.3 + 0.3);
  for (let i = 0; i < calls; i++) {
    const at = 0.04 + i * 0.285 + r() * 0.012;
    const gain = Math.min(1, 0.5 + i * 0.15);
    add(out, whistle({ length: 0.075, pitch: curve([[0, f * 0.85], [0.6, f * 1.32], [1, f * 1.2]]), loud: curve([[0, 0], [0.4, 1], [1, 0]]), overtones: [0.25, 0.08] }, r), at, gain * 0.8);
    add(out, whistle({ length: 0.095, pitch: curve([[0, f * 1.25], [0.4, f], [1, f * 0.66]]), loud: curve([[0, 0], [0.25, 1], [1, 0]]), overtones: [0.3, 0.1] }, r), at + 0.082, gain);
  }
  return outdoors(out, 0.3, 0.35, r);
}

/** Olive-backed sunbird: thin, quick chirps, some of them rising. */
function sunbird(seed: number): Samples {
  const r = dice(seed);
  const out = seconds(2.4);
  let at = 0.04;
  while (at < 1.9) {
    const f = mix(4300, 5600, r());
    const up = r() < 0.4;
    const length = up ? 0.13 : 0.06;
    add(out, whistle({ length, pitch: up ? curve([[0, f * 0.82], [1, f * 1.2]]) : curve([[0, f * 1.12], [1, f * 0.85]]), loud: curve([[0, 0], [0.3, 1], [1, 0]]), overtones: [0.12] }, r), at, mix(0.5, 1, r()));
    at += length + mix(0.07, 0.2, r());
  }
  return outdoors(out, 0.25, 0.3, r);
}

/** Spotted dove: a soft, low "ku-kuroo-kuu". */
function dove(seed: number): Samples {
  const r = dice(seed);
  const f = mix(490, 560, r());
  const out = seconds(3.6);
  for (let k = 0; k < 2; k++) {
    let at = 0.05 + k * 1.75;
    for (const [length, high, gain] of [[0.17, 0.96, 0.6], [0.42, 1.08, 1], [0.36, 0.97, 0.75]] as const) {
      const purr = length > 0.4;
      add(out, whistle({
        length, pitch: curve([[0, f * high * 0.9], [0.3, f * high * 1.03], [1, f * high * 0.92]]),
        loud: curve([[0, 0], [0.25, 1], [0.75, 0.8], [1, 0]]), overtones: [0.13, 0.03],
        ...(purr ? { rasp: [0.55, 24] as const } : {}), breath: 0.03,
      }, r), at, gain);
      at += length + 0.09;
    }
  }
  return outdoors(out, 0.4, 0.5, r);
}

/** Yellow-vented bulbul: a short, cheerful bubble of notes. */
function bulbul(seed: number): Samples {
  const r = dice(seed);
  const out = seconds(1.3);
  let at = 0.04;
  const n = 5 + Math.floor(r() * 4);
  for (let i = 0; i < n; i++) {
    const f = mix(1700, 2700, r());
    const length = mix(0.05, 0.1, r());
    add(out, whistle({ length, pitch: curve([[0, f * 1.15], [0.5, f * mix(0.75, 1.3, r())], [1, f * 0.85]]), loud: curve([[0, 0], [0.3, 1], [1, 0]]), overtones: [0.3, 0.12], breath: 0.05 }, r), at, mix(0.6, 1, r()));
    at += length + mix(0.008, 0.035, r());
  }
  return outdoors(out.slice(0, Math.round((at + 0.05) * RATE)), 0.35, 0.4, r);
}

export const birds: Record<string, () => Samples> = {
  'koel-1': () => toPeak(koel(11, 8), 0.8),
  'koel-2': () => toPeak(koel(12, 6), 0.8),
  'koel-3': () => toPeak(koel(13, 10), 0.8),
  ...Object.fromEntries([1, 2, 3, 4, 5, 6].map((n) => [`myna-${n}`, () => toPeak(myna(100 + n * 7), 0.8)])),
  // Not "myna-", which the trees use for ordinary calls.
  ...Object.fromEntries([1, 2, 3].map((n) => [`tame-myna-${n}`, () => toPeak(mynaChirp(170 + n), 0.7)])),
  ...Object.fromEntries([1, 2, 3].map((n) => [`oriole-${n}`, () => toPeak(oriole(200 + n * 7), 0.8)])),
  ...Object.fromEntries([1, 2].map((n) => [`tailorbird-${n}`, () => toPeak(tailorbird(300 + n), 0.8)])),
  ...Object.fromEntries([1, 2].map((n) => [`sunbird-${n}`, () => toPeak(sunbird(400 + n), 0.8)])),
  ...Object.fromEntries([1, 2].map((n) => [`dove-${n}`, () => toPeak(dove(500 + n), 0.8)])),
  ...Object.fromEntries([1, 2].map((n) => [`bulbul-${n}`, () => toPeak(bulbul(600 + n), 0.8)])),
};
