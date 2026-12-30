/** A picture of ours and where it was taken, in world metres. Heading, pitch and lens are in degrees. */
export interface Spot {
  /** In links, so it never changes, and a number is never used again. */
  id: number;
  name: string;
  x: number;
  y: number;
  z: number;
  heading: number;
  pitch: number;
  fov: number;
}

/** After a change here, or to what a picture shows: `node tools/spot/pictures.ts`. No places of worship, war or mourning. */
export const SPOTS: readonly Spot[] = [
  { id: 1, name: 'Merlion Park', x: 423.9, y: 5.3, z: 10.9, heading: -149.4, pitch: 2.4, fov: 45 },
  { id: 2, name: 'Boat Quay', x: -153.8, y: 5.3, z: -86.7, heading: 164.5, pitch: 1.2, fov: 55 },
  { id: 3, name: 'The lane beside the House of Tan Teng Niah', x: 99.3, y: 5.3, z: -2190.4, heading: -78.7, pitch: 0.3, fov: 55 },
  { id: 4, name: 'The Helix', x: 1028.5, y: 5.3, z: -171.4, heading: 148.9, pitch: 4.1, fov: 48 },
  { id: 5, name: 'Duxton Hill', x: -840.7, y: 5.3, z: 900.9, heading: -9.9, pitch: 0.5, fov: 58 },
  { id: 6, name: 'National Museum', x: -190.1, y: 5.2, z: -1090.3, heading: -132.2, pitch: 4.6, fov: 56 },
  { id: 7, name: 'Supertree Grove', x: 1529.4, y: 5.3, z: 668.9, heading: -48.6, pitch: 7.7, fov: 58 },
  { id: 8, name: 'The river path at Clarke Quay', x: -449.4, y: 5.2, z: -338.4, heading: 128.2, pitch: 1, fov: 52 },
  { id: 9, name: 'Orchard Road', x: -1998.6, y: 5.2, z: -1907.4, heading: -111.7, pitch: 9.4, fov: 64 },
  { id: 10, name: 'Toa Payoh Dragon Playground', x: 373, y: 5.2, z: -4944.9, heading: 34.9, pitch: -3.1, fov: 56 },
  { id: 11, name: 'Fullerton Road', x: 327.4, y: 5.2, z: 171.4, heading: -49, pitch: 4.2, fov: 50 },
  { id: 12, name: 'Haji Lane', x: 892.8, y: 5.3, z: -1535.9, heading: 141.4, pitch: -0.3, fov: 60 },
  { id: 13, name: 'Behind Emerald Hill', x: -1341.5, y: 5.3, z: -1673.8, heading: 144, pitch: 0.3, fov: 58 },
  { id: 14, name: 'Across from the ArtScience Museum', x: 906.1, y: 5.3, z: -56, heading: 167.4, pitch: 4.4, fov: 52 },
  { id: 15, name: 'Koon Seng Road', x: 5747.2, y: 5.2, z: -2554.4, heading: 52.9, pitch: 0.6, fov: 56 },
  { id: 16, name: 'Raffles Hotel', x: 449.8, y: 5.2, z: -821.6, heading: -21.2, pitch: 2.8, fov: 56 },
  { id: 17, name: 'The road behind Siloso Beach', x: -4291.2, y: 5.2, z: 3422.3, heading: -59.9, pitch: -0.1, fov: 58 },
  { id: 18, name: 'Tiong Bahru flats', x: -2240.1, y: 5.2, z: 469.9, heading: 0, pitch: 3.1, fov: 58 },
  { id: 19, name: 'Singapore Flyer', x: 1276.8, y: 5.3, z: -139.5, heading: 41.1, pitch: 23.9, fov: 68 },
  { id: 20, name: 'Beside the Fullerton Hotel', x: 260.6, y: 5.3, z: 27.6, heading: -116.4, pitch: 0.6, fov: 48 },
  { id: 21, name: 'Marina Bay Sands', x: 913.2, y: 5.3, z: 121.7, heading: 149.7, pitch: 13.7, fov: 62 },
  { id: 22, name: 'The rocks at East Coast Park', x: 8362.6, y: 3.1, z: -1793.5, heading: -119.9, pitch: 0.2, fov: 58 },
  { id: 23, name: 'The square at VivoCity', x: -3222.8, y: 5.2, z: 2515.5, heading: 77.1, pitch: 2.7, fov: 60 },
];

/** All of them small and in one file, for the list. */
export const SHEET = { url: 'spot/sheet.webp', columns: 4 };
export const pictureOf = ({ id }: Spot): string => `spot/${id}.webp`;
export const ours = (id: number | string | null): Spot | null => SPOTS.find((s) => String(s.id) === String(id)) ?? null;
