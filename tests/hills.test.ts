import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { raise, slopeIn } from '../src/world/hills.ts';
import hill from '../src/world/hills/fort-canning.ts';
import { parseTileId, TILE_SIZE } from '../src/world/grid.ts';
import { sampleGround } from '../src/world/ground.ts';
import { unpackTile, type Tile, type TileMesh } from '../src/world/tilefile.ts';

const read = async (layer: string, id: string): Promise<Tile> =>
  unpackTile(new Uint8Array(await readFile(new URL(`../public/tiles/${layer}/${id}.tile`, import.meta.url))).buffer);

const ON_IT = ['114_119', '114_120', '114_121', '115_118', '115_119', '115_120', '115_121', '116_120'];

describe('Fort Canning Hill', () => {
  it('leaves a tile elsewhere just as it was', async () => {
    for (const id of ['113_120', '117_119', '115_122', '115_117']) {
      const [plain, raised] = [await read('ground', id), await raise(await read('ground', id))];
      expect(raised).toEqual(plain);
    }
  });

  it('is as high as the contours say', async () => {
    const top = (await slopeIn(115, 119))!;
    // The covered reservoir, 48 m above the sea, on land drawn for 4.5 m.
    expect(top.ground(29500 - 115 * TILE_SIZE, 120 * TILE_SIZE - 30640)).toBeCloseTo(43.5, 1);
  });

  it('comes down to flat land at its edges', async () => {
    const { west, north, columns, rows, step } = hill;
    for (let i = 0; i < Math.max(columns, rows); i++) {
      for (const [e, n] of [[west + i * step, north], [west + i * step, north - (rows - 1) * step], [west, north - i * step], [west + (columns - 1) * step, north - i * step]] as const) {
        if (e > west + (columns - 1) * step || n < north - (rows - 1) * step) continue;
        const [tx, ty] = [Math.floor(e / TILE_SIZE), Math.floor(n / TILE_SIZE)];
        const slope = await slopeIn(tx, ty);
        expect(slope?.ground(e - tx * TILE_SIZE, (ty + 1) * TILE_SIZE - n) ?? 0).toBeLessThan(0.02);
      }
    }
  });

  it('meets itself where two tiles join', async () => {
    const tiles = new Map(await Promise.all(ON_IT.map(async (id) => [id, await raise(await read('ground', id))] as const)));
    let compared = 0;
    for (const [id, tile] of tiles) {
      const { tx, ty } = parseTileId(id);
      const [east, north] = [tiles.get(`${tx + 1}_${ty}`), tiles.get(`${tx}_${ty + 1}`)];
      for (let at = 0; at <= TILE_SIZE; at += 2) {
        for (const [other, a, b] of [[east, [TILE_SIZE - 1e-6, at], [0, at]], [north, [at, 0], [at, TILE_SIZE - 1e-6]]] as const) {
          if (!other) continue;
          compared++;
          const [here, there] = [sampleGround(tile.ground!, a[0], a[1]), sampleGround(other.ground!, b[0], b[1])];
          if (here && there) expect(Math.abs(here.height - here.surface.rise - there.height + there.surface.rise)).toBeLessThan(0.02);
        }
      }
    }
    expect(compared).toBeGreaterThan(1000);
  });

  it('puts the wheels on the ground that is drawn', async () => {
    let checked = 0;
    for (const id of ON_IT) {
      const flat = await read('ground', id);
      const plain = flat.ground!.height.slice();
      const wide = Math.sqrt(plain.length);
      const tile = await raise(flat);
      const slope = (await slopeIn(...(id.split('_').map(Number) as [number, number])))!;
      // Kerbs aside, heights that wheels roll on are the flat land's plus the hill's.
      for (let r = 0; r < wide; r += 3) for (let c = 0; c < wide; c += 3) {
        const [x, z] = [(c / (wide - 1)) * TILE_SIZE, (r / (wide - 1)) * TILE_SIZE];
        const g = sampleGround(tile.ground!, x, z);
        if (g) expect(Math.abs(g.height - g.surface.rise - plain[r * wide + c]! - slope.ground(x, z))).toBeLessThan(0.02);
        checked++;
      }
      // Every corner that is drawn on open ground lies where the wheels would be.
      const mesh = tile.meshes!.find((m) => m.material === 'grass' || m.material === 'ground') ?? tile.meshes![0]!;
      let far = 0;
      const n = mesh.position.length / 3;
      for (let i = 0; i < n; i++) {
        const [x, y, z] = [mesh.position[i * 3]!, mesh.position[i * 3 + 1]!, mesh.position[i * 3 + 2]!];
        if (x < 0 || z < 0 || x > TILE_SIZE || z > TILE_SIZE || y < 2.75) continue;
        const g = sampleGround(tile.ground!, x, z);
        if (g && Math.abs(y - g.height) > 0.3) far++;
      }
      expect(far / n).toBeLessThan(0.03);
    }
    expect(checked).toBeGreaterThan(3000);
  });

  it('covers the same ground, in as few triangles as it can', async () => {
    const areaOf = (mesh: TileMesh): number => {
      const { position: p, index } = mesh;
      let twice = 0;
      for (let i = 0; i < index.length; i += 3) {
        const [a, b, c] = [index[i]! * 3, index[i + 1]! * 3, index[i + 2]! * 3];
        twice += Math.abs((p[b]! - p[a]!) * (p[c + 2]! - p[a + 2]!) - (p[c]! - p[a]!) * (p[b + 2]! - p[a + 2]!));
      }
      return twice / 2;
    };
    for (const id of ON_IT) {
      const [flat, raised] = [await read('ground', id), await raise(await read('ground', id))];
      flat.meshes!.forEach((mesh, i) => expect(Math.abs(areaOf(raised.meshes![i]!) - areaOf(mesh)), `${id} ${mesh.material}`).toBeLessThan(0.5));
      expect(raised.meshes!.reduce((n, m) => n + m.index.length / 3, 0)).toBeLessThan(50_000);
    }
  });

  it('keeps buildings upright', async () => {
    for (const { lift, ring } of hill.platforms) {
      const [e, n] = ring[0]!;
      const [tx, ty] = [Math.floor(e / TILE_SIZE), Math.floor(n / TILE_SIZE)];
      const slope = await slopeIn(tx, ty);
      if (!slope) continue;
      expect(slope.thing(e - tx * TILE_SIZE, (ty + 1) * TILE_SIZE - n)).toBe(lift);
    }
  });
});
