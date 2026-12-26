import { svy21ToWorld, wgs84ToSvy21 } from '../../world/grid.ts';
import type { Role } from './looks.ts';

export type Mix = Partial<Record<Role, number>>;

/**
 * Part of the city with its own crowd. `eaters` sit at tables and queue at stalls, where they are not the usual visitors. `busy` is people for each metre of footpath, and `shops` is
 * groups standing outside the buildings, for each metre along one side.
 */
interface Place { at: [lat: number, lon: number]; radius: number; busy: number; mix: Mix; shops?: number; eaters?: Mix }

const OFFICE: Mix = { office: 72, resident: 14, tourist: 6, elder: 3, student: 5 };
const RIVER: Mix = { evening: 42, office: 22, tourist: 24, resident: 10, elder: 2 };
const SIGHTS: Mix = { tourist: 64, resident: 16, evening: 8, student: 6, elder: 6 };
const WATERFRONT: Mix = { tourist: 34, resident: 26, jogger: 22, evening: 10, elder: 5, student: 3 };
const PARK: Mix = { jogger: 34, resident: 38, elder: 16, tourist: 8, student: 4 };
const OLD_TOWN: Mix = { resident: 36, tourist: 30, elder: 22, evening: 6, student: 6 };
const SHOPPERS: Mix = { tourist: 38, resident: 30, evening: 14, student: 12, elder: 6 };
const HEARTLAND: Mix = { resident: 54, elder: 22, student: 14, child: 5, office: 5 };
const CITY: Mix = { resident: 46, office: 16, elder: 12, student: 14, tourist: 12 };

/** The first one that covers a spot wins, so small places come before large ones. Five in the afternoon. */
const PLACES: readonly Place[] = [
  { at: [1.2868, 103.8545], radius: 75, busy: 0.2, mix: SIGHTS }, // Merlion Park
  { at: [1.284, 103.8515], radius: 170, busy: 0.17, mix: OFFICE }, // Raffles Place
  { at: [1.2867, 103.8497], radius: 130, busy: 0.24, mix: RIVER }, // Boat Quay
  { at: [1.2906, 103.8465], radius: 170, busy: 0.2, mix: RIVER }, // Clarke Quay
  { at: [1.2895, 103.839], radius: 250, busy: 0.05, mix: RIVER }, // Robertson Quay
  { at: [1.2796, 103.8537], radius: 260, busy: 0.12, mix: OFFICE }, // Marina Bay Financial Centre
  { at: [1.2787, 103.8487], radius: 330, busy: 0.15, mix: OFFICE, shops: 0.03 }, // Shenton Way and Robinson Road
  { at: [1.283, 103.8444], radius: 230, busy: 0.1, mix: OLD_TOWN }, // Chinatown
  { at: [1.3009, 103.859], radius: 112, busy: 0.3, mix: SHOPPERS, shops: 0.09 }, // Haji Lane
  { at: [1.3013, 103.8599], radius: 80, busy: 0.3, mix: SHOPPERS, shops: 0.08 }, // Bussorah Street
  { at: [1.3017, 103.859], radius: 240, busy: 0.08, mix: OLD_TOWN }, // Kampong Glam
  { at: [1.3002, 103.8555], radius: 190, busy: 0.1, mix: CITY }, // Bugis
  { at: [1.28407, 103.85854], radius: 95, busy: 0.15, mix: SIGHTS, shops: 0.03 }, // The plaza in front of Marina Bay Sands
  { at: [1.2834, 103.8607], radius: 270, busy: 0.09, mix: WATERFRONT }, // Marina Bay Sands
  { at: [1.2816, 103.8636], radius: 420, busy: 0.038, mix: SIGHTS }, // Gardens by the Bay
  { at: [1.2888, 103.856], radius: 260, busy: 0.08, mix: WATERFRONT }, // Esplanade
  { at: [1.2893, 103.8632], radius: 270, busy: 0.055, mix: WATERFRONT }, // Flyer
  { at: [1.291, 103.8515], radius: 300, busy: 0.055, mix: { tourist: 30, office: 22, resident: 28, student: 14, elder: 6 } }, // Civic District
  { at: [1.3119, 103.8396], radius: 75, busy: 0.1, mix: { tourist: 44, evening: 24, resident: 22, office: 10 } }, // Newton Food Centre
  { at: [1.29, 103.872], radius: 900, busy: 0.02, mix: PARK }, // Marina East and Tanjong Rhu
  { at: [1.335, 103.851], radius: 1300, busy: 0.05, mix: HEARTLAND, eaters: { resident: 48, elder: 28, student: 14, child: 10 } }, // Toa Payoh
];
const ELSEWHERE = { busy: 0.04, mix: CITY };

const placed = PLACES.map((p) => {
  const { e, n } = wgs84ToSvy21(...p.at);
  return { ...p, ...svy21ToWorld(e, n) };
});

export function placeAt(x: number, z: number): { busy: number; mix: Mix; shops: number; eaters?: Mix } {
  const { busy, mix, shops = 0, eaters }: Pick<Place, 'busy' | 'mix' | 'shops' | 'eaters'> = placed.find((p) => Math.hypot(p.x - x, p.z - z) < p.radius) ?? ELSEWHERE;
  return { busy, mix, shops, ...(eaters && { eaters }) };
}

/**
 * Where people stop for pictures: the view they stand in front of, and how near it they gather.
 * `crowd` more stand around it and look, half of them on the side it faces: `front`, in radians from east towards south.
 */
export const PHOTO_SPOTS = ([
  { at: [1.28684, 103.85452], from: 9, to: 32, groups: 14, crowd: 75, front: 0.12 }, // The Merlion
  { at: [1.2851, 103.8593], from: 8, to: 45, groups: 5, crowd: 0, front: 0 }, // The bay, from Marina Bay Sands
  { at: [1.2894, 103.8553], from: 6, to: 40, groups: 4, crowd: 0, front: 0 }, // The Esplanade's waterfront
  { at: [1.2819, 103.864], from: 10, to: 60, groups: 5, crowd: 0, front: 0 }, // The Supertrees
] as { at: [number, number]; from: number; to: number; groups: number; crowd: number; front: number }[]).map(({ at, ...rest }) => {
  const { e, n } = wgs84ToSvy21(...at);
  return { ...rest, ...svy21ToWorld(e, n) };
});

/** An open square with a view. How many groups are out in the daytime, and in the evening. */
export interface Square {
  /** Corners in world x and z, clear of the walls. */
  area: readonly (readonly [x: number, z: number])[];
  /** The edge with the view, which is on the right when walking along it. */
  edge: readonly (readonly [x: number, z: number])[];
  /** Friends talking, families taking pictures and people waiting, all over the square. */
  groups: { day: number; evening: number };
  /** Groups who stand at the edge and look out. */
  watching: { day: number; evening: number };
  mix: { day: Mix; evening: Mix };
}

const BAYFRONT = {
  day: { tourist: 58, resident: 20, student: 6, elder: 8, child: 8 },
  evening: { tourist: 48, evening: 22, resident: 14, office: 6, elder: 4, child: 6 },
} satisfies Square['mix'];

export const SQUARES: readonly Square[] = [
  { // Between Marina Bay Sands and the bay. After dark people come for the lights on the water.
    area: [[905, 262], [884, 312], [884, 324], [899, 332], [858, 402], [843, 394], [792, 458], [778, 448], [813, 396], [822, 345], [848, 306], [882, 274]],
    edge: [[884, 262], [862, 274], [838, 297], [820, 322], [809, 352], [808, 372], [803, 390], [785, 415]],
    groups: { day: 22, evening: 26 },
    watching: { day: 12, evening: 34 },
    mix: BAYFRONT,
  },
  { // The street behind the first row of shops, under the big canopy.
    area: [
      [946, 186], [932, 226], [923, 252], [888, 318], [906, 331], [863, 406], [845, 399], [766, 498], [766, 546], [838, 458], [878, 409], [898, 362],
      [947, 254], [956, 234], [962, 212], [972, 190],
    ],
    edge: [[935, 215], [921, 250], [885, 320], [860, 405], [843, 397], [800, 452], [765, 497]],
    groups: { day: 28, evening: 38 },
    watching: { day: 0, evening: 0 },
    mix: BAYFRONT,
  },
];

/** Where people walk although the map has no path. World x, y and z of each corner, and the width in metres. */
export const STROLLS: readonly { id: string; width: number; points: readonly (readonly [x: number, y: number, z: number])[] }[] = [
  // The same street.
  { id: 'behind-the-shops', width: 8, points: [[953, 3.1, 190], [943, 3.1, 236], [923, 3.1, 288], [908.5, 3.1, 330], [891, 3.1, 370], [869, 3.1, 407], [820, 3.1, 456], [766, 3.1, 522]] },
];
