/**
 * The bridge of shops over Harbourfront Walk that joins the two malls: a white slab on round
 * columns, with four white sails in front of it that come down to the road in points. After
 * street photos of April 2023. Guessed: the roof and what stands in the windows.
 */
import type { City } from '../city.ts';
import { nearestOn } from '../city.ts';
import type { Site } from '../generic.ts';
import type { V3 } from '../mesh.ts';
import { orient, type P, type Ring } from '../shape.ts';
import { roof, sides, spot } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { groundAt, mix, paint } from './kit.ts';
import { patch, streetBy } from './marina-kit.ts';
import { DEEP, GREEN, bush } from './sentosa-gateway-beds.ts';

const WHITE = paint('#dfe0de');
const PANEL = paint('#d3d6d6', 'metal');
const GLASS = paint('#3c474c', 'curtain', 'aluminium', 21);
const STEEL = paint('#5a666c', 'metal');
const RAIL = paint('#d9d8d2');

const SOFFIT = 6;
const TOP = 12;
/** The bridge from above, from the white mall in the west to the dark box in the east. */
const SLAB: Ring = orient([[208.4, 152.5], [213, 155.6], [218, 157.2], [231, 158.6], [241, 158.6], [252, 158], [253, 178.8], [240, 178.8], [227, 178.6], [217, 177.6], [208.4, 175.6]]);

/**
 * The sails as one photo from the north shows them, in its own units: `U` is their upper edge
 * and `L` the lower one, from left (east) to right (west).
 */
const U: readonly (readonly [number, number])[] = [[90, 163], [218, 157], [225, 190], [250, 250], [290, 310], [326, 356], [327, 300], [329, 172], [440, 168], [558, 168], [565, 220], [600, 290], [654, 356], [655, 280], [657, 165], [750, 172], [845, 180], [850, 240], [865, 300], [880, 330], [890, 285], [908, 235], [940, 182], [1000, 178], [1120, 172]];
const L: readonly (readonly [number, number])[] = [[90, 345], [110, 400], [180, 440], [230, 490], [262, 540], [285, 600], [300, 700], [362, 700], [368, 620], [385, 570], [430, 515], [465, 460], [490, 395], [505, 445], [530, 500], [565, 545], [585, 600], [592, 700], [645, 700], [650, 590], [665, 550], [700, 505], [725, 450], [737, 390], [750, 450], [780, 500], [820, 545], [850, 610], [862, 700], [915, 700], [920, 590], [935, 545], [965, 500], [985, 460], [995, 435], [1000, 500], [1020, 545], [1050, 580], [1068, 640], [1074, 700], [1092, 700], [1097, 560], [1108, 380], [1120, 260]];
/** Where parts of the photo stand: a foot between the lanes to the ramp, one between the roads, one beside the taxi lane. */
const PLACE: readonly (readonly [number, number])[] = [[90, 252.6], [331, 248.4], [618, 236.2], [888, 227.2], [1083, 220.6], [1120, 219]];
const CREASES = [90, 330, 655, 880, 1120];

const along = (line: readonly (readonly [number, number])[], x: number): number => {
  const i = Math.max(1, line.findIndex(([at]) => at >= x));
  const [a, b] = [line[i - 1]!, line[i]!];
  return mix(a[1], b[1], Math.min(1, Math.max(0, (x - a[0]) / Math.max(0.001, b[0] - a[0]))));
};
const height = (up: number): number => ((700 - up) / 31) * 0.95;

function sails(site: Site, y: number): void {
  const { mesh, details } = site;
  const xs = [...new Set([...U, ...L].map(([x]) => x).concat(Array.from({ length: 36 }, (_, i) => 90 + i * 29.4)))].sort((a, b) => a - b).filter((x, i, all) => i === 0 || x - all[i - 1]! > 0.5);
  const rows = 7;
  /** A point of the sails: they swell towards the plaza, most between the creases and at the top. */
  const at = (x: number, r: number, behind = 0): V3 => {
    const [low, high] = [height(along(L, x)), height(along(U, x))];
    const h = mix(low, high, r / rows);
    const k = Math.max(1, CREASES.findIndex((c) => c >= x));
    const [a, b] = [CREASES[k - 1]!, CREASES[k]!];
    const belly = Math.sin((Math.PI * (x - a)) / (b - a));
    const out = 0.7 + belly * 1.3 * Math.min(1, h / 7) + 2 * Math.max(0, h / 16 - 0.45) ** 2 * 4;
    return [along(PLACE, x), y + h - (h < 0.1 ? 0.2 : 0), 158.7 - out + behind];
  };
  for (let i = 0; i + 1 < xs.length; i++) {
    for (let r = 0; r < rows; r++) {
      const [a, b, c, d] = [at(xs[i]!, r), at(xs[i + 1]!, r), at(xs[i + 1]!, r + 1), at(xs[i]!, r + 1)];
      const uv = [0, 0, 0.5, 0.5] as [number, number, number, number];
      mesh.quad(a, b, c, d, WHITE, uv);
      const [e, f, g, h] = [at(xs[i]!, r, 0.16), at(xs[i + 1]!, r, 0.16), at(xs[i + 1]!, r + 1, 0.16), at(xs[i]!, r + 1, 0.16)];
      mesh.quad(f, e, h, g, WHITE, uv);
    }
    // The cut edges, above and below.
    const [p, q, s, t] = [at(xs[i]!, 0), at(xs[i + 1]!, 0), at(xs[i + 1]!, 0, 0.16), at(xs[i]!, 0, 0.16)];
    mesh.quad(q, p, t, s, WHITE, [0, 0, 0.5, 0.1]);
    const [e, f, g, h] = [at(xs[i]!, rows), at(xs[i + 1]!, rows), at(xs[i + 1]!, rows, 0.16), at(xs[i]!, rows, 0.16)];
    mesh.quad(e, f, g, h, WHITE, [0, 0, 0.5, 0.1]);
  }
  // Steel ribs behind each foot, spreading upwards.
  for (const [foot, reach] of [[331, [-190, -70, 60, 150]], [618, [-125, -40, 40, 112]], [888, [-142, -50, 50, 102]], [1083, [-80, -10, 25]]] as const) {
    for (const far of reach) {
      details.tube(Array.from({ length: 9 }, (_, i): V3 => {
        const h = (i / 8) * 7.2;
        const x = foot + far * (i / 8) ** 2.1;
        const front = at(x, 0)[2];
        return [along(PLACE, x), y + h, front + 0.45 + 0.5 * (i / 8)];
      }), 0.13, 6, STEEL);
    }
    // A low white rail around the foot.
    const [x, z] = [along(PLACE, foot), 158];
    if (foot === 1083) continue;
    for (const h of [0.45, 0.8]) for (const [dx, dz, w, d] of [[-1.35, 0, 0.09, 3.2], [1.35, 0, 0.09, 3.2], [0, -1.6, 2.8, 0.09], [0, 1.6, 2.8, 0.09]] as const) details.box(x + dx, z + dz, 1, 0, w, d, y + h, y + h + 0.13, RAIL, RAIL, true);
    for (const dx of [-1.35, 1.35]) for (const dz of [-1.6, 1.6]) details.box(x + dx, z + dz, 1, 0, 0.13, 0.13, y - 0.1, y + 1, RAIL);
  }
}

function bridge(site: Site): void {
  const { mesh, details } = site;
  const y = groundAt(site, 236, 150);
  roof(mesh, SLAB, y + TOP - 0.6, PANEL, { parapet: 0.6, plant: 0 });
  mesh.floor(SLAB, y + SOFFIT, paint('#f6f7f5', 'metal'), [], true);
  for (const s of sides(SLAB)) {
    if (Math.abs(s.n[1]) < 0.4) { mesh.wall(s.a, s.b, y + SOFFIT, y + TOP - 0.6, PANEL); continue; }
    mesh.wall(s.a, s.b, y + SOFFIT, y + 7.5, PANEL);
    mesh.wall(s.a, s.b, y + 7.5, y + 10.4, GLASS, { storeys: 1 });
    mesh.wall(s.a, s.b, y + 10.4, y + TOP - 0.6, PANEL);
    if (s.n[1] < 0 || s.length < 9) continue;
    // Pictures in the windows to the south, and the board for drivers.
    for (let d = 1; d + 3 < s.length; d += 4.2) patch(details, s, d, d + 3, y + 7.7, y + 10.2, 0.05, paint(['#b5404a', '#2f6f86', '#d9c9a4', '#46606b'][Math.round(d) % 4]!, Math.round(d) % 3 ? 'plain' : 'posters'));
    patch(details, s, s.length / 2 - 2.6, s.length / 2 + 2.6, y + 6.3, y + 7, 0.06, paint('#27304f'));
  }
  // Round columns in rows that leave the lanes free.
  for (const x of [215.5, 226.4, 236.3, 248.6]) for (const z of [163, 174.5]) {
    const at = [0, 0.7, -0.7, 1.4, -1.4, 2.1].map((by): P => [x + by, z]).find((p) => !streetBy(site, p, 0.7));
    if (!at) continue;
    mesh.turned(...at, [[0.48, y - 0.2], [0.48, y + SOFFIT]], 16, WHITE);
    // Those between the taxis stand on low yellow islands.
    if (x === 226.4) mesh.turned(...at, [[0.95, y - 0.1], [0.95, y + 0.2], [0.4, y + 0.22]], 16, paint('#d8b322'));
  }
  // Flat lamps in the ceiling.
  for (const x of [221, 231, 243]) for (const z of [162, 168.5, 175]) details.turned(x, z, [[0.01, y + SOFFIT - 0.05], [0.3, y + SOFFIT - 0.02]], 10, paint('#f2e3bd', 'plain', 'floodlit'));
  // The north side of the slab keeps clear of the sails.
  sails(site, y);
}

/** A clipped hedge on every strip between the lanes, where nothing is paved for walking or driving. */
function hedges(site: Site): void {
  const { city } = site;
  const line: P[] = [[236.4, 101], [236.4, 150]];
  const s = sides(line)[0]!;
  const n = Math.floor(s.length / 2.6);
  for (let i = 0; i < n; i++) {
    const [x, z] = spot(s, (i + 0.5) * 2.6);
    const wide = room(city, x - site.dx, z - site.dz);
    if (!wide) continue;
    const [left, right] = wide;
    if (right - left < 1.1) continue;
    const y = groundAt(site, x, z);
    bush(site, x + (left + right) / 2, z, y, [0, 1], 2.75, Math.min(1.9, right - left - 0.5), i % 5 < 3 ? 0.85 : 0.7, 4, i % 5 < 3 ? GREEN : DEEP);
  }
}

/** How far the strip reaches to the west and the east of a point before a road begins. */
function room(city: City, x: number, z: number): [number, number] | null {
  const near = city.streetsNear(x, z, 14).filter((s) => s.level === 0);
  const free = (px: number): boolean => city.isOpenGround(px, z) && !near.some((s) => nearestOn(s, px, z).distance < s.width / 2 + 0.2);
  if (!free(x)) return null;
  let [a, b] = [0, 0];
  while (a > -3 && free(x + a - 0.1)) a -= 0.1;
  while (b < 3 && free(x + b + 0.1)) b += 0.1;
  return [a, b];
}

export default {
  models: [
    { name: 'Bridge of shops over Harbourfront Walk', tile: '103_107', build: bridge },
    { name: 'Hedges between the lanes of Harbourfront Walk', tile: '103_107', build: hedges },
  ],
  corrections: {
    '5e2c511e': { hide: true, why: 'Modelled by hand in harbourfront-walk.ts, on columns with open lanes below' },
  },
} satisfies Landmark;
