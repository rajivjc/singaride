/**
 * What use does to a road: tyre-darkened tracks, repair patches, sealed cracks
 * and manhole covers. None of it is in LTA's data, so where it goes is invented.
 */
import type { Lane } from './lanes.ts';
import { Path, randomFrom } from './line.ts';
import { GROUND, type Point, type Roads } from './road.ts';
import type { Sheet } from './sheet.ts';

/** Read by src/modules/markings/materials.ts. Stored in the red channel, in tenths. */
export const KIND = { track: 0, patch: 1, crack: 2, round: 3, square: 4, grate: 5, strip: 6 } as const;

/** Sizes are stored in a byte, as a share of these. */
const HALF_WIDTH = 5;
const HALF_LENGTH = 10;
const HALF_STRIP = 40;

const RESURFACED_EVERY = 330;
const TRENCH_EVERY = 300;
const PATCH_EVERY = 75;
/** In each lane. LTA asks for covers to be kept out of the lanes where there is room elsewhere. */
const COVER_EVERY = 120;
const CRACK_EVERY = 190;

export class Wearer {
  private readonly roads: Roads;
  private readonly sheet: Sheet;

  constructor(roads: Roads, sheet: Sheet) {
    this.roads = roads;
    this.sheet = sheet;
  }

  wear(lanes: Lane[]): void {
    // New asphalt first, then the traffic that has run over it since. Small repairs come last.
    for (const lane of lanes) {
      const [x, z] = lane.path.points[0]!;
      const random = randomFrom(z, x, lane.path.length);
      this.along(lane, RESURFACED_EVERY, random, (s) => this.strip(lane, s, 0, lane.width - 0.2, 14 + random() * 55));
      this.along(lane, TRENCH_EVERY, random, (s) => {
        const wide = 0.45 + random() * 0.4;
        this.strip(lane, s, (random() - 0.5) * (lane.width - 0.6 - wide), wide, 7 + random() * 30);
      });
    }
    for (const lane of lanes) this.track(lane);
    for (const lane of lanes) {
      const [x, z] = lane.path.points[0]!;
      const random = randomFrom(x, z, lane.path.length);
      this.along(lane, PATCH_EVERY, random, (s) => {
        const wide = random() < 0.35 ? lane.width - 0.5 : 0.7 + random() * 1.1;
        const long = 1.4 + random() ** 2 * 7;
        const side = (random() - 0.5) * (lane.width - 0.4 - wide);
        this.box(KIND.patch, lane, s, side, wide, long);
      });
      this.along(lane, CRACK_EVERY, random, (s) => this.crack(lane, s, random));
      if (lane.level !== GROUND) continue;
      this.along(lane, COVER_EVERY, random, (s) => {
        // Between the wheels, where covers are put when there is a choice.
        const side = (random() - 0.5) * 0.7;
        // The shader reads how worn this one is from the decimals.
        const luck = random() * 0.4;
        if (random() < 0.65) this.box(KIND.round + luck, lane, s, side, 0.86, 0.86);
        else this.box(KIND.square + luck, lane, s, side, random() < 0.5 ? 0.8 : 1.3, 0.8);
      });
    }
  }

  private along(lane: Lane, every: number, random: () => number, put: (s: number) => void): void {
    for (let s = random() * every * 2; s < lane.path.length - 5; s += every * (0.3 + 1.4 * random())) if (s > 5) put(s);
  }

  private track({ path, level, width }: Lane): void {
    const half = Math.min(1.5, width / 2);
    for (const strip of path.strips(-half, half, 0, path.length, 60)) {
      const [a] = strip.shape;
      const [, b] = strip.shape;
      const { way } = path.spot((strip.from + strip.to) / 2);
      const middle: Point = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      for (const laid of this.roads.lay(strip.shape, level)) {
        this.sheet.add(laid, (x, z) => {
          const along = (x - middle[0]) * way[0] + (z - middle[1]) * way[1];
          const across = (z - middle[1]) * way[0] - (x - middle[0]) * way[1];
          // Fades in and out at the ends of the lane, where the traffic spreads out.
          const s = strip.from + along;
          const fade = Math.min(1, s / 7, (path.length - s) / 7);
          return { uv: [across, s % 250], color: [KIND.track / 10, Math.max(0, fade), 0] };
        });
      }
    }
  }

  /** A long rectangle that follows the lane: a resurfaced stretch, or a trench dug for a pipe. */
  private strip({ path, level }: Lane, from: number, side: number, wide: number, long: number): void {
    // In whole steps of the byte that holds it, so that the edge lands on the edge.
    const l = Math.round((Math.min(long, path.length - from - 2) / 2 / HALF_STRIP) * 255) * (HALF_STRIP / 255);
    const w = Math.round((wide / 2 / HALF_WIDTH) * 255) * (HALF_WIDTH / 255);
    if (l < 2) return;
    for (const { shape, from: a } of path.strips(side - w, side + w, from, from + l * 2, 20)) {
      const start: Point = [(shape[0]![0] + shape[1]![0]) / 2, (shape[0]![1] + shape[1]![1]) / 2];
      const [dx, dz] = [shape[3]![0] - shape[0]![0] + shape[2]![0] - shape[1]![0], shape[3]![1] - shape[0]![1] + shape[2]![1] - shape[1]![1]];
      const n = Math.hypot(dx, dz) || 1;
      const way: Point = [dx / n, dz / n];
      for (const laid of this.roads.lay(shape, level)) {
        this.sheet.add(laid, (x, z) => {
          const [px, pz] = [x - start[0], z - start[1]];
          return { uv: [pz * way[0] - px * way[1], a - from - l + px * way[0] + pz * way[1]], color: [KIND.strip / 10, w / HALF_WIDTH, l / HALF_STRIP] };
        });
      }
    }
  }

  /** A rectangle in the lane. `uv` is metres from its middle. */
  private box(kind: number, { path, level }: Lane, s: number, side: number, wide: number, long: number): void {
    const { point: middle, way } = path.spot(s, side);
    const corner = (u: number, v: number): Point => [middle[0] - way[1] * u + way[0] * v, middle[1] + way[0] * u + way[1] * v];
    const [w, l] = [wide / 2, long / 2];
    for (const laid of this.roads.lay([corner(-w, -l), corner(w, -l), corner(w, l), corner(-w, l)], level)) {
      this.sheet.add(laid, (x, z) => {
        const [dx, dz] = [x - middle[0], z - middle[1]];
        return { uv: [dz * way[0] - dx * way[1], dx * way[0] + dz * way[1]], color: [kind / 10, w / HALF_WIDTH, l / HALF_LENGTH] };
      });
    }
  }

  /** A wandering line of black sealant. */
  private crack({ path, level, width }: Lane, from: number, random: () => number): void {
    const long = Math.min(path.length - from - 1, 2 + random() * 7);
    if (long < 2) return;
    const acrossRoad = random() < 0.3;
    const points: Point[] = [];
    let side = (random() - 0.5) * (width - 1);
    if (acrossRoad) {
      let s = from;
      for (let u = -width / 2 + 0.2; u < width / 2 - 0.1; u += 0.35) points.push(path.spot((s += (random() - 0.5) * 0.35), u).point);
    } else {
      for (let s = 0; s < long; s += 0.6) points.push(path.spot(from + s, (side += (random() - 0.5) * 0.3)).point);
    }
    const line = new Path(points);
    if (line.points.length < 2) return;
    for (const { shape, from: s0 } of line.strips(-0.03, 0.03)) {
      const [a, b] = shape;
      const middle: Point = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const { way } = line.spot(s0 + 0.01);
      for (const laid of this.roads.lay(shape, level)) {
        this.sheet.add(laid, (x, z) => ({
          uv: [(z - middle[1]) * way[0] - (x - middle[0]) * way[1], s0],
          color: [KIND.crack / 10, 0.03 / HALF_WIDTH, 0],
        }));
      }
    }
  }
}
