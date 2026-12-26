/**
 * The front of Parkway Parade on Marine Parade Road, after photographs of August 2023: beside the white
 * office tower a tall screen of dark brown glass in a pale grid, over a glass canopy with a red and white
 * edge, and to the right a blank wall of pale panels over a stone beam. The rest of the building follows
 * the usual rules. Where the parts meet is read off the photos; the heights are guesses.
 */
import type { Site } from '../generic.ts';
import type { Paint, V3 } from '../mesh.ts';
import type { P } from '../shape.ts';
import type { Landmark } from './index.ts';
import { groundAt, paint } from './kit.ts';

const PANELS = paint('#e9e8e5');
const JOINT = paint('#a9a8a5');
const GRID = paint('#c9c6bf');
const GLASS: Paint = { facade: 'curtain', colour: '#a58a74', accent: 'charcoal', seed: 3 };
const STONE = paint('#b7a68f');
const STEEL = paint('#8e8f8e');
const RED = paint('#c23340');
const WHITE = paint('#e8e4dc');

/** The front on the map, from the foot of the tower to the corner by the side street, in world metres. */
const FROM: P = [6017, -1659];
const TO: P = [5953.4, -1615.4];
/** Heights above the ground, and metres along the front to where the glass ends. */
const [LOW, HIGH, GLAZED] = [6.4, 25.9, 43];

function build(site: Site): void {
  const { mesh, details } = site;
  const long = Math.hypot(TO[0] - FROM[0], TO[1] - FROM[1]);
  const [ux, uz] = [(TO[0] - FROM[0]) / long, (TO[1] - FROM[1]) / long];
  const y = groundAt(site, FROM[0] + site.dx, FROM[1] + site.dz);
  // Out towards the road, which lies to the right of someone who walks from the tower to the corner.
  const [nx, nz] = [-uz, ux];
  const at = (s: number, out: number): P => [FROM[0] + site.dx + ux * s + nx * out, FROM[1] + site.dz + uz * s + nz * out];
  const up = (s: number, out: number, h: number): V3 => { const [x, z] = at(s, out); return [x, y + h, z]; };
  /** A block on the front, between two places along it, two depths and two heights. */
  const block = (to: typeof mesh, s0: number, s1: number, o0: number, o1: number, h0: number, h1: number, p: Paint): void => {
    const [x, z] = at((s0 + s1) / 2, (o0 + o1) / 2);
    to.box(x, z, ux, uz, s1 - s0, o1 - o0, y + h0, y + h1, p, p, true);
  };

  // The glass, a little in front of the building, with solid ends.
  block(mesh, 0, GLAZED, -0.4, 0.8, LOW, HIGH, STEEL);
  mesh.wall(at(0, 0.84), at(GLAZED, 0.84), y + LOW + 0.3, y + HIGH - 0.3, GLASS, { storeys: 7 });
  const columns = 18;
  for (let i = 0; i <= columns; i++) block(details, (GLAZED * i) / columns - 0.05, (GLAZED * i) / columns + 0.05, 0.84, 0.94, LOW, HIGH, GRID);
  for (let i = 0; i <= 9; i++) block(details, 0, GLAZED, 0.84, 0.93, LOW + ((HIGH - LOW - 0.1) * i) / 9, LOW + ((HIGH - LOW - 0.1) * i) / 9 + 0.1, GRID);

  // The canopy: glass on steel, with a red and white edge.
  mesh.quad(up(GLAZED, 0.8, 5.9), up(0, 0.8, 5.9), up(0, 6.2, 5.2), up(GLAZED, 6.2, 5.2), STEEL);
  mesh.quad(up(0, 0.8, 5.8), up(GLAZED, 0.8, 5.8), up(GLAZED, 6.2, 5.1), up(0, 6.2, 5.1), STEEL);
  block(mesh, 0, GLAZED, 6.1, 6.3, 4.6, 5.3, RED);
  block(details, 0, GLAZED, 6.3, 6.34, 4.72, 4.95, WHITE);
  for (let i = 0; i <= 6; i++) {
    const s = 0.4 + ((GLAZED - 0.8) * i) / 6;
    details.tube([up(s, 6.1, 5.2), up(s, 0.9, 8.2)], 0.05, 4, STEEL);
  }

  // The blank wall of panels.
  const [a, b] = [GLAZED + 0.6, long];
  block(mesh, a, b, -0.4, 0.55, LOW, HIGH + 0.3, PANELS);
  block(mesh, a, b, -0.4, 0.75, LOW - 1.5, LOW, STONE);
  for (let i = 1; i < 8; i++) block(details, a + ((b - a) * i) / 8 - 0.03, a + ((b - a) * i) / 8 + 0.03, 0.55, 0.57, LOW, HIGH, JOINT);
  for (let h = LOW + 1.3; h < HIGH; h += 1.3) block(details, a, b, 0.55, 0.565, h, h + 0.04, JOINT);
}

export default {
  models: [{ name: 'Front of Parkway Parade', tile: '140_123', build }],
} satisfies Landmark;
