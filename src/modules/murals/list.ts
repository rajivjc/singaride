/** The murals on Haji Lane. tools/murals puts them on their walls, and the app paints them. */
export interface Mural {
  /** Also the name of its material. */
  id: string;
  /** The wall it is on: the building, and a point the wall faces, as a compass-like direction (x east, z south). */
  building: string;
  tile: string;
  faces: [number, number];
  /** Metres left clear at the end nearer the lane, where the five-foot way opens. */
  clear: number;
  /** Height of the painted part above the ground. */
  from: number;
  to: number;
  /** Size of the picture in pixels. */
  pixels: [number, number];
}

/** Where an open five-foot way takes the end of the wall nearer the lane. */
const FULL = { from: 0.1, to: 7.25, clear: 2.7 };

/** Every wall here is seen from a street. tools/buildings/landmarks/kampong-glam.ts keeps them free of shops and windows. */
export const MURALS: Mural[] = [
  { id: 'mural-cat', building: 'd28b7826', tile: '120_122', faces: [0.61, 0.79], ...FULL, pixels: [1024, 952] },
  { id: 'mural-stars', building: '1ef96679', tile: '120_122', faces: [-0.6, -0.8], ...FULL, pixels: [1408, 912] },
  { id: 'mural-kampong', building: '16588d8a', tile: '120_122', faces: [-0.75, 0.66], ...FULL, clear: 0.2, pixels: [1600, 900] },
  { id: 'mural-batik', building: '16588d8a', tile: '120_122', faces: [0.63, 0.77], from: 1.6, to: 5.4, clear: 0.2, pixels: [1408, 352] },
  { id: 'mural-waves', building: '07272f57', tile: '120_122', faces: [0.63, 0.78], from: 1.6, to: 5, clear: 0.2, pixels: [1536, 332] },
  { id: 'mural-bicycles', building: '2aeb9c1f', tile: '120_122', faces: [-0.63, -0.77], from: 1.6, to: 4.7, clear: 0.2, pixels: [1280, 384] },
];
