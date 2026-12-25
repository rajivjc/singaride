/**
 * The white stepped hall on Beach Road, once a club for soldiers, between the two old
 * army blocks of South Beach. It is missing from the map, so its place and size are
 * read from street photos of July 2023 and may be a few metres off.
 */
import { WallFace } from '../arches.ts';
import type { Site } from '../generic.ts';
import type { P } from '../shape.ts';
import type { Landmark } from './index.ts';
import { groundAt, mast, paint } from './kit.ts';

const WHITE = paint('#e3e2de');
const TRIM = paint('#77756f');
const METAL = paint('#6f8588');
const DARK = paint('#2c3436');
const ROOF = paint('#c9c8c3', 'roof');

/** The north end of the front, in tile metres, and the way the front runs, seen from Beach Road. */
const FROM: P = [50.7, 113.5];
const RUN: P = [-0.53, 0.848];
const WIDE = 31;
const DEEP = 26;
const MIDDLE = 15.8;

function hall(site: Site): void {
  const { mesh, details } = site;
  const at = (s: number, out: number): P => [FROM[0] + RUN[0] * s - RUN[1] * out, FROM[1] + RUN[1] * s + RUN[0] * out];
  const y = groundAt(site, ...at(MIDDLE, 0));
  const front = new WallFace(at(0, 0), at(WIDE, 0), y);

  // Three tiers, each a little narrower and further back.
  const tiers = [[5, 26.6, 4.7, 0], [5.4, 26.2, 8, -0.5], [7.5, 24.1, 11.1, -1]] as const;
  let below = -0.5;
  for (const [s0, s1, top, out] of tiers) {
    front.block(mesh, s0, s1, below, top, out, WHITE, -DEEP + (s0 - 5));
    front.block(mesh, s0 - 0.1, s1 + 0.1, top - 0.35, top + 0.05, out + 0.12, TRIM, out - 0.4);
    front.block(mesh, s0 - 0.12, s0 + 0.3, top - 0.3, top + 0.05, out - 0.4, TRIM, -DEEP);
    front.block(mesh, s1 - 0.3, s1 + 0.12, top - 0.3, top + 0.05, out - 0.4, TRIM, -DEEP);
    below = top - 0.2;
  }
  front.block(mesh, 10, 21.6, 11, 12.2, -3, WHITE, -DEEP + 4);
  front.block(mesh, 9.8, 21.8, 12.2, 12.35, -2.8, ROOF, -DEEP + 3.8);

  // Garden walls with arched gates at both ends.
  for (const [s0, s1, s] of [[0, 5, 2.6], [26.6, WIDE, 28.8]] as const) {
    front.pierced(mesh, details, s0, s1, 0, 4.4, [
      { s, y: 0.35, width: 2.8, height: 3.2, kind: 'round', deep: 0.4, fill: DARK, bars: { across: 7, up: 4, paint: METAL } },
    ], WHITE, TRIM);
    front.block(mesh, s0, s1, -0.5, 4.4, -0.42, WHITE, -0.7);
    front.block(mesh, s0 - 0.1, s1 + 0.1, 4.35, 4.75, 0.12, TRIM, -0.8);
  }
  front.block(mesh, 0, WIDE, -0.5, 0.35, 0.1, TRIM, 0);

  // The tall middle, with a stepped head, a grey outline and one long window.
  const steps = [[2.95, 11.2], [2.3, 11.6], [1.3, 12]] as const;
  for (const [half, top] of steps) {
    front.block(mesh, MIDDLE - half, MIDDLE + half, 0.3, top, 0.4, WHITE, -1.6);
    front.block(mesh, MIDDLE - half - 0.08, MIDDLE + half + 0.08, top - 0.3, top + 0.06, 0.52, TRIM, -1.6);
  }
  for (const s of [-1, 1]) {
    front.block(mesh, MIDDLE + s * 2.8 - 0.2, MIDDLE + s * 2.8 + 0.2, 4.7, 11.2, 0.5, TRIM, 0);
    front.block(mesh, MIDDLE + s * 3.3 - 0.35, MIDDLE + s * 3.3 + 0.35, 4.4, 5, 0.45, TRIM, 0);
  }
  front.block(mesh, MIDDLE - 0.85, MIDDLE + 0.85, 0.35, 10.7, 0.48, TRIM, 0.3);
  front.block(mesh, MIDDLE - 1.5, MIDDLE + 1.5, 0.35, 1.6, 0.6, TRIM, 0.3);
  front.block(mesh, MIDDLE - 0.55, MIDDLE + 0.55, 1.7, 10.4, 0.54, METAL, 0.4);
  for (const [low, high] of [[1.9, 4], [4.9, 7.4], [8.9, 10.2]] as const) {
    for (const s of [-0.34, 0, 0.34]) front.block(mesh, MIDDLE + s - 0.1, MIDDLE + s + 0.1, low, high, 0.57, DARK, 0.5);
  }
  mast(mesh, ...at(MIDDLE, -3.4), y + 12.3, 3.4, 0.07, METAL);

  // Small windows: slits below, one at each end of the second tier, and anchors of iron.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const s = MIDDLE + side * (3.9 + i * 0.85);
      front.block(details, s - 0.07, s + 0.07, 1.7, 2.35, 0.03, DARK);
    }
    const s = MIDDLE + side * 9.4;
    front.block(mesh, s - 0.42, s + 0.42, 5.6, 7.3, -0.46, METAL, -0.5);
    for (const [k, top, out] of [[6, 6.8, -0.5], [5.6, 10.1, -1]] as const) {
      const m = MIDDLE + side * k;
      front.block(details, m - 0.05, m + 0.05, top - 0.8, top, out + 0.06, DARK, out);
      front.block(details, m - 0.16, m + 0.16, top - 0.06, top + 0.04, out + 0.06, DARK, out);
    }
  }

  // The long sides. Only their first windows show in the photos, so the rest repeats them.
  const sides = [
    new WallFace(at(26.6, 0), at(26.6, -DEEP), y),
    new WallFace(at(5, -DEEP), at(5, 0), y),
  ];
  for (const face of sides) {
    for (let s = 3; s < DEEP - 2; s += 3.3) {
      for (const [low, out] of [[1.6, 0], [5.5, -0.4], [8.9, -2.5]] as const) {
        face.block(mesh, s - 0.55, s + 0.55, low, low + 1.5, out + 0.04, METAL, out);
        for (const x of [-0.27, 0.27]) face.block(details, s + x - 0.22, s + x + 0.22, low + 0.08, low + 1.42, out + 0.06, DARK, out);
      }
    }
  }
}

export default {
  models: [{ name: 'White hall at South Beach', tile: '119_120', build: hall }],
} satisfies Landmark;
