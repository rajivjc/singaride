import * as JEWEL from '../jewel/layout.ts';
import { Color } from 'three';
import type { Halo } from '../../look/halos.ts';
import type { Pool } from '../../look/lamps.ts';
import { DOMES, onFloor } from '../gardens/layout.ts';
import { eastFloods, jettyLamps } from './east-coast.ts';
import { lanterns, townFloods } from './toa-payoh.ts';

/** Light in linear colour, so the strength can go above 1. */
export const light = (hex: string, strength: number): Color => new Color(hex).multiplyScalar(strength);

const GOLD = '#ffb45e';
const WARM = '#ffcf94';
const WHITE = '#fff1dc';
const COOL = '#dfe9ff';

/**
 * Landmarks that are floodlit after dark: world x and z of the middle, how far
 * the light spreads, the height it reaches, colour and strength. Judged from what the
 * places are known to look like at night, not measured.
 */
const FLOODS: readonly [name: string, x: number, z: number, radius: number, top: number, hex: string, strength: number][] = [
  // Lamps around the statue rather than on it. Each side takes its light from a few metres in front
  // of it, and the stronger ones ahead of the face give the carving its shadows.
  ['Merlion, ahead', 420, 36, 4.5, 15, WHITE, 4.8],
  ['Merlion, plaza', 409, 43, 4.5, 15, WHITE, 3.8],
  ['Merlion, back', 409, 32, 4, 15, WARM, 1.8],
  ['Merlion Park', 392, 66, 24, 7, WARM, 0.55],
  ['Esplanade, theatre', 516, -336, 42, 44, GOLD, 1.0],
  ['Esplanade, concert hall', 610, -268, 40, 40, GOLD, 1.0],
  ['Marina Bay Sands, tower 1', 1046, 500, 40, 222, WARM, 0.55],
  ['Marina Bay Sands, tower 2', 1088, 404, 40, 222, WARM, 0.55],
  ['Marina Bay Sands, tower 3', 1130, 306, 40, 222, WARM, 0.55],
  // Lamps under the glass canopy, and the fountain's own light.
  ['Event Plaza, north', 881, 334, 17, 9, WARM, 0.85],
  ['Event Plaza, middle', 860, 368, 17, 9, WARM, 0.85],
  ['Event Plaza, south', 842, 400, 17, 9, WARM, 0.85],
  ['Rain Oculus', 872.5, 357, 7, 5, WHITE, 1.1],
  ['ArtScience Museum', 948, 78, 34, 68, '#b9a4ff', 1.5],
  ['Fullerton Hotel', 246, 100, 46, 58, GOLD, 1.7],
  ['Victoria Theatre', 98, -138, 30, 60, WARM, 1.7],
  ['Padang, south', 170, -240, 52, 7, WARM, 1.1],
  ['Padang, middle', 195, -330, 52, 7, WARM, 1.1],
  ['Padang, north', 225, -420, 52, 7, WARM, 1.1],
  ['Sri Veeramakaliamman Temple, tower', 189, -2291, 9, 27, WARM, 2.6],
  ['Sri Veeramakaliamman Temple, forecourt', 188, -2292, 12, 7, WARM, 1.1],
  ['House of Tan Teng Niah', 21, -2217, 10, 9, WARM, 1.5],
  ['Tekka Centre, entrance', -68, -2071, 13, 15, WHITE, 0.8],
  ['Tekka Centre, steps', -69, -2088, 9, 12, WARM, 0.7],
  ['National Gallery, dome', 50, -300, 30, 72, WARM, 0.9],
  ['National Gallery, front 1', 79, -269, 15, 44, WARM, 1.9],
  ['National Gallery, front 2', 97, -302, 15, 44, WARM, 1.9],
  ['National Gallery, front 3', 114, -335, 15, 44, WARM, 1.9],
  ['National Gallery, front 4', 132, -368, 15, 44, WARM, 1.9],
  ['National Gallery, front 5', 150, -401, 15, 44, WARM, 1.9],
  ['St Andrew’s Cathedral', 136, -560, 30, 70, COOL, 1.6],
  ['Asian Civilisations Museum', 60, -28, 32, 26, WARM, 1.4],
  ['Sultan Mosque', 905, -1662, 30, 40, GOLD, 1.6],
  ['Buddha Tooth Relic Temple', -742, 620, 24, 34, GOLD, 1.7],
  ['Sri Mariamman Temple', -604, 520, 17, 24, WARM, 1.6],
  ['Lau Pa Sat', -30, 700, 26, 22, GOLD, 1.2],
  ['Raffles Hotel', 378, -870, 40, 28, WARM, 1.2],
  ['National Museum', -245, -1050, 34, 36, WARM, 1.4],
  ['CHIJMES', 105, -885, 28, 50, WARM, 1.4],
  ['Shuang Lin, forecourt', 713, -4731, 17, 9, WARM, 0.55],
  ['Shuang Lin, first hall', 715, -4741, 11, 9, WARM, 0.6],
  ['Shuang Lin, gate', 709, -4707, 12, 10, WARM, 0.9],
  ['Shuang Lin, inner court', 717, -4772, 17, 13, WARM, 0.7],
  ['Shuang Lin, pagoda', 764.5, -4717.6, 15, 31, WARM, 1],
  ['Central Fire Station', -175, -560, 24, 40, WARM, 1.2],
  ['Old Hill Street Police Station', -290, -400, 34, 40, WARM, 1.3],
  // The net over the corner of Orchard Road is washed in violet, as in evening photos.
  ['Orchard corner, net', -2100, -1924, 24, 38, '#b08cff', 2.2],
  ['Orchard corner, east', -2068, -1914, 20, 30, '#8fa0ff', 1.6],
  ['Orchard corner, plaza', -2106, -1938, 22, 6, WARM, 0.8],
  ['Orchard hotel with the red roof', -1984, -1981, 30, 122, GOLD, 0.8],
  ['Ngee Ann City, west tower', -1849, -1729, 34, 92, '#ff8468', 1.2],
  ['Ngee Ann City, east tower', -1742, -1674, 34, 92, '#ff8468', 1.2],
  ['Ngee Ann City, entrance', -1790, -1722, 20, 32, WARM, 0.9],
  ['Ngee Ann City, forecourt', -1781, -1740, 30, 8, WARM, 0.9],
  ['Peranakan Place', -1307, -1602, 28, 6, WARM, 0.8],
  ['Marina Square plaza, west', 698, -526, 13, 8, WARM, 0.7],
  ['Marina Square plaza, middle', 716, -514, 13, 8, WARM, 0.7],
  ['Marina Square plaza, east', 737, -508, 13, 8, WARM, 0.7],
  ['Suntec plaza', 786, -778, 14, 8, WARM, 0.7],
  ['Suntec arcade', 768, -802, 15, 9, WARM, 0.7],
  ['Millenia Walk plaza, west', 936, -614, 13, 8, WARM, 0.7],
  ['Millenia Walk plaza, east', 1012, -600, 13, 8, WARM, 0.7],
  ['Millenia lawn 1', 1010, -544, 9, 7, WARM, 1.3],
  ['Millenia lawn 2', 1022, -528, 9, 7, WARM, 1.3],
  ['Millenia lawn 3', 1054, -528, 9, 7, WARM, 1.3],
  ['Millenia lawn 4', 1067, -546, 9, 7, WARM, 1.3],
  ['Millenia lawn 5', 1014, -506, 9, 7, WARM, 1.3],
  ['Millenia figures', 1038, -550, 15, 12, WARM, 0.6],
  ['Millenia pool', 1008, -545, 10, 9, WARM, 0.7],
  ['Millenia Walk canopy 1', 843, -620, 13, 9, WARM, 0.9],
  ['Millenia Walk canopy 2', 871, -620, 13, 9, WARM, 0.9],
  ['Millenia Walk canopy 3', 899, -618, 13, 9, WARM, 0.9],
  ['Millenia Walk canopy 4', 936, -576, 13, 9, WARM, 0.9],
  ['Millenia Walk canopy 5', 936, -548, 13, 9, WARM, 0.9],
  ['Millenia Walk canopy 6', 926, -518, 13, 9, WARM, 0.9],
  ['Millenia Walk canopy 7', 936, -476, 13, 9, WARM, 0.9],
  ['Singapore Flyer', 1365, -250, 60, 178, '#a58cff', 0.35],
  ['Toa Payoh lookout tower', -244, -4802.6, 9, 29, WHITE, 1.1],
  ['Toa Payoh Town Park, waterfall', -255, -4746, 6, 6, WHITE, 1.0],
  ['Cavenagh Bridge', 150, 62, 24, 14, WHITE, 1.3],
  ['Anderson Bridge', 225, -8, 24, 14, WARM, 1.3],
];

/** Lamps among the plants under the glass of the two domes at the Gardens, in rows along the floor. */
const PLANTS = light('#ffe9c4', 2.8);
const domeLamps = DOMES.flatMap((dome) => [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9].flatMap((u) => [0.08, 0.36, 0.64, 0.92].map((v): Pool => {
  const [x, z] = onFloor(dome, u, v);
  return { x, z, radius: 7, top: dome.name === 'cloud' ? 36 : 17, colour: PLANTS };
})));

/** In Jewel: warm lamps among the plants, and lines of them along the galleries and round the water. */
const jewelLamps: Pool[] = [
  ...JEWEL.BEDS.map(({ at: [x, z] }) => ({ x, z, radius: 6, top: 16, colour: light('#ffd9a0', 0.9) })),
  ...JEWEL.HILLS.flatMap(({ line }) => line.filter((_, i) => i % 9 === 4).map(({ p: [x, z], y }) => ({ x, z, radius: 5, top: y + 9, colour: light('#ffd28e', 0.55) }))),
  ...Array.from({ length: 30 }, (_, i) => {
    const [x, z] = JEWEL.onOval([JEWEL.GARDEN[0] + 2, JEWEL.GARDEN[1] + 2], (i / 30) * Math.PI * 2);
    return { x, z, radius: 7, top: 33, colour: light('#ffe2b4', 0.75) };
  }),
  ...Array.from({ length: 10 }, (_, i) => ({ x: JEWEL.POOL.at[0] + Math.cos(i * 0.628) * 15, z: JEWEL.POOL.at[1] + Math.sin(i * 0.628) * 15, radius: 5, top: 12, colour: light('#cfe4ff', 0.4) })),
];

export const floods: readonly Pool[] = [
  ...jewelLamps,
  ...FLOODS.map(([, x, z, radius, top, hex, strength]) => ({ x, z, radius, top, colour: light(hex, strength) })),
  ...domeLamps,
  ...townFloods,
  ...eastFloods,
];

/** The glow of single lamps that belong to a building: world x, y and z, the size of the glow in metres, colour and strength. */
export const beacons: readonly Halo[] = [
  // The blue lantern on the round tower at Millenia, see millenia.ts.
  { x: 1048, y: 164.5, z: -693, size: 46, colour: light('#4a5cff', 2.2) },
  // Path lamps by the lawn there.
  { x: 1010, y: 7, z: -544, size: 3, colour: light(WARM, 2.4) },
  { x: 1022, y: 7, z: -528, size: 3, colour: light(WARM, 2.4) },
  { x: 1054, y: 7, z: -528, size: 3, colour: light(WARM, 2.4) },
  { x: 1067, y: 7, z: -546, size: 3, colour: light(WARM, 2.4) },
  { x: 1014, y: 7, z: -506, size: 3, colour: light(WARM, 2.4) },
  ...lanterns,
  ...jettyLamps,
];
