/**
 * Puts the murals on their walls: one flat panel each, just in front of the plaster.
 *
 *     npm run murals
 *
 * Which wall gets which picture is in src/modules/murals/list.ts, and the pictures
 * themselves are in paint.ts beside it. Run this again if the building outlines or
 * the ground change.
 */
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { MURALS, type DrawnWall, type MappedWall, type Mural } from '../../src/modules/murals/list.ts';
import { parseTileId, tileOrigin } from '../../src/world/grid.ts';
import { TILE_VERSION, packTile, type LayerIndex, type TileInput } from '../../src/world/tilefile.ts';
import { City, ROOT } from '../buildings/city.ts';
import { edgesOf } from '../buildings/generic.ts';
import { allCorrections } from '../buildings/landmarks/index.ts';
import { decide } from '../buildings/look.ts';
import type { P } from '../buildings/shape.ts';

/** Clear of the plaster, and of the thin mouldings on it. */
const PROUD = 0.05;
const LAYER = 'murals';
const folder = join(ROOT, 'public/tiles', LAYER);
// Start clean, so that a tile with no murals left does not stay behind.
await rm(folder, { recursive: true, force: true });
await mkdir(folder, { recursive: true });
const city = new City(await allCorrections(), decide);
const lane = 'Haji Lane';

function panel(mural: Mural): NonNullable<TileInput['meshes']>[number] {
  const { tx, ty } = parseTileId(mural.tile);
  const { a, b, ground } = 'building' in mural.wall ? mapped(mural, mural.wall) : drawn(mural.wall);
  const { x, z } = tileOrigin(tx, ty);
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [nx, nz] = [(-(b[1] - a[1]) / long) * PROUD - x, ((b[0] - a[0]) / long) * PROUD - z];
  const at = ([px, pz]: P, y: number): number[] => [px + nx, ground + y, pz + nz];
  return {
    material: mural.id,
    position: new Float32Array([at(a, mural.from), at(b, mural.from), at(b, mural.to), at(a, mural.to)].flat()),
    uv: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]),
    index: new Uint16Array([0, 1, 2, 0, 2, 3]),
  };
}

interface Stretch {
  a: P;
  b: P;
  ground: number;
}

const drawn = ({ a, b }: DrawnWall): Stretch => ({ a, b, ground: city.groundAt((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) });

/** The part of a mapped building's side that a picture covers. */
function mapped(mural: Mural, { building, faces, clear }: MappedWall): Stretch {
  const { tx, ty } = parseTileId(mural.tile);
  const block = city.blocks(tx, ty).find((b) => b.feature.id.startsWith(building));
  if (!block) throw new Error(`No building ${building} for ${mural.id}`);
  const wall = edgesOf(block.ring, block, city)
    .filter((e) => e.nx * faces[0] + e.nz * faces[1] > 0.97)
    .sort((a, b) => b.length - a.length)[0];
  if (!wall) throw new Error(`No wall of ${building} faces the right way for ${mural.id}`);
  const distance = ([x, z]: [number, number]): number => Math.min(...city.streetsNear(x, z, 40)
    .filter((s) => s.name === lane).flatMap((s) => s.points.map(([a, , b], i) => {
      const [c, , d] = s.points[i + 1] ?? [a, 0, b];
      const l = (c - a) ** 2 + (d - b) ** 2 || 1;
      const t = Math.max(0, Math.min(1, ((x - a) * (c - a) + (z - b) * (d - b)) / l));
      return Math.hypot(x - a - t * (c - a), z - b - t * (d - b));
    })));
  const atStart = distance(wall.a) < distance(wall.b);
  const [from, to] = atStart ? [clear, wall.length - 0.2] : [0.2, wall.length - clear];
  const at = (s: number): P => [wall.a[0] + (wall.b[0] - wall.a[0]) * (s / wall.length), wall.a[1] + (wall.b[1] - wall.a[1]) * (s / wall.length)];
  return { a: at(from), b: at(to), ground: block.ground };
}

const tiles = [...new Set(MURALS.map((m) => m.tile))].sort();
for (const id of tiles) {
  const { tx, ty } = parseTileId(id);
  await city.open(tx, ty);
  await writeFile(join(folder, `${id}.tile`), await packTile({ layer: LAYER, tx, ty, meshes: MURALS.filter((m) => m.tile === id).map(panel) }));
}
// The walls come from the mapped outlines, so the credits are theirs.
const { attribution } = JSON.parse(await readFile(join(ROOT, 'public/tiles/ground/index.json'), 'utf8')) as LayerIndex;
const index: LayerIndex = { layer: LAYER, version: TILE_VERSION, tiles, attribution };
await writeFile(join(folder, 'index.json'), `${JSON.stringify(index)}\n`);
console.log(`${MURALS.length} murals in ${tiles.length} tiles`);
