/**
 * Reads and writes .tile files. Runs in the browser and in Node, so the map
 * pipeline and the app share one implementation. See docs/interfaces.md, section 2.
 */

export const TILE_MAGIC = 0x47534152; // "RASG", little-endian
export const TILE_VERSION = 1;
/** The version of files that `npm run build` has made smaller. See tools/release/README.md. */
export const SMALL_VERSION = 2;
const HEADER_BYTES = 16;

export type TypedArray =
  | Float32Array<ArrayBuffer>
  | Int16Array<ArrayBuffer>
  | Uint8Array<ArrayBuffer>
  | Uint16Array<ArrayBuffer>
  | Uint32Array<ArrayBuffer>;

/** Input to the writer. `scale` stores value / scale in a smaller type. */
export type ArrayInput =
  | TypedArray
  | { values: ArrayLike<number>; type: 'i16' | 'u16' | 'u8'; scale: number };

/** Triangles drawn with one named material. Counter-clockwise faces are front faces. */
export interface TileMesh<T = Float32Array, I = Uint32Array | Uint16Array> {
  material: string;
  position: T; // xyz, local metres
  normal?: T; // xyz
  uv?: T; // metres, unless the material's owner says otherwise
  color?: T; // rgb, 0 to 1, linear
  index: I;
  /** For each corner, which of GROUND it is, in a mesh joined from several. Worked out on loading, never stored. */
  kinds?: Float32Array;
  /** `normal` for the graphics card, in 4 bytes a corner instead of 12. Worked out on loading, never stored. */
  facing?: Int8Array<ArrayBuffer>;
  /** A plain stand-in for the tile's other meshes. Only the widest shadow map draws it, and it leaves them out. */
  shadowOnly?: boolean;
  /** x, y, z, radius of a ball around it. Worked out on loading, never stored. */
  bounds?: [number, number, number, number];
  /** `index` runs block by block, each from thick triangles to thin ones. Worked out on loading, never stored. See detail.ts. */
  detail?: MeshDetail;
}

/** Part of a mesh whose triangles lie together. */
export interface MeshBlock {
  /** Where it starts in `index`. */
  start: number;
  /** For each of `THICKNESSES`, how much of it is at least that thick. */
  counts: number[];
  /** The lowest and highest corner. */
  low: [number, number, number];
  high: [number, number, number];
}

export interface MeshDetail {
  blocks: MeshBlock[];
}

/** Copies of one named model. */
export interface TileInstances<T = Float32Array> {
  model: string;
  transform: T; // x, y, z, yaw, scale for each copy
}

/** Things a bike cannot ride through. */
export interface TileBlockers<T = Float32Array, I = Uint32Array | Uint16Array> {
  points?: T; // xz of every ring corner, one ring after another, not closed
  starts?: I; // index of each ring's first corner in `points`, counted in corners
  heights?: T; // bottom y, top y for each ring
  walls?: T; // ax, az, bx, bz, bottom y, top y for each straight wall or railing
  circles?: T; // x, z, radius, bottom y, top y for each circle
}

/** The rideable ground under a tile. */
export interface TileGround<T = Float32Array, U = Uint8Array> {
  height: T; // 65 x 65 samples, 4 m apart, row by row from the north-west
  surface: U; // 256 x 256 surface ids, 1 m cells, row by row from the north-west
  /** Convex rings without ground, where a tunnel goes into a hill. Worked out on loading, never stored. */
  openings?: [number, number][][];
}

/** Rideable triangles above the ground, such as bridges and underpass floors. */
export interface TileDeck<T = Float32Array, I = Uint32Array | Uint16Array> {
  surface: number;
  position: T;
  index: I;
}

export interface TileContent<T, I, U> {
  layer: string;
  tx: number;
  ty: number;
  meshes?: TileMesh<T, I>[];
  instances?: TileInstances<T>[];
  blockers?: TileBlockers<T, I>;
  ground?: TileGround<T, U>;
  decks?: TileDeck<T, I>[];
  /** Any other JSON a layer needs, such as street names. */
  data?: Record<string, unknown>;
}

export type TileInput = TileContent<ArrayInput, ArrayInput, ArrayInput>;
export type Tile = TileContent<Float32Array, Uint32Array | Uint16Array, Uint8Array>;

const TYPES = {
  f32: Float32Array,
  i16: Int16Array,
  u16: Uint16Array,
  u8: Uint8Array,
  u32: Uint32Array,
} as const;
type TypeName = keyof typeof TYPES;

export interface ArrayRef {
  $: TypeName;
  at: number;
  n: number;
  scale?: number;
  /** Set when the array is stored as differences. See `toSteps`. */
  step?: number;
  /** In files made smaller: how each number of an item is stored. See `Way`. */
  ways?: Way[];
}

/**
 * How one number of every item is stored, such as all the x values of a mesh.
 * The first number says what the differences are from: the item that many places before, or
 * nothing for 0. The second is 1 if all the low bytes come first, then all the high ones.
 * Differences stored like that also have their sign in the lowest bit, so that small ones,
 * up or down, leave the high bytes at 0.
 */
export type Way = [back: number, split: 0 | 1];

export const isRef = (v: unknown): v is ArrayRef =>
  typeof v === 'object' && v !== null && '$' in v && 'at' in v && 'n' in v;

const typeOf = (a: TypedArray): TypeName => {
  for (const [name, ctor] of Object.entries(TYPES)) if (a instanceof ctor) return name as TypeName;
  throw new Error('Unsupported array type');
};

/**
 * Numbers per item of the mesh arrays that are stored as differences. Neighbouring
 * corners are close together, so gzip makes them several times smaller this way.
 */
const STEPS: Record<string, number> = { position: 3, normal: 3, uv: 2, color: 3, index: 1 };

/** Each number becomes its difference from the same number of the item before: all x, then all y, then all z. */
function toSteps<T extends TypedArray>(a: T, step: number): T {
  const out = new (a.constructor as new (n: number) => T)(a.length);
  const items = a.length / step;
  for (let k = 0; k < step; k++) {
    // Differences that do not fit wrap round, and wrap back when they are added up.
    for (let i = 0; i < items; i++) out[k * items + i] = a[i * step + k]! - (i ? a[(i - 1) * step + k]! : 0);
  }
  return out;
}

function fromSteps<T extends TypedArray>(a: T, step: number): T {
  const out = new (a.constructor as new (n: number) => T)(a.length);
  const items = a.length / step;
  // Differences wrap within the type, so a running 32-bit sum ends in the right low bits.
  for (let k = 0; k < step; k++) {
    let sum = 0;
    for (let from = k * items, to = k; from < (k + 1) * items; from++, to += step) out[to] = sum = (sum + a[from]!) | 0;
  }
  return out;
}

/** Fills `out` from an array stored in these ways. Runs in the browser for every tile, so it is written to be quick. */
export function fromWays<T extends TypedArray>(bytes: Uint8Array, out: T, ways: Way[]): T {
  const step = ways.length;
  const items = out.length / step;
  const size = out.BYTES_PER_ELEMENT;
  ways.forEach(([back, split], k) => {
    const start = k * items * size;
    const [next, high] = split ? [1, items] : [size, 1];
    for (let i = 0, from = start, to = k; i < items; i++, from += next, to += step) {
      let v = bytes[from]!;
      for (let b = 1; b < size; b++) v |= bytes[from + b * high]! << (8 * b);
      if (split && back) v = (v >>> 1) ^ -(v & 1);
      // Sums that do not fit wrap round, as the differences did.
      out[to] = back && i >= back ? (v + out[to - back * step]!) | 0 : v;
    }
  });
  return out;
}

const align4 = (n: number): number => (n + 3) & ~3;

/** Uncompressed bytes of a .tile file. */
export function encodeTile(tile: TileInput): Uint8Array<ArrayBuffer> {
  const chunks: { at: number; bytes: Uint8Array }[] = [];
  let size = 0;

  const add = (given: TypedArray, name: string, scale?: number): ArrayRef => {
    const step = STEPS[name];
    const stepped = step !== undefined && !(given instanceof Float32Array) && given.length % step === 0;
    const a = stepped ? toSteps(given, step) : given;
    const ref: ArrayRef = { $: typeOf(a), at: size, n: a.length };
    if (scale !== undefined) ref.scale = scale;
    if (stepped) ref.step = step;
    chunks.push({ at: size, bytes: new Uint8Array(a.buffer, a.byteOffset, a.byteLength) });
    size = align4(size + a.byteLength);
    return ref;
  };

  const pack = (v: unknown, name = ''): unknown => {
    if (ArrayBuffer.isView(v)) return add(v as TypedArray, name);
    if (Array.isArray(v)) return v.map((x) => pack(x));
    if (typeof v !== 'object' || v === null) return v;
    if ('values' in v && 'type' in v && 'scale' in v) {
      const { values, type, scale } = v as Extract<ArrayInput, { scale: number }>;
      const out = new TYPES[type](values.length);
      const [lo, hi] = type === 'i16' ? [-32768, 32767] : type === 'u16' ? [0, 65535] : [0, 255];
      for (let i = 0; i < values.length; i++) {
        const q = Math.round(values[i]! / scale);
        if (!(q >= lo && q <= hi)) throw new Error(`${values[i]} does not fit ${type} at scale ${scale}`);
        out[i] = q;
      }
      return add(out, name, scale);
    }
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, pack(x, k)]));
  };

  const { data, ...arrays } = tile;
  const json = new TextEncoder().encode(JSON.stringify({ ...(pack(arrays) as object), data }));
  const jsonSize = align4(json.length);
  const out = new Uint8Array(HEADER_BYTES + jsonSize + size);
  const view = new DataView(out.buffer);
  view.setUint32(0, TILE_MAGIC, true);
  view.setUint32(4, TILE_VERSION, true);
  view.setUint32(8, jsonSize, true);
  view.setUint32(12, size, true);
  out.fill(0x20, HEADER_BYTES, HEADER_BYTES + jsonSize);
  out.set(json, HEADER_BYTES);
  for (const c of chunks) out.set(c.bytes, HEADER_BYTES + jsonSize + c.at);
  return out;
}

/** Reads uncompressed .tile bytes. Scaled arrays come back as Float32Array. */
export function decodeTile(buffer: ArrayBuffer): Tile {
  const view = new DataView(buffer);
  if (buffer.byteLength < HEADER_BYTES || view.getUint32(0, true) !== TILE_MAGIC) {
    throw new Error('Not a .tile file');
  }
  const version = view.getUint32(4, true);
  if (version !== TILE_VERSION && version !== SMALL_VERSION) throw new Error(`Tile version ${version}, expected ${TILE_VERSION}`);
  const jsonSize = view.getUint32(8, true);
  const base = HEADER_BYTES + jsonSize;
  if (base + view.getUint32(12, true) > buffer.byteLength) throw new Error('Truncated .tile file');

  const readPlain = (v: ArrayRef): TypedArray => {
    const stored = new TYPES[v.$](buffer, base + v.at, v.n);
    return v.step === undefined ? stored : fromSteps(stored, v.step);
  };
  const unpack = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(unpack);
    if (typeof v !== 'object' || v === null) return v;
    if (isRef(v)) {
      const raw = v.ways ? fromWays(new Uint8Array(buffer, base + v.at), new TYPES[v.$](v.n), v.ways) : readPlain(v);
      if (v.scale === undefined) return raw;
      const out = new Float32Array(v.n);
      for (let i = 0; i < v.n; i++) out[i] = raw[i]! * v.scale;
      return out;
    }
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, unpack(x)]));
  };

  const { data, ...arrays } = JSON.parse(
    new TextDecoder().decode(new Uint8Array(buffer, HEADER_BYTES, jsonSize)),
  ) as Tile;
  return { ...(unpack(arrays) as Tile), data };
}

async function pipe(bytes: Uint8Array<ArrayBuffer>, stream: CompressionStream | DecompressionStream) {
  return new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer();
}

/** The bytes to save as a .tile file: encoded, then gzipped. */
export async function packTile(tile: TileInput): Promise<Uint8Array<ArrayBuffer>> {
  return new Uint8Array(await pipe(encodeTile(tile), new CompressionStream('gzip')));
}

/** Reads a .tile file, whether or not a server has already unzipped it. */
export async function unpackTile(file: ArrayBuffer): Promise<Tile> {
  const bytes = new Uint8Array(file);
  const zipped = bytes[0] === 0x1f && bytes[1] === 0x8b;
  return decodeTile(zipped ? await pipe(bytes, new DecompressionStream('gzip')) : file);
}

/** `public/tiles/<layer>/index.json`: which tiles a layer has. */
export interface LayerIndex {
  layer: string;
  version: number;
  tiles: string[];
  /** Shown on the credits screen. Required by the data licences. */
  attribution: { text: string; url?: string; licence?: string }[];
}
