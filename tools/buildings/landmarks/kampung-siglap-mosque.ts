/**
 * The minaret of the mosque in Kampung Siglap, on Marine Parade Road: a square red tower with pale
 * corners and two small tiled roofs, after one photograph of August 2023. Its place within the outline and
 * its height are read off that photo and are guesses. The prayer hall is in surveys/marine-parade-road.json.
 */
import { Place } from '../chinese.ts';
import type { Site } from '../generic.ts';
import type { V3 } from '../mesh.ts';
import type { Landmark } from './index.ts';
import { groundAt, paint } from './kit.ts';

const RED = paint('#b0453f');
const PALE = paint('#e6dfd2');
const TILES = paint('#a5493a', 'roof');
const DARK = paint('#4a3a34');
const MIDDLE = { x: 8543.5, z: -2503, ux: 0.985, uz: 0.174 };
const [WIDE, HIGH] = [3.6, 18];

function build(site: Site): void {
  const { mesh, details } = site;
  const [x, z] = [MIDDLE.x + site.dx, MIDDLE.z + site.dz];
  const at = new Place(x, z, groundAt(site, x, z), MIDDLE.ux, MIDDLE.uz);
  const half = WIDE / 2;
  const roof = (size: number, y: number, rise: number): void => {
    const ring = at.ring(size, size);
    mesh.floor(ring, at.y + y, PALE, [], true);
    mesh.walls(ring, at.y + y, at.y + y + 0.2, DARK);
    mesh.pyramid(ring, at.y + y + 0.2, at.at(0, 0, y + 0.2 + rise) as V3, TILES);
  };
  at.box(mesh, 0, 0, WIDE, WIDE, 0, HIGH, RED);
  for (const u of [-1, 1]) for (const v of [-1, 1]) at.box(mesh, u * half, v * half, 0.5, 0.5, 0, HIGH, PALE);
  for (let y = 4.5; y < HIGH; y += 4.4) at.box(mesh, 0, 0, WIDE + 0.24, WIDE + 0.24, y, y + 0.35, PALE);
  // An open lantern between the two roofs.
  roof(WIDE + 2.2, HIGH, 1.1);
  at.box(mesh, 0, 0, WIDE * 0.55, WIDE * 0.55, HIGH + 0.7, HIGH + 2.6, DARK);
  for (const u of [-1, 1]) for (const v of [-1, 1]) at.box(details, u * WIDE * 0.32, v * WIDE * 0.32, 0.22, 0.22, HIGH + 0.6, HIGH + 2.6, PALE);
  roof(WIDE * 0.95, HIGH + 2.6, 1.3);
  at.box(mesh, 0, 0, 0.12, 0.12, HIGH + 3.8, HIGH + 5.6, PALE);
}

export default {
  models: [{ name: 'Minaret in Kampung Siglap', tile: '150_126', build }],
} satisfies Landmark;
