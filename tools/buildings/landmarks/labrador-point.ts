/**
 * Berlayer Point and the lawns of Labrador Park: the small wartime battery on its knoll with its tower, the red rock
 * that recalls the Dragon's Teeth Gate, the white obelisk at the tip, the open shelters, the two playgrounds, and the
 * name stone and bollards at the way in.
 *
 * Known from the map: outlines of the battery, the tower, the shelters and the playgrounds. From photos: the red rock with
 * its plaque stone (2006), the shelters' roofs, the name stone and the bollards. The National Library's article on
 * Labrador Park says that the rock is 7.5 m tall and that a white obelisk stands at Tanjong Berlayer. Guessed: where
 * exactly the rock and the obelisk stand, how tall the obelisk is, and what the battery and the tower look like. No
 * usable photo of them was found, so they are kept plain. All of them are shown closed.
 *
 * The shelter by the jetty is drawn a few metres further from the sea than on the map, where it stands on the walk.
 *
 * Positions are SVY21 metres, east then north.
 */
import { drawPlayground } from '../../hdb/playground.ts';
import { lettering } from '../../hdb/kit.ts';
import type { Site } from '../generic.ts';
import type { V3 } from '../mesh.ts';
import { Face } from '../relief.ts';
import { orient, type P, type Ring } from '../shape.ts';
import { hillIn, inTile, move, standOn, type Frame } from './hill-frame.ts';
import type { Landmark } from './index.ts';
import { ball, groundAt, mix, paint, steps } from './kit.ts';
import { hipRoof } from './sentosa-kit.ts';

const CONCRETE = paint('#7d796d');
const DAMP = paint('#5f5d50');
const HOLLOW = paint('#2b2a27');
const SHUT = paint('#4a4d4a');
const RED_ROCK = paint('#94543c');
const RED_DARK = paint('#874a36');
const PLAQUE = paint('#b9b2a2');
const WHITE = paint('#e2e0d8');
const BROWN = paint('#574a40');
const TILES = paint('#7a5344', 'tiles');
const TAN = paint('#b49c7c');
const TAN_TOP = paint('#c9b697');
const LETTER = paint('#3c3a34');
const BOARD = paint('#8c3f2b');
const PAPER = paint('#d8d3c2');

const hill = await hillIn(['95_107', '95_108', '96_106', '96_107', '96_109', '97_106']);
const stand = standOn(hill);

/** The four corners of a rectangle, `long` by `wide`. */
const slab = (f: Frame, long: number, wide: number, d = 0, o = 0): Ring =>
  orient([f.p(d - long / 2, o - wide / 2), f.p(d + long / 2, o - wide / 2), f.p(d + long / 2, o + wide / 2), f.p(d - long / 2, o + wide / 2)]);

const block = (site: Site, f: Frame, long: number, wide: number, y0: number, y1: number, d = 0, o = 0, p = CONCRETE, top = p): void =>
  site.mesh.box(...f.p(d, o), ...f.u, long, wide, y0, y1, p, top, true);

/** The battery: a long low block with two wide openings to the sea under a thick roof slab. */
function battery(site: Site): void {
  stand(site, '97_106', [24836.4, 27326.9], [24844, 27328.9], (f) => {
    // `u` looks at the creek. The block is 8 m deep and 15 m along the crest.
    const { y } = f;
    const [deep, long] = [7.8, 15.2];
    const ring = slab(f, deep, long);
    ring.forEach((a, i) => {
      const face = new Face(site.mesh, a, ring[(i + 1) % 4]!);
      const sea = face.nx * f.u[0] + face.nz * f.u[1] > 0.9;
      const back = face.nx * f.u[0] + face.nz * f.u[1] < -0.9;
      face.flat(0, face.length, y - 2.5, y + 0.6, 0, DAMP);
      if (sea) face.storey(y + 0.6, y + 3.6, { bays: 2, wide: 5.2, low: y + 1, high: y + 2.9, deep: 0.9, wall: CONCRETE, glass: HOLLOW, side: DAMP });
      else if (back) face.storey(y + 0.6, y + 3.6, { bays: 3, wide: 1.1, low: y + 0.6, high: y + 2.7, deep: 0.35, wall: CONCRETE, glass: SHUT, side: DAMP });
      else face.flat(0, face.length, y + 0.6, y + 3.6, 0, CONCRETE);
    });
    block(site, f, deep + 1.5, long + 1, y + 3.6, y + 4.25, 0.35, 0, CONCRETE, DAMP);
    block(site, f, 3.2, 4, y + 4.25, y + 5.5, -1.8, 0, CONCRETE, DAMP);
  });
}

/** The tower behind it, with a slit all round under its roof. */
function tower(site: Site): void {
  stand(site, '96_106', [24829.9, 27338.8], [24837, 27340.5], (f) => {
    const { y } = f;
    const ring = slab(f, 6, 6);
    ring.forEach((a, i) => {
      const face = new Face(site.mesh, a, ring[(i + 1) % 4]!);
      face.flat(0, face.length, y - 2.5, y + 0.5, 0, DAMP);
      if (i === 0) face.storey(y + 0.5, y + 3.2, { bays: 1, wide: 1, low: y + 0.5, high: y + 2.6, deep: 0.3, wall: CONCRETE, glass: SHUT, side: DAMP });
      else face.flat(0, face.length, y + 0.5, y + 3.2, 0, CONCRETE);
      face.storey(y + 3.2, y + 6.2, { bays: 2, wide: 0.7, low: y + 4.2, high: y + 5.2, deep: 0.3, wall: CONCRETE, glass: HOLLOW, side: DAMP });
      face.storey(y + 6.2, y + 8.6, { bays: 1, wide: 4.6, low: y + 7.2, high: y + 7.9, deep: 0.4, wall: CONCRETE, glass: HOLLOW, side: DAMP });
    });
    block(site, f, 6.9, 6.9, y + 8.6, y + 9, 0, 0, CONCRETE, DAMP);
  });
}

/** A small closed building of the battery, half in the bank. */
const post = (place: P, toward: P, long: number, wide: number, high: number) => (site: Site): void => {
  stand(site, '97_106', place, toward, (f) => {
    const { y } = f;
    const ring = slab(f, long, wide);
    ring.forEach((a, i) => {
      const face = new Face(site.mesh, a, ring[(i + 1) % 4]!);
      face.flat(0, face.length, y - 2, y + 0.4, 0, DAMP);
      const front = face.nx * f.u[0] + face.nz * f.u[1] > 0.9;
      if (front) face.storey(y + 0.4, y + high, { bays: Math.max(1, Math.round(face.length / 4)), wide: 2.2, low: y + 1.2, high: y + 1.9, deep: 0.5, wall: CONCRETE, glass: HOLLOW, side: DAMP });
      else face.flat(0, face.length, y + 0.4, y + high, 0, CONCRETE);
    });
    block(site, f, long + 0.7, wide + 0.7, y + high, y + high + 0.45, 0, 0, CONCRETE, DAMP);
  });
};

/** A number from 0 to 1 that is always the same for the same two numbers. */
const chance = (a: number, b: number): number => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); };

/** A craggy rock with flat facets. */
function crag(site: Site, f: Frame, d: number, o: number, high: number, wide: number, thick: number, key: number, lean = 0): void {
  const rows = Math.max(3, Math.round(high / 0.75));
  const sides = high > 3 ? 12 : 7;
  const rock = steps(rows).map((t, i) => Array.from({ length: sides }, (_, k): V3 => {
    const a = (-k / sides) * Math.PI * 2;
    // It keeps its width to near the top, with ledges that jut out and draw back.
    const body = (t < 0.9 ? 1 - 0.2 * t : 0.6) * (0.72 + 0.56 * chance(key + i * 1.7, k + 1)) * (i === 0 ? 1.12 : 1);
    const [x, z] = f.p(d + Math.cos(a) * (wide / 2) * body + lean * t * t, o + Math.sin(a) * (thick / 2) * body);
    return [x, f.y - 0.3 + t * (high + 0.3) + (i > 0 && i < rows ? (chance(key + k, i) - 0.5) * 0.5 : 0), z];
  }));
  for (let i = 0; i < rows; i++) for (let k = 0; k < sides; k++) {
    const [a, b, c, e] = [rock[i]![k]!, rock[i]![(k + 1) % sides]!, rock[i + 1]![(k + 1) % sides]!, rock[i + 1]![k]!];
    site.mesh.panel(a, b, c, e, chance(i * 3 + key, k) > 0.62 ? RED_DARK : RED_ROCK);
  }
  const cap = rock[rows]!;
  const [mx, mz] = [cap.reduce((s, p) => s + p[0], 0) / sides, cap.reduce((s, p) => s + p[2], 0) / sides];
  for (let k = 0; k < sides; k++) site.mesh.panel(cap[k]!, cap[(k + 1) % sides]!, [mx, f.y + high + 0.15, mz], [mx, f.y + high + 0.15, mz], RED_ROCK);
  site.blockers.circles.push([...f.p(d, o), Math.min(wide, thick) / 2 + 0.1, f.y - 1, f.y + high]);
}

/** The rock put up in 2005 in memory of the Dragon's Teeth Gate, and the smaller one that carries its plaque. */
function gate(site: Site): void {
  stand(site, '97_106', [24869.5, 27235], [24862, 27224], (f) => {
    crag(site, f, 0, 0, 7.5, 3.3, 4.6, 3, 0.8);
    crag(site, f, 0.6, 5.4, 2.1, 1.9, 2.6, 11);
    crag(site, f, -0.9, 6.8, 1.6, 1.6, 1.6, 29);
    ([[1.8, 1.9, 0.7], [2, 0.4, 0.55], [1.9, -1.5, 0.8], [1.7, 3, 0.9], [1.9, 3.9, 0.45], [-1.7, 2.6, 0.7]] as const).forEach(([d, o, h], i) => crag(site, f, d, o, h, h * 1.3, h * 1.4, 40 + i * 7));
    const [a, b] = [f.p(1.75, 6), f.p(1.75, 4.8)];
    const face = new Face(site.details, a, b);
    face.block(0, face.length, f.y + 0.85, f.y + 1.65, -0.5, 0, PLAQUE);
  });
}

/** The white obelisk that marked one end of the old harbour's limit. */
function obelisk(site: Site): void {
  stand(site, '97_106', [24861.2, 27211.8], [24861.2, 27200], (f) => {
    const { y } = f;
    block(site, f, 2, 2, y - 0.3, y + 0.35, 0, 0, WHITE);
    block(site, f, 1.4, 1.4, y + 0.35, y + 0.95, 0, 0, WHITE);
    const at = (r: number, h: number): V3[] => ([[-r, -r], [r, -r], [r, r], [-r, r]] as P[]).map(([d, o]) => { const p = f.p(d, o); return [p[0], y + h, p[1]]; });
    const [foot, neck] = [at(0.5, 0.95), at(0.3, 5.3)];
    const tip = f.p(0, 0);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      site.mesh.panel(foot[j]!, foot[i]!, neck[i]!, neck[j]!, WHITE);
      site.mesh.panel(neck[j]!, neck[i]!, [tip[0], y + 5.8, tip[1]], [tip[0], y + 5.8, tip[1]], WHITE);
    }
    site.blockers.circles.push([...f.at, 1.1, y - 1, y + 6]);
  });
}

/** An open shelter: a hipped roof on brown posts, with benches under it. */
function shelter(site: Site, tile: string, corners: P[]): void {
  const here = inTile(tile);
  const ring = orient(corners.map(here));
  const mid: P = [ring.reduce((s, p) => s + p[0], 0) / ring.length, ring.reduce((s, p) => s + p[1], 0) / ring.length];
  hill.rigid(site, tile, mid, () => {
    const y = groundAt(site, ...mid);
    hipRoof(site.mesh, ring, y + 2.75, 0.5, 0.7, TILES);
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length]!;
      const [dx, dz] = [mid[0] - a[0], mid[1] - a[1]];
      const l = Math.hypot(dx, dz);
      const p: P = [a[0] + (dx / l) * 0.35, a[1] + (dz / l) * 0.35];
      site.mesh.box(...p, 1, 0, 0.24, 0.24, y - 0.5, y + 2.8, BROWN);
      site.blockers.circles.push([...p, 0.2, y - 1, y + 2.8]);
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const u: P = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
      const m: P = [mix(a[0], b[0], 0.5), mix(a[1], b[1], 0.5)];
      site.mesh.box(...m, ...u, long, 0.16, y + 2.5, y + 2.76, BROWN);
      // Benches along the two longer sides, so that the way through stays free.
      const next = ring[(i + 2) % ring.length]!;
      if (long < Math.hypot(next[0] - b[0], next[1] - b[1])) return;
      const s = move(m, u, 0, [(mid[0] - m[0]) / Math.hypot(mid[0] - m[0], mid[1] - m[1]), (mid[1] - m[1]) / Math.hypot(mid[0] - m[0], mid[1] - m[1])], 0.8);
      site.mesh.box(...s, ...u, Math.min(2.4, long - 1.4), 0.42, y + 0.36, y + 0.46, BROWN);
      for (const k of [-0.8, 0.8]) site.mesh.box(...move(s, u, k), ...u, 0.12, 0.36, y, y + 0.36, CONCRETE);
      site.blockers.walls.push([...move(s, u, -1), ...move(s, u, 1), y - 0.5, y + 0.5]);
    });
  });
}

const SHELTERS: Record<string, P[][]> = {
  '95_107': [[[24454.7, 27572.9], [24457.2, 27576.7], [24450.3, 27581.3], [24447.8, 27577.5]], [[24531.3, 27549.7], [24531.2, 27552.9], [24525.8, 27552.8], [24525.9, 27549.6]]],
  '96_107': [[[24603.7, 27445.4], [24598.8, 27450.6], [24595.3, 27447.2], [24600.2, 27442.1]], [[24656.4, 27430.9], [24662.8, 27434], [24656.3, 27447.4], [24649.8, 27444.3]]],
  '96_106': [[[24707.3, 27355.6], [24709.4, 27362.4], [24702, 27364.7], [24699.9, 27357.9]]],
};

const play = (tile: string, place: P, r: number, key: number) => (site: Site): void => {
  const [x, z] = inTile(tile)(place);
  hill.rigid(site, tile, [x, z], () => drawPlayground({ x: x - site.dx, z: z - site.dz, r }, key, site));
};

/** The name of the reserve on a low stone with a slanted top, where Labrador Villa Road meets Port Road. */
function nameStone(site: Site): void {
  stand(site, '95_109', [24488.5, 27949], [24505, 27941], (f) => {
    const { y } = f;
    const h = (o: number): number => y + mix(1.15, 1.75, (o + 2.4) / 4.8);
    const v = (d: number, o: number, up: number): V3 => { const p = f.p(d, o); return [p[0], up, p[1]]; };
    const [l, r] = [-2.4, 2.4];
    const t = 0.24;
    site.mesh.panel(v(t, r, y - 0.3), v(t, l, y - 0.3), v(t, l, h(l)), v(t, r, h(r)), TAN);
    site.mesh.panel(v(-t, l, y - 0.3), v(-t, r, y - 0.3), v(-t, r, h(r)), v(-t, l, h(l)), TAN);
    site.mesh.panel(v(-t, r, y - 0.3), v(t, r, y - 0.3), v(t, r, h(r)), v(-t, r, h(r)), TAN);
    site.mesh.panel(v(t, l, y - 0.3), v(-t, l, y - 0.3), v(-t, l, h(l)), v(t, l, h(l)), TAN);
    site.mesh.panel(v(t, r, h(r)), v(t, l, h(l)), v(-t, l, h(l)), v(-t, r, h(r)), TAN_TOP);
    const n = { nx: f.u[0], nz: f.u[1] };
    lettering(site.details, 'LABRADOR', ...f.p(t, 0), n, y + 0.8, 0.34, LETTER);
    lettering(site.details, 'NATURE RESERVE', ...f.p(t, 0), n, y + 0.4, 0.3, LETTER);
    site.blockers.walls.push([...f.p(0, l), ...f.p(0, r), y - 1, y + 1.7]);
  });
}

/** Where the car park ends and the walk to the sea begins: a row of round stone bollards, with a gap to ride through, and a notice board. */
function bollards(site: Site): void {
  stand(site, '96_106', [24807.2, 27317.4], [24801.4, 27312.6], (f) => {
    const { y } = f;
    for (const d of [-6.4, -5, -3.6, -2.2, 2.2, 3.6, 5, 6.4]) {
      site.mesh.turned(...f.p(d, 0), [[0.24, y - 0.2], [0.24, y + 0.62]], 10, TAN);
      ball(site.mesh, [f.p(d, 0)[0], y + 0.62, f.p(d, 0)[1]], [0.24, 0.12, 0.24], TAN_TOP, 0, 10);
      site.blockers.circles.push([...f.p(d, 0), 0.26, y - 1, y + 0.75]);
    }
    for (const d of [-9.8, -8]) site.mesh.box(...f.p(d, 0.4), ...f.u, 0.12, 0.12, y - 0.3, y + 2.1, BOARD);
    site.mesh.box(...f.p(-8.9, 0.4), ...f.u, 2, 0.14, y + 0.85, y + 2.1, BOARD);
    for (const s of [-1, 1]) site.details.box(...f.p(-8.9, 0.4 + s * 0.075), ...f.u, 1.66, 0.02, y + 1, y + 1.92, PAPER);
    site.blockers.walls.push([...f.p(-9.8, 0.4), ...f.p(-8, 0.4), y - 1, y + 2]);
  });
}

const hide = (...ids: string[]): Landmark['corrections'] => Object.fromEntries(ids.map((id) => [id, { hide: true, why: 'Modelled by hand in labrador-point.ts' }]));
const model = (name: string, tile: string, build: (site: Site) => void) => ({ name: `Labrador, ${name}`, tile, build });

export default {
  corrections: hide('9220257a', 'cb4dd94c', 'edf62026', 'f40b5be7', 'c175550a', '4feb3490', '8f8e1162', 'c2052e5d', 'ee0d6d64'),
  models: [
    model('battery on Berlayer Point', '97_106', battery),
    model('tower on Berlayer Point', '96_106', tower),
    model('post below the battery', '97_106', post([24857.1, 27294.9], [24867, 27293], 5.4, 5.9, 2.7)),
    model('low building by the creek', '97_106', post([24874, 27261.8], [24883, 27261], 7.8, 13, 3)),
    model("rock of the Dragon's Teeth Gate", '97_106', gate),
    model('obelisk', '97_106', obelisk),
    model('name stone', '95_109', nameStone),
    model('end of the car park', '96_106', bollards),
    model('playground by the lawn', '96_107', play('96_107', [24598, 27530], 8.5, 5)),
    model('playground at the point', '97_106', play('97_106', [24841, 27252], 8.5, 9)),
    ...Object.entries(SHELTERS).map(([tile, all]) => model(`shelters in ${tile}`, tile, (site) => { for (const s of all) shelter(site, tile, s); })),
  ],
} satisfies Landmark;
