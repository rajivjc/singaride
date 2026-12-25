import type { PlaceName } from './sign.ts';
import type { TimeOfDay } from '../../look/evening.ts';

const QUALITY = 0.94;

/** Such as `ride-around-singapore-haji-lane-night.jpg`. */
export function fileName(place: string | null, time: TimeOfDay): string {
  const words = ['Ride Around Singapore', place ?? '', time === 'morning' ? '' : time].join(' ');
  const plain = words.normalize('NFD').replace(/[\u0300-\u036f’']/g, '').toLowerCase();
  return `${plain.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}.jpg`;
}

/** Everything is in here: a road sign in the corner, and the thanks that the map's licence asks for. */
export async function finish(canvas: HTMLCanvasElement, place: PlaceName | null): Promise<Blob> {
  const context = canvas.getContext('2d')!;
  const unit = Math.min(canvas.width, canvas.height) / 100;
  const font = (weight: number, size: number): string => `${weight} ${size}px Overpass, system-ui, sans-serif`;
  await Promise.all([700, 600].map((w) => document.fonts.load(font(w, 20)))).catch(() => {});
  context.textBaseline = 'alphabetic';
  if (place) drawSign(context, place, unit, font);

  context.font = font(600, unit * 1.35);
  context.textAlign = 'right';
  context.shadowColor = '#000a';
  context.shadowBlur = unit * 0.6;
  context.fillStyle = '#ffffffc0';
  context.fillText('Map data © OpenStreetMap contributors', canvas.width - unit * 2, canvas.height - unit * 2);

  return new Promise((done, fail) => {
    canvas.toBlob((blob) => {
      // Safari keeps the memory of a canvas for a while unless it is made empty.
      canvas.width = canvas.height = 0;
      if (blob) done(blob);
      else fail(new Error('The picture could not be made'));
    }, 'image/jpeg', QUALITY);
  });
}

/** The same plate as in the frame on the screen: see `.photo-sign` in style.css. */
function drawSign(context: CanvasRenderingContext2D, { name, special }: PlaceName, unit: number, font: (weight: number, size: number) => string): void {
  const em = unit * 4;
  const left = unit * 3;
  const top = unit * 3;
  const small = em * 0.42;
  const pad = em * 0.6;
  context.font = font(600, small);
  const under = context.measureText('Ride Around Singapore').width;
  // A long name in a narrow picture gets smaller letters.
  context.font = font(700, em);
  const room = context.canvas.width - 2 * left - 2 * pad;
  const size = em * Math.min(1, room / context.measureText(name).width);
  context.font = font(700, size);
  const width = Math.max(context.measureText(name).width, under) + 2 * pad;
  const height = size + small + em * 0.95;
  const plate = (inset: number): void => {
    context.beginPath();
    context.roundRect(left + inset, top + inset, width - 2 * inset, height - 2 * inset, em * 0.3 - inset);
  };
  context.save();
  context.shadowColor = '#0005';
  context.shadowBlur = unit;
  context.shadowOffsetY = unit * 0.2;
  context.fillStyle = special ? '#6f4320' : '#00694b';
  plate(0);
  context.fill();
  context.restore();
  context.strokeStyle = '#ffffffe0';
  context.lineWidth = em * 0.07;
  plate(em * 0.12);
  context.stroke();
  context.fillStyle = '#fff';
  context.textAlign = 'left';
  context.fillText(name, left + pad, top + em * 0.4 + size * 0.78);
  context.font = font(600, small);
  context.fillStyle = '#ffffffd9';
  context.fillText('Ride Around Singapore', left + pad, top + height - em * 0.42);
}

/** Puts a picture in the computer's downloads. */
export function download(url: string, name: string): void {
  const link = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(link);
  link.click();
  link.remove();
}

/** Copies text. Older browsers, and pages without https, need the second way. */
export async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = Object.assign(document.createElement('textarea'), { value: text, readOnly: true });
    area.style.cssText = 'position:fixed;opacity:0';
    document.body.append(area);
    area.select();
    const done = document.execCommand('copy');
    area.remove();
    return done;
  }
}

/** On iPhones and iPads a download can open in place of the page. Every browser there works the same way. */
export function savesByHolding({ userAgent, maxTouchPoints } = navigator): boolean {
  return /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
}

const TRYING = 'photo-trying';
const LONGEST = 'photo-longest';
/** Pixels. Smaller than this isn't worth keeping. */
const SMALLEST = 1024;
/** Milliseconds until the full size is tried again. It may have been one bad moment. */
const A_DAY = 24 * 60 * 60_000;

export interface PictureLimit {
  /** Pixels along the long side. */
  longest: number;
  /** The page was ended while it made a picture. */
  wasEnded: boolean;
  /** Call before making a picture, and `done` after it, whether it worked or not. */
  trying(): void;
  done(): void;
}

/**
 * A phone gives no warning before it ends a page that takes too much memory. So the size of a
 * picture is noted down first, and if the page comes back with that note, it makes half as much do.
 */
export function smallerAfterEnd(
  cameBack: boolean, longest: number, open: () => Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> = () => localStorage, now = Date.now(),
): PictureLimit {
  const using = <T>(act: (store: ReturnType<typeof open>) => T): T | null => {
    try {
      return act(open());
    } catch {
      return null;
    }
  };
  const tried = Number(using((store) => store.getItem(TRYING))) || Infinity;
  // Kept as the size and when it was found out.
  const [size, since] = (using((store) => store.getItem(LONGEST)) ?? '').split(' ').map(Number);
  const small = size && since && now - since < A_DAY ? size : Infinity;
  const limit: PictureLimit = {
    longest: Math.min(longest, small),
    wasEnded: cameBack && tried !== Infinity,
    trying: () => void using((store) => store.setItem(TRYING, String(limit.longest))),
    done: () => void using((store) => store.removeItem(TRYING)),
  };
  if (limit.wasEnded) {
    limit.longest = Math.max(SMALLEST, Math.min(longest, tried) / 2);
    using((store) => store.setItem(LONGEST, `${limit.longest} ${now}`));
  }
  limit.done();
  return limit;
}
