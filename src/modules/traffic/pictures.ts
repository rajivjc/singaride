import { CanvasTexture, SRGBColorSpace } from 'three';

/** Where things are on the picture sheet, in pixels from the top left. */
export const SHEET = { w: 1024, h: 1024, sign: [512, 512, 256, 80] };
export const PLATES = { across: 8, count: 64, w: 128, h: 32, top: 0 };
export const BOARDS = { count: 12, w: 512, h: 42, top: 512, number: 124 };

/** Bus numbers are real for this part of town, and each goes somewhere real. */
const ROUTES = [
  ['36', 'MARINA CTR'], ['56', 'BISHAN'], ['70', 'SHENTON WAY'], ['75', 'MARINA CTR'], ['97', 'MARINA CTR'], ['106', 'BT BATOK'],
  ['111', 'GHIM MOH'], ['133', 'ANG MO KIO'], ['162', 'TOA PAYOH'], ['195', 'TIONG BAHRU'], ['700', 'BT PANJANG'], ['960', 'WOODLANDS'],
];

const WEIGHTS = [9, 4, 5, 4, 3, 2];
const CHECK = 'AZYXUTSRPMLKJHGEDCB';

/**
 * A plate that looks right but belongs to nobody. The last letter of a real one
 * is worked out from the rest, so this always takes a different letter.
 */
export function madeUpPlate(seed: number): string {
  let n = (seed * 7919 + 104729) >>> 0;
  const next = (below: number): number => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    return Math.floor((n / 2 ** 32) * below);
  };
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const series = ['CDFGJKLMN'[next(9)]!, letters[next(24)]!];
  const digits = String(1 + next(9998));
  const values = [...series.map((l) => l.charCodeAt(0) - 64), ...digits.padStart(4, '0').split('').map(Number)];
  const real = values.reduce((sum, v, i) => sum + v * WEIGHTS[i]!, 0) % 19;
  return `S${series.join('')} ${digits} ${CHECK[(real + 1 + next(18)) % 19]}`;
}

export function paintVehiclePictures(): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = SHEET.w;
  canvas.height = SHEET.h;
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#fff';
  c.fillRect(0, 0, SHEET.w, SHEET.h);
  c.textAlign = 'center';
  c.textBaseline = 'middle';

  for (let i = 0; i < PLATES.count; i++) {
    const [x, y] = [(i % PLATES.across) * PLATES.w, Math.floor(i / PLATES.across) * PLATES.h + PLATES.top];
    const pale = i % 4 === 3;
    c.fillStyle = pale ? '#f2f2ee' : '#0b0b0c';
    c.fillRect(x, y, PLATES.w, PLATES.h);
    c.fillStyle = pale ? '#0b0b0c' : '#eeeeea';
    c.font = 'bold 25px "Arial Narrow", Arial, sans-serif';
    c.fillText(madeUpPlate(i), x + PLATES.w / 2, y + PLATES.h / 2 + 2, PLATES.w - 10);
  }

  ROUTES.forEach(([number, place], i) => {
    const y = BOARDS.top + i * BOARDS.h;
    c.fillStyle = '#050403';
    c.fillRect(0, y, BOARDS.w, BOARDS.h);
    c.fillStyle = '#ffab2e';
    c.font = 'bold 37px Arial, sans-serif';
    c.fillText(number!, BOARDS.number / 2, y + BOARDS.h / 2 + 2, BOARDS.number - 14);
    c.font = 'bold 32px Arial, sans-serif';
    c.fillText(place!, (BOARDS.w + BOARDS.number) / 2, y + BOARDS.h / 2 + 2, BOARDS.w - BOARDS.number - 16);
    // Rows and columns of lamps.
    c.fillStyle = 'rgba(0, 0, 0, 0.45)';
    for (let x = 0; x < BOARDS.w; x += 3) c.fillRect(x, y, 1, BOARDS.h);
    for (let v = 0; v < BOARDS.h; v += 3) c.fillRect(0, y + v, BOARDS.w, 1);
  });

  const [sx, sy, sw, sh] = SHEET.sign as [number, number, number, number];
  c.fillStyle = '#1d3b2a';
  c.fillRect(sx, sy, sw, sh);
  c.fillStyle = '#7dffb0';
  c.font = 'bold 66px Arial, sans-serif';
  c.fillText('TAXI', sx + sw / 2, sy + sh / 2 + 4);

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** A soft dark oblong for the ground under a vehicle. */
export function paintPatch(): CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const c = canvas.getContext('2d')!;
  const image = c.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const edge = (v: number): number => Math.min(1, Math.max(0, (1 - Math.abs((v + 0.5) / size - 0.5) * 2) / 0.3));
      const a = edge(x) * edge(y);
      const v = Math.round(255 * a * a * (3 - 2 * a));
      image.data.set([v, v, v, 255], (y * size + x) * 4);
    }
  }
  c.putImageData(image, 0, 0);
  return new CanvasTexture(canvas);
}
