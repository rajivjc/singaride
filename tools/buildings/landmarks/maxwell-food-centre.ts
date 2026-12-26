/**
 * Maxwell Food Centre: one storey, open at the sides, with rows of stalls under
 * three long pitched roofs. The aisles are left open, so you can ride through.
 */
import { SIGNS } from '../../../src/modules/buildings/facades.ts';
import { Place } from '../chinese.ts';
import type { Site } from '../generic.ts';
import type { Paint, V3 } from '../mesh.ts';
import { circle } from '../shape.ts';
import type { Landmark } from './index.ts';
import { groundAt, paint } from './kit.ts';

const [TILE, ID] = ['114_114', 'c7c84a68'];
const CREAM = paint('#d9cfb6');
const ROOF = paint('#a8957a', 'metal');
const CAP = paint('#54708a', 'metal');
const FASCIA = paint('#8f5638');
const POST = paint('#a9704a');
const TRUSS = paint('#8c4330');
const WHITE = paint('#d6d6cd');
const OCHRE = paint('#c0995a');
const SIGN = paint('#7a9c50');
const STEEL = paint('#b4b8b8');
const TILE_WALL = paint('#d5dad4');
const FLOOR = paint('#b3a588');
const STRIP = paint('#7c4634');
const BOARDS = ['#b23a2c', '#d08a24', '#2f6f5a', '#2c5a86', '#c4562f', '#7a3b5e', '#4b7a35', '#8a2f2a'];
const FOOD = ['#c98a3a', '#a8442c', '#d9b86a', '#7f9a48', '#8a5a34'];
const STOOLS = ['#d9a02f', '#2f6fa3', '#d9a02f'];
const TABLES = ['#a5653a', '#a5653a', '#3f7460'];
const LONG = 80.6;
const DEEP = 40;
const BAYS = 3;
const EAVES = 4.6;
/** Middle of each double row of stalls, across the hall. */
const ROWS = [-13.4, 0, 13.4];
const STALL = 2.7;
const BACK = 2.5;

const say = (word: string): number => (SIGNS.names as readonly string[]).indexOf(word);
const DISHES = ['CHICKEN RICE', 'LAKSA', 'POPIAH', 'NASI LEMAK', 'ROJAK', 'KOPI-O', 'BAK KUT TEH', 'CHENDOL', 'OTAH OTAH', 'KUEH', 'TEH TARIK', 'ICE KACANG', 'KAYA TOAST', 'SATAY', 'PRATA'].map(say).filter((n) => n >= 0);

export function stall(site: Site, at: Place, side: number, n: number): void {
  const { mesh, details } = site;
  const face = side > 0 ? at : new Place(at.x, at.z, at.y, -at.ux, -at.uz);
  const w = STALL - 0.12;
  // Counter, glass case, sign and menu, all facing the aisle.
  face.box(mesh, 0, BACK - 0.32, w, 0.6, 0, 1.02, STEEL, paint('#c3c6c4'), false);
  face.patch(details, -w / 2, w / 2, 0.12, 0.86, BACK, n % 3 ? TILE_WALL : paint(BOARDS[(n * 3) % 8]!));
  // A glass shelf over trays of food.
  face.patch(details, -w * 0.46, w * 0.12, 1.6, 1.66, BACK - 0.08, STEEL);
  for (const u of [-0.45, 0.1]) face.patch(details, u * w, u * w + 0.03, 1.02, 1.62, BACK - 0.08, STEEL);
  for (let i = 0; i < 4; i++) {
    const [u0, u1, p] = [-w * 0.45 + i * w * 0.14, -w * 0.33 + i * w * 0.14, paint(FOOD[(n + i * 2) % 5]!)];
    const h = 1.12 + ((n + i) % 3) * 0.05;
    face.patch(details, u0, u1, 1.02, h, BACK - 0.14, p);
    details.quad(face.at(u0, BACK - 0.14, h), face.at(u1, BACK - 0.14, h), face.at(u1, BACK - 0.45, h), face.at(u0, BACK - 0.45, h), p);
  }
  face.box(details, w * 0.32, BACK - 0.35, 0.34, 0.34, 1.02, 1.24, paint('#d8d2c2'), undefined, false);
  const board = BOARDS[n % 8]!;
  face.box(mesh, 0, BACK - 0.06, w, 0.12, 2.35, 3.05, paint(board), paint(board));
  const [a, b, c, d] = [face.at(-0.62, BACK + 0.02, 2.4), face.at(0.98, BACK + 0.02, 2.4), face.at(0.98, BACK + 0.02, 3), face.at(-0.62, BACK + 0.02, 3)] as [V3, V3, V3, V3];
  details.sign(a, b, c, d, board, DISHES[(n * 7) % DISHES.length]!);
  // A photo of the dish, and the stall number.
  face.patch(details, -w / 2 + 0.08, -0.7, 2.42, 2.98, BACK + 0.02, paint('#e3dcc8'));
  face.patch(details, -1.14, -0.8, 2.54, 2.86, BACK + 0.03, paint(FOOD[n % 5]!));
  // The cook's side: lit wall tiles, a hood and pots.
  face.patch(details, -w / 2, w / 2, 1.02, 2.35, 0.14, paint(n % 2 ? '#e0dcc9' : '#cfd9d6'));
  face.patch(details, -0.35, 0.95, 1.9, 2.3, 0.6, STEEL);
  for (const u of [-0.2, 0.4]) face.patch(details, u, u + 0.42, 0.95, 1.3, 0.5, STEEL);
}

export function table({ mesh, details }: Site, [x, z]: [number, number], y: number, n: number): void {
  const stool = paint(STOOLS[n % 3]!);
  mesh.walls(circle(x, z, 0.09, 5), y, y + 0.72, STEEL);
  // No undersides on tables and stools: a rider's eyes are above them.
  details.turned(x, z, [[0.5, y + 0.72], [0.5, y + 0.76], [0, y + 0.76]], 10, paint(TABLES[(n * 5) % 7 % 3]!));
  for (let i = 0; i < 4; i++) {
    const a = i * (Math.PI / 2) + 0.785;
    const [sx, sz] = [x + Math.cos(a) * 0.82, z + Math.sin(a) * 0.82];
    details.turned(sx, sz, [[0.05, y], [0.05, y + 0.44]], 5, stool);
    details.turned(sx, sz, [[0.17, y + 0.44], [0, y + 0.48]], 5, stool);
  }
  if (n % 2) {
    // Someone's tray: a plate, a bowl and a cup.
    const p = (dx: number, dz: number, r: number, h: number, colour: string): void => details.turned(x + dx, z + dz, [[r * 0.6, y + 0.76], [r, y + 0.76 + h], [0, y + 0.76 + h * 0.8]], 7, paint(colour));
    p(0.18, 0.05, 0.13, 0.03, '#ddd8ca');
    p(-0.15, 0.14, 0.09, 0.07, '#c9583a');
    p(-0.08, -0.2, 0.04, 0.11, '#a8703a');
  }
}

function maxwell(site: Site): void {
  const { mesh, details } = site;
  const [ax, az, bx, bz] = [44.8, 222.8, 98.1, 283.5];
  const l = Math.hypot(bx - ax, bz - az);
  const [ux, uz] = [(bx - ax) / l, (bz - az) / l];
  // From the Maxwell Road side, which is mapped as one straight line.
  const m = [(ax + bx) / 2, (az + bz) / 2] as const;
  const middle = new Place(m[0] + uz * (DEEP / 2 + 0.5), m[1] - ux * (DEEP / 2 + 0.5), groundAt(site, 85, 240), ux, uz);
  const y = middle.y;
  mesh.floor(middle.ring(LONG + 1, DEEP + 1), y + 0.04, FLOOR);
  for (const v of [-9.9, -3.5, 3.5, 9.9]) mesh.floor(middle.moved(0, v).ring(LONG, 1.5), y + 0.055, STRIP);

  const wide = DEEP / BAYS;
  for (let i = 0; i < BAYS; i++) {
    const at = middle.moved(0, (i - 1) * wide);
    const rise = 2.7;
    const [half, long] = [wide / 2 + (i === 1 ? 0 : 0), LONG / 2 + 1.3];
    // Slopes stop short of the ridge, where a raised cap lets the heat out.
    const line: [number, number][] = [[half + 0.9, -0.36], [1.5, rise * 0.8]];
    for (const s of [-1, 1]) {
      const p = ([v, h]: [number, number], u: number, drop = 0): V3 => at.at(u, s * v, EAVES + h - drop);
      const slope = (from: [number, number], to: [number, number], paintOf: Paint, under: Paint): void => {
        const quad = [p(from, -long * s), p(from, long * s), p(to, long * s), p(to, -long * s)] as [V3, V3, V3, V3];
        mesh.panel(...quad, paintOf);
        mesh.panel(p(from, long * s, 0.1), p(from, -long * s, 0.1), p(to, -long * s, 0.1), p(to, long * s, 0.1), under);
      };
      slope(line[0]!, line[1]!, ROOF, CREAM);
      // The raised part has pale sides and a blue roof of its own.
      at.box(mesh, 0, s * 1.75, long * 2 - 1.6, 0.12, EAVES + rise * 0.72, EAVES + rise + 0.65, WHITE);
      slope([2.3, rise + 0.5], [0, rise + 1.5], CAP, CREAM);
      // Louvres under the cap.
      for (let k = 0; k < 3; k++) at.box(details, 0, s * 1.84, long * 2 - 1.8, 0.05, EAVES + rise * 0.86 + k * 0.24, EAVES + rise * 0.86 + 0.12 + k * 0.24, STEEL);
      at.box(mesh, 0, s * (half + 0.9), long * 2, 0.12, EAVES - 0.62, EAVES - 0.3, FASCIA);
    }
    for (const s of [-1, 1]) {
      // Gable ends: cream boards with a round vent.
      const corners = [at.at(s * (long - 0.5), -half - 0.5, EAVES - 0.3), at.at(s * (long - 0.5), half + 0.5, EAVES - 0.3), at.at(s * (long - 0.5), 1.5, EAVES + rise * 0.78), at.at(s * (long - 0.5), -1.5, EAVES + rise * 0.78)] as [V3, V3, V3, V3];
      mesh.quad(...corners, CREAM);
      mesh.quad(corners[1], corners[0], corners[3], corners[2], CREAM);
      at.box(mesh, s * (long - 0.45), 0, 0.14, wide + 1.2, EAVES - 0.62, EAVES - 0.28, FASCIA);
      // The end of the raised part, a painted wave along the foot of the gable, and a round vent.
      const out = s * (long - 0.36);
      const wall = (list: [number, number][], u: number, p: Paint): void => {
        for (let k = 0; k + 1 < list.length; k++) {
          const [[v0, h0], [v1, h1]] = [list[k]!, list[k + 1]!];
          mesh.quad(at.at(u, v0, EAVES - 0.3), at.at(u, v1, EAVES - 0.3), at.at(u, v1, h1), at.at(u, v0, h0), p);
          mesh.quad(at.at(u, v1, EAVES - 0.3), at.at(u, v0, EAVES - 0.3), at.at(u, v0, h0), at.at(u, v1, h1), p);
        }
      };
      wall(Array.from({ length: 25 }, (_, k): [number, number] => {
        const v = (k / 24 - 0.5) * (wide + 0.6);
        return [v, Math.min(EAVES + 0.42 + Math.cos(v * 2.1) * 0.2, EAVES - 0.32 + (half + 0.9 - Math.abs(v)) * 0.42)];
      }), out + s * 0.02, POST);
      wall([[-1.8, EAVES + rise + 0.6], [0, EAVES + rise + 1.4], [1.8, EAVES + rise + 0.6]], s * (long - 0.8), WHITE);
      const ring = (r: number, u: number): V3[] => Array.from({ length: 17 }, (_, k) => at.at(u, Math.cos((k / 16) * Math.PI * 2) * r, EAVES + 1.35 + Math.sin((k / 16) * Math.PI * 2) * r));
      details.sheet([ring(0.5, out + s * 0.05), ring(0, out + s * 0.05)], TRUSS, [1, 1], true);
      details.tube(ring(0.52, out + s * 0.06), 0.09, 5, POST);
      for (let k = -2; k <= 2; k++) at.box(details, out + s * 0.09, 0, 0.05, 2 * Math.sqrt(0.24 - (k * 0.18) ** 2), EAVES + 1.32 + k * 0.18, EAVES + 1.38 + k * 0.18, POST);
    }
  }
  // Posts at the edges and in the valleys, on tiled feet.
  const posts = 16;
  for (let i = 0; i <= posts; i++) {
    const u = (i / posts - 0.5) * (LONG - 0.6);
    for (const v of [-DEEP / 2, -wide / 2, wide / 2, DEEP / 2]) {
      middle.box(mesh, u, v, 0.36, 0.36, 0, EAVES - 0.3, POST);
      middle.box(details, u, v, 0.46, 0.46, 0, 0.5, STRIP);
      if (i < posts && i % 2 === 0) middle.box(mesh, u + LONG / posts, v, LONG / posts * 2 + 0.4, 0.22, EAVES - 0.5, EAVES - 0.28, TRUSS);
    }
    // Red steel trusses across each bay.
    for (const v of [-wide, 0, wide]) {
      const p = (d: number, h: number): V3 => middle.at(u, v + d, EAVES + h);
      const span = wide / 2;
      const top = (d: number): number => 2.45 * (1 - Math.abs(d) / span) - 0.2;
      for (const [a, b] of [[-span, span]] as const) details.tube([p(a, -0.35), p(b, -0.35)], 0.06, 4, TRUSS);
      for (const s of [-1, 1]) {
        details.tube([p(s * span, -0.25), p(s * 0.4, top(0.4) - 0.1)], 0.06, 4, TRUSS);
        for (const d of [0.25, 0.5, 0.75]) {
          details.tube([p(s * span * d, -0.35), p(s * span * d, top(span * d))], 0.035, 3, TRUSS);
          details.tube([p(s * span * d, -0.35), p(s * span * (d - 0.25), top(span * (d - 0.25)) - 0.1)], 0.035, 3, TRUSS);
        }
      }
    }
    if (i < posts && i % 2) for (const v of [-wide, 0, wide]) {
      // Ceiling fans and tube lights over the tables.
      for (const w of [-4.4, 4.4]) {
        const [x, z] = middle.p(u, v + w);
        details.prism(circle(x, z, 0.02, 3), y + 3.6, y + 5, STEEL);
        details.prism(circle(x, z, 0.12, 6), y + 3.45, y + 3.62, STEEL, STEEL, true);
        for (let k = 0; k < 3; k++) {
          const a = k * 2.094 + i;
          details.box(x + Math.cos(a) * 0.42, z + Math.sin(a) * 0.42, Math.cos(a), Math.sin(a), 0.66, 0.13, y + 3.5, y + 3.52, paint('#8a7a5c'), undefined, true);
        }
        middle.box(details, u + 2.5, v + w, 1.5, 0.12, 3.9, 3.97, paint('#dfe3de'));
      }
    }
  }
  // Stalls back to back, with a gap for a cross aisle in the middle.
  let n = 0;
  for (const v of ROWS) {
    for (const half of [-1, 1]) {
      const count = 12;
      const run = count * STALL;
      const at = middle.moved(half * (run / 2 + 2.6), v);
      at.box(mesh, 0, 0, run, 0.2, 0, 3.05, TILE_WALL);
      at.box(mesh, 0, 0, run, BACK * 2 - 0.1, 3.05, 3.13, CREAM);
      for (let i = 0; i <= count; i++) at.box(mesh, (i / count - 0.5) * run, 0, 0.1, BACK * 2 - 0.2, 0, 3.05, TILE_WALL);
      for (let i = 0; i < count; i++) for (const side of [-1, 1]) stall(site, at.moved(((i + 0.5) / count - 0.5) * run, 0), side, n++);
      // Exhaust ducts up through the roof.
      for (const u of [-run * 0.3, run * 0.3]) at.box(mesh, u, 0, 0.7, 0.7, 3.13, EAVES + 4.2, STEEL);
    }
  }
  // Tables gather round the posts, so a clear lane runs along every row of stalls.
  for (const v of [-6.7, 6.7]) {
    for (let i = 0; i < 26; i++) {
      const u = (i / 25 - 0.5) * (LONG - 7);
      if (Math.abs(u) < 2.4) continue;
      table(site, middle.p(u, v + (i % 2 ? 0.95 : -0.95)), y + 0.04, i + (v > 0 ? 3 : 0));
    }
  }
  porch(site, middle.moved(-(LONG / 2 + 1.3), 0).turned());
}

/** The old market's entrance on South Bridge Road, with ochre pillars and the green name board. */
function porch({ mesh, details }: Site, at: Place): void {
  const [wide, deep] = [15, 3.4];
  const face = at.moved(0, deep / 2);
  for (const s of [-1, 1]) {
    // Side walls with green shutters, and pillars on dark feet.
    face.box(mesh, s * 5.4, 0, 4.2, deep, 0, 4.6, CREAM);
    face.box(details, s * 5.4, deep / 2 + 0.05, 1.5, 0.1, 1.3, 3.1, paint('#2f6f5c'));
    for (let k = 0; k < 8; k++) face.box(details, s * 5.4, deep / 2 + 0.11, 1.36, 0.04, 1.42 + k * 0.2, 1.5 + k * 0.2, paint('#3f8570'));
    for (const u of [1.5, 3.1]) {
      face.box(mesh, s * u, deep / 2 + 0.7, 0.72, 0.72, 0, 4.1, OCHRE);
      face.box(mesh, s * u, deep / 2 + 0.7, 0.86, 0.86, 0, 0.5, STRIP);
      face.box(mesh, s * u, deep / 2 + 0.7, 0.86, 0.86, 3.9, 4.15, WHITE);
    }
    face.box(mesh, s * 7.2, deep / 2 + 0.06, 0.6, 0.2, 0, 4.6, OCHRE);
  }
  face.box(mesh, 0, 0.7, 7.8, deep + 1.6, 4.1, 4.75, CREAM);
  face.box(mesh, 0, 0, wide, deep, 4.6, 4.85, CREAM);
  face.box(mesh, 0, 0.7, 8.2, deep + 2, 4.75, 4.9, WHITE);
  for (const s of [-1, 1]) for (const u of [0.6, 1.8, 3]) face.box(mesh, s * u, 2.1, 0.3, 0.3, 4.9, 5.4, paint('#a98c6a'));
  // The board: flat below, a shallow curve on top.
  const top = Array.from({ length: 13 }, (_, k) => [(k / 12 - 0.5) * 7, 6.35 + Math.cos((k / 12 - 0.5) * Math.PI) * 0.42] as const);
  for (const v of [2.02, 2.2]) mesh.sheet([top.map(([u]) => face.at(u, v, 5.35)), top.map(([u, h]) => face.at(u, v, h))], SIGN, [1, 1], true);
  mesh.sheet([top.map(([u, h]) => face.at(u, 2.02, h)), top.map(([u, h]) => face.at(u, 2.2, h))], SIGN, [1, 1], true);
  letters({ details }, face.moved(0, 2.1), 1, 5.62);
}

const FONT: Record<string, string[]> = {
  M: ['1...1', '11.11', '1.1.1', '1...1', '1...1'], A: ['.111.', '1...1', '11111', '1...1', '1...1'], X: ['1...1', '.1.1.', '..1..', '.1.1.', '1...1'],
  W: ['1...1', '1...1', '1.1.1', '11.11', '1...1'], E: ['11111', '1....', '1111.', '1....', '11111'], L: ['1....', '1....', '1....', '1....', '11111'],
  F: ['11111', '1....', '1111.', '1....', '1....'], O: ['.111.', '1...1', '1...1', '1...1', '.111.'], D: ['1111.', '1...1', '1...1', '1...1', '1111.'],
  C: ['.1111', '1....', '1....', '1....', '.1111'], N: ['1...1', '11..1', '1.1.1', '1..11', '1...1'], T: ['11111', '..1..', '..1..', '..1..', '..1..'],
  R: ['1111.', '1...1', '1111.', '1..1.', '1...1'], ' ': ['.....', '.....', '.....', '.....', '.....'],
};

/** Block letters on the name board. `facing` is the side of the board they are on. */
function letters({ details }: Pick<Site, 'details'>, at: Place, facing: number, low: number): void {
  const words = 'MAXWELL FOOD CENTRE';
  const face = facing > 0 ? at : new Place(at.x, at.z, at.y, -at.ux, -at.uz);
  const dot = 0.058;
  const step = dot * 6;
  [...words].forEach((letter, i) => {
    const u = (i - words.length / 2) * step;
    FONT[letter]!.forEach((row, r) => {
      for (const run of row.matchAll(/1+/g)) face.patch(details, u + run.index * dot, u + (run.index + run[0].length) * dot, low + (4 - r) * dot * 1.7, low + (5 - r) * dot * 1.7, 0.12, paint('#e2dcc8'));
    });
  });
}

export default {
  models: [{ name: 'Maxwell Food Centre', tile: TILE, build: maxwell }],
  corrections: { [ID]: { hide: true, why: 'Maxwell Food Centre is modelled by hand' } },
} satisfies Landmark;
