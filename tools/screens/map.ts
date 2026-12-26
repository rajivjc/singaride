/**
 * Draws the picture map that the ride's small map and big map show, from the
 * same ground tiles the bike rides on. `npm run dev` and `npm run build` run it
 * when the ground or the buildings have changed.
 *
 *   public/screens/map/<tx>_<ty>.png   one tile, 2 pixels to the metre
 *   public/screens/map/overview.png    everything
 *   public/screens/map/find.json       streets, stations and buildings to search for
 *   public/screens/map/index.json      which tiles there are, and what the overview covers
 */
import { existsSync } from 'node:fs';
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { TILE_SIZE, parseTileId, tileId } from '../../src/world/grid.ts';
import { SURFACES, surfaceId } from '../../src/world/surfaces.ts';
import { unpackTile, type Tile } from '../../src/world/tilefile.ts';
import type { MapIndex } from '../../src/modules/screens/chart.ts';
import { findIndex } from './find.ts';
import { encodePng } from './png.ts';

const ROOT = join(import.meta.dirname, '../..');
const GROUND = join(ROOT, 'public/tiles/ground');
const BUILDINGS = join(ROOT, 'data/map/buildings');
/** `{ "tiles": [...] }`: the ones on the island that are mostly land. Written by tools/map. */
const LAND = join(ROOT, 'tools/map/land.json');
const OUT = join(ROOT, 'public/screens/map');

/** Pixels per metre while drawing. Halved at the end, which smooths the edges. */
const FINE = 4;
const SIDE = TILE_SIZE * FINE;
const OUT_SIDE = SIDE / 2;
const MAX_OVERVIEW = 4096;

type Colour = [number, number, number];
const SEA: Colour = [139, 196, 201];
const COLOURS: Record<string, Colour> = {
  land: [239, 232, 214],
  grass: [181, 210, 154],
  road: [255, 255, 255],
  footpath: [226, 216, 194],
  cyclepath: [232, 178, 150],
  plaza: [232, 222, 200],
  water: SEA,
  sand: [240, 222, 176],
  boardwalk: [214, 192, 160],
  none: [208, 204, 194],
};
const BUILDING: Colour = [205, 190, 168];
/** Land between finished areas, in the overview only. Striped, so that it doesn't look like a place to ride. */
const UNBUILT: Colour = [226, 224, 216];
const STRIPE: Colour = [214, 212, 203];
const PALETTE: Colour[] = [...SURFACES.map((s) => COLOURS[s.name] ?? COLOURS.land!), BUILDING];
const BUILDING_ID = SURFACES.length;

const tiles = new Map<string, Tile>();
for (const file of (await readdir(GROUND)).filter((f) => f.endsWith('.tile'))) {
  const tile = await unpackTile(new Uint8Array(await readFile(join(GROUND, file))).buffer);
  if (tile.ground) tiles.set(tileId(tile.tx, tile.ty), tile);
}

/** Surface ids for a tile and `EDGE` metres of its neighbours, so that shapes meet across tile edges. */
const EDGE = 2;
const CELLS = TILE_SIZE + EDGE * 2;
function cellsAround(tx: number, ty: number): Uint8Array {
  const cells = new Uint8Array(CELLS * CELLS).fill(surfaceId('water'));
  for (let y = 0; y < CELLS; y++) {
    for (let x = 0; x < CELLS; x++) {
      const gx = x - EDGE;
      const gy = y - EDGE;
      const dx = Math.floor(gx / TILE_SIZE);
      const dy = Math.floor(gy / TILE_SIZE);
      const surface = tiles.get(tileId(tx + dx, ty - dy))?.ground?.surface;
      if (surface) cells[y * CELLS + x] = surface[(gy - dy * TILE_SIZE) * TILE_SIZE + gx - dx * TILE_SIZE]!;
    }
  }
  return cells;
}

/** How much each neighbouring cell counts, for every fine pixel in a cell. */
const REACH = EDGE * 2 + 1;
const WEIGHTS = Array.from({ length: FINE * FINE }, (_, p) => {
  const fx = ((p % FINE) + 0.5) / FINE - 0.5;
  const fy = (Math.floor(p / FINE) + 0.5) / FINE - 0.5;
  return Float32Array.from({ length: REACH * REACH }, (_, n) =>
    Math.exp(-(((n % REACH) - EDGE - fx) ** 2 + (Math.floor(n / REACH) - EDGE - fy) ** 2) / 0.9));
});

/** Blows the 1 m cells up, rounding off their corners. */
function drawGround(cells: Uint8Array, out: Uint8Array): void {
  const votes = new Float32Array(SURFACES.length);
  /** From a cell to each of those around it, in the order of the weights. */
  const around = Int32Array.from({ length: REACH * REACH }, (_, n) => (Math.floor(n / REACH) - EDGE) * CELLS + (n % REACH) - EDGE);
  for (let cy = 0; cy < TILE_SIZE; cy++) {
    for (let cx = 0; cx < TILE_SIZE; cx++) {
      const middle = (cy + EDGE) * CELLS + cx + EDGE;
      const own = cells[middle]!;
      let same = true;
      for (let n = 0; n < around.length && same; n++) same = cells[middle + around[n]!] === own;
      if (same) {
        for (let py = 0; py < FINE; py++) {
          const start = (cy * FINE + py) * SIDE + cx * FINE;
          for (let px = 0; px < FINE; px++) out[start + px] = own;
        }
        continue;
      }
      for (let py = 0; py < FINE; py++) {
        for (let px = 0; px < FINE; px++) {
          let id = own;
          for (let k = 0; k < votes.length; k++) votes[k] = 0;
          const weights = WEIGHTS[py * FINE + px]!;
          for (let n = 0; n < around.length; n++) votes[cells[middle + around[n]!]!]! += weights[n]!;
          for (let k = 0; k < votes.length; k++) if (votes[k]! > votes[id]!) id = k;
          out[(cy * FINE + py) * SIDE + cx * FINE + px] = id;
        }
      }
    }
  }
}

/** Fills closed rings, given in local metres. Holes are rings inside rings. */
function fillRings(rings: ArrayLike<number>[], id: number, out: Uint8Array): void {
  let top = Infinity;
  let bottom = -Infinity;
  for (const ring of rings) {
    for (let i = 1; i < ring.length; i += 2) {
      top = Math.min(top, ring[i]!);
      bottom = Math.max(bottom, ring[i]!);
    }
  }
  const last = Math.min(SIDE - 1, Math.ceil(bottom * FINE));
  for (let row = Math.max(0, Math.floor(top * FINE)); row <= last; row++) {
    const y = (row + 0.5) / FINE;
    const crossings: number[] = [];
    for (const ring of rings) {
      for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
        const [ax, ay, bx, by] = [ring[j]!, ring[j + 1]!, ring[i]!, ring[i + 1]!];
        if (ay > y !== by > y) crossings.push(ax + ((y - ay) / (by - ay)) * (bx - ax));
      }
    }
    crossings.sort((a, b) => a - b);
    for (let i = 0; i + 1 < crossings.length; i += 2) {
      const from = Math.max(0, Math.round(crossings[i]! * FINE));
      const to = Math.min(SIDE, Math.round(crossings[i + 1]! * FINE));
      if (to > from) out.fill(id, row * SIDE + from, row * SIDE + to);
    }
  }
}

interface Building {
  base: number;
  height: number;
  polygons: number[][][];
}

const outlines = new Map<string, Building[]>();
for (const file of (await readdir(BUILDINGS)).filter((f) => f.endsWith('.json'))) {
  outlines.set(file.replace('.json', ''), JSON.parse(await readFile(join(BUILDINGS, file), 'utf8')) as Building[]);
}

/** Buildings sit whole in one tile and may reach into the next, so look around too. */
function drawBuildings(tx: number, ty: number, out: Uint8Array): void {
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      for (const { base, height, polygons } of outlines.get(tileId(tx + dx, ty + dy)) ?? []) {
        // Kerbs, planters and roofs high over a street are not what a rider sees as a building.
        if (height - base < 2.5 || base > 12) continue;
        for (const polygon of polygons) {
          const rings = polygon.map((ring) => ring.map((v, i) => v + (i % 2 === 0 ? dx : -dy) * TILE_SIZE));
          fillRings(rings, BUILDING_ID, out);
        }
      }
    }
  }
}

function drawDecks(tile: Tile, out: Uint8Array): void {
  for (const { surface, position, index } of tile.decks ?? []) {
    for (let i = 0; i < index.length; i += 3) {
      const corners = [index[i]!, index[i + 1]!, index[i + 2]!];
      // Underpass floors are hidden from above.
      if (Math.max(...corners.map((c) => position[c * 3 + 1]!)) < 0.5) continue;
      fillRings([corners.flatMap((c) => [position[c * 3]!, position[c * 3 + 2]!])], surface, out);
    }
  }
}

const average = (n: number, total: number): number => Math.round(total / n / 4) * 4 || 0;

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });

const ids = [...tiles.keys()].sort();
const coords = ids.map(parseTileId);
const minX = Math.min(...coords.map((c) => c.tx));
const maxX = Math.max(...coords.map((c) => c.tx));
const minY = Math.min(...coords.map((c) => c.ty));
const maxY = Math.max(...coords.map((c) => c.ty));
const across = maxX - minX + 1;
const down = maxY - minY + 1;

// Whole pixels per tile, and a whole number of fine pixels averaged into each.
let block = 8;
while ((Math.max(across, down) * SIDE) / block > MAX_OVERVIEW) block *= 2;
const cell = SIDE / block;
const overview = new Uint8Array(across * cell * down * cell * 3);
for (let i = 0; i < overview.length; i++) overview[i] = SEA[i % 3]!;
const land = existsSync(LAND) ? (JSON.parse(await readFile(LAND, 'utf8')) as { tiles: string[] }).tiles : [];
for (const { tx, ty } of land.map(parseTileId)) {
  if (tx < minX || tx > maxX || ty < minY || ty > maxY) continue;
  const [left, top] = [(tx - minX) * cell, (maxY - ty) * cell];
  for (let y = top; y < top + cell; y++) {
    for (let x = left; x < left + cell; x++) overview.set((x + y) % (cell / 2) < cell / 6 ? STRIPE : UNBUILT, (y * across * cell + x) * 3);
  }
}

let bytes = 0;
for (const id of ids) {
  const tile = tiles.get(id)!;
  const fine = new Uint8Array(SIDE * SIDE);
  drawGround(cellsAround(tile.tx, tile.ty), fine);
  drawBuildings(tile.tx, tile.ty, fine);
  drawDecks(tile, fine);

  const shrink = (by: number, width: number, left: number, top: number, into: Uint8Array): void => {
    const side = SIDE / by;
    for (let y = 0; y < side; y++) {
      for (let x = 0; x < side; x++) {
        let [red, green, blue] = [0, 0, 0];
        for (let j = 0; j < by; j++) {
          for (let i = 0; i < by; i++) {
            const colour = PALETTE[fine[(y * by + j) * SIDE + x * by + i]!]!;
            red += colour[0];
            green += colour[1];
            blue += colour[2];
          }
        }
        const at = ((top + y) * width + left + x) * 3;
        into[at] = Math.min(255, average(by * by, red));
        into[at + 1] = Math.min(255, average(by * by, green));
        into[at + 2] = Math.min(255, average(by * by, blue));
      }
    }
  };

  const picture = new Uint8Array(OUT_SIDE * OUT_SIDE * 3);
  shrink(SIDE / OUT_SIDE, OUT_SIDE, 0, 0, picture);
  shrink(block, across * cell, (tile.tx - minX) * cell, (maxY - tile.ty) * cell, overview);
  const file = encodePng(OUT_SIDE, OUT_SIDE, picture);
  bytes += file.length;
  await writeFile(join(OUT, `${id}.png`), file);
}
const whole = encodePng(across * cell, down * cell, overview);
await writeFile(join(OUT, 'overview.png'), whole);
const find = JSON.stringify(await findIndex(tiles, outlines, ROOT));
await writeFile(join(OUT, 'find.json'), find);
await writeFile(
  join(OUT, 'index.json'),
  JSON.stringify({ tiles: ids, minX, maxX, minY, maxY, water: `rgb(${SEA.join(' ')})`, building: `rgb(${BUILDING.join(' ')})` } satisfies MapIndex),
);
console.log(`${(find.length / 1024).toFixed(0)} KB to search`);
console.log(`${ids.length} map pictures, ${(bytes / 1024).toFixed(0)} KB, and an overview of ${(whole.length / 1024).toFixed(0)} KB`);
