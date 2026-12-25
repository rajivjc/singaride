/** What each part of the bay's edge looks like, going round with the water on the right. */
import type { P } from '../../src/modules/river/pen.ts';
import type { Pattern } from '../../src/modules/promenade/paving.ts';

export interface Band {
  /** Metres from the edge. */
  from: number;
  to: number;
  pattern: Pattern;
  colour: string;
}

export interface Stretch {
  name: string;
  /** World metres, x and z. The nearest places on the shore are used. */
  from: P;
  /** Left out for an islet or pond, which is one closed line. */
  to?: P;
  /** `lean` tips a little over the water, `plain` stands straight, `none` where another layer has one. */
  rail: 'plain' | 'lean' | 'white' | 'none';
  /** `piles` is a deck on round piles, `braced` one on white posts and crosses, `stone` a faced wall, `none` leaves the map's wall. */
  face: 'piles' | 'braced' | 'stone' | 'none';
  bands?: Band[];
  /** Metres between lights at the foot of the railing. */
  lights?: number;
  /** Tall lamps: metres between them, and from the edge. */
  lamps?: { every: number; back: number[] };
  benches?: { every: number; back: number[] };
  /** Planters with a seat along the front. The first of `back` with room is used. */
  planters?: { every: number; long: number; back: number[]; flowers: number; pergola?: number };
  /** Palms behind the seats: metres along each row, and between rows. */
  palms?: { every: number; back: number[]; rows?: number; apart?: number };
  /** Flowers hung outside the railing: the length of a run, and of the gap after it. */
  troughs?: [run: number, gap: number];
  /** Where a pair of stairs goes down to the water, in world metres. */
  stairs?: P;
}

const TIMBER = '#917a62';
const GRANITE = '#a8a092';
const SETTS = '#75706a';

const WALK: Band[] = [{ from: 0.3, to: 0.7, pattern: 'setts', colour: SETTS }, { from: 0.7, to: 4.3, pattern: 'slabs', colour: GRANITE }, { from: 4.3, to: 4.7, pattern: 'setts', colour: SETTS }];
const BOARDWALK: Band[] = [{ from: 0.3, to: 6, pattern: 'boards', colour: TIMBER }, { from: 6, to: 6.4, pattern: 'setts', colour: SETTS }];
const SEATS = [6.6, 7.4, 8.4, 9.6, 11, 12.4, 13.6, 14.8];
const BAYFRONT = {
  rail: 'lean', face: 'piles', bands: BOARDWALK, lights: 8.5,
  planters: { every: 15, long: 9.5, back: SEATS, flowers: 0.12, pergola: 4 },
  palms: { every: 6, back: [9.4, 10.6, 11.8, 13.2, 14.6, 16, 17.4, 18.8], rows: 2, apart: 5 },
} as const satisfies Partial<Stretch>;
const BOULEVARD = {
  rail: 'plain', face: 'stone', lights: 11, troughs: [14, 9],
  bands: [{ from: 0.3, to: 0.7, pattern: 'setts', colour: SETTS }, { from: 0.7, to: 6.1, pattern: 'slabs', colour: GRANITE }, { from: 6.1, to: 6.5, pattern: 'setts', colour: SETTS }] as Band[],
  lamps: { every: 24, back: [7.2, 8] },
  benches: { every: 12, back: [7, 7.6] },
} as const satisfies Partial<Stretch>;

export const STRETCHES: Stretch[] = [
  // Esplanade Park. No photo of its edge was found, so all of it is judged from descriptions.
  { name: 'Queen Elizabeth Walk', from: [236.5, -62], to: [277.5, -146], rail: 'plain', face: 'stone', bands: [{ from: 0.3, to: 0.7, pattern: 'setts', colour: SETTS }, { from: 0.7, to: 3.4, pattern: 'slabs', colour: GRANITE }], lamps: { every: 22, back: [1, 0.8] }, benches: { every: 11, back: [2.6, 2.2] } },
  { name: 'Esplanade Park terraces', from: [277.5, -146], to: [317, -195], rail: 'plain', face: 'stone', lamps: { every: 20, back: [2.5, 3.5, 5] } },
  { name: 'Under Esplanade Bridge', from: [317, -195], to: [430.9, -190.5], rail: 'plain', face: 'stone', bands: [{ from: 0.3, to: 0.7, pattern: 'setts', colour: SETTS }], lamps: { every: 24, back: [1.2, 0.9] }, benches: { every: 16, back: [1.6] } },
  // Durian's quay has its own ledge and railing.
  { name: 'Esplanade waterfront, west', from: [438, -191], to: [605, -186], rail: 'none', face: 'none', lamps: { every: 24, back: [6, 7, 8, 9] }, benches: { every: 14, back: [6.4, 7.4, 8.6] } },
  { name: 'Esplanade waterfront, east', from: [634, -186], to: [741, -157], rail: 'none', face: 'none', lamps: { every: 24, back: [5.4, 6.4, 7.6] }, benches: { every: 14, back: [5.6, 6.6, 7.6] } },
  // A building site until 2027. ns-square.ts draws the steel wall at its edge, which starts at the hoarding.
  { name: 'West of NS Square', from: [742.5, -155], to: [757.5, -128.5], rail: 'plain', face: 'stone' },
  { name: 'NS Square', from: [757.5, -128.5], to: [1041, -163], rail: 'none', face: 'none' },
  { name: 'North of the Helix', from: [1068, -166], to: [1158, -159], rail: 'plain', face: 'stone', bands: WALK, lamps: { every: 22, back: [5.6, 6.6] }, benches: { every: 12, back: [5.4, 6.2] } },
  { name: 'By the Flyer', from: [1170, -159], to: [1275, -156], rail: 'plain', face: 'stone', bands: WALK, lamps: { every: 24, back: [5.6, 6.6] }, benches: { every: 14, back: [5.4, 6.2] } },
  // Marina Bay Sands: a boardwalk on piles, seats and planters behind it, as in photos.
  { name: 'Bayfront, by the bridges', from: [1279, 134], to: [1040.5, 66.5], rail: 'lean', face: 'piles', bands: [{ from: 0.3, to: 0.7, pattern: 'setts', colour: SETTS }], lights: 8.5 },
  { name: 'ArtScience Museum', from: [998, 48], to: [896, 185], rail: 'lean', face: 'piles', bands: [{ from: 0.3, to: 5.2, pattern: 'boards', colour: TIMBER }, { from: 5.2, to: 5.6, pattern: 'setts', colour: SETTS }], lights: 8.5 },
  { name: 'Bayfront, north', from: [896, 185], to: [887.5, 251], ...BAYFRONT },
  { name: 'Bayfront, middle', from: [881.5, 259.5], to: [760, 454.5], ...BAYFRONT },
  { name: 'Event Plaza', from: [752.5, 462], to: [667.5, 535.5], ...BAYFRONT },
  { name: 'Bayfront, south', from: [655, 566], to: [588.5, 714.5], ...BAYFRONT },
  // Jetties, islets and ponds: a railing, and nothing that would crowd them.
  { name: 'ArtScience jetty', from: [1039, 66], to: [1000, 45], rail: 'lean', face: 'none' },
  { name: 'Lily pond, north', from: [902.9, 88.2], rail: 'lean', face: 'none' },
  { name: 'Lily pond, south', from: [931, 128], rail: 'lean', face: 'none' },
  { name: 'Lily pond, east', from: [987, 92.8], rail: 'lean', face: 'none' },
  { name: 'Dome islet, north', from: [759, 455], to: [738.5, 440.7], rail: 'lean', face: 'none' },
  { name: 'Dome islet, south', from: [737, 438], to: [752, 461], rail: 'lean', face: 'none' },
  { name: 'Event Plaza jetty', from: [667, 535.5], to: [651, 566], rail: 'lean', face: 'none' },
  { name: 'Fullerton jetty, inside', from: [331.8, 247], to: [326.5, 331], rail: 'plain', face: 'none' },
  { name: 'Fullerton jetty, pavilion', from: [336.1, 280], to: [335.7, 272], rail: 'plain', face: 'none' },
  { name: 'Fullerton jetty, outside', from: [340.2, 330.5], to: [335, 288.3], rail: 'plain', face: 'none' },
  // Marina Boulevard and the Promontory: a faced sea wall, with flowers along a dark railing, as in photos.
  { name: 'Marina Boulevard', from: [575.5, 740], to: [430, 624.5], ...BOULEVARD },
  { name: 'The Promontory', from: [430, 624.5], to: [285.5, 599.5], ...BOULEVARD },
  { name: 'Marina Boulevard, west', from: [285.5, 599.5], to: [234, 565], ...BOULEVARD },
  { name: 'Customs House steps', from: [234, 565], to: [251, 546.5], rail: 'plain', face: 'stone' },
  { name: 'Customs House quay', from: [262.5, 521.5], to: [328, 466], rail: 'plain', face: 'stone', lights: 12 },
  // Clifford Pier: a white railing, crosses under the deck, and landing stairs on both sides, as in photos.
  { name: 'Clifford Pier, south', from: [299.3, 372.5], to: [330.7, 374], rail: 'white', face: 'braced', stairs: [313, 373.2] },
  { name: 'Clifford Pier, bay end', from: [330.7, 374], to: [343.9, 332.7], rail: 'white', face: 'braced' },
  { name: 'Clifford Pier, north', from: [326.3, 332], to: [294.4, 329], rail: 'white', face: 'braced', stairs: [309, 330.4] },
  // The quay between them.
  { name: 'Fullerton Bay Hotel', from: [280, 459], to: [299.3, 372.5], rail: 'plain', face: 'stone' },
  // The Fullerton's side of the river mouth, in view from Jubilee Bridge. Kept light: it is a tight place for speed.
  { name: 'Waterboat House point', from: [353.5, 23.5], to: [268, -8], rail: 'plain', face: 'stone', lights: 14 },
  { name: 'Foot of Jubilee Bridge', from: [393.5, 19], to: [363.5, 29.5], rail: 'plain', face: 'stone' },
];
