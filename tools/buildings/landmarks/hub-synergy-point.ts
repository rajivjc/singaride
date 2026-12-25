/**
 * The folded teal metal panels round the low part of Hub Synergy Point on Anson Road.
 * The building itself is in surveys/anson-road.json.
 *
 * Looked at in street photos of July 2023. How far each panel is folded is a guess.
 */
import type { Site } from '../generic.ts';
import { Face } from '../relief.ts';
import { orient } from '../shape.ts';
import { lowest } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { paint } from './kit.ts';

const [TILE, ID] = ['114_111', '753cb8d4'];
const TEALS = ['#2b655f', '#33736c', '#255751', '#3a7f77', '#2d6a63'].map((colour) => paint(colour));
/** Above the ground, from the open ground floor to the roof of the low part. */
const [LOW, HIGH] = [4.3, 18.5];

function folds(site: Site): void {
  const { mesh } = site;
  const ring = orient(site.city.outline(TILE, ID, 0));
  const g = lowest(site, ring);
  let seed = 23;
  const chance = (): number => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
  ring.forEach((a, i) => {
    const f = new Face(mesh, a, ring[(i + 1) % ring.length]!);
    if (f.length < 1.5) return;
    const [columns, rows] = [Math.max(1, Math.round(f.length / 2.3)), 4];
    const [w, h] = [f.length / columns, (HIGH - LOW) / rows];
    for (let c = 0; c < columns; c++) {
      for (let r = 0; r < rows; r++) {
        const [u, y] = [c * w, g + LOW + r * h];
        // Four slopes that meet in a point away from the middle.
        const top = f.at(u + w * (0.25 + chance() * 0.5), y + h * (0.25 + chance() * 0.5), 0.45 + chance() * 0.35);
        const corners = [f.at(u, y, 0.3), f.at(u + w, y, 0.3), f.at(u + w, y + h, 0.3), f.at(u, y + h, 0.3)];
        corners.forEach((p, k) => mesh.sheet([[p, corners[(k + 1) % 4]!], [top, top]], TEALS[Math.floor(chance() * TEALS.length)]!));
      }
    }
  });
}

export default { models: [{ name: 'Hub Synergy Point, panels', tile: TILE, build: folds }] } satisfies Landmark;
