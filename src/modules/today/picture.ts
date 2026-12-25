import type { District } from '../stories/list.ts';
import { CELL, cellOf, paintSheet } from '../stories/patterns.ts';

export interface CardWords {
  date: string;
  title: string;
  area: string;
  metres: number;
  /** Shown at the bottom, without `https://`. */
  site: string;
}

const [WIDE, HIGH] = [1080, 1350];
const [PAPER, INK, SOFT, GREEN, GOLD] = ['#fbf6ea', '#1d2b26', '#5b675f', '#00694b', '#ffc72c'];
const EDGE = 84;
type Pen = CanvasRenderingContext2D;

/** Such as `1.2 km`. */
export const distance = (metres: number): string => (metres < 950 ? `${Math.round(metres / 10) * 10} m` : `${(metres / 1000).toFixed(1)} km`);

/** Fits the lines into a box, with north at the top. `at` turns metres into pixels. */
export function fit(lines: readonly number[][], box: { x: number; y: number; wide: number; high: number }): (x: number, z: number) => [number, number] {
  let [west, east, north, south] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const l of lines) {
    for (let i = 0; i + 1 < l.length; i += 2) {
      [west, east] = [Math.min(west, l[i]!), Math.max(east, l[i]!)];
      [north, south] = [Math.min(north, l[i + 1]!), Math.max(south, l[i + 1]!)];
    }
  }
  const scale = Math.min(box.wide / Math.max(60, east - west), box.high / Math.max(60, south - north));
  const [cx, cy] = [box.x + box.wide / 2, box.y + box.high / 2];
  return (x, z) => [cx + (x - (west + east) / 2) * scale, cy + (z - (north + south) / 2) * scale];
}

/**
 * The card to keep or to send to a friend. It has the line of the ride without a map or a name,
 * so that whoever gets it can still look for the three spots.
 */
export async function drawCard({ date, title, area, metres, site }: CardWords, lines: readonly number[][], finds: readonly { x: number; z: number }[], districts: readonly District[]): Promise<HTMLCanvasElement> {
  const font = (weight: number, size: number): string => `${weight} ${size}px Overpass, system-ui, sans-serif`;
  await Promise.all([800, 700, 600].map((w) => document.fonts.load(font(w, 20)))).catch(() => {});
  const canvas = document.createElement('canvas');
  canvas.width = WIDE;
  canvas.height = HIGH;
  const c = canvas.getContext('2d')!;
  const sheet = paintSheet();
  const tile = (district: District, x: number, y: number, size: number): void => {
    const { across, down } = cellOf(district);
    c.drawImage(sheet, across * CELL, down * CELL, CELL, CELL, x, y, size, size);
  };
  const words = (text: string, x: number, y: number, look: string, colour: string, room = WIDE - EDGE * 2): void => {
    c.font = look;
    c.fillStyle = colour;
    c.fillText(text, x, y, room);
  };
  c.fillStyle = PAPER;
  c.fillRect(0, 0, WIDE, HIGH);
  for (let i = 0; i < 12; i++) tile(districts[i % districts.length]!, i * 90, 0, 90);

  plate(c, font(700, 44), 'Ride of the day', EDGE, 142);
  c.textAlign = 'right';
  words(date, WIDE - EDGE, 194, font(600, 40), SOFT, 420);
  c.textAlign = 'left';
  c.font = font(800, 76);
  // A long title gets smaller letters.
  words(title, EDGE, 322, font(800, Math.floor(76 * Math.min(1, (WIDE - EDGE * 2) / c.measureText(title).width))), INK);
  words(area, EDGE, 376, font(600, 38), SOFT);

  const box = { x: EDGE, y: 424, wide: WIDE - EDGE * 2, high: 500 };
  c.fillStyle = '#f1e7d0';
  c.beginPath();
  c.roundRect(box.x, box.y, box.wide, box.high, 28);
  c.fill();
  route(c, lines, finds, box);

  districts.forEach((d, i) => tile(d, EDGE + i * 142, 972, 130));
  const right = EDGE + 3 * 142 + 36;
  words('All three found', right, 1030, font(800, 50), INK, WIDE - EDGE - right);
  words(`${distance(metres)} ridden`, right, 1084, font(600, 40), SOFT, WIDE - EDGE - right);

  c.fillStyle = GREEN;
  c.fillRect(0, 1160, WIDE, HIGH - 1160);
  words('Can you find them too?', EDGE, 1244, font(800, 52), '#fff');
  words(site, EDGE, 1302, font(600, 40), '#ffffffd9');
  // Safari keeps the memory of a canvas for a while unless it is made empty.
  sheet.width = sheet.height = 0;
  return canvas;
}

/** A green plate like the ones on the streets. */
function plate(c: Pen, font: string, text: string, x: number, y: number): void {
  c.font = font;
  const wide = c.measureText(text).width + 60;
  c.fillStyle = GREEN;
  c.beginPath();
  c.roundRect(x, y, wide, 78, 15);
  c.fill();
  c.strokeStyle = '#ffffffe0';
  c.lineWidth = 3.5;
  c.beginPath();
  c.roundRect(x + 6, y + 6, wide - 12, 66, 10);
  c.stroke();
  c.fillStyle = '#fff';
  c.fillText(text, x + 30, y + 54);
}

function route(c: Pen, lines: readonly number[][], finds: readonly { x: number; z: number }[], box: { x: number; y: number; wide: number; high: number }): void {
  const spots = finds.flatMap(({ x, z }) => [x, z]);
  const at = fit([...lines, spots], { x: box.x + 60, y: box.y + 60, wide: box.wide - 120, high: box.high - 120 });
  c.lineJoin = c.lineCap = 'round';
  for (const [colour, width] of [['#fff', 22], [GREEN, 11]] as const) {
    c.strokeStyle = colour;
    c.lineWidth = width;
    for (const l of lines) {
      c.beginPath();
      for (let i = 0; i + 1 < l.length; i += 2) c.lineTo(...at(l[i]!, l[i + 1]!));
      c.stroke();
    }
  }
  const dot = (x: number, z: number, r: number, inside: string, rim: string): void => {
    c.beginPath();
    c.arc(...at(x, z), r, 0, Math.PI * 2);
    c.fillStyle = inside;
    c.fill();
    c.strokeStyle = rim;
    c.lineWidth = 6;
    c.stroke();
  };
  const first = lines[0];
  if (first) dot(first[0]!, first[1]!, 11, '#fff', GREEN);
  for (const { x, z } of finds) dot(x, z, 18, GOLD, INK);
}
