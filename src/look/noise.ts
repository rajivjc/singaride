import { freePicture } from './free.ts';
import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RGBAFormat, RepeatWrapping, UnsignedByteType } from 'three';

/** A power of two. */
const SIZE = 256;

/** The same numbers every time, so screenshots can be compared. */
function randomFrom(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Smooth noise that repeats, summed over octaves that start at `cells` across. */
function layered(cells: number, octaves: number, fade: number, random: () => number): Float32Array {
  const out = new Float32Array(SIZE * SIZE);
  let weight = 1;
  for (let o = 0; o < octaves; o++, cells *= 2, weight *= fade) {
    const n = Math.min(cells, SIZE);
    const grid = Float32Array.from({ length: n * n }, random);
    for (let y = 0; y < SIZE; y++) {
      const gy = (y / SIZE) * n;
      const y0 = Math.floor(gy);
      const fy = gy - y0;
      const sy = fy * fy * (3 - 2 * fy);
      const row0 = (y0 % n) * n;
      const row1 = ((y0 + 1) % n) * n;
      for (let x = 0; x < SIZE; x++) {
        const gx = (x / SIZE) * n;
        const x0 = Math.floor(gx);
        const fx = gx - x0;
        const sx = fx * fx * (3 - 2 * fx);
        const x1 = (x0 + 1) % n;
        const top = grid[row0 + x0]! * (1 - sx) + grid[row0 + x1]! * sx;
        const bottom = grid[row1 + x0]! * (1 - sx) + grid[row1 + x1]! * sx;
        out[y * SIZE + x]! += (top * (1 - sy) + bottom * sy) * weight;
      }
    }
  }
  return stretch(out);
}

function stretch(values: Float32Array): Float32Array {
  let lo = Infinity;
  let hi = -Infinity;
  for (const v of values) {
    lo = Math.min(lo, v);
    hi = Math.max(hi, v);
  }
  return values.map((v) => (v - lo) / (hi - lo));
}

function texture(name: string, pixel: (i: number, x: number, y: number) => [number, number, number, number]): DataTexture {
  const data = new Uint8Array(SIZE * SIZE * 4);
  for (let y = 0, i = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++, i++) {
      data.set(pixel(i, x, y).map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255)), i * 4);
    }
  }
  const t = new DataTexture(data, SIZE, SIZE, RGBAFormat, UnsignedByteType);
  t.name = name;
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  freePicture(t);
  return t;
}

const wrap = (n: number): number => ((n % SIZE) + SIZE) % SIZE;

let ground: DataTexture | undefined;

/** Shared by the ground and the grass blades, so their colours line up. */
export function groundNoise(): DataTexture {
  ground ??= makeGroundNoise();
  return ground;
}

/** r: soft blotches. g: fine grain. b, a: which way the grain slopes, 0.5 being flat. */
function makeGroundNoise(): DataTexture {
  const random = randomFrom(8);
  const soft = layered(4, 6, 0.55, random);
  const grain = layered(48, 3, 0.8, random);
  return texture('ground-noise', (i, x, y) => {
    const dx = grain[y * SIZE + wrap(x + 1)]! - grain[y * SIZE + wrap(x - 1)]!;
    const dy = grain[wrap(y + 1) * SIZE + x]! - grain[wrap(y - 1) * SIZE + x]!;
    return [soft[i]!, grain[i]!, 0.5 + dx, 0.5 + dy];
  });
}

/** r, g: slope of small wind waves, 0.5 being flat. b: their height. */
export function waveNoise(): DataTexture {
  const random = randomFrom(21);
  const waves = Array.from({ length: 56 }, (_, i) => {
    const size = 3 + 26 * (i / 56) ** 1.4;
    // Mostly one way, as if the wind came off the sea.
    const angle = 0.7 + (random() + random() - 1) * 1.5;
    const kx = Math.round(Math.cos(angle) * size);
    const ky = Math.round(Math.sin(angle) * size);
    return { kx, ky, phase: random() * Math.PI * 2, height: 1 / Math.max(1, Math.hypot(kx, ky)) ** 1.15 };
  });
  const height = new Float32Array(SIZE * SIZE);
  const sx = new Float32Array(SIZE * SIZE);
  const sy = new Float32Array(SIZE * SIZE);
  const up = new Float64Array(SIZE);
  const slope = new Float64Array(SIZE);
  for (const w of waves) {
    // Each wave fits the picture a whole number of times, so it only ever has SIZE different heights.
    for (let k = 0; k < SIZE; k++) {
      const at = (k / SIZE) * Math.PI * 2 + w.phase;
      up[k] = Math.sin(at) * w.height;
      slope[k] = Math.cos(at) * w.height;
    }
    for (let y = 0, i = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++, i++) {
        const k = (w.kx * x + w.ky * y) & (SIZE - 1);
        height[i]! += up[k]!;
        sx[i]! += slope[k]! * w.kx;
        sy[i]! += slope[k]! * w.ky;
      }
    }
  }
  const steepest = Math.max(...[sx, sy].map((s) => s.reduce((m, v) => Math.max(m, Math.abs(v)), 0)));
  const tall = stretch(height);
  return texture('wave-noise', (i) => [0.5 + sx[i]! / steepest / 2, 0.5 + sy[i]! / steepest / 2, tall[i]!, 1]);
}
