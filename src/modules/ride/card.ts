import type { Figure } from './words.ts';

/** Pixels. Upright, as phones and most apps show a picture best. */
export const CARD = { width: 1080, height: 1350 } as const;
const EDGE = 54;
const BAND = 48;
const COLOURS = { paper: '#fbf6ea', ink: '#1d2b26', soft: '#5b675f', green: '#00694b', line: '#1d2b2626' };

export type Pen = CanvasRenderingContext2D;
export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}
/** Paints something small round the middle (0, 0), `size` across. */
export type Small = (pen: Pen, size: number) => void;

export interface CardContent {
  title: string;
  date: string;
  /** The large panel. It is clipped to the box. */
  paint(pen: Pen, box: Box): void | Promise<void>;
  numbers: Figure[];
  /** Small pictures under the numbers, such as stamps. */
  row?: { label: string; pictures: Small[] } | null;
  /** In small letters at the bottom right, for what a licence asks for. */
  source?: string;
}

export const cardFont = (weight: number, size: number): string => `${weight} ${size}px Overpass, system-ui, sans-serif`;
/** Small pictures that fit side by side. The last place says how many more there are. */
const MOST = 6;

/** The tile along the top of the app's windows, on a 48 by 48 square. The same as `--screens-tile`. */
function tile(pen: Pen): void {
  const fill = (colour: string, ...paths: string[]): void => {
    pen.fillStyle = colour;
    for (const path of paths) pen.fill(new Path2D(path));
  };
  fill('#f4ead2', 'M0 0h48v48H0z');
  fill('#2f9c95', 'M0 0h13A13 13 0 0 1 0 13zM48 0v13A13 13 0 0 1 35 0zM48 48H35a13 13 0 0 1 13-13zM0 48V35a13 13 0 0 1 13 13z');
  fill('#f4ead2', 'M0 0h7a7 7 0 0 1-7 7zM48 0v7a7 7 0 0 1-7-7zM48 48h-7a7 7 0 0 1 7-7zM0 48v-7a7 7 0 0 1 7 7z');
  fill('#e0677b', 'M24 24c-6-6-5-14 0-19 5 5 6 13 0 19z', 'M24 24c6-6 14-5 19 0-5 5-13 6-19 0zM24 24c6 6 5 14 0 19-5-5-6-13 0-19zM24 24c-6 6-14 5-19 0 5-5 13-6 19 0z');
  fill('#00694b', 'M24 24c0-6 4-10 10-10 0 6-4 10-10 10zM24 24c6 0 10 4 10 10-6 0-10-4-10-10zM24 24c0 6-4 10-10 10 0-6 4-10 10-10zM24 24c-6 0-10-4-10-10 6 0 10 4 10 10z');
  fill('#ffc72c', 'M20 24a4 4 0 1 0 8 0a4 4 0 1 0-8 0z');
}

/** Letters no larger than `size`, and small enough for `room`. Returns the size used. */
function fit(pen: Pen, text: string, weight: number, size: number, room: number): number {
  pen.font = cardFont(weight, size);
  const fitted = size * Math.min(1, room / pen.measureText(text).width);
  pen.font = cardFont(weight, fitted);
  return fitted;
}

/** One picture to keep or to send to a friend. All cards of the ride have this look. */
export async function drawCard({ title, date, paint, numbers, row, source }: CardContent): Promise<HTMLCanvasElement> {
  const canvas = Object.assign(document.createElement('canvas'), CARD);
  const pen = canvas.getContext('2d')!;
  await Promise.all([800, 700, 600].map((w) => document.fonts.load(cardFont(w, 20)))).catch(() => {});
  const { width, height } = CARD;
  pen.fillStyle = COLOURS.paper;
  pen.fillRect(0, 0, width, height);
  const count = Math.round(width / BAND);
  for (let i = 0; i < count; i++) {
    pen.save();
    pen.scale(width / count / 48, BAND / 48);
    pen.translate(i * 48, 0);
    tile(pen);
    pen.restore();
  }
  pen.textBaseline = 'alphabetic';

  // The road sign.
  pen.font = cardFont(600, 28);
  const dateWide = pen.measureText(date).width;
  const size = fit(pen, title, 800, 50, width - 2 * EDGE - dateWide - 96);
  const sign: Box = { x: EDGE, y: BAND + 32, width: pen.measureText(title).width + 60, height: 86 };
  const plate = (inset: number): void => {
    pen.beginPath();
    pen.roundRect(sign.x + inset, sign.y + inset, sign.width - 2 * inset, sign.height - 2 * inset, 18 - inset);
  };
  pen.fillStyle = COLOURS.green;
  plate(0);
  pen.fill();
  pen.strokeStyle = '#ffffffe0';
  pen.lineWidth = 3.5;
  plate(7);
  pen.stroke();
  pen.fillStyle = '#fff';
  pen.fillText(title, sign.x + 30, sign.y + sign.height / 2 + size * 0.33);
  pen.font = cardFont(600, 28);
  pen.fillStyle = COLOURS.soft;
  pen.textAlign = 'right';
  pen.fillText(date, width - EDGE, sign.y + sign.height / 2 + 9);

  const foot = height - 44;
  const pictures = row?.pictures.length ? row : null;
  const rowHigh = pictures ? 196 : 0;
  const numbersHigh = 150;
  const top = sign.y + sign.height + 30;
  const box: Box = { x: EDGE, y: top, width: width - 2 * EDGE, height: foot - 58 - rowHigh - numbersHigh - top };
  pen.save();
  pen.beginPath();
  pen.roundRect(box.x, box.y, box.width, box.height, 26);
  pen.clip();
  pen.textAlign = 'left';
  await paint(pen, box);
  pen.restore();
  pen.strokeStyle = COLOURS.line;
  pen.lineWidth = 2;
  pen.beginPath();
  pen.roundRect(box.x, box.y, box.width, box.height, 26);
  pen.stroke();

  const line = box.y + box.height;
  const column = box.width / numbers.length;
  pen.textAlign = 'left';
  numbers.forEach(({ value, unit, label }, i) => {
    const x = box.x + column * i + (i ? 30 : 4);
    if (i) pen.fillRect(box.x + column * i, line + 42, 2, 92);
    pen.fillStyle = COLOURS.ink;
    pen.font = cardFont(800, 86);
    const wide = pen.measureText(value).width;
    pen.fillText(value, x, line + 106);
    pen.font = cardFont(700, 36);
    pen.fillText(unit, x + wide + 10, line + 106);
    pen.font = cardFont(600, 27);
    pen.fillStyle = COLOURS.soft;
    pen.fillText(label, x + 2, line + 146);
    pen.fillStyle = COLOURS.line;
  });

  if (pictures) {
    const { pictures: all, label } = pictures;
    const shown = all.length > MOST ? all.slice(0, MOST - 1) : all;
    const each = 128;
    pen.font = cardFont(600, 27);
    pen.fillStyle = COLOURS.soft;
    const y = line + numbersHigh + 104;
    label.split('\n').forEach((words, i, lines) => pen.fillText(words, box.x + 6, y + 9 + (i - (lines.length - 1) / 2) * 34));
    const places = Math.min(all.length, MOST);
    // Beside the words, or up to the right edge when the row is full.
    const from = Math.min(box.x + 180, box.x + box.width - each * places - 10 * (places - 1));
    shown.forEach((small, i) => {
      pen.save();
      pen.translate(from + each / 2 + i * (each + 10), y);
      small(pen, each);
      pen.restore();
    });
    if (all.length > MOST) {
      pen.textAlign = 'center';
      pen.font = cardFont(800, 46);
      pen.fillStyle = COLOURS.ink;
      pen.fillText(`+${all.length - shown.length}`, from + each / 2 + (MOST - 1) * (each + 10), y + 16);
      pen.textAlign = 'left';
    }
  }

  pen.fillStyle = COLOURS.green;
  pen.font = cardFont(800, 34);
  pen.fillText('singaride.com', EDGE + 4, foot);
  if (source) {
    pen.textAlign = 'right';
    pen.font = cardFont(600, 21);
    pen.fillStyle = COLOURS.soft;
    pen.fillText(source, width - EDGE, foot - 2);
  }
  return canvas;
}

export function toPicture(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((done, fail) => {
    canvas.toBlob((blob) => {
      // Safari keeps the memory of a canvas for a while unless it is made empty.
      canvas.width = canvas.height = 0;
      if (blob) done(blob);
      else fail(new Error('The card could not be made'));
    }, 'image/jpeg', 0.93);
  });
}
