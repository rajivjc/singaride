/**
 * Two places of worship in Toa Payoh, from street photos of January and June 2023. Their walls are
 * in the surveys of Lorong 8 and Lorong 6; this file adds what the survey format cannot draw.
 *
 * Sri Vairavimada Kaliamman Temple: the carved wall towards the road, and the gate tower in
 * sand-coloured stone, with one niche of painted figures. The figures are of the usual kind, not
 * portraits of the real ones.
 * Masjid Muhajirin: the roofs in two tiers, the corner pavilion, the tall window with a pointed
 * arch, and the minaret. Sizes are measured in photos taken from a flyover 120 m away, so they are rough.
 */
import { Place } from '../chinese.ts';
import type { Site } from '../generic.ts';
import type { Mesh, Paint } from '../mesh.ts';
import { circle, type P } from '../shape.ts';
import type { Landmark } from './index.ts';
import { groundAt, paint } from './kit.ts';

const SAND = paint('#d6c193');
const PALE_SAND = paint('#dccba3');
const DEEP_SAND = paint('#b99d6a');
const SHADE = paint('#5d4a30');
const LION = paint('#b9b6ab');
const PAINTED = ['#a5605f', '#4f8486', '#c99a35', '#6684a3'].map((c) => paint(c));
const SKIN = paint('#b9835f');

/** The four sides of a block, each as a spot in the middle of its foot with its length. */
const facesOf = (at: Place, wide: number, deep: number): [Place, number][] => [
  [at.moved(0, deep / 2), wide],
  [new Place(...at.p(0, -deep / 2), at.y, -at.ux, -at.uz), wide],
  [new Place(...at.p(wide / 2, 0), at.y, at.uz, -at.ux), deep],
  [new Place(...at.p(-wide / 2, 0), at.y, -at.uz, at.ux), deep],
];

/** A carved figure, plain enough to have dozens of them. */
function figure(mesh: Mesh, at: Place, u: number, h: number, tall: number, cloth: Paint = PALE_SAND, skin: Paint = cloth): void {
  const [x, z] = at.p(u, 0.12);
  const y = at.y + h;
  const r = tall * 0.17;
  mesh.turned(x, z, [[r * 1.1, y], [r * 0.75, y + tall * 0.45]], 5, cloth);
  mesh.turned(x, z, [[r * 0.75, y + tall * 0.45], [r * 1.25, y + tall * 0.68], [r * 0.4, y + tall * 0.76], [r * 0.6, y + tall * 0.86], [r * 0.12, y + tall]], 5, skin);
}

/** A small rounded shrine roof with a point, as stands in rows on walls and ledges. */
const bud = (mesh: Mesh, [x, z]: P, y: number, r: number): void =>
  mesh.turned(x, z, [[r * 0.8, y], [r, y + r * 0.7], [r * 0.6, y + r * 1.4], [0.02, y + r * 2.1]], 6, PALE_SAND);

function temple(site: Site): void {
  const { mesh, details } = site;
  // The middle of the wall towards the road, in metres from the tile's corner. It looks north.
  const [x, z]: P = [147.2, 68.7];
  const ground = groundAt(site, x, z - 1);
  const wall = new Place(x, z, ground, -1, -0.013);
  const [long, high] = [25.8, 6];
  wall.box(mesh, 0, 0.12, long + 0.2, 0.3, -0.3, 0.7, DEEP_SAND);
  for (const [h, tall, out] of [[4.1, 0.3, 0.3], [high - 0.5, 0.5, 0.5]] as const) wall.box(mesh, 0, out / 2, long + 0.2, out, h, h + tall, PALE_SAND);
  // Carved panels on both sides of the gate: a row of figures in a frame.
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) {
    const u = s * (4.9 + i * 5.2);
    wall.patch(mesh, u - 2.1, u + 2.1, 1.1, 3.7, 0.03, DEEP_SAND);
    for (const e of [-1, 1]) wall.box(mesh, u + e * 2.35, 0.12, 0.4, 0.3, 0.7, 4.1, SAND);
    for (let k = 0; k < 6; k++) figure(details, wall, u - 1.75 + k * 0.7, 1.25, 2 - (k % 3) * 0.18);
  }
  // The gate, closed by tall wooden doors.
  wall.patch(mesh, -1.3, 1.3, 0.05, 3.8, 0.04, SHADE);
  for (const s of [-1, 1]) {
    wall.box(mesh, s * 1.55, 0.2, 0.5, 0.5, 0, 4.1, PALE_SAND);
    wall.box(details, s * 0.65, 0.06, 1.1, 0.06, 0.1, 3.6, paint('#7a5a36'));
  }
  for (let i = 0; i < 18; i++) {
    const u = (i / 17 - 0.5) * (long - 1);
    if (Math.abs(u) > 3.6) bud(i % 2 ? details : mesh, wall.p(u, -0.2), ground + high, i % 2 ? 0.34 : 0.46);
  }
  // A pair of lions at each end.
  for (const s of [-1, 1]) for (const k of [0, 1]) {
    const u = s * (long / 2 - 0.6 - k * 1.3);
    wall.box(details, u, 0, 0.95, 0.4, high, high + 0.55, LION);
    const [lx, lz] = wall.p(u + s * 0.4, 0.05);
    details.turned(lx, lz, [[0.24, ground + high + 0.4], [0.32, ground + high + 0.75], [0.1, ground + high + 1.05]], 6, LION);
  }

  // The tower: eight low storeys, each smaller than the one below, under a barrel roof.
  let y = high - 0.2;
  const tiers = 8;
  for (let t = 0; t < tiers; t++) {
    const k = t / (tiers - 1);
    const [wide, deep, tall] = [6.6 - k * 3.9, 4.8 - k * 3, 1.42 - k * 0.42];
    const at = wall.moved(0, -2.6, y);
    at.box(mesh, 0, 0, wide, deep, 0, tall, SAND, SAND, false);
    at.box(mesh, 0, 0, wide + 0.36, deep + 0.36, tall - 0.32, tall - 0.12, PALE_SAND);
    facesOf(at, wide, deep).forEach(([face, side], f) => {
      const n = Math.max(3, Math.round(side / 0.95));
      const main = f === 0;
      for (let i = 0; i < n; i++) {
        const u = ((i + 0.5) / n - 0.5) * side;
        if (Math.abs(u) < 0.45) {
          // A dark window in the middle of every side.
          face.patch(mesh, u - 0.24, u + 0.24, 0.1, tall - 0.42, 0.03, SHADE);
          continue;
        }
        if ((i + t) % 2 && (f < 2 || t < 5)) figure(details, face, u, 0.02, tall * 0.62);
        else face.box(details, u, 0.05, 0.34, 0.12, 0, tall - 0.32, PALE_SAND);
      }
      if (!main) return;
      // The niche of painted figures stands out in front of the lowest storeys.
      if (t < 3) figure(details, face.moved(0, 0.25), t === 1 ? 0 : 0.3, 0, tall * 0.95, PAINTED[t]!, SKIN);
    });
    for (const [cu, cv] of [[-1, 1], [1, 1], [-1, -1], [1, -1]] as const) bud(details, at.p(cu * (wide / 2 - 0.1), cv * (deep / 2 - 0.1)), at.y + tall - 0.12, 0.26);
    y += tall;
  }
  const niche = wall.moved(0, 0.2, high);
  details.tube(Array.from({ length: 11 }, (_, i) => {
    const a = -0.3 + (i / 10) * (Math.PI + 0.6);
    return niche.at(Math.cos(a) * 1.15, -0.05, 2.5 + Math.sin(a) * 1.5);
  }), 0.14, 4, PAINTED[0]!);
  const roof = wall.moved(0, -2.6, y);
  const arc = Array.from({ length: 7 }, (_, i): P => [Math.cos((i / 6) * Math.PI) * 1, Math.sin((i / 6) * Math.PI) * 1.15]);
  const rows = [-1.45, 1.45].map((u) => arc.map(([v, h]) => roof.at(u, v, h)));
  mesh.sheet(rows, PALE_SAND, [1, 1], true);
  for (const row of rows) mesh.sheet([row.map((q) => [q[0], roof.y, q[2]]), row], DEEP_SAND, [1, 1], true);
  for (const u of [-0.9, 0, 0.9]) bud(mesh, roof.p(u, 0), roof.y + 1.1, 0.26);
}

const TILES = paint('#bd6f52', 'tiles');
const WHITE = paint('#d9d2ca');
const ROSE = paint('#cfa79c');
const TEAL = paint('#3f8a80');
const TIMBER = paint('#7c4a38');

/** A hipped roof over a square or a rectangle, up to a flat middle or a point. */
function hipped(mesh: Mesh, at: Place, wide: number, deep: number, rise: number, left = 0): void {
  const eaves = at.ring(wide, deep);
  mesh.floor(eaves, at.y, WHITE, [], true);
  if (left) mesh.loft(eaves, at.y, at.ring(left, left), at.y + rise, TILES);
  else mesh.pyramid(eaves, at.y, at.at(0, 0, rise), TILES);
}

function mosque(site: Site): void {
  const { mesh, details } = site;
  // The middle of the mapped outline. The front looks north, towards Braddell Road.
  const [x, z]: P = [133.6, 225.35];
  const ground = groundAt(site, x, z);
  const at = new Place(x, z, ground, -0.987, -0.159);
  const eaves = 14.5;
  // The large roof, a lantern with windows all round, and the small roof on top.
  hipped(mesh, at.moved(0, 0, eaves), 36.6, 32.4, 5, 12);
  const lantern = at.moved(0, 0, eaves + 4.9);
  lantern.box(mesh, 0, 0, 10.5, 10.5, 0, 2.2, ROSE, ROSE, false);
  for (const [face] of facesOf(lantern, 10.5, 10.5)) {
    face.patch(mesh, -4.8, 4.8, 0.5, 1.9, 0.04, paint('#6d7f7c'));
    for (let i = 0; i <= 6; i++) face.box(details, (i / 6 - 0.5) * 9.6, 0.06, 0.16, 0.12, 0.5, 1.9, WHITE);
  }
  hipped(mesh, lantern.moved(0, 0, 2.2), 14.4, 14.4, 3.6);
  // The pavilion at the corner towards the offices, with tall windows and a roof of its own.
  const corner = at.moved(-11.2, 13);
  corner.box(mesh, 0, 0, 10.5, 9, -0.3, eaves - 0.8, WHITE);
  hipped(mesh, corner.moved(0, 0, eaves - 0.8), 13.4, 12, 3.6);
  for (const [face, side] of facesOf(corner, 10.5, 9).filter((_, i) => i !== 1)) for (const u of [-1.7, 0, 1.7]) {
    face.patch(mesh, u - 0.65, u + 0.65, 5.4, 12.9, 0.04, TEAL);
    for (const e of [-0.72, 0.72]) face.box(details, u + e, 0.08, 0.14, 0.16, 5.3, 13, WHITE);
    if (u) face.box(details, Math.sign(u) * (side / 2 - 0.4), 0.55, 0.16, 1.1, 12.7, 12.95, TIMBER);
  }
  // The tall window with a pointed arch.
  const front = at.moved(3.5, 15.45);
  const arch = (r: number, foot: number, spring: number, peak: number): P[] => [
    [-r, foot], [r, foot], [r, spring], [r * 0.86, spring + (peak - spring) * 0.45], [r * 0.5, spring + (peak - spring) * 0.8], [0, peak],
    [-r * 0.5, spring + (peak - spring) * 0.8], [-r * 0.86, spring + (peak - spring) * 0.45], [-r, spring],
  ];
  const outline = arch(2.5, 3, 8, 11);
  for (let i = 0; i + 1 < outline.length; i++) {
    const [a, b] = [outline[i]!, outline[i + 1]!];
    mesh.triangle(mesh.vertex(front.at(0, 0.06, 7), [0, 0], TEAL), mesh.vertex(front.at(a[0], 0.06, a[1]), [0, 0], TEAL), mesh.vertex(front.at(b[0], 0.06, b[1]), [0, 0], TEAL));
  }
  const last = [outline.at(-1)!, outline[0]!];
  mesh.triangle(mesh.vertex(front.at(0, 0.06, 7), [0, 0], TEAL), mesh.vertex(front.at(...([last[0]![0], 0.06, last[0]![1]] as const)), [0, 0], TEAL), mesh.vertex(front.at(...([last[1]![0], 0.06, last[1]![1]] as const)), [0, 0], TEAL));
  details.tube([...outline, outline[0]!].map(([u, h]) => front.at(u, 0.1, h)), 0.14, 4, WHITE);
  details.tube(arch(1.5, 3, 5.4, 7.4).slice(1).map(([u, h]) => front.at(u, 0.12, h)), 0.09, 4, paint('#2c5f58'));

  // The minaret: a square shaft with a gallery under a roof of its own.
  const tower = at.moved(16.2, 0);
  tower.box(mesh, 0, 0, 3, 3, eaves - 1, 23.6, ROSE, ROSE, false);
  tower.box(mesh, 0, 0, 3.7, 3.7, 19.4, 19.75, WHITE);
  tower.box(mesh, 0, 0, 3.7, 3.7, 23.6, 24, WHITE);
  tower.box(mesh, 0, 0, 1.9, 1.9, 24, 25.6, paint('#59605d'), WHITE, false);
  for (const [u, v] of [[-1.3, -1.3], [1.3, -1.3], [1.3, 1.3], [-1.3, 1.3]] as const) tower.box(mesh, u, v, 0.3, 0.3, 24, 25.6, WHITE);
  hipped(mesh, tower.moved(0, 0, 25.6), 4.9, 4.9, 1.7);
  mesh.prism(circle(...tower.p(0, 0), 0.09, 5), ground + 27.2, ground + 28.3, paint('#c9a24a'));
}

export default {
  models: [
    { name: 'Sri Vairavimada Kaliamman Temple', tile: '120_137', build: temple },
    { name: 'Masjid Muhajirin', tile: '117_141', build: mosque },
  ],
} satisfies Landmark;
