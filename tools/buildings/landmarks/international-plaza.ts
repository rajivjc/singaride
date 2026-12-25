/**
 * The chequered metal front of the low part of International Plaza on Anson Road: between
 * white bands, dark gaps behind upright slats take turns with closed grey panels.
 * The building itself is in surveys/anson-road.json.
 *
 * Looked at in street photos of July 2023. The size of the panels is a guess.
 */
import type { Site } from '../generic.ts';
import { Face } from '../relief.ts';
import { orient } from '../shape.ts';
import { lowest } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { paint } from './kit.ts';

const [TILE, ID] = ['114_112', 'b1b5fae1'];
const [DARK, SLAT, PANEL] = [paint('#3f454a'), paint('#c3c7ca'), paint('#a3a9ad')];
/** Above the ground, from the open ground floor to the roof of the low part. */
const [LOW, HIGH, ROWS] = [6, 26.8, 7];
const [WIDE, SLATS] = [2.5, 6];

function chequers(site: Site): void {
  const { mesh } = site;
  const ring = orient(site.city.outline(TILE, ID));
  const g = lowest(site, ring);
  const high = (HIGH - LOW) / ROWS;
  let count = 0;
  ring.forEach((a, i) => {
    const f = new Face(mesh, a, ring[(i + 1) % ring.length]!);
    if (f.length < 1.5) return;
    const columns = Math.max(1, Math.round(f.length / WIDE));
    const w = f.length / columns;
    for (let c = 0; c < columns; c++, count++) {
      for (let r = 0; r < ROWS; r++) {
        const [u, y0] = [c * w, g + LOW + r * high + 0.45];
        const y1 = y0 + high - 0.9;
        if ((count + r) % 2) {
          f.flat(u + 0.04, u + w - 0.04, y0, y1, 0.1, PANEL);
          continue;
        }
        f.flat(u, u + w, y0, y1, 0.1, DARK);
        for (let s = 0; s < SLATS; s++) {
          const at = u + ((s + 0.5) * w) / SLATS;
          f.flat(at - 0.08, at + 0.08, y0, y1, 0.22, SLAT);
        }
      }
    }
  });
}

export default { models: [{ name: 'International Plaza, metal front', tile: TILE, build: chequers }] } satisfies Landmark;
