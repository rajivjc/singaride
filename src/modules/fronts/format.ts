/**
 * How the upper floors of shophouses are written down. tools/buildings/fronts.ts
 * writes one short row of numbers for each shop, and the app builds the windows,
 * shutters and plasterwork from it, so a whole street costs a few kilobytes.
 */
export const KINDS = ['early', 'transitional', 'late', 'deco'] as const;
export type FrontKind = (typeof KINDS)[number];

export interface Front {
  /** Middle of the wall, in tile metres. */
  x: number;
  z: number;
  /** Turn about the upright, so that the model's z points at the street. */
  yaw: number;
  width: number;
  /** Where the first floor starts, above sea level. */
  y: number;
  floors: number;
  /** Height of one floor. */
  storey: number;
  kind: FrontKind;
  /** 0 bare, 1 plain mouldings, 2 the full works. */
  ornament: number;
  /** sRGB, as 0xrrggbb. */
  body: number;
  trim: number;
  shutter: number;
  seed: number;
  /** Colour of the row of tiles over the five-foot way. Null for none, left out for one by chance. */
  tiles?: number | null;
}

/** Single things that repeat: air-conditioners, pipes, bins and spiral stairs behind shops, lanterns over streets. */
export interface Rear {
  kind: 'cooler' | 'pipe' | 'stair' | 'lantern' | 'bin';
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** Pipes and stairs: how tall. Others: size, 1 as usual. */
  size: number;
  colour: number;
}

const REARS = ['cooler', 'pipe', 'stair', 'lantern', 'bin'] as const;
const cm = (v: number): number => Math.round(v * 100);

export const packFront = (f: Front): number[] => [
  cm(f.x), cm(f.z), cm(f.yaw * 10), cm(f.width), cm(f.y), f.floors, cm(f.storey),
  KINDS.indexOf(f.kind), f.ornament, f.body, f.trim, f.shutter, f.seed,
  ...(f.tiles === undefined ? [] : [f.tiles ?? -1]),
];

export function unpackFront(n: number[]): Front {
  return {
    x: n[0]! / 100, z: n[1]! / 100, yaw: n[2]! / 1000, width: n[3]! / 100, y: n[4]! / 100, floors: n[5]!, storey: n[6]! / 100,
    kind: KINDS[n[7]!]!, ornament: n[8]!, body: n[9]!, trim: n[10]!, shutter: n[11]!, seed: n[12]!,
    ...(n[13] === undefined ? {} : { tiles: n[13] < 0 ? null : n[13] }),
  };
}

export const packRear = (r: Rear): number[] => [REARS.indexOf(r.kind), cm(r.x), cm(r.y), cm(r.z), cm(r.yaw * 10), cm(r.size), r.colour];

export const unpackRear = (n: number[]): Rear => ({
  kind: REARS[n[0]!]!, x: n[1]! / 100, y: n[2]! / 100, z: n[3]! / 100, yaw: n[4]! / 1000, size: n[5]! / 100, colour: n[6]!,
});
