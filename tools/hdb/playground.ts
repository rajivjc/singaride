/** The playground between the blocks: a soft floor, a tower with a slide, swings and a spring horse. */
import type { Site } from '../buildings/generic.ts';
import { hash, pick } from '../buildings/look.ts';
import type { Paint, V3 } from '../buildings/mesh.ts';
import { circle, contains, rectangle, type P } from '../buildings/shape.ts';
import { DARK, plain, sidesOf, streetClear } from './kit.ts';
import type { Playground } from './plan.ts';

const COLOURS = [['#c04a3a', '#d9a530', '#2f6f9f'], ['#2f7f78', '#d98a3a', '#b8453f'], ['#3f6fa8', '#d3b03a', '#4f8a4b']];
const FLOORS = ['#a9563f', '#4d7f8f', '#6f9a5c'];

export function drawPlayground(play: Playground, site: Site, solid: (x: number, z: number) => boolean): void {
  const { mesh, details } = site;
  const h = hash(play.id);
  const [red, yellow, blue] = pick(COLOURS, h).map(plain) as [Paint, Paint, Paint];
  const outline = play.outline;
  const open = (x: number, z: number, r: number): boolean => Array.from({ length: 8 }, (_, i) => (i / 8) * Math.PI * 2)
    .every((a) => !solid(x + Math.cos(a) * r, z + Math.sin(a) * r) && streetClear(site, x + Math.cos(a) * r + site.dx, z + Math.sin(a) * r + site.dz, 0.3));
  // The middle of the mapped spot, or the nearest place beside it with room.
  let spot: { x: number; z: number; r: number } | null = null;
  for (const r of [6.5, 5, 3.8]) {
    for (let d = 0; d <= 12 && !spot; d += 1.5) {
      for (let k = 0; k < 10 && !spot; k++) {
        const [x, z]: P = [play.at[0] + Math.cos(k * 0.628) * d, play.at[1] + Math.sin(k * 0.628) * d];
        if ((!outline || contains(outline, x, z)) && !solid(x, z) && open(x, z, r)) spot = { x, z, r };
      }
    }
    if (spot) break;
  }
  if (!spot) return;
  const { r } = spot;
  const [x, z] = [spot.x + site.dx, spot.z + site.dz];
  const y = site.city.groundAt(spot.x, spot.z) + 0.03;
  const turn = (h % 628) / 100;
  const [ux, uz] = [Math.cos(turn), Math.sin(turn)];
  const at = (u: number, v: number): P => [x + ux * u - uz * v, z + uz * u + ux * v];
  const up = (u: number, v: number, t: number): V3 => [at(u, v)[0], y + t, at(u, v)[1]];
  const rod = (from: V3, to: V3, thick: number, p: Paint, into = details): void => into.tube([from, to], thick, 5, p);

  mesh.floor(circle(x, z, r, 20), y + 0.03, plain(pick(FLOORS, h >>> 4)));
  mesh.floor(circle(...at(-r * 0.3, r * 0.2), r * 0.42, 14), y + 0.045, plain(pick(FLOORS, (h >>> 4) + 1)));
  for (const s of sidesOf(circle(x, z, r, 20))) details.box((s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2, s.nz, -s.nx, s.length, 0.14, y, y + 0.1, DARK);

  // The tower: four posts, a deck, a roof, a slide down one side and a ladder up another.
  const [tu, tv] = [-r * 0.25, -r * 0.15];
  const deck = 1.5;
  for (const [a, b] of [[-0.8, -0.8], [0.8, -0.8], [0.8, 0.8], [-0.8, 0.8]] as const) {
    const [px, pz] = at(tu + a, tv + b);
    mesh.walls(circle(px, pz, 0.08, 5), y, y + 3.2, blue);
  }
  mesh.prism(rectangle(...at(tu, tv), ux, uz, 0.85, 0.85), y + deck - 0.1, y + deck, yellow, yellow, true);
  mesh.pyramid(rectangle(...at(tu, tv), ux, uz, 1.15, 1.15), y + 3.1, up(tu, tv, 4.1), red);
  mesh.floor(rectangle(...at(tu, tv), ux, uz, 1.15, 1.15), y + 3.1, red, [], true);
  for (const b of [-0.82, 0.82]) details.box(...at(tu, tv + b), ux, uz, 1.5, 0.05, y + deck + 0.1, y + deck + 0.75, b < 0 ? yellow : red);
  const slide = [[0.85, deck], [1.5, deck * 0.72], [2.4, deck * 0.28], [3, 0.25], [3.5, 0.2]] as const;
  for (const side of [-0.32, 0.32]) mesh.sheet(slide.map(([u, t]) => [up(tu + u, tv + side, t), up(tu + u, tv + side, t + 0.2)]), red, [0.1, 0.1], true);
  mesh.sheet(slide.map(([u, t]) => [up(tu + u, tv - 0.32, t), up(tu + u, tv + 0.32, t)]), yellow, [0.1, 0.1], true);
  for (const side of [-0.35, 0.35]) rod(up(tu - 1.5, tv + side, 0), up(tu - 0.85, tv + side, deck + 0.5), 0.04, blue, mesh);
  for (let i = 1; i < 6; i++) rod(up(tu - 1.5 + i * 0.13, tv - 0.35, i * 0.3), up(tu - 1.5 + i * 0.13, tv + 0.35, i * 0.3), 0.03, yellow);

  if (r > 4.5) {
    // Two swings on a frame.
    const [su, sv] = [r * 0.3, r * 0.5];
    for (const e of [-1.6, 1.6]) for (const lean of [-0.7, 0.7]) rod(up(su + e, sv + lean, 0), up(su + e, sv, 2.3), 0.05, blue, mesh);
    rod(up(su - 1.6, sv, 2.3), up(su + 1.6, sv, 2.3), 0.05, blue);
    for (const e of [-0.75, 0.75]) {
      for (const k of [-0.2, 0.2]) rod(up(su + e + k, sv, 2.3), up(su + e + k, sv, 0.5), 0.015, DARK);
      details.box(...at(su + e, sv), ux, uz, 0.46, 0.2, y + 0.46, y + 0.5, red, red, true);
    }
  }
  // A horse on a spring.
  const [hu, hv] = [r * 0.35, -r * 0.55];
  mesh.walls(circle(...at(hu, hv), 0.12, 6), y, y + 0.5, DARK);
  details.box(...at(hu, hv), ux, uz, 0.85, 0.22, y + 0.5, y + 0.85, yellow, yellow, true);
  details.box(...at(hu + 0.38, hv), ux, uz, 0.22, 0.2, y + 0.8, y + 1.25, yellow, red, true);
}
