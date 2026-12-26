/**
 * The published map comes in packs: files that each hold several layers of a few neighbouring
 * tiles. `npm run build` makes them, see tools/release/README.md. Hosts allow only so many files,
 * and fewer of them also arrive sooner, because each one takes a while to ask for.
 */
import { Refused, type FileOptions } from '../core/download.ts';
import { tileId } from './grid.ts';
import { SMALL_VERSION, TILE_VERSION, type LayerIndex } from './tilefile.ts';

export const PACK_MAGIC = 0x4b504152; // "RAPK", little-endian
/** Older code can't read newer tiles, so theirs is in it too. */
export const PACKS_VERSION = `1.${SMALL_VERSION}`;
const HEADER_BYTES = 8;
/** Packs that were just used are kept, up to this many bytes, for the tiles in them that are wanted a little later. */
const KEEP = 8e6;

/** `packs/index.json` */
export interface PacksIndex {
  version: string;
  layers: Record<string, { attribution: LayerIndex['attribution'] }>;
  groups: Record<string, PackGroup>;
}

export interface PackGroup {
  layers: string[];
  packs: PackEntry[];
}

/**
 * Its name, its size in kilobytes, its south-west tile, how many tiles it is wide, and which layers each tile has, row
 * by row from the south: 1 for the first of the group's layers, 2 for the second, 4 for the third.
 */
export type PackEntry = [name: string, kB: number, tx: number, ty: number, width: number, has: number[]];

/** Where the app gets tiles from. */
export interface TileFiles {
  index(layer: string): Promise<LayerIndex>;
  file(layer: string, id: string, options?: FileOptions): Promise<ArrayBuffer>;
  source(layer: string, id: string): Source;
}

/** The download that a tile comes in. Tiles with the same one arrive together. */
export interface Source {
  url: string;
  /** Undefined if it isn't known. */
  kB?: number;
}

export interface Loader {
  file(url: string, options?: FileOptions): Promise<ArrayBuffer>;
  json(url: string, options?: FileOptions): Promise<unknown>;
}

/** One file from others. Each keeps its own bytes, so a tile can be cut out and read like a file. */
export function joinFiles(files: Map<string, Uint8Array>): Uint8Array<ArrayBuffer> {
  const json = new TextEncoder().encode(JSON.stringify([...files].map(([name, { length }]) => [name, length])));
  const size = [...files.values()].reduce((n, f) => n + f.length, HEADER_BYTES + json.length);
  const out = new Uint8Array(size);
  const view = new DataView(out.buffer);
  view.setUint32(0, PACK_MAGIC, true);
  view.setUint32(4, json.length, true);
  out.set(json, HEADER_BYTES);
  let at = HEADER_BYTES + json.length;
  for (const file of files.values()) {
    out.set(file, at);
    at += file.length;
  }
  return out;
}

/** A copy of one file in a pack. */
export function cutOut(pack: ArrayBuffer, wanted: string): ArrayBuffer {
  const view = new DataView(pack);
  if (pack.byteLength < HEADER_BYTES || view.getUint32(0, true) !== PACK_MAGIC) throw new Error('Not a pack');
  const length = view.getUint32(4, true);
  const files = JSON.parse(new TextDecoder().decode(new Uint8Array(pack, HEADER_BYTES, length))) as [string, number][];
  let at = HEADER_BYTES + length;
  for (const [name, size] of files) {
    if (name !== wanted) {
      at += size;
      continue;
    }
    if (at + size > pack.byteLength) throw new Error('Truncated pack');
    return pack.slice(at, at + size);
  }
  throw new Error(`${wanted} is not in its pack`);
}

interface Contents {
  layers: Map<string, LayerIndex>;
  /** For each layer, the pack that has a tile. Layers in the same packs share a map. */
  packs: Map<string, Map<string, Source>>;
}

function read(index: PacksIndex, base: string): Contents {
  const out: Contents = { layers: new Map(), packs: new Map() };
  for (const [group, { layers, packs }] of Object.entries(index.groups)) {
    const where = new Map<string, Source>();
    const tiles: string[][] = layers.map(() => []);
    for (const [name, kB, tx, ty, width, has] of packs) {
      const source = { url: `${base}/${group}/${name}.pack`, kB };
      has.forEach((some, i) => {
        if (!some) return;
        const id = tileId(tx + (i % width), ty + Math.floor(i / width));
        where.set(id, source);
        layers.forEach((_, k) => {
          if (some & (1 << k)) tiles[k]!.push(id);
        });
      });
    }
    layers.forEach((layer, k) => {
      out.layers.set(layer, { layer, version: TILE_VERSION, tiles: tiles[k]!, attribution: index.layers[layer]?.attribution ?? [] });
      out.packs.set(layer, where);
    });
  }
  return out;
}

interface Running {
  pack: Promise<ArrayBuffer>;
  stop: AbortController;
  /** How many tiles still want it. */
  wanted: number;
}

export class Packs implements TileFiles {
  private readonly base: string;
  private readonly loader: Loader;
  private contents: Promise<Contents> | null = null;
  private known: Contents | null = null;
  private running = new Map<string, Running>();
  private kept = new Map<string, ArrayBuffer>();
  /** The map that is published now is for a newer version of the app, so this one can't go on loading it. */
  onOutdated: () => void = () => {};

  constructor(base: string, loader: Loader) {
    this.base = base;
    this.loader = loader;
  }

  async index(layer: string): Promise<LayerIndex> {
    const found = (await this.read()).layers.get(layer);
    if (!found) throw new Error('it is not in any pack');
    return found;
  }

  source(layer: string, id: string): Source {
    return this.known?.packs.get(layer)?.get(id) ?? { url: `${layer}/${id}` };
  }

  async file(layer: string, id: string, options: FileOptions = {}): Promise<ArrayBuffer> {
    const name = `${layer}/${id}`;
    const find = ({ packs }: Contents): string => {
      const url = packs.get(layer)?.get(id)?.url;
      if (!url) throw new Refused(`${name} is not in any pack`);
      return url;
    };
    const contents = await this.read();
    try {
      return cutOut(await this.pack(find(contents), options), name);
    } catch (error) {
      if (!(error instanceof Refused)) throw error;
      // A pack's name changes with what is in it. So a new version of the app has probably been
      // published during the ride, and the tile is in another one now. If it isn't, the browser
      // may only remember that the pack was missing once.
      return cutOut(await this.pack(find(await this.readAgain(contents)), { ...options, cache: 'reload', expected: true }), name);
    }
  }

  private read(cache?: 'reload'): Promise<Contents> {
    if (this.contents) return this.contents;
    const contents = this.loader.json(`${this.base}/index.json`, { cache }).then((json) => {
      const index = json as PacksIndex;
      if (index.version !== PACKS_VERSION) {
        this.onOutdated();
        throw new Refused(`packs are version ${index.version}, expected ${PACKS_VERSION}`);
      }
      return (this.known = read(index, this.base));
    });
    // Asked for again next time.
    contents.catch(() => {
      if (this.contents === contents) this.contents = null;
    });
    return (this.contents = contents);
  }

  /** What there is now, if `old` was right before. Several tiles notice at once, and share one answer. */
  private readAgain(old: Contents): Promise<Contents> {
    if (this.known === old) {
      this.known = null;
      this.contents = null;
    }
    return this.read('reload');
  }

  private pack(url: string, { signal, ...options }: FileOptions): Promise<ArrayBuffer> {
    signal?.throwIfAborted();
    const kept = this.kept.get(url);
    if (kept) {
      this.keep(url, kept);
      return Promise.resolve(kept);
    }
    let running = this.running.get(url);
    if (!running) {
      const stop = new AbortController();
      const pack = this.loader.file(url, { ...options, signal: stop.signal });
      const mine: Running = { pack, stop, wanted: 0 };
      const done = (): void => {
        if (this.running.get(url) === mine) this.running.delete(url);
      };
      pack.then((bytes) => {
        done();
        this.keep(url, bytes);
      }, done);
      this.running.set(url, running = mine);
    }
    const shared = running;
    shared.wanted++;
    if (!signal) return shared.pack;
    return new Promise((resolve, reject) => {
      const leave = (): void => {
        reject(signal.reason);
        if (--shared.wanted > 0) return;
        if (this.running.get(url) === shared) this.running.delete(url);
        shared.stop.abort(signal.reason);
      };
      signal.addEventListener('abort', leave, { once: true });
      shared.pack.then(resolve, reject).finally(() => signal.removeEventListener('abort', leave));
    });
  }

  private keep(url: string, pack: ArrayBuffer): void {
    this.kept.delete(url);
    this.kept.set(url, pack);
    let size = 0;
    for (const { byteLength } of this.kept.values()) size += byteLength;
    for (const [old, { byteLength }] of this.kept) {
      if (size <= KEEP) break;
      this.kept.delete(old);
      size -= byteLength;
    }
  }
}
