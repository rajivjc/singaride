/**
 * Makes a small invented area for testing without real map data: npm run tiles:demo
 *
 * In world coordinates, x -256..768 and z -512..512:
 *   a road north along x 0..12, with footpaths either side
 *   a canal across z -60..-20, crossed by an arched bridge
 *   a road east along z 148..160, dipping through an underpass at x 152..296
 *   a hill around (300, -250), and a grid of buildings to the south-west
 */
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { TILE_SIZE, tileId, tileOrigin } from '../src/world/grid.ts';
import { SURFACES, surfaceId } from '../src/world/surfaces.ts';
import {
  TILE_VERSION, packTile, type LayerIndex, type TileInput, type TileMesh,
} from '../src/world/tilefile.ts';

const OUT = new URL('../public/tiles-demo/', import.meta.url);
const CELL = 4; // every feature lines up with this
const LAND = 3;
const COLUMNS = [116, 117, 118, 119];
const ROWS = [115, 116, 117, 118];

const within = (v: number, lo: number, hi: number): boolean => v >= lo && v < hi;

function height(x: number, z: number): number {
  if (z > -60 && z < -20) return 0;
  const d = Math.hypot(x - 300, z + 250) / 120;
  return LAND + (d < 1 ? 6 * (1 + Math.cos(Math.PI * d)) : 0);
}

function surfaceAt(x: number, z: number): string {
  if (within(z, -60, -20)) return 'water';
  if (within(z, 148, 160)) {
    if (within(x, 152, 208) || within(x, 240, 296)) return 'none';
    return 'road';
  }
  if (within(x, 0, 12)) return 'road';
  if (within(x, -4, 0)) return 'footpath';
  if (within(x, 12, 16)) return 'cyclepath';
  return 'grass';
}

const bridge = (z: number): number => LAND + 2.5 * Math.sin((Math.PI * (z + 76)) / 72);
const underpass = (x: number): number => LAND - 5.5 * Math.min(1, (x - 152) / 48, (296 - x) / 48);

/** Collects triangles for one material. */
class Builder {
  position: number[] = [];
  index: number[] = [];
  /** Corners in order around the face, anticlockwise from the front. */
  quad(...corners: [number, number, number][]): void {
    const n = this.position.length / 3;
    this.position.push(...corners.flat());
    this.index.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  mesh(material: string): TileMesh<Float32Array<ArrayBuffer>, Uint32Array<ArrayBuffer>> {
    return { material, position: new Float32Array(this.position), index: new Uint32Array(this.index) };
  }
}

/** The four sides of a rectangle as ax, az, bx, bz, anticlockwise from above. */
const sides = (x0: number, z0: number, x1: number, z1: number): [number, number, number, number][] => [
  [x0, z1, x1, z1],
  [x1, z1, x1, z0],
  [x1, z0, x0, z0],
  [x0, z0, x0, z1],
];

function groundTile(tx: number, ty: number): TileInput {
  const o = tileOrigin(tx, ty);
  const heights = new Float32Array(65 * 65);
  for (let j = 0; j < 65; j++) for (let i = 0; i < 65; i++) heights[j * 65 + i] = height(o.x + i * 4, o.z + j * 4);
  const surface = new Uint8Array(TILE_SIZE * TILE_SIZE);
  for (let j = 0; j < TILE_SIZE; j++) {
    for (let i = 0; i < TILE_SIZE; i++) {
      surface[j * TILE_SIZE + i] = surfaceId(surfaceAt(o.x + i + 0.5, o.z + j + 0.5));
    }
  }

  const builders = new Map<string, Builder>();
  const builder = (name: string): Builder => {
    const b = builders.get(name) ?? new Builder();
    builders.set(name, b);
    return b;
  };
  const rise = (x: number, z: number): number => SURFACES[surfaceId(surfaceAt(x, z))]!.rise;
  const road = new Builder();
  const walls: number[] = [];

  for (let z = 0; z < TILE_SIZE; z += CELL) {
    for (let x = 0; x < TILE_SIZE; x += CELL) {
      const wx = o.x + x;
      const wz = o.z + z;
      const name = surfaceAt(wx, wz);
      if (name !== 'none') {
        const up = rise(wx, wz);
        const at = (dx: number, dz: number, lift = up): [number, number, number] => [
          x + dx, height(wx + dx, wz + dz) + lift, z + dz,
        ];
        builder(name).quad(at(0, 0), at(0, CELL), at(CELL, CELL), at(CELL, 0));
        if (up > 0) {
          for (const [ax, az, bx, bz] of sides(0, 0, CELL, CELL)) {
            const outside = rise(wx + (ax + bx) / 2 + (bz - az) * -0.5, wz + (az + bz) / 2 + (bx - ax) * 0.5);
            if (outside < up) builder('wall').quad(at(ax, az, 0), at(bx, bz, 0), at(bx, bz), at(ax, az));
          }
        }
      }

      if (wx === 0 && within(wz, -76, -4)) {
        const [a, b] = [bridge(wz), bridge(wz + CELL)];
        road.quad([x, a, z], [x, b, z + CELL], [x + 12, b, z + CELL], [x + 12, a, z]);
        for (const side of [x, x + 12]) walls.push(side, z, side, z + CELL, Math.min(a, b), Math.max(a, b) + 1.1);
      }
      if (wz === 148 && within(wx, 152, 296)) {
        const [a, b] = [underpass(wx), underpass(wx + CELL)];
        road.quad([x, a, z], [x, a, z + 12], [x + CELL, b, z + 12], [x + CELL, b, z]);
        const sidesOf = builder('wall');
        const roof = (wx >= 208 && wx < 240 ? LAND - 0.5 : LAND);
        sidesOf.quad([x, a, z], [x + CELL, b, z], [x + CELL, roof, z], [x, roof, z]);
        sidesOf.quad([x + CELL, b, z + 12], [x, a, z + 12], [x, roof, z + 12], [x + CELL, roof, z + 12]);
        // Tall enough to stop anyone riding in over the side as well.
        for (const side of [z, z + 12]) walls.push(x, side, x + CELL, side, Math.min(a, b), LAND + (roof === LAND ? 1.1 : -0.5));
        if (roof < LAND) sidesOf.quad([x, roof, z + 12], [x, roof, z], [x + CELL, roof, z], [x + CELL, roof, z + 12]);
      }
      // Canal railings, left open at the bridge.
      if ((wz === -60 || wz === -20) && !within(wx, 0, 12)) walls.push(x, z, x + CELL, z, 0, LAND + 1.1);
    }
  }

  const deck = road.mesh('road');
  if (deck.index.length > 0) {
    const b = builder('road');
    const n = b.position.length / 3;
    b.position.push(...deck.position);
    b.index.push(...[...deck.index].map((i) => i + n));
  }
  return {
    layer: 'ground',
    tx,
    ty,
    meshes: [...builders].map(([name, b]) => b.mesh(name)),
    ground: { height: heights, surface },
    decks: deck.index.length > 0 ? [{ surface: surfaceId('road'), position: deck.position, index: deck.index }] : [],
    blockers: { walls: new Float32Array(walls) },
  };
}

/** Simple blocks, solid to ride into. */
function propsTile(tx: number, ty: number): TileInput {
  const o = tileOrigin(tx, ty);
  const boxes = new Builder();
  const points: number[] = [];
  const starts: number[] = [];
  const heights: number[] = [];
  for (let z = 24; z < TILE_SIZE; z += 72) {
    for (let x = 32; x < TILE_SIZE; x += 72) {
      const [wx, wz] = [o.x + x, o.z + z];
      if (wx > -40 || wz < 0) continue;
      const top = LAND + 8 + ((x * 7 + z * 13) % 40);
      const [x1, z1] = [x + 36, z + 28];
      starts.push(points.length / 2);
      heights.push(LAND, top);
      for (const [ax, az, bx, bz] of sides(x, z, x1, z1)) {
        boxes.quad([ax, LAND, az], [bx, LAND, bz], [bx, top, bz], [ax, top, az]);
        points.push(ax, az);
      }
      boxes.quad([x, top, z], [x, top, z1], [x1, top, z1], [x1, top, z]);
    }
  }
  return {
    layer: 'props',
    tx,
    ty,
    meshes: [boxes.mesh('building')],
    blockers: {
      points: new Float32Array(points),
      starts: new Uint32Array(starts),
      heights: new Float32Array(heights),
    },
  };
}

await rm(OUT, { recursive: true, force: true });
for (const [layer, make] of [['ground', groundTile], ['props', propsTile]] as const) {
  const dir = new URL(`${layer}/`, OUT);
  await mkdir(dir, { recursive: true });
  const index: LayerIndex = {
    layer,
    version: TILE_VERSION,
    tiles: [],
    attribution: [{ text: 'Invented test area, no real map data' }],
  };
  for (const ty of ROWS) {
    for (const tx of COLUMNS) {
      const tile = make(tx, ty);
      if (!tile.meshes!.some((m) => (m.index as Uint32Array).length > 0)) continue;
      const id = tileId(tx, ty);
      await writeFile(new URL(`${id}.tile`, dir), await packTile(tile));
      index.tiles.push(id);
    }
  }
  await writeFile(new URL('index.json', dir), `${JSON.stringify(index, null, 2)}\n`);
  console.log(`${layer}: ${index.tiles.length} tiles`);
}
