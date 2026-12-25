/**
 * Everything a person can be made of. One model holds every piece, and each
 * person shows a few of them, so any mix of clothes, hair and bags costs no
 * extra draw. The number is the piece's bit in the person's mask.
 */
export const PIECES = {
  tee: 0,
  shirt: 1,
  blouse: 2,
  singlet: 3,
  tunic: 4,
  trousers: 5,
  shorts: 6,
  skirt: 7,
  longSkirt: 8,
  leggings: 9,
  cropped: 10,
  bob: 11,
  longHair: 12,
  ponytail: 13,
  curls: 14,
  shortHair: 15,
  headscarf: 16,
  turban: 17,
  cap: 18,
  sunHat: 19,
  helmet: 20,
  backpack: 21,
  tote: 22,
  lanyard: 23,
  phone: 24,
  umbrella: 25,
  glasses: 26,
  drape: 27,
  shopping: 28,
  bicycle: 29,
  deliveryBox: 30,
  /** Head, neck, arms, legs and shoes. Everyone has this. */
  body: 31,
} as const;
export type Piece = keyof typeof PIECES;

/** Which of a person's colours a surface takes. `own` keeps the colour painted on the model. */
export const PAINT = { skin: 0, top: 1, bottom: 2, hair: 3, shoes: 4, accent: 5, own: 6 } as const;
export type Paint = keyof typeof PAINT;

/** How a surface moves. */
export const JOINT = { trunk: 0, head: 1, arm: 2, still: 3, frontWheel: 4, rearWheel: 5, crank: 6 } as const;
export type JointName = keyof typeof JOINT;

export const LEGS = { walk: 0, jog: 1, sit: 2, cycle: 3, swim: 4 } as const;
export type Legs = keyof typeof LEGS;

export const ARMS = { swing: 0, jog: 1, phone: 2, umbrella: 3, photo: 4, handlebar: 5, table: 6, wave: 7, strap: 8, talk: 9, pocket: 10, hip: 11, clasp: 12, fold: 13, crawl: 14, eat: 15 } as const;
export type Arms = keyof typeof ARMS;

/** From print0 to print7, each is a picture on the chest: see prints.ts. An apron covers the front, in the accent colour. */
export const PATTERNS = {
  plain: 0, stripes: 1, batik: 2, checks: 3, print0: 4, print1: 5, print2: 6, print3: 7, print4: 8, print5: 9, print6: 10, print7: 11, apron: 12,
} as const;
export type Pattern = keyof typeof PATTERNS;

export const maskOf = (pieces: Iterable<Piece>): number => {
  let mask = 1 << PIECES.body;
  for (const p of pieces) mask |= 1 << PIECES[p];
  return mask >>> 0;
};

/** Joints of the standing model, which is 1.7 m tall. Metres. */
export const FIGURE = {
  ankle: 0.08, knee: 0.47, hip: 0.9, hipSide: 0.088, shoulder: 1.385, shoulderSide: 0.185, elbow: 1.125, wrist: 0.885, neck: 1.46,
} as const;

/** Heads are modelled this much too high, and lowered to give the neck its length. */
export const HEAD_DROP = 0.034;

/** The bicycle, measured from under the rider's hips. */
export const BICYCLE = {
  hip: 0.97, crankY: 0.29, crankZ: -0.2, crank: 0.165, wheel: 0.335, rearZ: 0.23, frontZ: -0.82, pedalSide: 0.12,
} as const;
