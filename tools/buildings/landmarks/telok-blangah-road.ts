/**
 * Beside Telok Blangah Road, from street photos of April 2023: the coloured panels around the
 * nursing home, the row of red plants in front of the first condominium, the tall hedge along
 * the field at Bukit Chermin Road, and the green railing beneath the flyover opposite it.
 * Guessed: which panel has which colour, and where hedge and railing end.
 */
import { tileOrigin } from '../../../src/world/grid.ts';
import { dice } from '../../shopfronts/kit.ts';
import type { Site } from '../generic.ts';
import type { V3 } from '../mesh.ts';
import { tidy, type P } from '../shape.ts';
import { lowest, sides } from './downtown-kit.ts';
import { within } from './green-walls.ts';
import { plant, type Bed, type Row } from './harbourfront-avenue.ts';
import type { Landmark } from './index.ts';
import { mix, paint } from './kit.ts';
import { patch } from './marina-kit.ts';
import { DEEP, GREEN } from './sentosa-gateway-beds.ts';

const PANELS = ['#d99a70', '#dcc06a', '#a8999f', '#9ba1a5', '#dadad5', '#cf8464', '#beb4b0'].map((c) => paint(c));
const RED = paint('#5c8a3c', 'planting', 'oxblood');
const RAIL = paint('#1f7a52', 'metal');

/** Two rows of square panels to each storey, some of them left out where a window shows. */
function panels(site: Site): void {
  const ring = tidy(site.city.outline('100_110', 'ddb30b9b'), 0.3);
  const y = lowest(site, ring);
  const roll = dice('telok-blangah/panels');
  let k = 0;
  for (const s of sides(ring)) {
    if (s.length < 2.4) continue;
    const n = Math.round(s.length / 1.25);
    for (let i = 0; i < n; i++) for (let floor = 0; floor < 4; floor++) for (const row of [0, 1]) {
      const [show, which] = [roll(k++), roll(k++)];
      if (show < 0.26) continue;
      const low = y + 5.1 + floor * 3.45 + row * 1.25;
      patch(row ? site.mesh : site.details, s, (s.length * i) / n + 0.04, (s.length * (i + 1)) / n - 0.04, low, low + 1.2, 0.12, PANELS[Math.floor(which * PANELS.length)]!);
    }
  }
}

const hedge: Row[] = [
  { out: -2.6, long: 4.4, deep: 1.7, high: 3, square: 5, leaves: [DEEP, GREEN, DEEP] },
  { out: -3.5, long: 3.1, deep: 2, high: 3.6, square: 2, leaves: [GREEN, DEEP] },
];
const red: Row[] = [
  { out: 3.6, long: 2.6, deep: 1.5, high: 1.7, square: 3, leaves: [RED] },
  { out: 2.3, long: 4.2, deep: 1.2, high: 0.4, square: 4, leaves: [DEEP, GREEN] },
];
/** Beside footpaths on the map, from west to east. */
const BEDS: Bed[] = [
  { line: [[25646, 28073.6], [25703, 28036]], rows: hedge },
  { line: [[25703, 28036], [25746, 28004]], rows: hedge },
  { line: [[25746, 28004], [25810, 27967]], rows: hedge },
  { line: [[25810, 27967], [25856, 27939]], rows: hedge },
  { line: [[25856, 27939], [25910, 27908]], rows: hedge },
  { line: [[25062, 28241.4], [25088, 28232]], rows: red },
  { line: [[25088, 28232], [25200, 28208.8]], rows: red },
];

/** The road north of the flyover, and how far the railing on its south side goes, west to east. */
const [ROAD, FROM, TO] = ['40ce19d1', 25655, 25830];

function railing(site: Site, tx: number, ty: number): void {
  const { city, mesh, details } = site;
  const o = tileOrigin(tx, ty);
  const near = city.streetsNear(o.x + 128, o.z + 128, 200).filter((s) => s.level === 0);
  const road = near.find((s) => s.id.startsWith(ROAD));
  if (!road) return;
  for (let i = 0; i + 1 < road.points.length; i++) {
    const [a, b] = [road.points[i]!, road.points[i + 1]!];
    const length = Math.hypot(b[0] - a[0], b[2] - a[2]);
    const n = Math.max(1, Math.round(length / 2));
    const t: P = [(b[0] - a[0]) / length, (b[2] - a[2]) / length];
    // South is towards greater z.
    const side = Math.sign(t[0]) || 1;
    for (let k = 0; k < n; k++) {
      const [x, z] = [0.5].map((d) => (k + d) / n).map((d): P => [mix(a[0], b[0], d) - t[1] * side * (road.width / 2 + 0.8), mix(a[2], b[2], d) + t[0] * side * (road.width / 2 + 0.8)])[0]!;
      const east = x + 29952;
      if (east < FROM || east > TO || !within(tx, ty, [x, z]) || !city.isOpenGround(x, z)) continue;
      const long = length / n;
      if (near.some((s) => s !== road && s.id !== road.id && s.points.some((_, q) => q > 0 && away(s.points[q - 1]!, s.points[q]!, x, z) < s.width / 2 + 1.2))) continue;
      const y = city.groundAt(x, z);
      const [cx, cz] = [x + site.dx, z + site.dz];
      mesh.box(cx - (t[0] * long) / 2, cz - (t[1] * long) / 2, ...t, 0.07, 0.07, y - 0.1, y + 1.05, RAIL);
      for (const h of [0.15, 1]) mesh.box(cx, cz, ...t, long, 0.05, y + h, y + h + 0.06, RAIL, RAIL, true);
      for (let q = 1; q < 14; q++) {
        const d = (q / 14 - 0.5) * long;
        const v = (s: number, h: number): V3 => [cx + t[0] * (d + 0.013 * s), y + h, cz + t[1] * (d + 0.013 * s)];
        details.quad(v(-1, 0.2), v(1, 0.2), v(1, 1), v(-1, 1), RAIL, [0, 0, 0.02, 0.8]);
        details.quad(v(1, 0.2), v(-1, 0.2), v(-1, 1), v(1, 1), RAIL, [0, 0, 0.02, 0.8]);
      }
    }
  }
}

/** Metres from a piece of road. */
function away(a: V3, b: V3, x: number, z: number): number {
  const [dx, dz] = [b[0] - a[0], b[2] - a[2]];
  const t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[2]) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - a[0] - dx * t, z - a[2] - dz * t);
}

export default {
  models: [
    { name: 'Coloured panels of the nursing home', tile: '100_110', build: panels },
    ...['97_110', '98_110', '100_109', '101_109'].map((tile) => {
      const [tx, ty] = tile.split('_').map(Number) as [number, number];
      return { name: `Hedges and railings on Telok Blangah Road in ${tile}`, tile, build: (site: Site): void => { plant(site, tx, ty, BEDS); railing(site, tx, ty); } };
    }),
  ],
} satisfies Landmark;
