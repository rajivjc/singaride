/** The murals on Haji Lane and in the back lanes of Tiong Bahru. tools/murals puts them on their walls, and the app paints them. */
/** The side of a mapped building that faces a compass-like direction (x east, z south). */
export interface MappedWall {
  building: string;
  faces: [number, number];
  /** Metres left clear at the end nearer the lane, where the five-foot way opens. */
  clear: number;
}

/** A stretch of a wall that one of our own models draws, left to right seen from the front, in world metres. */
export interface DrawnWall {
  a: [number, number];
  b: [number, number];
}

export interface Mural {
  /** Also the name of its material. */
  id: string;
  tile: string;
  wall: MappedWall | DrawnWall;
  /** Height of the painted part above the ground. */
  from: number;
  to: number;
  /** Size of the picture in pixels. */
  pixels: [number, number];
}

/** Where an open five-foot way takes the end of the wall nearer the lane. */
const OPEN = 2.7;
const FULL = { from: 0.1, to: 7.25 };
/** The walls of the yards behind the old flats are three metres high. */
const YARD = { from: 0.2, to: 2.95, pixels: [1408, 323] as [number, number] };

/**
 * Every wall here is seen from a street. tools/buildings/landmarks/kampong-glam.ts keeps those on Haji Lane free of shops
 * and windows, and tools/tiong-bahru leaves out the doors behind its own.
 */
export const MURALS: Mural[] = [
  { id: 'mural-cat', tile: '120_122', wall: { building: 'd28b7826', faces: [0.61, 0.79], clear: OPEN }, ...FULL, pixels: [1024, 952] },
  { id: 'mural-stars', tile: '120_122', wall: { building: '1ef96679', faces: [-0.6, -0.8], clear: OPEN }, ...FULL, pixels: [1408, 912] },
  { id: 'mural-kampong', tile: '120_122', wall: { building: '16588d8a', faces: [-0.75, 0.66], clear: 0.2 }, ...FULL, pixels: [1600, 900] },
  { id: 'mural-batik', tile: '120_122', wall: { building: '16588d8a', faces: [0.63, 0.77], clear: 0.2 }, from: 1.6, to: 5.4, pixels: [1408, 352] },
  { id: 'mural-waves', tile: '120_122', wall: { building: '07272f57', faces: [0.63, 0.78], clear: 0.2 }, from: 1.6, to: 5, pixels: [1536, 332] },
  { id: 'mural-bicycles', tile: '120_122', wall: { building: '2aeb9c1f', faces: [-0.63, -0.77], clear: 0.2 }, from: 1.6, to: 4.7, pixels: [1280, 384] },
  { id: 'mural-aeroplane', tile: '109_115', wall: { a: [-2023.14, 451.94], b: [-2032.57, 459.37] }, ...YARD },
  { id: 'mural-kueh', tile: '109_115', wall: { a: [-1966.92, 407.52], b: [-1976.35, 414.94] }, ...YARD },
  { id: 'mural-stair-cats', tile: '109_115', wall: { a: [-1986.49, 293.38], b: [-1977.08, 285.95] }, ...YARD },
  { id: 'mural-sunbirds', tile: '109_115', wall: { a: [-1909.76, 362.54], b: [-1919.19, 369.97] }, ...YARD },
  { id: 'mural-otters', tile: '108_115', wall: { a: [-2095.63, 379.4], b: [-2086.19, 371.99] }, ...YARD },
];
