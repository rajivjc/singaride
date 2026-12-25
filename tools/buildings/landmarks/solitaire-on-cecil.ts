/**
 * The thin crossing lines on the glass of Solitaire on Cecil, which make tall diamonds.
 * The building itself is in surveys/cecil-street.json.
 *
 * Looked at in street photos of July 2023, when only the lower storeys could be seen
 * behind a hoarding. That the lines go on to the roof is a guess.
 */
import type { Site } from '../generic.ts';
import { Face } from '../relief.ts';
import { orient } from '../shape.ts';
import { lowest } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { paint } from './kit.ts';

const [TILE, ID] = ['115_114', 'af9f18ff'];
const LINE = paint('#5d6f6c');
/** Above the ground, from the top of the lobby to the roof. */
const [LOW, HIGH] = [6, 79.5];
/** How wide a diamond is, how far a line moves sideways for each metre up, and half its thickness. */
const [WIDE, LEAN, HALF] = [3.4, 0.6, 0.09];

function diamonds(site: Site): void {
  const { mesh } = site;
  const ring = orient(site.city.outline(TILE, ID));
  const g = lowest(site, ring);
  ring.forEach((a, i) => {
    const f = new Face(mesh, a, ring[(i + 1) % ring.length]!);
    if (f.length < 8) return;
    const run = (HIGH - LOW) * LEAN;
    for (let u = -run + WIDE / 2; u < f.length; u += WIDE) {
      // Cut the line off where the wall ends.
      const from = Math.max(0, -u / LEAN);
      const to = Math.min(HIGH - LOW, (f.length - u) / LEAN);
      if (to - from < 1) continue;
      for (const mirror of [false, true]) {
        const at = (up: number, side: number) => {
          const v = Math.min(f.length, Math.max(0, u + up * LEAN + side));
          return f.at(mirror ? f.length - v : v, g + LOW + up, 0.3);
        };
        const s = mirror ? -HALF : HALF;
        mesh.sheet([[at(from, -s), at(from, s)], [at(to, -s), at(to, s)]], LINE);
      }
    }
  });
}

export default { models: [{ name: 'Solitaire on Cecil, lines', tile: TILE, build: diamonds }] } satisfies Landmark;
