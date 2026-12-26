/**
 * The covered tables in front of the shops on Changi Village Road: cream cloth on thin
 * posts, with green railings along the kerb. The map has the outlines, and photos of 2022
 * to 2025 show the look. Which outline is which, and where the railings start and end, is
 * a guess.
 */
import { Place } from '../chinese.ts';
import type { Site } from '../generic.ts';
import { boundingBox, centroid } from '../shape.ts';
import type { Landmark, Model } from './index.ts';
import { groundAt, paint } from './kit.ts';
import { table } from './maxwell-food-centre.ts';

const COVERED: Record<string, string[]> = {
  '176_161': ['a8cc5eef', 'c8e3e189', 'd8ac2bc1'],
  '176_160': ['b763de53', 'fd93a875', '10970233'],
};

const CLOTH = paint('#d9cda9');
const HEM = paint('#c4b58c');
const POST = paint('#5a5f5b', 'metal');
const RAIL = paint('#2f5a44', 'metal');
const LAMP = paint('#e9e2c8');

const LOW = 2.9;
const HIGH = 3.6;

/** Cloth that falls to both long sides, on a post every four metres, over a row of tables. */
function canopy(site: Site, at: Place, long: number, deep: number, seed: number): void {
  const { mesh, details } = site;
  const [l, d] = [long / 2, deep / 2];
  for (const s of [-1, 1]) {
    const edge = [at.at(-l, s * d, LOW), at.at(l, s * d, LOW)] as const;
    const ridge = [at.at(-l, 0, HIGH), at.at(l, 0, HIGH)] as const;
    // Once from above and once from below.
    const [a, b] = s > 0 ? [0, 1] as const : [1, 0] as const;
    mesh.panel(edge[a], edge[b], ridge[b], ridge[a], CLOTH);
    mesh.panel(edge[b], edge[a], ridge[a], ridge[b], CLOTH);
    at.box(mesh, 0, s * d, long, 0.04, LOW - 0.32, LOW, HEM);
    const posts = Math.max(1, Math.round(long / 4));
    for (let i = 0; i <= posts; i++) at.box(mesh, (i / posts - 0.5) * (long - 0.2), s * (d - 0.1), 0.09, 0.09, 0, LOW, POST);
  }
  at.box(mesh, 0, 0, long, 0.07, HIGH - 0.1, HIGH - 0.02, POST);
  const tables = Math.floor((long - 1) / 3);
  const rows = deep > 5 ? [-1.35, 1.35] : [0];
  for (const v of rows) for (let i = 0; i < tables; i++) {
    const [x, z] = at.p(((i + 0.5) / tables - 0.5) * (long - 0.8), v);
    table(site, [x, z], at.y + 0.12, i + seed);
    site.blockers.circles.push([x, z, 0.85, at.y, at.y + 0.9]);
  }
  for (let i = 0; i < tables; i += 2) at.box(details, ((i + 0.5) / tables - 0.5) * (long - 0.8), 0, 0.9, 0.1, HIGH - 0.24, HIGH - 0.16, LAMP);
}

/** A green railing beside the kerb, as long as the canopy, if a road runs along it. */
function railing({ mesh, details, city, dx, dz }: Site, at: Place, long: number, deep: number): void {
  const road = (u: number, v: number): boolean => {
    const [x, z] = at.p(u, v);
    return city.isRoad(x - dx, z - dz);
  };
  for (const s of [-1, 1]) {
    let v = deep / 2 + 2;
    while (v < 22 && !road(0, s * v)) v += 0.25;
    const line = s * (v - 0.7);
    // Leave it out where the kerb bends away or the road is too far off.
    if (v >= 22 || [-long / 2, long / 2].some((u) => road(u, line) || !road(u, line + s * 1.6))) continue;
    for (const h of [0.35, 1.05]) at.box(mesh, 0, line, long, 0.05, h, h + 0.05, RAIL);
    for (let i = 0; i <= Math.round(long / 2); i++) at.box(mesh, (i / Math.round(long / 2) - 0.5) * long, line, 0.07, 0.07, 0, 1.12, RAIL);
    for (let u = -long / 2 + 0.24; u < long / 2; u += 0.24) at.box(details, u, line, 0.02, 0.02, 0.4, 1.05, RAIL);
  }
}

const build = (tile: string, ids: string[]) => (site: Site): void => {
  ids.forEach((id, i) => {
    const ring = site.city.outline(tile, id);
    const [x, z] = centroid(ring);
    const box = boundingBox(ring);
    const at = new Place(x, z, groundAt(site, x, z), box.ux, box.uz);
    canopy(site, at, box.along * 2, box.across * 2, i * 3);
    railing(site, at, box.along * 2, box.across * 2);
  });
};

export default {
  models: Object.entries(COVERED).map(([tile, ids]): Model => ({ name: `Changi Village Road tables ${tile}`, tile, build: build(tile, ids) })),
  corrections: Object.fromEntries(Object.values(COVERED).flat().map((id) => [id, { hide: true, why: 'Covered tables, modelled by hand' }])),
} satisfies Landmark;
