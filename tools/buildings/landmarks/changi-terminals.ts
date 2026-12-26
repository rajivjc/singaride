/**
 * The public fronts of Changi Airport's terminals. Terminal 3 is drawn whole: a glass hall under
 * one flat roof, 25 m up, that reaches out over the departure drive and has over 900 small
 * skylights. All of it is in the main model, because its tile is far from most of its length. Terminal 2 gets its long leaf-shaped glass canopy. The published facts are the
 * height, the reach over the kerb, the skylights and the canopy's length. The rest is a guess.
 */
import { Place } from '../chinese.ts';
import type { V3 } from '../mesh.ts';
import type { Site } from '../generic.ts';
import { inset, type P, type Ring } from '../shape.ts';
import type { Landmark } from './index.ts';
import { LEAVES, STEEL, WHITE, groundAt, paint } from './kit.ts';

const ROOF = paint('#d9dad6');
const CEILING = paint('#cfcdc4');
const SLATS = paint('#a98672', 'metal');
const PANELS = ['#8f6b5b', '#b08d7c', '#6f5a55', '#c4a797'].map((colour) => paint(colour));
const CONCRETE = paint('#9aa0a2', 'panels');
/** Lattice of the hotel. */
const LATTICE = paint('#e6e6e2');
const DARK = paint('#33393c');
const WOOD = paint('#5c4334');
const GLASS = paint('#5f8d8a', 'curtain', 'white', 12);
const LOW = paint('#8b9a99', 'mullions', 'white', 4);
const BACK = paint('#c3c6c3', 'ribbon', 'white', 9);
const PAVING = paint('#a39c90');
const FLAGS = paint('#8d867b', 'tiles');
const SKYLIGHT = paint('#8fa6ad');
const LEAF = paint('#dfeae6', 'greenhouse');
const RIB = paint('#e9dfd8');
const BEAM = paint('#c3a897');
const PANES = paint('#8fa9ad', 'greenhouse', 'white', 5);
const DOOR = paint('#3b4a4e', 'sheer');
const BOWL = paint('#b9a895');
const BROWN = paint('#8f7265', 'tiles');
const SOIL = paint('#4b4136');
const SLATE = paint('#8f9aa6', 'tiles');
const STONE = paint('#7a7067', 'tiles');
const METAL = paint('#a4a9ab', 'panels');
const DARKER = paint('#3f5254', 'curtain', 'white', 6);
const PINK = paint('#b99a94');
const EAVES = paint('#c9b3a4');
const CREAM = paint('#d9cdb9');
const TURQUOISE = paint('#3f9a92');
const INK = paint('#2f4a50', 'sheer', 'white', 7);

/** How high the departure drives run above the ground. */
const DRIVE = 5.3;

const front = (site: Site, a: P, b: P): Place => {
  const [x, z] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  return new Place(x, z, groundAt(site, x, z), b[0] - a[0], b[1] - a[1]);
};

/** Metres from Terminal 3's front line to the outer edge of its departure drive, which bends a little. */
function edge3(u: number): number {
  const at = [5.5, 6.5, 7.5, 7.5, 6.5, 6, 5.5, 5, 4.5, 3.5, 3, 3, 3, 3, 3, 3, 3, 2.5, 1.5];
  const i = Math.min(at.length - 1.001, Math.max(0, (u + 190) / 20));
  const k = Math.floor(i);
  return at[k]! + (at[k + 1]! - at[k]!) * (i - k) - 0.1;
}

function terminal3(site: Site): void {
  const { mesh, details } = site;
  const at = front(site, [282, 228], [404, -55]);
  const half = 154;
  // A little inside its outline, clear of the walls of the buildings beside it.
  const outline = inset(site.city.outline('175_146', '4eea810b', 0), 0.06);
  /** The outline with its long front moved back by so many metres. */
  const behind = (back: number): Ring => outline.map(([x, z]): P => {
    const [u, v] = [(x - at.x) * at.ux + (z - at.z) * at.uz, (z - at.z) * at.ux - (x - at.x) * at.uz];
    return Math.abs(u) < half + 4 && v > -back ? at.p(u, -back) : [x, z];
  });
  // Below the departure drive, and set further back above it to leave a wide pavement.
  const [edge, glass] = [6, 17];
  mesh.walls(behind(edge), at.y - 0.2, at.y + DRIVE, LOW);
  const upper = behind(glass);
  mesh.prism(upper, at.y + DRIVE, at.y + 19, BACK, ROOF);
  at.box(mesh, 0, -(edge + glass) / 2, half * 2 - 0.6, glass - edge, DRIVE - 0.5, DRIVE, PAVING);
  // A planted band runs along the pavement, with gaps to walk through.
  for (let u = -half + 12; u < half - 8; u += 14) {
    at.box(mesh, u, -glass + 4.2, 10.5, 2.2, DRIVE, DRIVE + 0.55, CEILING);
    at.box(mesh, u, -glass + 4.2, 10.1, 1.8, DRIVE + 0.5, DRIVE + 1.5, LEAVES);
  }
  // The hall and its roof. The last metres of the roof are an open grid of white steel.
  const [reach, solid, deep, eaves, top] = [10, 1.5, 140, 23.3, 25];
  at.moved(0, -glass + 0.4 - (deep - glass) / 2).box(mesh, 0, 0, half * 2 - 6, deep - glass, DRIVE, eaves, GLASS, ROOF);
  at.box(mesh, 0, (solid - deep - 6) / 2, half * 2 + 12, solid + deep + 6, eaves, top, ROOF, ROOF);
  const wide = half + 6;
  const slats: V3[] = [at.at(-wide, solid, eaves - 0.05), at.at(wide, solid, eaves - 0.05), at.at(wide, -glass, eaves - 0.05), at.at(-wide, -glass, eaves - 0.05)];
  mesh.panel(slats[3]!, slats[2]!, slats[1]!, slats[0]!, SLATS);
  for (let v = solid + 1.4; v <= reach; v += 1.4) at.box(mesh, 0, v, wide * 2, 0.16, top - 0.35, top - 0.1, WHITE);
  at.box(mesh, 0, reach, wide * 2, 0.4, top - 0.7, top, WHITE);
  for (let u = -wide; u <= wide; u += 3.2) at.box(mesh, u, (solid + reach) / 2, 0.14, reach - solid, top - 0.32, top - 0.12, WHITE);
  for (let u = -half; u <= half; u += 14) {
    // A truss under the roof reaches out to its edge.
    const [root, tip] = [eaves - 4, eaves - 0.2];
    const low = (v: number): number => root + ((tip - root) * (v + glass)) / (reach + glass);
    mesh.tube([at.at(u, -glass, root), at.at(u, reach, tip)], 0.24, 5, WHITE);
    mesh.tube([at.at(u, solid, eaves + 0.6), at.at(u, reach, eaves + 0.6)], 0.24, 5, WHITE);
    for (const [v0, v1] of [[-10, -6], [-2, 2.2], [6, 9.6]] as const) mesh.tube([at.at(u, v0, low(v0)), at.at(u, v1, eaves + (v1 > solid ? 0.6 : 0))], 0.16, 4, WHITE);
  }
  // Hundreds of small panels hang below the slats, each tilted its own way.
  for (let i = 0; i < 330; i++) {
    const luck = (n: number): number => { const s = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453; return s - Math.floor(s); };
    const [u, v, h] = [(luck(1) - 0.5) * half * 1.96, -glass + 1.5 + luck(2) * (glass - 1.5), eaves - 0.9 - luck(3) * 2.4];
    const [w, d, tilt] = [0.8 + luck(4) * 0.5, 0.55 + luck(5) * 0.3, (luck(6) - 0.5) * 0.9];
    const corner = (s: number, r: number): V3 => at.at(u + s * w, v + r * d, h + s * tilt * w);
    const colour = PANELS[Math.floor(luck(7) * PANELS.length)]!;
    mesh.quad(corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1), colour);
    mesh.quad(corner(-1, 1), corner(1, 1), corner(1, -1), corner(-1, -1), colour);
  }
  // The drive's outer edge: grey concrete with flowers along it and a white rail.
  for (let u = -half - 20; u < half + 10; u += 10) {
    const [a, b] = [edge3(u), edge3(u + 10)];
    const [low, high] = [DRIVE - 1.3, DRIVE + 0.85];
    const face = (v: number, h: number, w: number): V3 => at.at(w, v, h);
    mesh.panel(face(a + 0.75, low, u), face(b + 0.75, low, u + 10), face(b + 0.9, high, u + 10), face(a + 0.9, high, u), CONCRETE);
    mesh.panel(face(b, low, u + 10), face(a, low, u), face(a, high, u), face(b, high, u + 10), CONCRETE);
    mesh.panel(face(a + 0.9, high, u), face(b + 0.9, high, u + 10), face(b, high, u + 10), face(a, high, u), LEAVES);
    mesh.panel(face(a, low, u), face(b, low, u + 10), face(b + 0.75, low, u + 10), face(a + 0.75, low, u), CONCRETE);
    mesh.tube([face(a + 0.1, high + 0.45, u), face(b + 0.1, high + 0.45, u + 10)], 0.07, 4, WHITE);
    const [x, z] = at.p(u, a - 0.9);
    if (![-0.9, 0.9].some((d) => [-0.9, 0.9].some((e) => site.city.isRoad(x - site.dx + d, z - site.dz + e)))) at.box(mesh, u, a - 0.9, 1.1, 1.1, -0.2, DRIVE - 1.2, CONCRETE);
  }
  // A low white wall towards the road below, in lengths with gaps to pass through.
  for (let u = -half + 19; u < half - 10; u += 15) {
    if (Math.abs(u + 28) < 8) continue;
    at.box(mesh, u + 6, 10.8, 12, 0.3, -0.1, 1.25, WHITE);
    details.tube([at.at(u, 10.8, 1.45), at.at(u + 12, 10.8, 1.45)], 0.05, 4, STEEL);
  }
  // 919 skylights of 12.5 square metres each.
  for (let i = 0; i < 919; i++) {
    const [u, v] = [(Math.floor(i / 20) - 22.5) * 6.7, -4 - (i % 20) * 6.8];
    const h = top + 0.05;
    mesh.quad(at.at(u - 2.5, v + 1.25, h), at.at(u + 2.5, v + 1.25, h), at.at(u + 2.5, v - 1.25, h), at.at(u - 2.5, v - 1.25, h), SKYLIGHT);
  }
}

/** Metres from Terminal 2's front to the middle of its departure drive, which runs away from it a little. */
function drive2(u: number): number {
  const at = [[-150, 9], [-130, 8.95], [-110, 9.2], [-50, 10.1], [0, 10.85], [50, 11.3], [150, 12]] as const;
  const i = Math.max(1, at.findIndex(([to]) => u < to)) || 1;
  const [[u0, v0], [u1, v1]] = u >= 150 ? [at[5]!, at[6]!] : [at[i - 1]!, at[i]!];
  return 5.4 + v0 + ((v1 - v0) * (Math.min(150, Math.max(-150, u)) - u0)) / (u1 - u0);
}

/**
 * One glass leaf over Terminal 2's drive. Its midrib starts on a column by the glass and rises
 * outwards, and the glass folds up from it to both sides, so that a row of them meets in ridges.
 */
function leaf({ mesh, details }: Site, at: Place, half: number): void {
  const [near, long] = [1.2, 20];
  const point = (s: number, side: number): V3 => {
    const w = half * (s < 0.4 ? 1 : Math.sqrt(Math.max(0, 1 - ((s - 0.4) / 0.6) ** 2)));
    return at.at(side * w, near + s * long, DRIVE + 6.6 + s * 6.2 + Math.abs(side) * w * 0.42);
  };
  const steps = [0, 0.2, 0.4, 0.55, 0.68, 0.79, 0.88, 0.95, 1];
  mesh.sheet(steps.map((s) => [-1, 0, 1].map((side) => point(s, side))), LEAF, [3, 4], true);
  mesh.tube([...steps.map((s) => point(s, -1)), ...steps.toReversed().slice(1).map((s) => point(s, 1))], 0.17, 4, RIB);
  mesh.tube([0, 1].map((s): V3 => { const [x, y, z] = point(s, 0); return [x, y - 0.2, z]; }), (s) => 0.34 - 0.16 * s, 6, RIB);
  for (let i = 1; i < 10; i++) for (const side of [-1, 1]) {
    // Thin bars run from the midrib to the edge, slanting outwards.
    const [a, b] = [point(i / 10.5, 0), point(Math.min(1, i / 10.5 + 0.05), side)];
    details.tube([[a[0], a[1] - 0.1, a[2]], [b[0], b[1] - 0.1, b[2]]], 0.07, 3, RIB);
  }
  at.column(mesh, 0, 1.6, DRIVE, DRIVE + 6.9, 0.48, WHITE, 10);
  // The gable of glass that fills the wall up to the fold.
  for (const side of [-1, 1]) {
    const [low, high] = [at.at(0, near, DRIVE + 6.4), at.at(side * half, near, DRIVE + 6.6 + half * 0.42)];
    const foot = at.at(side * half, near, DRIVE + 6.4);
    if (side > 0) mesh.panel(low, foot, high, high, PANES);
    else mesh.panel(foot, low, high, high, PANES);
  }
}

/** Terminal 2 from its departure drive: a wall of clear glass under a row of glass leaves, between plain grey blocks. */
function terminal2(site: Site): void {
  const { mesh, details, city, dx, dz } = site;
  const at = front(site, [256, 2], [154, 245]);
  const end = 130.5;
  const [leaves, half] = [18, 6.85];
  // The pavement, up to the edge of the drive.
  const step = 14;
  for (let u = -end - 4; u < end + 12; u += step) {
    const [a, b] = [u, Math.min(end + 12, u + step)];
    mesh.floor([at.p(a, drive2(a) - 5.2), at.p(b, drive2(b) - 5.2), at.p(b, 0), at.p(a, 0)], at.y + DRIVE + 0.03, FLAGS);
    mesh.floor([at.p(a, drive2(a) - 5.2), at.p(b, drive2(b) - 5.2), at.p(b, 0), at.p(a, 0)], at.y + DRIVE - 0.4, CONCRETE, [], true);
    mesh.panel(at.at(a, drive2(a) - 5.2, DRIVE - 0.3), at.at(b, drive2(b) - 5.2, DRIVE - 0.3), at.at(b, drive2(b) - 5.2, DRIVE + 0.03), at.at(a, drive2(a) - 5.2, DRIVE + 0.03), CONCRETE);
  }
  // The wall on the map bends a little, so the glass stands just in front of it.
  const wall = at.moved(0, 1.4);
  wall.patch(mesh, -leaves * half, leaves * half, DRIVE, DRIVE + 5.6, 1, PANES);
  wall.box(mesh, 0, 1.3, leaves * half * 2, 0.7, DRIVE + 5.6, DRIVE + 6.4, BEAM);
  for (let i = 0; i < leaves; i++) leaf(site, wall.moved((i - (leaves - 1) / 2) * half * 2, 0), half);
  // Doors in every third bay, bollards along the kerb and planters like bowls.
  for (let i = 1; i < leaves; i += 3) {
    const u = (i - (leaves - 1) / 2) * half * 2 + half;
    wall.box(mesh, u, 2, 5.4, 1.8, DRIVE + 3, DRIVE + 3.4, STEEL);
    for (const s of [-2.6, 2.6]) wall.box(mesh, u + s, 2, 0.14, 1.8, DRIVE, DRIVE + 3, STEEL);
    wall.patch(mesh, u - 1.3, u + 1.3, DRIVE, DRIVE + 2.9, 1.06, DOOR);
    const [x, z] = at.p(u + 8, 6.4);
    details.turned(x, z, [[0.35, at.y + DRIVE], [0.85, at.y + DRIVE + 0.75], [0.8, at.y + DRIVE + 0.8], [0.3, at.y + DRIVE + 1.3]], 10, BOWL);
  }
  for (let u = -end; u < end; u += 2.6) at.column(details, u, drive2(u) - 6.4, DRIVE + 0.1, DRIVE + 1.1, 0.09, STEEL, 6);
  // The drive's outer edge: lengths of small brown tiles that lean out, full of bougainvillea.
  for (let u = -end - 34; u < end + 26; u += step) {
    const v = (w: number): number => drive2(w) + 3.6;
    const [a, b] = [u + 0.3, u + step - 0.3];
    const edge = (w: number, out: number, h: number): V3 => at.at(w, v(w) + out, h);
    const [low, high] = [DRIVE - 1.25, DRIVE + 1.05];
    mesh.panel(edge(a, 0, low), edge(b, 0, low), edge(b, 0.85, high), edge(a, 0.85, high), BROWN);
    mesh.panel(edge(b, -0.15, low), edge(a, -0.15, low), edge(a, -0.15, high), edge(b, -0.15, high), BROWN);
    mesh.panel(edge(a, 0.85, high), edge(b, 0.85, high), edge(b, -0.15, high), edge(a, -0.15, high), SOIL);
    for (const w of [a, b]) mesh.panel(edge(w, -0.15, low), edge(w, 0, low), edge(w, 0.85, high), edge(w, -0.15, high), BROWN), mesh.panel(edge(w, 0, low), edge(w, -0.15, low), edge(w, -0.15, high), edge(w, 0.85, high), BROWN);
    // Low leaves under the bougainvillea, which is in data/trees/placed/changi-terminals.json.
    at.moved((a + b) / 2, v(u + step / 2) + 0.35).box(mesh, 0, 0, b - a - 0.4, 0.7, high - 0.1, high + 0.12, LEAVES);
    // Square columns below, where no road passes.
    const [x, z] = at.p(u, v(u) - 1.4);
    if (![-0.9, 0.9].some((d) => [-0.9, 0.9].some((e) => city.isRoad(x - dx + d, z - dz + e)))) at.box(mesh, u, v(u) - 1.4, 1, 1, -0.2, DRIVE - 1.2, WHITE);
  }
  // Plain blocks of grey panels at both ends, the southern one taller, and the dark glass box further north.
  at.box(mesh, -end - 9, -9, 24, 20, -0.2, 17, SLATE, ROOF);
  at.box(mesh, end + 11, -9, 22, 22, -0.2, 22, SLATE, ROOF);
  at.box(mesh, end + 30, -10, 16, 16, -0.2, 14, SLATE, ROOF);
  at.box(mesh, -186, -32, 40, 36.6, -0.2, 20, INK, ROOF);
}

/**
 * The hotel by Terminal 3: white lattice like rows of flowers in front of dark glass, with three
 * oval openings of different sizes. The one in the middle reaches down to a terrace of palms.
 */
function hotel(site: Site): void {
  const { mesh } = site;
  const at = front(site, [154.82, 85.43], [201.38, -16.23]);
  const [long, top, foot] = [111.8, 34, 7];
  // Middle, half width and half height of each opening.
  const ovals = [[-34, 26, 13, 3.6], [13, 20.5, 18, 10.5], [44, 26, 7.5, 5]] as const;
  const inside = (u: number, h: number): boolean => ovals.some(([m, y, a, b]) => ((u - m) / a) ** 2 + ((h - y) / b) ** 2 < 1);
  const lattice = (place: Place, wide: number, open: boolean): void => {
    const across = Math.round(wide / 3);
    const up = Math.round((top - foot) / 3);
    const [w, h] = [wide / across, (top - foot) / up];
    place.patch(mesh, -wide / 2, wide / 2, foot, top, 0.12, DARK);
    for (let i = 0; i < across; i++) for (let j = 0; j < up; j++) {
      const [u, y] = [(i + 0.5) * w - wide / 2, foot + (j + 0.5) * h];
      if (open && inside(u, y)) continue;
      // Four broad petals from the middle to the corners, narrow at both ends.
      for (const [s, r] of [[1, 1], [-1, 1], [-1, -1], [1, -1]] as const) {
        const [p, q] = [[u + s * w * 0.4, y + r * h * 0.06], [u + s * w * 0.06, y + r * h * 0.4]] as const;
        const corners: V3[] = [place.at(u, 0.75, y), place.at(p[0], 0.75, p[1]), place.at(u + s * w * 0.5, 0.75, y + r * h * 0.5), place.at(q[0], 0.75, q[1])];
        if (s * r > 0) mesh.quad(corners[0]!, corners[1]!, corners[2]!, corners[3]!, LATTICE);
        else mesh.quad(corners[0]!, corners[3]!, corners[2]!, corners[1]!, LATTICE);
      }
    }
    for (const y of [foot, top]) place.box(mesh, 0, 0.45, wide, 0.9, y - 0.35, y + 0.35, LATTICE);
    for (const u of [-1, 1]) place.box(mesh, (u * wide) / 2, 0.45, 0.6, 0.9, foot, top, LATTICE);
  };
  lattice(at, long, true);
  lattice(front(site, [108.5, 65.6], [154.82, 85.43]), 50.4, false);
  for (const [m, y, a, b] of ovals) {
    const rim = Array.from({ length: 33 }, (_, i): V3 => at.at(m + Math.cos((i / 16) * Math.PI) * a, 0.7, y + Math.sin((i / 16) * Math.PI) * b));
    mesh.tube(rim, 0.3, 4, LATTICE);
    // Glass behind it in level strips, so that its pattern stays upright.
    const strips = Math.max(4, Math.round(b * 1.2));
    for (let i = 0; i < strips; i++) {
      const [h0, h1] = [y - b + (i * 2 * b) / strips, y - b + ((i + 1) * 2 * b) / strips];
      const w = a * Math.sqrt(1 - (((h0 + h1) / 2 - y) / b) ** 2);
      at.patch(mesh, m - w, m + w, h0, h1, 0.2, i % 4 === 1 ? WOOD : DARK);
    }
  }
}

/** Where the planted edge of the crescent runs, metres east and north of Jewel's middle, and its height. */
const CRESCENT: [e: number, n: number, height: number][] = [
  [-29.2, 99.1, 4.5], [-17.8, 95.7, 5.1], [-6.9, 91.2, 5.3], [4.3, 86.4, 5.3], [15, 81.8, 5.3], [26.2, 77.2, 5.3],
  [36.9, 72.5, 5.3], [47.8, 67.9, 5.3], [59, 63.1, 5.3], [70.1, 58.5, 5.3], [81.1, 53.8, 5], [90.7, 48.8, 4.4],
];

/**
 * Terminal 1 behind Jewel: a wall of brown stone at one end, and a long glass front under a white
 * roof that sweeps up over the drive, with a flat canopy below it.
 */
function terminal1(site: Site): void {
  const { mesh, details, dx, dz } = site;
  const at = front(site, [43.1, 213.7], [237.8, 297]);
  const end = 104;
  const west = -26;
  // The block of stone, a strip of dark glass and a grey metal band that leans out.
  at.box(mesh, west - 21, -1, 42, 12, -0.2, DRIVE + 6.6, STONE, ROOF);
  at.box(mesh, west - 21, -1.4, 41.4, 12, DRIVE + 6.6, DRIVE + 7.8, INK, ROOF);
  const band = (u: number, out: number, h: number): V3 => at.at(u, 5 + out, h);
  const [b0, b1] = [west - 42.4, west + 0.4];
  mesh.panel(band(b0, 0.1, DRIVE + 7.8), band(b1, 0.1, DRIVE + 7.8), band(b1, 1.5, DRIVE + 11), band(b0, 1.5, DRIVE + 11), METAL);
  at.box(mesh, west - 21, -1, 42.8, 14.8, DRIVE + 10.9, DRIVE + 11.2, METAL, ROOF);
  for (const u of [b0, b1]) at.box(mesh, u, -1, 0.3, 12.4, DRIVE + 7.8, DRIVE + 11, METAL);
  // The pavement before the doors.
  const [pave, mid, wide] = [6.4, (west + end) / 2 + 4, end - west - 8];
  at.box(mesh, mid, pave / 2, wide, pave, DRIVE - 0.4, DRIVE + 0.03, FLAGS);
  at.patch(mesh, west, end, DRIVE, DRIVE + 6.6, 0.3, DARKER);
  for (let u = west + 3; u < end; u += 6.4) at.box(mesh, u, 0.6, 0.5, 0.6, DRIVE, DRIVE + 6.6, STEEL);
  for (let u = west + 12; u < end; u += 25.6) at.box(mesh, u, 1.4, 5, 2.4, DRIVE, DRIVE + 3, STEEL, ROOF);
  for (let u = west + 9; u < end - 2; u += 2.4) at.column(details, u, pave - 0.7, DRIVE, DRIVE + 1.05, 0.11, STEEL, 6);
  // The upper roof sweeps up and out; the lower canopy is flat and thin, on slim arms.
  const sweep: [v: number, h: number][] = [[0, 7.2], [4, 7.4], [8, 8.2], [12, 9.6], [16, 11.6], [18.5, 13.2]];
  const row = (u: number, lift: number): V3[] => sweep.map(([v, h]) => at.at(u, v, DRIVE + h + lift * (1 - v / 20)));
  mesh.sheet([row(west, 0), row(end, 0)], WHITE, [1, 1], true);
  mesh.sheet([row(west, 3.4), row(end, 3.4)], WHITE, [1, 1], true);
  for (const u of [west, end]) for (let i = 0; i + 1 < sweep.length; i++) {
    const [low, high] = [row(u, 0), row(u, 3.4)];
    mesh.quad(low[i]!, low[i + 1]!, high[i + 1]!, high[i]!, WHITE);
    mesh.quad(high[i]!, high[i + 1]!, low[i + 1]!, low[i]!, WHITE);
  }
  at.box(mesh, (west + end) / 2 + 2, 11.2, end - west - 8, 9.6, DRIVE + 5.6, DRIVE + 6.1, WHITE, ROOF);
  for (let u = west + 8; u < end; u += 12.8) at.box(mesh, u, 6.4, 0.4, 12, DRIVE + 5.9, DRIVE + 6.4, WHITE);
  // Shelters like trellises on the island further along the crescent.
  for (let u = 42; u < 62; u += 13) {
    const post = 22.4;
    at.column(mesh, u, post, -0.2, DRIVE + 6.6, 0.22, WHITE, 8);
    for (const v of [-5, 5]) mesh.tube([at.at(u, post, DRIVE + 4.6), at.at(u, post + v, DRIVE + 6.6)], 0.12, 5, WHITE);
    at.box(mesh, u, post, 0.3, 12, DRIVE + 6.6, DRIVE + 6.9, WHITE);
    for (let v = -5.8; v <= 5.8; v += 1.16) at.box(mesh, u + 6.5, post + v, 13, 0.12, DRIVE + 6.9, DRIVE + 7.2, WHITE);
  }
  // A trough of flowers behind white posts and two pink-grey rails, along the edge towards Jewel.
  const spot = ([e, n, h]: readonly [number, number, number], out: number, up: number): V3 => {
    const long = Math.hypot(e - 20, n + 40);
    return [15458 + e - ((e - 20) / long) * out + dx, 3 + h + up, -8080 - n + ((n + 40) / long) * out + dz];
  };
  for (let i = 0; i + 1 < CRESCENT.length; i++) {
    const [a, b] = [CRESCENT[i]!, CRESCENT[i + 1]!];
    const side = (out: number, low: number, high: number, turned: boolean): void => {
      const four = [spot(a, out, low), spot(b, out, low), spot(b, out, high), spot(a, out, high)] as const;
      if (turned) mesh.panel(four[1], four[0], four[3], four[2], WHITE);
      else mesh.panel(...four, WHITE);
    };
    side(1.35, -1, 0.45, false);
    side(0.35, -0.2, 0.45, true);
    mesh.panel(spot(a, 0.35, -1), spot(b, 0.35, -1), spot(b, 1.35, -1), spot(a, 1.35, -1), WHITE);
    mesh.panel(spot(a, 1.35, 0.42), spot(b, 1.35, 0.42), spot(b, 0.35, 0.42), spot(a, 0.35, 0.42), LEAVES);
    for (const up of [0.55, 0.95]) mesh.tube([spot(a, 0.4, up), spot(b, 0.4, up)], 0.055, 5, PINK);
    for (const t of [0, 1 / 3, 2 / 3]) {
      const [x, y, z] = spot([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], 0.4, 0);
      mesh.box(x, z, at.ux, at.uz, 0.24, 0.3, y - 0.2, y + 1.15, WHITE);
    }
  }
}

/** The map has this roof as a row of small houses. */
const STAND = ['8a92486a', '774054ed', 'ca3a7f76', '7c783456', 'd9961fa6', 'c86222ec', '3cb3fe09', 'c72e2862', '0c29c41c', '3e3373ad', '91b38bd4', '1c0d41ed', '88978d24', 'e83618e3', '75138881', 'c7af077d', '751b34c1', '300bfbfc'];
/** Small buildings of the airport that would pass for shophouses. */
const PLAIN = ['40c0e9ba', '4a7311d6', '66354220', 'c304fb3e', 'ef84da87', 'f89e721d', '61afb2de', '657e8c52', '4501a78d', '470d93bc', '6f37cf06', '3ffad22f', '598ab575', '96500615', 'df628397', 'ea49afe8', 'd9baac20', 'eac36b42', 'bd3f3266', '07f61a94', '453a77a1', 'a37ba817', '5728790b', '9b250693', '31bbdb80', 'e9fca878', '4beecdcd', 'f4018975'];

/** The long roof beside Terminal 2's coach stand, on turquoise columns with wide cream heads. */
function stand(site: Site): void {
  const { mesh, details } = site;
  const tile = ([e, n]: P): P => [e + 45410 - 176 * 256, 146 * 256 - n - 38032];
  // It narrows where the ramp of the departure drive begins.
  const parts: [P, P, number][] = [[[-301.5, -882], [-261.7, -790.3], 10.6], [[-255.8, -792.9], [-218.3, -706.2], 5.4]];
  for (const [a, b, wide] of parts) {
    const at = front(site, tile(a), tile(b));
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    at.box(mesh, 0, 0, long, wide, 5.7, 6.35, EAVES, ROOF);
    const rows = wide > 8 ? [-2.7, 2.7] : [0];
    const bays = Math.round(long / 9);
    for (let i = 0; i <= bays; i++) for (const v of rows) {
      const u = (i / bays - 0.5) * (long - 3);
      at.box(mesh, u, v, 0.75, 0.6, 0, 3, TURQUOISE);
      // The head widens towards the lattice.
      const corner = (r: number, h: number): V3[] => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => at.at(u + p! * r, v + q! * r * 0.7, h));
      const [low, high] = [corner(0.42, 3), corner(1.4, 4.5)];
      for (let k = 0; k < 4; k++) {
        const m = (k + 1) % 4;
        mesh.quad(low[m]!, low[k]!, high[k]!, high[m]!, CREAM);
      }
    }
    for (const v of [-wide / 2 + 0.3, wide / 2 - 0.3]) {
      at.box(mesh, 0, v, long, 0.16, 4.5, 4.66, EAVES);
      const n = Math.round(long / 1.5);
      for (let i = 0; i < n; i++) {
        const [p, q] = [(i / n - 0.5) * long, ((i + 1) / n - 0.5) * long];
        const [from, to] = i % 2 ? [5.7, 4.6] : [4.6, 5.7];
        const [c, d, e, f] = [at.at(p, v, from), at.at(q, v, to), at.at(q, v, to + 0.12), at.at(p, v, from + 0.12)];
        details.quad(c, d, e, f, EAVES);
        details.quad(d, c, f, e, EAVES);
      }
    }
  }
}

export default {
  models: [
    { name: 'Changi Airport Terminal 1', tile: '177_149', build: terminal1 },
    { name: 'Changi Airport Terminal 3', tile: '175_146', build: terminal3 },
    { name: 'Changi Airport Terminal 2', tile: '176_146', build: terminal2 },
    { name: 'Roof of the coach stand at Terminal 2', tile: '176_145', build: stand },
    { name: 'Hotel by Changi Airport Terminal 3', tile: '176_147', build: hotel },
  ],
  corrections: {
    ...Object.fromEntries(STAND.map((id) => [id, { hide: true, why: 'Pieces of the roof over the coach stand of Terminal 2, which is modelled by hand' }])),
    ...Object.fromEntries(PLAIN.map((id) => [id, { look: { kind: 'block', wall: 'ribbon', street: null, colour: '#b3b8ba', roof: 'flat', roofColour: '#a7abac', banners: false } as const, why: 'An airport building, not a row of shops. The look is a guess' }])),
    '4eea810b': { hide: true, why: 'Terminal 3 is modelled by hand' },
    '32c59023': { height: 14, look: { furniture: false, wall: 'ribbon', street: null, colour: '#a3aab0', roof: 'flat' }, why: 'Terminal 2: grey wings with strips of windows in photos of 2023. The height is a guess' },
    '4226bbc9': { look: { colour: '#c2c7ca', roof: 'flat' }, why: 'Terminal 2 car park: pale grey decks in photos of 2023' },
    dbcb2c69: { height: 15, look: { furniture: false, wall: 'ribbon', street: null, colour: '#a2a7a9', roof: 'flat' }, why: 'Terminal 1: broad, low and grey in photos of 2023. The height is a guess' },
  },
} satisfies Landmark;
