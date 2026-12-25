/** Walls with openings of any size in any place, for fronts that don't repeat, and a few shapes to put on them. */
import type { Paint, V3 } from './mesh.ts';
import { Face } from './relief.ts';
import type { P } from './shape.ts';

export interface Hole {
  /** Middle of the opening along the wall, and its width. */
  at: number;
  wide: number;
  /** Heights of its foot and top above the ground. */
  low: number;
  high: number;
  /** Half round at the top. */
  arch?: boolean;
  /** How far back it goes, and what is there. Nothing when left out. */
  deep?: number;
  fill?: Paint;
}

/** The outline of an opening from its left foot over the top to its right foot. */
const outline = (h: Hole, steps: number): P[] => {
  const r = h.wide / 2;
  if (!h.arch) return [[h.at - r, h.low], [h.at - r, h.high], [h.at + r, h.high], [h.at + r, h.low]];
  const round = Array.from({ length: steps + 1 }, (_, k): P => {
    const a = Math.PI * (1 - k / steps);
    return [h.at + Math.cos(a) * r, h.high - r + Math.sin(a) * r];
  });
  return [[h.at - r, h.low], ...round, [h.at + r, h.low]];
};

/**
 * A flat wall on `f` from u0 to u1 and from low to high above `ground`, `out` in front of the face,
 * with openings cut through it. Its ends and top are closed for `thick` metres back.
 */
export function cutWall(f: Face, ground: number, [u0, u1]: P, [low, high]: P, wall: Paint, holes: Hole[], o: { out?: number; thick?: number; side?: Paint; steps?: number } = {}): void {
  const { out = 0, thick = 0.35, side = wall, steps = 8 } = o;
  const { mesh } = f;
  const at = (u: number, y: number, d = out): V3 => f.at(u, ground + y, d);
  const levels = [...new Set([low, high, ...holes.flatMap((h) => [h.low, h.high])])].filter((y) => y >= low && y <= high).sort((a, b) => a - b);
  for (let i = 0; i + 1 < levels.length; i++) {
    const [y0, y1] = [levels[i]!, levels[i + 1]!];
    let u = u0;
    for (const h of holes.filter((h) => h.low < y1 - 1e-6 && h.high > y0 + 1e-6).sort((a, b) => a.at - b.at)) {
      f.flat(u, h.at - h.wide / 2, ground + y0, ground + y1, out, wall);
      u = h.at + h.wide / 2;
    }
    f.flat(u, u1, ground + y0, ground + y1, out, wall);
  }
  for (const h of holes) {
    const deep = h.deep ?? thick;
    const edge = outline(h, steps);
    for (let i = 0; i + 1 < edge.length; i++) {
      const [a, b] = [edge[i]!, edge[i + 1]!];
      mesh.panel(at(...a, out - deep), at(...b, out - deep), at(...b), at(...a), side);
      if (h.arch && i && i + 2 < edge.length) mesh.panel(at(...a), at(...b), at(b[0], h.high), at(a[0], h.high), wall);
    }
    const r = h.wide / 2;
    if (h.low > low) mesh.panel(at(h.at - r, h.low), at(h.at + r, h.low), at(h.at + r, h.low, out - deep), at(h.at - r, h.low, out - deep), side);
    if (h.fill) f.flat(h.at - r, h.at + r, ground + h.low, ground + h.high, out - deep, h.fill);
  }
  mesh.panel(at(u0, low, out - thick), at(u0, low), at(u0, high), at(u0, high, out - thick), wall);
  mesh.panel(at(u1, low), at(u1, low, out - thick), at(u1, high, out - thick), at(u1, high), wall);
  mesh.panel(at(u0, high), at(u1, high), at(u1, high, out - thick), at(u0, high, out - thick), wall);
}

/** A moulding round the top of an arched opening. */
export function archTrim(f: Face, ground: number, h: Hole, thick: number, out: number, p: Paint): void {
  const r = h.wide / 2 + thick / 2;
  f.mesh.tube(Array.from({ length: 11 }, (_, k): V3 => {
    const a = Math.PI * (1 - k / 10);
    return f.at(h.at + Math.cos(a) * r, ground + h.high - h.wide / 2 + Math.sin(a) * r, out);
  }), thick / 2, 5, p);
}

/** A round plate on a wall, or a ring when `inner` is given. */
export function roundel(f: Face, u: number, y: number, r: number, out: number, p: Paint, inner = 0): void {
  const row = (k: number): V3[] => Array.from({ length: 21 }, (_, i) => f.at(u + Math.cos((i / 10) * Math.PI) * k, y + Math.sin((i / 10) * Math.PI) * k, out));
  f.mesh.sheet([row(r), row(inner)], p, [1, 1], true);
}

/** A pointed plate, such as a merlon. */
export function spike(f: Face, u0: number, u1: number, y0: number, y1: number, d0: number, d1: number, p: Paint): void {
  const m = (u0 + u1) / 2;
  const side = (a: V3, b: V3, c: V3): void => {
    const i = f.mesh.vertex(a, [0, 0], p);
    f.mesh.vertex(b, [1, 0], p);
    f.mesh.vertex(c, [0.5, 1], p);
    f.mesh.triangle(i, i + 1, i + 2);
  };
  side(f.at(u0, y0, d1), f.at(u1, y0, d1), f.at(m, y1, d1));
  side(f.at(u1, y0, d0), f.at(u0, y0, d0), f.at(m, y1, d0));
  f.mesh.panel(f.at(u0, y0, d0), f.at(u0, y0, d1), f.at(m, y1, d1), f.at(m, y1, d0), p);
  f.mesh.panel(f.at(u1, y0, d1), f.at(u1, y0, d0), f.at(m, y1, d0), f.at(m, y1, d1), p);
}
