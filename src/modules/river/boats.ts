import { CatmullRomCurve3, Vector3 } from 'three';
import { COURSE } from './course.ts';
import { dot, sitter, stander } from './crew.ts';
import { along, drawDeck, drawHull, type Hull, type Lines } from './hull.ts';
import { mix, paint, Pen, range, type P, type V3 } from './pen.ts';

/** Boats keep this far to the right of the middle. */
const LANE = 3.1;

const RED = paint('#8c2f27');
const GREEN = paint('#2f5d46');
const CREAM = paint('#c9bf9d');
const GOLD = paint('#b98a35');
const BLACK = paint('#1c1d1c');
const DECK = paint('#7c5c40', 'timber', 0.13);
/** Painted boards. Clay tiles need a slope, and this is almost flat. */
const ROOF = paint('#7f2f28', 'timber', 0.3);
const TYRE = paint('#191919', 'rubber');
const LANTERN = paint('#d23c28', 'glow');

/** Half the beam, and the height of the hull's top edge, u metres ahead of the middle. */
const SHAPE: Lines = [
  [-7, 1.45, 1.55], [-6, 1.75, 1.3], [-4, 1.98, 1.05], [-1, 2.05, 0.95], [2, 1.98, 0.98], [4, 1.68, 1.12], [5.5, 1.12, 1.34], [6.5, 0.55, 1.58], [7.1, 0.1, 1.78],
];
const lookup = (u: number, k: 1 | 2): number => { const { half, top } = along(SHAPE, u); return k === 1 ? half : top; };

/** Where the sightseers sit, on benches down the sides and in the middle. Some places are free. */
const SEATS: P[] = [
  [-3.3, -1.42], [-2.7, -1.42], [-1.2, -1.42], [0.3, -1.42], [0.9, -1.42], [2.3, -1.42],
  [-3.4, 1.42], [-1.9, 1.42], [-0.4, 1.42], [0.2, 1.42], [1.7, 1.42], [2.5, 1.42],
  [-2.6, 0.3], [-0.9, -0.3], [0.8, 0.3], [1.5, -0.3],
];

/** A twakow-style river boat, 14 m long, now carrying sightseers. The waterline is y = 0. */
export function drawBumboat(crew = false): Pen {
  const pen = new Pen();
  const stations = range(25).map((i) => -7 + (i / 24) * 14.1);
  const low = -0.35;
  // Painted bands from the bottom up, as shares of the hull's height.
  const bands: [number, number, typeof RED][] = [[0, 0.42, RED], [0.42, 0.5, CREAM], [0.5, 0.82, GREEN], [0.82, 0.88, CREAM], [0.88, 1, RED]];
  const skin = (u: number, t: number, side: number, out = 0): V3 => {
    const flare = 0.72 + 0.28 * t ** 0.6;
    return [u, low + (lookup(u, 2) - low) * t, side * (lookup(u, 1) * flare + out)];
  };
  for (const side of [-1, 1]) {
    for (const [a, b, colour] of bands) pen.sheet([a, (a + b) / 2, b].map((t) => stations.map((u) => skin(u, t, side))), colour, [0, 0.3, 0]);
    // Rubbing strake and top rail.
    for (const [t, thick] of [[0.85, 0.09], [1, 0.12]] as const) pen.bars(stations.filter((_, i) => i % 2 === 0).map((u) => skin(u, t, side, 0.02)), thick, thick, t === 1 ? GOLD : BLACK);
    for (const u of [-5, -2.6, -0.2, 2.2, 4.2]) {
      const [, y, v] = skin(u, 0.6, side, 0.1);
      pen.tube(range(11).map((k): V3 => [u + Math.cos((k / 10) * Math.PI * 2) * 0.27, y + Math.sin((k / 10) * Math.PI * 2) * 0.27, v]), 0.09, 5, TYRE);
      pen.bar([u, y + 0.3, v], skin(u, 1, side, 0.02), 0.02, 0.02, CREAM);
    }
    // The eyes that find the way.
    const [p, q] = [skin(5.35, 0.72, side), skin(6.15, 0.72, side)];
    const l = Math.hypot(q[0] - p[0], q[2] - p[2]);
    pen.at([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + 0.05, (p[2] + q[2]) / 2], [(q[0] - p[0]) / l, (q[2] - p[2]) / l], () => {
      const disc = (r: number, tall: number, out: number, colour: typeof RED, shift = 0): void => {
        pen.plate(range(16).map((i): P => [shift + Math.cos((i / 16) * Math.PI * 2) * r, Math.sin((i / 16) * Math.PI * 2) * tall]), 0, side * out, colour);
      };
      disc(0.36, 0.25, 0.09, BLACK);
      disc(0.32, 0.21, 0.11, paint('#d2cfc4'));
      disc(0.14, 0.15, 0.13, BLACK, 0.06);
    });
  }
  const stern: P[] = [];
  for (const t of range(6)) stern.push([skin(-7, t / 5, 1)[2], skin(-7, t / 5, 1)[1]]);
  pen.face([...stern.map(([v, y]): V3 => [-7, y, v]), ...[...stern].reverse().map(([v, y]): V3 => [-7, y, -v])], GREEN, [0, 0.5, 0]);
  const floor = 0.42;
  const edge = stations.filter((u) => u < 6.6).map((u): V3 => [u, floor + Math.max(0, (u - 4) * 0.22), lookup(u, 1) * 0.9]);
  pen.sheet([edge, edge.map(([u, y, v]): V3 => [u, y, -v])], DECK);
  // Benches down both sides and back to back in the middle.
  for (const s of [-1, 1]) {
    pen.box(-3.9, 3, floor, floor + 0.42, s * 1.28, s * 1.7, paint('#6e4c33', 'timber', 0.14), 'bottom');
    pen.box(-3.6, 2.4, floor, floor + 0.42, 0, s * 0.42, paint('#6e4c33', 'timber', 0.14), 'bottom');
  }
  pen.box(-3.6, 2.4, floor + 0.42, floor + 0.86, -0.04, 0.04, paint('#6e4c33', 'timber', 0.14), 'bottom');
  // Roof on posts, a little curved, with a fringe of lanterns.
  const roof = 2.42;
  const [back, front] = [-5.3, 3.5];
  for (const u of range(6).map((i) => mix(back + 0.15, front - 0.15, i / 5))) for (const s of [-1, 1]) pen.block(u, s * 1.66, 0.07, 0.07, floor, roof, RED, 'topbottom');
  const arc = range(7).map((i): [number, number] => { const t = i / 6; return [mix(-1.85, 1.85, t), roof + 0.22 * (1 - (2 * t - 1) ** 2)]; });
  pen.sheet([back, front].map((u) => arc.map(([v, y]): V3 => [u, y + 0.07, v])), ROOF, [0, 0, 0]);
  pen.sheet([back, front].map((u) => arc.map(([v, y]): V3 => [u, y, v])), CREAM, [0, 9, 0]);
  for (const s of [-1, 1]) {
    pen.bar([back, roof + 0.02, s * 1.86], [front, roof + 0.02, s * 1.86], 0.06, 0.17, GOLD);
    for (const i of range(7)) {
      const u = mix(back + 0.8, front - 0.4, i / 6);
      pen.ball([u, roof - 0.27, s * 1.78], 0.14, LANTERN, 0.13, 8);
      pen.block(u, s * 1.78, 0.05, 0.05, roof - 0.16, roof - 0.06, GOLD);
    }
  }
  for (const u of [back, front]) pen.face([...arc.map(([v, y]): V3 => [u, y + 0.08, v]), [u, roof - 0.1, 1.85], [u, roof - 0.1, -1.85]], GOLD, [0, roof, 0]);
  // Wheelhouse, tiller and flagstaff.
  pen.box(-5.2, -4.3, floor, floor + 0.95, -1.2, 1.2, GREEN, 'bottom');
  pen.box(-5.15, -4.35, floor + 0.95, roof, -1.15, 1.15, paint('#54696b', 'glass'), 'bottomtop');
  pen.tube([[-6.7, 1.3, 0], [-6.9, 2.9, 0]], 0.03, 5, CREAM);
  pen.box(-7.65, -6.88, 2.35, 2.62, -0.01, 0.01, paint('#a83a34', 'fabric'));
  pen.box(-7.65, -6.88, 2.08, 2.35, -0.01, 0.01, paint('#cbc8bf', 'fabric'));
  pen.turned(6.3, 0, [[0.1, 1.0], [0.1, 1.75], [0.15, 1.8], [0, 1.95]], 8, GOLD);
  if (crew) {
    // The side benches face in and the middle one faces out, so everyone turns a little to look ahead.
    for (const [i, [u, v]] of SEATS.entries()) {
      const out = Math.abs(v) < 1 ? Math.sign(v) : -Math.sign(v);
      pen.at([u, floor + 0.42, v], [0.25 + (i % 3) * 0.3, out], () => sitter(pen, i * 5 + 1));
    }
    pen.at([-6, floor, 0.1], [1, 0], () => stander(pen, 3, CREAM, paint('#b3a57e', 'fabric')));
  }
  return pen;
}

/** The same boat for a distance, in about a tenth of the triangles. */
export function drawPlainBumboat(crew = false): Pen {
  const pen = new Pen();
  const hull: Hull = { lines: SHAPE, low: -0.35, tuck: 0.72, stern: GREEN, bands: [[0, 0.46, RED], [0.46, 0.84, GREEN], [0.84, 1, RED]] };
  const stations = drawHull(pen, hull, 8);
  drawDeck(pen, hull, stations, (u) => 0.42 + Math.max(0, (u - 4) * 0.22), 0.9, paint('#5e4631'));
  const [roof, back, front] = [2.42, -5.3, 3.5];
  for (const u of [back + 0.15, -0.9, front - 0.15]) for (const s of [-1, 1]) pen.block(u, s * 1.66, 0.09, 0.09, 0.42, roof, RED, 'topbottom');
  const arc: P[] = [[-1.85, 0], [-0.8, 0.18], [0.8, 0.18], [1.85, 0]];
  pen.sheet([back, front].map((u) => arc.map(([v, y]): V3 => [u, roof + 0.07 + y, v])), ROOF, [0, 0, 0]);
  pen.face([[back, roof, -1.85], [front, roof, -1.85], [front, roof, 1.85], [back, roof, 1.85]], CREAM, [0, 9, 0]);
  for (const s of [-1, 1]) {
    pen.box(back, front, roof - 0.07, roof + 0.1, s * 1.86 - 0.03, s * 1.86 + 0.03, GOLD);
    for (const i of range(4)) pen.block(mix(back + 1, front - 0.6, i / 3), s * 1.78, 0.3, 0.2, roof - 0.38, roof - 0.12, LANTERN);
  }
  pen.box(-5.2, -4.3, 0.42, roof, -1.2, 1.2, GREEN, 'bottomtop');
  if (crew) {
    for (const [i, [u, v]] of SEATS.entries()) if (i % 2 === 0) dot(pen, u, v, 0.84, 0.86, i);
    dot(pen, -6, 0, 0.42, 1.7, 5);
  }
  return pen;
}

/** Down the river on the right-hand side, round, and back up. */
export function boatLoop(): CatmullRomCurve3 {
  const lane = (points: readonly P[]): Vector3[] => points.map(([x, z], i) => {
    const [a, b] = [points[Math.max(0, i - 1)]!, points[Math.min(points.length - 1, i + 1)]!];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return new Vector3(x - ((b[1] - a[1]) / l) * LANE, 0, z + ((b[0] - a[0]) / l) * LANE);
  });
  return new CatmullRomCurve3([...lane(COURSE), ...lane([...COURSE].reverse())], true, 'centripetal');
}
