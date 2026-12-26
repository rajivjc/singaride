/** Shapes and plants that several murals are painted with. */
export type C = CanvasRenderingContext2D;
export type Point = [number, number];

export function randoms(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const TURN = Math.PI * 2;

export function shape(c: C, fill: string | CanvasGradient | null, draw: () => void, line?: string, width = 0.6): void {
  c.beginPath();
  draw();
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (line) {
    c.strokeStyle = line;
    c.lineWidth = width;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.stroke();
  }
}

export const disc = (c: C, x: number, y: number, r: number, fill: string | CanvasGradient, line?: string, width?: number): void =>
  shape(c, fill, () => c.arc(x, y, r, 0, TURN), line, width);

export const oval = (c: C, x: number, y: number, rx: number, ry: number, turn: number, fill: string | null, line?: string, width?: number): void =>
  shape(c, fill, () => c.ellipse(x, y, rx, ry, turn, 0, TURN), line, width);

/** A closed curve that passes smoothly between the given points. */
export function blob(c: C, points: Point[]): void {
  const n = points.length;
  const mid = (a: Point, b: Point): Point => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  c.moveTo(...mid(points[n - 1]!, points[0]!));
  points.forEach((p, i) => c.quadraticCurveTo(...p, ...mid(p, points[(i + 1) % n]!)));
  c.closePath();
}

export function down(c: C, from: number, to: number, stops: string[]): CanvasGradient {
  const g = c.createLinearGradient(0, from, 0, to);
  stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
  return g;
}

export const at = (c: C, x: number, y: number, turn: number, scale: number, draw: () => void): void => {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.scale(scale, scale);
  draw();
  c.restore();
};

/** A split leaf, 20 long, growing to the right. */
export function monstera(c: C, colour: string, vein: string): void {
  shape(c, colour, () => {
    c.moveTo(0, 0);
    for (const side of [-1, 1]) {
      if (side === 1) c.moveTo(0, 0);
      c.bezierCurveTo(-3, side * 6, 1, side * 11, 5, side * 10.5);
      for (let i = 0; i < 4; i++) {
        const x = 5 + i * 3.6;
        const h = 10.5 - i * i * 0.55;
        c.lineTo(x + 0.6, side * 3.2);
        c.quadraticCurveTo(x + 1.4, side * h * 0.9, x + 2.6, side * (h - 0.6));
        c.quadraticCurveTo(x + 4.4, side * (h - 1.6), x + 4, side * (h - 2.8) * 0.8);
      }
      c.quadraticCurveTo(22, side * 2, 23.5, 0);
      c.closePath();
    }
  });
  shape(c, null, () => {
    c.moveTo(-5, 0);
    c.lineTo(22, 0);
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {
      c.moveTo(1 + i * 4, 0);
      c.quadraticCurveTo(4 + i * 4, s * 3, 5.5 + i * 3.8, s * (7.6 - i));
    }
  }, vein, 0.35);
}

/** A long leaf with a midrib, 20 long. */
export function blade(c: C, colour: string, shade: string): void {
  shape(c, colour, () => {
    c.moveTo(0, 0);
    c.quadraticCurveTo(8, -5, 20, 0);
    c.quadraticCurveTo(8, 5, 0, 0);
  });
  shape(c, shade, () => {
    c.moveTo(0, 0);
    c.quadraticCurveTo(10, 0.3, 20, 0);
    c.quadraticCurveTo(8, 5, 0, 0);
  });
}

/** Five round petals and a long pollen stalk. */
export function hibiscus(c: C, petal: string, deep: string): void {
  for (let i = 0; i < 5; i++) {
    at(c, 0, 0, (i / 5) * TURN - 0.3, 1, () => {
      shape(c, petal, () => {
        c.moveTo(0, 0);
        c.bezierCurveTo(1, -5.5, 6, -6, 8.6, -3.2);
        c.bezierCurveTo(10, 0, 8, 3.6, 5.6, 3.8);
        c.bezierCurveTo(3, 3.6, 1, 1.6, 0, 0);
      }, deep, 0.25);
      shape(c, null, () => {
        for (const k of [-2, -0.6, 0.9]) {
          c.moveTo(1.5, k * 0.2);
          c.quadraticCurveTo(4, k * 0.7, 7, k * 1.2);
        }
      }, deep, 0.2);
    });
  }
  disc(c, 0, 0, 1.6, deep);
  shape(c, null, () => {
    c.moveTo(0, 0);
    c.quadraticCurveTo(3, -4, 7, -5.5);
  }, '#f4d27a', 0.8);
  for (let i = 0; i < 7; i++) disc(c, 5 + (i % 4) * 0.9, -4.4 - (i % 3) * 0.9, 0.45, '#e9a63a');
}
