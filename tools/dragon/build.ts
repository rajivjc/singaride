/**
 * Writes the `dragon` tile: where the dragon playground stands, how high the ground is
 * there, and what stops the bike. The app draws it from the shapes in src/modules/dragon.
 *
 *     node tools/dragon/build.ts
 *
 * Run it again when the ground tile there changes.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { BENCH, HORSE, PIT, SIGN, type P } from '../../src/modules/dragon/place.ts';
import { TILE_SIZE, parseTileId } from '../../src/world/grid.ts';
import { TILE_VERSION, packTile, unpackTile, type LayerIndex } from '../../src/world/tilefile.ts';

const TILES = join(import.meta.dirname, '../../public/tiles');
/** Height of the land in the map pipeline, for when there is no ground tile yet. */
const FLAT = 3;

const { tx, ty } = parseTileId(PIT.tile);
const [x, z] = [PIT.e - tx * TILE_SIZE, (ty + 1) * TILE_SIZE - PIT.n];

async function groundHeight(): Promise<number> {
  const file = await readFile(join(TILES, 'ground', `${PIT.tile}.tile`)).catch(() => null);
  if (!file) {
    console.log(`No ground tile ${PIT.tile} yet, so the ground is taken to be flat at ${FLAT} m.`);
    return FLAT;
  }
  const { ground } = await unpackTile(new Uint8Array(file).buffer);
  if (!ground) return FLAT;
  const at = (i: number, j: number): number => ground.height[j * 65 + i]!;
  const [i, j] = [Math.floor(x / 4), Math.floor(z / 4)];
  return (at(i, j) + at(i + 1, j) + at(i, j + 1) + at(i + 1, j + 1)) / 4;
}

const y = await groundHeight();
const [c, s] = [Math.cos(PIT.turn), Math.sin(PIT.turn)];
const spot = ([east, south]: P): P => [x + east * c - south * s, z + east * s + south * c];
const [w, l] = [PIT.wide / 2, PIT.long / 2];
const block = ([east, south]: P, wide: number, deep: number): P[] =>
  ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as P[]).map(([a, b]) => spot([east + (a * wide) / 2, south + (b * deep) / 2]));
const rings: { points: P[]; top: number }[] = [
  { points: block([0, 0], w * 2, l * 2), top: 4.5 },
  { points: block(BENCH, 1.56, 0.62), top: 0.9 },
  { points: block(HORSE, 0.95, 0.4), top: 1.1 },
  { points: block(SIGN, 0.24, 0.76), top: 2.25 },
];

const folder = join(TILES, 'dragon');
await mkdir(folder, { recursive: true });
await writeFile(join(folder, `${PIT.tile}.tile`), await packTile({
  layer: 'dragon', tx, ty,
  blockers: {
    points: new Float32Array(rings.flatMap((r) => r.points.flat())),
    starts: new Uint16Array(rings.map((_, i) => i * 4)),
    heights: new Float32Array(rings.flatMap((r) => [y - 0.5, y + r.top])),
  },
  data: { x, y, z, turn: PIT.turn },
}));
const index: LayerIndex = {
  layer: 'dragon', version: TILE_VERSION, tiles: [PIT.tile],
  attribution: [{ text: '© OpenStreetMap contributors', url: 'https://www.openstreetmap.org/copyright', licence: 'ODbL 1.0' }],
};
await writeFile(join(folder, 'index.json'), `${JSON.stringify(index)}\n`);
console.log(`dragon: tile ${PIT.tile}, ${y.toFixed(2)} m above the sea`);
