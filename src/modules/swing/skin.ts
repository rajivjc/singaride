import { CanvasTexture, SRGBColorSpace } from 'three';

/** Pixels of the picture. */
const SIZE = 1024;
/** Metres from the snout at which its picture goes on in the next stripe, and how long it is. */
export const SKIN = { split: 15.5, long: 32 };
/** Where the parts are, in pixels: from the middle of the back at the top to the middle of the belly at the bottom. */
const BODY = { x: 4, y: 4, w: 1016, h: 424 };
const TAIL = { x: 4, y: 436, w: 1016, h: 216 };
const LEG = { x: 4, y: 660, w: 500, h: 168 };
const JAW = { x: 516, y: 660, w: 504, h: 168 };
export const SIGN = { x: 4, y: 840, w: 512, h: 128 };
const WHITE = { x: 700, y: 900, w: 80, h: 80 };

type Box = typeof BODY;
type Uv = [number, number];
/** A place in a box, from 0 to 1 both ways. */
const uv = ({ x, y, w, h }: Box, u: number, v: number): Uv => [(x + u * w) / SIZE, 1 - (y + v * h) / SIZE];
export const skinUv = {
  body: (d: number, v: number): Uv => uv(BODY, d / SKIN.split, v),
  tail: (d: number, v: number): Uv => uv(TAIL, (d - SKIN.split) / (SKIN.long - SKIN.split), v),
  leg: (u: number, v: number): Uv => uv(LEG, u, v),
  /** From the hinge to the tip. */
  jaw: (u: number, v: number): Uv => uv(JAW, u, v),
  sign: (u: number, v: number): Uv => uv(SIGN, u, v),
  white: uv(WHITE, 0.5, 0.5),
};

const DARK = '#32322d';
const OLIVE = '#4b4838';
/** Pale rather than bright: the older they are, the more their rings fade. */
const YELLOW = '#cdb260';
const CREAM = '#dccb92';

/** Always the same lizard. */
function randoms(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a * 16807) % 2147483647;
    return a / 2147483647;
  };
}

/** The skin of a water monitor: dark grey, with rows of pale yellow rings across the back, bars on a cream belly and bands round the tail. The sign of the cart is on it too. */
export function paintSkin(): CanvasTexture {
  const canvas = Object.assign(document.createElement('canvas'), { width: SIZE, height: SIZE });
  const pen = canvas.getContext('2d')!;
  const random = randoms(7);
  const within = (box: Box, paint: () => void): void => {
    pen.save();
    pen.beginPath();
    // A little over the edge, or its neighbour would shine through from afar.
    pen.rect(box.x - 3, box.y - 3, box.w + 6, box.h + 6);
    pen.clip();
    pen.translate(box.x, box.y);
    paint();
    pen.restore();
  };
  const dot = (x: number, y: number, rx: number, ry: number, colour: string, alpha = 1): void => {
    pen.globalAlpha = alpha;
    pen.fillStyle = colour;
    pen.beginPath();
    pen.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    pen.fill();
    pen.globalAlpha = 1;
  };
  /** From the back to the belly. */
  const ground = ({ w, h }: Box, stops: [number, string][]): void => {
    const fade = pen.createLinearGradient(0, 0, 0, h);
    for (const [at, colour] of stops) fade.addColorStop(at, colour);
    pen.fillStyle = fade;
    pen.fillRect(-4, -4, w + 8, h + 8);
  };
  /** Small scales, some lighter and some darker. */
  const grain = ({ w, h }: Box, many: number): void => {
    for (let i = 0; i < many; i++) {
      const r = 1 + random() * 1.8;
      dot(random() * w, random() * h, r * 1.2, r, random() < 0.45 ? '#97895a' : '#0f100c', 0.08 + random() * 0.2);
    }
  };
  /** A ring of yellow scales with a dark middle, never quite round. */
  const ring = (x: number, y: number, rx: number, ry: number): void => {
    const n = 11;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const wob = 0.9 + random() * 0.25;
      dot(x + Math.cos(a) * rx * wob, y + Math.sin(a) * ry * wob, rx * 0.34, ry * 0.34, YELLOW, 0.85 + random() * 0.15);
    }
    dot(x, y, rx * 0.62, ry * 0.62, '#1b1b15', 0.9);
    dot(x, y, rx * 0.22, ry * 0.22, YELLOW, 0.8);
  };
  pen.fillStyle = OLIVE;
  pen.fillRect(0, 0, SIZE, SIZE);

  within(BODY, () => {
    const { w, h } = BODY;
    const metre = w / SKIN.split;
    ground(BODY, [[0, DARK], [0.35, '#3a3931'], [0.6, '#4a4534'], [0.72, '#a4935f'], [0.84, CREAM], [1, '#e6d8a6']]);
    // Dark bars that come down into the belly.
    pen.fillStyle = '#26261f';
    for (let d = 5.4; d < SKIN.split; d += 0.72) {
      const [x, wide] = [d * metre, 0.2 * metre];
      pen.beginPath();
      pen.moveTo(x - wide, h * 0.55);
      pen.lineTo(x + wide, h * 0.55);
      pen.lineTo(x + wide * 0.15, h * (0.86 + random() * 0.08));
      pen.fill();
    }
    grain(BODY, 5200);
    // Rows of rings right across the back, and flecks between them.
    let odd = 0;
    for (let d = 5; d < SKIN.split; d += 0.98) {
      for (let i = 0; i < 5; i++) {
        const v = 0.04 + i * 0.125 + (odd % 2) * 0.05;
        ring((d + (random() - 0.5) * 0.12) * metre, v * h, metre * (0.19 - i * 0.012), h * (0.036 - i * 0.002));
      }
      for (let i = 0; i < 26; i++) dot((d + 0.38 + random() * 0.24) * metre, random() * h * 0.62, 2.6, 2.3, YELLOW, 0.75);
      odd++;
    }
    // The neck is finer: small spots in rows.
    for (let d = 3.4; d < 5.2; d += 0.34) for (let v = 0.03; v < 0.6; v += 0.075) dot((d + v * 0.4 + random() * 0.08) * metre, v * h, 5 + random() * 2, 5 + random() * 2, YELLOW, 0.85);
    // The head: paler, with a dark stripe behind the eye, a yellow one below it and barred lips.
    const face = pen.createLinearGradient(0, 0, 3.7 * metre, 0);
    face.addColorStop(0, '#6f6a5b');
    face.addColorStop(0.7, '#59564a');
    face.addColorStop(1, '#59564a00');
    pen.fillStyle = face;
    pen.fillRect(-4, -4, 3.7 * metre, h * 0.62);
    for (let i = 0; i < 420; i++) dot(random() * 3.2 * metre, random() * h * 0.5, 2.4, 2.6, random() < 0.5 ? '#3a372a' : '#b5a670', 0.4);
    pen.fillStyle = CREAM;
    pen.fillRect(-4, h * 0.56, 3.1 * metre, h * 0.5);
    pen.lineCap = 'round';
    const stripe = (colour: string, wide: number, from: [number, number], over: [number, number], to: [number, number]): void => {
      pen.strokeStyle = colour;
      pen.lineWidth = wide;
      pen.beginPath();
      pen.moveTo(from[0] * metre, from[1] * h);
      pen.quadraticCurveTo(over[0] * metre, over[1] * h, to[0] * metre, to[1] * h);
      pen.stroke();
    };
    stripe(YELLOW, 11, [2.2, 0.53], [3.1, 0.53], [4.7, 0.44]);
    stripe('#1c1c16', 22, [2.1, 0.45], [3, 0.45], [4.6, 0.36]);
    pen.fillStyle = '#2b2a20';
    for (const d of [0.5, 0.95, 1.4, 1.85, 2.3]) pen.fillRect(d * metre, h * 0.55, 0.13 * metre, h * 0.2);
    // Its smile.
    stripe('#2a1a16', 7, [-0.1, 0.745], [2, 0.76], [2.95, 0.6]);
    // Folds of loose skin at the throat.
    for (const d of [3.7, 4.05, 4.4, 4.8]) stripe('#8a7a4e', 4, [d, 0.98], [d + 0.16, 0.8], [d - 0.02, 0.62]);
    // Nostrils, close to the tip.
    dot(0.45 * metre, 0.36 * h, 12, 16, '#14130f', 0.35);
    dot(0.45 * metre, 0.36 * h, 8, 11, '#14130f');
    // The ear, right behind the corner of the mouth, where the dark stripe ends.
    dot(3.12 * metre, 0.475 * h, 19, 34, '#8d8260');
    dot(3.12 * metre, 0.475 * h, 14, 28, '#12110e');
  });

  within(TAIL, () => {
    const { w, h } = TAIL;
    const metre = w / (SKIN.long - SKIN.split);
    ground(TAIL, [[0, DARK], [0.7, '#34332a'], [0.9, '#8d8058'], [1, CREAM]]);
    grain(TAIL, 2400);
    // Bands that get cleaner towards the tip.
    for (let d = 0.35, i = 0; d < SKIN.long - SKIN.split; d += 1.12, i++) {
      const [x, wide, clean] = [d * metre, 0.36 * metre, Math.min(1, i / 6)];
      pen.globalAlpha = 0.25 + 0.7 * clean;
      pen.fillStyle = '#c9ab52';
      pen.fillRect(x, -4, wide, h + 8);
      pen.globalAlpha = 1;
      for (let v = 0.02; v < 0.95; v += 0.085) dot(x + wide * (0.3 + random() * 0.4), v * h, wide * 0.36, h * 0.034, YELLOW, 0.9);
    }
  });

  within(LEG, () => {
    const { w, h } = LEG;
    ground(LEG, [[0, DARK], [0.6, '#3a382c'], [0.85, '#8d8058'], [1, '#b5a56e']]);
    grain(LEG, 1500);
    for (let x = 8; x < w * 0.98; x += 19) for (let v = 0.05; v < 0.8; v += 0.12) dot(x + random() * 8, (v + (Math.floor(x / 19) % 2) * 0.06) * h, 3.6 + random() * 2.6, 3.4 + random() * 2, YELLOW, 0.8);
  });

  within(JAW, () => {
    const { w, h } = JAW;
    ground(JAW, [[0, CREAM], [0.6, '#e3d49e'], [1, '#ecdfb0']]);
    pen.fillStyle = '#38352a';
    for (let u = 0.12; u < 0.95; u += 0.17) pen.fillRect(u * w, h * 0.34, w * 0.045, h * 0.3);
    grain(JAW, 700);
  });

  within(SIGN, () => {
    const { w, h } = SIGN;
    pen.fillStyle = '#a3131c';
    pen.fillRect(-4, -4, w + 8, h + 8);
    pen.strokeStyle = '#ffd36b';
    pen.lineWidth = 7;
    pen.strokeRect(10, 10, w - 20, h - 20);
    pen.fillStyle = '#ffe9b0';
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.font = '800 104px Overpass, system-ui, sans-serif';
    pen.fillText('KOPI', w / 2, h / 2 + 8);
  });
  within(WHITE, () => {
    pen.fillStyle = '#fff';
    pen.fillRect(-4, -4, WHITE.w + 8, WHITE.h + 8);
  });
  const picture = new CanvasTexture(canvas);
  picture.colorSpace = SRGBColorSpace;
  picture.anisotropy = 4;
  return picture;
}

/** A small tile of round scales, light where they are high. */
export function paintScales(): CanvasTexture {
  const size = 128;
  const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size });
  const pen = canvas.getContext('2d')!;
  pen.fillStyle = '#303030';
  pen.fillRect(0, 0, size, size);
  const step = size / 4;
  for (let row = -1; row <= 4; row++) {
    for (let k = -1; k <= 4; k++) {
      const [x, y] = [(k + 0.5 + (((row % 2) + 2) % 2) * 0.5) * step, (row + 0.5) * step];
      const round = pen.createRadialGradient(x, y, 0, x, y, step * 0.56);
      round.addColorStop(0, '#ffffff');
      round.addColorStop(0.6, '#c8c8c8');
      round.addColorStop(1, '#30303000');
      pen.fillStyle = round;
      pen.fillRect(x - step, y - step, step * 2, step * 2);
    }
  }
  return new CanvasTexture(canvas);
}
