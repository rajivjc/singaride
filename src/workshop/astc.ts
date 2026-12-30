/**
 * Packs pictures into a quarter of their memory, in the ASTC format that phones read as they draw.
 * Every 4 by 4 pixels become 16 bytes: two colours, and how far each pixel is from one to the
 * other. That is made for flat patterns with sharp edges, like the masks in buildings/art.ts,
 * and is nearly exact for them. For anything else a common packer does better.
 *
 * The format: https://registry.khronos.org/DataFormat/specs/1.3/dataformat.1.3.html#ASTC
 */
export const BLOCK = 16;

/** How far along the way the six steps are, in 64ths, and the number each has in the file. */
const STEPS = [0, 12, 25, 39, 52, 64] as const;
const CODES = [0, 2, 4, 5, 3, 1] as const;
/** The same for three steps, where one channel goes its own way. */
const FEW = [0, 32, 64] as const;

/** Five numbers from 0 to 2 are stored in 8 bits. This is the way back, as in the specification. */
function unpackTrits(t: number): number[] {
  const bit = (i: number): number => (t >> i) & 1;
  let [c, t4, t3]: number[] = [0, 0, 0];
  if (((t >> 2) & 7) === 7) {
    c = ((t >> 5) << 2) | (t & 3);
    t4 = t3 = 2;
  } else {
    c = t & 31;
    if (((t >> 5) & 3) === 3) [t4, t3] = [2, bit(7)];
    else [t4, t3] = [bit(7), (t >> 5) & 3];
  }
  const at = (i: number): number => (c! >> i) & 1;
  if ((c! & 3) === 3) return [(at(3) << 1) | (at(2) & ~at(3) & 1), at(4), 2, t3!, t4!];
  if (((c! >> 2) & 3) === 3) return [c! & 3, 2, 2, t3!, t4!];
  return [(at(1) << 1) | (at(0) & ~at(1) & 1), (c! >> 2) & 3, at(4), t3!, t4!];
}
const TRITS = new Uint8Array(243);
for (let t = 255; t >= 0; t--) TRITS[unpackTrits(t).reduceRight((sum, n) => sum * 3 + n, 0)] = t;
/** How many of the 8 bits follow each of the five numbers. */
const SHARES = [2, 2, 1, 2, 1] as const;

const block = new Uint8Array(BLOCK);
function put(at: number, value: number, bits: number): void {
  for (let i = 0; i < bits; i++) if ((value >> i) & 1) block[(at + i) >> 3]! |= 1 << ((at + i) & 7);
}

/** Numbers up to 2, each with `bits` more bits below it. They are written backwards from the end. */
function putWeights(codes: ArrayLike<number>, count: number, bits: number): void {
  let at = 127;
  const write = (value: number, n: number): void => {
    for (let i = 0; i < n; i++, at--) if ((value >> i) & 1) block[at >> 3]! |= 1 << (at & 7);
  };
  for (let i = 0; i < count; i += 5) {
    let sum = 0;
    for (let k = 4; k >= 0; k--) sum = sum * 3 + (i + k < count ? codes[i + k]! >> bits : 0);
    let packed = TRITS[sum]!;
    for (let k = 0; k < 5 && i + k < count; k++) {
      write(codes[i + k]! & ((1 << bits) - 1), bits);
      write(packed, SHARES[k]!);
      packed >>= SHARES[k]!;
    }
  }
}

// Kept, because this runs about a million times.
const near = new Uint8Array(16);
const best = new Uint8Array(32);
const steps = new Uint8Array(32);
const from = new Uint8Array(4);
const to = new Uint8Array(4);
const bestFrom = new Uint8Array(4);
const bestTo = new Uint8Array(4);

/** All four channels. Each is a bit. */
const ALL = 15;
let [start, end] = [0, 0];

// The loops over the channels are written out in these two, which makes packing twice as fast.

/** Finds the two pixels furthest apart in these channels, and leaves where they begin in `start` and `end`. */
function furthest(p: Uint8Array, channels: number): void {
  const [m0, m1, m2, m3] = [channels & 1, (channels >> 1) & 1, (channels >> 2) & 1, channels >> 3];
  end = 0;
  for (let round = 0; round < 2; round++) {
    start = end;
    const a0 = p[start]!;
    const a1 = p[start + 1]!;
    const a2 = p[start + 2]!;
    const a3 = p[start + 3]!;
    let most = -1;
    for (let i = 0; i < 64; i += 4) {
      const d0 = p[i]! - a0;
      const d1 = p[i + 1]! - a1;
      const d2 = p[i + 2]! - a2;
      const d3 = p[i + 3]! - a3;
      const d = m0 * d0 * d0 + m1 * d1 * d1 + m2 * d2 * d2 + m3 * d3 * d3;
      if (d > most) {
        most = d;
        end = i;
      }
    }
  }
}

/** Finds the nearest step for every pixel of `p` between `from` and `to` in these channels. Returns how far off that is, squared, and stops above `limit`. */
function fit(p: Uint8Array, ways: readonly number[], channels: number, offset: number, stride: number, limit: number): number {
  const [m0, m1, m2, m3] = [channels & 1, (channels >> 1) & 1, (channels >> 2) & 1, channels >> 3];
  const a0 = from[0]!;
  const a1 = from[1]!;
  const a2 = from[2]!;
  const a3 = from[3]!;
  const d0 = m0 * (to[0]! - a0);
  const d1 = m1 * (to[1]! - a1);
  const d2 = m2 * (to[2]! - a2);
  const d3 = m3 * (to[3]! - a3);
  const length = d0 * d0 + d1 * d1 + d2 * d2 + d3 * d3;
  const last = ways.length - 1;
  let off = 0;
  for (let i = 0, at = offset; i < 64; i += 4, at += stride) {
    const p0 = p[i]! - a0;
    const p1 = p[i + 1]! - a1;
    const p2 = p[i + 2]! - a2;
    const p3 = p[i + 3]! - a3;
    let k = 0;
    if (length) {
      k = Math.round(((p0 * d0 + p1 * d1 + p2 * d2 + p3 * d3) / length) * last);
      if (k < 0) k = 0;
      else if (k > last) k = last;
    }
    steps[at] = k;
    const w = ways[k]! / 64;
    const e0 = p0 - d0 * w;
    const e1 = p1 - d1 * w;
    const e2 = p2 - d2 * w;
    const e3 = p3 - d3 * w;
    off += m0 * e0 * e0 + m1 * e1 * e1 + m2 * e2 * e2 + m3 * e3 * e3;
    if (off > limit) return off;
  }
  return off;
}

const seven = (v: number): number => {
  const q = Math.min(127, Math.round((v * 127) / 255));
  return (q << 1) | (q >> 6);
};

/** Squared error of a whole block that nobody can see: about 4 of 255 in one channel. */
const FINE = 16 * 16;

/** A block of one colour, that of the first pixel. */
function flat(p: Uint8Array, out: Uint8Array, at: number): void {
  out[at] = 0xfc;
  out[at + 1] = 0xfd;
  for (let i = 2; i < 8; i++) out[at + i] = 255;
  for (let c = 0; c < 4; c++) out[at + 8 + c * 2] = out[at + 9 + c * 2] = p[c]!;
}

/** Packs 16 pixels of red, green, blue and alpha, row by row. */
export function packBlock(p: Uint8Array, out: Uint8Array, at: number): void {
  let even = true;
  for (let i = 4; i < 64 && even; i++) even = p[i] === p[i & 3];
  if (even) {
    flat(p, out, at);
    return;
  }
  block.fill(0);
  furthest(p, ALL);
  for (let c = 0; c < 4; c++) [from[c], to[c]] = [p[start + c]!, p[end + c]!];
  let least = fit(p, STEPS, ALL, 0, 1, Infinity);
  let alone = -1;
  best.set(steps);
  bestFrom.set(from);
  bestTo.set(to);
  // The two colours that suit those steps best are seldom pixels themselves.
  for (let round = 0; round < 2 && least > FINE; round++) {
    let [aa, ab, bb] = [0, 0, 0];
    for (let i = 0; i < 16; i++) {
      const w = STEPS[best[i]!]! / 64;
      aa += (1 - w) * (1 - w);
      ab += (1 - w) * w;
      bb += w * w;
    }
    const whole = aa * bb - ab * ab;
    if (whole < 1e-3) break;
    for (let c = 0; c < 4; c++) {
      let [a, b] = [0, 0];
      for (let i = 0; i < 16; i++) {
        const w = STEPS[best[i]!]! / 64;
        a += (1 - w) * p[i * 4 + c]!;
        b += w * p[i * 4 + c]!;
      }
      from[c] = Math.max(0, Math.min(255, Math.round((a * bb - b * ab) / whole)));
      to[c] = Math.max(0, Math.min(255, Math.round((b * aa - a * ab) / whole)));
    }
    const off = fit(p, STEPS, ALL, 0, 1, least);
    if (off >= least) break;
    least = off;
    best.set(steps);
    bestFrom.set(from);
    bestTo.set(to);
  }
  // Where three colours meet, it often helps to let one channel go its own way.
  for (let c = 0; c < 4 && least > FINE; c++) {
    let [low, high] = [255, 0];
    for (let i = 0; i < 16; i++) {
      low = Math.min(low, p[i * 4 + c]!);
      high = Math.max(high, p[i * 4 + c]!);
    }
    if (low === high) continue;
    const others = ALL ^ (1 << c);
    furthest(p, others);
    for (let k = 0; k < 4; k++) [from[k], to[k]] = k === c ? [seven(low), seven(high)] : [seven(p[start + k]!), seven(p[end + k]!)];
    let off = fit(p, FEW, others, 0, 2, least);
    if (off < least) off += fit(p, FEW, 1 << c, 1, 2, least - off);
    if (off >= least) continue;
    [least, alone] = [off, c];
    best.set(steps);
    bestFrom.set(from);
    bestTo.set(to);
  }
  // The second colour has to be the brighter one, or it means something else.
  const [first, second] = [bestFrom, bestTo];
  const turned = second[0]! + second[1]! + second[2]! < first[0]! + first[1]! + first[2]!;
  const bits = alone < 0 ? 8 : 7;
  for (let c = 0; c < 4; c++) {
    const [v, w] = turned ? [second[c]!, first[c]!] : [first[c]!, second[c]!];
    put(17 + c * 2 * bits, v >> (8 - bits), bits);
    put(17 + (c * 2 + 1) * bits, w >> (8 - bits), bits);
  }
  // Two colours with alpha.
  put(13, 12, 4);
  if (alone < 0) {
    put(0, 0x43, 11);
    for (let i = 0; i < 16; i++) near[i] = CODES[turned ? 5 - best[i]! : best[i]!]!;
    putWeights(near, 16, 1);
  } else {
    put(0, 0x451, 11);
    put(74, alone, 2);
    if (turned) for (let i = 0; i < 32; i++) best[i] = 2 - best[i]!;
    putWeights(best, 32, 0);
  }
  out.set(block, at);
}

/** Half the size, each pixel the middle of four. */
function halve(pixels: Uint8Array, size: number): Uint8Array<ArrayBuffer> {
  const half = size / 2;
  const out = new Uint8Array(half * half * 4);
  let to = 0;
  for (let y = 0; y < half; y++) {
    let i = y * 2 * size * 4;
    for (let x = 0; x < half; x++, i += 8) {
      for (let c = 0; c < 4; c++) out[to++] = (pixels[i + c]! + pixels[i + 4 + c]! + pixels[i + size * 4 + c]! + pixels[i + size * 4 + 4 + c]! + 2) >> 2;
    }
  }
  return out;
}

export interface Level {
  data: Uint8Array;
  width: number;
  height: number;
}

/** How many blocks to remember. */
const MET = 1 << 16;

export interface Packed {
  levels: Level[];
  /** The next size, not packed. */
  rest: Uint8Array<ArrayBuffer>;
}

/**
 * Packs square pictures one at a time, so that never more than one of them is there unpacked.
 * It makes `count` sizes of each, every one half the one before, and leaves the next size as it is:
 * in small copies many colours meet in every block, which this format blurs, and they are small
 * anyway. `size` is a power of two.
 */
export class Packer {
  private readonly size: number;
  private readonly packed: Packed;
  // Patterns repeat, so most blocks were packed before.
  private readonly metIn = new Uint32Array(MET * 16);
  private readonly metOut = new Uint8Array(MET * BLOCK);
  private layer = 0;

  constructor(size: number, layers: number, count: number) {
    this.size = size;
    const levels = Array.from({ length: count }, (_, i): Level => {
      const n = size >> i;
      return { data: new Uint8Array(n * n * layers), width: n, height: n };
    });
    this.packed = { levels, rest: new Uint8Array((size >> count) ** 2 * 4 * layers) };
  }

  add(pixels: Uint8Array<ArrayBuffer>): void {
    const { levels, rest } = this.packed;
    for (const { data, width } of levels) {
      this.level(new Uint32Array(pixels.buffer, pixels.byteOffset, width * width), width, data, this.layer * width * width);
      pixels = halve(pixels, width);
    }
    rest.set(pixels, this.layer * pixels.length);
    this.layer++;
  }

  done(): Packed {
    if (this.layer * this.size ** 2 !== this.packed.levels[0]!.data.length) throw new Error('Not every picture was packed');
    return this.packed;
  }

  private level(source: Uint32Array, n: number, data: Uint8Array, at: number): void {
    const { metIn, metOut } = this;
    const p = new Uint8Array(64);
    const words = new Uint32Array(p.buffer);
    for (let y = 0; y < n; y += 4) {
      for (let x = 0; x < n; x += 4, at += BLOCK) {
        let hash = 0;
        let mixed = 0;
        const first = source[y * n + x]!;
        for (let row = 0, i = 0; row < 4; row++) {
          for (let k = 0, from = (y + row) * n + x; k < 4; k++, i++) {
            const word = source[from + k]!;
            words[i] = word;
            mixed |= word ^ first;
            hash = Math.imul(hash ^ word, 0x9e3779b1) ^ (hash >>> 15);
          }
        }
        if (!mixed) {
          flat(p, data, at);
          continue;
        }
        const slot = (hash >>> 8) % MET;
        let same = 0;
        while (same < 16 && metIn[slot * 16 + same] === words[same]) same++;
        if (same < 16) {
          packBlock(p, metOut, slot * BLOCK);
          metIn.set(words, slot * 16);
        }
        for (let i = 0, from = slot * BLOCK; i < BLOCK; i++) data[at + i] = metOut[from + i]!;
      }
    }
  }
}
