import { freePicture } from '../../look/free.ts';
import { CompressedArrayTexture, DataArrayTexture, DataTexture, LinearFilter, LinearMipmapLinearFilter, RGBAFormat, RGBA_ASTC_4x4_Format, RepeatWrapping, UnsignedByteType, type Texture } from 'three';
import { Packer, type Packed } from '../../workshop/astc.ts';
import { canvasFor } from '../../look/canvas.ts';
import { DISHES, FACADES, GLYPHS, POSTERS, SIGNS, facade, type Dish, type FacadeName } from './facades.ts';

/**
 * Draws the building patterns when the app starts, so there are no image files.
 *
 * The pictures are masks, not colours. Red is brightness (200 leaves the paint as
 * it is), green is glass, and blue picks the paint: 0 the wall, 128 white trim,
 * 255 the building's second colour.
 */
const SIZE = 512;
const EVEN = 200;

/** Headline, small print and picture. All made up. */
const ADVERTS = [
  ['SUNDOWN', 'every evening by the water', 'sun'], ['LAKSA WEEK', 'eleven bowls, one winner', 'bowl'],
  ['NEW HEIGHTS', 'rooms with a breeze', 'towers'], ['GROW WILD', 'plants for small windows', 'leaf'],
  ['RIDE SLOW', 'you will see more', 'bike'], ['SUNNY SIDE', 'the holiday sale', 'sun'],
  ['OPEN LATE', 'supper on level four', 'towers'], ['KOPI FIRST', 'then everything else', 'bowl'],
  ['MOON FAIR', 'lanterns until midnight', 'lanterns'], ['RAIN OR SHINE', 'umbrellas, two for one', 'umbrella'],
  ['BY THE SEA', 'fresh from the jetty', 'fish'], ['BATIK DAYS', 'patterns to wear', 'batik'],
  ['LIGHT UP', 'the river at night', 'lanterns'], ['FERN HILL', 'homes among the trees', 'leaf'],
  ['MARKET HALL', 'sixty stalls, one roof', 'fish'], ['TWO WHEELS', 'service and repair', 'bike'],
] as const;

type Paint = 'wall' | 'trim' | 'accent' | 'glass';

/** A small repeatable random number generator, so every visit looks the same. */
function randoms(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Draws in metres with the origin at the bottom left of one repeat. */
class Sheet {
  readonly w: number;
  readonly h: number;
  readonly random: () => number;
  private c: CanvasRenderingContext2D;

  constructor(c: CanvasRenderingContext2D, name: FacadeName, seed: number) {
    const { width, height } = facade(name);
    this.c = c;
    this.w = width;
    this.h = height;
    this.random = randoms(seed + 1);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1;
    c.fillStyle = `rgb(${EVEN},0,0)`;
    c.fillRect(0, 0, SIZE, SIZE);
    c.setTransform(SIZE / width, 0, 0, -SIZE / height, 0, SIZE);
  }

  private style(paint: Paint, light: number): string {
    const r = Math.round(Math.min(1.27, Math.max(0, light)) * EVEN);
    if (paint === 'glass') return `rgb(${r},255,0)`;
    return `rgb(${r},0,${paint === 'wall' ? 0 : paint === 'trim' ? 128 : 255})`;
  }

  rect(x: number, y: number, w: number, h: number, paint: Paint, light = 1): void {
    this.c.fillStyle = this.style(paint, light);
    this.c.fillRect(x, y, w, h);
  }

  /** Something seen through glass: the paint shows and the sky still reflects. */
  behind(x: number, y: number, w: number, h: number, paint: Exclude<Paint, 'glass'>, light = 1, glass = 0.45): void {
    const r = Math.round(Math.min(1.27, Math.max(0, light)) * EVEN);
    this.c.fillStyle = `rgb(${r},${Math.round(glass * 255)},${paint === 'wall' ? 0 : paint === 'trim' ? 128 : 255})`;
    this.c.fillRect(x, y, w, h);
  }

  /** A shape with a half-round top. `h` is the full height. */
  arch(x: number, y: number, w: number, h: number, paint: Paint, light = 1): void {
    this.c.fillStyle = this.style(paint, light);
    this.c.beginPath();
    this.c.moveTo(x, y);
    this.c.lineTo(x + w, y);
    this.c.lineTo(x + w, y + h - w / 2);
    this.c.arc(x + w / 2, y + h - w / 2, w / 2, 0, Math.PI);
    this.c.closePath();
    this.c.fill();
  }

  /** Darkens what is already there, whatever paint it has. */
  shade(x: number, y: number, w: number, h: number, amount: number): void {
    this.c.save();
    this.c.globalCompositeOperation = 'multiply';
    const v = Math.round(255 * (1 - amount));
    this.c.fillStyle = `rgb(${v},255,255)`;
    this.c.fillRect(x, y, w, h);
    this.c.restore();
  }

  /** A soft shadow falling from the top edge of a box. */
  drop(x: number, top: number, w: number, depth: number, amount = 0.45): void {
    const steps = 6;
    for (let i = 0; i < steps; i++) this.shade(x, top - (depth * (i + 1)) / steps, w, depth / steps, amount * (1 - i / steps));
  }

  /** Faint streaks and blotches. */
  weather(amount: number, count = 60): void {
    for (let i = 0; i < count; i++) {
      const w = this.w * (0.01 + this.random() * 0.05);
      this.shade(this.random() * this.w, this.random() * this.h, w, this.h * (0.05 + this.random() * 0.3), this.random() * amount);
    }
  }

  /** Slats across a box. */
  louvres(x: number, y: number, w: number, h: number, step: number): void {
    for (let v = 0; v < h - 0.001; v += step) this.shade(x, y + v, w, step * 0.4, 0.35);
  }

  /** A frame around a box, drawn inside it. */
  frame(x: number, y: number, w: number, h: number, t: number, paint: Paint, light = 1): void {
    this.rect(x, y, w, t, paint, light);
    this.rect(x, y + h - t, w, t, paint, light);
    this.rect(x, y, t, h, paint, light);
    this.rect(x + w - t, y, t, h, paint, light);
  }

  /** One line of lettering, squeezed to fit a box. */
  text(words: string, x: number, y: number, w: number, h: number, paint: Paint = 'trim', font = "Georgia, 'Times New Roman', serif"): void {
    const { a, d } = this.c.getTransform();
    this.c.save();
    this.c.setTransform(1, 0, 0, 1, 0, 0);
    this.c.fillStyle = this.style(paint, 1);
    this.c.font = `700 ${Math.round(h * -d)}px ${font}`;
    this.c.textAlign = 'center';
    this.c.textBaseline = 'middle';
    this.c.fillText(words, (x + w / 2) * a, SIZE + (y + h / 2) * d, w * a);
    this.c.restore();
  }

  /** One of the invented advertisements, twice as tall as it is wide. */
  poster(x: number, y: number, w: number, h: number, n: number): void {
    const { c } = this;
    const [head, foot, scene] = ADVERTS[n % ADVERTS.length]!;
    const dark = n % 2 === 0;
    const at = (u: number, v: number): [number, number] => [x + u * w, y + v * h];
    const disc = (u: number, v: number, r: number, paint: Paint, light: number, half = false): void => {
      c.fillStyle = this.style(paint, light);
      c.beginPath();
      c.arc(...at(u, v), r * w, 0, half ? Math.PI : Math.PI * 2);
      c.fill();
    };
    const shape = (points: [number, number][], paint: Paint, light: number): void => {
      c.fillStyle = this.style(paint, light);
      c.beginPath();
      points.forEach(([u, v], i) => (i ? c.lineTo(...at(u, v)) : c.moveTo(...at(u, v))));
      c.fill();
    };
    c.save();
    c.beginPath();
    c.rect(x, y, w, h);
    c.clip();
    const bands = 12;
    for (let i = 0; i < bands; i++) this.rect(x, y + (h * i) / bands, w, h / bands + 0.01, 'accent', (dark ? 0.5 : 1.15) + (dark ? 0.5 : -0.35) * (i / bands));
    if (scene === 'sun') {
      disc(0.5, 0.42, 0.33, 'trim', 1.1);
      for (let i = 0; i < 4; i++) shape([[0, 0.36 - i * 0.07], [0.3, 0.38 - i * 0.07], [0.65, 0.33 - i * 0.07], [1, 0.36 - i * 0.07], [1, 0.1], [0, 0.1]], 'accent', 0.85 - i * 0.16);
    } else if (scene === 'bowl') {
      disc(0.5, 0.37, 0.36, 'accent', 0.45);
      shape([[0.12, 0.38], [0.88, 0.38], [0.7, 0.22], [0.3, 0.22]], 'trim', 1.1);
      disc(0.38, 0.4, 0.13, 'accent', 1.2);
      disc(0.6, 0.41, 0.16, 'trim', 0.8);
      disc(0.62, 0.41, 0.07, 'accent', 1.25);
      shape([[0.55, 0.42], [0.6, 0.42], [0.95, 0.66], [0.92, 0.67]], 'trim', 0.5);
    } else if (scene === 'towers') {
      for (const [i, tall] of [0.3, 0.45, 0.36, 0.55, 0.4, 0.28].entries()) {
        shape([[i / 6 + 0.01, 0.12], [i / 6 + 0.15, 0.12], [i / 6 + 0.15, tall], [i / 6 + 0.01, tall + 0.03]], i % 2 ? 'trim' : 'accent', i % 2 ? 0.95 : 0.3);
      }
    } else if (scene === 'leaf') {
      for (let i = 0; i < 7; i++) {
        const a = Math.PI * (0.1 + i * 0.133);
        const [ox, oy] = [Math.cos(a), Math.sin(a) / 2];
        shape([[0.5, 0.14], [0.5 + ox * 0.3 - oy * 0.16, 0.14 + oy * 0.6 + ox * 0.04], [0.5 + ox * 0.6, 0.14 + oy * 1], [0.5 + ox * 0.3 + oy * 0.16, 0.14 + oy * 0.6 - ox * 0.04]], i % 2 ? 'trim' : 'accent', i % 2 ? 1.05 : 0.35);
      }
    } else if (scene === 'lanterns') {
      for (const [u, v, r] of [[0.3, 0.5, 0.17], [0.68, 0.58, 0.13], [0.6, 0.3, 0.2]] as const) {
        shape([[u - 0.008, v], [u + 0.008, v], [u + 0.008, 0.74], [u - 0.008, 0.74]], 'trim', 0.8);
        disc(u, v, r, 'trim', 1.1);
        for (const k of [0.62, 0.25]) shape([[u - r * k, v - r * 0.4], [u - r * k + 0.02, v - r * 0.4], [u - r * k + 0.02, v + r * 0.4], [u - r * k, v + r * 0.4]], 'accent', 0.8);
        shape([[u - r * 0.4, v - r * 0.5], [u + r * 0.4, v - r * 0.5], [u + r * 0.3, v - r * 0.62], [u - r * 0.3, v - r * 0.62]], 'accent', 0.35);
      }
    } else if (scene === 'umbrella') {
      disc(0.5, 0.4, 0.38, 'trim', 1.1, true);
      for (const u of [0.25, 0.5, 0.75]) disc(u, 0.4, 0.125, 'accent', dark ? 0.72 : 1);
      shape([[0.488, 0.18], [0.512, 0.18], [0.512, 0.44], [0.488, 0.44]], 'trim', 0.7);
      for (let i = 0; i < 9; i++) shape([[0.1 + i * 0.1, 0.66 - (i % 3) * 0.03], [0.115 + i * 0.1, 0.66 - (i % 3) * 0.03], [0.1 + i * 0.1, 0.62 - (i % 3) * 0.03]], 'trim', 0.9);
    } else if (scene === 'fish') {
      for (const [v, way] of [[0.55, 1], [0.4, -1], [0.25, 1]] as const) {
        const u = (d: number): number => 0.5 + d * way;
        shape([[u(-0.32), v], [u(-0.1), v + 0.055], [u(0.14), v + 0.04], [u(0.24), v], [u(0.14), v - 0.04], [u(-0.1), v - 0.055]], 'trim', 1.05);
        shape([[u(0.2), v], [u(0.36), v + 0.045], [u(0.36), v - 0.045]], 'trim', 0.85);
        disc(u(-0.2), v + 0.008, 0.022, 'accent', 0.4);
      }
    } else if (scene === 'batik') {
      for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) {
        const [u, v] = [0.14 + i * 0.24, 0.16 + j * 0.125];
        shape([[u - 0.1, v], [u, v + 0.05], [u + 0.1, v], [u, v - 0.05]], (i + j) % 2 ? 'trim' : 'accent', (i + j) % 2 ? 1.05 : 0.35);
        disc(u, v, 0.045, (i + j) % 2 ? 'accent' : 'trim', 0.9);
      }
    } else {
      for (const [u, v] of [[0.28, 0.25], [0.74, 0.25]] as const) {
        disc(u, v, 0.19, 'trim', 1.1);
        disc(u, v, 0.155, 'accent', dark ? 0.6 : 1);
      }
      shape([[0.28, 0.25], [0.42, 0.37], [0.68, 0.37], [0.5, 0.25]], 'trim', 1.1);
      shape([[0.33, 0.29], [0.4, 0.36], [0.63, 0.36], [0.5, 0.27]], 'accent', dark ? 0.62 : 1);
      shape([[0.72, 0.25], [0.65, 0.4], [0.68, 0.4], [0.76, 0.25]], 'trim', 1.1);
    }
    this.text(head, x + w * 0.08, y + h * 0.8, w * 0.84, h * 0.11, 'trim', "'Arial Black', Arial, Helvetica, sans-serif");
    this.rect(x + w * 0.3, y + h * 0.765, w * 0.4, h * 0.008, 'trim', 0.95);
    this.text(foot, x + w * 0.12, y + h * 0.05, w * 0.76, h * 0.04, 'trim', 'Arial, Helvetica, sans-serif');
    c.restore();
  }

  /** A plate or bowl seen from a little above, in a square of side `w`. */
  dish(x: number, y: number, w: number, kind: Dish): void {
    const c = this.c;
    c.save();
    c.beginPath();
    c.rect(x, y, w, w);
    c.clip();
    /** An oval in shares of the square, turned by `turn`. */
    const oval = (u: number, v: number, a: number, b: number, paint: Paint, light: number, turn = 0): void => {
      c.fillStyle = this.style(paint, light);
      c.beginPath();
      c.ellipse(x + u * w, y + v * w, a * w, b * w, turn, 0, Math.PI * 2);
      c.fill();
    };
    const line = (points: [number, number][], thick: number, paint: Paint, light: number): void => {
      c.strokeStyle = this.style(paint, light);
      c.lineWidth = thick * w;
      c.lineCap = c.lineJoin = 'round';
      c.beginPath();
      points.forEach(([u, v]) => c.lineTo(x + u * w, y + v * w));
      c.stroke();
    };
    const r = this.random;
    const scatter = (n: number, a: number, b: number, draw: (u: number, v: number) => void): void => {
      for (let i = 0; i < n; i++) {
        const [t, d] = [r() * Math.PI * 2, Math.sqrt(r())];
        draw(0.5 + Math.cos(t) * d * a, 0.47 + Math.sin(t) * d * b);
      }
    };
    // A dark table, lit from one side.
    this.rect(x, y, w, w, 'wall', 0.22);
    for (let i = 0; i < 6; i++) oval(0.32, 0.78, 0.62 - i * 0.09, 0.44 - i * 0.06, 'wall', 0.25 + i * 0.035);
    const bowl = ['laksa', 'fish-soup', 'curry', 'ice-kacang', 'dumplings'].includes(kind);
    oval(0.53, 0.4, 0.45, 0.3, 'wall', 0.1);
    if (kind === 'kopi') {
      oval(0.5, 0.33, 0.36, 0.19, 'trim', 1);
      oval(0.5, 0.35, 0.27, 0.13, 'trim', 0.78);
      this.rect(x + 0.28 * w, y + 0.38 * w, 0.44 * w, 0.32 * w, 'trim', 1.12);
      oval(0.5, 0.39, 0.22, 0.1, 'trim', 1.12);
      this.rect(x + 0.62 * w, y + 0.38 * w, 0.1 * w, 0.32 * w, 'trim', 0.86);
      line([[0.74, 0.64], [0.87, 0.62], [0.86, 0.47], [0.72, 0.45]], 0.045, 'trim', 1);
      oval(0.5, 0.7, 0.22, 0.095, 'trim', 1.2);
      oval(0.5, 0.695, 0.19, 0.075, 'wall', 0.9);
      oval(0.44, 0.71, 0.09, 0.022, 'wall', 1.27, 0.2);
      c.restore();
      return;
    }
    if (bowl) {
      oval(0.5, 0.33, 0.3, 0.15, 'trim', 0.62);
      oval(0.5, 0.42, 0.43, 0.28, 'trim', 0.88);
      oval(0.5, 0.52, 0.45, 0.29, 'trim', 1.18);
      oval(0.5, 0.52, 0.4, 0.25, 'wall', 0.72);
      oval(0.49, 0.53, 0.38, 0.23, 'wall', 1);
    } else {
      oval(0.5, 0.43, 0.46, 0.31, 'trim', 0.75);
      oval(0.5, 0.46, 0.46, 0.31, 'trim', 1.18);
      oval(0.5, 0.46, 0.36, 0.235, 'trim', 1.02);
    }
    const leaves = (u: number, v: number, n: number, light = 0.9): void => {
      for (let i = 0; i < n; i++) oval(u + (r() - 0.5) * 0.14, v + (r() - 0.5) * 0.09, 0.05, 0.02, 'accent', light * (0.7 + r() * 0.5), r() * 3);
    };
    const slices = (u: number, v: number, n: number, light: number): void => {
      for (let i = 0; i < n; i++) {
        oval(u + i * 0.055, v - i * 0.012, 0.05, 0.095, 'wall', light * 0.6, -0.35);
        oval(u + i * 0.055 + 0.012, v - i * 0.012 + 0.008, 0.04, 0.085, 'wall', light * 1.1, -0.35);
      }
    };
    const strands = (n: number, light: number, paint: Paint = 'wall'): void => {
      for (let i = 0; i < n; i++) {
        const [u, v] = [0.27 + r() * 0.46, 0.38 + r() * 0.2];
        const k = r() * 0.16 - 0.08;
        line([[u - 0.1, v + k], [u, v - k * 0.5], [u + 0.1, v + k * 0.7]], 0.017, paint, light * (0.75 + r() * 0.45));
      }
    };
    if (kind === 'chicken-rice' || kind === 'roast-duck') {
      oval(0.62, 0.54, 0.2, 0.15, 'trim', 0.8);
      scatter(120, 0.17, 0.13, (u, v) => oval(u + 0.12, v + 0.08, 0.014, 0.008, 'trim', 0.95 + r() * 0.3, r() * 3));
      slices(0.24, 0.42, 6, kind === 'chicken-rice' ? 1.12 : 0.85);
      leaves(0.7, 0.36, 7);
    } else if (kind === 'laksa' || kind === 'fish-soup' || kind === 'curry') {
      strands(kind === 'curry' ? 0 : 26, 1.2, 'trim');
      scatter(9, 0.28, 0.16, (u, v) => { oval(u, v + 0.04, 0.066, 0.045, 'wall', 0.62, r()); oval(u, v + 0.05, 0.055, 0.036, kind === 'curry' ? 'wall' : 'trim', kind === 'curry' ? 1.24 : 1.05, r()); });
      scatter(16, 0.32, 0.18, (u, v) => oval(u, v + 0.05, 0.016, 0.01, 'wall', 1.27));
      leaves(0.5, 0.56, 9);
    } else if (kind === 'dry-noodles' || kind === 'fried-noodles') {
      strands(80, kind === 'dry-noodles' ? 1.1 : 0.8);
      if (kind === 'dry-noodles') for (let i = 0; i < 5; i++) { oval(0.34 + i * 0.07, 0.5, 0.05, 0.03, 'wall', 0.45, 0.5); oval(0.34 + i * 0.07, 0.508, 0.036, 0.02, 'wall', 0.72, 0.5); }
      else scatter(8, 0.25, 0.14, (u, v) => { oval(u, v, 0.045, 0.028, 'trim', 0.8, r() * 3); oval(u, v + 0.006, 0.03, 0.018, 'trim', 1.05, r() * 3); });
      leaves(0.66, 0.46, 10);
    } else if (kind === 'satay') {
      for (let i = 0; i < 6; i++) {
        const v = 0.3 + i * 0.058;
        line([[0.1, v + 0.03], [0.9, v + 0.1]], 0.012, 'trim', 0.75);
        for (let k = 0; k < 4; k++) { oval(0.42 + k * 0.09, v + 0.06 + k * 0.008, 0.05, 0.027, 'wall', 0.5 + r() * 0.2); oval(0.415 + k * 0.09, v + 0.068 + k * 0.008, 0.036, 0.015, 'wall', 0.95 + r() * 0.3); }
      }
      leaves(0.24, 0.55, 5);
    } else if (kind === 'nasi-lemak') {
      oval(0.45, 0.5, 0.17, 0.13, 'trim', 0.9);
      scatter(80, 0.14, 0.1, (u, v) => oval(u - 0.05, v + 0.04, 0.013, 0.007, 'trim', 1 + r() * 0.27, r() * 3));
      oval(0.68, 0.47, 0.13, 0.08, 'wall', 0.65, 0.4);
      oval(0.67, 0.485, 0.11, 0.06, 'wall', 1.05, 0.4);
      oval(0.4, 0.31, 0.075, 0.045, 'trim', 1.2);
      oval(0.4, 0.315, 0.036, 0.023, 'wall', 1.27);
      oval(0.58, 0.32, 0.07, 0.035, 'wall', 0.42);
      for (let i = 0; i < 4; i++) oval(0.23 + i * 0.03, 0.4 - i * 0.02, 0.038, 0.026, 'accent', 0.95);
    } else if (kind === 'prata') {
      for (const [u, v, a] of [[0.42, 0.43, 0.24], [0.54, 0.5, 0.22]] as const) {
        oval(u, v - 0.012, a, a * 0.62, 'wall', 0.6);
        oval(u, v, a, a * 0.62, 'wall', 1.06);
        for (let i = 0; i < 16; i++) oval(u + (r() - 0.5) * a * 1.4, v + (r() - 0.5) * a * 0.85, 0.025, 0.012, 'wall', 0.62 + r() * 0.2, r() * 3);
      }
      oval(0.78, 0.3, 0.13, 0.08, 'trim', 1.15);
      oval(0.78, 0.31, 0.105, 0.06, 'wall', 0.75);
    } else if (kind === 'carrot-cake') {
      scatter(46, 0.27, 0.16, (u, v) => { const k = 0.03 + r() * 0.02; this.rect(x + (u - k) * w, y + (v - k * 0.6) * w, k * 2 * w, k * 1.3 * w, 'wall', 0.5); this.rect(x + (u - k * 0.8) * w, y + (v - k * 0.3) * w, k * 1.6 * w, k * w, 'wall', 0.8 + r() * 0.45); });
      leaves(0.5, 0.5, 14);
    } else if (kind === 'ice-kacang') {
      for (let i = 0; i < 9; i++) oval(0.5, 0.53 + i * 0.034, 0.33 - i * 0.032, 0.17 - i * 0.012, i % 3 === 0 ? 'wall' : i % 3 === 1 ? 'trim' : 'accent', 1.05 + (i % 2) * 0.12);
      scatter(40, 0.24, 0.1, (u, v) => oval(u, v + 0.18, 0.02, 0.014, 'trim', 1.2));
      oval(0.5, 0.84, 0.05, 0.032, 'wall', 0.6);
    } else if (kind === 'kueh') {
      for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) {
        const [u, v] = [0.22 + i * 0.2 + j * 0.05, 0.5 - j * 0.17];
        for (let k = 0; k < 4; k++) this.rect(x + u * w, y + (v + k * 0.028) * w, 0.15 * w, 0.028 * w, (['wall', 'trim', 'accent'] as const)[(k + i) % 3]!, 1.1 - k * 0.05);
      }
    } else if (kind === 'dumplings') {
      scatter(9, 0.27, 0.15, (u, v) => { oval(u, v + 0.045, 0.085, 0.056, 'trim', 0.75, r()); oval(u - 0.01, v + 0.058, 0.07, 0.042, 'trim', 1.12, r()); });
      leaves(0.5, 0.55, 8);
    } else {
      // Cut fruit in fans.
      for (let i = 0; i < 6; i++) { oval(0.26 + i * 0.07, 0.42, 0.06, 0.13, 'wall', 0.75 + (i % 2) * 0.3, -0.5); oval(0.38 + i * 0.07, 0.56, 0.05, 0.1, i % 2 ? 'accent' : 'trim', 1.05, -0.5); }
    }
    c.restore();
  }

  posters(first: number): void {
    for (let i = 0; i < POSTERS.across * POSTERS.up; i++) this.poster((i % POSTERS.across) * 2, Math.floor(i / POSTERS.across) * 4, 2, 4, first + i);
  }

  /** The outline of a six-sided cell standing on its point. */
  hexagon(x: number, y: number, r: number, thick: number): void {
    for (const [paint, light, width, down] of [['glass', 0.3, thick * 1.3, 0.16], ['wall', 1.05, thick, 0]] as const) {
      this.c.strokeStyle = this.style(paint, light);
      this.c.lineWidth = width;
      this.c.beginPath();
      for (let i = 0; i <= 6; i++) {
        const a = ((i + 0.5) / 6) * Math.PI * 2;
        this.c.lineTo(x + Math.cos(a) * r, y - down + Math.sin(a) * r);
      }
      this.c.stroke();
    }
  }

  blob(x: number, y: number, r: number, paint: Paint, light: number): void {
    this.c.fillStyle = this.style(paint, light);
    for (const dx of [-this.w, 0, this.w]) {
      for (const dy of [-this.h, 0, this.h]) {
        this.c.beginPath();
        this.c.ellipse(x + dx, y + dy, r, r * 0.7, 0, 0, Math.PI * 2);
        this.c.fill();
      }
    }
  }

  /** A pointed leaf hanging down from x, y, or leaning to one side by `turn`. It also shows where the pattern repeats. */
  leaf(x: number, y: number, long: number, turn: number, paint: Paint, light: number): void {
    const [dx, dy] = [Math.sin(turn) * long, -Math.cos(turn) * long];
    const [ox, oy] = [-dy * 0.36, dx * 0.36];
    this.c.fillStyle = this.style(paint, light);
    for (const u of x < 0.2 ? [0, this.w] : x > this.w - 0.2 ? [-this.w, 0] : [0]) {
      for (const v of y < 0.2 ? [0, this.h] : y > this.h - 0.2 ? [-this.h, 0] : [0]) {
        const [a, b] = [x + u, y + v];
        this.c.beginPath();
        this.c.moveTo(a, b);
        this.c.quadraticCurveTo(a + dx * 0.35 + ox, b + dy * 0.35 + oy, a + dx, b + dy);
        this.c.quadraticCurveTo(a + dx * 0.35 - ox, b + dy * 0.35 - oy, a, b);
        this.c.fill();
      }
    }
  }
}

function shophouseWall(s: Sheet): void {
  s.weather(0.06);
  s.rect(0, 0, 0.32, s.h, 'wall', 1.08);
  s.rect(s.w - 0.32, 0, 0.32, s.h, 'wall', 1.08);
  s.shade(0.32, 0, 0.06, s.h, 0.25);
  s.rect(0, s.h - 0.28, s.w, 0.28, 'trim');
  s.drop(0, s.h - 0.28, s.w, 0.3);
  s.rect(0, 0, s.w, 0.14, 'trim', 0.95);
}

/** A moulded line where one floor meets the next. */
function floorBand(s: Sheet, y: number): void {
  s.rect(0, y, s.w, 0.14, 'wall', 1.06);
  s.shade(0, y + s.h / 2 - 0.05, s.w, 0.05, 0.22);
}

/** A sill, its shadow, and the marks that rain leaves below its ends. */
function windowSill(s: Sheet, x: number, y: number, w: number): void {
  s.rect(x, y - 0.11, w, 0.11, 'wall', 1.14);
  s.shade(x, y - 0.19, w, 0.08, 0.32);
  for (const [at, wide, long] of [[x - 0.02, 0.1, 0.62], [x + w - 0.1, 0.12, 0.5], [x + w * 0.38, 0.16, 0.3]] as const) {
    for (let i = 0; i < 6; i++) s.shade(at + i * 0.004, y - 0.19 - (long * (i + 1)) / 6, wide - i * 0.008, long / 6, 0.15 * (1 - i / 6));
  }
}

/** The bathroom window: glass slats high in the wall. */
function smallWindow(s: Sheet, x: number, y: number, w: number, h: number): void {
  s.rect(x, y, w, h, 'glass', 0.95);
  s.louvres(x, y, w, h, 0.11);
  s.frame(x, y, w, h, 0.05, 'trim', 0.7);
  windowSill(s, x - 0.05, y, w + 0.1);
}

/** Pierced blocks that let the air through. */
function airBricks(s: Sheet, x: number, y: number): void {
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 2; j++) {
      s.shade(x + i * 0.22, y + j * 0.22, 0.18, 0.18, 0.18);
      for (const [u, v] of [[0.03, 0.03], [0.1, 0.03], [0.03, 0.1], [0.1, 0.1]] as const) s.shade(x + i * 0.22 + u, y + j * 0.22 + v, 0.05, 0.05, 0.75);
    }
  }
  for (let i = 0; i < 5; i++) s.shade(x + 0.04, y - 0.09 * (i + 1), 0.8, 0.09, 0.09 * (1 - i / 5));
}

const DRAW: Record<FacadeName, (s: Sheet) => void> = {
  plain: (s) => s.weather(0.04, 30),

  curtain(s) {
    s.rect(0, 0, s.w, s.h, 'glass', 0.95);
    for (let f = 0; f < 2; f++) {
      s.rect(0, f * 4, s.w, 0.95, 'glass', 0.62);
      s.rect(0, f * 4 + 0.95, s.w, 0.07, 'trim', 0.55);
      s.rect(0, f * 4, s.w, 0.07, 'trim', 0.55);
    }
    for (let i = 0; i < 4; i++) s.rect(i * 1.5, 0, 0.07, s.h, 'trim', 0.6);
  },

  fins(s) {
    s.rect(0, 0, s.w, s.h, 'glass', 0.85);
    for (let f = 0; f < 2; f++) s.rect(0, f * 4, s.w, 0.7, 'glass', 0.5);
    for (let i = 0; i < 4; i++) {
      s.shade(i * 1.5 + 0.22, 0, 0.3, s.h, 0.35);
      s.rect(i * 1.5, 0, 0.22, s.h, 'trim', 0.95);
      s.rect(i * 1.5 + 0.16, 0, 0.06, s.h, 'trim', 0.6);
    }
  },

  ribbon(s) {
    s.weather(0.06);
    for (let f = 0; f < 2; f++) {
      s.rect(0, f * 4 + 1.5, s.w, 2.1, 'glass', 0.7);
      for (let i = 0; i < 6; i++) s.rect(i * 1.5, f * 4 + 1.5, 0.08, 2.1, 'trim', 0.45);
      s.drop(0, f * 4 + 3.6, s.w, 0.7, 0.6);
      s.shade(0, f * 4 + 1.42, s.w, 0.08, 0.25);
    }
  },

  grid(s) {
    s.weather(0.08);
    for (let f = 0; f < 2; f++) {
      for (let i = 0; i < 2; i++) {
        const x = i * 3.6 + 0.5;
        const y = f * 3.8 + 0.8;
        s.rect(x, y, 2.6, 2.5, 'wall', 0.62);
        s.rect(x + 0.35, y + 0.15, 2.25, 2.1, 'glass', 0.55);
        s.rect(x + 1.45, y + 0.15, 0.07, 2.1, 'trim', 0.5);
        s.drop(x, y + 2.5, 2.6, 1, 0.65);
      }
    }
  },

  punched(s) {
    s.weather(0.05);
    for (let f = 0; f < 2; f++) {
      s.shade(0, f * 3.4, s.w, 0.05, 0.25);
      for (let i = 0; i < 2; i++) {
        const x = i * 3.6 + 0.75;
        const y = f * 3.4 + 0.75;
        s.rect(x, y, 2.1, 1.9, 'glass', 0.75);
        s.frame(x, y, 2.1, 1.9, 0.07, 'trim', 0.6);
        s.rect(x + 1.02, y, 0.06, 1.9, 'trim', 0.6);
        s.drop(x, y + 1.9, 2.1, 0.35, 0.6);
        s.rect(x - 0.08, y - 0.12, 2.26, 0.12, 'wall', 1.12);
      }
    }
  },

  'back-shutters'(s) {
    s.weather(0.05);
    // Bays with a window, a small one high up, or nothing but a vent.
    const rows = [['shutters', 'vent', 'shutters', 'high'], ['high', 'shutters', 'none', 'shutters']] as const;
    rows.forEach((row, f) => {
      const y = f * 3.4;
      floorBand(s, y);
      row.forEach((bay, i) => {
        const x = i * 2.4;
        if (bay === 'shutters') {
          const [l, w, b, h] = [x + 0.7, 1.0, y + 0.95, 1.55];
          s.rect(l, b, w, h, 'glass', 0.7);
          s.frame(l, b, w, h, 0.06, 'accent', 0.8);
          s.rect(l + 0.47, b, 0.06, h, 'accent', 0.8);
          s.rect(l, b + 1.05, w, 0.05, 'accent', 0.8);
          s.drop(l, b + h, w, 0.3, 0.55);
          // The shutters are folded back against the wall.
          for (const at of [l - 0.52, l + w + 0.02]) {
            s.shade(at + 0.05, b - 0.05, 0.52, h, 0.3);
            s.rect(at, b, 0.5, h, 'accent');
            s.louvres(at + 0.06, b + 0.08, 0.38, 0.62, 0.09);
            s.louvres(at + 0.06, b + 0.8, 0.38, 0.66, 0.09);
          }
          windowSill(s, l - 0.08, b, w + 0.16);
        } else if (bay === 'high') smallWindow(s, x + 0.8, y + 1.75, 0.8, 0.6);
        else if (bay === 'vent') airBricks(s, x + 0.75, y + 2.45);
      });
    });
  },

  'back-casements'(s) {
    s.weather(0.05);
    const rows = [['steel', 'high', 'steel', 'vent'], ['steel', 'none', 'high', 'steel']] as const;
    rows.forEach((row, f) => {
      const y = f * 3.4;
      floorBand(s, y);
      row.forEach((bay, i) => {
        const x = i * 2.4;
        if (bay === 'steel') {
          const [l, w, b, h] = [x + 0.4, 1.6, y + 1.0, 1.35];
          s.rect(l, b, w, h, 'glass', 0.7);
          s.frame(l, b, w, h, 0.05, 'trim', 0.55);
          for (let j = 1; j < 4; j++) s.rect(l + j * 0.4 - 0.02, b, 0.04, h, 'trim', 0.55);
          for (const v of [0.45, 0.9]) s.rect(l, b + v, w, 0.035, 'trim', 0.55);
          // A concrete hood keeps the rain off.
          s.rect(l - 0.15, b + h + 0.1, w + 0.3, 0.12, 'wall', 1.12);
          s.drop(l - 0.15, b + h + 0.1, w + 0.3, 0.4, 0.5);
          windowSill(s, l - 0.06, b, w + 0.12);
        } else if (bay === 'high') smallWindow(s, x + 0.7, y + 1.7, 0.9, 0.55);
        else if (bay === 'vent') airBricks(s, x + 0.85, y + 2.5);
      });
    });
  },

  // Filled in by drawPlaster.
  plaster: () => {},

  condo(s) {
    s.weather(0.05);
    for (let f = 0; f < 2; f++) {
      const y = f * 3.2;
      // A recessed balcony, then two bedroom windows.
      s.rect(0.3, y + 0.15, 4.2, 2.75, 'wall', 0.5);
      s.rect(0.7, y + 0.15, 3.4, 2.35, 'glass', 0.55);
      s.rect(2.37, y + 0.15, 0.07, 2.35, 'trim', 0.55);
      s.drop(0.3, y + 2.9, 4.2, 1.5, 0.6);
      s.rect(0.3, y + 0.12, 4.2, 1, 'glass', 1.1);
      s.rect(0.3, y + 1.08, 4.2, 0.07, 'trim', 0.9);
      s.rect(0.1, y, 4.6, 0.18, 'trim', 1.05);
      s.rect(5.3, y + 0.8, 1.3, 1.6, 'glass', 0.7);
      s.rect(7.1, y + 0.8, 1.3, 1.6, 'glass', 0.7);
      s.rect(5.2, y + 2.4, 3.3, 0.12, 'trim');
      s.drop(5.2, y + 2.4, 3.3, 0.4, 0.5);
    }
  },

  hdb(s) {
    s.weather(0.07);
    for (let f = 0; f < 2; f++) {
      const y = f * 2.8;
      s.rect(0, y, s.w, 0.95, 'wall', 1.06);
      s.rect(0, y + 0.95, s.w, 0.06, 'trim', 0.8);
      s.rect(0, y + 1.01, s.w, 1.6, 'wall', 0.62);
      for (let i = 0; i < 3; i++) {
        s.rect(i * 3 + 0.35, y + 1.01, 1.45, 1.15, 'glass', 0.55);
        for (let j = 1; j < 4; j++) s.rect(i * 3 + 0.35 + j * 0.36, y + 1.01, 0.05, 1.15, 'trim', 0.75);
        s.rect(i * 3 + 2.1, y + 1.01, 0.75, 1.4, 'accent', 0.6);
      }
      s.drop(0, y + 2.65, s.w, 0.9, 0.55);
      s.rect(0, y + 2.65, s.w, 0.15, 'trim', 0.95);
    }
  },

  shutters(s) {
    shophouseWall(s);
    for (let i = 0; i < 3; i++) {
      const x = 0.62 + i * 1.44;
      s.rect(x - 0.08, 0.3, 1.28, 2.95, 'trim');
      s.rect(x, 2.55, 1.12, 0.58, 'glass', 0.6);
      s.rect(x + 0.53, 2.55, 0.06, 0.58, 'trim');
      for (const dx of [0, 0.57]) {
        s.rect(x + dx, 0.38, 0.55, 2.08, 'accent');
        s.louvres(x + dx + 0.07, 0.95, 0.41, 1.4, 0.12);
        s.shade(x + dx + 0.07, 0.45, 0.41, 0.4, 0.18);
      }
      s.shade(x + 0.54, 0.38, 0.04, 2.08, 0.6);
      s.drop(x, 3.13, 1.12, 0.25, 0.4);
    }
  },

  arches(s) {
    shophouseWall(s);
    for (let i = 0; i < 3; i++) {
      const x = 0.62 + i * 1.44;
      s.arch(x - 0.1, 0.3, 1.32, 3.05, 'trim');
      s.arch(x, 0.38, 1.12, 2.87, 'glass', 0.6);
      s.rect(x + 0.53, 2.6, 0.06, 0.62, 'trim');
      s.rect(x, 2.42, 1.12, 0.1, 'trim');
      for (const dx of [0, 0.57]) {
        s.rect(x + dx, 0.38, 0.55, 2.04, 'accent');
        s.louvres(x + dx + 0.07, 0.5, 0.41, 1.8, 0.12);
      }
      s.shade(x + 0.54, 0.38, 0.04, 2.04, 0.6);
      s.rect(x + 1.2, 0.3, 0.1, 2.3, 'trim', 1.05);
    }
  },

  deco(s) {
    s.weather(0.07);
    s.rect(0, 0, s.w, 0.5, 'wall', 1.05);
    s.rect(0, 3.3, s.w, 0.5, 'wall', 1.05);
    for (let i = 0; i < 2; i++) {
      const x = 0.5 + i * 2.3;
      s.rect(x, 0.9, 2.1, 1.9, 'glass', 0.6);
      s.frame(x, 0.9, 2.1, 1.9, 0.07, 'accent');
      for (let j = 1; j < 4; j++) s.rect(x + j * 0.52, 0.9, 0.05, 1.9, 'accent');
      s.rect(x, 2.15, 2.1, 0.05, 'accent');
    }
    s.rect(0.3, 2.85, 4.8, 0.14, 'trim');
    s.drop(0.3, 2.85, 4.8, 0.4, 0.5);
    s.rect(0, 0.5, s.w, 0.08, 'trim');
  },

  shopfront(s) {
    s.shade(0, 0, s.w, s.h, 0.12);
    s.rect(0.35, 0.1, 4.7, 2.75, 'accent', 0.75);
    s.rect(0.45, 0.55, 1.35, 2.1, 'glass', 0.7);
    s.rect(3.6, 0.55, 1.35, 2.1, 'glass', 0.7);
    s.rect(1.95, 0.1, 1.5, 2.1, 'accent', 0.6);
    s.rect(2.67, 0.1, 0.05, 2.1, 'accent', 0.25);
    s.louvres(2.02, 0.3, 0.6, 1.7, 0.14);
    s.louvres(2.78, 0.3, 0.6, 1.7, 0.14);
    s.rect(1.95, 2.3, 1.5, 0.4, 'glass', 0.6);
    s.rect(0.35, 2.95, 4.7, 0.5, 'trim', 0.95);
    s.rect(1.3, 3.08, 2.8, 0.24, 'accent', 0.8);
    s.drop(0, s.h, s.w, 0.8, 0.45);
  },

  lobby(s) {
    s.rect(0, 0, s.w, s.h, 'glass', 0.75);
    for (let i = 0; i < 4; i++) s.rect(i * 2, 0, 0.06, s.h, 'trim', 0.5);
    s.rect(0, 2.9, s.w, 0.08, 'trim', 0.5);
    s.rect(0, 0, s.w, 0.16, 'trim', 0.4);
    s.rect(0, 0, 0.9, s.h, 'wall', 0.95);
    s.shade(0.9, 0, 0.35, s.h, 0.35);
    s.rect(0, 5.3, s.w, 0.7, 'wall', 0.95);
    s.drop(0, 5.3, s.w, 1.3, 0.55);
  },

  mall(s) {
    s.weather(0.05);
    s.rect(0.4, 0.2, 7.2, 3.9, 'glass', 0.85);
    for (let i = 1; i < 4; i++) s.rect(0.4 + i * 1.8, 0.2, 0.06, 3.9, 'trim', 0.6);
    s.drop(0.4, 4.1, 7.2, 0.6, 0.5);
    s.shade(8, 0, 0.05, s.h, 0.3);
    s.shade(10, 0, 0.05, s.h, 0.3);
    // Two lit poster cases on a tiled pier.
    for (let v = 0.45; v < 4.5; v += 0.45) s.shade(8, v, 4, 0.025, 0.16);
    for (const [i, x] of [8.35, 10.15].entries()) {
      s.rect(x - 0.08, 0.72, 1.66, 3.16, 'trim', 0.3);
      // The posters themselves are put in one by one, see banners.ts.
      s.rect(x, 0.8, 1.5, 3, 'accent', i ? 0.8 : 1);
    }
    s.rect(0, 4.7, s.w, 0.8, 'trim', 0.95);
    s.shade(0, 4.64, s.w, 0.06, 0.35);
  },

  carpark(s) {
    s.weather(0.1);
    for (let f = 0; f < 2; f++) {
      s.rect(0, f * 3 + 1.1, s.w, 1.45, 'wall', 0.18);
      s.drop(0, f * 3 + 2.55, s.w, 0.5, 0.7);
      for (let i = 0; i < 2; i++) s.rect(i * 4, f * 3, 0.45, 3, 'wall', 0.95);
    }
  },

  colonial(s) {
    s.weather(0.06);
    s.rect(0, 4.55, s.w, 0.45, 'wall', 1.14);
    s.drop(0, 4.55, s.w, 0.4, 0.4);
    s.rect(0, 0, s.w, 0.3, 'wall', 1.1);
    for (let i = 0; i < 2; i++) {
      const x = i * 4.2;
      s.rect(x, 0.3, 0.75, 4.25, 'wall', 1.12);
      s.shade(x + 0.75, 0.3, 0.14, 4.25, 0.3);
      s.rect(x + 1.35, 0.75, 2.2, 3.2, 'wall', 1.12);
      s.rect(x + 1.6, 0.95, 1.7, 2.8, 'glass', 0.6);
      s.drop(x + 1.6, 3.75, 1.7, 0.5, 0.6);
      s.rect(x + 2.41, 0.95, 0.08, 2.8, 'trim', 0.85);
      s.rect(x + 1.6, 2.8, 1.7, 0.08, 'trim', 0.85);
      s.rect(x + 1.2, 3.95, 2.5, 0.2, 'wall', 1.18);
      s.rect(x + 1.2, 0.6, 2.5, 0.16, 'wall', 1.18);
    }
  },

  arcade(s) {
    s.weather(0.05);
    s.rect(0, 4.8, s.w, 0.4, 'wall', 1.14);
    s.arch(0.6, 0.35, 3, 4.1, 'wall', 1.16);
    s.arch(0.8, 0.35, 2.6, 3.85, 'wall', 0.34);
    s.rect(1.4, 0.35, 1.4, 2.6, 'glass', 0.45);
    s.drop(0.8, 4.2, 2.6, 1.6, 0.5);
    s.rect(0.8, 0.35, 2.6, 0.8, 'wall', 0.9);
    for (let i = 0; i < 8; i++) s.rect(0.9 + i * 0.32, 0.4, 0.14, 0.65, 'wall', 0.35);
  },

  police(s) {
    s.weather(0.05);
    s.rect(0, 4.1, s.w, 0.3, 'trim', 1.05);
    s.drop(0, 4.1, s.w, 0.3, 0.35);
    for (let i = 0; i < 2; i++) {
      const x = i * 3.5 + 0.55;
      s.rect(x - 0.1, 0.8, 2.6, 2.6, 'trim', 0.95);
      s.rect(x + 0.62, 0.9, 1.16, 2.4, 'glass', 0.5);
      s.rect(x, 0.9, 0.58, 2.4, 'accent');
      s.rect(x + 1.82, 0.9, 0.58, 2.4, 'accent');
      s.louvres(x + 0.06, 1, 0.46, 2.2, 0.15);
      s.louvres(x + 1.88, 1, 0.46, 2.2, 0.15);
      s.rect(x + 1.17, 0.9, 0.06, 2.4, 'trim');
    }
  },

  church(s) {
    s.weather(0.05);
    s.rect(0, 0, 0.7, s.h, 'wall', 1.1);
    s.shade(0.7, 0, 0.16, s.h, 0.3);
    s.arch(1.7, 1.8, 2.2, 5.6, 'wall', 1.14);
    s.arch(1.95, 2, 1.7, 5.15, 'glass', 0.5);
    s.rect(2.76, 2, 0.08, 4.4, 'trim');
    for (let y = 3; y < 6.2; y += 0.8) s.rect(1.95, y, 1.7, 0.05, 'trim');
    s.rect(0, 8.5, s.w, 0.5, 'wall', 1.12);
    s.drop(0, 8.5, s.w, 0.5, 0.4);
  },

  tiles(s) {
    for (let r = 0; r < 8; r++) {
      const y = r * 0.3;
      for (let i = 0; i < 12; i++) {
        s.rect(i * 0.2, y, 0.2, 0.3, 'wall', 0.86 + s.random() * 0.28);
        s.shade(i * 0.2, y, 0.05, 0.3, 0.35);
        s.shade(i * 0.2 + 0.15, y, 0.05, 0.3, 0.12);
      }
      s.shade(0, y, s.w, 0.05, 0.4);
    }
  },

  roof(s) {
    s.weather(0.12, 120);
    for (let i = 0; i < 3; i++) {
      s.shade(i * 4, 0, 0.06, s.h, 0.2);
      s.shade(0, i * 4, s.w, 0.06, 0.2);
    }
  },

  brick(s) {
    s.rect(0, 0, s.w, s.h, 'wall', 0.72);
    for (let r = 0; r < 24; r++) {
      for (let i = -1; i < 10; i++) {
        s.rect(i * 0.24 + (r % 2) * 0.12 + 0.008, r * 0.1 + 0.008, 0.224, 0.084, 'wall', 0.92 + s.random() * 0.2);
      }
    }
  },

  planting(s) {
    // Dark gaps, then soft clumps, then leaves the size of a hand, lighter towards the front.
    s.rect(0, 0, s.w, s.h, 'accent', 0.3);
    for (let i = 0; i < 140; i++) s.blob(s.random() * s.w, s.random() * s.h, 0.1 + s.random() * 0.2, 'accent', 0.36 + s.random() * 0.2);
    const u = (Math.PI * 2) / s.w;
    const LEAVES = 9000;
    for (let i = 0; i < LEAVES; i++) {
      const [x, y] = [s.random() * s.w, s.random() * s.h];
      // Neighbours lean the same way and share a shade, so that plants can be told apart.
      const plant = Math.sin(x * u + Math.sin(y * u) * 1.4) + Math.sin(y * u * 2 + Math.sin(x * u) * 1.2);
      s.leaf(x, y, 0.06 + s.random() * 0.07, plant * 0.8 + (s.random() - 0.5) * 1.8, 'accent', 0.4 + (i / LEAVES) * 0.42 + plant * 0.07 + s.random() * 0.22);
    }
  },

  gold(s) {
    // Gilded and seamless, with slight clouding.
    s.weather(0.05, 20);
  },

  metal(s) {
    s.weather(0.05, 20);
    for (let i = 0; i < 10; i++) {
      s.shade(i * 0.3, 0, 0.05, s.h, 0.3);
      s.rect(i * 0.3 + 0.05, 0, 0.03, s.h, 'wall', 1.12);
    }
  },

  greenhouse(s) {
    s.rect(0, 0, s.w, s.h, 'glass', 1);
    for (let i = 0; i < 2; i++) {
      s.rect(i * 3, 0, 0.12, s.h, 'trim', 1.05);
      s.rect(0, i * 3, s.w, 0.08, 'trim', 0.95);
    }
  },

  columns(s) {
    // The gap between two giant columns: a deep porch with windows behind.
    s.rect(0, 0, s.w, s.h, 'wall', 0.45);
    s.rect(1.7, 0.6, 1.8, 3.4, 'glass', 0.45);
    s.rect(1.7, 5.3, 1.8, 2.8, 'glass', 0.45);
    s.rect(1.5, 4.2, 2.2, 0.6, 'wall', 0.6);
    s.drop(0, s.h, s.w, 2.5, 0.5);
  },

  // Deep concrete slats across the windows, against the sun.
  sunshade(s) {
    s.weather(0.07);
    for (let f = 0; f < 2; f++) {
      const y = f * 3.6;
      s.rect(0, y + 0.8, s.w, 2.5, 'glass', 0.5);
      for (let i = 0; i < 6; i++) s.rect(i * 1.5, y + 0.8, 0.06, 2.5, 'trim', 0.45);
      s.drop(0, y + 3.3, s.w, 1.3, 0.6);
      for (const up of [1.5, 2.1, 2.7]) {
        s.shade(0, y + up - 0.2, s.w, 0.2, 0.45);
        s.rect(0, y + up, s.w, 0.17, 'wall', 1.06);
      }
      for (let i = 0; i < 2; i++) {
        s.rect(i * 4.5, y, 0.38, 3.6, 'wall', 1.04);
        s.shade(i * 4.5 + 0.38, y + 0.8, 0.22, 2.5, 0.4);
      }
    }
  },

  // Flat cladding with windows that step from side to side. Between them are
  // sun screens in the second colour, over glass, and vents for the plant.
  panels(s) {
    s.weather(0.05);
    for (let f = 0; f < 2; f++) {
      const y = f * 3.6;
      s.shade(0, y, s.w, 0.05, 0.4);
      s.shade(0, y + 0.66, s.w, 0.025, 0.22);
      for (let i = 0; i < 6; i++) {
        const x = i * 1.8;
        s.shade(x, y, 0.035, 3.6, 0.3);
        const kind = (i * 2 + f * 3) % 6;
        if (kind === 4) {
          s.rect(x + 0.2, y + 0.9, 1.44, 2, 'wall', 0.42);
          for (let v = 0; v < 2; v += 0.16) s.rect(x + 0.2, y + 0.9 + v, 1.44, 0.09, 'wall', 0.85);
          s.frame(x + 0.16, y + 0.86, 1.52, 2.08, 0.05, 'wall', 1.1);
          continue;
        }
        s.rect(x + 0.04, y + 0.7, 1.76, 2.4, 'glass', 0.6);
        s.frame(x + 0.04, y + 0.7, 1.76, 2.4, 0.06, 'trim', 0.45);
        s.drop(x + 0.04, y + 3.1, 1.76, 0.4, 0.55);
        if (kind !== 1) continue;
        for (let k = 0; k < 9; k++) s.rect(x + 0.08 + k * 0.19, y + 0.4, 0.1, 3, 'accent', 0.8 + (k % 3) * 0.12);
        for (const up of [0.4, 3.3]) s.rect(x + 0.04, y + up, 1.76, 0.1, 'accent', 0.7);
      }
    }
  },

  // Close-set piers with tall windows between, as on older offices.
  slots(s) {
    s.weather(0.07);
    for (let i = 0; i < 4; i++) {
      const x = i * 1.8;
      s.rect(x + 0.7, 0, 1.1, s.h, 'glass', 0.55);
      for (let f = 0; f < 2; f++) {
        s.rect(x + 0.7, f * 3.6, 1.1, 1, 'accent', 0.7);
        s.drop(x + 0.7, f * 3.6 + 3.6, 1.1, 0.5, 0.45);
      }
      s.shade(x + 0.7, 0, 0.28, s.h, 0.45);
      s.rect(x, 0, 0.7, s.h, 'wall', 1.05);
      s.shade(x + 0.62, 0, 0.08, s.h, 0.2);
    }
  },

  // Slabs from the seventies: long parapets, dark windows set back, coolers on the ledge.
  strata(s) {
    s.weather(0.12, 110);
    for (let f = 0; f < 2; f++) {
      const y = f * 3.4;
      s.rect(0, y + 1.25, s.w, 1.95, 'wall', 0.5);
      for (let i = 0; i < 4; i++) {
        const x = i * 2.4;
        s.rect(x + 0.15, y + 1.25, 2.05, 1.55, 'glass', 0.55);
        s.frame(x + 0.15, y + 1.25, 2.05, 1.55, 0.05, 'trim', 0.65);
        s.rect(x + 1.15, y + 1.25, 0.05, 1.55, 'trim', 0.65);
        if ((i + f) % 3 === 0) {
          s.rect(x + 0.6, y + 1.05, 0.95, 0.65, 'trim', 0.85);
          s.rect(x + 0.7, y + 1.12, 0.5, 0.5, 'trim', 0.4);
        }
      }
      s.drop(0, y + 3.2, s.w, 0.9, 0.6);
      s.rect(0, y + 3.2, s.w, 0.2, 'wall', 1.1);
      s.rect(0, y, s.w, 0.32, 'accent', 0.95);
      s.shade(0, y + 1.17, s.w, 0.08, 0.25);
    }
  },

  // Offices and hotels with planting spilling over each floor.
  terrace(s) {
    s.weather(0.04);
    for (let f = 0; f < 2; f++) {
      const y = f * 3.6;
      s.rect(0, y + 0.75, s.w, 2.6, 'glass', 0.7);
      for (let i = 0; i < 4; i++) s.rect(i * 2.25, y + 0.75, 0.07, 2.6, 'trim', 0.5);
      s.drop(0, y + 3.35, s.w, 1, 0.55);
      s.rect(0, y + 3.35, s.w, 0.25, 'wall', 1.06);
      s.rect(0, y, s.w, 0.5, 'wall', 1.02);
      for (let i = 0; i < 130; i++) {
        const x = s.random() * s.w;
        const thick = 0.35 + 0.65 * Math.abs(Math.sin(x * 1.4 + f * 2));
        s.blob(x, y + 0.72 - s.random() * 0.5 * thick + 0.2 * thick, 0.07 + s.random() * 0.13, 'accent', 0.45 + s.random() * 0.6);
      }
    }
  },

  // Perforated metal over the windows, with creepers growing up it.
  climbers(s) {
    for (let f = 0; f < 2; f++) {
      s.rect(0, f * 3.6 + 0.7, s.w, 2.3, 'glass', 0.35);
      s.drop(0, f * 3.6 + 3, s.w, 0.8, 0.4);
    }
    for (let i = 0; i < 36; i++) s.rect(i * 0.2, 0, 0.11, s.h, 'wall', 0.85 + (i % 3) * 0.1);
    for (let i = 0; i < 4; i++) s.rect(i * 1.8, 0, 0.16, s.h, 'wall', 1.12);
    for (let i = 0; i < 700; i++) {
      const x = s.random() * s.w;
      const y = s.random() * s.h;
      if (Math.sin(x * 0.873 + 0.6) + Math.sin(y * 0.873 + 2) + s.random() * 0.8 > 0.75) s.blob(x, y, 0.09 + s.random() * 0.16, 'accent', 0.45 + s.random() * 0.6);
    }
  },

  // Six-sided sun shades, bolted over the glass.
  honeycomb(s) {
    s.rect(0, 0, s.w, s.h, 'glass', 0.8);
    for (let f = 0; f < 2; f++) s.rect(0, f * 4.5, s.w, 0.8, 'glass', 0.5);
    const r = 3;
    for (const [x, y] of [[0, 0], [s.w, 0], [s.w / 2, s.h / 2], [0, s.h], [s.w, s.h]] as const) s.hexagon(x, y, r, 0.34);
  },

  // Polished stone with a tall window in every bay.
  granite(s) {
    s.weather(0.05, 40);
    for (let f = 0; f < 2; f++) {
      const y = f * 4;
      s.shade(0, y, s.w, 0.05, 0.3);
      s.shade(0, y + 0.98, s.w, 0.03, 0.2);
      for (let i = 0; i < 4; i++) {
        const x = i * 1.5;
        s.shade(x, y, 0.03, 4, 0.28);
        s.rect(x + 0.24, y + 1, 1.05, 2.5, 'glass', 0.6);
        s.frame(x + 0.24, y + 1, 1.05, 2.5, 0.06, 'trim', 0.7);
        s.drop(x + 0.3, y + 3.44, 0.93, 0.5, 0.55);
      }
    }
  },

  // Pressed metal panels, each holding one wide window with round-looking corners.
  alloy(s) {
    for (let f = 0; f < 2; f++) {
      const y = f * 4;
      for (let i = 0; i < 4; i++) {
        const x = i * 1.5;
        s.rect(x, y, 1.5, 4, 'wall', 0.97 + ((i * 2 + f * 3) % 5) * 0.018);
        s.rect(x + 0.13, y + 1.05, 1.24, 1.95, 'wall', 0.72);
        s.rect(x + 0.19, y + 1.1, 1.12, 1.82, 'glass', 0.55);
        s.drop(x + 0.19, y + 2.92, 1.12, 0.4, 0.5);
        s.shade(x, y, 0.035, 4, 0.35);
      }
      s.shade(0, y, s.w, 0.06, 0.45);
      s.rect(0, y + 0.06, s.w, 0.05, 'wall', 1.12);
    }
  },

  // Tower glass with a metal band at every floor.
  spandrel(s) {
    s.rect(0, 0, s.w, s.h, 'glass', 0.95);
    for (let f = 0; f < 2; f++) {
      const y = f * 4;
      s.rect(0, y, s.w, 0.42, 'trim', 0.95);
      s.shade(0, y, s.w, 0.1, 0.35);
      s.rect(0, y + 0.42, s.w, 0.6, 'glass', 0.55);
      s.drop(0, y + 4, s.w, 0.35, 0.4);
    }
    for (let i = 0; i < 4; i++) s.rect(i * 1.5, 0, 0.06, s.h, 'trim', i % 2 ? 0.45 : 0.8);
  },

  // Smooth glass in big panes that never sit quite level, with hairline joints.
  sheer(s) {
    for (let f = 0; f < 2; f++) {
      for (let i = 0; i < 2; i++) {
        s.rect(i * 3, f * 4, 3, 4, 'glass', 0.9 + ((i + f * 3) % 3) * 0.05);
        s.rect(i * 3, f * 4, 3, 0.8, 'glass', 0.74 + ((i * 2 + f) % 3) * 0.04);
      }
      s.rect(0, f * 4, s.w, 0.05, 'trim', 0.4);
      s.rect(0, f * 4 + 0.8, s.w, 0.03, 'trim', 0.35);
    }
    for (let i = 0; i < 2; i++) s.rect(i * 3, 0, 0.05, s.h, 'trim', 0.4);
  },

  // Pale blades running the full height, so the floors hardly show.
  mullions(s) {
    s.rect(0, 0, s.w, s.h, 'glass', 0.85);
    for (let f = 0; f < 2; f++) s.rect(0, f * 4, s.w, 0.9, 'glass', 0.6);
    for (let i = 0; i < 4; i++) {
      s.shade(i * 1.5 + 0.3, 0, 0.3, s.h, 0.45);
      s.rect(i * 1.5, 0, 0.3, s.h, 'trim', 0.97);
      s.rect(i * 1.5 + 0.24, 0, 0.06, s.h, 'trim', 0.68);
    }
  },

  // Sunshades one above the other, two to a floor, with the glass in their shadow.
  shelves(s) {
    s.rect(0, 0, s.w, s.h, 'glass', 0.85);
    for (let f = 0; f < 2; f++) {
      const y = f * 4;
      s.rect(0, y, s.w, 0.95, 'glass', 0.55);
      for (const [at, tall] of [[0.9, 0.26], [2.95, 0.16]] as const) {
        s.drop(0, y + at, s.w, 0.75, 0.5);
        s.rect(0, y + at, s.w, tall, 'trim', 1);
      }
    }
    for (let i = 0; i < 3; i++) s.rect(i * 3, 0, 0.05, s.h, 'trim', 0.4);
  },

  // A deep concrete honeycomb: narrow windows between close uprights.
  louvred(s) {
    s.weather(0.08, 60);
    for (let f = 0; f < 2; f++) {
      const y = f * 4;
      for (let i = 0; i < 4; i++) {
        const x = i * 1.5;
        s.rect(x + 0.2, y + 0.62, 1.1, 2.9, 'wall', 0.45);
        s.rect(x + 0.34, y + 0.75, 0.96, 2.6, 'glass', 0.45);
        s.drop(x + 0.2, y + 3.52, 1.1, 1.1, 0.7);
        s.rect(x + 0.2, y + 0.5, 1.1, 0.14, 'wall', 1.15);
      }
      s.shade(0, y + 3.95, s.w, 0.05, 0.3);
    }
  },

  // A tall lobby at the foot of a tower: stone, lamps and lifts behind clear glass.
  foyer(s) {
    // Lit from inside, so the glass in front hardly mirrors.
    const clear = 0.3;
    s.behind(0, 0, s.w, s.h, 'wall', 0.7, clear);
    // The far wall, washed with light from above.
    for (let i = 0; i < 12; i++) s.behind(0, 3.2 + i * 0.4, s.w, 0.41, 'wall', 0.68 + i * 0.03, clear);
    for (let i = 0; i < 6; i++) s.shade(i * 2 + 1, 0.3, 0.04, 7.9, 0.2);
    // Three lifts with steel doors and a lamp over each.
    for (const x of [1.3, 3.3, 5.3]) {
      s.behind(x - 0.12, 0.25, 1.49, 2.75, 'accent', 0.8, clear);
      s.behind(x, 0.25, 1.25, 2.6, 'trim', 0.86, 0.25);
      s.behind(x + 0.61, 0.25, 0.03, 2.6, 'trim', 0.35, clear);
      s.behind(x + 0.35, 3.08, 0.55, 0.16, 'trim', 1.27, 0);
    }
    // A long desk with a pale top, someone's screens, and a picture on timber behind it.
    s.behind(7.2, 1.35, 4, 4.95, 'accent', 1.15, clear);
    for (let i = 1; i < 8; i++) s.shade(7.2 + i * 0.5, 1.35, 0.03, 4.95, 0.3);
    s.behind(8, 3.4, 2.4, 2, 'trim', 1.15, clear);
    s.behind(8.2, 3.6, 1.1, 1.6, 'wall', 0.75, clear);
    s.behind(9.4, 4.2, 0.8, 1, 'accent', 1.27, clear);
    s.behind(7.6, 0.25, 3.3, 1.05, 'accent', 0.85, clear);
    s.behind(7.5, 1.25, 3.5, 0.12, 'trim', 1.27, clear);
    s.behind(8.2, 1.37, 0.5, 0.34, 'trim', 0.3, clear);
    s.behind(9.7, 1.37, 0.5, 0.34, 'trim', 0.3, clear);
    // Ceiling lamps, and the shine of the floor.
    s.behind(0, 8.05, s.w, 0.95, 'wall', 0.55, clear);
    for (let i = 0; i < 8; i++) s.behind(i * 1.5 + 0.55, 8.12, 0.5, 0.2, 'trim', 1.27, 0);
    s.behind(0, 0, s.w, 0.25, 'wall', 0.5, 0.35);
    for (let i = 0; i < 6; i++) s.rect(i * 2, 0, 0.09, s.h, 'trim', 0.4);
    s.rect(0, 2.95, s.w, 0.08, 'trim', 0.4);
  },

  // One flat in three bays: its door and gate, then the louvred windows on the corridor.
  'hdb-corridor'(s) {
    s.weather(0.06);
    s.rect(0, 0, s.w, 0.9, 'wall', 0.93);
    for (let i = 0; i < 3; i++) {
      const x = i * 3.5;
      if (i !== 1) {
        s.rect(x + 0.3, 0, 1.1, 2.15, 'trim', 0.8);
        s.rect(x + 0.38, 0, 0.94, 2.07, 'accent', 0.62);
        for (let j = 0; j < 7; j++) s.rect(x + 0.42 + j * 0.13, 0.05, 0.03, 1.95, 'trim', 0.55);
        for (const y of [0.55, 1.05, 1.55]) s.rect(x + 0.38, y, 0.94, 0.05, 'trim', 0.55);
      }
      const from = i === 1 ? x + 0.4 : x + 1.75;
      const wide = i === 1 ? 2.6 : 1.45;
      s.rect(from, 1.02, wide, 1.15, 'glass', 0.6);
      for (let y = 1.02; y < 2.12; y += 0.14) s.rect(from, y, wide, 0.035, 'trim', 0.7);
      s.frame(from, 1.02, wide, 1.15, 0.06, 'trim', 0.85);
    }
    // The floor above keeps the light off the top of the wall.
    s.drop(0, s.h, s.w, 1.5, 0.5);
  },

  // The side with the views: a living room, a bedroom, then a kitchen with its pipes and pole holders.
  'hdb-windows'(s) {
    s.weather(0.07);
    for (let f = 0; f < 2; f++) {
      const y = f * 2.8;
      s.shade(0, y, s.w, 0.04, 0.3);
      for (const [x, w, low, tall, panes] of [[0.45, 2.7, 0.75, 1.5, 4], [4.2, 2, 0.95, 1.3, 3], [7.9, 1.7, 1.05, 1.15, 3]] as const) {
        s.rect(x - 0.12, y + low + tall + 0.05, w + 0.24, 0.12, 'wall', 1.12);
        s.rect(x, y + low, w, tall, 'glass', 0.72);
        s.frame(x, y + low, w, tall, 0.06, 'trim', 0.8);
        for (let i = 1; i < panes; i++) s.rect(x + (i * w) / panes - 0.03, y + low, 0.06, tall, 'trim', 0.8);
        s.rect(x, y + low + tall * 0.68, w, 0.04, 'trim', 0.75);
        s.drop(x, y + low + tall, w, 0.4, 0.55);
        s.rect(x - 0.08, y + low - 0.1, w + 0.16, 0.1, 'wall', 1.1);
        s.shade(x, y + low - 0.45, w, 0.35, 0.1);
      }
      for (let i = 0; i < 4; i++) s.rect(8 + i * 0.45, y + 0.62, 0.1, 0.1, 'accent', 0.5);
    }
    for (const x of [7.25, 7.5]) {
      s.shade(x + 0.1, 0, 0.07, s.h, 0.3);
      s.rect(x, 0, 0.11, s.h, 'trim', 0.85);
    }
  },

  'lift-lobby'(s) {
    s.rect(0, 0, s.w, 1.3, 'accent', 0.85);
    for (let x = 0; x < s.w; x += 0.3) s.shade(x, 0, 0.015, 1.3, 0.3);
    for (let y = 0; y < 1.3; y += 0.3) s.shade(0, y, s.w, 0.015, 0.3);
    for (const x of [0.75, 3.75]) {
      s.rect(x - 0.12, 0, 1.44, 2.25, 'trim', 0.55);
      s.rect(x, 0, 1.2, 2.13, 'trim', 0.8);
      s.rect(x + 0.59, 0, 0.025, 2.13, 'trim', 0.3);
      s.rect(x + 0.14, 1, 0.3, 0.8, 'glass', 0.5);
      s.rect(x + 0.76, 1, 0.3, 0.8, 'glass', 0.5);
      s.rect(x + 0.35, 2.32, 0.5, 0.18, 'glass', 0.3);
      s.rect(x + 1.5, 1, 0.16, 0.34, 'trim', 0.65);
    }
    s.drop(0, s.h, s.w, 0.6, 0.3);
  },

  letterboxes(s) {
    s.rect(0, 0, s.w, s.h, 'trim', 0.55);
    for (let i = 0; i < 8; i++) {
      for (let j = 0; j < 6; j++) {
        s.rect(i * 0.3 + 0.012, j * 0.2 + 0.012, 0.276, 0.176, 'trim', 0.82 + s.random() * 0.12);
        s.rect(i * 0.3 + 0.06, j * 0.2 + 0.12, 0.18, 0.025, 'trim', 0.2);
        s.rect(i * 0.3 + 0.13, j * 0.2 + 0.045, 0.035, 0.035, 'trim', 0.3);
      }
    }
  },

  glyphs(s) {
    [...GLYPHS.letters].forEach((letter, i) => {
      s.text(letter, (i % GLYPHS.across) + 0.12, Math.floor(i / GLYPHS.across) + 0.06, 0.76, 0.92, 'accent', "'Arial Narrow', Arial, Helvetica, sans-serif");
    });
  },

  // Newer flats: windows down to a low sill, a coloured panel beside them and a ledge for the air-conditioner.
  'hdb-modern'(s) {
    s.weather(0.05);
    for (let f = 0; f < 2; f++) {
      const y = f * 2.8;
      s.rect(0, y, s.w, 0.16, 'wall', 1.1);
      s.shade(0, y - 0.03, s.w, 0.04, 0.35);
      for (const [x, w, low, tall, panes] of [[0.35, 2.9, 0.32, 2.1, 3], [4.1, 2.2, 0.62, 1.8, 3], [8.1, 1.5, 1.05, 1.35, 2]] as const) {
        s.rect(x, y + low, w, tall, 'glass', 0.74);
        // Rails in front of the low windows.
        if (low < 0.6) for (let i = 0; i <= 14; i++) s.rect(x + (i * w) / 14, y + low, 0.025, 0.75, 'trim', 0.6);
        s.rect(x, y + low + (low < 0.6 ? 0.75 : tall * 0.3), w, 0.045, 'trim', 0.7);
        s.frame(x, y + low, w, tall, 0.05, 'trim', 0.62);
        for (let i = 1; i < panes; i++) s.rect(x + (i * w) / panes - 0.025, y + low, 0.05, tall, 'trim', 0.62);
        s.drop(x, y + low + tall, w, 0.35, 0.5);
      }
      s.rect(6.45, y + 0.3, 0.75, 2.2, 'accent', 0.95);
      s.shade(7.18, y + 0.3, 0.05, 2.2, 0.3);
      s.rect(3.4, y + 0.3, 0.35, 2.2, 'accent', 0.95);
      for (let i = 0; i < 4; i++) s.rect(9.85, y + 0.55 + i * 0.42, 0.7, 0.2, 'trim', 0.55);
    }
  },

  // Cement in big squares, worn paler where people walk, with a drain cover here and there.
  'void-floor'(s) {
    s.weather(0.1, 130);
    for (let i = 0; i < 60; i++) s.blob(s.random() * s.w, s.random() * s.h, 0.1 + s.random() * 0.5, 'wall', 0.95 + s.random() * 0.09);
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 4; j++) s.shade(i * 1.5, j * 1.5, 1.5, 1.5, s.random() * 0.06);
      s.shade(i * 1.5, 0, 0.03, s.h, 0.3);
      s.shade(0, i * 1.5, s.w, 0.03, 0.3);
    }
    for (let i = 0; i < 9; i++) s.blob(s.random() * s.w, s.random() * s.h, 0.03 + s.random() * 0.07, 'wall', 0.72);
    s.rect(3.35, 1.85, 0.5, 0.5, 'wall', 0.7);
    for (let i = 0; i < 5; i++) s.rect(3.39 + i * 0.09, 1.9, 0.045, 0.4, 'wall', 0.4);
  },

  // A wall the residents painted: their blocks, trees, a sun and kites.
  mural(s) {
    s.rect(0, 0, s.w, s.h, 'trim', 1.05);
    s.blob(6.6, 1.95, 0.34, 'accent', 1.1);
    for (let i = 0; i < 9; i++) {
      const [x, tall] = [0.15 + i * 0.86, 0.9 + s.random() * 1.1];
      const paint = i % 3 === 0 ? 'accent' : 'wall';
      const light = 0.62 + s.random() * 0.5;
      s.rect(x, 0.35, 0.68, tall, paint, light);
      for (let y = 0.5; y < tall + 0.2; y += 0.2) for (let k = 0; k < 3; k++) s.rect(x + 0.1 + k * 0.19, y, 0.11, 0.1, 'trim', 1.15);
    }
    for (let i = 0; i < 11; i++) {
      const x = i * 0.74 + s.random() * 0.3;
      s.rect(x - 0.03, 0.2, 0.06, 0.5, 'accent', 0.4);
      s.blob(x, 0.82, 0.24 + s.random() * 0.12, i % 2 ? 'accent' : 'wall', 0.45 + s.random() * 0.25);
    }
    s.rect(0, 0, s.w, 0.32, 'accent', 0.7);
    for (const [x, y] of [[1.9, 2.25], [4.4, 2.3], [5.1, 2.05]] as const) {
      s.rect(x, y, 0.16, 0.16, 'accent', 0.9);
      s.rect(x + 0.07, y - 0.3, 0.015, 0.3, 'accent', 0.5);
    }
  },

  // Two glass-fronted boards with notices pinned in them.
  notices(s) {
    s.rect(0, 0, s.w, s.h, 'trim', 0.55);
    for (const x of [0.05, 1.23]) {
      s.rect(x, 0.05, 1.12, 1.1, 'accent', 0.55);
      for (let i = 0; i < 4; i++) {
        for (let j = 0; j < 2; j++) {
          if (s.random() < 0.18) continue;
          const [px, py] = [x + 0.06 + i * 0.265 + s.random() * 0.02, 0.12 + j * 0.51 + s.random() * 0.04];
          s.rect(px, py, 0.22, 0.4, 'trim', 1.05 + s.random() * 0.15);
          s.rect(px + 0.02, py + 0.27, 0.18, 0.1, s.random() < 0.5 ? 'accent' : 'wall', 0.7 + s.random() * 0.5);
          for (let k = 0; k < 5; k++) s.rect(px + 0.02, py + 0.04 + k * 0.042, 0.1 + s.random() * 0.08, 0.014, 'trim', 0.5);
        }
      }
    }
  },

  // Concrete vent blocks over the stairs and corridors, with windows between, as on blocks from the sixties.
  breeze(s) {
    s.weather(0.13, 110);
    for (let f = 0; f < 2; f++) {
      const y = f * 3.6;
      for (const x of [0, 3.6]) {
        s.rect(x + 0.2, y + 0.55, 1.6, 2.7, 'wall', 0.28);
        for (let i = 0; i <= 4; i++) s.rect(x + 0.17 + i * 0.4, y + 0.55, 0.06, 2.7, 'wall', 1.05);
        for (let j = 0; j <= 6; j++) s.rect(x + 0.17, y + 0.52 + j * 0.45, 1.66, 0.06, 'wall', 1.05);
        for (let i = 0; i < 4; i++) for (let j = 0; j < 6; j++) s.blob(x + 0.4 + i * 0.4, y + 0.77 + j * 0.45, 0.085, 'wall', 0.98);
        s.drop(x + 0.2, y + 3.25, 1.6, 0.4, 0.4);
        s.rect(x + 2.05, y + 1.1, 1.35, 1.7, 'glass', 0.55);
        s.frame(x + 2.05, y + 1.1, 1.35, 1.7, 0.06, 'trim', 0.7);
        s.rect(x + 2.69, y + 1.1, 0.06, 1.7, 'trim', 0.7);
        s.rect(x + 1.95, y + 2.86, 1.55, 0.12, 'wall', 1.14);
        s.drop(x + 1.95, y + 2.86, 1.55, 0.55, 0.45);
        s.rect(x + 1.98, y + 1, 1.49, 0.1, 'wall', 1.12);
        s.rect(x + 2.05, y + 0.4, 1.35, 0.6, 'accent', 0.85);
      }
      s.rect(0, y + 3.42, s.w, 0.18, 'wall', 1.12);
      s.drop(0, y + 3.42, s.w, 0.3, 0.35);
    }
  },

  // Upright metal blades in front of the glass, closer together in some places than in others.
  blades(s) {
    for (let f = 0; f < 2; f++) {
      const y = f * 3.6;
      s.rect(0, y + 0.5, s.w, 3.1, 'glass', 0.6);
      s.rect(0, y, s.w, 0.5, 'wall', 0.5);
      s.drop(0, y + 3.6, s.w, 0.7, 0.4);
    }
    for (let x = 0.1, i = 0; x < s.w - 0.05; i++) {
      const wave = 0.5 + 0.5 * Math.sin((x / s.w) * Math.PI * 2);
      s.shade(x + 0.13, 0, 0.12, s.h, 0.4);
      s.rect(x, 0, 0.14, s.h, i % 7 === 3 ? 'accent' : 'wall', 0.88 + (i % 4) * 0.08);
      s.rect(x, 0, 0.035, s.h, 'wall', 1.2);
      x += 0.24 + 0.36 * wave;
    }
    for (const y of [1.7, 5.3]) {
      s.shade(0, y - 0.1, s.w, 0.1, 0.3);
      s.rect(0, y, s.w, 0.09, 'wall', 0.75);
    }
  },

  // A planted wall, with bays of windows let into it.
  hanging(s) {
    s.rect(0, 0, s.w, s.h, 'accent', 0.5);
    for (let i = 0; i < 2600; i++) {
      const x = s.random() * s.w;
      const y = s.random() * s.h;
      // Drifts of different plants.
      const drift = Math.sin(x * 1.163 + 1) * Math.sin(y * 0.873 * 2 + 0.6) + Math.sin(x * 0.582 * 4 + y * 0.873);
      s.blob(x, y, 0.05 + s.random() * 0.13, 'accent', 0.68 + drift * 0.18 + (s.random() - 0.35) * 0.45);
    }
    for (let f = 0; f < 2; f++) {
      const x = f ? 6 : 0.9;
      const y = f * 3.6 + 0.6;
      s.shade(x - 0.2, y - 0.25, 4, 0.12, 0.5);
      s.rect(x - 0.13, y - 0.13, 3.86, 2.86, 'wall', 1.08);
      s.rect(x, y, 3.6, 2.6, 'glass', 0.65);
      for (let i = 1; i < 3; i++) s.rect(x + i * 1.2 - 0.03, y, 0.06, 2.6, 'trim', 0.45);
      s.drop(x, y + 2.6, 3.6, 0.7, 0.55);
    }
  },

  // A shopping centre from the seventies: small glazed tiles, in lighter and darker stripes, and long windows.
  mosaic(s) {
    for (let i = 0; i < 48; i++) for (let j = 0; j < 36; j++) s.rect(i * 0.2, j * 0.2, 0.19, 0.19, 'wall', 0.93 + s.random() * 0.14);
    for (let f = 0; f < 2; f++) {
      const y = f * 3.6;
      s.rect(0, y + 1.2, s.w, 1.5, 'glass', 0.5);
      for (let i = 0; i < 8; i++) s.rect(i * 1.2, y + 1.2, 0.06, 1.5, 'trim', 0.65);
      s.rect(0, y + 2.25, s.w, 0.05, 'trim', 0.65);
      s.drop(0, y + 2.7, s.w, 0.7, 0.55);
      for (let i = 0; i < 48; i++) for (let j = 0; j < 3; j++) s.rect(i * 0.2, y + 0.2 + j * 0.2, 0.19, 0.19, 'accent', 0.72 + j * 0.1 + s.random() * 0.12);
      s.rect(0, y + 2.7, s.w, 0.12, 'trim', 0.95);
      s.rect(0, y + 1.08, s.w, 0.12, 'trim', 0.95);
    }
    for (const x of [0, 4.8]) {
      s.rect(x, 0, 0.8, s.h, 'wall');
      for (let i = 0; i < 4; i++) for (let j = 0; j < 36; j++) s.rect(x + i * 0.2, j * 0.2, 0.19, 0.19, i === 1 || i === 2 ? 'accent' : 'wall', 0.85 + s.random() * 0.14);
      s.shade(x + 0.8, 0, 0.14, s.h, 0.35);
    }
    s.weather(0.12, 90);
  },

  posters(s) {
    s.posters(0);
  },

  'more-posters'(s) {
    s.posters(POSTERS.across * POSTERS.up);
  },

  dishes(s) {
    DISHES.names.forEach((name, i) => s.dish((i % DISHES.across) * 2, Math.floor(i / DISHES.across) * 2, 2, name));
  },

  signs(s) {
    const w = s.w / SIGNS.across;
    const h = s.h / SIGNS.up;
    SIGNS.names.forEach((name, i) => {
      const x = (i % SIGNS.across) * w;
      const y = Math.floor(i / SIGNS.across) * h;
      s.frame(x + 0.03, y + 0.05, w - 0.06, h - 0.1, 0.012, 'trim', 0.9);
      s.text(name, x + 0.09, y + 0.13, w - 0.18, h - 0.28);
    });
  },
};

/** Bars narrower than this, in metres, stand in the opening with the glass. Anything wider is wall. */
const BAR = 0.16;

/** Marks window openings, glass and bars together, in the alpha channel. material.ts sets them back into the wall. `wide` and `tall` are the widest bar as a share of the pattern. */
function markOpenings(pixels: Uint8Array, wide: number, tall: number): void {
  let any = false;
  for (let i = 0; i < pixels.length; i += 4) {
    const glass = pixels[i + 1]! > 127;
    pixels[i + 3] = glass ? 255 : 0;
    any ||= glass;
  }
  if (!any) return;
  // Fill short gaps between glass along every row, then along every column. Both go through the
  // picture row by row, because jumping from row to row takes several times as long.
  const last = new Int32Array(SIZE);
  const fill = (step: number, longest: number, column: boolean): void => {
    if (longest < 2) return;
    last.fill(-2 * SIZE); // too far off for any bar
    for (let y = 0, i = 3; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++, i += 4) {
        if (!pixels[i]) continue;
        const [line, k] = column ? [x, y] : [y, x];
        const gap = k - last[line]!;
        if (gap > 1 && gap <= longest) for (let g = 1; g < gap; g++) pixels[i - g * step] = 255;
        last[line] = k;
      }
    }
  };
  fill(4, wide * SIZE, false);
  fill(4 * SIZE, tall * SIZE, true);
}

/** Smooth random hills between 0 and 1 that repeat after `cells` in both directions. */
function hills(cells: number, seed: number): Float32Array {
  const random = randoms(seed);
  const knots = Float32Array.from({ length: cells * cells }, random);
  const at = new Int32Array(SIZE);
  const next = new Int32Array(SIZE);
  const part = new Float32Array(SIZE);
  for (let i = 0; i < SIZE; i++) {
    const p = (i * cells) / SIZE;
    at[i] = Math.floor(p);
    next[i] = (at[i]! + 1) % cells;
    const f = p - at[i]!;
    part[i] = f * f * (3 - 2 * f);
  }
  const out = new Float32Array(SIZE * SIZE);
  for (let y = 0, i = 0; y < SIZE; y++) {
    const [low, high, v] = [at[y]! * cells, next[y]! * cells, part[y]!];
    for (let x = 0; x < SIZE; x++, i++) {
      const [l, r, u] = [at[x]!, next[x]!, part[x]!];
      const a = knots[low + l]! + (knots[low + r]! - knots[low + l]!) * u;
      const b = knots[high + l]! + (knots[high + r]! - knots[high + l]!) * u;
      out[i] = a + (b - a) * v;
    }
  }
  return out;
}

/**
 * What painted plaster looks like up close, as numbers for material.ts: the slope of its bumps across (red)
 * and up (green), stains (blue) and hairline cracks (alpha). 128 is level in red and green.
 */
function drawPlaster(pixels: Uint8Array): void {
  const layers = [[4, 0.4], [9, 0.28], [21, 0.18], [64, 0.09], [170, 0.05]] as const;
  const stain = new Float32Array(SIZE * SIZE);
  const bump = new Float32Array(SIZE * SIZE);
  layers.forEach(([cells, share], n) => {
    const h = hills(cells, 900 + n);
    // Bumps are mostly small: trowel marks and grit.
    const rise = [0.5, 0.4, 0.3, 0.16, 0.1][n]!;
    for (let i = 0; i < h.length; i++) {
      stain[i]! += h[i]! * share;
      bump[i]! += h[i]! * rise;
    }
  });
  const [bend, bend2, where] = [hills(5, 950), hills(17, 951), hills(7, 952)];
  for (let y = 0, i = 0; y < SIZE; y++) {
    const above = ((y + 1) % SIZE) * SIZE;
    for (let x = 0; x < SIZE; x++, i++) {
      const across = bump[y * SIZE + ((x + 1) % SIZE)]! - bump[i]!;
      const up = bump[above + x]! - bump[i]!;
      // A crack runs where a bent field of hills passes its middle height.
      const line = Math.abs(bend[i]! * 0.8 + bend2[i]! * 0.2 - 0.5);
      const crack = Math.max(0, 1 - line / 0.0035) * Math.min(1, Math.max(0, (where[i]! - 0.45) * 6));
      pixels[i * 4] = Math.min(255, Math.max(0, 128 + across * 1500));
      pixels[i * 4 + 1] = Math.min(255, Math.max(0, 128 + up * 1500));
      pixels[i * 4 + 2] = Math.min(255, Math.max(0, (stain[i]! - 0.5) * 420 + 128));
      pixels[i * 4 + 3] = crack * 255;
    }
  }
}

/** All but the plaster, which comes last. It is no pattern, but what any painted wall looks like close by. */
const PATTERNS = FACADES.length - 1;
/** How many sizes of them are packed for phones: enough to stand right in front of. */
const PACKED = 2;
export interface Paintings {
  /** One after another, or for phones the larger sizes packed and the rest as it is: see workshop/astc.ts. */
  patterns: Uint8Array<ArrayBuffer> | Packed;
  plaster: Uint8Array<ArrayBuffer>;
}

/** Runs in a worker, see src/workshop/. `small` packs the patterns. */
export function paintFacades(small = false): Paintings {
  const plaster = new Uint8Array(SIZE * SIZE * 4);
  drawPlaster(plaster);
  if (small) {
    const packer = new Packer(SIZE, PATTERNS, PACKED);
    paintPatterns((pixels) => packer.add(pixels));
    return { plaster, patterns: packer.done() };
  }
  const patterns = new Uint8Array(SIZE * SIZE * 4 * PATTERNS);
  paintPatterns((pixels, layer) => patterns.set(pixels, layer * pixels.length));
  return { plaster, patterns };
}

/** Hands over each pattern in the same piece of memory. */
function paintPatterns(take: (pixels: Uint8Array<ArrayBuffer>, layer: number) => void): void {
  const context = canvasFor(SIZE, SIZE);
  const data = new Uint8Array(SIZE * SIZE * 4);
  FACADES.slice(0, PATTERNS).forEach((f, layer) => {
    const { name } = f;
    if (name === 'plaster') throw new Error('The plaster has to be the last of the facades');
    DRAW[name](new Sheet(context, name, layer));
    const pixels = context.getImageData(0, 0, SIZE, SIZE).data;
    // Canvas rows run down and texture rows run up.
    for (let row = 0; row < SIZE; row++) {
      const from = (SIZE - 1 - row) * SIZE * 4;
      data.set(pixels.subarray(from, from + SIZE * 4), row * SIZE * 4);
    }
    // The bars of a glass wall stand in front of it, so there every bar counts as wall.
    markOpenings(data, 'tinted' in f ? 0 : BAR / f.width, 'tinted' in f ? 0 : BAR / f.height);
    take(data, layer);
  });
}

/** What the material reads. Until `fillPictures` they have nothing in them and must not be drawn. */
export interface Pictures {
  facades: { value: Texture };
  /** Only where `facades` is packed: the smaller sizes. */
  farFacades: { value: Texture };
  plaster: { value: Texture };
}
export const emptyPictures = (): Pictures => ({ facades: { value: new DataArrayTexture() }, farFacades: { value: new DataArrayTexture() }, plaster: { value: new DataTexture() } });

/** True if they are packed. */
export function fillPictures(pictures: Pictures, { patterns, plaster }: Paintings, anisotropy: number): boolean {
  const finish = (texture: Texture): Texture => {
    Object.assign(texture, { wrapS: RepeatWrapping, wrapT: RepeatWrapping, magFilter: LinearFilter, minFilter: LinearMipmapLinearFilter, anisotropy, needsUpdate: true });
    freePicture(texture);
    return texture;
  };
  const whole = <T extends Texture>(texture: T): T => Object.assign(texture, { generateMipmaps: true });
  pictures.plaster.value = finish(whole(new DataTexture(plaster, SIZE, SIZE, RGBAFormat, UnsignedByteType)));
  const layered = (pixels: Uint8Array<ArrayBuffer>, size: number): Texture => finish(whole(new DataArrayTexture(pixels, size, size, PATTERNS)));
  if (patterns instanceof Uint8Array) {
    pictures.facades.value = layered(patterns, SIZE);
    return false;
  }
  const { levels, rest } = patterns;
  pictures.facades.value = finish(new CompressedArrayTexture(levels as unknown as CompressedArrayTexture['mipmaps'] & object, SIZE, SIZE, PATTERNS, RGBA_ASTC_4x4_Format));
  pictures.farFacades.value = layered(rest, SIZE >> PACKED);
  return true;
}
