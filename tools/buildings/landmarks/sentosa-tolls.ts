/**
 * The gate where cars pay to enter Sentosa: one long dark roof with sloping edges on grey piers,
 * a small booth on an island in each gap between the lanes, and orange letters on top. Beside it
 * the clipped hedge and the steel rail between the two directions. Checked against photos taken from the
 * lanes on both sides. Guessed: the side towards the sea and how the booths are divided. The sign has no brand.
 */
import { svy21ToWorld, tileOrigin } from '../../../src/world/grid.ts';
import type { Site } from '../generic.ts';
import type { P, Ring } from '../shape.ts';
import type { Landmark } from './index.ts';
import { paint } from './kit.ts';
import { nearestOn } from '../city.ts';
import { inset } from '../shape.ts';
import { lowest } from './downtown-kit.ts';
import { standing } from './sentosa-kit.ts';
import { bush, BRONZE, GREEN } from './sentosa-gateway-beds.ts';
import { at, lineOf, nearby } from './sentosa-gateway.ts';

const TILE = '106_102';
const ROOF = paint('#4a5257', 'metal');
const SOFFIT = paint('#565c5f');
const PIER = paint('#8b9194', 'roof');
const GLASS = paint('#5b6b73', 'curtain', 'charcoal', 3);
const SILL = paint('#d9dcda');
const KERB = paint('#b9b6ad', 'roof');
const YELLOW = paint('#d9a62c');
const LAMP = paint('#eef0ea', 'plain', 'lamp');

/** The roof runs from west to east at this northing. Gaps between the lanes, as eastings; the thick piers carry the roof. */
const AT = 26204;
const [WEST, EAST] = [27190, 27229];
const GAPS: { e: number; thick: boolean }[] = [
  // None at 27204 and 27214, where two lanes come together on either side of the roof.
  { e: 27193.6, thick: true }, { e: 27199.2, thick: true }, { e: 27208.8, thick: true }, { e: 27219.2, thick: true }, { e: 27226.6, thick: true },
];

function tolls(site: Site): void {
  const { mesh, details } = site;
  const o = tileOrigin(106, 102);
  const local = (e: number, n: number): P => { const w = svy21ToWorld(e, n); return [w.x - o.x, w.z - o.z]; };
  const y = site.city.groundAt(o.x + local(27210, AT)[0], o.z + local(27210, AT)[1]);
  const [w, z] = local(WEST, AT);
  const [e] = local(EAST, AT);
  const ring = (grow: number, half: number): Ring => [[w - grow, z + half], [e + grow, z + half], [e + grow, z - half], [w - grow, z - half]];
  // A flat underside, edges that slope outwards, and a set-back upper deck.
  mesh.floor(ring(0.4, 4.6), y + 5.6, SOFFIT, [], true);
  mesh.loft(ring(0.4, 4.6), y + 5.6, ring(2.2, 6.4), y + 6.55, ROOF);
  mesh.loft(ring(2.2, 6.4), y + 6.55, ring(2.2, 6.4), y + 6.85, ROOF);
  mesh.floor(ring(2.2, 6.4), y + 6.85, ROOF);
  mesh.prism(ring(-4, 2.2), y + 6.8, y + 7.5, ROOF, ROOF);
  for (const { e: at, thick } of GAPS) {
    const [x] = local(at, AT);
    mesh.box(x, z, 0, 1, 10, 1.25, y - 0.2, y + 0.2, KERB);
    mesh.box(x, z + 4.6, 0, 1, 0.5, 1.05, y + 0.2, y + 1.15, YELLOW);
    mesh.box(x, z - 4.6, 0, 1, 0.5, 1.05, y + 0.2, y + 1.15, YELLOW);
    if (thick) mesh.box(x, z - 1.9, 0, 1, 2.6, 1, y + 0.2, y + 5.62, PIER);
    // The booth: a low wall, glass all round and a flat lid.
    mesh.box(x, z + 1.4, 0, 1, 3, 1.05, y + 0.2, y + 1.2, PIER);
    mesh.box(x, z + 1.4, 0, 1, 2.95, 1, y + 1.2, y + 2.45, GLASS);
    mesh.box(x, z + 1.4, 0, 1, 3.3, 1.3, y + 2.45, y + 2.6, SILL);
    // A lamp under the roof on each side.
    for (const k of [-3.4, 3.4]) details.box(x + 2.3, z + k, 1, 0, 1.3, 0.3, y + 5.52, y + 5.6, LAMP);
  }
  // A dark board between the letters of the two sides, or both would be read at once.
  mesh.box((w + e) / 2, z, 1, 0, 13.6, 0.5, y + 7.45, y + 9.75, ROOF);
  for (const nz of [-1, 1]) standing(mesh, 'WELCOME', (w + e) / 2, z + nz * 0.4, { nx: 0, nz }, y + 7.7, 1.9, paint('#e08a2a'));
}

/** The blocks beside the lanes, which photos show as grey steel boxes behind walls of creepers. */
const OVERGROWN = ['00283652', '1b8db480', '81e65b48', 'b3c5bcc0', 'bf8b7891', 'f411b4bf'];
const LEAVES = paint('#4f7a38', 'planting', 'moss');
const STEEL = paint('#8d9699', 'metal');
function overgrown(site: Site): void {
  for (const id of OVERGROWN) {
    const ring = site.city.outline(TILE, id);
    const y = lowest(site, ring);
    site.mesh.prism(ring, y - 0.4, y + 5.4, LEAVES, LEAVES);
    site.mesh.prism(inset(ring, 1.1), y + 5.4, y + 7.6, STEEL, STEEL);
  }
}

/** The hedge between the two directions and the steel rail in front of it, towards the lanes to the mainland. */
function middle(site: Site, tx: number, ty: number): void {
  const { mesh, details, city } = site;
  const ways = nearby(city, tx, ty);
  const run = lineOf(ways, { way: '313a12e7', east: 1, off: (w) => w / 2 + 1 }, svy21ToWorld(27000, 26146).z, svy21ToWorld(27000, 26292).z);
  if (run.spots.length < 2) return;
  const bay = 4.5;
  for (let s = bay / 2; s < run.length; s += bay) {
    const p = at(run, s);
    const [x, z] = [p.x + site.dx, p.z + site.dz];
    if (x < 0 || x >= 256 || z < 0 || z >= 256) continue;
    if (ways.some((r) => r.level === 0 && nearestOn(r, p.x, p.z).distance < 3.3)) continue;
    const y = city.groundAt(p.x, p.z);
    bush(site, x, z, y, p.t, bay + 0.3, 1.2, 1.05, 3.4, Math.round(s / bay) % 5 === 2 ? BRONZE : GREEN);
    // The rail is on the west side of the hedge.
    const west = (along: number, out: number): P => [x + p.t[0] * along + p.t[1] * out, z + p.t[1] * along - p.t[0] * out];
    const [a, b] = [west(-bay / 2, 0.78), west(bay / 2, 0.78)];
    for (const h of [0.5, 0.68]) mesh.tube([[a[0], y + h, a[1]], [b[0], y + h, b[1]]], 0.075, 4, STEEL);
    const [px, pz] = west(0, 0.7);
    details.box(px, pz, p.t[0], p.t[1], 0.1, 0.1, y - 0.2, y + 0.72, STEEL);
  }
}

export default {
  models: [
    { name: 'Sentosa toll gate', tile: TILE, build: tolls },
    { name: 'Overgrown blocks beside the Sentosa toll gate', tile: TILE, build: overgrown },
    ...([[105, 102], [106, 102]] as const).map(([tx, ty]) => ({ name: `Hedge between the lanes at the Sentosa toll gate in ${tx}_${ty}`, tile: `${tx}_${ty}`, build: (site: Site) => middle(site, tx, ty) })),
  ],
  corrections: {
    c94dc6b2: { hide: true, why: 'The roof of the toll gate, built by hand' },
    ...Object.fromEntries(OVERGROWN.map((id) => [id, { hide: true, why: 'Photos show steel boxes behind walls of creepers, built by hand' }])),
  },
} satisfies Landmark;
