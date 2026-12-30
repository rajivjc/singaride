/** One spark of a picture: across to the right and up, from -1 to 1. */
export interface Dot { x: number; y: number; colour: string }

const BROWN = '#ff8a2b';
const CREAM = '#ffe2b0';
const PINK = '#ff4d8d';

function arc(cx: number, cy: number, rx: number, ry: number, from: number, to: number, n: number, colour: string): Dot[] {
  const whole = Math.abs(to - from) >= 359;
  return Array.from({ length: n }, (_, i) => {
    const a = ((from + ((to - from) * i) / (whole ? n : n - 1)) * Math.PI) / 180;
    return { x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a), colour };
  });
}
function line(ax: number, ay: number, bx: number, by: number, n: number, colour: string): Dot[] {
  return Array.from({ length: n }, (_, i) => ({ x: ax + ((bx - ax) * i) / (n - 1), y: ay + ((by - ay) * i) / (n - 1), colour }));
}

/** The otter, drawn with sparks: round head, small ears, eyes, a broad nose, a smile and whiskers. */
export const FACE: readonly Dot[] = [
  // The head, open where the ears are.
  ...arc(0, 0, 0.86, 0.74, 152, 388, 62, BROWN),
  ...arc(0, 0, 0.86, 0.74, 58, 122, 18, BROWN),
  ...arc(-0.66, 0.56, 0.2, 0.2, 20, 250, 13, BROWN),
  ...arc(0.66, 0.56, 0.2, 0.2, 160, -70, 13, BROWN),
  ...arc(-0.34, 0.2, 0.09, 0.11, 0, 360, 9, CREAM),
  ...arc(0.34, 0.2, 0.09, 0.11, 0, 360, 9, CREAM),
  ...arc(0, -0.04, 0.15, 0.09, 0, 360, 12, PINK),
  ...arc(0, -0.04, 0.07, 0.03, 0, 360, 5, PINK),
  ...line(0, -0.15, 0, -0.26, 3, CREAM),
  ...arc(-0.15, -0.26, 0.15, 0.13, 190, 350, 8, CREAM),
  ...arc(0.15, -0.26, 0.15, 0.13, 190, 350, 8, CREAM),
  ...line(-0.5, -0.1, -1.02, -0.02, 7, CREAM),
  ...line(-0.5, -0.22, -1.02, -0.26, 7, CREAM),
  ...line(0.5, -0.1, 1.02, -0.02, 7, CREAM),
  ...line(0.5, -0.22, 1.02, -0.26, 7, CREAM),
];
