/**
 * What every ordinary building gets on top of its walls: a finished roofline, ribs
 * that catch the light, and things at street level where a rider can see them.
 */
import { facade, type FacadeName } from '../../src/modules/buildings/facades.ts';
import { nearestOn, type Block } from './city.ts';
import { entrance } from './entrances.ts';
import { inPassage, roofHeight, type Edge, type Site } from './generic.ts';
import { streetFronts } from './street-fronts.ts';
import { shop } from '../shopfronts/kit.ts';
import { hash } from './look.ts';
import type { Paint, V3 } from './mesh.ts';
import { boundingBox, centroid, circle, contains, rectangle, scaled, within, type P, type Ring } from './shape.ts';

const plain = (colour: string): Paint => ({ facade: 'plain', colour });
const LEAF: Paint = { facade: 'planting', colour: '#4f7a3c', accent: 'planting' };
const STEEL = plain('#9a9fa1');
const DARK = plain('#4b4f52');
const STONE = plain('#b3ada0');

/** Piers and mullions that stand out from the wall, lined up with the pattern behind. */
const RIBS: Partial<Record<FacadeName, { every: number; wide: number; deep: number }>> = {
  grid: { every: 1, wide: 0.6, deep: 0.45 },
  ribbon: { every: 1, wide: 0.35, deep: 0.4 },
  sunshade: { every: 1, wide: 0.4, deep: 0.7 },
  slots: { every: 1, wide: 0.6, deep: 0.5 },
  hdb: { every: 1, wide: 0.3, deep: 0.9 },
  condo: { every: 1, wide: 0.35, deep: 1 },
  curtain: { every: 2, wide: 0.16, deep: 0.35 },
};

export function ribs(block: Block, site: Site, edges: Edge[], from: number, to: number): void {
  const rib = RIBS[block.look.wall];
  if (!rib || to - from < 12 || block.look.seed % 4 === 3) return;
  const { width } = facade(block.look.wall);
  const paint: Paint = block.look.wall === 'curtain' ? STEEL : plain(block.look.colour);
  for (const edge of edges) {
    if (edge.length < 7 || edge.hidden > from) continue;
    const [ux, uz] = [edge.nz, -edge.nx];
    const n = Math.max(1, Math.round(edge.length / (width * rib.every)));
    // Tight curves are made of many short walls. One rib each is enough.
    for (let i = 0; i < n; i++) {
      const t = i / n;
      const x = edge.a[0] + (edge.b[0] - edge.a[0]) * t + (edge.nx * rib.deep) / 2 + site.dx;
      const z = edge.a[1] + (edge.b[1] - edge.a[1]) * t + (edge.nz * rib.deep) / 2 + site.dz;
      const at = (side: number, out: number, y: number): V3 => [x + ux * side + edge.nx * out, y, z + uz * side + edge.nz * out];
      const [w, d] = [rib.wide / 2, rib.deep / 2];
      site.mesh.panel(at(w, d, from), at(w, -d, from), at(w, -d, to), at(w, d, to), paint);
      site.mesh.panel(at(-w, -d, from), at(-w, d, from), at(-w, d, to), at(-w, -d, to), paint);
      site.mesh.panel(at(-w, d, from), at(w, d, from), at(w, d, to), at(-w, d, to), paint);
    }
  }
}

/** What a tall building wears on its head, so that the skyline is not a row of flat tops. */
export function crown(block: Block, site: Site, y: number): boolean {
  const { mesh } = site;
  const ring: Ring = block.ring.map(([x, z]) => [x + site.dx, z + site.dz]);
  const c = centroid(ring);
  if (block.holes.length || block.area < 260 || block.area > 4500 || block.top - block.ground < 55 || !contains(ring, ...c)) return false;
  if (site.city.over(c[0] - site.dx, c[1] - site.dz, block).some((b) => b.top > block.top)) return false;
  const h = hash(`${block.feature.id}crown`);
  const box = boundingBox(ring);
  // A crooked outline would leave parts of it hanging over the edge.
  if (!within(ring, scaled(ring, 0.9)) || !within(ring, rectangle(c[0], c[1], box.ux, box.uz, box.along * 0.6, box.across * 0.52))) return false;
  const wall = plain(block.look.colour);
  const tall = 4 + (h % 5) + (block.top - block.ground) * 0.012;
  const cap: Paint = { facade: 'roof', colour: '#a5a39c' };
  site.shade.prism(scaled(ring, 0.8), [], y, y + tall * 0.8);
  switch ((h >>> 4) % 5) {
    case 0: // A screen of fins around the plant.
      mesh.prism(scaled(ring, 0.84), y, y + tall, { facade: 'fins', colour: block.look.colour, seed: block.look.seed }, cap);
      break;
    case 1: { // An open frame.
      const inner = scaled(ring, 0.94);
      mesh.prism(scaled(ring, 0.6), y, y + tall * 0.6, { facade: 'metal', colour: '#aeb1b0' }, cap);
      inner.forEach((p, i) => {
        const q = inner[(i + 1) % inner.length]!;
        const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
        if (length < 2) return;
        const [ux, uz] = [(q[0] - p[0]) / length, (q[1] - p[1]) / length];
        const n = Math.max(1, Math.round(length / 5));
        for (let k = 0; k < n; k++) mesh.box(p[0] + ux * length * (k / n), p[1] + uz * length * (k / n), ux, uz, 0.5, 0.5, y, y + tall, wall);
        mesh.box((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, ux, uz, length + 0.5, 0.8, y + tall - 0.7, y + tall, wall, wall, true);
      });
      break;
    }
    case 2: // Two blades along the length.
      for (const side of [-1, 1]) {
        const off = box.across * 0.5 * side;
        mesh.box(c[0] - box.uz * off, c[1] + box.ux * off, box.ux, box.uz, box.along * 1.2, 0.8, y, y + tall * 1.3, wall);
      }
      mesh.box(c[0], c[1], box.ux, box.uz, box.along, box.across * 0.9, y, y + tall * 0.7, { facade: 'metal', colour: '#b9bab5' }, cap);
      break;
    case 3: // Steps.
      mesh.prism(scaled(ring, 0.82), y, y + tall * 0.7, { facade: block.look.wall === 'curtain' ? 'curtain' : 'slots', colour: block.look.colour, seed: block.look.seed }, cap);
      mesh.prism(scaled(ring, 0.58), y + tall * 0.7, y + tall * 1.3, wall, cap);
      break;
    default: // A plant room with a window-cleaning crane.
      mesh.prism(scaled(ring, 0.66), y, y + tall * 0.7, { facade: 'metal', colour: '#b9bab5' }, cap);
      mesh.box(c[0], c[1], 0.8, 0.6, 1.4, 1.4, y + tall * 0.7, y + tall * 0.7 + 3, plain('#c9b24a'));
      mesh.tube([[c[0], y + tall * 0.7 + 3, c[1]], [c[0] + box.ux * box.across * 0.9, y + tall * 0.7 + 5.5, c[1] + box.uz * box.across * 0.9]], 0.25, 4, plain('#c9b24a'));
  }
  if (h % 3 === 0) mesh.turned(c[0], c[1], [[0.35, y], [0.08, y + tall * 2.2]], 5, STEEL);
  return true;
}

/** A tidy bush in a trough. */
export function planter({ details, blockers }: Site, x: number, z: number, ux: number, uz: number, y: number, long: number, trough: Paint): void {
  details.box(x, z, ux, uz, long, 0.6, y, y + 0.5, trough);
  details.box(x, z, ux, uz, long - 0.14, 0.5, y + 0.5, y + 1.05, LEAF);
  const half = long / 2 - 0.3;
  for (const side of long > 2 ? [-half, -half / 3, half / 3, half] : [-half, half]) blockers.circles.push([x + ux * side, z + uz * side, 0.3, y - 0.3, y + 1.05]);
}

/** The door of a house or an HDB stairwell. */
function door({ details }: Site, edge: Edge, x: number, z: number, y: number, frame: string): void {
  const [ux, uz] = [edge.nz, -edge.nx];
  const at = (side: number, out: number, h: number): V3 => [x + ux * side + edge.nx * out, y + h, z + uz * side + edge.nz * out];
  const front = (s0: number, s1: number, h0: number, h1: number, out: number, p: Paint): void =>
    details.quad(at(s0, out, h0), at(s1, out, h0), at(s1, out, h1), at(s0, out, h1), p, [0, 0, 0.2, 0.2]);
  details.box(x + edge.nx * 0.1, z + edge.nz * 0.1, ux, uz, 1.8, 0.2, y, y + 2.4, plain(frame));
  front(-0.7, 0.7, 0.08, 2.25, 0.22, plain('#5d4334'));
  front(0.45, 0.54, 0.9, 1.1, 0.25, STEEL);
  details.box(x + edge.nx * 0.3, z + edge.nz * 0.3, ux, uz, 2, 0.6, y + 2.55, y + 2.7, STONE, STONE, true);
  details.box(x + edge.nx * 0.5, z + edge.nz * 0.5, ux, uz, 1.9, 1, y, y + 0.05, plain('#8d8579'));
  for (const side of [-1, 1]) {
    const [lx, , lz] = at(side * 1.2, 0.12, 0);
    details.box(lx, lz, ux, uz, 0.14, 0.2, y + 2, y + 2.35, plain('#d9c48c'));
  }
}

/** Stops the bike at something that stands on the ground, with its long side along (ux, uz). */
function standing({ blockers }: Site, x: number, z: number, ux: number, uz: number, along: number, across: number, y: number, tall: number): void {
  blockers.rings.push({ points: rectangle(x, z, ux, uz, along / 2, across / 2), bottom: y - 0.5, top: y + tall });
}

function bench(site: Site, x: number, z: number, ux: number, uz: number, y: number): void {
  const { details } = site;
  standing(site, x, z, ux, uz, 1.7, 0.42, y, 0.47);
  const slat = plain('#8a6a48');
  details.box(x, z, ux, uz, 1.7, 0.42, y + 0.4, y + 0.47, slat, slat, true);
  for (const side of [-0.65, 0.65]) details.box(x + ux * side, z + uz * side, ux, uz, 0.08, 0.38, y, y + 0.4, DARK);
}

function letterboxes(site: Site, x: number, z: number, edge: Edge, y: number): void {
  const { details } = site;
  const [ux, uz] = [edge.nz, -edge.nx];
  standing(site, x, z, ux, uz, 2.4, 0.4, y, 1.7);
  details.box(x, z, ux, uz, 2.4, 0.4, y + 0.5, y + 1.7, plain('#a9adac'));
  for (let r = 0; r < 3; r++) {
    for (let i = 0; i < 6; i++) {
      const c = (side: number, h: number): V3 => [x + ux * side + edge.nx * 0.21, y + h, z + uz * side + edge.nz * 0.21];
      const [s, h] = [-1.12 + i * 0.38, 0.58 + r * 0.38];
      details.quad(c(s, h), c(s + 0.32, h), c(s + 0.32, h + 0.3), c(s, h + 0.3), plain('#6f8590'), [0, 0, 0.1, 0.1]);
    }
  }
  for (const side of [-1, 1]) details.box(x + ux * side, z + uz * side, ux, uz, 0.08, 0.3, y, y + 0.5, DARK);
}

function vending(site: Site, x: number, z: number, edge: Edge, y: number, colour: string): void {
  const { details } = site;
  const [ux, uz] = [edge.nz, -edge.nx];
  standing(site, x, z, ux, uz, 0.95, 0.75, y, 1.85);
  details.box(x, z, ux, uz, 0.95, 0.75, y, y + 1.85, plain(colour), plain('#5d6062'));
  const c = (side: number, h: number): V3 => [x + ux * side + edge.nx * 0.39, y + h, z + uz * side + edge.nz * 0.39];
  details.quad(c(-0.4, 0.75), c(0.2, 0.75), c(0.2, 1.7), c(-0.4, 1.7), plain('#cfd8d6'), [0, 0, 0.1, 0.1]);
}

/** Colours of the band that carries the shop names of a mall. */
const BANDS = ['#2b2e30', '#e4e1d8', '#3a332c', '#c9c4b8', '#24343b'];

/** Street furniture and doors along the walls that face open ground. Returns the walls whose ground floor is finished by street-fronts.ts. */
export function streetLevel(block: Block, site: Site, edges: Edge[]): Set<Edge> {
  const { look, ground } = block;
  if (block.bottom > ground + 0.5 || block.top - ground < 2.6 || look.kind === 'canopy') return new Set();
  const taken = streetFronts(block, site, edges);
  const { details, city } = site;
  const id = hash(`${block.feature.id}street`);
  const open = edges.filter((e) => e.hidden === -Infinity && e.length > 3.2 && !taken.has(e)).sort((a, b) => b.length - a.length);
  const shops = look.street === 'mall' || look.street === 'shopfront' || look.wall === 'mall' || look.wall === 'shopfront';
  // Low buildings have no room above the glass for a mall's band of names.
  const mall = (look.street === 'mall' || look.wall === 'mall') && block.top - ground > 4.5;
  const homes = look.wall === 'hdb';
  const small = look.kind === 'house' || look.kind === 'pavilion' || look.kind === 'hut' || block.area < 160;
  let doors = small ? 1 : 2;
  open.forEach((edge, e) => {
    const [ux, uz] = [edge.nz, -edge.nx];
    const slots = small ? 1 : Math.max(1, Math.floor(edge.length / 6.5));
    for (let i = 0; i < Math.min(slots, 14); i++) {
      const t = (i + 0.5) / slots;
      const x = edge.a[0] + (edge.b[0] - edge.a[0]) * t;
      const z = edge.a[1] + (edge.b[1] - edge.a[1]) * t;
      const [ox, oz] = [x + edge.nx, z + edge.nz];
      const y = city.groundAt(ox, oz);
      // Nothing over water, in another building, or where people ride.
      if (y < ground - 0.6 || city.over(ox, oz, block).some((b) => b.bottom < y + 3)) continue;
      if (city.streetsNear(ox, oz, 10).some((s) => s.level === 0 && nearestOn(s, ox, oz).distance < s.width / 2 + 1.7)) continue;
      const h = hash(`${block.feature.id}${e}.${i}`);
      const at = (out: number): P => [x + edge.nx * out + site.dx, z + edge.nz * out + site.dz];
      const [wx, wz] = at(0);
      if (doors && i === Math.floor(slots / 2)) {
        // Its paving needs land to lie on.
        if (!small && !homes && city.groundAt(x + edge.nx * 3, z + edge.nz * 3) < y - 0.3) continue;
        if (small || homes) {
          // In the middle of a bay of the wall's pattern, so that it takes the place of one window.
          const pattern = facade(look.wall);
          const bays = Math.max(1, Math.round((edge.length * pattern.cells[0]) / pattern.width));
          const shift = ((Math.floor(t * bays) + 0.5) / bays - t) * edge.length;
          door(site, edge, wx + edge.nz * shift, wz - edge.nx * shift, y, small ? '#8a6a48' : '#d8d2c2');
        }
        else {
          entrance(site, {
            edge, x: wx, z: wz, y, room: edge.length / slots, height: Math.min(4.2, block.top - y), seed: h,
            old: (block.area < 700 && block.top - ground < 24) || look.wall === 'deco' || look.wall === 'colonial',
          });
        }
        doors--;
        continue;
      }
      if (small) {
        if (h % 3 === 0) planter(site, ...at(0.45), ux, uz, y, Math.min(1.8, edge.length * 0.5), plain('#9a6a50'));
        continue;
      }
      if (shops) {
        // No shop across a driveway that goes in through the wall.
        const cut = [0, 0.25, 0.5, 0.75, 1].some((k) => {
          const [px, pz] = [edge.a[0] + (edge.b[0] - edge.a[0]) * ((i + k) / slots), edge.a[1] + (edge.b[1] - edge.a[1]) * ((i + k) / slots)];
          return city.streetsNear(px, pz, 10).some((s) => s.level === 0 && nearestOn(s, px, pz).distance < s.width / 2 + 0.3);
        });
        if (cut) continue;
        const end = (t: number): P => [edge.a[0] + (edge.b[0] - edge.a[0]) * t + site.dx, edge.a[1] + (edge.b[1] - edge.a[1]) * t + site.dz];
        shop(site, {
          key: `${block.feature.id}/${e}/${i}`, a: end(i / slots), b: end((i + 1) / slots), floor: y,
          head: y + Math.min(3, (block.top - y) * 0.7), wall: look.colour,
          ...(mall ? { mall: BANDS[id % BANDS.length]! } : {}),
        });
        continue;
      }
      if (look.furniture === false) continue;
      const choice = h % 10;
      if (homes) {
        if (choice < 2) bench(site, ...at(0.8), ux, uz, y);
        else if (choice === 2) letterboxes(site, ...at(0.4), edge, y);
        else if (choice < 6) planter(site, ...at(0.6), ux, uz, y, 2.6, plain('#a9a497'));
        else if (choice === 6) vending(site, ...at(0.5), edge, y, '#b5423a');
      } else if (choice < 6) planter(site, ...at(0.7), ux, uz, y, 2.8, id % 2 ? STONE : plain('#6b6d6c'));
      else if (choice === 6) bench(site, ...at(0.9), ux, uz, y);
      else if (choice === 7) {
        for (const side of [-1.2, 0, 1.2]) {
          const [bx, bz] = at(1.4);
          details.prism(circle(bx + ux * side, bz + uz * side, 0.09, 6), y, y + 0.9, STEEL);
          site.blockers.circles.push([bx + ux * side, bz + uz * side, 0.09, y - 0.5, y + 0.9]);
        }
      }
    }
  });
  // Rainwater pipes down the corners of older, lower buildings.
  if (block.top - ground < 32 && look.wall !== 'curtain' && look.wall !== 'fins') {
    for (const edge of open.slice(0, 6)) {
      const x = edge.a[0] + (edge.b[0] - edge.a[0]) * (0.7 / edge.length) + edge.nx * 0.09 + site.dx;
      const z = edge.a[1] + (edge.b[1] - edge.a[1]) * (0.7 / edge.length) + edge.nz * 0.09 + site.dz;
      // None down into the opening of a street that runs through the building.
      if (inPassage(block, city, x - site.dx, z - site.dz)) continue;
      details.walls(circle(x, z, 0.07, 4), ground, block.top - (look.roof === 'flat' ? 0.5 : roofHeight(block)), plain('#a29d92'));
    }
  }
  return taken;
}
