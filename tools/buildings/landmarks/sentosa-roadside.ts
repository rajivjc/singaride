/**
 * Small buildings beside Artillery Avenue and Imbiah Road on Sentosa: a white house with a
 * verandah and green balcony rails, a hall on arches of red brick, open pavilions, shelters
 * and bus stops under red tiles, and the canopy where buses stop at Imbiah.
 * Fronts were checked against photos. Guessed: the backs, and all heights.
 */
import type { Site } from '../generic.ts';
import type { Paint, V3 } from '../mesh.ts';
import { inset, orient, type P, type Ring } from '../shape.ts';
import { lowest, sides, spot, type Side } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { mix, paint, steps } from './kit.ts';
import { slab, streetBy } from './marina-kit.ts';
import { arch, house } from './sentosa-imbiah.ts';
import { PAVING, hipRoof } from './sentosa-kit.ts';

const PLASTER = paint('#e4e2da');
const BRICK = paint('#a5553e', 'brick');
const GREEN = paint('#1f5a4c', 'metal');
const BROWN = paint('#5b3a2c', 'metal');
const STONE = paint('#8d8579', 'roof');
const LOUVRES = paint('#6d655c', 'louvred');
const PALE = paint('#c9cdce', 'metal');
const SCREEN = paint('#3a3f40', 'metal');

const lerp = (a: P, b: P, t: number): P => [mix(a[0], b[0], t), mix(a[1], b[1], t)];

interface Pavilion {
  corners: Ring;
  high: number;
  post: Paint;
  /** Half the width of a post at its foot and at its top. */
  thick: [number, number];
  bay: number;
  rail?: Paint;
  /** The side that is closed with a screen, by its number. */
  closed?: number;
  /** The beams below the roof, and its tiles, where they aren't the usual brown and red. */
  beam?: Paint;
  tiles?: Paint;
}

/** An open pavilion: posts on a low floor under a hipped roof. */
export function pavilion(site: Site, asked: Pavilion): void {
  const { mesh, details, blockers } = site;
  const o = { ...asked, corners: orient(asked.corners) };
  const y = lowest(site, o.corners);
  const ring = inset(o.corners, 0.45);
  mesh.prism(inset(o.corners, 0.1), y - 0.3, y + 0.1, PAVING, PAVING);
  sides(ring).forEach((s, k) => {
    const n = Math.max(1, Math.round(s.length / o.bay));
    for (let i = 0; i < n; i++) {
      const [x, z] = spot(s, (s.length * i) / n);
      if (streetBy(site, [x, z], 0.5)) continue;
      const foot = (half: number): Ring => [[x - half, z + half], [x + half, z + half], [x + half, z - half], [x - half, z - half]];
      mesh.loft(foot(o.thick[0]), y, foot(o.thick[1]), y + o.high, o.post);
      blockers.circles.push([x, z, o.thick[0], y - 0.5, y + o.high]);
    }
    slab(mesh, s, 0, s.length, y + o.high - 0.3, y + o.high, -0.12, 0.12, o.beam ?? o.rail ?? BROWN);
    const way = streetBy(site, spot(s, s.length / 2), 1.2);
    if (k === o.closed) slab(mesh, s, 0.3, s.length - 0.3, y + 0.35, y + 2.3, -0.06, 0.06, SCREEN);
    else if (o.rail && !way) for (let i = 0; i < n; i++) {
      const [a, b] = [spot(s, (s.length * i) / n), spot(s, (s.length * (i + 1)) / n)];
      balustrade(site, a, b, y + 0.35, 0.8, o.rail);
    }
  });
  if (o.closed !== undefined) {
    // A bench along the screen.
    const s = sides(ring)[o.closed]!;
    slab(details, s, 0.6, s.length - 0.6, y + 0.42, y + 0.5, -0.6, -0.12, BROWN);
  }
  hipRoof(mesh, o.corners, y + o.high, 0.6, 0.55, o.tiles);
}

/** Two rails with crosses between them. */
function balustrade({ details, mesh }: Site, a: P, b: P, y: number, tall: number, p: Paint): void {
  const at = (t: number, h: number): V3 => { const [x, z] = lerp(a, b, t); return [x, y + h, z]; };
  for (const h of [0, tall]) mesh.tube([at(0, h), at(1, h)], 0.045, 4, p);
  for (const [t, u] of [[0, 0.5], [0.5, 1]] as const) {
    details.tube([at(t, 0), at(u, tall)], 0.03, 4, p);
    details.tube([at(t, tall), at(u, 0)], 0.03, 4, p);
  }
}

function veranda(site: Site): void {
  const corners = orient([[176, 253], [192, 253], [192, 243.4], [176, 243.4]]);
  house(site, corners, { storey: 3.9, bay: 3.2, hips: [corners], rail: GREEN });
  pavilion(site, { corners: [[206, 249], [215, 249], [215, 245.2], [206, 245.2]], high: 2.9, post: BRICK, thick: [0.36, 0.26], bay: 3, rail: GREEN });
  pavilion(site, { corners: [[229.6, 256], [237.6, 256.9], [238.3, 250.6], [230.3, 249.7]], high: 2.9, post: BRICK, thick: [0.36, 0.26], bay: 3, rail: GREEN });
}

/** A hall with rows of louvred windows over an arcade of brick, under wide white eaves. */
function arcade(site: Site): void {
  const { mesh, blockers } = site;
  const ring = orient([[-17, 260], [17, 265], [19, 252], [-14.4, 246.4]]);
  const y = lowest(site, ring);
  const [first, top] = [y + 4.1, y + 8.8];
  const back = inset(ring, 2.2);
  mesh.walls(back, y - 0.2, first, paint('#b06a50', 'brick'));
  mesh.floor(ring, y + 0.1, PAVING);
  mesh.floor(ring, first - 0.3, PLASTER, [], true);
  for (const s of sides(ring)) {
    const n = Math.max(1, Math.round(s.length / 4.2));
    const w = s.length / n;
    for (let i = 0; i < n; i++) arch(mesh, s, i * w, (i + 1) * w, y, first, 0.95, 0, PLASTER);
    for (let i = 0; i <= n; i++) {
      const u = Math.min(s.length - 0.55, Math.max(0.55, i * w));
      const [x, z] = spot(s, u, -0.2);
      mesh.box(x, z, s.t[0], s.t[1], 1.12, 0.62, y - 0.2, y + 0.45, PLASTER);
      mesh.box(x, z, s.t[0], s.t[1], 1.02, 0.54, y + 0.45, y + 1.95, BRICK);
      mesh.box(x, z, s.t[0], s.t[1], 1.14, 0.64, y + 1.95, y + 2.12, PLASTER);
      blockers.circles.push([x, z, 0.55, y - 0.5, first]);
    }
    storey(s, n, w);
  }

  function storey(s: Side, n: number, w: number): void {
    mesh.wall(s.a, s.b, first, top, PLASTER);
    slab(mesh, s, 0, s.length, first - 0.05, first + 0.16, 0, 0.12, PLASTER);
    for (let i = 0; i < n; i++) {
      slab(mesh, s, i * w - 0.22, i * w + 0.22, first, top, 0, 0.22, PLASTER);
      // Two rows of four louvred windows in each bay.
      for (const [h0, h1] of [[1.05, 2.2], [2.5, 4.1]] as const) for (let k = 0; k < 4; k++) {
        const u = i * w + 0.45 + ((w - 0.9) * k) / 4;
        slab(site.details, s, u + 0.06, u + (w - 0.9) / 4 - 0.06, first + h0, first + h1, 0, 0.05, LOUVRES);
      }
    }
  }
  // The eaves rise outwards to a thin green edge.
  const wide = inset(ring, -2);
  mesh.loft(ring, top - 0.05, wide, top + 0.55, PLASTER);
  mesh.floor(wide, top + 0.56, PLASTER, [], true);
  mesh.walls(wide, top + 0.55, top + 0.8, paint('#5f8f7b', 'metal'));
  const [a, b, c, d] = wide as [P, P, P, P];
  const ridge = [lerp(lerp(a, d, 0.5), lerp(b, c, 0.5), 0.2), lerp(lerp(a, d, 0.5), lerp(b, c, 0.5), 0.8)] as const;
  const [m, k] = ridge.map(([x, z]): V3 => [x, top + 2.6, z]) as [V3, V3];
  const v = ([x, z]: P): V3 => [x, top + 0.8, z];
  const sheet = paint('#7fa08f', 'metal');
  mesh.quad(v(a), v(b), k, m, sheet, [0, 0, 9, 2]);
  mesh.quad(v(c), v(d), m, k, sheet, [0, 0, 9, 2]);
  mesh.quad(v(b), v(c), k, k, sheet, [0, 0, 4, 2]);
  mesh.quad(v(d), v(a), m, m, sheet, [0, 0, 4, 2]);
}

/** Bus stops with a tiled roof on brown posts, with a screen and a bench at the back. */
const stop = (corners: Ring, closed: number) => (site: Site): void => pavilion(site, { corners, high: 2.7, post: BROWN, thick: [0.24, 0.2], bay: 3.4, closed });

function shophouse(site: Site): void {
  const hip = orient([[153, 135], [177, 172], [193, 162], [169, 125]]);
  house(site, hip, { storey: 4, bay: 3.9, hips: [hip] });
  pavilion(site, { corners: [[195, 147], [201, 151], [207, 142], [201, 138]], high: 3, post: STONE, thick: [0.3, 0.26], bay: 3.2 });
}

/** The canopy at Imbiah: a grey metal roof that slopes back from the kerb, on slim white posts. */
function canopy(site: Site): void {
  const { mesh, blockers } = site;
  const [a, b]: [P, P] = [[-14, 200.5], [10.5, 188]];
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const t: P = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
  const y = lowest(site, [a, b]);
  const at = (u: number, v: number, h: number): V3 => [a[0] + t[0] * u + t[1] * v, y + h, a[1] + t[1] * u - t[0] * v];
  const deep = 5;
  const roof = [at(0, -0.8, 3.9), at(long, -0.8, 3.9), at(long, deep, 3.1), at(0, deep, 3.1)] as const;
  mesh.quad(roof[0], roof[1], roof[2], roof[3], PALE, [0, 0, long / 3, 2]);
  const under = roof.map(([x, h, z]): V3 => [x, h - 0.16, z]) as [V3, V3, V3, V3];
  mesh.quad(under[1], under[0], under[3], under[2], PALE, [0, 0, long / 3, 2]);
  roof.forEach((p, i) => { const k = (i + 1) % 4; mesh.quad(under[i]!, under[k]!, roof[k]!, p, PALE, [0, 0, 1, 0.1]); });
  for (const u of steps(5).map((k) => 0.6 + k * (long - 1.2))) for (const v of [0.6, deep - 0.5]) {
    const [x, , z] = at(u, v, 0);
    if (streetBy(site, [x, z], 0.6)) continue;
    mesh.tube([[x, y - 0.2, z], [x, y + 3.75 - v * 0.14, z]], 0.09, 7, PALE);
    blockers.circles.push([x, z, 0.12, y - 0.5, y + 3]);
  }
}

const shelter = (corners: Ring, high = 2.9) => (site: Site): void => pavilion(site, { corners, high, post: BROWN, thick: [0.22, 0.22], bay: 3.6 });

const why = 'Modelled by hand in sentosa-roadside.ts';
const hidden = (...ids: string[]): Landmark['corrections'] => Object.fromEntries(ids.map((id) => [id, { hide: true, why }]));

export default {
  models: [
    { name: 'Artillery Avenue: verandah house and pavilions', tile: '104_102', build: veranda },
    { name: 'Artillery Avenue: hall on brick arches', tile: '105_102', build: arcade },
    { name: 'Artillery Avenue: white arcade', tile: '103_102', build: shophouse },
    { name: 'Artillery Avenue: western bus stop', tile: '104_102', build: stop([[17, 157], [25, 163], [28, 158.6], [20, 152.6]], 2) },
    { name: 'Artillery Avenue: middle bus stop', tile: '104_102', build: stop([[223, 225.5], [233, 226], [233, 221.4], [223, 220.9]], 2) },
    { name: 'Imbiah Road: canopy', tile: '102_103', build: canopy },
    { name: 'Imbiah Road: shelter at the crossing', tile: '102_103', build: shelter([[58.5, 196], [62.2, 201], [72, 194], [68.3, 189]]) },
    { name: 'Imbiah Road: shelter at the turning circle', tile: '102_103', build: shelter([[105, 171.5], [107.5, 178], [118.5, 174], [116, 167.5]]) },
  ],
  corrections: hidden('75df46f7', 'fa17cba2', '50e60c70', 'f973bb60', '7b572e78', 'e209d08e', '4dcb6698', 'b4d52d4c', '9f9d79e2', 'd994e503'),
} satisfies Landmark;
