/** Lines, arrows, words and crossings, painted at the widths and gaps LTA gives for each kind. */
import { ARROWS, GIVE_WAY, word, type Glyph } from './glyphs.ts';
import type { Tracks } from './lanes.ts';
import { Path, randomFrom } from './line.ts';
import { GROUND, type Point, type Roads } from './road.ts';
import type { RoadLine } from './kerb-paint.ts';
import type { Sheet } from './sheet.ts';
import type { Crossing, PaintedLine, PaintedMark, Survey } from './survey.ts';

const linear = (hex: string): [number, number, number] =>
  [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];

const WHITE = linear('#d6d3ca');
const YELLOW = linear('#d0a84e');
const RED = linear('#8a4238');
/** Red asphalt before the departure halls of Changi Airport. */
const COAT = linear('#8f5048');
const COATED = new Set(['T2 Departure Drive', 'T3 Departure Drive', 'T4 Departure Drive']);
const LAND = 3;
const RAISED = 3;
type Colour = typeof WHITE;

interface Stroke {
  colour: Colour;
  width: number;
  /** Metres painted, then metres left out. Solid without it. */
  dash?: [number, number];
  /** Metres to the right of the surveyed line. */
  offset?: number;
  /** Length and height of each leg of a zigzag. */
  zigzag?: [number, number];
}

const one = (colour: Colour, width: number, dash?: [number, number]): Stroke[] => [{ colour, width, dash }];
const two = (stroke: Stroke, apart = 0.2): Stroke[] => [{ ...stroke, offset: -apart / 2 }, { ...stroke, offset: apart / 2 }];

/**
 * By LTA's code. Widths, dashes and colours are LTA's own, from the names in its
 * data on data.gov.sg. The zigzags' legs and the box's line
 * width were judged from photos.
 */
const STROKES: Record<string, Stroke[]> = {
  A: one(WHITE, 0.1, [1, 1]),
  A1: one(YELLOW, 0.1, [1, 1]),
  A2: one(WHITE, 0.2, [1, 1]),
  A3: one(YELLOW, 0.3, [1, 1]),
  A4: one(WHITE, 0.2, [0.2, 0.3]),
  A5: one(WHITE, 0.1, [1, 3]),
  A6: [{ colour: YELLOW, width: 0.1, dash: [1, 1], offset: -0.12 }, { colour: RED, width: 0.15, dash: [1, 1], offset: 0.02 }],
  A7: [{ colour: YELLOW, width: 0.3, dash: [1, 1], offset: -0.12 }, { colour: RED, width: 0.15, dash: [1, 1], offset: 0.12 }],
  A8: one(WHITE, 0.4, [0.4, 0.4]),
  B: one(WHITE, 0.1, [2, 4]),
  B1: one(WHITE, 0.1, [2, 10]),
  B2: one(WHITE, 0.25, [2, 4]),
  C: one(WHITE, 0.1, [4, 2]),
  C1: one(WHITE, 0.2, [4, 2]),
  D: two({ colour: WHITE, width: 0.1, dash: [1, 1] }, 0.25),
  D1: two({ colour: WHITE, width: 0.1, dash: [0.5, 0.5] }, 0.25),
  E: one(WHITE, 0.15, [2.75, 2.75]),
  F: one(WHITE, 0.15),
  G: one(YELLOW, 0.15),
  H: two({ colour: WHITE, width: 0.1 }),
  I: two({ colour: YELLOW, width: 0.1 }),
  J: one(WHITE, 0.3),
  K: [{ colour: WHITE, width: 0.1, zigzag: [2, 0.36] }],
  L: one(YELLOW, 0.3),
  M: one(WHITE, 0.2),
  N: one(YELLOW, 0.2),
  O: [{ colour: YELLOW, width: 0.1, zigzag: [0.65, 0.32] }],
  P: two({ colour: YELLOW, width: 0.1, zigzag: [0.65, 0.32] }, 0.3),
  Q: [{ colour: RED, width: 0.15, offset: -0.22 }, { colour: YELLOW, width: 0.3 }],
  Q1: one(RED, 0.15),
  Q2: one(RED, 0.15, [1, 1]),
  R: one(WHITE, 0.3),
  S: one(YELLOW, 0.15),
  T: one(WHITE, 0.1),
  U: one(WHITE, 0.15),
  X: one(WHITE, 0.15),
  Y: one(YELLOW, 0.15),
  Z: one(WHITE, 0.15),
  // Not LTA's: a square of the chequers beside a zebra crossing on Sentosa, see sentosa.ts.
  'YELLOW SQUARE': one(YELLOW, 0.5),
};

/** What the words mean for how they are drawn. A few entries in the survey name shapes, not words. */
const SHAPES: Record<string, Glyph | null> = { TRIANGLE: GIVE_WAY, ARROW: ARROWS.D!, PYRAMIDSTRIPS: null, STRIPS: null };

/** Zebra bars run the way the traffic goes. */
const BAR = 0.5;
const ZEBRA_DEPTH = 3;

export class Painter {
  private readonly roads: Roads;
  private readonly tracks: Tracks;
  private readonly sheet: Sheet;

  constructor(roads: Roads, tracks: Tracks, sheet: Sheet) {
    this.roads = roads;
    this.tracks = tracks;
    this.sheet = sheet;
  }

  paint(survey: Survey): void {
    this.coats();
    for (const line of survey.lines) this.line(line);
    for (const arrow of survey.arrows) this.mark(arrow, ARROWS[arrow.code] ?? null);
    for (const w of survey.words) {
      const shape = SHAPES[w.code];
      const small = /\d\d:\d\d/.test(w.code);
      // Words stacked close together are painted shorter, so that they stay apart.
      const beside = Math.min(...survey.words.map((o) => (o === w ? Infinity : Math.hypot(o.at[0] - w.at[0], o.at[1] - w.at[1]))).filter((d) => d > 0.5));
      this.mark(w, shape === undefined ? word(w.code, Math.min(small ? 1.1 : 2.4, beside * 0.72)) : shape);
    }
    const flanks = survey.lines.filter((l) => l.level === GROUND && (l.code === 'A4' || l.code === 'J' || l.code === 'M'));
    for (const c of survey.crossings) if (!c.signal && !flanked(c, flanks)) this.zebra(c);
  }

  /** Colours the whole width of the raised drives that photos show in red. */
  private coats(): void {
    for (const { x, z, tile } of this.roads.tiles.values()) {
      for (const { kind, name = '', width, points: p } of (tile.data?.lines ?? []) as RoadLine[]) {
        if (kind !== 'road' || !COATED.has(name) || p.some((v, i) => i % 3 === 1 && v < LAND + 1)) continue;
        const path = new Path(Array.from({ length: p.length / 3 }, (_, i): Point => [p[i * 3]! + x, p[i * 3 + 2]! + z]));
        for (const { shape } of path.strips(0.35 - width / 2, width / 2 - 0.35, 0, path.length, 12)) this.shape(shape, RAISED, COAT, 0.2);
      }
    }
  }

  private shape(corners: Point[], level: number, colour: Colour, age: number): void {
    for (const laid of this.roads.lay(corners, level)) {
      this.sheet.add(laid, (x, z) => ({ uv: [age, this.tracks.at(x, z, level)], color: colour }));
    }
  }

  private line({ code, level, path }: PaintedLine): void {
    const [x, z] = path.points[0]!;
    const age = 0.15 + 0.6 * randomFrom(x, z, path.length)() ** 1.5;
    // Short lines may lie across the traffic, and need corners close enough to show where wheels cross.
    const longest = path.length < 26 && (code === 'J' || code === 'M' || code === 'N') ? 0.4 : 60;
    for (const stroke of STROKES[code] ?? []) {
      const offset = stroke.offset ?? 0;
      if (stroke.zigzag) this.zigzag(path, level, stroke, offset, age);
      else if (stroke.dash) {
        const [on, off] = stroke.dash;
        // Fit whole dashes, so that a line starts and ends on paint as crews lay it.
        const n = Math.max(1, Math.round((path.length + off) / (on + off)));
        const pitch = n > 1 ? (path.length - Math.min(on, path.length)) / (n - 1) : 0;
        for (let k = 0; k < n; k++) this.solid(path, level, stroke, offset, age, k * pitch, Math.min(path.length, k * pitch + on), 60);
      } else this.solid(path, level, stroke, offset, age, 0, path.length, longest);
    }
  }

  private solid(path: Path, level: number, { colour, width }: Stroke, offset: number, age: number, from: number, to: number, longest: number): void {
    for (const { shape } of path.strips(offset - width / 2, offset + width / 2, from, to, longest)) this.shape(shape, level, colour, age);
  }

  private zigzag(path: Path, level: number, stroke: Stroke, offset: number, age: number): void {
    const [leg, height] = stroke.zigzag!;
    const n = Math.max(1, Math.round(path.length / leg));
    const points = Array.from({ length: n + 1 }, (_, k) => path.spot((path.length * k) / n, offset + (k % 2 ? 0.5 : -0.5) * height).point);
    const bent = new Path(points);
    this.solid(bent, level, stroke, 0, age, 0, bent.length, 60);
  }

  private mark({ at, bearing, level }: PaintedMark, glyph: Glyph | null): void {
    if (!glyph) return;
    // A few surveyed bearings cannot be right, as they point across the lane. Those follow the lane instead.
    const lane = this.tracks.bearing(at, level);
    const skew = lane === null ? 0 : ((((bearing - lane) % 180) + 270) % 180) - 90;
    const b = ((Math.abs(skew) > 25 ? bearing - skew : bearing) * Math.PI) / 180;
    const [fx, fz, rx, rz] = [Math.sin(b), -Math.cos(b), Math.cos(b), Math.sin(b)];
    const age = 0.15 + 0.65 * randomFrom(at[0], at[1])();
    for (const shape of glyph) {
      this.shape(shape.map(([x, y]) => [at[0] + rx * x + fx * y, at[1] + rz * x + fz * y]), level, WHITE, age);
    }
  }

  private zebra({ a, b }: Crossing): void {
    const path = new Path([a, b]);
    const age = 0.2 + 0.4 * randomFrom(a[0], a[1])();
    const n = Math.max(1, Math.round((path.length / BAR - 1) / 2));
    const pitch = path.length / (n + 0.5);
    const { way } = path.spot(0);
    for (let k = 0; k <= n; k++) {
      const s = (k + 0.25) * pitch - pitch / 4;
      const corner = (along: number, deep: number): Point => [
        a[0] + way[0] * along - way[1] * deep,
        a[1] + way[1] * along + way[0] * deep,
      ];
      const [from, to] = [s, Math.min(path.length, s + pitch / 2)];
      const d = ZEBRA_DEPTH / 2;
      if (to - from > 0.1) this.shape([corner(from, -d), corner(to, -d), corner(to, d), corner(from, d)], GROUND, WHITE, age);
    }
  }
}

/** Whether lines run along both sides of a crossing, as they do at signals. */
function flanked({ a, b }: Crossing, lines: PaintedLine[]): boolean {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const way: Point = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
  const sides = new Set<number>();
  for (const { path } of lines) {
    if (path.length > long * 1.6 + 4 || path.length < long * 0.4) continue;
    const { point, way: w } = path.spot(path.length / 2);
    if (Math.abs(w[0] * way[0] + w[1] * way[1]) < 0.95) continue;
    const [dx, dz] = [point[0] - a[0], point[1] - a[1]];
    const along = dx * way[0] + dz * way[1];
    const off = dx * way[1] - dz * way[0];
    if (along > 0 && along < long && Math.abs(off) < 3.5) sides.add(Math.sign(off));
  }
  return sides.size > 1;
}
