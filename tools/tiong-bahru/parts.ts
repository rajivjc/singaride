/** Small parts that all the old flats share: windows, shutters, washing, canopies, air-conditioners. */
import type { Site } from '../buildings/generic.ts';
import { pick } from '../buildings/look.ts';
import type { Mesh, Paint, V3 } from '../buildings/mesh.ts';
import { Face } from '../buildings/relief.ts';
import { small } from '../hawker/small.ts';
import { lettering } from '../hdb/kit.ts';
import type { Line } from './line.ts';
import { FRAME, PALE_FRAME, TRIM, glass, plain } from './paint.ts';

/** Draws small things into the layer that is loaded only around the rider. */
export const near = (site: Site, draw: (site: Site) => void): void => small(site.goods, (details) => draw({ ...site, details }));

const GREENS = ['#4c7a4a', '#3f6b5a', '#5b7f4a', '#7a8f86'];
export function shutter(f: Face, u: number, way: number, low: number, high: number, h: number): void {
  const p = plain(pick(GREENS, h >>> 9));
  const tip = u + way * 0.16;
  const [a, b, c, d] = [f.at(u, low, -0.05), f.at(tip, low, 0.42), f.at(tip, high, 0.42), f.at(u, high, -0.05)];
  f.mesh.quad(a, b, c, d, { ...p, facade: 'shutters' }, [0.1, 0.25, 0.3, 0.8]);
  f.mesh.quad(b, a, d, c, { ...p, facade: 'shutters' }, [0.1, 0.25, 0.3, 0.8]);
}

export function airCon(f: Face, u: number, y: number): void {
  const unit: Paint = { facade: 'metal', colour: '#c9c7be' };
  f.block(u - 0.4, u + 0.4, y, y + 0.55, 0.12, 0.45, unit);
  f.flat(u - 0.3, u + 0.12, y + 0.07, y + 0.48, 0.46, plain('#6f7270'));
  f.flat(u + 0.44, u + 0.49, y - 1.4, y + 0.3, 0.05, plain('#cfcabb'));
}

const CLOTHES = ['#c9574a', '#4a78a8', '#d0cabb', '#d9b04a', '#5b8f6a', '#8a6ba0', '#3d4a5c'];
/** Washing on a pole that stands out from a window. */
export function laundry(f: Face, u: number, y: number, h: number): void {
  const pole = plain('#b59a63');
  f.mesh.quad(f.at(u - 0.02, y, 0), f.at(u - 0.02, y + 0.1, 2), f.at(u + 0.02, y + 0.13, 2), f.at(u + 0.02, y + 0.03, 0), pole);
  f.mesh.quad(f.at(u - 0.02, y + 0.1, 2), f.at(u - 0.02, y, 0), f.at(u + 0.02, y + 0.03, 0), f.at(u + 0.02, y + 0.13, 2), pole);
  for (let i = 0; i < 4; i++) {
    const [o, drop] = [0.3 + i * 0.44, 0.45 + ((h >>> i) % 4) * 0.12];
    const cloth = plain(pick(CLOTHES, h >>> (3 + i * 2)));
    const c = [f.at(u, y + 0.05 - drop, o), f.at(u, y + 0.07 - drop, o + 0.38), f.at(u, y + 0.08, o + 0.38), f.at(u, y + 0.06, o)] as const;
    f.mesh.quad(c[0], c[1], c[2], c[3], cloth);
    f.mesh.quad(c[1], c[0], c[3], c[2], cloth);
  }
}

/** The block's number on a red diamond. */
export function diamond(details: Mesh, f: Face, u: number, y: number, number: string): void {
  const r = 0.62;
  details.quad(f.at(u, y - r, 0.06), f.at(u + r, y, 0.06), f.at(u, y + r, 0.06), f.at(u - r, y, 0.06), plain('#b0432c'));
  const [x, z] = f.spot(u, 0.05);
  lettering(details, number, x, z, f, y - 0.24, 0.5, { ...plain('#b0432c'), accent: 'ochre' });
}

/** One bay of a long window: panes, a few of them open, or old louvred shutters. */
export function window(line: Line, { mesh, details }: Site, l: number, r: number, low: number, high: number, h: number): void {
  const style = h % 9;
  if (style === 4) return line.flat(mesh, l, r, low, high, -0.22, { facade: 'louvred', colour: '#b9b7aa', accent: 'white', seed: h % 128 });
  line.flat(mesh, l, r, low, high, -0.28, glass(h >>> 4), [Math.round((r - l) / 0.8), 1]);
  line.flat(details, l, r, high - 0.45, high - 0.41, -0.24, h % 3 ? FRAME : PALE_FRAME);
}

const CANVAS = [['#3f6b5a', '#cfcabb'], ['#4a6488', '#cfcabb'], ['#8d8a80', '#b5b1a4'], ['#a5523c', '#cfcabb']] as const;
/** A striped sheet over a window. */
export function awning(mesh: Mesh, line: Line, l: number, r: number, y: number, h: number): void {
  const colours = pick(CANVAS, h >>> 7);
  const n = Math.max(3, Math.round((r - l) / 0.55));
  for (let i = 0; i < n; i++) {
    const [a, b] = [l + ((r - l) * i) / n, l + ((r - l) * (i + 1)) / n];
    const cloth = plain(colours[i % 2]!);
    const c = [line.at(a, y - 0.55, 1.05), line.at(b, y - 0.55, 1.05), line.at(b, y, 0.03), line.at(a, y, 0.03)] as const;
    mesh.quad(c[0], c[1], c[2], c[3], cloth);
  }
  // One colour underneath.
  mesh.quad(line.at(r, y - 0.56, 1.05), line.at(l, y - 0.56, 1.05), line.at(l, y - 0.01, 0.03), line.at(r, y - 0.01, 0.03), plain(colours[1]!));
}

export function planter(f: Face, l: number, r: number, y: number, h: number): void {
  f.block(l, r, y - 0.02, y + 0.2, 0.02, 0.26, plain(h % 2 ? '#8f5b40' : '#b9b3a2'));
  for (let u = l + 0.15; u < r; u += 0.33) f.block(u - 0.15, u + 0.17, y + 0.2, y + 0.42 + ((h >>> Math.round(u * 3)) % 4) * 0.1, 0.02, 0.32, { facade: 'planting', colour: '#4f7a3c', accent: 'planting' });
}

/** A window at the back: flat from far away, with a frame, a sill and a slab over it from close by. */
export function pane(f: Face, close: Face, u: number, low: number, high: number, wide: number, n: number): void {
  const [l, r] = [u - wide / 2, u + wide / 2];
  f.glass(l, r, low, high, 0.045, glass(n), [2, 1]);
  close.flat(l - 0.07, r + 0.07, low - 0.08, high, 0.012, PALE_FRAME);
  // The slab is seen from below.
  const slab = (u: number, h: number, out: number): V3 => close.at(u, h, out);
  close.flat(l - 0.16, r + 0.16, high + 0.02, high + 0.1, 0.42, TRIM);
  close.mesh.quad(slab(l - 0.16, high + 0.02, 0), slab(r + 0.16, high + 0.02, 0), slab(r + 0.16, high + 0.02, 0.42), slab(l - 0.16, high + 0.02, 0.42), TRIM);
}

export const DOORS = ['#7a4f38', '#4f7a72', '#5b6f86', '#8d8a80', '#96603a'];
