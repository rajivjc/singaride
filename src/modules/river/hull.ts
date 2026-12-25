import { mix, range, type Paint, type Pen, type V3 } from './pen.ts';

/** Half the beam and the height of the top edge, u metres ahead of the middle, from the stern forwards. */
export type Lines = [u: number, half: number, top: number][];
/** From one share of the hull's height to another, from the bottom up. */
export type Band = [from: number, to: number, paint: Paint];

export function along(lines: Lines, u: number): { half: number; top: number } {
  let i = 0;
  while (i < lines.length - 2 && lines[i + 1]![0] <= u) i++;
  const [a, b] = [lines[i]!, lines[i + 1]!];
  const t = Math.max(0, Math.min(1, (u - a[0]) / (b[0] - a[0])));
  return { half: mix(a[1], b[1], t), top: mix(a[2], b[2], t) };
}

export interface Hull {
  lines: Lines;
  /** How far the skin goes under the water. */
  low: number;
  bands: Band[];
  /** Width at the bottom as a share of the width at the top. */
  tuck: number;
  /** How far the foot of the bow, or of both ends, lies behind its tip. */
  rake?: number;
  sharpStern?: boolean;
  stern: Paint;
}

/** A point on the skin: u metres ahead, t up from the bottom, on one side. */
export function skin({ lines, low, tuck, rake = 0, sharpStern }: Hull, u: number, t: number, side: number, out = 0): V3 {
  const { half, top } = along(lines, u);
  const end = u / lines.at(-1)![0];
  return [u - (end > 0 || sharpStern ? end ** 3 * rake * (1 - t) : 0), low + (top - low) * t, side * (half * (tuck + (1 - tuck) * t ** 0.6) + out)];
}

/** Sides and a flat stern. */
export function drawHull(pen: Pen, hull: Hull, steps: number): number[] {
  const [first, last] = [hull.lines[0]![0], hull.lines.at(-1)![0]];
  const stations = range(steps + 1).map((i) => mix(first, last, i / steps));
  for (const side of [-1, 1]) {
    for (const [a, b, colour] of hull.bands) pen.sheet([a, b].map((t) => stations.map((u) => skin(hull, u, t, side))), colour, [0, 0.3, 0]);
  }
  for (const [a, b, colour] of hull.bands) {
    const [p, q] = [skin(hull, first, a, 1), skin(hull, first, b, 1)];
    pen.face([p, q, [q[0], q[1], -q[2]], [p[0], p[1], -p[2]]], colour, [0, 0.3, 0]);
  }
  return stations;
}

/** A floor inside the hull, `share` of its width there. */
export function drawDeck(pen: Pen, hull: Hull, stations: number[], y: (u: number) => number, share: number, colour: Paint): void {
  const edge = stations.map((u): V3 => {
    const t = (y(u) - hull.low) / (along(hull.lines, u).top - hull.low);
    const [ahead, , half] = skin(hull, u, Math.min(1, t), 1);
    return [ahead, y(u), half * share];
  });
  pen.sheet([edge, edge.map(([u, h, v]): V3 => [u, h, -v])], colour);
}
