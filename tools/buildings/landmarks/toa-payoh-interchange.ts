/**
 * Toa Payoh Mall with the bus interchange: a crescent whose two glass floors stand on
 * columns over the bus berths, a low hall behind it facing the bus park, a rosy clad
 * block at its north end and the glass wedge at the station entrance.
 * Outlines are the map's. Checked against photos: the crescent, its columns, the panelled
 * wall with glass doors at the bus park and the pale service box in the middle of it.
 * Guessed: the round roof over the hall, the wedge, the heights, and the glass front at the way
 * in to the trains, which stands where LTA maps exits A and B.
 */
import { lettering } from '../../hdb/kit.ts';
import { halls } from '../halls.ts';
import type { Site } from '../generic.ts';
import { circle, type P, type Ring } from '../shape.ts';
import { belt, lowest, roof } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { DARK, groundAt, paint } from './kit.ts';
import { shifted, streetBy } from './marina-kit.ts';
import { LAMP, PALE, PANEL, SOFFIT, STEELWORK, TEAL_NEAR, banded, capped, columns, patch, placed, ringAt, seams, shopWall, sides, slab, spot } from './toa-payoh-kit.ts';

const TILE = '115_136';
const MALL = 'b611aa7d';
const ROSE = paint('#b9a59b', 'tiles');
const GROUND = 5.6;
const DOORS = paint('#3b4443', 'lobby', 'charcoal', 12);

/** The outer curve, from the north end round to the bus park, with the buses on its left. */
const CURVE: readonly P[] = [[29548, 35011], [29533, 35007], [29519, 34999], [29511, 34990], [29504, 34982], [29497, 34968], [29495, 34947], [29498, 34926], [29507, 34907], [29522, 34892], [29540, 34881], [29560, 34876], [29585, 34878]];

function crescent(site: Site): void {
  const { mesh, details, city } = site;
  const ring = city.outline(TILE, MALL, 0);
  const y = lowest(site, ring);
  const outer = CURVE.map(([e, n]) => placed(TILE)(e, n));
  // The way round decides which side `sides` calls outside.
  const probe = sides(outer.slice(0, 2))[0]!;
  const line = probe.n[1] < 0 ? outer : [...outer].reverse();
  const back = shifted(line, -9);
  for (const [i, s] of sides(back).slice(0, -1).entries()) {
    // Panels with pairs of glass doors between them, one pair to a berth.
    mesh.wall(s.a, s.b, y - 0.3, y + GROUND, PANEL);
    seams(details, s, y, y + GROUND, 1.6, 1.15);
    if (s.length > 9) patch(mesh, s, s.length / 2 - 3, s.length / 2 + 3, y + 0.05, y + 3.1, 0.06, DOORS);
    if (s.length > 9) {
      const [x, z] = spot(s, s.length / 2, 0.1);
      lettering(details, `${'ABCD'[Math.floor(i / 3)] ?? 'D'}${(i % 3) + 1}`, x, z, { nx: s.n[0], nz: s.n[1] }, y + 3.35, 0.7, { ...PANEL, accent: 'charcoal' });
      for (const k of [-3.4, 3.4]) mesh.turned(...spot(s, s.length / 2 + k, 0.9), [[0.24, y - 0.1], [0.24, y + 0.9], [0.12, y + 1.05], [0, y + 1.1]], 10, paint('#8f918f'));
    }
  }
  // One end turns the corner to the hall at the bus park, the other stops at the north block.
  const [north, south] = line === outer ? [0, line.length - 1] : [line.length - 1, 0];
  const closing: [P, P, P][] = [[back[south]!, placed(TILE)(29590, 34885), [0, 1]], [back[north]!, line[north]!, [-0.7, 0.7]]];
  for (const [p, q, way] of closing) {
    const s = [sides([p, q])[0]!, sides([q, p])[0]!].find((e) => e.n[0] * way[0] + e.n[1] * way[1] > 0)!;
    mesh.wall(s.a, s.b, y - 0.3, y + GROUND, PANEL);
  }
  for (const s of sides(line).slice(0, -1)) {
    columns(site, s, 8.5, 1.5, 0.5, y, y + GROUND, PALE, (at) => !streetBy(site, at, 0.8));
    for (let d = 2; d < s.length; d += 4.5) details.floor(circle(...spot(s, d, -5), 0.22, 8), y + GROUND - 0.03, LAMP, [], true);
  }
  mesh.floor(ring, y + GROUND, SOFFIT, [], true);
  const top = banded(mesh, ring, y + GROUND, 2, 4.4, { glass: TEAL_NEAR, tall: 1.5, out: 0.4 });
  capped(mesh, ring, top, 0.35, 1.1);
  for (let k = 0; k < 3; k++) for (const s of sides(ring)) if (s.length > 6) seams(details, s, y + GROUND - 0.25 + k * 4.4, y + GROUND + 1.25 + k * 4.4, 2.1, 0.75, 0.43);
}

function hall(site: Site): void {
  const { mesh, details, city } = site;
  const ring = city.outline(TILE, MALL, 1);
  const y = lowest(site, ring);
  const at = placed(TILE);
  const top = y + 8.6;
  // Only the walls that aren't behind the crescent or against another block.
  const north = sides(ringAt(TILE, [[29543, 35032.5], [29560, 35032.5], [29560, 35020], [29543, 35020]])).find((s) => s.n[1] < -0.9)!;
  const park: P[] = [at(29591, 34879), at(29590, 34885), at(29583, 34914), at(29580, 34930), at(29586, 34935), at(29643, 34935)];
  const forth = sides([park[2]!, park[3]!])[0]!;
  const facing = forth.n[0] > 0 ? park : [...park].reverse();
  for (const s of sides(facing).slice(0, -1)) {
    mesh.wall(s.a, s.b, y - 0.3, top, PANEL);
    seams(details, s, y, top, 1.7, 1.2);
    const n = Math.floor(s.length / 9);
    for (let i = 0; i < n; i++) {
      const mid = (s.length * (i + 0.5)) / n;
      patch(mesh, s, mid - 3.2, mid + 3.2, y + 0.1, y + 3.3, 0.06, DOORS);
      slab(mesh, s, mid + s.length / n / 2 - 0.4, mid + s.length / n / 2, y - 0.2, y + 5.4, 0, 0.5, PALE);
    }
    slab(mesh, s, -0.4, s.length + 0.4, y + 5.4, y + 6, 0, 3.2, PALE, paint('#a9aba8', 'roof'));
    for (let d = 2; d < s.length; d += 4) details.floor(circle(...spot(s, d, 1.7), 0.2, 8), y + 5.38, LAMP, [], true);
    const name = s.length > 40;
    if (name) {
      slab(mesh, s, s.length / 2 - 12, s.length / 2 + 12, y + 6, y + 7.4, 2.85, 3.05, PANEL);
      lettering(mesh, 'TOA PAYOH BUS INTERCHANGE', ...spot(s, s.length / 2, 3.06), { nx: s.n[0], nz: s.n[1] }, y + 6.1, 1.2, { ...PANEL, accent: 'charcoal' });
    }
  }
  // Glass doors where the covered walk along the hub meets the hall.
  const [d0, d1] = [at(29639, 34954.6), at(29651, 34954.6)];
  const doors = [sides([d0, d1])[0]!, sides([d1, d0])[0]!].find((s) => s.n[1] > 0)!;
  mesh.wall(doors.a, doors.b, y - 0.3, y + 5.6, DOORS);
  roof(mesh, ring, top, PANEL, { parapet: 1, plant: 0 });
  // The way in from Lorong 2, tall glass under an arch of metal.
  mesh.wall(north.a, north.b, y - 0.3, top, PANEL);
  halls(site, north.a, north.b, y + 0.12, y + 5.6, { key: 'toa-payoh-mall/north', rooms: ['lobby', 'gallery'], metal: '#8b9092', stone: '#c9c6ba', bay: 8, deep: 14 });
  slab(mesh, north, -1, north.length + 1, y + 5.7, y + 6.3, 0, 4, PALE);
  lettering(mesh, 'TOA PAYOH MALL', ...spot(north, north.length / 2, 0.08), { nx: north.n[0], nz: north.n[1] }, y + 6.8, 1.1, { ...PANEL, accent: 'charcoal' }, north.length - 1);
  // The way in to the trains, at the end of the covered walk from the square.
  const gate: P[] = [at(29615.4, 34982), at(29610.6, 34995.4), at(29605.6, 35002.8)];
  const way = sides(sides(gate)[0]!.n[0] > 0 ? gate : [...gate].reverse()).slice(0, -1);
  for (const [i, s] of way.entries()) {
    mesh.wall(s.a, s.b, y - 0.3, y + 4.6, DOORS);
    mesh.wall(s.a, s.b, y + 4.6, top, PANEL);
    if (s.n[1] > -0.6) halls(site, s.a, s.b, y + 0.12, y + 4.6, { key: `toa-payoh-mall/trains-${i}`, rooms: ['lobby', 'lobby'], metal: '#8b9092', stone: '#c9c6ba', bay: 5, deep: 11 });
    slab(mesh, s, -0.3, s.length + 0.3, y + 4.6, y + 5.2, 0, 2.6, PALE);
    if (s.length > 9.5) lettering(mesh, 'TOA PAYOH MRT', ...spot(s, s.length / 2, 0.08), { nx: s.n[0], nz: s.n[1] }, y + 5.7, 0.9, { ...PANEL, accent: 'charcoal' }, s.length - 0.6);
  }
  // A round rooflight over the stairs down to the trains.
  const [x, z] = at(29565, 34950);
  mesh.turned(x, z, [[18, top], [18, top + 1.6]], 40, PANEL);
  mesh.turned(x, z, [[18.6, top + 1.5], [18.6, top + 1.9], [14, top + 3.6], [8, top + 4.8], [0, top + 5.3]], 40, paint('#a7b6b4', 'metal'), [24, 5]);
}

/** The clad block at the north end of the crescent, nearly without windows, with rounded corners. */
function endBlock(site: Site): void {
  const { mesh, details, city } = site;
  const ring = city.outline(TILE, 'e71a33e7');
  const y = lowest(site, ring);
  const top = y + 19.5;
  for (const s of sides(ring)) {
    const west = s.length > 30 && s.n[0] < 0;
    if (!west && s.length < 30) {
      mesh.wall(s.a, s.b, y - 0.3, top, ROSE);
      continue;
    }
    shopWall(site, s, y, y + 3.9, y + GROUND);
    mesh.wall(s.a, s.b, y + GROUND, top, ROSE);
    slab(mesh, s, 0, s.length, y + 4.5, y + 5.1, 0, 2.6, PALE);
    for (let f = 0; f < 3; f++) patch(mesh, s, s.length * 0.62, s.length * 0.62 + 7, y + 7.4 + f * 4.2, y + 9.8 + f * 4.2, 0.06, TEAL_NEAR);
    seams(details, s, y + GROUND, top, 2.4, 1.2);
  }
  roof(mesh, ring, top, PALE, { parapet: 1.2, plant: 3, shrink: 7 });
  belt(mesh, ring, top - 0.4, 0.8, 0.3, PALE);
}

/** The low glass wedge beside the station's north entrance. */
function wedge(site: Site): void {
  const { mesh, city } = site;
  const ring: Ring = city.outline(TILE, '33cad8ec');
  const y = lowest(site, ring);
  for (const s of sides(ring)) {
    if (s.length > 12) shopWall(site, s, y, y + 3.9, y + 4.6);
    else mesh.wall(s.a, s.b, y - 0.3, y + 4.6, PANEL);
  }
  banded(mesh, ring, y + 4.6, 1, 4.2, { glass: TEAL_NEAR, tall: 0.9, out: 0.25 });
  roof(mesh, ring, y + 8.8, PALE, { parapet: 0.9, plant: 0 });
}

/** The box of vents in the middle of the bus park, on a round island with a striped kerb. */
function ventBox(site: Site): void {
  const { mesh, details } = site;
  const [x, z] = placed(TILE)(29613, 34917);
  const y = groundAt(site, x, z);
  if (streetBy(site, [x, z], 3.6)) return;
  const [ux, uz] = [0.97, -0.24];
  mesh.prism(circle(x, z, 5.4, 28), y - 0.1, y + 0.2, paint('#b9b5aa'));
  for (let i = 0; i < 28; i += 2) {
    const a = ((i + 0.5) / 28) * Math.PI * 2;
    details.box(x + Math.cos(a) * 5.36, z + Math.sin(a) * 5.36, -Math.sin(a), Math.cos(a), 1.15, 0.12, y, y + 0.21, i % 4 ? DARK : paint('#d6b04a'));
  }
  mesh.box(x, z, ux, uz, 6, 4.6, y, y + 4.6, PALE);
  mesh.box(x, z, ux, uz, 5.6, 4.2, y + 4.6, y + 6, paint('#9ba1a3', 'louvred'));
  mesh.box(x, z, ux, uz, 6.8, 5.4, y + 6, y + 6.3, STEELWORK, STEELWORK, true);
}

const HIDE = { hide: true, why: 'Modelled by hand in toa-payoh-interchange.ts' } as const;

export default {
  models: [
    { name: 'Toa Payoh interchange crescent', tile: TILE, build: crescent },
    { name: 'Toa Payoh interchange hall', tile: TILE, build: hall },
    { name: 'Toa Payoh Mall north block', tile: TILE, build: endBlock },
    { name: 'Toa Payoh Mall wedge', tile: TILE, build: wedge },
    { name: 'Toa Payoh bus park vents', tile: TILE, build: ventBox },
  ],
  corrections: { [MALL]: HIDE, e71a33e7: HIDE, '33cad8ec': HIDE },
} satisfies Landmark;
