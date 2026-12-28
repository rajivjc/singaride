/**
 * Prints every way at ground level in the ground tiles that touch a box, in SVY21, and which squares of a 2 m grid
 * are paved, as rows of 0 and 1 from the north-west: node tools/hills/ways.ts west south east north
 */
import { readFile } from 'node:fs/promises';
import { TILE_SIZE, tileId } from '../../src/world/grid.ts';
import { surfaceId } from '../../src/world/surfaces.ts';
import { unpackTile } from '../../src/world/tilefile.ts';

interface Line {
  kind: string;
  class: string;
  width: number;
  level: number;
  points: number[];
}

const [west, south, east, north] = process.argv.slice(2).map(Number) as [number, number, number, number];
const STEP = 2;
const PAVED = new Set(['road', 'footpath', 'plaza'].map((name) => surfaceId(name)));
const [columns, rows] = [(east - west) / STEP + 1, (north - south) / STEP + 1];
const paved = Array.from({ length: rows }, () => new Array<number>(columns).fill(0));
const out: { kind: 'road' | 'path' | 'steps'; width: number; points: number[][] }[] = [];
for (let tx = Math.floor(west / TILE_SIZE); tx * TILE_SIZE < east; tx++) {
  for (let ty = Math.floor(south / TILE_SIZE); ty * TILE_SIZE < north; ty++) {
    const file = await readFile(new URL(`../../public/tiles/ground/${tileId(tx, ty)}.tile`, import.meta.url));
    const tile = await unpackTile(new Uint8Array(file).buffer);
    const surface = tile.ground!.surface;
    const cells = Math.sqrt(surface.length);
    for (let r = 0; r < rows; r++) for (let c = 0; c < columns; c++) {
      const [x, z] = [west + c * STEP - tx * TILE_SIZE, (ty + 1) * TILE_SIZE - (north - r * STEP)];
      if (x < 0 || z < 0 || x >= TILE_SIZE || z >= TILE_SIZE) continue;
      if (PAVED.has(surface[Math.floor((z / TILE_SIZE) * cells) * cells + Math.floor((x / TILE_SIZE) * cells)]!)) paved[r]![c] = 1;
    }
    for (const l of (tile.data?.['lines'] ?? []) as Line[]) {
      if (l.level !== 0) continue;
      const points: number[][] = [];
      for (let i = 0; i < l.points.length; i += 3) points.push([tx * TILE_SIZE + l.points[i]!, (ty + 1) * TILE_SIZE - l.points[i + 2]!]);
      if (!points.some(([e, n]) => e! > west && e! < east && n! > south && n! < north)) continue;
      out.push({ kind: l.class === 'steps' ? 'steps' : l.kind === 'road' ? 'road' : 'path', width: l.width, points });
    }
  }
}
console.log(JSON.stringify({ ways: out, paved: paved.map((row) => row.join('')) }));
