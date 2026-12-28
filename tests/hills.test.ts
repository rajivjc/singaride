import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { BikePhysics, NO_INPUT } from '../src/modules/bike/physics.ts';
import { raise, slopeIn } from '../src/world/hills.ts';
import fortCanning from '../src/world/hills/fort-canning.ts';
import labrador from '../src/world/hills/labrador.ts';
import oldChangiHospital from '../src/world/hills/old-changi-hospital.ts';
import { parseTileId, svy21ToWorld, TILE_SIZE } from '../src/world/grid.ts';
import { GroundIndex, sampleGround } from '../src/world/ground.ts';
import { unpackTile, type Tile, type TileMesh } from '../src/world/tilefile.ts';

const read = async (layer: string, id: string): Promise<Tile> =>
  unpackTile(new Uint8Array(await readFile(new URL(`../public/tiles/${layer}/${id}.tile`, import.meta.url))).buffer);

interface Case {
  name: string;
  hill: typeof fortCanning;
  on: string[];
  /** Tiles beside the hill. */
  beside: string[];
  /** SVY21 east and north of the level top, and its height above the flat land. */
  top: [e: number, n: number, lift: number];
}

const HILLS: Case[] = [
  {
    name: 'Fort Canning Hill', hill: fortCanning,
    on: ['114_119', '114_120', '114_121', '115_118', '115_119', '115_120', '115_121', '116_120'],
    beside: ['113_120', '117_119', '115_122', '115_117'],
    // The covered reservoir, 48 m above the sea, on land drawn for 4.5 m.
    top: [29500, 30640, 43.5],
  },
  {
    name: 'The hill of Old Changi Hospital', hill: oldChangiHospital,
    on: ['172_160', '172_161', '173_160', '173_161', '173_162', '174_161'],
    beside: ['171_161', '172_162', '174_160', '172_159'],
    // 42 m above the sea, on land that stands for 18 m.
    top: [44343, 41284, 24],
  },
  {
    name: 'The hill of Labrador Park', hill: labrador,
    on: ['94_108', '95_107', '95_108', '95_109', '96_106', '96_107', '96_108', '97_106'],
    beside: ['95_110', '96_105', '97_110'],
    // The memorial court between the old gun positions.
    top: [24512.5, 27702, 27.6],
  },
];

describe.each(HILLS)('$name', ({ hill, on, beside, top }) => {
  it('leaves a tile elsewhere just as it was', async () => {
    for (const id of beside) {
      const [plain, raised] = [await read('ground', id), await raise(await read('ground', id))];
      expect(raised).toEqual(plain);
    }
  });

  it('is as high as the contours say', async () => {
    const [e, n, lift] = top;
    const [tx, ty] = [Math.floor(e / TILE_SIZE), Math.floor(n / TILE_SIZE)];
    const slope = (await slopeIn(tx, ty))!;
    expect(slope.ground(e - tx * TILE_SIZE, (ty + 1) * TILE_SIZE - n)).toBeCloseTo(lift, 1);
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
    const tiles = new Map(await Promise.all(on.map(async (id) => [id, await raise(await read('ground', id))] as const)));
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
    expect(compared).toBeGreaterThan(on.length * 100);
  });

  it('puts the wheels on the ground that is drawn', async () => {
    let checked = 0;
    for (const id of on) {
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
    expect(checked).toBeGreaterThan(on.length * 375);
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
    for (const id of on) {
      const [flat, raised] = [await read('ground', id), await raise(await read('ground', id))];
      // Where a tunnel goes in, the ground has a hole, and nothing but that is missing.
      const hole = (raised.ground!.openings ?? []).reduce((sum, ring) => sum + Math.abs(ring.reduce((twice, [x, z], i) => {
        const [u, v] = ring[(i + 1) % ring.length]!;
        return twice + x * v - u * z;
      }, 0)) / 2, 0);
      const lost = flat.meshes!.map((mesh, i) => areaOf(mesh) - areaOf(raised.meshes![i]!));
      flat.meshes!.forEach((mesh, i) => {
        const near = 0.5 + areaOf(mesh) * 2e-4;
        expect(lost[i], `${id} ${mesh.material}`).toBeGreaterThan(-near);
        expect(lost[i], `${id} ${mesh.material}`).toBeLessThan(near + hole);
      });
      if (hole) expect(lost.reduce((sum, v) => sum + v, 0)).toBeGreaterThan(hole * 0.9);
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

describe('riding down the hill', () => {
  /** Rides through the points, in metres east and north of E 29000, N 30000, and gives the drawn height at each frame. */
  async function descend(route: [number, number][], fps: number): Promise<{ y: number; surface: number }[]> {
    const ground = new GroundIndex();
    for (const id of HILLS[0]!.on) ground.add(await raise(await read('ground', id)));
    const bike = new BikePhysics({ groundAt: (x, z, y) => ground.groundAt(x, z, y), blockersNear: () => [] });
    const points = route.map(([e, n]) => svy21ToWorld(29000 + e, 30000 + n));
    const [from, to] = points as [{ x: number; z: number }, { x: number; z: number }];
    expect(bike.spawn(from.x, 99, from.z, Math.atan2(to.x - from.x, from.z - to.z))).toBe(true);
    const out: { y: number; surface: number }[] = [];
    for (let next = 1; next < points.length && out.length < fps * 90; ) {
      const [dx, dz] = [points[next]!.x - bike.pose.x, points[next]!.z - bike.pose.z];
      if (Math.hypot(dx, dz) < 4) {
        next++;
        continue;
      }
      const off = Math.atan2(dx, -dz) - bike.pose.heading;
      const steer = Math.max(-1, Math.min(1, Math.atan2(Math.sin(off), Math.cos(off)) * 2.5));
      bike.update(1 / fps, { ...NO_INPUT, steer, pedal: bike.pose.speed < 6 ? 1 : 0 });
      const { x, y, z } = bike.renderPose();
      out.push({ y, surface: ground.groundAt(x, z, y + 0.3)!.surface.rise });
    }
    return out;
  }

  it.each([60, 100, 144])('goes smoothly at %i frames a second, but for the kerbs of the road it crosses', async (fps) => {
    // The path from the covered reservoir to Sang Nila Utama Garden and on to the lighthouse.
    const frames = await descend([[553.3, 720], [569.5, 682.9], [590.2, 638.9], [597.3, 598.3], [603.8, 558.6], [601.3, 536.2], [593.6, 513.1]], fps);
    expect(frames.length).toBeGreaterThan(fps * 20);
    const kerbs = frames.flatMap(({ surface }, i) => (i && surface !== frames[i - 1]!.surface ? [i] : []));
    expect(kerbs).toHaveLength(2);
    for (let i = 2; i < frames.length; i++) {
      const jerk = Math.abs(frames[i]!.y - 2 * frames[i - 1]!.y + frames[i - 2]!.y);
      const near = kerbs.some((k) => i >= k - 1 && i < k + fps / 5);
      // A kerb is 12 cm high, and must never be climbed in one frame.
      expect(jerk, `frame ${i}`).toBeLessThan(near ? 0.04 : 0.45 / fps);
    }
  });
});
