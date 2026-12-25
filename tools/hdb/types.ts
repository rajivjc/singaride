import type { GroundFloor } from './ground.ts';
import type { Use } from './join.ts';

/** One HDB block, as written by fetch.ts. Rings are local to the tile: x, z pairs in metres, the outer ring first. */
export interface HdbBlock {
  id: string;
  /** As painted on the wall: "269B". */
  block: string;
  street?: string;
  storeys?: number;
  year?: number;
  /** Homes in the block. */
  units?: number;
  uses?: Use[];
  /** What is on the ground floor. A bike can ride through an open one. */
  ground: GroundFloor;
  polygons: number[][][];
}
