/**
 * Makes a .tile file smaller without changing what it says. See README.md.
 */
import { gzipSync } from 'node:zlib';
import { TILE_MAGIC, SMALL_VERSION, isRef, unpackTile, type ArrayRef, type TypedArray, type Way } from '../../src/world/tilefile.ts';

const HEADER_BYTES = 16;
const TYPES = { f32: Float32Array, i16: Int16Array, u16: Uint16Array, u8: Uint8Array, u32: Uint32Array } as const;

/** Numbers per item. The mesh arrays come first, then what stops a bike. */
const ITEMS: Record<string, number> = {
  position: 3, normal: 3, uv: 2, color: 3, index: 1,
  points: 2, heights: 2, walls: 6, circles: 5, starts: 1,
};
/** What stops a bike is stored as finely as the building tiles' meshes: 1.6 cm. */
const BLOCKERS = ['points', 'heights', 'walls', 'circles'];
const BLOCKER_SCALE = 1 / 64;

const WIDE: Way[] = [[0, 0], [1, 0], [0, 1], [1, 1], [3, 1], [4, 1]];
const BYTES: Way[] = [[0, 0], [1, 0], [3, 0], [4, 0]];
/** The best way is chosen by trying them all on this many items. */
const SAMPLE = 16_000;

/** One number of every item, stored one way. The opposite of `fromWays`. */
function store(a: TypedArray, step: number, k: number, [back, split]: Way, items = a.length / step): Uint8Array<ArrayBuffer> {
  const size = a.BYTES_PER_ELEMENT;
  const out = new Uint8Array(items * size);
  const spare = 32 - 8 * size;
  for (let i = 0; i < items; i++) {
    let v = a[i * step + k]! - (back && i >= back ? a[(i - back) * step + k]! : 0);
    // The difference as a signed number of the array's own size.
    v = (v << spare) >> spare;
    if (split && back) v = (v << 1) ^ (v >> 31);
    for (let b = 0; b < size; b++) out[split ? b * items + i : i * size + b] = v >>> (8 * b);
  }
  return out;
}

function best(a: TypedArray, step: number, k: number): Way {
  const items = Math.min(a.length / step, SAMPLE);
  const ways = a.BYTES_PER_ELEMENT === 1 ? BYTES : WIDE;
  const sizes = ways.map((way) => gzipSync(store(a, step, k, way, items)).length);
  return ways[sizes.indexOf(Math.min(...sizes))]!;
}

function rounded(a: TypedArray, scale: number): Int16Array<ArrayBuffer> | null {
  const out = new Int16Array(a.length);
  for (let i = 0; i < a.length; i++) {
    const v = Math.round(a[i]! / scale);
    if (!(Math.abs(v) <= 32767)) return null;
    out[i] = v;
  }
  return out;
}

/** The numbers of an array as they were before any packing, in its stored type. */
type Raw = (ref: ArrayRef) => TypedArray;

function readRaw(buffer: ArrayBuffer, base: number): Raw {
  return ({ $, at, n, step }) => {
    const a = new TYPES[$](buffer.slice(base + at, base + at + n * TYPES[$].BYTES_PER_ELEMENT));
    if (step === undefined) return a;
    const out = new TYPES[$](n);
    const items = n / step;
    for (let k = 0; k < step; k++) for (let i = 0; i < items; i++) out[i * step + k] = a[k * items + i]! + (i ? out[(i - 1) * step + k]! : 0);
    return out;
  };
}

/** `plain` is an uncompressed version 1 file. */
export function shrink(plain: ArrayBuffer): Uint8Array<ArrayBuffer> {
  const view = new DataView(plain);
  const jsonSize = view.getUint32(8, true);
  const raw = readRaw(plain, HEADER_BYTES + jsonSize);
  const parts: Uint8Array[] = [];
  let size = 0;
  const put = (bytes: Uint8Array): number => {
    const at = size;
    parts.push(bytes);
    size += bytes.length;
    const gap = -size & 3;
    if (gap) parts.push(new Uint8Array(gap));
    size += gap;
    return at;
  };

  const pack = (ref: ArrayRef, name: string): ArrayRef => {
    let a = raw(ref);
    let { $: type, scale } = ref;
    if (type === 'f32' && BLOCKERS.includes(name)) {
      const whole = rounded(a, BLOCKER_SCALE);
      if (whole) [a, type, scale] = [whole, 'i16', BLOCKER_SCALE];
    }
    const step = ITEMS[name];
    const out: ArrayRef = { $: type, at: 0, n: a.length, ...(scale === undefined ? {} : { scale }) };
    if (type === 'f32' || step === undefined || a.length === 0 || a.length % step) {
      out.at = put(new Uint8Array(a.buffer, a.byteOffset, a.byteLength));
      return out;
    }
    out.ways = Array.from({ length: step }, (_, k) => best(a, step, k));
    const whole = new Uint8Array(a.byteLength);
    out.ways.forEach((way, k) => whole.set(store(a, step, k, way), (k * a.byteLength) / step));
    out.at = put(whole);
    return out;
  };
  const walk = (v: unknown, name = ''): unknown => {
    if (isRef(v)) return pack(v, name);
    if (Array.isArray(v)) return v.map((x) => walk(x));
    if (typeof v !== 'object' || v === null) return v;
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x, k)]));
  };

  const { data, ...arrays } = JSON.parse(new TextDecoder().decode(new Uint8Array(plain, HEADER_BYTES, jsonSize))) as { data?: unknown };
  const json = new TextEncoder().encode(JSON.stringify({ ...(walk(arrays) as object), data }));
  const newJsonSize = (json.length + 3) & ~3;
  const out = new Uint8Array(HEADER_BYTES + newJsonSize + size).fill(0x20, HEADER_BYTES, HEADER_BYTES + newJsonSize);
  const header = new DataView(out.buffer);
  [TILE_MAGIC, SMALL_VERSION, newJsonSize, size].forEach((v, i) => header.setUint32(i * 4, v, true));
  out.set(json, HEADER_BYTES);
  let at = HEADER_BYTES + newJsonSize;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return new Uint8Array(gzipSync(out, { level: 9 }));
}

/** Throws unless both files say the same, to within the rounding of what stops a bike. */
export async function mustMatch(before: ArrayBuffer, after: ArrayBuffer): Promise<void> {
  const compare = (a: unknown, b: unknown, path: string, slack: number): void => {
    if (ArrayBuffer.isView(a)) {
      const [x, y] = [a, b] as TypedArray[];
      if (x!.length !== y!.length || x!.constructor !== y!.constructor) throw new Error(`${path} has changed its size or type`);
      for (let i = 0; i < x!.length; i++) if (!(Math.abs(x![i]! - y![i]!) <= slack)) throw new Error(`${path}[${i}] was ${x![i]} and is ${y![i]}`);
      return;
    }
    if (typeof a !== 'object' || a === null) {
      if (a !== b) throw new Error(`${path} was ${a} and is ${b}`);
      return;
    }
    const keys = Object.keys(a);
    if (keys.join() !== Object.keys(b as object).join()) throw new Error(`${path} has other fields`);
    for (const k of keys) {
      const inBlockers = path === '/blockers' && BLOCKERS.includes(k);
      compare((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], `${path}/${k}`, inBlockers ? BLOCKER_SCALE / 2 + 1e-5 : 0);
    }
  };
  compare(await unpackTile(before), await unpackTile(after), '', 0);
}
