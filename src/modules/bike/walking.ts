import { svy21ToWorld } from '../../world/grid.ts';

/** One place in walking.json, where cycling isn't allowed. */
export interface WalkingPlace {
  name: string;
  /** Closed loops of SVY21 east and north, in metres. A loop inside another is a hole. */
  rings: number[][][];
}

/** Finds the places where the bike goes at walking pace. */
export class WalkingPlaces {
  private readonly places: { name: string; rings: Float64Array[]; west: number; east: number; north: number; south: number }[];

  constructor(places: readonly WalkingPlace[]) {
    this.places = places.map(({ name, rings }) => {
      const loops = rings.map((ring) => Float64Array.from(ring.flatMap(([e, n]) => {
        const { x, z } = svy21ToWorld(e, n);
        return [x, z];
      })));
      const all = loops.flatMap((loop) => [...loop]);
      const xs = all.filter((_, i) => i % 2 === 0);
      const zs = all.filter((_, i) => i % 2 === 1);
      return { name, rings: loops, west: Math.min(...xs), east: Math.max(...xs), north: Math.min(...zs), south: Math.max(...zs) };
    });
  }

  /** The name of the place around a world position. */
  at(x: number, z: number): string | null {
    for (const p of this.places) {
      if (x < p.west || x > p.east || z < p.north || z > p.south) continue;
      let inside = false;
      for (const ring of p.rings) {
        for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
          const az = ring[j + 1];
          const bz = ring[i + 1];
          if (az > z !== bz > z && x < ((ring[i] - ring[j]) * (z - az)) / (bz - az) + ring[j]) inside = !inside;
        }
      }
      if (inside) return p.name;
    }
    return null;
  }
}
