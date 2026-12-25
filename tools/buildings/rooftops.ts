/**
 * What shows over the edge of an ordinary flat roof from the street: a coping along the
 * parapet, tanks, aerials, fans and the odd roof garden. Only loaded near the rider.
 */
import type { Block } from './city.ts';
import type { Edge, Site } from './generic.ts';
import { hash, pick } from './look.ts';
import type { Paint } from './mesh.ts';
import { contains, type P } from './shape.ts';

const plain = (colour: string): Paint => ({ facade: 'plain', colour });
const LEAF: Paint = { facade: 'planting', colour: '#5a8443', accent: 'planting' };
const STEEL = plain('#9a9fa1');
const PALE = plain('#c9c8c0');

/** Higher roofs than this are out of sight from the street. */
const TOO_HIGH = 60;

type Thing = (site: Site, x: number, z: number, y: number, ux: number, uz: number, n: number) => void;

const tank: Thing = ({ details }, x, z, y, ux, uz, n) => {
  for (const [a, b] of [[-0.7, -0.7], [0.7, -0.7], [0.7, 0.7], [-0.7, 0.7]] as const) {
    details.box(x + ux * a - uz * b, z + uz * a + ux * b, ux, uz, 0.12, 0.12, y, y + 1.1, STEEL);
  }
  details.turned(x, z, [[1.05, y + 1.1], [1.1, y + 2.9], [0.25, y + 3.25], [0, y + 3.25]], 10, plain(pick(['#b9bdbb', '#7f9aa8', '#d2cdbf'], n)));
};

const aerial: Thing = ({ details }, x, z, y, ux, uz) => {
  details.tube([[x, y, z], [x, y + 3.6, z]], 0.035, 3, STEEL);
  for (const [h, w] of [[3.5, 0.5], [3.2, 0.7], [2.9, 0.9]] as const) {
    details.tube([[x - ux * w, y + h, z - uz * w], [x + ux * w, y + h, z + uz * w]], 0.02, 3, STEEL);
  }
};

const fans: Thing = ({ details }, x, z, y, ux, uz, n) => {
  for (let i = 0; i < 2 + (n % 3); i++) {
    const [cx, cz] = [x + ux * (i * 1.35 - 1.3), z + uz * (i * 1.35 - 1.3)];
    details.box(cx, cz, ux, uz, 1.1, 0.9, y + 0.25, y + 1.75, PALE, plain('#6c7072'));
  }
};

const vents: Thing = ({ details }, x, z, y, ux, uz) => {
  for (const s of [-0.9, 0.1, 0.9]) {
    details.turned(x + ux * s, z + uz * s, [[0.16, y], [0.16, y + 1.6 + s * 0.3], [0.3, y + 1.8 + s * 0.3], [0, y + 2.05 + s * 0.3]], 6, STEEL);
  }
};

const garden: Thing = ({ details }, x, z, y, ux, uz, n) => {
  const timber = plain('#8d6a48');
  for (const a of [-1.8, 1.8]) for (const b of [-1, 1]) {
    details.box(x + ux * a - uz * b, z + uz * a + ux * b, ux, uz, 0.14, 0.14, y, y + 2.5, timber);
  }
  for (let i = 0; i < 7; i++) {
    const a = -1.95 + i * 0.65;
    details.box(x + ux * a, z + uz * a, ux, uz, 0.08, 2.6, y + 2.5, y + 2.65, timber, timber, true);
  }
  for (const a of [-2.8, 2.7]) details.turned(x + ux * a, z + uz * a, [[0.4, y], [0.7 + (n % 3) * 0.1, y + 0.9], [0.5, y + 1.7], [0, y + 2.1]], 7, LEAF);
};

const THINGS = [tank, aerial, fans, vents, fans, tank, garden, aerial];

export function rooftop(block: Block, site: Site, edges: Edge[], parapet: number): void {
  const { look, top, ground } = block;
  const height = top - ground;
  if (height < 7 || height > TOO_HIGH || block.area < 90 || block.holes.length) return;
  const seen = edges.filter((e) => e.hidden < top - 0.5 && e.length > 3).sort((a, b) => b.length - a.length);
  const coping = plain(look.wall === 'curtain' || look.wall === 'fins' ? '#8d9294' : '#ddd8ca');
  for (const e of seen.slice(0, 12)) {
    const [x, z] = [(e.a[0] + e.b[0]) / 2 + site.dx, (e.a[1] + e.b[1]) / 2 + site.dz];
    site.details.box(x, z, e.nz, -e.nx, e.length + 0.16, 0.36, top - 0.02, top + 0.1, coping, coping, true);
  }
  const y = top - parapet;
  const id = hash(`${block.feature.id}top`);
  let left = height < 40 ? 4 : 2;
  seen.slice(0, 3).forEach((e, i) => {
    const slots = Math.min(3, Math.floor(e.length / 9));
    for (let k = 0; k < slots && left; k++) {
      const n = (id >>> (i * 5 + k * 3)) + i * 7 + k;
      if (n % 4 === 3) continue;
      const t = (k + 0.3 + (n % 5) * 0.1) / slots;
      const at = (side: number, back: number): P => [
        e.a[0] + (e.b[0] - e.a[0]) * t + e.nz * side - e.nx * back, e.a[1] + (e.b[1] - e.a[1]) * t - e.nx * side - e.nz * back,
      ];
      // All of it has to stand on this roof, and not inside a higher part.
      const [x, z] = at(0, 2.2);
      if (![at(-3, 0.8), at(3, 0.8), at(-3, 3.6), at(3, 3.6)].every((p) => contains(block.ring, ...p) && !site.city.over(...p, block).some((b) => b.top > top))) continue;
      THINGS[n % THINGS.length]!(site, x + site.dx, z + site.dz, y, e.nz, -e.nx, n >>> 3);
      left--;
    }
  });
}
