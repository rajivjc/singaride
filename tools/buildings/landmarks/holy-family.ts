/**
 * The church on East Coast Road at Chapel Road: a white block of four storeys with narrow
 * rows of windows, a top floor set back under a heavy grey roof, and a statue under a green
 * shell on its front. After photographs of August 2023 from East Coast Road. Its long side
 * and its back are guesses, and so is the place of the small belfry behind it.
 */
import type { Block } from '../city.ts';
import type { Site } from '../generic.ts';
import { Face } from '../relief.ts';
import { centroid, inset, type P, type Ring } from '../shape.ts';
import type { Landmark } from './index.ts';
import { paint, shell } from './kit.ts';

const ID = '8b7325ea';
const WHITE = paint('#e9e8e4');
const TRIM = paint('#d8d7d2');
const GREY = paint('#8b8684');
const GLASS = paint('#2f383d');
const GREEN = paint('#1f6b4a');
/** Heights above the ground: the main cornice, the top floor under the roof, and the roof. */
const [CORNICE, EAVES, TOP] = [12, 14.4, 16];
/** The wall towards East Coast Road, from left to right as seen from there. */
const FRONT: [P, P] = [[6243.8, -2193.7], [6228.1, -2182.4]];

function draw(block: Block, site: Site): boolean {
  if (!block.owner.id.startsWith(ID)) return false;
  const { mesh, details, dx, dz } = site;
  const y = block.ground;
  const ring: Ring = block.ring.map(([x, z]) => [x + dx, z + dz]);
  const upper = inset(ring, 0.5);
  mesh.walls(ring, y, y + CORNICE, WHITE);
  mesh.floor(ring, y + CORNICE, TRIM);
  mesh.walls(upper, y + CORNICE, y + EAVES, WHITE);
  const roof = inset(ring, -0.7);
  mesh.floor(roof, y + EAVES, TRIM, [], true);
  mesh.walls(roof, y + EAVES, y + TOP, GREY);
  mesh.floor(roof, y + TOP, paint('#a5a19b'));

  const front = new Face(mesh, [FRONT[0][0] + dx, FRONT[0][1] + dz], [FRONT[1][0] + dx, FRONT[1][1] + dz]);
  const strip = (f: Face, u0: number, u1: number, low: number, high: number, out = 0.02): void => {
    f.flat(u0, u1, y + low, y + high, out, GLASS);
    const near = f.on(details);
    near.block(u0 - 0.15, u1 + 0.15, y + low - 0.14, y + low, 0, out + 0.14, TRIM);
    const n = Math.max(1, Math.round((u1 - u0) / 1.1));
    for (let i = 1; i < n; i++) near.block(u0 + ((u1 - u0) * i) / n - 0.05, u0 + ((u1 - u0) * i) / n + 0.05, y + low, y + high, 0, out + 0.05, TRIM);
  };
  const w = front.length;
  strip(front, w * 0.15, w * 0.42, 13, 13.8, -0.48);
  strip(front, w * 0.58, w * 0.83, 13, 13.8, -0.48);
  strip(front, w * 0.06, w * 0.45, 9.3, 10.3);
  strip(front, w * 0.1, w * 0.42, 3.4, 4.6);
  front.flat(w * 0.08, w * 0.9, y + 0.05, y + 2.6, 0.02, paint('#3b3d3e'));
  front.block(0, w, y + CORNICE - 0.6, y + CORNICE, 0, 0.35, TRIM);
  for (const from of [0.18, 0.55]) for (let i = 0; i < 4; i++) front.on(details).block(w * from + i * 1.05, w * from + i * 1.05 + 0.55, y + CORNICE - 1.3, y + CORNICE - 0.9, 0, 0.2, TRIM);

  // The statue on its bracket, and the shell over it.
  const at = w * 0.7;
  const [sx, sz] = front.spot(at, 0.4);
  details.turned(sx, sz, [[0.12, y + 5.1], [0.5, y + 5.7]], 8, TRIM);
  details.turned(sx, sz, [[0.36, y + 5.7], [0.3, y + 6.6], [0.16, y + 7.2], [0.17, y + 7.5], [0.02, y + 7.7]], 8, WHITE);
  const arc = Array.from({ length: 9 }, (_, i) => (i / 8) * Math.PI);
  const ribs = [0, 0.4, 0.75, 1].map((t) => arc.map((a) => front.at(at - Math.cos(a) * 1.25 * Math.cos((t * Math.PI) / 2), y + 7.4 + Math.sin(a) * 0.2 + Math.sin((t * Math.PI) / 2) * 1.1, 0.05 + Math.sin(a) * 1.2 * Math.cos((t * Math.PI) / 2))));
  mesh.sheet(ribs, GREEN);
  mesh.sheet([...ribs].reverse(), GREEN);

  // The other walls: rows of windows between flat piers.
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    const f = new Face(mesh, a, b);
    if (Math.hypot(a[0] - front.a[0], a[1] - front.a[1]) < 1 || f.length < 8) return;
    const bays = Math.max(1, Math.round(f.length / 6));
    for (let k = 0; k < bays; k++) for (const low of [3.6, 6.6, 9.4]) strip(f, (f.length * (k + 0.14)) / bays, (f.length * (k + 0.86)) / bays, low, low + 1.1);
    for (let k = 0; k <= bays; k++) f.block(Math.min(f.length - 0.4, Math.max(0, (f.length * k) / bays - 0.2)), Math.max(0.4, Math.min(f.length, (f.length * k) / bays + 0.2)), y, y + CORNICE, 0, 0.22, TRIM);
  });

  // The cross on the roof, and the belfry with its dome.
  const [cx, cz] = front.spot(w / 2, -3);
  details.box(cx, cz, front.ux, front.uz, 0.12, 0.12, y + TOP, y + TOP + 1.9, GREY);
  details.box(cx, cz, front.ux, front.uz, 0.9, 0.12, y + TOP + 1.2, y + TOP + 1.34, GREY);
  const [bx, bz] = [6222 + dx, -2146 + dz];
  mesh.turned(bx, bz, [[1.9, y + TOP], [1.9, y + TOP + 3.2]], 10, WHITE);
  const dome = Array.from({ length: 10 }, (_, i): P => [bx + Math.cos((i / 10) * 2 * Math.PI) * 2.2, bz + Math.sin((i / 10) * 2 * Math.PI) * 2.2]);
  shell(mesh, dome, [[1, y + TOP + 3.2], [0.85, y + TOP + 4.2], [0.5, y + TOP + 4.9], [0, y + TOP + 5.2]], GREY, [1, 1], centroid(dome));
  return true;
}

export default {
  draw,
  corrections: { [ID]: { height: TOP, look: { kind: 'block', wall: 'plain', roof: 'flat', street: null, colour: '#e9e8e4' } } },
} satisfies Landmark;
