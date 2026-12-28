/**
 * The foot of Seah Im Road, from street photos: the cream office of the bus interchange under
 * its green roof, on a bank of turf with stairs, the drive and the red-roofed hut beside the food
 * centre, the tall hedge across the road, and the barriers and signs at the way into the car park.
 *
 * In life the interchange stands some three metres above the road. The land here is level, so
 * the bank is lower and only as deep as there is room before the office.
 * Guessed: the sides of the office that face away from the road, and the wording of the signs.
 */
import { lettering } from '../../hdb/kit.ts';
import type { Site } from '../generic.ts';
import type { V3 } from '../mesh.ts';
import { inset, orient, type P, type Ring } from '../shape.ts';
import { lowest, sides, spot, type Side } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { mix, paint, steps } from './kit.ts';

const CREAM = paint('#dcd5c5');
const WHITE = paint('#e4e3dd');
const GREEN = paint('#2f7d6a', 'metal');
const RED = paint('#b8492f', 'metal');
const GLASS = paint('#62757a', 'metal');
const GRASS = paint('#dfe39a', 'planting', 'olive');
const HEDGE = paint('#93b870', 'planting', 'moss');
const CONCRETE = paint('#aaa69b');
const STEEL = paint('#b9bdbd', 'metal');
const CABINET = paint('#a9adaa', 'metal');
const YELLOW = paint('#e0a020', 'metal');
const BLACK = paint('#2c2f31', 'metal');
const ORANGE = paint('#dd6a1f', 'metal');
const BLUE = paint('#2b5fa6', 'metal', 'white');

/** From metres east and north on the national grid to metres in tile 103_108. */
const at = (e: number, n: number): P => [e - 26368, 27904 - n];
const line = (list: readonly (readonly [number, number])[]): P[] => list.map(([e, n]) => at(e, n));

/** How high the office stands. */
const UP = 2;

/** A window, a board or a machine on a wall: a thin box `out` metres from it. */
function plate({ details }: Site, s: Side, u: number, wide: number, low: number, high: number, p: ReturnType<typeof paint>, deep = 0.08): void {
  const [x, z] = spot(s, u, deep / 2);
  details.box(x, z, s.t[0], s.t[1], wide, deep, low, high, p, p, true);
}

function office(site: Site): void {
  const { mesh, details, blockers } = site;
  const roof = line([[26364.9, 27733.3], [26377.3, 27724], [26390, 27741], [26383.8, 27752.7], [26371, 27741.4]]);
  const body = orient(line([[26366.6, 27733.4], [26377, 27725.6], [26385.2, 27736.6], [26375, 27744]]));
  const y = lowest(site, body);
  const floor = y + UP;
  mesh.walls(body, y - 0.3, floor + 3.2, CREAM);
  blockers.rings.push({ points: body, bottom: y - 1, top: floor + 4 });
  const over = inset(orient(roof), -1);
  mesh.floor(over, floor + 3.05, paint('#c9c4b6'), [], true);
  mesh.walls(over, floor + 3.05, floor + 4.25, GREEN);
  mesh.floor(over, floor + 4.25, paint('#8d9593', 'roof'));
  // Posts where the roof goes on over the waiting buses.
  for (const p of line([[26387.4, 27741.4], [26383, 27749.5], [26376.6, 27745.2]])) {
    mesh.turned(...p, [[0.16, y - 0.2], [0.16, floor + 3.1]], 8, CREAM);
    blockers.circles.push([...p, 0.2, y - 0.5, floor + 3]);
  }
  const walls = sides(body);
  const west = walls.reduce((a, b) => (b.n[0] < a.n[0] ? b : a));
  const south = walls.reduce((a, b) => (b.n[1] > a.n[1] ? b : a));
  // Long high windows, a door and a notice towards the road, and machines for cool air on the south side.
  for (const [u, wide] of [[west.length - 3.2, 3.8], [west.length - 8.4, 1.3]] as const) plate(site, west, u, wide, floor + 1.9, floor + 2.5, GLASS);
  plate(site, west, west.length - 6.6, 0.6, floor + 1.7, floor + 2.4, BLACK);
  plate(site, west, west.length - 9.6, 0.5, floor + 0.9, floor + 1.3, YELLOW);
  for (const u of [3, 6.4, 9.8]) {
    plate(site, south, u + 1.6, 1.9, floor + 1.7, floor + 2.3, GLASS);
    plate(site, south, u, 0.95, floor + 1.55, floor + 2.3, STEEL, 0.42);
    const [x, z] = spot(south, u, 0.45);
    const ring = steps(10).map((t): V3 => [x + south.t[0] * Math.cos(t * Math.PI * 2) * 0.28, floor + 1.93 + Math.sin(t * Math.PI * 2) * 0.28, z + south.t[1] * Math.cos(t * Math.PI * 2) * 0.28]);
    details.tube(ring, 0.04, 4, BLACK);
  }
  // A clipped hedge along the foot of both walls.
  for (const [s, from, to] of [[west, 1.5, west.length + 0.3], [south, 0.2, south.length - 0.5]] as const) {
    mesh.prism(orient([spot(s, from, 0.35), spot(s, to, 0.35), spot(s, to, 1.25), spot(s, from, 1.25)]), y - 0.1, floor + 0.85, HEDGE);
  }
}

/** Turf from the path up to a crest. Each corner gives its foot, its crest and how high that is. */
function bank(site: Site, corners: readonly (readonly [number, number, number, number, number])[], behind: P | null): void {
  const { mesh, blockers } = site;
  const feet = corners.map(([e, n]) => at(e, n));
  const tops = corners.map(([, , e, n]) => at(e, n));
  const y = lowest(site, feet);
  const row = (t: number): V3[] => corners.map(([, , , , h], i): V3 => [mix(feet[i]![0], tops[i]![0], t), y - 0.05 + h * Math.sin((t * Math.PI) / 2), mix(feet[i]![1], tops[i]![1], t)]);
  const rows = [0, 0.3, 0.65, 1].map(row);
  if (behind) rows.push(corners.map((_, i): V3 => [tops[i]![0] + behind[0], y - 0.1, tops[i]![1] + behind[1]]));
  mesh.sheet(rows, GRASS, [8, 2], true);
  const inner = behind ? tops.map((p): P => [p[0] + behind[0] * 0.7, p[1] + behind[1] * 0.7]) : tops;
  blockers.rings.push({ points: orient([...feet.map((p, i): P => [mix(p[0], tops[i]![0], 0.12), mix(p[1], tops[i]![1], 0.12)]), ...inner.reverse()]), bottom: y - 0.5, top: y + 2 });
}

/** Concrete stairs from one point up to another, with a rail on each side. */
function flight(site: Site, from: P, to: P, wide: number, high: number, p: ReturnType<typeof paint>): void {
  const { mesh, details, blockers } = site;
  const y = lowest(site, [from]);
  const s = sides([from, to])[0]!;
  const n = Math.round(high / 0.165);
  for (let i = 0; i < n; i++) {
    const [a, b] = [(s.length * i) / n, s.length + 0.6];
    mesh.prism(orient([spot(s, a, -wide / 2), spot(s, b, -wide / 2), spot(s, b, wide / 2), spot(s, a, wide / 2)]), y + (i / n) * high - 0.2, y + ((i + 1) / n) * high, p);
  }
  for (const o of [-wide / 2, wide / 2]) {
    for (const h of [0.5, 0.95]) details.tube([0, s.length].map((u): V3 => { const [x, z] = spot(s, u, o); return [x, y + (u / s.length) * high + h, z]; }), 0.035, 5, STEEL);
    for (const t of steps(5)) { const [x, z] = spot(s, s.length * t, o); details.box(x, z, 1, 0, 0.05, 0.05, y + high * t, y + high * t + 0.95, STEEL); }
  }
  blockers.rings.push({ points: orient([spot(s, 0.2, -wide / 2), spot(s, s.length, -wide / 2), spot(s, s.length, wide / 2), spot(s, 0.2, wide / 2)]), bottom: y - 0.5, top: y + high + 0.5 });
}

/** The drive with its white wall and raised arm, the hut with a red roof edge, and the board of the food centre. */
function drive(site: Site): void {
  const { mesh, details, blockers } = site;
  const [a, b] = [at(26364.6, 27720.8), at(26375.5, 27723.2)];
  const y = lowest(site, [a, b]);
  const w = sides([a, b])[0]!;
  for (let i = 0; i < 4; i++) mesh.prism(orient([spot(w, (w.length * i) / 4, -0.12), spot(w, (w.length * (i + 1)) / 4, -0.12), spot(w, (w.length * (i + 1)) / 4, 0.12), spot(w, (w.length * i) / 4, 0.12)]), y - 0.2, y + 0.75 + i * 0.25, WHITE);
  blockers.walls.push([...a, ...b, y - 0.5, y + 1.5]);

  const [cx, cz] = at(26371.4, 27713.8);
  const t: P = [0.83, -0.56];
  const hut: Ring = orient([[-3, -2.1], [3, -2.1], [3, 2.1], [-3, 2.1]].map(([u, v]): P => [cx + t[0] * u! - t[1] * v!, cz + t[1] * u! + t[0] * v!]));
  mesh.walls(hut, y - 0.2, y + 3.4, WHITE);
  const cap = inset(hut, -0.45);
  mesh.prism(cap, y + 3.1, y + 4, RED, paint('#9a9d98', 'roof'), true);
  blockers.rings.push({ points: hut, bottom: y - 0.5, top: y + 4 });
  for (const s of sides(hut)) if (s.n[0] < -0.4 || s.n[1] < -0.4) for (let u = 1; u < s.length - 0.6; u += 1.5) plate(site, s, u, 1, y + 2.2, y + 2.75, GLASS);

  // The arm stands up, so that the drive is open.
  const [px, pz] = at(26365.2, 27717.4);
  mesh.box(px, pz, 1, 0, 0.36, 0.36, y, y + 1, YELLOW);
  for (const k of steps(7).slice(0, -1)) details.tube([k, k + 1 / 7].map((v): V3 => [px + v * 0.8, y + 0.9 + v * 4, pz + v * 1.2]), 0.045, 4, Math.round(k * 7) % 2 ? BLACK : YELLOW);
  blockers.circles.push([px, pz, 0.3, y - 0.5, y + 1]);
  // Two grey cabinets on the turf.
  for (const [e, n, tall] of [[26364.2, 27708.4, 1.6], [26365.4, 27707.4, 1.3]] as const) {
    const [x, z] = at(e, n);
    mesh.box(x, z, 0.8, 0.6, 1.1, 0.55, y, y + tall, CABINET);
    blockers.circles.push([x, z, 0.6, y - 0.5, y + tall]);
  }
  // The board of the food centre at the corner, towards the crossing.
  const s = sides([at(26370.6, 27705.5), at(26371.9, 27703)])[0]!;
  const board = paint('#e9e7e1', 'plain', 'oxblood');
  const middle = spot(s, s.length / 2);
  mesh.box(...middle, s.t[0], s.t[1], 2.8, 0.24, y - 0.2, y + 4.4, board, board, true);
  blockers.walls.push([...s.a, ...s.b, y - 0.5, y + 4]);
  for (const f of [1, -1]) ['CENTRE', 'FOOD', 'SEAH IM'].forEach((word, i) => {
    const [x, z] = spot(s, s.length / 2, 0.13 * f);
    lettering(mesh, word, x, z, { nx: s.n[0] * f, nz: s.n[1] * f }, y + 1.8 + i * 0.85, 0.62, board, 2.4);
  });
}

/** The tall clipped hedge around the substation across the road. Its leaves are in data/trees/placed/seah-im-road.json. */
const HEDGES = [[26317.9, 27748.4], [26320.4, 27760.4]] as const;

function hedge(site: Site): void {
  const { mesh, blockers } = site;
  const run = line(HEDGES);
  const y = lowest(site, run);
  for (const s of sides(run).slice(0, -1)) {
    const ring = orient([spot(s, 0, -0.5), spot(s, s.length, -0.5), spot(s, s.length, 0.5), spot(s, 0, 0.5)]);
    mesh.prism(ring, y - 0.2, y + 3.6, HEDGE);
    blockers.rings.push({ points: ring, bottom: y - 0.5, top: y + 3.6 });
  }
}

/** Ticket machines on a kerb striped yellow and black, and the signs for the car park. */
function gates(site: Site): void {
  const { mesh, details, blockers } = site;
  const kerb = sides(line([[26341.6, 27766.8], [26347.6, 27758.6]]))[0]!;
  const y = lowest(site, [kerb.a, kerb.b]);
  const n = 12;
  for (let i = 0; i < n; i++) mesh.prism(orient([spot(kerb, (kerb.length * i) / n, -0.32), spot(kerb, (kerb.length * (i + 1)) / n, -0.32), spot(kerb, (kerb.length * (i + 1)) / n, 0.32), spot(kerb, (kerb.length * i) / n, 0.32)]), y - 0.1, y + 0.2, i % 2 ? BLACK : YELLOW);
  blockers.walls.push([...kerb.a, ...kerb.b, y - 0.5, y + 1.2]);
  for (const [u, blue] of [[1.4, 0], [4, 1], [6.2, 0], [8.6, 1]] as const) {
    const [x, z] = spot(kerb, u);
    if (blue) mesh.box(x, z, kerb.t[0], kerb.t[1], 0.42, 0.36, y + 0.2, y + 0.8, BLUE);
    mesh.box(x, z, kerb.t[0], kerb.t[1], 0.42, 0.36, y + (blue ? 0.8 : 0.2), y + (blue ? 1.55 : 1.25), ORANGE);
    if (!blue) details.tube([[x, y + 1.1, z], [x + kerb.n[0] * 0.7, y + 2.8, z + kerb.n[1] * 0.7]], 0.045, 4, WHITE);
  }
  for (const u of [0.4, 2.6, 7.4, 9.7]) {
    const [x, z] = spot(kerb, u);
    const hoop = steps(6).map((k): V3 => { const c = Math.cos(k * Math.PI) * 0.24; return [x + kerb.n[0] * c, y + 0.95 + Math.sin(k * Math.PI) * 0.22, z + kerb.n[1] * c]; });
    details.tube([[hoop[0]![0], y + 0.2, hoop[0]![2]], ...hoop, [hoop[6]![0], y + 0.2, hoop[6]![2]]], 0.05, 5, YELLOW);
    details.tube(hoop.slice(2, 5), 0.057, 5, BLACK);
  }
  // A tall board with a P, and a green and a blue sign on one post. They face the traffic from the south.
  const [x, z] = at(26352.6, 27766.6);
  const pole = paint('#e6c63a', 'metal', 'blue');
  mesh.box(x, z, 1, 0, 1.5, 0.3, y - 0.1, y + 3.7, pole);
  for (const f of [1, -1]) {
    const face = { nx: 0, nz: f };
    plate(site, sides(f > 0 ? [[x - 0.7, z + 0.15], [x + 0.7, z + 0.15]] : [[x + 0.7, z - 0.15], [x - 0.7, z - 0.15]])[0]!, 0.7, 1.4, y + 2.3, y + 3.6, paint('#d9632b', 'metal', 'white'), 0.03);
    lettering(details, 'P', x, z + f * 0.2, face, y + 2.45, 1, paint('#d9632b', 'plain', 'white'));
    lettering(details, 'CAR PARK', x, z + f * 0.17, face, y + 1.7, 0.26, pole, 1.3);
  }
  blockers.circles.push([x, z, 0.8, y - 0.5, y + 3.7]);
  const [gx, gz] = at(26357.4, 27765.2);
  mesh.turned(gx, gz, [[0.05, y - 0.1], [0.05, y + 3.9]], 6, STEEL);
  const green = paint('#1f6f57', 'metal', 'white');
  details.box(gx, gz, 1, 0, 1.5, 0.05, y + 2.9, y + 3.9, green);
  details.box(gx, gz, 1, 0, 1.2, 0.05, y + 2.05, y + 2.8, BLUE);
  for (const f of [1, -1]) {
    lettering(details, 'PUBLIC', gx, gz + f * 0.03, { nx: 0, nz: f }, y + 3.45, 0.28, green, 1.3);
    lettering(details, 'CAR PARK', gx, gz + f * 0.03, { nx: 0, nz: f }, y + 3.02, 0.28, green, 1.3);
    lettering(details, 'COACHES', gx, gz + f * 0.03, { nx: 0, nz: f }, y + 2.3, 0.24, BLUE, 1);
  }
  blockers.circles.push([gx, gz, 0.12, y - 0.5, y + 3.8]);
}

const WEST = [
  [26364.3, 27722.2, 26374.4, 27726.2, 2], [26362.9, 27727.2, 26369, 27730.4, 2], [26362.9, 27732.5, 26366, 27733.6, 2],
  [26364.9, 27742.2, 26371.8, 27741, 2], [26368.5, 27752.4, 26375.6, 27747.4, 1.6], [26374.5, 27760, 26379.6, 27754.6, 0.4],
] as const;
const CORNER = [[26364, 27714.4, 26368, 27713.9, 0.8], [26362, 27710.8, 26368, 27711.4, 0.9], [26363.8, 27707, 26370, 27709, 0.9]] as const;

export default {
  models: [
    { name: 'Office of HarbourFront bus interchange', tile: '103_108', build: (site) => {
      office(site);
      bank(site, WEST, [2.6, 1.4]);
      flight(site, at(26365.8, 27745), at(26373.4, 27743.2), 2, UP, CONCRETE);
    } },
    { name: 'Seah Im Road by the food centre', tile: '103_108', build: (site) => {
      drive(site);
      bank(site, CORNER, null);
      flight(site, at(26362.8, 27712.8), at(26367.4, 27712.4), 1.4, 0.8, paint('#b5714f'));
    } },
    { name: 'Hedge and car park gates on Seah Im Road', tile: '103_108', build: (site) => { hedge(site); gates(site); } },
  ],
  corrections: {
    ccc5e181: { hide: true, why: 'The hut beside the food centre, modelled by hand in seah-im-road.ts' },
  },
} satisfies Landmark;
