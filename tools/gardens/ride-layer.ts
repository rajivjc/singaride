/** Writes a tile layer that holds only what carries the bike and what stops it, for places the app draws itself. */
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { surfaceId } from '../../src/world/surfaces.ts';
import { TILE_SIZE, tileId, tileOrigin, worldToTile } from '../../src/world/grid.ts';
import { TILE_VERSION, packTile, type LayerIndex, type TileInput } from '../../src/world/tilefile.ts';
import type { Point } from '../../src/modules/gardens/layout.ts';

/** In world metres. */
export interface Solids {
  floors: { surface: string; corners: [number, number, number][] }[];
  walls: { a: Point; b: Point; bottom: number; top: number }[];
  circles: { x: number; z: number; radius: number; bottom: number; top: number }[];
}

interface Parts {
  decks: Map<number, number[]>;
  walls: number[];
  circles: number[];
}
type Corner = [number, number, number];

/** Keeps the part of a polygon on one side of a line of constant x (axis 0) or z (axis 2). */
function cut(polygon: Corner[], axis: 0 | 2, at: number, keepBelow: boolean): Corner[] {
  const out: Corner[] = [];
  const side = (p: Corner): number => (keepBelow ? at - p[axis] : p[axis] - at);
  polygon.forEach((a, i) => {
    const b = polygon[(i + 1) % polygon.length]!;
    const [da, db] = [side(a), side(b)];
    if (da >= 0) out.push(a);
    if (da >= 0 !== db >= 0) {
      const t = da / (da - db);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]);
    }
  });
  return out;
}

export async function writeRideLayer(layer: string, { floors, walls, circles }: Solids): Promise<void> {
  const folder = join(import.meta.dirname, '../../public/tiles', layer);
  const tiles = new Map<string, Parts>();
  const partsAt = (tx: number, ty: number): Parts => {
    const id = tileId(tx, ty);
    const parts = tiles.get(id) ?? { decks: new Map(), walls: [], circles: [] };
    tiles.set(id, parts);
    return parts;
  };
  const home = (x: number, z: number) => {
    const { tx, ty } = worldToTile(x, z);
    return { parts: partsAt(tx, ty), origin: tileOrigin(tx, ty) };
  };

  for (const { surface, corners } of floors) {
    const [xs, zs] = [corners.map((c) => c[0]), corners.map((c) => c[2])];
    const [west, east] = [Math.floor(Math.min(...xs) / TILE_SIZE), Math.floor(Math.max(...xs) / TILE_SIZE)];
    const [north, south] = [Math.floor(Math.min(...zs) / TILE_SIZE), Math.floor(Math.max(...zs) / TILE_SIZE)];
    for (let j = north; j <= south; j++) {
      for (let i = west; i <= east; i++) {
        let piece = corners;
        piece = cut(piece, 0, i * TILE_SIZE, false);
        piece = cut(piece, 0, (i + 1) * TILE_SIZE, true);
        piece = cut(piece, 2, j * TILE_SIZE, false);
        piece = cut(piece, 2, (j + 1) * TILE_SIZE, true);
        if (piece.length < 3) continue;
        const { parts, origin } = home((i + 0.5) * TILE_SIZE, (j + 0.5) * TILE_SIZE);
        const id = surfaceId(surface);
        const list = parts.decks.get(id) ?? [];
        parts.decks.set(id, list);
        for (let k = 1; k + 1 < piece.length; k++) {
          for (const [x, y, z] of [piece[0]!, piece[k]!, piece[k + 1]!]) list.push(x - origin.x, y, z - origin.z);
        }
      }
    }
  }
  for (const { a, b, bottom, top } of walls) {
    const { parts, origin } = home((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
    const p = ([x, z]: Point): Point => [x - origin.x, z - origin.z];
    parts.walls.push(...p(a), ...p(b), bottom, top);
  }
  for (const { x, z, radius, bottom, top } of circles) {
    const { parts, origin } = home(x, z);
    parts.circles.push(x - origin.x, z - origin.z, radius, bottom, top);
  }

  await mkdir(folder, { recursive: true });
  for (const file of await readdir(folder)) if (!tiles.has(file.replace('.tile', ''))) await rm(join(folder, file));
  let bytes = 0;
  for (const [id, parts] of tiles) {
    const [tx, ty] = id.split('_').map(Number) as [number, number];
    const tile: TileInput = {
      layer, tx, ty,
      decks: [...parts.decks].map(([surface, position]) => {
        // Corners shared by triangles are stored once.
        const seen = new Map<string, number>();
        const values: number[] = [];
        const index: number[] = [];
        for (let i = 0; i < position.length; i += 3) {
          const p = position.slice(i, i + 3);
          const key = p.map((v) => Math.round(v * 64)).join();
          const at = seen.get(key) ?? seen.size;
          if (at === seen.size) {
            seen.set(key, at);
            values.push(...p);
          }
          index.push(at);
        }
        return { surface, position: { values, type: 'i16' as const, scale: 1 / 64 }, index: new Uint32Array(index) };
      }),
      blockers: { walls: new Float32Array(parts.walls), circles: new Float32Array(parts.circles) },
    };
    const packed = await packTile(tile);
    bytes += packed.length;
    await writeFile(join(folder, `${id}.tile`), packed);
  }
  const index: LayerIndex = {
    layer, version: TILE_VERSION, tiles: [...tiles.keys()].sort(),
    attribution: [{ text: '© OpenStreetMap contributors', url: 'https://www.openstreetmap.org/copyright', licence: 'ODbL 1.0' }],
  };
  await writeFile(join(folder, 'index.json'), `${JSON.stringify(index)}\n`);
  console.log(`${tiles.size} tiles, ${(bytes / 1024).toFixed(0)} KB, ${floors.length} floor pieces, ${walls.length} walls, ${circles.length} posts`);
}
