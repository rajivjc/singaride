/**
 * Arrows and lettering, as convex shapes. x is to the driver's right and y is
 * ahead, both in metres from the marking's middle.
 */
export type Glyph = [x: number, y: number][][];

const bar = (ax: number, ay: number, bx: number, by: number, width: number): [number, number][] => {
  const d = Math.hypot(bx - ax, by - ay);
  const nx = ((by - ay) / d) * (width / 2);
  const ny = (-(bx - ax) / d) * (width / 2);
  return [[ax - nx, ay - ny], [ax + nx, ay + ny], [bx + nx, by + ny], [bx - nx, by - ny]];
};

const SHAFT = 0.16;
/** Arrows are drawn long, because a driver sees them at a very low angle. */
const AHEAD: Glyph = [bar(0, -2, 0, 0.75, SHAFT), [[-0.36, 0.55], [0.36, 0.55], [0, 2]]];

/** A shaft that bends off to one side. `side` is 1 for right. `up` is where the bend starts. */
const turn = (side: number, up: number): Glyph => {
  const bend: Glyph = [
    [[-SHAFT / 2, up - 0.05], [SHAFT / 2, up - 0.05], [SHAFT / 2 + 0.02, up + 0.4], [SHAFT / 2 + 0.02, up + 0.72], [-SHAFT / 2, up + 0.42]],
    [[0, up + 0.36], [0.1, up + 0.42], [0.42, up + 0.62], [0.42, up + 1], [0.1, up + 0.78]],
    [[0.4, up + 0.1], [0.98, up + 0.86], [0.4, up + 1.52]],
  ];
  return bend.map((shape) => shape.map(([x, y]) => [x * side, y] as [number, number]));
};

/** A slanted arrow that sends drivers into the next lane. */
const merge = (side: number): Glyph =>
  ([bar(-0.45, -2, 0.12, 0.6, SHAFT), [[-0.24, 0.72], [0.4, 0.46], [0.55, 2]]] as Glyph)
    .map((shape) => shape.map(([x, y]) => [x * side, y] as [number, number]));

const SHORT: Glyph = [bar(0, -2, 0, -0.6, SHAFT)];

/** By LTA's code for each arrow. */
export const ARROWS: Record<string, Glyph> = {
  A: [...SHORT, ...turn(1, -0.6)],
  B: [...AHEAD, ...turn(-1, -1.3)],
  C: [...AHEAD, ...turn(1, -1.3)],
  D: AHEAD,
  E: [...SHORT, ...turn(-1, -0.6)],
  F: [...SHORT, ...turn(1, -0.6), ...turn(-1, -0.6)],
  G: merge(-1),
  H: merge(1),
  I: [...AHEAD, ...turn(1, -1.3), ...turn(-1, -1.3)],
};
Object.assign(ARROWS, { J: ARROWS.C, K: ARROWS.C, L: ARROWS.A, M: ARROWS.E, N: ARROWS.D, O: ARROWS.F, P: ARROWS.B });

/** Letters as strokes on a grid 4 wide and 6 high, from the bottom left. */
const LETTERS: Record<string, string> = {
  A: '00 04 16 36 44 40;02 42', B: '00 06 36 45 44 33 03;33 42 41 30 00', C: '45 36 16 05 01 10 30 41',
  D: '00 06 26 44 42 20 00', E: '46 06 00 40;03 33', F: '46 06 00;03 33', G: '45 36 16 05 01 10 30 41 43 23',
  H: '00 06;40 46;03 43', I: '20 26', J: '46 41 30 10 01', K: '00 06;46 03 40', L: '06 00 40', M: '00 06 23 46 40',
  N: '00 06 40 46', O: '01 05 16 36 45 41 30 10 01', P: '00 06 36 45 44 33 03', Q: '01 05 16 36 45 41 30 10 01;22 40',
  R: '00 06 36 45 44 33 03;23 40', S: '45 36 16 05 04 13 33 42 41 30 10 01', T: '06 46;26 20', U: '06 01 10 30 41 46',
  V: '06 20 46', W: '06 10 24 30 46', X: '00 46;06 40', Y: '06 23 46;23 20', Z: '06 46 00 40',
  0: '01 05 16 36 45 41 30 10 01', 1: '15 26 20', 2: '05 16 36 45 44 00 40', 3: '05 16 36 45 44 33 13;33 42 41 30 10 01',
  4: '30 36 02 42', 5: '46 06 03 33 42 41 30 10 01', 6: '45 36 16 05 01 10 30 41 42 33 03', 7: '06 46 10',
  8: '13 04 05 16 36 45 44 33 13 02 01 10 30 41 42 33', 9: '01 10 30 41 45 36 16 05 04 13 43',
  '-': '03 43', ':': '21 22;24 25', '(': '36 14 12 30', ')': '16 34 32 10', '/': '00 46', "'": '26 25',
};

/** A word, standing up for a driver coming towards it. */
export function word(text: string, height: number, longest = 2.7): Glyph {
  const letters = [...text];
  // Letters narrow until the word fits its lane.
  const pitch = Math.min(0.62, longest / letters.length);
  const wide = pitch * 0.72;
  const out: Glyph = [];
  letters.forEach((letter, n) => {
    const left = (n - letters.length / 2) * pitch + (pitch - wide) / 2;
    for (const stroke of LETTERS[letter]?.split(';') ?? []) {
      const at = stroke.split(' ').map((p) => [left + (Number(p[0]) / 4) * wide, (Number(p[1]) / 6 - 0.5) * height] as const);
      for (let i = 1; i < at.length; i++) out.push(stretched(at[i - 1]!, at[i]!, wide * 0.24, height * 0.075));
    }
  });
  return out;
}

/** A stroke by a pen that is `across` wide and `along` tall, with ends that fill the corners. */
function stretched(a: readonly [number, number], b: readonly [number, number], across: number, along: number): [number, number][] {
  const k = across / along;
  const dx = b[0] - a[0];
  const dy = (b[1] - a[1]) * k;
  const d = Math.hypot(dx, dy) || 1;
  const e = (across / 2) * 0.55;
  const from: [number, number] = [a[0] - (dx / d) * e, a[1] * k - (dy / d) * e];
  const to: [number, number] = [b[0] + (dx / d) * e, b[1] * k + (dy / d) * e];
  return bar(...from, ...to, across).map(([x, y]) => [x, y / k]);
}

/** The give-way triangle: hollow, with its point towards the driver. */
export const GIVE_WAY: Glyph = [bar(0, -1.7, -0.62, 1.6, 0.17), bar(0, -1.7, 0.62, 1.6, 0.17), bar(-0.68, 1.6, 0.68, 1.6, 0.3)];
