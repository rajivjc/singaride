/** Small things on and around buildings. They go in their own layer, loaded only near the rider. */
import type { Edge, Site } from './generic.ts';
import type { Paint, V3 } from './mesh.ts';
import type { P } from './shape.ts';

const CLOTHES = ['#c9574a', '#4a78a8', '#e2dccb', '#d9b04a', '#5b8f6a', '#8a6ba0', '#d98a9a', '#3d4a5c'];
const plain = (colour: string): Paint => ({ facade: 'plain', colour });

const along = (a: P, b: P, t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
/** The same scatter every time for the same place. */
const chance = (seed: number, n: number): number => {
  const x = Math.sin(seed * 12.9898 + n * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

/** Washing hung out on bamboo poles, as on every HDB block. */
export function laundry({ details }: Site, edge: Edge, a: P, b: P, bottom: number, top: number, storeys: number, seed: number): void {
  const { nx, nz } = edge;
  const [ux, uz] = [nz, -nx];
  const bays = Math.floor(edge.length / 3);
  const tall = (top - bottom) / storeys;
  for (let f = 0; f < storeys; f++) {
    for (let i = 0; i < bays; i++) {
      const s = seed + f * 41 + i * 7;
      if (chance(s, 20) > 0.1) continue;
      const [x, z] = along(a, b, (i + 0.35) / bays);
      const y = bottom + (f + 0.38) * tall;
      details.box(x + nx * 1.15, z + nz * 1.15, nx, nz, 2.3, 0.05, y, y + 0.05, plain('#b59a63'), plain('#b59a63'), true);
      for (let k = 0; k < 4; k++) {
        const colour = plain(CLOTHES[Math.floor(chance(s, 21 + k) * CLOTHES.length)]!);
        const o = 0.4 + k * 0.5;
        const drop = 0.5 + chance(s, 30 + k) * 0.5;
        const p = (out: number, h: number): V3 => [x + nx * out + ux * 0.03, h, z + nz * out + uz * 0.03];
        details.quad(p(o, y - drop), p(o + 0.42, y - drop), p(o + 0.42, y), p(o, y), colour);
        details.quad(p(o + 0.42, y - drop), p(o, y - drop), p(o, y), p(o + 0.42, y), colour);
      }
    }
  }
}

/** Real ledges over the lowest windows, where a flat wall would give itself away. */
export function sills({ details }: Site, edge: Edge, a: P, b: P, bottom: number, top: number, storeys: number, paint: Paint): void {
  const tall = (top - bottom) / storeys;
  const [ux, uz] = [edge.nz, -edge.nx];
  const m = along(a, b, 0.5);
  const deep = paint.facade === 'condo' ? 0.9 : 0.3;
  const ledge: Paint = { ...paint, facade: 'plain' };
  for (let f = 0; f < Math.min(storeys, 8); f++) {
    const y = bottom + f * tall;
    details.box(m[0] + (edge.nx * deep) / 2, m[1] + (edge.nz * deep) / 2, ux, uz, edge.length, deep, y, y + 0.16, ledge, ledge, true);
  }
}
