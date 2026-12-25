import { CanvasTexture, LinearMipmapLinearFilter } from 'three';

/** Shirt fronts. Every name is made up. White paint takes the print's colour, and the rest shows the shirt. */
const COLUMNS = 4;
const ROWS = 2;
export const PRINT_COUNT = COLUMNS * ROWS;
const CELL = 256;

type Draw = (c: CanvasRenderingContext2D) => void;

const words = (c: CanvasRenderingContext2D, text: string, y: number, size: number, font = 'Arial, sans-serif', weight = 800): void => {
  c.font = `${weight} ${size}px ${font}`;
  c.fillText(text, 0, y, 216);
};
const ring = (c: CanvasRenderingContext2D, x: number, y: number, r: number, width: number, from = 0, to = Math.PI * 2): void => {
  c.lineWidth = width;
  c.beginPath();
  c.arc(x, y, r, from, to);
  c.stroke();
};

const PRINTS: readonly Draw[] = [
  // A cup of coffee.
  (c) => {
    c.fillRect(-42, -52, 72, 62);
    ring(c, 36, -24, 18, 9);
    c.fillRect(-60, 18, 112, 8);
    for (const x of [-24, -4, 16]) ring(c, x, -74, 9, 5, -1.3, 1.3);
    words(c, 'KOPI KAKI', 66, 36);
  },
  // Sun over waves.
  (c) => {
    c.beginPath();
    c.arc(0, -22, 42, Math.PI, 0);
    c.fill();
    for (const y of [-6, 12, 30]) {
      c.lineWidth = 7;
      c.beginPath();
      for (let x = -70; x <= 70; x += 5) c.lineTo(x, y + Math.sin(x * 0.13) * 5);
      c.stroke();
    }
    words(c, 'LAZY LAGOON', 72, 30);
  },
  (c) => {
    words(c, 'MYNAH', -22, 58);
    words(c, 'RUNNERS', 26, 42);
    c.fillRect(-88, 54, 176, 8);
  },
  // A bicycle.
  (c) => {
    ring(c, -38, 2, 26, 6);
    ring(c, 38, 2, 26, 6);
    c.beginPath();
    c.moveTo(-38, 2);
    c.lineTo(-14, -36);
    c.lineTo(26, -36);
    c.lineTo(0, 2);
    c.lineTo(-38, 2);
    c.moveTo(0, 2);
    c.lineTo(-18, -44);
    c.moveTo(38, 2);
    c.lineTo(22, -52);
    c.stroke();
    words(c, 'SLOW SUNDAY', 66, 30);
  },
  // A durian, more or less.
  (c) => {
    c.beginPath();
    for (let i = 0; i <= 36; i++) {
      const r = i % 2 ? 40 : 55;
      c.lineTo(Math.cos((i / 36) * Math.PI * 2) * r, -26 + Math.sin((i / 36) * Math.PI * 2) * r);
    }
    c.fill();
    c.fillRect(-5, -96, 10, 24);
    words(c, 'SMELLS OK', 66, 34);
  },
  (c) => words(c, 'makan first', 6, 48, 'Georgia, serif', 700),
  (c) => {
    words(c, '28', 6, 130);
    c.fillRect(-80, 72, 160, 7);
  },
  // Three plain blocks of colour.
  (c) => {
    c.fillRect(-84, -60, 168, 22);
    c.fillRect(-84, -26, 168, 12);
    c.fillRect(-84, -4, 168, 5);
  },
];

export function paintPrints(): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = COLUMNS * CELL;
  canvas.height = ROWS * CELL;
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#000';
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.fillStyle = c.strokeStyle = '#fff';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  PRINTS.forEach((draw, i) => {
    c.save();
    c.translate(((i % COLUMNS) + 0.5) * CELL, (Math.floor(i / COLUMNS) + 0.5) * CELL);
    draw(c);
    c.restore();
  });
  const texture = new CanvasTexture(canvas);
  texture.name = 'people-prints';
  texture.minFilter = LinearMipmapLinearFilter;
  texture.anisotropy = 4;
  return texture;
}
