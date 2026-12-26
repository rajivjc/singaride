import { canvasFor } from '../../look/canvas.ts';
import { freePicture } from '../../look/free.ts';
import {
  DataTexture, LinearFilter, LinearMipmapLinearFilter, RGBAFormat, SRGBColorSpace, UnsignedByteType,
} from 'three';
import { random, type Random } from './random.ts';

/**
 * One picture holds every leaf, flower and bark, so a whole plant is one draw.
 * It is painted when the app starts, which avoids a download and a licence.
 */
const CELL = 512;
const COLUMNS = 4;
const ROWS = 3;
export const ALPHA_TEST = 0.45;

export const SPRITES = ['broad', 'feather', 'palm', 'paddle', 'yellow', 'pink', 'frangipani', 'bark', 'fan', 'needles'] as const;
export type Sprite = (typeof SPRITES)[number];
/** Bark and needles share a cell, each half as wide. */
const SHARED = SPRITES.indexOf('bark');

/** Corners of a sprite in the texture: left, bottom, right, top. */
export function spriteBox(sprite: Sprite): [number, number, number, number] {
  const i = sprite === 'needles' ? SHARED : SPRITES.indexOf(sprite);
  const inset = 4 / CELL;
  const u = i % COLUMNS;
  const v = ROWS - 1 - Math.floor(i / COLUMNS);
  if (i === SHARED) {
    const [from, to] = sprite === 'needles' ? [u + 0.5 + 8 * inset, u + 1 - 8 * inset] : [u + inset, u + 0.5 - inset];
    // Needles keep well away from the bark, which would show as a line in the smaller copies.
    return [from / COLUMNS, (v + 2 * inset) / ROWS, to / COLUMNS, (v + 1 - 2 * inset) / ROWS];
  }
  return [(u + inset) / COLUMNS, (v + inset) / ROWS, (u + 1 - inset) / COLUMNS, (v + 1 - inset) / ROWS];
}

type Paint = CanvasRenderingContext2D;
type Painter = (c: Paint, r: Random) => void;

const hsl = (h: number, s: number, l: number): string => `hsl(${h} ${s}% ${l}%)`;

function leaf(c: Paint, x: number, y: number, angle: number, length: number, width: number, fill: string): void {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.fillStyle = fill;
  c.beginPath();
  c.moveTo(0, 0);
  c.quadraticCurveTo(length * 0.35, -width, length, 0);
  c.quadraticCurveTo(length * 0.35, width, 0, 0);
  c.fill();
  c.restore();
}

function flower(c: Paint, x: number, y: number, size: number, petals: string, centre: string, turn: number): void {
  c.fillStyle = petals;
  for (let i = 0; i < 5; i++) {
    const a = turn + (i * Math.PI * 2) / 5;
    c.beginPath();
    c.ellipse(x + Math.cos(a) * size * 0.55, y + Math.sin(a) * size * 0.55, size * 0.55, size * 0.36, a, 0, 7);
    c.fill();
  }
  c.fillStyle = centre;
  c.beginPath();
  c.arc(x, y, size * 0.25, 0, 7);
  c.fill();
}

/** Leaves scattered over a rough disc, darker ones first so that light ones sit on top. */
function foliage(r: Random, count: number, one: (x: number, y: number, out: number, light: number) => void): void {
  for (let i = 0; i < count; i++) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r()) * CELL * 0.37 * (0.8 + 0.2 * Math.sin(a * 5 + 1));
    one(CELL / 2 + Math.cos(a) * d, CELL / 2 + Math.sin(a) * d, a, i / count);
  }
}

const broadLeaf = (c: Paint, r: Random, length: number, hue = 92) => (x: number, y: number, out: number, light: number) =>
  leaf(c, x, y, out + (r() - 0.5) * 2.2, length * (0.75 + r() * 0.5), length * 0.36, hsl(hue + r() * 14 - 7, 30 + r() * 12, 23 + light * 21 + r() * 6));

const PAINTERS: Record<Sprite, Painter> = {
  /** Thin twigs that hang from the top edge, in the right half of the cell. */
  needles: (c, r) => {
    c.lineCap = 'round';
    for (let i = 0; i < 74; i++) {
      const light = i / 74;
      const across = r() * 2 - 1;
      const x = CELL * (0.75 + across * 0.1);
      const y = CELL * (0.03 + r() * 0.3);
      const long = CELL * (0.28 + r() * 0.4) * (1 - 0.35 * across * across);
      const out = across * CELL * (0.05 + r() * 0.07);
      c.strokeStyle = hsl(80 + r() * 22, 18 + r() * 12, 24 + light * 22 + r() * 6);
      c.lineWidth = 3.4 + r() * 2.4;
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x + out * 1.2, y + long * 0.35, x + out + (r() - 0.5) * 14, y + long);
      c.stroke();
    }
  },
  broad: (c, r) => foliage(r, 210, broadLeaf(c, r, 62)),
  /** Small paired leaflets, as on rain trees. */
  feather: (c, r) =>
    foliage(r, 95, (x, y, out, light) => {
      const angle = out + (r() - 0.5) * 1.8;
      const [dx, dy] = [Math.cos(angle), Math.sin(angle)];
      const fill = hsl(78 + r() * 16, 32 + r() * 10, 26 + light * 21 + r() * 5);
      for (let t = 0; t < 6; t++) {
        for (const side of [-1, 1]) leaf(c, x + dx * t * 12, y + dy * t * 12, angle + side * 1.05, 25, 10, fill);
      }
    }),
  /** One frond, stalk at the bottom. */
  palm: (c, r) => {
    for (let t = 0; t < 1; t += 0.0125) {
      const y = CELL * (0.98 - t * 0.9);
      const reach = CELL * 0.46 * Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.84)) ** 0.7;
      for (const side of [-1, 1]) {
        const angle = -Math.PI / 2 + side * (1.15 - t * 0.75 + r() * 0.12);
        leaf(c, CELL / 2, y, angle, Math.max(30, reach), 8, hsl(90 + r() * 12, 36 + r() * 10, 26 + r() * 16));
      }
    }
    c.strokeStyle = hsl(75, 35, 45);
    c.lineWidth = 7;
    c.beginPath();
    c.moveTo(CELL / 2, CELL);
    c.lineTo(CELL / 2, CELL * 0.1);
    c.stroke();
  },
  /** A round leaf in pleats, split at the edge, on a stalk that comes up from the bottom. */
  fan: (c, r) => {
    const [x, y] = [CELL / 2, CELL * 0.5];
    c.strokeStyle = hsl(80, 32, 40);
    c.lineWidth = 13;
    c.beginPath();
    c.moveTo(x, CELL);
    c.lineTo(x, y);
    c.stroke();
    const blades = 38;
    for (let i = 0; i < blades; i++) {
      // Open towards the stalk.
      const turn = ((i + 0.5) / blades - 0.5) * 2;
      const a = -Math.PI / 2 + turn * 2.55;
      const reach = CELL * (0.47 - 0.1 * Math.abs(turn) ** 3) * (0.94 + r() * 0.06);
      for (const side of [-1, 1]) {
        // The two faces of a pleat catch the light differently.
        c.fillStyle = hsl(94 + r() * 8, 36 + r() * 8, side < 0 ? 26 + r() * 6 : 36 + r() * 7);
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + Math.cos(a) * reach, y + Math.sin(a) * reach);
        c.lineTo(x + Math.cos(a + side * 0.072) * reach * 0.62, y + Math.sin(a + side * 0.072) * reach * 0.62);
        c.fill();
      }
    }
  },
  /** One long banana-like leaf with torn edges, stalk at the bottom. */
  paddle: (c, r) => {
    c.fillStyle = hsl(85, 32, 40);
    c.fillRect(CELL / 2 - 9, CELL * 0.45, 18, CELL * 0.55);
    for (let t = 0; t < 1; t += 0.03) {
      const y = CELL * (0.62 - t * 0.54);
      const reach = CELL * 0.24 * Math.sin(Math.PI * (0.12 + t * 0.8)) ** 0.6;
      for (const side of [-1, 1]) leaf(c, CELL / 2, y, -Math.PI / 2 + side * 1.2, reach, 17, hsl(96 + r() * 8, 40, 28 + r() * 12));
    }
    c.fillStyle = hsl(80, 35, 50);
    c.fillRect(CELL / 2 - 3, CELL * 0.08, 6, CELL * 0.5);
  },
  yellow: (c, r) => {
    foliage(r, 130, broadLeaf(c, r, 46, 92));
    foliage(r, 95, (x, y) => flower(c, x, y, 15 + r() * 7, hsl(47 + r() * 6, 88, 52 + r() * 8), hsl(36, 80, 42), r() * 6));
  },
  pink: (c, r) => {
    foliage(r, 90, broadLeaf(c, r, 50));
    foliage(r, 130, (x, y) => flower(c, x, y, 18 + r() * 8, hsl(330 + r() * 12, 62, 74 + r() * 12), hsl(48, 70, 65), r() * 6));
  },
  frangipani: (c, r) => {
    foliage(r, 60, broadLeaf(c, r, 120, 104));
    foliage(r, 26, (x, y) => flower(c, x, y, 26, hsl(50, 40, 94), hsl(46, 90, 62), r() * 6));
  },
  /** Fills its half of the cell. Lightness only: the model sets the colour. */
  bark: (c, r) => {
    c.fillStyle = hsl(35, 8, 74);
    c.fillRect(0, 0, CELL / 2, CELL);
    for (let i = 0; i < 900; i++) {
      c.fillStyle = `hsl(32 10% ${45 + r() * 45}% / 0.35)`;
      const [x, y, wide] = [(r() * CELL) / 2, r() * CELL, 1 + r() * 3.5];
      c.fillRect(x, y, Math.min(wide, CELL / 2 - x), 20 + r() * 90);
    }
  },
};

/**
 * Smaller copies for drawing at a distance. Plain averaging makes leaves fade
 * away, so each copy's alpha is raised until as much of it shows as in the original.
 */
function shrink(from: Uint8Array, width: number, height: number, cover: number[]): Uint8Array<ArrayBuffer> {
  const w = width >> 1;
  const h = height >> 1;
  const out = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * 2 * width + x * 2) * 4;
      const o = (y * w + x) * 4;
      for (let k = 0; k < 4; k++) {
        out[o + k] = (from[i + k]! + from[i + 4 + k]! + from[i + width * 4 + k]! + from[i + width * 4 + 4 + k]!) / 4;
      }
    }
  }
  const [cw, ch] = [w / COLUMNS, h / ROWS];
  if (ch < 2) return out;
  cover.forEach((target, cell) => {
    if (target > 0.98) return; // solid, such as bark
    const [x0, y0] = [(cell % COLUMNS) * cw, Math.floor(cell / COLUMNS) * ch];
    // How many pixels have each alpha, which is quicker than sorting them.
    const counts = new Uint32Array(256);
    for (let y = y0; y < y0 + ch; y++) for (let x = x0; x < x0 + cw; x++) counts[out[(y * w + x) * 4 + 3]!]!++;
    let more = Math.min(cw * ch - 1, Math.floor(target * cw * ch));
    let edge = 255;
    while (edge > 1 && more >= counts[edge]!) more -= counts[edge--]!;
    const gain = (ALPHA_TEST * 255) / edge;
    for (let y = y0; y < y0 + ch; y++) {
      for (let x = x0; x < x0 + cw; x++) {
        const a = (y * w + x) * 4 + 3;
        out[a] = Math.min(255, out[a]! * gain);
      }
    }
  });
  return out;
}

interface Level { data: Uint8Array<ArrayBuffer>; width: number; height: number }

/** The picture and its smaller copies. Runs in a worker, see src/workshop/. */
export function paintLeafPixels(): Level[] {
  const width = CELL * COLUMNS;
  const height = CELL * ROWS;
  const pixels = new Uint8Array(width * height * 4);
  const cover: number[] = [];

  SPRITES.filter((sprite) => sprite !== 'needles').forEach((sprite, i) => {
    const c = canvasFor(CELL, CELL);
    PAINTERS[sprite](c, random(i + 11));
    const shared = i === SHARED;
    if (shared) PAINTERS.needles(c, random(i + 12));
    const { data } = c.getImageData(0, 0, CELL, CELL);
    // The average colour, and in the shared cell only of its right half.
    const mean = [0, 0, 0];
    let [solid, counted] = [0, 0];
    for (let p = 0; p < data.length; p += 4) {
      if (data[p + 3]! < 200) continue;
      solid++;
      if (shared && (p / 4) % CELL < CELL / 2) continue;
      counted++;
      for (let k = 0; k < 3; k++) mean[k]! += data[p + k]!;
    }
    // Textures are stored bottom row first.
    const column = i % COLUMNS;
    const row = ROWS - 1 - Math.floor(i / COLUMNS);
    cover[row * COLUMNS + column] = solid / (CELL * CELL);
    for (let y = 0; y < CELL; y++) {
      for (let x = 0; x < CELL; x++) {
        const p = ((CELL - 1 - y) * CELL + x) * 4;
        const o = ((row * CELL + y) * width + column * CELL + x) * 4;
        const alpha = data[p + 3]!;
        // Clear pixels take the average colour, so no dark fringe shows around leaves.
        for (let k = 0; k < 3; k++) pixels[o + k] = alpha > 100 ? data[p + k]! : mean[k]! / counted;
        pixels[o + 3] = alpha;
      }
    }
  });

  const mipmaps = [{ data: pixels, width, height }];
  for (let w = width, h = height, data: Uint8Array<ArrayBuffer> = pixels; w > 1 || h > 1; ) {
    data = w > 1 && h > 1 ? shrink(data, w, h, cover) : data.slice(0, 4 * Math.max(1, w >> 1));
    w = Math.max(1, w >> 1);
    h = Math.max(1, h >> 1);
    mipmaps.push({ data, width: w, height: h });
  }
  return mipmaps;
}

/** `fill` gives it its picture. Until then it has none and must not be drawn. */
export function createLeafTexture(): { texture: DataTexture; fill(levels: Level[]): void } {
  const texture = new DataTexture(null, CELL * COLUMNS, CELL * ROWS, RGBAFormat, UnsignedByteType);
  texture.generateMipmaps = false;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return {
    texture,
    fill(levels) {
      texture.image.data = levels[0]!.data;
      texture.mipmaps = levels;
      texture.needsUpdate = true;
      freePicture(texture);
    },
  };
}
