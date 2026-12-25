/** Roofs over the halls. Heights are above the floor, and every roof is centred on `at` with its ridge along u. */
import { skin, type Place } from '../buildings/chinese.ts';
import type { Site } from '../buildings/generic.ts';
import type { Mesh, Paint, V3 } from '../buildings/mesh.ts';
import { plain } from './hall.ts';

export interface Cover {
  long: number;
  deep: number;
  /** Height of the roof over the edge of the hall, and how much higher its middle is. */
  eaves: number;
  rise: number;
  /** How far the roof hangs over the sides and over the ends. */
  out: number;
  over: number;
  /** The raised part in the middle that lets the heat out: half its width, and how far it is lifted. */
  mid: number;
  lift: number;
  /** A round roof or two flat slopes. */
  round: boolean;
  roof: Paint;
  under: Paint;
  steel: Paint;
  /** The board along the eaves. */
  edge: Paint;
}

/** Height of a roof at a distance from its middle. */
export function heightAt({ deep, eaves, rise, round }: Cover, v: number): number {
  const t = Math.abs(v) / (deep / 2);
  return eaves + rise * (round ? 1 - t * t : 1 - t);
}

const spread = (from: number, to: number, n: number): number[] => Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);

/** Panels, the raised middle with its louvres, and the boards along the eaves. */
export function cover({ mesh, details }: Site, at: Place, c: Cover): void {
  const half = c.long / 2 + c.over;
  const wide = c.deep / 2 + c.out;
  const n = c.round ? 6 : 1;
  const h = (v: number): number => heightAt(c, v);
  const line = (v: number, up: number): V3[] => [at.at(-half, v, h(v) + up), at.at(half, v, h(v) + up)];
  const repeat = (width: number): [number, number] => [(half * 2) / 3, width / 3];
  for (const s of [1, -1]) {
    const vs = spread(wide, c.mid, n).map((v) => v * s);
    skin(mesh, vs.map((v) => line(v, 0)), c.roof, repeat(wide - c.mid));
    skin(mesh, vs.map((v) => line(v, -0.1)), c.under, repeat(wide - c.mid), false);
    at.box(mesh, 0, s * wide, half * 2, 0.08, h(wide) - 0.24, h(wide) + 0.03, c.edge, c.edge, true);
    if (c.lift) {
      // Louvres stand between the roof and its raised middle.
      at.box(mesh, 0, s * (c.mid + 0.05), half * 2 - 1.2, 0.06, h(c.mid) - 0.17, h(c.mid) + c.lift, plain('#8d8069'), undefined, false);
      for (let k = 0; k < 3; k++) {
        const y = h(c.mid) + 0.06 + (k * (c.lift - 0.12)) / 3;
        at.box(details, 0, s * (c.mid + 0.12), half * 2 - 1.2, 0.07, y, y + 0.13, plain('#d2c6ab'));
      }
    }
  }
  if (!c.mid) return;
  const lip = c.mid + (c.lift ? 0.75 : 0);
  const caps = spread(lip, -lip, c.round ? 6 : 2);
  skin(mesh, caps.map((v) => line(v, c.lift)), c.roof, repeat(lip * 2));
  skin(mesh, caps.map((v) => line(v, c.lift - 0.1)), c.under, repeat(lip * 2), false);
  for (const s of [1, -1]) at.box(mesh, 0, s * lip, half * 2, 0.07, h(lip) + c.lift - 0.2, h(lip) + c.lift + 0.03, c.edge, c.edge, true);
}

/** A steel frame that follows the roof from side to side, `u` along the hall. */
export function truss(mesh: Mesh, at: Place, c: Cover, u: number, bays: number, thick: number, sides: number, depth = 0.72): void {
  const wide = c.deep / 2 + c.out * 0.8;
  const raised = (v: number): number => heightAt(c, v) - 0.12 - thick;
  const top = (v: number): V3 => at.at(u, v, raised(v));
  const low = (v: number): V3 => at.at(u, v, raised(v) - depth * Math.max(0.25, 1 - (v / wide) ** 6));
  const vs = spread(-wide, wide, bays);
  mesh.tube(vs.map(top), thick, sides, c.steel);
  mesh.tube(vs.map(low), thick, sides, c.steel);
  vs.forEach((v, i) => {
    mesh.tube([top(v), low(v)], thick * 0.7, Math.max(3, sides - 1), c.steel);
    if (i) mesh.tube(i % 2 ? [low(vs[i - 1]!), top(v)] : [top(vs[i - 1]!), low(v)], thick * 0.6, 3, c.steel);
  });
}

/** Closes the end of a roof above `from`, with boards that let the air through. Seen from both sides. */
export function gable({ mesh, details }: Site, at: Place, c: Cover, u: number, from: number, paint: Paint, wide = c.deep / 2): void {
  const vs = spread(-wide, wide, c.round ? 12 : 2);
  mesh.sheet([vs.map((v) => at.at(u, v, from)), vs.map((v) => at.at(u, v, Math.max(from, heightAt(c, v) - 0.1)))], paint, [1, 1], true);
  if (c.lift) {
    const top = spread(-c.mid - 0.05, c.mid + 0.05, c.round ? 6 : 2);
    mesh.sheet([top.map((v) => at.at(u, v, heightAt(c, v) - 0.12)), top.map((v) => at.at(u, v, heightAt(c, v) + c.lift - 0.08))], paint, [1, 1], true);
  }
  // Boards, each as long as the roof leaves room for.
  const out = Math.sign(u) || 1;
  const t = (h: number): number => {
    const left = (heightAt(c, 0) - h) / c.rise;
    return left <= 0 ? 0 : (c.round ? Math.sqrt(left) : left) * (c.deep / 2);
  };
  const shade: Paint = { ...paint, colour: '#a99c80' };
  for (let h = from + 0.1; h < heightAt(c, 0) - 0.4; h += 0.24) {
    const reach = Math.min(wide, t(h + 0.24)) - 0.15;
    if (reach < 0.6) break;
    at.box(details, u + out * 0.045, 0, 0.05, reach * 2, h, h + 0.07, shade, shade, true);
  }
}
