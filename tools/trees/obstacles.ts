/** Finds what other agents' tiles have put on the ground, so that nothing is planted through it. */
import { HEIGHT_SAMPLES } from '../../src/world/ground.ts';
import type { Tile } from '../../src/world/tilefile.ts';

/** Shapes on one tile, in its own metres. */
export interface Obstacles {
  /** Corners of closed shapes, x and z in turn. */
  areas: number[][];
  /** x, z of both ends of each wall. */
  walls: number[];
  /** x, z and radius of each post. */
  posts: number[];
}

export interface Around {
  /** Walls and roofs that leaves must not reach into. */
  tall: Obstacles;
  /** Small, low or thin things. Leaves may hang over them, but trunks keep away. */
  small: Obstacles;
  /** Decks high enough to walk under. */
  over: number[][];
}

/** Things that start higher than this above the ground are over the treetops. */
const TREETOPS = 22;
/** Things that rise this far above the ground reach the leaves. */
const REACHES_LEAVES = 4;
/** Decks lower than this are paving and steps rather than bridges. */
const LOW_DECK = 2;

/** The floor of a bus shelter and the way from it to the kerb, in the model's own frame. The front is -z. */
const SHELTER = { model: /^bus-shelter/, side: 4.75, back: 1.25, front: -5.25 };

const none = (): Obstacles => ({ areas: [], walls: [], posts: [] });

/** `ground` gives the heights, and `tiles` are the other layers of the same tile. */
export function obstacles(ground: Tile, tiles: Tile[]): Around {
  const out: Around = { tall: none(), small: none(), over: [] };
  const samples = ground.ground!.height;
  const cell = (v: number): number => Math.min(HEIGHT_SAMPLES - 1, Math.max(0, Math.round(v / 4)));
  const floor = (x: number, z: number): number => samples[cell(z) * HEIGHT_SAMPLES + cell(x)]!;

  /** Which list a shape belongs in, or null when it is buried or above the trees. */
  const listFor = (x: number, z: number, bottom: number, top: number, thin = false): Obstacles | null => {
    const y = floor(x, z);
    if (top < y + 0.1 || bottom > y + TREETOPS) return null;
    return !thin && (top > y + REACHES_LEAVES || bottom > y + LOW_DECK) ? out.tall : out.small;
  };

  for (const { blockers: b, decks, instances } of tiles) {
    const { points, starts, heights, walls = [], circles = [] } = b ?? {};
    if (points && starts && heights) {
      starts.forEach((start, i) => {
        const ring = Array.from(points.subarray(start * 2, (starts[i + 1] ?? points.length / 2) * 2));
        listFor(ring[0]!, ring[1]!, heights[i * 2]!, heights[i * 2 + 1]!)?.areas.push(ring);
      });
    }
    for (let i = 0; i < walls.length; i += 6) {
      const [ax, az, bx, bz, bottom, top] = walls.slice(i, i + 6) as unknown as [number, number, number, number, number, number];
      listFor((ax + bx) / 2, (az + bz) / 2, bottom, top)?.walls.push(ax, az, bx, bz);
    }
    for (let i = 0; i < circles.length; i += 5) {
      const [x, z, r, bottom, top] = circles.slice(i, i + 5) as unknown as [number, number, number, number, number];
      // Lamp posts and flagpoles are tall, but trees do stand beside them.
      listFor(x, z, bottom, top, r <= 1)?.posts.push(x, z, r);
    }
    for (const { position: p, index } of decks ?? []) {
      for (let t = 0; t < index.length; t += 3) {
        const [i, j, k] = [index[t]! * 3, index[t + 1]! * 3, index[t + 2]! * 3];
        const corners = [i, j, k].flatMap((at) => [p[at]!, p[at + 2]!]);
        const above = Math.max(p[i + 1]!, p[j + 1]!, p[k + 1]!) - floor(p[i]!, p[i + 2]!);
        if (above > TREETOPS) continue;
        if (above > LOW_DECK) out.over.push(corners);
        else out.small.areas.push(corners);
      }
    }
    for (const { model, transform: t } of instances ?? []) {
      if (!SHELTER.model.test(model)) continue;
      for (let i = 0; i < t.length; i += 5) {
        const [x, z, yaw] = [t[i]!, t[i + 2]!, t[i + 3]!];
        const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)];
        const { side, back, front } = SHELTER;
        out.small.areas.push([[-side, front], [side, front], [side, back], [-side, back]].flatMap(([a, b]) => [x + a! * cos + b! * sin, z - a! * sin + b! * cos]));
      }
    }
  }
  return out;
}
