import { downloads } from '../../core/download.ts';
import { mapPicture } from '../../world/files.ts';
import { TILE_SIZE, tileId, tileOrigin, worldToTile } from '../../world/grid.ts';

/** `public/screens/map/index.json`, written by tools/screens/map.ts. */
export interface MapIndex {
  tiles: string[];
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  /** CSS colour of open sea. */
  water: string;
  /** CSS colour of a building. */
  building: string;
}

const FOLDER = 'screens/map';
/** Milliseconds before a picture that didn't arrive is tried again. */
const AGAIN = 5000;
export const OVERVIEW_URL = `${FOLDER}/overview.png`;

export async function loadMapIndex(): Promise<MapIndex> {
  return (await downloads.json(`${FOLDER}/index.json`)) as MapIndex;
}

/** World metres covered by the overview picture. */
export function overviewBounds({ minX, maxX, minY, maxY }: MapIndex) {
  const { x, z } = tileOrigin(minX, maxY);
  return { x, z, width: (maxX - minX + 1) * TILE_SIZE, height: (maxY - minY + 1) * TILE_SIZE };
}

interface Picture {
  image: HTMLImageElement;
  /** Done when it can be drawn. */
  ready: Promise<void>;
}

type Draw = (image: HTMLImageElement, x: number, z: number) => void;

/** Map pictures near the rider, fetched when first wanted. */
export class Pictures {
  private readonly known: Set<string>;
  private readonly held = new Map<string, Picture>();
  /** Called when a picture has arrived. */
  onArrive: () => void = () => {};

  constructor(index: MapIndex) {
    this.known = new Set(index.tiles);
  }

  /** Lets go of all pictures. They come back from the browser's own store. */
  clear(): void {
    this.held.clear();
  }

  /** Calls `draw` for each picture within `reach` metres, with the world position of its corner. */
  forEachNear(x: number, z: number, reach: number, draw: Draw): void {
    this.forEachIn(x - reach, z - reach, x + reach, z + reach, draw);
  }

  /** The same for a rectangle, from its north-west corner to its south-east one. */
  forEachIn(west: number, north: number, east: number, south: number, draw: Draw): void {
    const from = worldToTile(west, south);
    const to = worldToTile(east, north);
    const wanted = new Set<string>();
    for (let ty = from.ty; ty <= to.ty; ty++) {
      for (let tx = from.tx; tx <= to.tx; tx++) {
        const id = tileId(tx, ty);
        if (!this.known.has(id)) continue;
        wanted.add(id);
        const { image } = this.held.get(id) ?? this.fetch(id);
        const corner = tileOrigin(tx, ty);
        if (image.complete && image.naturalWidth > 0) draw(image, corner.x, corner.z);
      }
    }
    // Riding back and forth over an edge shouldn't fetch again, so keep a few extra.
    if (this.held.size > wanted.size + 12) {
      for (const id of this.held.keys()) if (!wanted.has(id)) this.held.delete(id);
    }
  }

  /** Whether there is a picture of this point. There is one for everything that has been built. */
  has(x: number, z: number): boolean {
    const { tx, ty } = worldToTile(x, z);
    return this.known.has(tileId(tx, ty));
  }

  /** The picture that has this point, and where in it, from 0 to 1. Null if there is none. */
  async at(x: number, z: number): Promise<{ image: HTMLImageElement; u: number; v: number } | null> {
    const { tx, ty } = worldToTile(x, z);
    const id = tileId(tx, ty);
    if (!this.known.has(id)) return null;
    const { image, ready } = this.held.get(id) ?? this.fetch(id);
    try {
      await ready;
    } catch {
      return null;
    }
    const corner = tileOrigin(tx, ty);
    return { image, u: (x - corner.x) / TILE_SIZE, v: (z - corner.z) / TILE_SIZE };
  }

  private fetch(id: string): Picture {
    const image = new Image();
    image.decoding = 'async';
    const load = async (): Promise<void> => {
      const { url, free } = await mapPicture(FOLDER, id);
      image.src = url;
      // Decoded before it is drawn, so that the ride doesn't stutter.
      await image.decode().finally(free);
    };
    const picture = { image, ready: load() };
    picture.ready.then(() => this.onArrive(), () => {
      // Forgotten a little later, so that it is fetched again.
      setTimeout(() => {
        if (this.held.get(id) === picture) this.held.delete(id);
        this.onArrive();
      }, AGAIN);
    });
    this.held.set(id, picture);
    return picture;
  }
}
