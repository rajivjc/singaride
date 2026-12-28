/** What landmarks on a hill share. The hill itself is added when the app reads a tile (src/world/hills.ts), so they are drawn on flat land. */
import { slopeIn, type Slope } from '../../../src/world/hills.ts';
import type { Site } from '../generic.ts';
import type { P } from '../shape.ts';
import { groundAt } from './kit.ts';

/** Turns SVY21 metres, east then north, into the metres of a tile. */
export const inTile = (tile: string): ((p: P) => P) => {
  const [tx, ty] = tile.split('_').map(Number) as P;
  return ([e, n]) => [e - tx * 256, (ty + 1) * 256 - n];
};

/** A step of `d` along one direction and `o` along another. */
export const move = ([x, z]: P, [ux, uz]: P, d: number, [vx, vz]: P = [0, 0], o = 0): P => [x + ux * d + vx * o, z + uz * d + vz * o];

export const dir = (a: P, b: P): P => {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
};

export interface Hill {
  /** What the app will add to the height of something at this place. */
  liftAt(tile: string, at: P): number;
  /** The height of the ground on the hill, less what the app will add to something at `at`. Draw there with `rigid`. */
  above(site: Site, tile: string, at: P, spot: P): number;
  /** Draws something that has to stay level: the hill lifts all of it by what it is at `at`. */
  rigid(site: Site, tile: string, at: P, draw: () => void): void;
  slope(tile: string): Slope | null;
}

/** The hill under these tiles. */
export async function hillIn(tiles: readonly string[]): Promise<Hill> {
  const slopes = new Map<string, Slope | null>();
  for (const tile of tiles) {
    const [tx, ty] = tile.split('_').map(Number) as P;
    slopes.set(tile, await slopeIn(tx, ty));
  }
  const liftAt = (tile: string, [x, z]: P): number => slopes.get(tile)?.thing(x, z) ?? 0;
  return {
    liftAt,
    above: (site, tile, at, spot) => groundAt(site, ...spot) + (slopes.get(tile)?.ground(...spot) ?? 0) - liftAt(tile, at),
    rigid(site, tile, at, draw) {
      const meshes = [site.mesh, site.details];
      const from = meshes.map((m) => m.position.length);
      const { rings, circles, walls } = site.blockers;
      const before = [rings.length, circles.length, walls.length] as const;
      draw();
      const want = liftAt(tile, at);
      // What stops the bike is lifted by the hill as well, a ring by the lowest and the highest ground under it.
      for (const ring of rings.slice(before[0])) {
        const lifts = ring.points.map((p) => liftAt(tile, p));
        ring.bottom += want - Math.min(...lifts);
        ring.top += want - Math.max(...lifts);
      }
      for (const c of circles.slice(before[1])) {
        const more = want - liftAt(tile, [c[0]!, c[1]!]);
        c[3]! += more;
        c[4]! += more;
      }
      for (const w of walls.slice(before[2])) {
        const lifts = [liftAt(tile, [w[0]!, w[1]!]), liftAt(tile, [w[2]!, w[3]!])];
        w[4]! += want - Math.min(...lifts);
        w[5]! += want - Math.max(...lifts);
      }
      meshes.forEach((m, k) => {
        for (let i = from[k]!; i < m.position.length; i += 3) m.position[i + 1]! += want - liftAt(tile, [m.position[i]!, m.position[i + 2]!]);
      });
    },
    slope: (tile) => slopes.get(tile) ?? null,
  };
}

/** A level of its own on the hill, in metres along `u` and across it to the right as you look along `u`. */
export interface Frame { at: P; u: P; v: P; y: number; p(d: number, o: number): P }

/** Draws a structure that stands level at one place and faces another, both in SVY21 metres. `level` is where its height is taken from. */
export const standOn = (hill: Hill) => (site: Site, tile: string, place: P, toward: P, draw: (f: Frame) => void, level = place): void => {
  const here = inTile(tile);
  const at = here(place);
  const u = dir(at, here(toward));
  const v: P = [-u[1], u[0]];
  hill.rigid(site, tile, here(level), () => draw({ at, u, v, y: groundAt(site, ...at), p: (d, o) => move(at, u, d, v, o) }));
};

export default {};
