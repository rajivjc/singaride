/**
 * Front doors of ordinary buildings: a lit lobby behind glass, in one of five settings.
 * Everything here goes into the layer that is only loaded near the rider.
 */
import type { Edge, Site } from './generic.ts';
import { pick } from './look.ts';
import type { Paint, V3 } from './mesh.ts';
import { nearestOn } from './city.ts';
import type { P } from './shape.ts';

const plain = (colour: string): Paint => ({ facade: 'plain', colour });
const LEAF: Paint = { facade: 'planting', colour: '#4f7a3c', accent: 'planting' };
const STEEL = plain('#a3a8aa');
const FRAME = plain('#3a3f42');
const GLOW = plain('#ffefcc');

export interface Entrance {
  edge: Edge;
  /** The middle of the door on the wall, in tile metres, and the ground there. */
  x: number;
  z: number;
  y: number;
  /** How wide and high it may be. */
  room: number;
  height: number;
  seed: number;
  /** Older buildings get tiles and concrete, newer ones stone, steel and timber. */
  old: boolean;
}

/** Things placed by how far they are to the side of the door, out from the wall and above the ground. */
class Doorway {
  private e: Entrance;
  private site: Site;
  readonly ux: number;
  readonly uz: number;

  constructor(site: Site, e: Entrance) {
    [this.site, this.e] = [site, e];
    [this.ux, this.uz] = [e.edge.nz, -e.edge.nx];
  }

  at(side: number, out: number, up: number): V3 {
    const { x, y, z, edge } = this.e;
    return [x + this.ux * side + edge.nx * out, y + up, z + this.uz * side + edge.nz * out];
  }

  /** A flat patch facing the street. */
  patch(s0: number, s1: number, h0: number, h1: number, out: number, paint: Paint): void {
    this.site.details.quad(this.at(s0, out, h0), this.at(s1, out, h0), this.at(s1, out, h1), this.at(s0, out, h1), paint, [0, 0, 0.2, 0.2]);
  }

  /** A block from `near` to `far` metres out. */
  block(s0: number, s1: number, h0: number, h1: number, near: number, far: number, paint: Paint, cap = paint, underside = false): void {
    const [x, , z] = this.at((s0 + s1) / 2, (near + far) / 2, 0);
    this.site.details.box(x, z, this.ux, this.uz, s1 - s0, far - near, this.e.y + h0, this.e.y + h1, paint, cap, underside);
  }

  /** Whether nobody walks or rides past a stretch beside the door. A path may cut the corner that the door is near. */
  free(s0: number, s1: number, out: number): boolean {
    const { city, dx, dz } = this.site;
    return [s0, (s0 + s1) / 2, s1].every((s) => {
      const [x, , z] = this.at(s, out, 0);
      return !city.streetsNear(x - dx, z - dz, 10).some((street) => street.level === 0 && nearestOn(street, x - dx, z - dz).distance < street.width / 2 + 0.4);
    });
  }

  /** Stops the bike at something that stands out from the wall. */
  solid(s0: number, s1: number, top: number, far: number): void {
    const points = ([[s0, 0], [s1, 0], [s1, far], [s0, far]] as const).map(([s, out]): P => { const [x, , z] = this.at(s, out, 0); return [x, z]; });
    this.site.blockers.rings.push({ points, bottom: this.e.y - 0.5, top: this.e.y + top });
  }

  rod(from: V3, to: V3, radius: number, paint: Paint, sides = 4): void {
    this.site.details.tube([from, to], radius, sides, paint);
  }

  post(side: number, out: number, h0: number, h1: number, radius: number, paint: Paint): void {
    const [x, , z] = this.at(side, out, 0);
    this.site.details.turned(x, z, [[radius, this.e.y + h0], [radius, this.e.y + h1]], 8, paint);
    this.site.blockers.circles.push([x, z, radius, this.e.y + h0 - 0.5, this.e.y + h1]);
  }

  pot(side: number, out: number, tall: boolean, tub: Paint): void {
    if (!this.free(side - 0.3, side + 0.3, out + 0.3)) return;
    const { details } = this.site;
    const { y } = this.e;
    const [x, , z] = this.at(side, out, 0);
    details.turned(x, z, [[0.2, y], [0.3, y + 0.5], [0.24, y + 0.5]], 8, tub);
    details.turned(x, z, tall
      ? [[0.05, y + 0.45], [0.3, y + 0.75], [0.33, y + 1.1], [0.2, y + 1.6], [0, y + 1.95]]
      : [[0.05, y + 0.45], [0.36, y + 0.65], [0.42, y + 0.9], [0.28, y + 1.18], [0, y + 1.28]], 7, LEAF);
    this.site.blockers.circles.push([x, z, 0.3, y - 0.5, y + 1.2]);
  }

  /** A lit room seen through glass, with the door leaves in front. */
  lobby(half: number, high: number, wide: boolean): void {
    const n = this.e.seed;
    const back = plain(pick(['#8f7d60', '#7d8078', '#8a6b4c', '#74838a'], n));
    this.patch(-half, half, 0.05, high, 0.13, back);
    this.patch(-half, half, 0.05, 0.42, 0.135, plain('#6d675d'));
    this.patch(-half, half, high - 0.3, high, 0.135, plain('#a89f8d'));
    const lights = Math.max(2, Math.round(half * 1.6));
    for (let i = 0; i < lights; i++) {
      const s = -half + ((i + 0.5) / lights) * half * 2;
      this.patch(s - 0.16, s + 0.16, high - 0.2, high - 0.13, 0.14, GLOW);
    }
    // The reception desk with a panel behind it, off to one side.
    const s = (n % 2 ? 1 : -1) * half * 0.42;
    const w = half * 0.36;
    this.patch(s - w, s + w, 1.25, high - 0.55, 0.14, plain(pick(['#5d4632', '#3f5a52', '#59616a', '#7a5a3a'], n >>> 3)));
    this.patch(s - w * 0.8, s + w * 0.8, 0.4, 1.12, 0.145, plain('#443629'));
    this.patch(s - w * 0.8, s + w * 0.8, 1.12, 1.18, 0.15, plain('#d8cdb8'));
    // Leaves in the middle, fixed glass to the sides and above.
    const head = Math.min(high - 0.45, 2.35);
    const bar = (s0: number, s1: number, h0: number, h1: number): void => this.block(s0, s1, h0, h1, 0.13, 0.24, FRAME);
    bar(-half, half, high - 0.07, high);
    bar(-half, half, head, head + 0.08);
    for (const side of [-1, 1]) {
      bar(side * half - 0.04, side * half + 0.04, 0, high);
      if (wide) bar(side * 1.05 - 0.035, side * 1.05 + 0.035, 0, high);
      this.block(side * 0.12 - 0.02, side * 0.12 + 0.02, 0.85, 1.65, 0.26, 0.3, STEEL);
    }
    bar(-0.03, 0.03, 0, head);
    this.patch(-half, half, 0, 0.1, 0.245, FRAME);
    // The band across the glass that stops people walking into it.
    this.patch(-half, half, 1.3, 1.34, 0.2, plain('#c9d0d0'));
  }

  /** Paving in front, so that the door opens onto more than grass. */
  apron(half: number, out: number, paint: Paint): void {
    this.block(-half, half, -0.1, 0.035, 0, out, paint);
    this.block(-0.95, 0.95, 0.03, 0.05, 0.3, 1.3, plain('#4a4c4b'));
  }
}

export function entrance(site: Site, e: Entrance): void {
  const d = new Doorway(site, e);
  const n = e.seed;
  const wide = e.room > 5.6;
  const high = Math.max(2.5, Math.min(3.1, e.height - 0.7));
  const half = wide ? 2.1 : 1.45;
  const style = e.old ? 3 + (n % 2) : n % 3;
  switch (style) {
    case 0: { // A stone portal around the glass.
      const stone = plain(pick(['#8b8078', '#5f6163', '#a99c86', '#77604f'], n >>> 5));
      d.apron(half + 0.9, 2.6, plain('#a29c90'));
      d.lobby(half, high, wide);
      for (const side of [-1, 1]) {
        const [from, to] = side > 0 ? [half, half + 0.55] : [-half - 0.55, -half];
        d.block(from, to, 0, high + 0.6, 0, 0.75, stone);
        d.solid(from, to, high + 0.6, 0.75);
      }
      d.block(-half, half, high, high + 0.6, 0, 0.75, stone, stone, true);
      for (const s of [-half * 0.5, half * 0.5]) d.patch(s - 0.5, s + 0.5, high + 0.27, high + 0.33, 0.755, GLOW);
      for (const side of [-1, 1]) d.pot(side * (half + 0.95), 0.6, true, plain('#55585a'));
      break;
    }
    case 1: { // A glass canopy hung from steel rods.
      d.apron(half + 0.8, 2.8, plain('#b1aca2'));
      d.lobby(half, high, wide);
      const [w, out, h] = [half + 0.7, 2.2, high + 0.25];
      d.block(-w, w, h, h + 0.05, 0.05, out, plain('#a9c2c4'), plain('#b8cfd0'), true);
      for (const side of [-1, 0, 1]) {
        d.block(side * (w - 0.05) - 0.05, side * (w - 0.05) + 0.05, h - 0.14, h, 0, out, STEEL, STEEL, true);
        if (side) d.rod(d.at(side * (w - 0.05), out - 0.25, h), d.at(side * (w - 0.05), 0.02, h + 0.85), 0.025, STEEL);
      }
      d.block(-w, w, h - 0.1, h + 0.08, out - 0.06, out, STEEL);
      for (const side of [-1, 1]) d.pot(side * (half + 0.55), 0.65, n % 2 === 0, plain('#8f8a80'));
      break;
    }
    case 2: { // Timber slats that fold over into a canopy.
      const timber = plain(pick(['#9a6b42', '#86583a', '#a98156'], n >>> 5));
      d.apron(half + 0.9, 2.4, plain('#96918a'));
      d.lobby(half, high, wide);
      d.block(-half - 0.9, half + 0.9, high + 0.16, high + 0.26, 0, 1.6, FRAME, FRAME, true);
      for (let i = 0; i < 9; i++) d.block(-half - 0.9, half + 0.9, high + 0.05, high + 0.16, 0.08 + i * 0.17, 0.17 + i * 0.17, timber, timber, true);
      for (const side of [-1, 1]) {
        for (let i = 0; i < 5; i++) {
          const s = side * (half + 0.12 + i * 0.17);
          d.block(s - 0.045, s + 0.045, 0, high + 0.05, 0.02, 0.16, timber);
        }
        const [from, to] = side > 0 ? [half + 0.05, half + 1.5] : [-half - 1.5, -half - 0.05];
        if (!d.free(from, to, 0.9)) continue;
        d.block(from, to, 0, 0.45, 0.3, 0.9, plain('#6b6d6c'));
        d.block(from + 0.05, to - 0.05, 0.45, 0.85, 0.35, 0.85, LEAF);
        d.solid(from, to, 0.85, 0.9);
      }
      break;
    }
    case 3: { // Small glazed tiles around the door, under a thick concrete canopy on two columns.
      const tile: Paint = { facade: 'brick', colour: pick(['#5f8f86', '#b98a3e', '#8a4a3c', '#56779a', '#c9b48e'], n >>> 5) };
      const concrete = plain('#cfc8b8');
      d.apron(half + 0.9, 2.3, plain('#b48f78'));
      d.lobby(half, high, wide);
      for (const side of [-1, 1]) {
        d.block(side > 0 ? half : -half - 0.7, side > 0 ? half + 0.7 : -half, 0, high + 0.1, 0, 0.14, tile);
        d.post(side * (half + 0.55), 1.75, 0, high + 0.12, 0.13, concrete);
      }
      d.block(-half - 1, half + 1, high + 0.1, high + 0.38, 0, 2.1, concrete, plain('#a9a496'), true);
      d.block(-half - 1, half + 1, high + 0.2, high + 0.28, 2.1, 2.13, tile);
      d.patch(-0.55, 0.55, high + 0.44, high + 0.8, 0.03, plain('#33502f'));
      break;
    }
    default: { // A plain walk-up: a folding gate standing open, letterboxes and a tube light.
      const paint = plain(pick(['#3f6f63', '#7f3b32', '#41608a', '#6a6d6e'], n >>> 5));
      const concrete = plain('#c6bfb0');
      const w = 1.15;
      d.apron(w + 1.6, 1.8, plain('#aca69a'));
      d.patch(-w, w, 0, 2.6, 0.04, plain('#4c4a45'));
      d.patch(-w, w, 0, 0.5, 0.045, plain('#85807a'));
      // The stairs going up inside.
      for (let i = 0; i < 6; i++) d.patch(-w * 0.1, w, 0.1 + i * 0.26, 0.24 + i * 0.26, 0.05 + i * 0.002, plain('#97928a'));
      d.patch(-w * 0.6, w * 0.6, 2.38, 2.44, 0.06, GLOW);
      for (const side of [-1, 1]) d.block(side * w - 0.08, side * w + 0.08, 0, 2.7, 0, 0.18, concrete);
      d.block(-w - 0.08, w + 0.08, 2.6, 2.75, 0, 0.18, concrete, concrete, true);
      for (let i = 0; i < 5; i++) d.block(-w + 0.1 + i * 0.09, -w + 0.13 + i * 0.09, 0.05, 2.5, 0.1, 0.14 + (i % 2) * 0.1, paint);
      d.block(-w - 0.5, w + 0.5, 2.95, 3.07, 0, 1.2, concrete, plain('#a29d92'), true);
      d.block(w + 0.35, w + 1.55, 0.7, 1.6, 0, 0.3, plain('#a9adac'));
      d.solid(w + 0.35, w + 1.55, 1.6, 0.3);
      for (let r = 0; r < 3; r++) for (let i = 0; i < 4; i++) d.patch(w + 0.39 + i * 0.29, w + 0.64 + i * 0.29, 0.75 + r * 0.28, 0.98 + r * 0.28, 0.305, plain('#6f8590'));
      d.pot(-w - 0.55, 0.45, n % 2 === 0, plain('#a55c3d'));
    }
  }
}
