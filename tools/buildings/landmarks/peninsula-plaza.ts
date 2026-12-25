/** The fins of Peninsula Plaza. Its walls, shops and windows come from surveys/coleman-street.json. */
import type { Site } from '../generic.ts';
import type { Paint, V3 } from '../mesh.ts';
import { Face } from '../relief.ts';
import type { P } from '../shape.ts';
import type { Landmark } from './index.ts';
import { paint } from './kit.ts';

const FIN = paint('#dedcd2');
const WALL = paint('#d5d4cd');
const GLASS = paint('#6d94b4', 'curtain');
const LEAVES = paint('#7d9440', 'planting', 'planting');
const STRIPED = paint('#b4b65e');
/** What stands behind the glass of the rounded frames. The real ones carry shop posters. */
const PANELS = ['#7fb3a5', '#3f474c', '#c9c4b4', '#54707c', '#a8473e'].map((colour) => paint(colour));

/** How far the piers stand out, and the heights of the bays' lower and upper ends, and of the roof edge. */
const [OUT, LOW, HIGH, ROOF] = [0.75, 6, 15, 18.8];

/** A flat bar standing out from a wall, between two points on it given as [along, up]. */
function bar(face: Face, [u0, y0]: P, [u1, y1]: P, wide: number, deep: number, p: Paint): void {
  const length = Math.hypot(u1 - u0, y1 - y0);
  const [du, dy] = [((y1 - y0) / length) * (wide / 2), (-(u1 - u0) / length) * (wide / 2)];
  // A little longer than asked, so that bars close where they meet.
  const [eu, ey] = [((u1 - u0) / length) * 0.07, ((y1 - y0) / length) * 0.07];
  const at = (s: number, end: 0 | 1, out: number): V3 => face.at(end ? u1 + eu + du * s : u0 - eu + du * s, end ? y1 + ey + dy * s : y0 - ey + dy * s, out);
  face.mesh.panel(at(-1, 0, deep), at(1, 0, deep), at(1, 1, deep), at(-1, 1, deep), p);
  face.mesh.panel(at(-1, 0, 0), at(-1, 0, deep), at(-1, 1, deep), at(-1, 1, 0), p);
  face.mesh.panel(at(1, 0, deep), at(1, 0, 0), at(1, 1, 0), at(1, 1, deep), p);
}

/** The pale front of one bay: slim piers that flare into the arch below and into the round corners of the opening above. */
function frame(face: Face, from: number, wide: number, y: number): void {
  const [l, r] = [from + 0.5, from + wide - 0.5];
  const { mesh } = face;
  const share = (u: number, reach: number): number => 1 - Math.sqrt(1 - Math.max(0, 1 - Math.min(u - l, r - u) / reach) ** 2);
  const arch = (u: number): number => y + 4.55 - 1.7 * share(u, 1.9);
  const sill = (u: number): number => y + LOW + 1.1 * share(u, 1.1);
  const corner = [0, 0.08, 0.3, 0.65, 1.1, 1.9];
  const us = [...corner.map((d) => l + d), ...[...corner].reverse().map((d) => r - d)];
  us.slice(1).forEach((b, i) => {
    const a = us[i]!;
    mesh.panel(face.at(a, arch(a), OUT), face.at(b, arch(b), OUT), face.at(b, sill(b), OUT), face.at(a, sill(a), OUT), WALL);
    mesh.panel(face.at(a, arch(a), 0), face.at(b, arch(b), 0), face.at(b, arch(b), OUT), face.at(a, arch(a), OUT), WALL);
    mesh.panel(face.at(a, sill(a), OUT), face.at(b, sill(b), OUT), face.at(b, sill(b), 0), face.at(a, sill(a), 0), WALL);
  });
  for (const [a, b, u, d0, d1] of [[from, l, l, OUT, 0], [r, from + wide, r, 0, OUT]] as const) {
    face.flat(a, b, y - 0.2, y + HIGH, OUT, WALL);
    for (const [h0, h1] of [[y - 0.2, arch(u)], [sill(u), y + HIGH]] as const) mesh.panel(face.at(u, h0, d0), face.at(u, h0, d1), face.at(u, h1, d1), face.at(u, h1, d0), WALL);
  }
  // Over the bay a row of slits between deep uprights, under the roof edge.
  face.block(from, from + wide, y + HIGH - 0.35, y + HIGH + 0.45, 0, OUT, WALL);
  for (let k = 0; k <= 4; k++) face.post(from + Math.max(0, (k * wide) / 4 - 0.42), from + Math.min(wide, (k * wide) / 4 + 0.42), y + HIGH + 0.45, y + ROOF - 0.6, 0, OUT, WALL);
}

/** What fills a bay: rows of windows in brown, and seven fins joined two by two over a pair of rounded frames. */
function bay(face: Face, from: number, wide: number, y: number, n: number): void {
  const [l, r] = [from + 0.5, from + wide - 0.5];
  for (const [y0, y1, up] of [[1.3, 2.3, 1], [3.6, 5.1, 2], [6.4, 7.9, 2]] as const) face.glass(l, r, y + LOW + y0, y + LOW + y1, 0.03, GLASS, [6, up]);
  const u = (k: number): number => l + 0.2 + (k * (r - l - 0.4)) / 6;
  const [bottom, joint, peak, top] = [y + LOW + 0.55, y + LOW + 2.9, y + LOW + 3.75, y + HIGH - 0.3];
  const deep = OUT - 0.08;
  for (const k of [1, 3, 5]) {
    bar(face, [u(k), bottom + 0.6], [u(k), top], 0.17, deep, FIN);
    for (const j of [k - 1, k + 1]) bar(face, j < k ? [u(j), peak] : [u(k), joint], j < k ? [u(k), joint] : [u(j), peak], 0.17, deep, FIN);
  }
  for (const k of [0, 2, 4, 6]) bar(face, [u(k), peak], [u(k), top], 0.17, deep, FIN);
  for (const [k, colour] of [[1, n], [3, n * 3 + 1]] as const) {
    const [a, b] = [u(k), u(k + 2)];
    face.flat(a, b, bottom + 0.1, joint - 0.25, deep * 0.6, PANELS[colour % PANELS.length]!);
    face.flat(a, b, joint - 0.55, joint - 0.25, deep * 0.6 + 0.02, PANELS[1]!);
    // The rounded lower edge.
    const c = 0.6;
    const curve: P[] = [[a, bottom + c], [a + c * 0.29, bottom + c * 0.29], [a + c, bottom], [b - c, bottom], [b - c * 0.29, bottom + c * 0.29], [b, bottom + c]];
    for (let i = 1; i < curve.length; i++) bar(face, curve[i - 1]!, curve[i]!, 0.2, deep, FIN);
  }
}

/** A bed along the kerb with tufts of long striped leaves. */
function bed(near: Face, from: number, to: number, out: number, y: number): void {
  near.block(from, to, y - 0.1, y + 0.3, out - 0.55, out + 0.55, LEAVES);
  for (let u = from + 0.3, i = 0; u < to - 0.2; u += 0.42, i++) {
    const d = out + (i % 2 ? 0.25 : -0.25);
    for (let k = 0; k < 6; k++) {
      const turn = k * 1.05 + i;
      const [s, t] = [Math.cos(turn), Math.sin(turn)];
      const [a, b] = [s * 0.05, t * 0.05];
      near.mesh.sheet([
        [near.at(u - b, y + 0.2, d + a), near.at(u + b, y + 0.2, d - a)],
        [near.at(u + s * 0.22 - b, y + 0.78, d + t * 0.22 + a), near.at(u + s * 0.22 + b, y + 0.78, d + t * 0.22 - a)],
        [near.at(u + s * 0.5, y + 0.62, d + t * 0.5), near.at(u + s * 0.5, y + 0.62, d + t * 0.5)],
      ], k % 2 ? STRIPED : LEAVES, [1, 1], true);
    }
  }
}

function peninsulaPlaza(site: Site): void {
  // The outline as the builder has cut it, so that the bays fall where its windows are.
  const block = site.city.blocks(116, 119).find((b) => b.feature.id.startsWith('636a7a2d'));
  if (!block) throw new Error('Peninsula Plaza is not on the map');
  const ring = block.ring.map(([x, z]): P => [x + site.dx, z + site.dz]);
  const { mesh } = site;
  ring.forEach((a, k) => {
    const face = new Face(site.mesh, a, ring[(k + 1) % ring.length]!);
    // Coleman Street to the south-west and North Bridge Road to the south-east.
    const towards = Math.max(face.nx * -0.5 + face.nz * 0.86, face.nx * 0.87 + face.nz * 0.49);
    if (face.length < 6 || towards < 0.97) return;
    const bays = Math.round(face.length / 7.6);
    const wide = face.length / bays;
    const y = block.ground;
    for (let i = 0; i < bays; i++) {
      frame(face, i * wide, wide, y);
      bay(face, i * wide, wide, y, i);
    }
    // The ends, and the roof edge.
    for (const [u, d0, d1] of [[0, 0, OUT], [face.length, OUT, 0]] as const) mesh.panel(face.at(u, y - 0.2, d0), face.at(u, y - 0.2, d1), face.at(u, y + ROOF, d1), face.at(u, y + ROOF, d0), WALL);
    face.block(0, face.length, y + ROOF - 0.6, y + ROOF + 0.5, 0, OUT, WALL);
    if (face.nx < 0) for (const [a, b] of [[8, 27], [30, 43]] as const) bed(face.on(site.details), a, b, 5.6, y + 0.12);
  });
}

export default {
  models: [{ name: 'Peninsula Plaza', tile: '116_119', build: peninsulaPlaza }],
} satisfies Landmark;
