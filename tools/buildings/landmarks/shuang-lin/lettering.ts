/**
 * Name boards with real characters. The outlines in characters.json come from Noto Serif TC
 * Black (SIL Open Font License 1.1), thinned to a few points for each curve. Only
 * the characters on the monastery's own boards are kept.
 */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Place } from '../../chinese.ts';
import type { Mesh, Paint } from '../../mesh.ts';
import { orient, toRing, triangulate, type P } from '../../shape.ts';

/** For each character a list of shapes, each an outline and then its holes, as x and y from 0 to 1. */
const CHARACTERS = JSON.parse(await readFile(join(import.meta.dirname, 'characters.json'), 'utf8')) as Record<string, number[][][]>;

/** Writes from right to left, as on the boards, or downwards. `text` is in reading order. Centred on (u, h). */
export function characters(mesh: Mesh, at: Place, text: string, u: number, h: number, v: number, size: number, ink: Paint, down = false): void {
  [...text].forEach((c, i) => {
    const shapes = CHARACTERS[c];
    if (!shapes) throw new Error(`No outline for ${c}. Add it to characters.json.`);
    const step = (i - (text.length - 1) / 2) * size * 1.12;
    const [u0, h0] = [u - size / 2 - (down ? 0 : step), h - size * 0.38 - (down ? step : 0)];
    for (const [outer, ...holes] of shapes) {
      const [ring, inner] = [orient(toRing(outer!)), holes.map((r) => orient(toRing(r), true))];
      const first = mesh.position.length / 3;
      for (const [x, y] of [ring, ...inner].flat() as P[]) mesh.vertex(at.at(u0 + x * size, v, h0 + y * size), [0, 0], ink);
      for (const [a, b, d] of triangulate(ring, inner)) mesh.triangle(first + a, first + d, first + b);
    }
  });
}
