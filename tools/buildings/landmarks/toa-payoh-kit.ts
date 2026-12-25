/** Parts shared by the buildings and the mall in the centre of Toa Payoh. */
import { parseTileId } from '../../../src/world/grid.ts';
import type { Site } from '../generic.ts';
import type { Mesh, Paint, V3 } from '../mesh.ts';
import { inset, orient, type P, type Ring } from '../shape.ts';
import { shopRow } from '../../shopfronts/kit.ts';
import { belt, sides, spot, type Side } from './downtown-kit.ts';
import { paint } from './kit.ts';
import { patch, slab } from './marina-kit.ts';

/** Pale grey-beige metal panels, the skin of HDB Hub and everything built with it. */
export const PANEL = paint('#c9c6ba');
export const PALE = paint('#d3d1c8');
export const TEAL = paint('#9cc4b8', 'spandrel', 'aluminium', 21);
export const TEAL_NEAR = paint('#9cc6bb', 'curtain', 'aluminium', 21);
export const STEELWORK = paint('#aeb2b2', 'metal');
export const SOFFIT = paint('#c2bfb5');
export const PAVING = paint('#8f908c', 'tiles');
export const LAMP = paint('#f2e3bd', 'plain', 'lamp');

/** Turns SVY21 metres into the metres of a tile. */
export const placed = (tile: string) => {
  const { tx, ty } = parseTileId(tile);
  return (e: number, n: number): P => [e - tx * 256, (ty + 1) * 256 - n];
};

export const ringAt = (tile: string, points: readonly P[]): Ring => orient(points.map(([e, n]) => placed(tile)(e, n)));

/** Glass from floor to ceiling with a deep band of panels in front of it at every floor. */
export function banded(mesh: Mesh, ring: Ring, y0: number, floors: number, storey: number, o: { glass?: Paint; band?: Paint; tall?: number; out?: number } = {}): number {
  const { glass = TEAL, band = PANEL, tall = 1.4, out = 0.28 } = o;
  const y1 = y0 + floors * storey;
  mesh.walls(ring, y0, y1, glass);
  for (let i = 0; i < floors; i++) belt(mesh, ring, y0 + i * storey - 0.25, tall, out, band);
  belt(mesh, ring, y1 - 0.25, tall, out, band);
  return y1 + tall - 0.25;
}

/** Thin lines between metal panels, on the parts of a wall that riders come close to. */
export function seams(mesh: Mesh, s: Side, y0: number, y1: number, over: number, up: number, out = 0.02): void {
  const line = paint('#8d8b82');
  for (let y = y0 + up; y < y1 - 0.2; y += up) patch(mesh, s, 0, s.length, y, y + 0.05, out, line);
  const n = Math.max(1, Math.round(s.length / over));
  for (let i = 1; i < n; i++) patch(mesh, s, (s.length * i) / n - 0.025, (s.length * i) / n + 0.025, y0, y1, out, line);
}

/** A straight bar with three sides, for frames of hundreds of them. */
export function bar(mesh: Mesh, a: V3, b: V3, radius: number, p: Paint): void {
  mesh.tube([a, b], radius, 3, p);
}

/** Round columns along a line, standing back from it by `back`. */
export function columns(site: Site, s: Side, gap: number, back: number, radius: number, y0: number, y1: number, p: Paint = PALE, clear: (at: P) => boolean = () => true): void {
  const n = Math.max(1, Math.round(s.length / gap));
  for (let i = 0; i < n; i++) {
    const at = spot(s, (s.length * (i + 0.5)) / n, -back);
    if (clear(at)) site.mesh.turned(...at, [[radius, y0 - 0.2], [radius, y1]], 12, p);
  }
}

/** A shop floor: shops side by side with their boards under a plain beam. The glass behind them is what shows from far away. */
export function shopWall(site: Site, s: Side, y0: number, head: number, top: number): void {
  site.mesh.wall(s.a, s.b, y0 - 0.3, head, paint('#8d8a80', 'mall', 'charcoal', Math.round(Math.abs(s.a[0] + s.a[1])) % 100), { storeys: 1 });
  site.mesh.wall(s.a, s.b, head, top, PANEL);
  shopRow(site, { key: `shops/${s.a.map(Math.round).join('/')}`, a: s.a, b: s.b, floor: y0 + 0.02, head: head - 0.75, quarter: 'heartland', wall: '#d3d0c6', flush: true }, 6.2);
}

/** A flat roof with an overhanging edge. */
export function capped(mesh: Mesh, ring: Ring, y: number, thick: number, out: number, p: Paint = PALE): void {
  mesh.prism(inset(ring, -out), y, y + thick, p, paint('#a9aba8', 'roof'), true);
}

export { patch, sides, slab, spot, type Side };
