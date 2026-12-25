import { paint, Pen, range, type Paint, type V3 } from './pen.ts';

/** How far a seat is from the middle of its table, and how high. */
export const SEAT = { reach: 0.84, height: 0.45, stool: 0.74 } as const;

const IRON = paint('#2a2d2c');
const STEEL = paint('#9da2a3', 'metal');
const CHINA = paint('#d3d0c7');
const TEAK = paint('#8a5f3c', 'timber', 0.09);
/** For poles and legs, where planks would show as rings. */
const POLE = paint('#7d5637');
const GLOW = paint('#ffd9a0', 'glow');

/** Turns the pen so that local -v points at the table from seat number k of 4. */
const seated = (pen: Pen, k: number, draw: () => void): void => {
  const a = Math.PI / 4 + (k * Math.PI) / 2;
  pen.at([Math.sin(a) * SEAT.reach, 0, Math.cos(a) * SEAT.reach], [Math.cos(a), -Math.sin(a)], draw);
};

function chair(pen: Pen, frame: Paint, seat: Paint): void {
  const h = SEAT.height;
  pen.box(-0.21, 0.21, h - 0.05, h, -0.2, 0.22, seat);
  for (const u of [-0.19, 0.19]) {
    pen.bar([u, 0, -0.18], [u, h - 0.04, -0.17], 0.03, 0.03, frame);
    pen.bar([u, 0, 0.24], [u * 1.02, 0.86, 0.27], 0.03, 0.03, frame);
  }
  pen.bar([-0.2, 0.84, 0.27], [0.2, 0.84, 0.27], 0.04, 0.09, seat);
  pen.bar([-0.2, 0.67, 0.255], [0.2, 0.67, 0.255], 0.02, 0.07, seat);
}

const plate = (pen: Pen, u: number, v: number, y: number, r = 0.13): void =>
  pen.turned(u, v, [[r * 0.88, y + 0.004], [r, y + 0.018], [0, y + 0.012]], 8, CHINA);
const glass = (pen: Pen, u: number, v: number, y: number, drink: string, tall = 0.12): void =>
  pen.turned(u, v, [[0.034, y], [0.038, y + tall]], 6, paint(drink, 'glass'));
const candle = (pen: Pen, u: number, v: number, y: number): void => pen.turned(u, v, [[0.045, y], [0.045, y + 0.09]], 6, GLOW);
const napkin = (pen: Pen, u: number, v: number, y: number): void =>
  pen.face([[u - 0.07, y + 0.006, v - 0.03], [u + 0.05, y + 0.03, v - 0.07], [u + 0.08, y + 0.008, v + 0.04], [u - 0.04, y + 0.035, v + 0.06]], CHINA);
/** A menu standing folded on the table. */
const menu = (pen: Pen, u: number, v: number, y: number): void => {
  for (const s of [-1, 1]) pen.face([[u - 0.08, y, v + s * 0.05], [u + 0.08, y, v + s * 0.05], [u + 0.08, y + 0.2, v], [u - 0.08, y + 0.2, v]], paint(s < 0 ? '#5a2a24' : '#cfc7b2'));
};

const WATER = '#b9d0d3';
const JUICE = '#c69a3c';
const BEER = '#c78a2c';
const STOUT = '#5d3420';

/** What is on the dining tables. The pen is at the middle of the table top. */
const MEALS: ((pen: Pen) => void)[] = [
  // Laid for four.
  (pen) => {
    for (const k of range(4)) {
      seated(pen, k, () => {
        plate(pen, 0.02, -0.56, 0);
        glass(pen, 0.19, -0.6, 0, k % 2 ? JUICE : WATER);
      });
    }
    candle(pen, 0, 0, 0);
  },
  // Finished, and not cleared yet.
  (pen) => {
    for (const y of [0, 0.016, 0.032]) plate(pen, -0.2 + y * 0.6, 0.12, y);
    plate(pen, 0.17, -0.2, 0);
    pen.turned(-0.05, -0.24, [[0.05, 0], [0.085, 0.05], [0.07, 0.045], [0, 0.02]], 8, paint('#8d3b26'));
    napkin(pen, 0.2, -0.17, 0.014);
    napkin(pen, 0.12, 0.27, 0);
    for (const [u, v] of [[0.03, 0.06], [0.1, 0.02], [0.3, 0.1], [-0.3, -0.16]] as const) glass(pen, u, v, 0, WATER, 0.1);
  },
  // Crab in the middle, to share.
  (pen) => {
    pen.turned(0, 0, [[0.17, 0.004], [0.21, 0.035], [0, 0.025]], 10, CHINA);
    pen.ball([0, 0.05, 0], 0.12, paint('#a5401f'), 0.05, 8);
    for (const k of range(6)) {
      const a = (k / 6) * Math.PI * 2 + 0.3;
      pen.bar([Math.cos(a) * 0.08, 0.07, Math.sin(a) * 0.08], [Math.cos(a) * 0.18, 0.045, Math.sin(a) * 0.18], 0.025, 0.03, paint('#b34a22'));
    }
    for (const k of range(3)) {
      seated(pen, k, () => {
        plate(pen, 0, -0.52, 0, 0.09);
        glass(pen, 0.14, -0.56, 0, k ? BEER : WATER, 0.15);
      });
    }
  },
  // Two people and a drink each.
  (pen) => {
    glass(pen, -0.24, 0.08, 0, JUICE, 0.16);
    glass(pen, 0.26, -0.14, 0, '#8f4a3a', 0.16);
    menu(pen, 0.05, 0.22, 0);
    candle(pen, -0.02, -0.02, 0);
  },
];

const mug = (pen: Pen, u: number, v: number, colour: string, full = true): void => {
  pen.turned(u, v, [[0.045, 0], [0.05, full ? 0.16 : 0.05]], 7, paint(colour, 'glass'));
  if (full) pen.turned(u, v, [[0.05, 0.16], [0.052, 0.185], [0, 0.19]], 7, CHINA);
  else pen.turned(u, v, [[0.05, 0.05], [0.052, 0.185]], 7, paint(WATER, 'glass'));
};
const bottle = (pen: Pen, u: number, v: number, y = 0): void =>
  pen.turned(u, v, [[0.034, y], [0.034, y + 0.15], [0.014, y + 0.2], [0.014, y + 0.26], [0, y + 0.262]], 6, paint('#3b5230', 'glass'));

/** And on the barrels. */
const ROUNDS: ((pen: Pen) => void)[] = [
  (pen) => {
    mug(pen, 0.22, 0, BEER);
    mug(pen, -0.11, 0.19, BEER);
    mug(pen, -0.13, -0.18, STOUT);
  },
  // Down to the last one.
  (pen) => {
    mug(pen, 0.06, 0.24, BEER, false);
    mug(pen, -0.05, 0.16, BEER, false);
    mug(pen, 0.18, -0.16, BEER);
    napkin(pen, -0.2, -0.08, 0);
  },
  // A bucket of bottles.
  (pen) => {
    pen.turned(-0.04, 0.03, [[0.09, 0], [0.125, 0.17], [0.115, 0.165], [0, 0.12]], 10, STEEL);
    for (const [u, v] of [[-0.09, 0.05], [0.0, 0.07], [-0.03, -0.04]] as const) bottle(pen, u, v, 0.06);
    bottle(pen, 0.24, 0.1);
    mug(pen, 0.14, -0.22, BEER, false);
  },
  (pen) => {
    mug(pen, -0.2, 0.1, STOUT);
    glass(pen, 0.2, 0.14, 0, '#8f4a3a', 0.16);
    menu(pen, 0.03, -0.18, 0);
  },
];

/** Things on a table, at height y. Too small to see from further away. */
const set = (draw: (pen: Pen) => void, y: number): Model => ({
  full() {
    const pen = new Pen();
    pen.at([0, y, 0], [1, 0], () => draw(pen));
    return pen;
  },
});

function roundTable(): Pen {
  const pen = new Pen();
  pen.turned(0, 0, [[0.24, 0], [0.22, 0.03], [0.035, 0.06], [0.035, 0.7]], 8, IRON);
  pen.turned(0, 0, [[0.4, 0.7], [0.46, 0.71], [0.46, 0.74], [0, 0.741]], 14, paint('#b9b2a3', 'plaster'));
  for (const k of range(4)) seated(pen, k, () => chair(pen, IRON, paint('#7c5a3a', 'timber', 0.06)));
  return pen;
}

function squareTable(chairs: Paint): Pen {
  const pen = new Pen();
  pen.box(-0.44, 0.44, 0.7, 0.745, -0.44, 0.44, TEAK);
  for (const u of [-0.38, 0.38]) for (const v of [-0.38, 0.38]) pen.block(u, v, 0.06, 0.06, 0, 0.7, POLE, 'topbottom');
  for (const k of range(4)) seated(pen, k, () => chair(pen, chairs, chairs));
  return pen;
}

function barrel(): Pen {
  const pen = new Pen();
  const oak = paint('#7a5031', 'timber', 0.08);
  pen.turned(0, 0, [[0.27, 0], [0.33, 0.28], [0.35, 0.5], [0.33, 0.74], [0.27, 1.0]], 12, oak);
  for (const y of [0.16, 0.36, 0.66, 0.86]) pen.turned(0, 0, [[0.345 - Math.abs(y - 0.5) * 0.1, y - 0.025], [0.345 - Math.abs(y - 0.5) * 0.1, y + 0.025]], 12, IRON);
  pen.turned(0, 0, [[0.4, 1.0], [0.4, 1.04], [0, 1.041]], 14, TEAK);
  for (const k of range(4)) {
    seated(pen, k, () => {
      pen.turned(0, 0, [[0.19, 0], [0.17, 0.02], [0.03, 0.05], [0.03, SEAT.stool - 0.04]], 8, STEEL);
      pen.turned(0, 0, [[0.16, SEAT.stool - 0.05], [0.18, SEAT.stool], [0, SEAT.stool + 0.01]], 10, paint('#7b2f28'));
    });
  }
  return pen;
}

function parasol(cloth: string, trim: string): Pen {
  const pen = new Pen();
  const sides = 8;
  const r = 1.75;
  pen.turned(0, 0, [[0.03, 0.75], [0.03, 2.95], [0.045, 2.97], [0, 3.05]], 6, POLE);
  const rim = (i: number, y: number, k = 1): V3 => {
    const a = ((i + 0.5) / sides) * Math.PI * 2;
    return [Math.cos(a) * r * k, y, Math.sin(a) * r * k];
  };
  for (const i of range(sides)) {
    const colour = paint(i % 2 && trim !== cloth ? trim : cloth, 'fabric');
    pen.face([rim(i, 2.38), rim(i + 1, 2.38), [0, 2.92, 0]], colour, [0, 1, 0]);
    pen.face([rim(i, 2.38), rim(i + 1, 2.38), rim(i + 1, 2.2, 1.01), rim(i, 2.2, 1.01)], colour, [0, 2.3, 0]);
    pen.bar([0, 2.84, 0], rim(i, 2.35, 0.99), 0.02, 0.03, POLE);
    pen.bar([0, 2.2, 0], rim(i, 2.58, 0.55), 0.015, 0.02, POLE);
  }
  return pen;
}

/** Tied shut for the evening. */
function closedParasol(cloth: string): Pen {
  const pen = new Pen();
  pen.turned(0, 0, [[0.03, 0.75], [0.03, 2.95], [0.045, 2.97], [0, 3.05]], 6, POLE);
  pen.turned(0, 0, [[0.15, 1.38], [0.13, 1.7], [0.085, 1.78], [0.13, 1.9], [0.1, 2.5], [0.035, 2.93]], 7, paint(cloth, 'fabric'));
  return pen;
}

function planter(): Pen {
  const pen = new Pen();
  const box = paint('#6e5238', 'timber', 0.12);
  pen.box(-0.55, 0.55, 0.04, 0.6, -0.2, 0.2, box, 'bottomtop');
  pen.box(-0.52, 0.52, 0.5, 0.54, -0.17, 0.17, paint('#3a2c20', 'plaster'), 'ends');
  const leaves = ['#3f5c2a', '#4d6b30', '#35502a'];
  for (const k of range(26)) {
    const u = -0.46 + ((k * 0.377) % 1) * 0.92;
    const v = -0.12 + ((k * 0.619) % 1) * 0.24;
    const lean = ((k * 0.731) % 1) - 0.5;
    const tall = 0.3 + ((k * 0.271) % 1) * 0.28;
    const tip: V3 = [u + lean * 0.45, 0.52 + tall, v + (((k * 0.913) % 1) - 0.5) * 0.4];
    const c = paint(leaves[k % 3]!, 'fabric');
    pen.face([[u - 0.05, 0.52, v], [u + lean * 0.2 - 0.08, 0.52 + tall * 0.6, v], tip, [u + lean * 0.2 + 0.08, 0.52 + tall * 0.6, v + 0.03]], c);
  }
  return pen;
}

/** A table and chairs from across the street. */
function plainTable(top: string, chairs: string, round: boolean): Pen {
  const pen = new Pen();
  if (round) pen.turned(0, 0, [[0.05, 0], [0.05, 0.72], [0.44, 0.73], [0, 0.74]], 6, paint(top));
  else pen.box(-0.44, 0.44, 0.68, 0.745, -0.44, 0.44, paint(top));
  const c = paint(chairs);
  for (const k of range(4)) {
    seated(pen, k, () => {
      pen.box(-0.2, 0.2, 0.36, 0.45, -0.18, 0.2, c, 'bottom');
      pen.face([[-0.2, 0.6, 0.26], [0.2, 0.6, 0.26], [0.2, 0.88, 0.27], [-0.2, 0.88, 0.27]], c);
      for (const u of [-0.19, 0.19]) pen.face([[u, 0, 0.25], [u, 0, -0.17], [u, 0.4, -0.17], [u, 0.88, 0.27]], paint('#2f2a26'));
    });
  }
  return pen;
}

function plainParasol(cloth: string, trim: string): Pen {
  const pen = new Pen();
  const rim = (i: number, y: number): V3 => {
    const a = ((i + 0.5) / 8) * Math.PI * 2;
    return [Math.cos(a) * 1.75, y, Math.sin(a) * 1.75];
  };
  pen.block(0, 0, 0.05, 0.05, 0.7, 2.9, POLE, 'topbottom');
  for (const i of range(8)) {
    const c = paint(i % 2 ? trim : cloth, 'fabric');
    pen.face([rim(i, 2.38), rim(i + 1, 2.38), [0, 2.92, 0]], c, [0, 1, 0]);
    pen.face([rim(i, 2.38), rim(i + 1, 2.38), rim(i + 1, 2.2), rim(i, 2.2)], c, [0, 2.3, 0]);
  }
  return pen;
}

function plainPlanter(): Pen {
  const pen = new Pen();
  pen.box(-0.55, 0.55, 0.04, 0.6, -0.2, 0.2, paint('#6e5238', 'timber', 0.12), 'bottomtop');
  for (const k of range(5)) {
    const u = -0.44 + k * 0.22;
    pen.face([[u - 0.16, 0.55, -0.1], [u + 0.16, 0.55, 0.1], [u + 0.1, 1.0, 0.12], [u - 0.12, 0.92, -0.12]], paint('#3f5c2a', 'fabric'));
  }
  return pen;
}

export interface Model {
  /** Up close. */
  full(): Pen;
  /** From further away, with a tenth of the triangles. Left out if it is too small to see. */
  plain?(): Pen;
}

const parasols = (cloth: string, trim = cloth): Model => ({ full: () => parasol(cloth, trim), plain: () => plainParasol(cloth, trim) });

const closed = (cloth: string): Model => ({ full: () => closedParasol(cloth), plain: () => closedParasol(cloth) });

/** How many ways a table can be set. */
export const SETTINGS = { meals: MEALS.length, rounds: ROUNDS.length } as const;

/** The tile builder uses the names, the app draws them. */
export const MODELS: Record<string, Model> = {
  'quay-round': { full: roundTable, plain: () => plainTable('#b9b2a3', '#7c5a3a', true) },
  'quay-teak': { full: () => squareTable(paint('#6b4a30')), plain: () => plainTable('#8a5f3c', '#6b4a30', false) },
  'quay-red': { full: () => squareTable(paint('#8f372d')), plain: () => plainTable('#8a5f3c', '#8f372d', false) },
  'quay-blue': { full: () => squareTable(paint('#3c6277')), plain: () => plainTable('#8a5f3c', '#3c6277', false) },
  'quay-barrel': { full: barrel, plain: () => plainTable('#7a5031', '#7b2f28', true) },
  'quay-parasol-cream': parasols('#beb59f'),
  'quay-parasol-red': parasols('#8a332b'),
  'quay-parasol-green': parasols('#33513f', '#bdb7a5'),
  'quay-parasol-navy': parasols('#2c3b4d'),
  'quay-parasol-cream-closed': closed('#beb59f'),
  'quay-parasol-red-closed': closed('#8a332b'),
  'quay-parasol-green-closed': closed('#33513f'),
  'quay-parasol-navy-closed': closed('#2c3b4d'),
  ...Object.fromEntries(MEALS.map((draw, i) => [`quay-meal-${i}`, set(draw, 0.747)])),
  ...Object.fromEntries(ROUNDS.map((draw, i) => [`quay-round-of-drinks-${i}`, set(draw, 1.042)])),
  'quay-planter': { full: planter, plain: plainPlanter },
};
