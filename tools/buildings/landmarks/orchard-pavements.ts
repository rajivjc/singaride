/**
 * The wide pavements of Orchard Road: round granite planters with a wooden seat around each,
 * under a second row of trees. The trees are in data/trees/placed/orchard-road.json, and a
 * planter goes under each of them, so move a tree there and its planter follows.
 * Photos show trees in planters with seats along this road. Where each one stands is made up.
 */
import { readFileSync } from 'node:fs';
import { svy21ToTile, svy21ToWorld, tileId } from '../../../src/world/grid.ts';
import type { Site } from '../generic.ts';
import type { P } from '../shape.ts';
import type { Landmark } from './index.ts';
import { groundAt, paint } from './kit.ts';

const NAME = 'Orchard Road, seat planters';
const file = new URL('../../../data/trees/placed/orchard-road.json', import.meta.url);
const trees = JSON.parse(readFileSync(file, 'utf8')) as { name: string; kind: string; at: P[] }[];
const spots = trees.filter((t) => t.name === NAME && t.kind !== 'shrub').flatMap((t) => t.at);

const GRANITE = paint('#8d8a85');
const DARK = paint('#5e5d5b');
const WOOD = paint('#8d6748');
const SEAM = paint('#4d3a2b');
const SOIL = paint('#54402f');

function planter(site: Site, x: number, z: number): void {
  const { mesh, details, seats } = site;
  const y = groundAt(site, x, z) + 0.12;
  mesh.turned(x, z, [[1.12, y - 0.2], [1.12, y + 0.34]], 14, DARK);
  mesh.turned(x, z, [[1.2, y + 0.34], [1.5, y + 0.34], [1.5, y + 0.43], [1.02, y + 0.45]], 14, WOOD);
  mesh.turned(x, z, [[1.02, y + 0.44], [1.02, y + 0.6], [0.88, y + 0.6], [0.88, y + 0.36], [0, y + 0.37]], 14, GRANITE);
  details.turned(x, z, [[0.88, y + 0.4], [0, y + 0.41]], 14, SOIL);
  for (const r of [1.18, 1.34]) details.turned(x, z, [[r + 0.015, y + 0.4495 - (r - 1.02) * 0.04], [r - 0.015, y + 0.4515 - (r - 1.02) * 0.04]], 14, SEAM);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + x;
    seats?.push(...[x + Math.cos(a) * 1.32, y + 0.44, z + Math.sin(a) * 1.32, Math.atan2(Math.cos(a), Math.sin(a))].map((n) => Math.round(n * 100) / 100));
  }
}

const byTile = new Map<string, P[]>();
for (const [e, n] of spots) {
  const { tx, ty } = svy21ToTile(e, n);
  const { x, z } = svy21ToWorld(e, n);
  const id = tileId(tx, ty);
  byTile.set(id, [...(byTile.get(id) ?? []), [x, z]]);
}

export default {
  models: [...byTile].map(([tile, list]) => ({
    name: 'Orchard Road pavements', tile,
    build: (site: Site): void => list.forEach(([x, z]) => planter(site, x + site.dx, z + site.dz)),
  })),
} satisfies Landmark;
