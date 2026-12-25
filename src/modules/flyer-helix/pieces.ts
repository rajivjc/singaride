import { capsule, garden, rimSector, spokes, supports, terminal } from './flyer.ts';
import { helixPiece, parts, type Parts } from './helix.ts';
import { join, type Joined, type Shape } from './draw.ts';
import type { Finish } from './materials.ts';
import { grandstand, pitBuilding, pitWalls, trackPaint } from './pit.ts';
import { BRIDGE_LENGTH, FLYER, PIT_LENGTH, STANDS, TRACK, pit, station, type V3 } from './places.ts';

/** Something that is shown or hidden as a whole, in a plain and a detailed version. */
export interface Piece {
  centre: V3;
  /** Distance on the ground from the centre to its furthest point. */
  size: number;
  /** The detailed version shows within this distance of its edge. */
  near: number;
  draw(close: boolean): Parts;
}

const collect = (fn: (p: Parts) => void): Parts => {
  const p = parts();
  fn(p);
  return p;
};
const beside = (a: number, o: number): V3 => {
  const [x, z] = pit(a, o);
  return [x, 3, z];
};

const HELIX_PIECES = 9;
const PIT_PIECES = 6;

export const PIECES: Piece[] = [
  ...Array.from({ length: HELIX_PIECES }, (_, i): Piece => {
    const [from, to] = [(i / HELIX_PIECES) * BRIDGE_LENGTH, ((i + 1) / HELIX_PIECES) * BRIDGE_LENGTH];
    const { x, y, z } = station((from + to) / 2);
    return { centre: [x, y, z], size: 20, near: 50, draw: (close) => helixPiece(from, to, close) };
  }),
  { centre: [FLYER.x, 3, FLYER.z], size: 65, near: 150, draw: (close) => collect((p) => (supports(p, close), terminal(p, close))) },
  { centre: [FLYER.x, 3, FLYER.z], size: 65, near: 70, draw: (close) => collect((p) => garden(p, close)) },
  ...Array.from({ length: PIT_PIECES }, (_, i): Piece => {
    const [from, to] = [(i / PIT_PIECES) * PIT_LENGTH, ((i + 1) / PIT_PIECES) * PIT_LENGTH];
    return { centre: beside((from + to) / 2, -10), size: 32, near: 110, draw: (close) => collect((p) => pitBuilding(p, from, to, close)) };
  }),
  ...STANDS.map((s): Piece => ({
    centre: beside((s.from + s.to) / 2, (s.front + s.back) / 2), size: (s.to - s.from) / 2, near: 60,
    draw: (close) => collect((p) => grandstand(p, s, close)),
  })),
  {
    centre: beside(PIT_LENGTH / 2, TRACK.inner), size: 170, near: 60,
    draw: (close) => collect((p) => (pitWalls(p, close), trackPaint(p.paint))),
  },
];

/** The parts of the wheel, drawn around its own middle. */
export const WHEEL = {
  rim: (close: boolean) => collect((p) => (p.paint = rimSector(close))),
  spokes: (close: boolean) => collect((p) => (p.paint = spokes(close))),
  capsule,
} satisfies Record<string, (close: boolean) => Parts>;

/**
 * From far away, everything in an area is drawn as one mesh for each material.
 * One mesh for each piece would be a few triangles each and take as long to draw.
 */
export const AREAS = {
  helix: PIECES.flatMap((_, i) => (i < HELIX_PIECES ? [i] : [])),
  east: PIECES.flatMap((_, i) => (i < HELIX_PIECES ? [] : [i])),
};
export type Area = keyof typeof AREAS;
/** The middle of an area, which its mesh is placed at. */
export const areaCentre = (area: Area): V3 => PIECES[AREAS[area][AREAS[area].length >> 1]!]!.centre;
export type AreaShapes = Partial<Record<Finish, Joined>>;

export function buildArea(area: Area): AreaShapes {
  const middle = areaCentre(area);
  const offsets = AREAS[area].map((i): V3 => {
    const { centre } = PIECES[i]!;
    return [centre[0] - middle[0], centre[1] - middle[1], centre[2] - middle[2]];
  });
  const drawn = AREAS[area].map((i) => build(i, false));
  return Object.fromEntries((['steel', 'paint', 'glazing', 'glass'] as const).flatMap((finish) => {
    const shapes = drawn.map((d) => d[finish]);
    return shapes.some(Boolean) ? [[finish, join(shapes, offsets)]] : [];
  }));
}

export type Name = number | keyof typeof WHEEL;
export type Shapes = Partial<Record<Finish, Shape>>;

export function build(name: Name, close: boolean): Shapes {
  const drawn = typeof name === 'number' ? PIECES[name]!.draw(close) : WHEEL[name](close);
  const origin: V3 = typeof name === 'number' ? PIECES[name]!.centre : [0, 0, 0];
  return Object.fromEntries(
    Object.entries(drawn).filter(([, d]) => d.triangles > 0).map(([finish, d]) => [finish, d.shape(origin)]),
  );
}
