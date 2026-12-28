/**
 * The corner of Marang Road and Telok Blangah Road, from street photos: the coach stand under a curved
 * roof on posts striped yellow and black, the low covered walk on blue posts behind it, the windowless
 * plant building of the station in white panels, and the white boards round the ground beside it.
 * Guessed: the back of the plant building, and where the boards end. Trees: data/trees/placed/marang-road.json.
 */
import { lettering } from '../../hdb/kit.ts';
import type { Site } from '../generic.ts';
import type { V3 } from '../mesh.ts';
import { inset, orient, tidy, type P, type Ring } from '../shape.ts';
import { lowest, sides, spot } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { mix, paint, steps } from './kit.ts';
import { patch, streetBy } from './marina-kit.ts';

const PANEL = paint('#dcdedb');
const JOINT = paint('#a3a8a6');
const BASE = paint('#2f3335');
const ROOF = paint('#6f7578', 'metal');
const YELLOW = paint('#d8a11f', 'metal');
const BLACK = paint('#2b2d2f', 'metal');
const BLUE = paint('#2b4f96', 'metal');
const SHEET = paint('#5d676c', 'metal');
const LINING = paint('#8d989b', 'metal');
const LOUVRE = paint('#a9afa6', 'metal');
const LAMP = paint('#f2e3bd', 'plain', 'lamp');
const BOARDS = paint('#e3e5e2', 'metal');

/** From metres east and north on the national grid to metres in tile 104_107. */
const at = (e: number, n: number): P => [e - 26624, 27648 - n];
const PLANT = '3a81e7e5';

function plant(site: Site): void {
  const { mesh, details, blockers } = site;
  const ring = orient(tidy(site.city.outline('104_107', PLANT), 0.5));
  const y = lowest(site, ring);
  const body = inset(ring, 0.35);
  mesh.walls(inset(body, 0.12), y - 0.2, y + 0.75, BASE);
  mesh.floor(body, y + 0.75, BASE, [], true);
  mesh.walls(body, y + 0.75, y + 3.45, PANEL);
  // A dark gap under the roof, which stands out all round.
  mesh.walls(inset(body, 0.5), y + 3.45, y + 4, BASE);
  mesh.floor(body, y + 3.45, PANEL);
  mesh.prism(inset(ring, -0.7), y + 4, y + 4.35, ROOF, paint('#8b9092', 'roof'), true);
  mesh.prism(inset(ring, 1.4), y + 4.35, y + 4.75, ROOF, paint('#8b9092', 'roof'));
  for (const s of sides(body)) {
    const n = Math.max(1, Math.round(s.length / 1.5));
    for (let i = 1; i < n; i++) patch(details, s, (s.length * i) / n - 0.015, (s.length * i) / n + 0.015, y + 0.75, y + 3.45, 0.012, JOINT);
    for (const h of [1.65, 2.55]) patch(details, s, 0, s.length, y + h - 0.015, y + h + 0.015, 0.012, JOINT);
  }
  blockers.rings.push({ points: body, bottom: y - 1, top: y + 4.5 });
}

/** The coach stand runs from west to east beside the kerb. `d` is metres from its west end, `o` metres from the kerb. */
const WEST = at(26652.6, 27598.3);
const EAST = at(26683.4, 27600);

function stand(site: Site): void {
  const { mesh, details, blockers } = site;
  const long = Math.hypot(EAST[0] - WEST[0], EAST[1] - WEST[1]);
  const t: P = [(EAST[0] - WEST[0]) / long, (EAST[1] - WEST[1]) / long];
  const p = (d: number, o: number): P => [WEST[0] + t[0] * d + t[1] * o, WEST[1] + t[1] * d - t[0] * o];
  const y = lowest(site, [p(0, 1), p(long, 1)]);
  const v = (d: number, o: number, h: number): V3 => { const [x, z] = p(d, o); return [x, y + h, z]; };
  const box = (d0: number, d1: number, o0: number, o1: number): Ring => orient([p(d0, o0), p(d1, o0), p(d1, o1), p(d0, o1)]);

  const floor = paint('#a19c92', 'roof');
  mesh.prism(box(-1.4, long + 0.2, 0.25, 5.2), y - 0.2, y + 0.1, floor, floor);

  // The roof bends up from behind the posts and out over the coaches.
  const bend = (k: number, more = 0): [number, number] => [mix(2.6, -3.5, k), 3.7 + Math.sin(k * Math.PI * 0.6) * 1.15 + more];
  const rows = steps(7);
  const over = (more: number): V3[][] => rows.map((k) => [0, long].map((d): V3 => v(d, ...bend(k, more))));
  mesh.sheet(over(0.1).map((row) => [...row].reverse()), SHEET, [12, 3]);
  mesh.sheet(over(0), LINING, [12, 3]);
  for (const k of [0, 1]) {
    const [o, h] = bend(k);
    mesh.prism(box(0, long, o - 0.05, o + 0.05), y + h - 0.06, y + h + 0.16, SHEET, SHEET, true);
  }
  const bays = 8;
  for (let i = 0; i <= bays; i++) {
    const d = 0.7 + ((long - 1.4) * i) / bays;
    details.tube(rows.map((k) => v(d, ...bend(k, -0.1))), 0.07, 5, YELLOW);
    details.tube([v(d, 0.95, 3.4), v(d, 0.45, 4.2), v(d, -0.9, 4.68)], 0.09, 5, YELLOW);
    const [lx, lz] = p(d, 3.6);
    details.box(lx, lz, t[0], t[1], 1.1, 0.14, y + 2.66, y + 2.74, LAMP, LAMP, true);
    const [ux, uz] = p(d + 1.8, 0.2);
    if (i < bays) details.box(ux, uz, t[0], t[1], 1.1, 0.14, y + bend(0.39)[1] - 0.2, y + bend(0.39)[1] - 0.1, LAMP, LAMP, true);
    const [x, z] = p(d, 0.95);
    for (let k = 0; k < 11; k++) mesh.turned(x, z, [[0.15, y - 0.1 + k * 0.38], [0.15, y + 0.28 + k * 0.38]], 8, k % 2 ? BLACK : YELLOW);
    blockers.circles.push([x, z, 0.18, y - 0.5, y + 4]);
  }
  for (const o of [2.4, 1, -0.4, -1.8, -3]) {
    const k = (2.6 - o) / 6.1;
    details.tube([v(0, o, bend(k)[1] - 0.05), v(long, o, bend(k)[1] - 0.05)], 0.035, 4, BLACK);
  }
  // A band of louvres closes the gap above the covered walk.
  mesh.prism(box(0.6, long - 0.6, 2.5, 2.56), y + 2.95, y + 3.7, LOUVRE, LOUVRE, true);

  // The covered walk behind, lower, on blue posts.
  const arch = (k: number, more: number): [number, number] => [mix(2.3, 5, k), 2.5 + Math.sin(k * Math.PI) * 0.35 + more];
  const low = (more: number): V3[][] => steps(5).map((k) => [-1.2, long].map((d): V3 => v(d, ...arch(k, more))));
  mesh.sheet(low(0.08), SHEET, [12, 2]);
  mesh.sheet(low(0).map((row) => [...row].reverse()), LINING, [12, 2]);
  for (const o of [2.3, 5]) mesh.prism(box(-1.2, long, o - 0.05, o + 0.05), y + 2.42, y + 2.6, SHEET, SHEET, true);
  for (let i = 0; i <= bays; i++) {
    const [x, z] = p(-0.8 + (long * i) / bays, 4.75);
    if (streetBy(site, [x, z], 0.2)) continue;
    mesh.turned(x, z, [[0.075, y - 0.1], [0.075, y + 2.55]], 7, BLUE);
    blockers.circles.push([x, z, 0.1, y - 0.5, y + 2.5]);
  }
  // Signs at the west end: a red ring on blue, and a pole in black and white with a red box.
  const disc = (d: number, r: number, ink: ReturnType<typeof paint>, out: number): void => {
    const rim = steps(16).map((k): V3 => v(d - out, 0.2 + Math.cos(k * 2 * Math.PI) * r, 5.1 + Math.sin(k * 2 * Math.PI) * r));
    for (let i = 0; i < 16; i++) { details.quad(v(d - out, 0.2, 5.1), rim[i]!, rim[i + 1]!, rim[i + 1]!, ink); details.quad(v(d - out, 0.2, 5.1), rim[i + 1]!, rim[i]!, rim[i]!, ink); }
  };
  mesh.prism(box(0.1, 0.16, -0.3, 0.7), y + 4.45, y + 5.75, BOARDS, BOARDS, true);
  disc(0.1, 0.42, paint('#c3322b', 'metal'), 0.02);
  disc(0.1, 0.3, BLUE, 0.04);
  const [x, z] = p(-2.6, 0.8);
  if (!streetBy(site, [x, z], 0.2)) {
    for (let k = 0; k < 9; k++) mesh.turned(x, z, [[0.06, y - 0.1 + k * 0.34], [0.06, y + 0.24 + k * 0.34]], 7, k % 2 ? BLACK : BOARDS);
    mesh.box(x, z, t[0], t[1], 0.28, 0.28, y + 2.96, y + 3.5, paint('#d8512f', 'metal'));
    blockers.circles.push([x, z, 0.1, y - 0.5, y + 3]);
  }
}

/** White boards with a green net above, and red and white barriers at their foot. */
function boards(site: Site): void {
  const { mesh, details, blockers } = site;
  const line = [at(26646.6, 27641), at(26647.4, 27628.4), at(26672.4, 27624.6)];
  const y = lowest(site, line);
  const net = paint('#2f7d62', 'metal');
  for (let i = 0; i < 2; i++) {
    const [a, b] = [line[i]!, line[i + 1]!];
    for (const [p, q] of [[a, b], [b, a]] as const) {
      mesh.wall(p, q, y - 0.2, y + 2.35, BOARDS);
      if (i) mesh.wall(p, q, y + 2.35, y + 3.4, net);
    }
    blockers.walls.push([...a, ...b, y - 0.5, y + 2.4]);
  }
  const front = sides([line[1]!, line[2]!])[0]!;
  const out = front.n[1] > 0 ? 0.6 : -0.6;
  for (let k = 0; k < 9; k++) {
    const [x, z] = spot(front, 1 + k * 1.75, out);
    details.box(x, z, front.t[0], front.t[1], 1.6, 0.4, y, y + 0.8, k % 2 ? BOARDS : paint('#c9452f', 'metal'));
  }
}

/** The green plate with the name of the road. */
function plate(site: Site): void {
  const { mesh, details, blockers } = site;
  const [x, z] = at(26644.2, 27599.6);
  const y = lowest(site, [[x, z]]);
  const green = paint('#1f6b4f', 'metal', 'white');
  for (const dx of [-0.5, 0.5]) mesh.turned(x + dx, z, [[0.035, y - 0.1], [0.035, y + 2.5]], 6, paint('#b9bdbd', 'metal'));
  details.box(x, z, 1, 0, 1.5, 0.05, y + 2.2, y + 2.55, green);
  for (const f of [1, -1]) lettering(details, 'MARANG RD', x, z + f * 0.035, { nx: 0, nz: f }, y + 2.27, 0.2, green, 1.3);
  blockers.walls.push([x - 0.5, z, x + 0.5, z, y - 0.5, y + 2]);
}

export default {
  models: [
    { name: 'Plant building of HarbourFront station', tile: '104_107', build: plant },
    { name: 'Coach stand at HarbourFront', tile: '104_107', build: stand },
    { name: 'Boards and road sign on Marang Road', tile: '104_107', build: (site) => { boards(site); plate(site); } },
  ],
  corrections: {
    [PLANT]: { hide: true, why: 'The plant building of the station, modelled by hand in marang-road.ts' },
    '78f66d0e': { hide: true, why: 'The coach stand, modelled by hand in marang-road.ts, and the covered walk east of it, which the street layer draws' },
  },
} satisfies Landmark;
