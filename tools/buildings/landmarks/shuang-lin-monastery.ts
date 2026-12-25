/**
 * Lian Shan Shuang Lin Monastery in Toa Payoh. From the road inwards: a half-moon pond,
 * the mountain gate with its galleries around a forecourt, the Hall of Celestial Kings,
 * the bell and drum towers, the Mahavira Hall and the library hall. The seven-storey
 * pagoda stands to the east of the forecourt.
 *
 * It is a working place of worship. No statues are modelled, and the halls stay closed. A
 * passage beside the first hall leads to the inner court.
 */
import { Place, tailDragon } from '../chinese.ts';
import type { Site } from '../generic.ts';
import type { V3 } from '../mesh.ts';
import type { P } from '../shape.ts';
import type { Landmark } from './index.ts';
import { groundAt, paint } from './kit.ts';
import { BONSAI, CLOUDS, MIDDLE } from './shuang-lin/garden.ts';
import { characters } from './shuang-lin/lettering.ts';
import { BRICK, CARVED, DARK, GOLD, GRANITE, JADE, PALE, RED, TIMBER, arch, archway, balustrade, barred, behind, bonsai, boundary, brackets, cloudTree, column, disc, dragonLight, frame, gallery, hoop, house, pillar, screenWall, stoneLantern, stonePagoda, tower } from './shuang-lin/parts.ts';
import { ORANGE, pitched, side, tier } from './shuang-lin/roofs.ts';

const INK = paint('#1d1a18');
/** The painted frieze under the eaves. */
const FRIEZE = ['#3f6f78', '#5b8b7d', '#7f9a8c', '#3d5b86'].map((c) => paint(c));

/** A gilded name board. */
function board(site: Site, at: Place, text: string, h: number, v: number, size: number): void {
  const wide = text.length * size * 1.12 + size * 0.6;
  at.box(site.mesh, 0, v, wide, 0.12, h - size * 0.85, h + size * 0.85, GOLD, GOLD, true);
  frame(site.details, at, -wide / 2, wide / 2, h - size * 0.85, h + size * 0.85, v + 0.06, size * 0.14, paint('#7a5a22'));
  characters(site.details, at, text, 0, h, v + 0.08, size, INK);
}

function frieze(site: Site, at: Place, u0: number, u1: number, h0: number, h1: number, v: number): void {
  at.box(site.mesh, (u0 + u1) / 2, v - 0.04, u1 - u0, 0.08, h0, h1, FRIEZE[1]!);
  const n = Math.max(1, Math.round((u1 - u0) / 0.7));
  for (let i = 0; i < n; i++) {
    const [a, b] = [u0 + ((i + 0.1) / n) * (u1 - u0), u0 + ((i + 0.9) / n) * (u1 - u0)];
    at.patch(site.details, a, b, h0 + 0.07, h1 - 0.07, v + 0.02, FRIEZE[(i * 3) % 4]!);
    at.patch(site.details, a + (b - a) * 0.3, b - (b - a) * 0.3, h0 + 0.15, h1 - 0.15, v + 0.035, i % 2 ? GOLD : PALE);
  }
}

/** Tall timber doors with gilded lattice. */
function leaves(site: Site, at: Place, u: number, wide: number, h0: number, h1: number, v: number, n: number): void {
  at.patch(site.mesh, u - wide / 2, u + wide / 2, h0, h1, v, paint('#4c1f18'));
  for (let i = 0; i < n; i++) {
    const [a, b] = [u + (i / n - 0.5) * wide + 0.05, u + ((i + 1) / n - 0.5) * wide - 0.05];
    const split = h0 + (h1 - h0) * 0.4;
    frame(site.details, at, a, b, h0 + 0.05, h1 - 0.05, v + 0.03, 0.07, TIMBER);
    at.patch(site.details, a + 0.13, b - 0.13, h0 + 0.2, split - 0.12, v + 0.02, paint('#7b3422'));
    at.patch(site.details, a + 0.13, b - 0.13, split, h1 - 0.2, v + 0.02, paint('#8a6a32'));
    for (let k = 1; k < 5; k++) at.patch(site.details, a + 0.1, b - 0.1, split + ((h1 - 0.2 - split) * k) / 5 - 0.02, split + ((h1 - 0.2 - split) * k) / 5 + 0.02, v + 0.04, TIMBER);
  }
}

/** The mountain gate: a double roof with wheels at its corners, on granite columns. Its doors stand open. */
function gate(site: Site, at: Place): void {
  const { mesh, details } = site;
  const [half, deep] = [5.1, 6.4];
  const tall = 4.3;
  for (const face of [at, behind(at)]) {
    for (const u of [-4.9, -3.05, 3.05, 4.9]) column(site, face, u, deep / 2 - 0.25, 0.1, tall, 0.22);
    for (const s of [-1, 1]) {
      // Carved stone beside the doors, set back behind the columns.
      face.box(mesh, s * 3.98, 1.35, 1.75, 0.3, 0.1, tall, GRANITE);
      face.box(mesh, s * 3.98, 1.52, 1.25, 0.06, 0.95, 3.2, CARVED);
      frame(details, face, s * 3.98 - 0.7, s * 3.98 + 0.7, 0.85, 3.3, 1.56, 0.09, PALE);
      for (let k = 0; k < 5; k++) hoop(details, face, s * 3.98 + (k % 2 ? 0.16 : -0.16), 1.25 + k * 0.4, 1.56, 0.22, 0.035, GRANITE, 8);
      face.box(details, s * 3.98, 1.54, 1.3, 0.06, 0.35, 0.75, CARVED);
    }
    face.box(mesh, 0, deep / 2 - 0.25, half * 2, 0.3, tall - 0.75, tall - 0.3, TIMBER);
    for (const u of [-4, -1.5, 1.5, 4]) face.box(details, u, deep / 2 - 0.06, u ** 2 > 9 ? 1.3 : 2.4, 0.05, tall - 0.66, tall - 0.4, GOLD);
    for (const u of [-4.9, -3.05, 3.05, 4.9]) for (const s of [-1, 1]) face.box(details, u + s * 0.45, deep / 2 - 0.25, 0.7, 0.14, tall - 1.05, tall - 0.75, GOLD);
    brackets(site, face, half - 0.2, deep / 2 - 0.2, tall - 0.3, 1.25);
  }
  // Three doorways between dark posts, with painted leaves folded back.
  for (const [u, wide] of [[-2.95, 0.3], [-1.35, 0.28], [1.35, 0.28], [2.95, 0.3]] as const) at.box(mesh, u, 0, wide, 0.4, 0.1, 3.6, paint('#7f8480'));
  at.box(mesh, 0, 0, 6.2, 0.4, 3.2, tall, RED, RED, true);
  for (const [u, s] of [[-1.2, 1], [1.2, -1], [-2.75, 1], [2.75, -1]] as const) {
    at.box(mesh, u, -0.85, 0.09, 1.3, 0.12, 3.2, paint('#6b2219'));
    for (const v of [-0.55, -1.15]) for (let k = 0; k < 4; k++) at.box(details, u + s * 0.055, v, 0.02, 0.34, 0.45 + k * 0.68, 0.95 + k * 0.68, [GOLD, JADE, paint('#a5562f'), GOLD][k]!);
  }
  for (const s of [-1, 1]) at.box(mesh, s * (half - 0.1), 0, 0.25, 2.9, 0.1, tall, GRANITE);
  // A ceiling, so that nobody looks up into an empty roof.
  at.box(mesh, 0, 0, half * 2, deep, tall - 0.12, tall, paint('#5b2a20'), undefined, true);
  tier(site, at.moved(0, 0, tall), [8, 5.2], [3.9, 2.3], 1.75, 1.05, { rolls: true, scrolls: 1.25 });
  // The upper storey is all brackets.
  at.box(mesh, 0, 0, 7.2, 4.1, tall + 1.4, 7.1, TIMBER);
  for (const face of [at, behind(at)]) {
    brackets(site, face, 3.4, 2.05, tall + 1.9, 0.85, 0.9);
    face.box(mesh, 0, 2.35, 0.75, 0.1, 5.85, 7.05, paint('#28407f'), undefined, true);
    frame(details, face, -0.42, 0.42, 5.8, 7.1, 2.42, 0.08, GOLD);
  }
  for (const face of [at.turned(), behind(at.turned())]) brackets(site, face, 1.8, 3.6, tall + 1.9, 0.9, 0.9);
  const top = at.moved(0, 0, 6.7);
  tier(site, top, [5.5, 3.7], [3.2, 1.4], 0.95, 0.95, { rolls: true, scrolls: 1 });
  pitched(site, top.moved(0, 0, 0.92), 3.2, 1.45, 0.75, { eaves: 0, ridge: 0.35, horn: 1.15, rolls: true });
}

/** Beside the first hall: three bays of lattice doors, of which the one towards the middle is an open passage to the inner court. */
function sideHall(site: Site, at: Place, long: number, deep: number, tall: number, rise: number, open: number, sweep: number): void {
  const { mesh, details } = site;
  const D = deep / 2;
  const bays = 3;
  const bay = (long - 0.7) / bays;
  const centre = (i: number): number => (i - 1) * bay;
  const closed = [0, 1, 2].filter((i) => i !== open);
  const [from, to] = [Math.min(...closed.map(centre)) - bay / 2 - (open ? 0.35 : 0), Math.max(...closed.map(centre)) + bay / 2 + (open ? 0 : 0.35)];
  const m = (from + to) / 2;
  at.box(mesh, m, 0, to - from, deep, 0, 0.3, GRANITE);
  at.box(mesh, m, 0, to - from, deep - 3, 0.3, tall + 0.5, paint('#b9b4a6'));
  // The far side of the passage, its ceiling and its paving.
  const far = open ? long / 2 - 0.12 : -long / 2 + 0.12;
  at.box(mesh, far, 0, 0.24, deep - 0.9, 0, tall, paint('#b9b4a6'));
  at.box(mesh, centre(open), 0, bay, deep - 0.9, tall - 0.25, tall - 0.1, TIMBER, TIMBER, true);
  for (const v of [-4, -2, 0, 2, 4]) at.box(details, centre(open), v, bay, 0.2, tall - 0.5, tall - 0.25, RED, RED, true);
  for (const [face, turn] of [[at, 1], [behind(at), -1]] as const) {
    for (let i = 0; i <= bays; i++) column(site, face, (i / bays - 0.5) * (long - 0.7), D - 0.45, 0.12, tall, 0.18);
    face.box(mesh, 0, D - 0.45, long, 0.24, tall - 0.5, tall - 0.05, TIMBER, TIMBER, true);
    for (let i = 0; i < bays; i++) {
      const u = centre(i) * turn;
      if (i !== open) leaves(site, face, u, bay - 0.7, 0.32, tall - 0.6, D - 1.47, 4);
      face.box(details, u, D - 0.3, bay - 0.7, 0.06, tall - 0.42, tall - 0.14, GOLD);
    }
  }
  pitched(site, at.moved(0, 0, tall), long / 2 + 0.25, D + 0.7, rise, { eaves: sweep * 0.45, ridge: sweep, horn: 0.6, rolls: true });
}

/** The Hall of Celestial Kings. */
function celestialKings(site: Site, at: Place): void {
  const { mesh, details } = site;
  const [half, front, tall] = [8.3, 5.6, 5.2];
  at.box(mesh, 0, 0, half * 2 + 0.8, front * 2 + 2.4, 0, 0.42, GRANITE);
  at.box(mesh, 0, 0, half * 2 - 1, 6.4, 0.42, tall + 0.6, GRANITE);
  for (const [k, face] of [at, behind(at)].entries()) {
    // Three broad steps between sloping cheeks.
    for (const [i, out] of [[0, 1.2], [1, 0.8], [2, 0.4]] as const) face.box(mesh, 0, front + 1.2 + out / 2, 4.6, out, 0, 0.12 + i * 0.12, PALE);
    for (const s of [-1, 1]) {
      face.box(mesh, s * 2.5, front + 1.8, 0.4, 1.3, 0, 0.4, PALE);
      face.box(mesh, s * 5.85, front / 2 + 1.5, 4.9, front - 3, 0.42, tall - 0.9, GRANITE);
      // Granite panels: a round carving in the middle, tall inscribed slabs on both sides.
      const m = s * 5.85;
      disc(mesh, face, m, 2.45, front + 0.03, 0.62, CARVED);
      hoop(details, face, m, 2.45, front + 0.04, 0.66, 0.07, PALE);
      for (let q = 0; q < 6; q++) details.tube([face.at(m + Math.cos(q * 1.047) * 0.18, front + 0.06, 2.45 + Math.sin(q * 1.047) * 0.18), face.at(m + Math.cos(q * 1.047) * 0.55, front + 0.06, 2.45 + Math.sin(q * 1.047) * 0.55)], 0.05, 4, PALE);
      hoop(details, face, m, 2.45, front + 0.05, 0.2, 0.05, PALE, 8);
      frame(details, face, m - 2.3, m + 2.3, 0.6, 4.2, front + 0.03, 0.09, PALE);
      for (const u of [-1.55, 1.55]) {
        frame(details, face, m + u - 0.45, m + u + 0.45, 1.25, 3.75, front + 0.03, 0.06, CARVED);
        for (let r = 0; r < 7; r++) for (let c = 0; c < 3; c++) face.patch(details, m + u - 0.28 + c * 0.22, m + u - 0.15 + c * 0.22, 1.5 + r * 0.3, 1.64 + r * 0.3, front + 0.02, CARVED);
      }
      face.box(details, m, front + 0.03, 4.4, 0.08, 0.68, 1.05, CARVED);
      frieze(site, face, s > 0 ? 3.4 : -8.3, s > 0 ? 8.3 : -3.4, tall - 0.95, tall - 0.35, front + 0.02);
      // Red end walls carry the eaves.
      face.box(mesh, s * (half + 0.2), front / 2 + 0.6, 0.5, front + 1.2, 0.42, tall - 0.2, RED);
      face.box(details, s * (half + 0.2), front + 1.22, 0.56, 0.1, tall - 1.1, tall - 0.4, paint('#30508a'));
    }
    // The porch: four granite columns and three doorways.
    for (const u of [-3.35, -1.5, 1.5, 3.35]) {
      column(site, face, u, front + 0.1, 0.42, tall - 0.7, 0.25);
      for (let c = 0; c < 9; c++) face.patch(details, u - 0.06, u + 0.06, 1.35 + c * 0.32, 1.52 + c * 0.32, front + 0.37, GOLD);
      face.box(details, u, front + 0.35, 0.3, 0.3, tall - 1.35, tall - 0.7, GOLD);
    }
    face.box(mesh, 0, front + 0.1, 7.2, 0.35, tall - 0.75, tall - 0.3, RED, RED, true);
    for (const u of [-2.4, 0, 2.4]) face.box(details, u, front + 0.3, 1.5, 0.08, tall - 0.68, tall - 0.4, GOLD);
    for (const [u, wide, high] of [[0, 1.9, 3.5], [-2.45, 1.25, 3.2], [2.45, 1.25, 3.2]] as const) {
      face.patch(mesh, u - wide / 2, u + wide / 2, 0.44, high, 3.23, DARK);
      frame(details, face, u - wide / 2 - 0.18, u + wide / 2 + 0.18, 0.42, high + 0.18, 3.26, 0.2, PALE);
    }
    for (const u of [-1.35, 1.35]) {
      // Drum stones at the foot of the middle door.
      disc(details, face.moved(u, 3.65), 0, 1, 0, 0.3, GRANITE);
      face.box(mesh, u, 3.5, 0.34, 0.5, 0.42, 1.25, GRANITE);
    }
    if (k === 0) board(site, face, '天王殿', 4.15, front + 0.5, 0.62);
    brackets(site, face, half - 0.4, front + 0.15, tall - 0.32, 1.65);
  }
  const roof = at.moved(0, 0, tall);
  pitched(site, roof, half + 0.75, front + 2.3, 3.5, { eaves: 0.55, ridge: 0.95, horn: 0.75, rolls: true });
  for (const s of [-1, 1]) {
    tailDragon(details, roof.moved(s * 7.6, 0, 4.9), -s, 0.95);
    tailDragon(details, roof.moved(s * 4.1, 0, 4.2), -s, 0.55);
    sideHall(site, at.moved(s * 15, -0.4), 12.4, 12.2, 4.25, 2.6, s > 0 ? 0 : 2, 1);
    // Tall stone tablets with rounded tops stand on both sides.
    const stele = at.moved(s * 8.95, front + 1.9);
    stele.box(mesh, 0, 0, 1.5, 0.6, 0, 0.5, CARVED);
    stele.box(mesh, 0, 0, 1.05, 0.28, 0.5, 2.9, GRANITE);
    for (const face of [stele, behind(stele)]) disc(mesh, face, 0, 2.9, 0.14, 0.525, GRANITE);
    for (let c = 0; c < 8; c++) stele.patch(details, -0.09, 0.09, 0.85 + c * 0.25, 1.02 + c * 0.25, 0.15, CARVED);
  }
}

/** Everything between the gate and the first hall. */
function forecourt(site: Site, f: Place): void {
  const { details } = site;
  for (const tree of BONSAI) bonsai(site, f, tree);
  for (const s of [-1, 1]) {
    stonePagoda(site, f, -0.6 + s * 11.6, 17.5);
    // Two rows of poles with long red banners.
    for (const v of [12.5, 24.5]) {
      f.column(site.mesh, -0.6 + s * 14.2, v, 0, 6.2, 0.06, RED, 6);
      f.moved(-0.6 + s * 13.75, v).box(details, 0, 0, 0.8, 0.02, 3, 6, paint('#b32a20'));
    }
  }
  // Broad bands and thin joints of granite across the paving.
  const slab = paint('#a59c8d');
  const strip = (u: number, v: number, wide: number, long: number): void =>
    details.quad(f.at(u - wide / 2, v + long / 2, 0.145), f.at(u + wide / 2, v + long / 2, 0.145), f.at(u + wide / 2, v - long / 2, 0.145), f.at(u - wide / 2, v - long / 2, 0.145), slab);
  for (const u of [-3.6, -0.6, 2.4]) strip(u, 20.6, 0.34, 22.4);
  for (let v = 12; v < 32; v += 3) for (const u of [-8.6, 7.4]) strip(u, v, 9.6, 0.14);
}

/** The paving, lawns and stone pillars in front of the gate. */
function approach(site: Site, at: Place): void {
  const { mesh, details } = site;
  const [light, dark, rose] = [paint('#b5b2a6'), paint('#5f6460'), paint('#a08478')];
  at.box(details, 0, 7.4, 15, 7.4, 0.1, 0.14, light, light, false);
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) for (let k = 0; k < 9; k++) {
    // Diamonds of dark and light granite.
    const [u, v] = [s * (4 + i * 0.6), 4.5 + k * 0.72];
    if ((i + k) % 2) continue;
    const c = [at.at(u - 0.57, v, 0.155), at.at(u, v + 0.68, 0.155), at.at(u + 0.57, v, 0.155), at.at(u, v - 0.68, 0.155)] as const;
    details.quad(...c, dark);
  }
  const eight = (r: number): P[] => Array.from({ length: 8 }, (_, i): P => at.p(Math.cos((i + 0.5) * Math.PI / 4) * r, 7.4 + Math.sin((i + 0.5) * Math.PI / 4) * r)).reverse();
  details.floor(eight(3.5), at.y + 0.155, rose);
  details.floor(eight(3.2), at.y + 0.165, paint('#858a80'));
  // A lotus, drawn in line.
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const petal = Array.from({ length: 9 }, (_, k): V3 => {
      const t = k / 8;
      const r = 0.5 + Math.sin(t * Math.PI) * 1.9;
      return at.at(Math.cos(a + (t - 0.5) * 0.9) * r, 7.4 + Math.sin(a + (t - 0.5) * 0.9) * r, 0.165);
    });
    details.tube(petal, 0.035, 3, light);
  }
  for (const s of [-1, 1]) {
    for (const u of [8.7, 13.8]) pillar(site, at, s * u, 5);
    for (const u of [8, 16]) stoneLantern(site, at, s * u, 10.3, 1);
    // Clipped hedges along the gallery wall.
    at.box(mesh, s * 13.2, 4, 7, 0.9, 0, 0.75, paint('#47693a', 'planting', 'planting'));
  }
}

/** The Mahavira Hall: two roofs, the lower one broad and gentle, the upper one with steep corners. */
function mahavira(site: Site, at: Place): void {
  const { mesh, details } = site;
  const [half, deep] = [10.4, 7];
  at.box(mesh, 0, 0, 25, 18.4, 0, 0.9, GRANITE);
  at.box(mesh, 0, 0, half * 2, deep * 2, 0.9, 5.4, paint('#a89f90'));
  for (const face of [at, behind(at)]) {
    for (const [i, out] of [1.2, 0.8, 0.4].entries()) face.box(mesh, 0, 9.2 + out / 2, 5.6, out, 0, 0.22 + i * 0.22, PALE);
    for (const u of [-11.4, -8.2, -5, -1.9, 1.9, 5, 8.2, 11.4]) column(site, face, u, 8.4, 0.9, 5.1, 0.26);
    face.box(mesh, 0, 8.4, 23.4, 0.3, 4.65, 5.1, TIMBER, TIMBER, true);
    for (const [u, wide] of [[0, 3.2], [-3.5, 2.6], [3.5, 2.6], [-6.7, 2.6], [6.7, 2.6]] as const) leaves(site, face, u, wide, 0.95, 4.4, deep + 0.05, 4);
    for (const u of [-9.4, 9.4]) {
      disc(mesh, face, u, 2.8, deep + 0.04, 0.6, CARVED);
      hoop(details, face, u, 2.8, deep + 0.05, 0.65, 0.07, PALE);
    }
    frieze(site, face, -half, half, 4.5, 5.1, deep + 0.05);
    brackets(site, face, 11.2, 8.45, 4.75, 1.6);
    board(site, face, '大雄寶殿', 7.55, 5.65, 0.62);
    brackets(site, face, 7.7, 4.9, 7.9, 1.2, 0.95);
  }
  for (const face of [at.turned(), behind(at.turned())]) {
    for (const u of [-5, -1.7, 1.7, 5]) column(site, face, u, 11.4, 0.9, 5.1, 0.24);
    brackets(site, face, 7.6, 11.4, 4.75, 1.6);
    brackets(site, face, 4.3, 8, 7.9, 1.2, 0.95);
  }
  tier(site, at.moved(0, 0, 5.1), [13.4, 10.3], [8.2, 5.1], 2.1, 0.85, { rolls: true });
  at.box(mesh, 0, 0, 15.8, 9.6, 6.6, 8.6, TIMBER);
  const top = at.moved(0, 0, 8.4);
  tier(site, top, [10.4, 7.2], [7, 3.7], 1.6, 1.7, { rolls: true });
  pitched(site, top.moved(0, 0, 1.57), 7, 3.75, 2.3, { eaves: 0, ridge: 0.7, horn: 1, rolls: true });
  for (const s of [-1, 1]) tailDragon(details, top.moved(s * 5.9, 0, 5), -s, 1.1);
}

/** The library hall, two storeys behind a terrace: carved stone below, a red timber gallery above. */
function library(site: Site, at: Place): void {
  const { mesh, details } = site;
  const front = 8.2;
  const [stone, rose] = [paint('#b9b0a6'), paint('#a58d86')];
  at.box(mesh, 0, -1.2, 29.4, 17, 0, 8.6, paint('#c6b48c'));
  const back = behind(at);
  for (const h of [1.4, 5.3]) for (let i = 0; i < 8; i++) barred(site, back, (i - 3.5) * 3.5, 1.5, h, h + 1.6, 9.7);
  back.box(mesh, 0, 9.7, 29.5, 0.14, 4, 4.24, paint('#8a4331'));
  // The terrace and its balustrade.
  at.box(mesh, 0, front + 3.2, 27, 4.6, 0, 0.9, CARVED, paint('#a9a598'));
  const rail = at.moved(0, front + 5.3, 0.9);
  balustrade(site, rail.y, [rail.p(-13.4, 0), rail.p(13.4, 0)]);
  const f = at.moved(0, 0, 0.9);
  f.box(mesh, 0, front - 0.6, 15.4, 1.4, 0, 3.7, stone);
  f.box(mesh, 0, front + 0.15, 1.9, 0.1, 0, 2.6, paint('#5a2119'));
  frame(details, f, -1.15, 1.15, 0, 2.8, front + 0.16, 0.18, CARVED);
  board(site, f.moved(0, 0), '藏經樓', 6.85, front - 0.3, 0.55);
  for (const s of [-1, 1]) {
    f.patch(mesh, s * 3.6 - 1.25, s * 3.6 + 1.25, 0.45, 3, front + 0.12, CARVED);
    f.patch(details, s * 3.6 - 0.95, s * 3.6 + 0.95, 0.75, 2.7, front + 0.14, stone);
    disc(details, f, s * 3.6, 1.72, front + 0.17, 0.75, CARVED);
    hoop(details, f, s * 3.6, 1.72, front + 0.18, 0.78, 0.06, stone);
    frame(details, f, s * 3.6 - 1.55, s * 3.6 + 1.55, 0.3, 3.15, front + 0.13, 0.07, rose);
    for (const u of [1.75, 5.35]) frame(details, f, s * u - 0.22, s * u + 0.22, 0.5, 2.95, front + 0.13, 0.05, rose);
    // Arched passages at both ends of the stone wall.
    f.patch(mesh, s * 6.7 - 0.6, s * 6.7 + 0.6, 0, 1.8, front + 0.12, DARK);
    disc(mesh, f, s * 6.7, 1.8, front + 0.115, 0.6, DARK);
    arch(details, f, s * 6.7, 0, 1.8, front + 0.14, 0.64, 0.07, CARVED);
    // Piers with green bands, and blue ornament at the top.
    for (const u of [8.1, 14.2]) {
      f.box(mesh, s * u, front - 0.2, 0.95, 1.6, 0, 8, stone);
      for (const h of [1.4, 3.7]) f.box(mesh, s * u, front - 0.2, 1.02, 1.68, h, h + 0.45, paint('#5f716a'));
      f.box(details, s * u, front + 0.65, 0.6, 0.08, 5, 6.3, BRICK);
      f.box(details, s * u, front + 0.65, 0.6, 0.1, 6.8, 7.7, paint('#33549a'));
    }
    // Open galleries on two floors beside the middle.
    leaves(site, f, s * 11.15, 4.6, 0, 2.7, front - 0.85, 6);
    leaves(site, f, s * 11.15, 4.6, 4.2, 6.9, front - 0.85, 6);
    for (const u of [9.6, 12.7]) for (const [h0, h1] of [[0, 3.6], [4.1, 7.5]] as const) column(site, f, s * u, front + 0.3, h0, h1, 0.17);
    side(site, [f.p(s * 11.15 - 2.9, front + 1.5), f.p(s * 11.15 + 2.9, front + 1.5)], [f.p(s * 11.15 - 2.9, front - 0.7), f.p(s * 11.15 + 2.9, front - 0.7)], f.y + 3.3, 0.8, 0, ORANGE, true);
    pitched(site, f.moved(s * 11.4, 0, 7.6), 4.1, front + 2, 2.5, { eaves: 0.2, ridge: 0.5, horn: 0.7, rolls: true });
  }
  // The upper gallery.
  f.box(mesh, 0, front - 0.5, 15.4, 1.8, 3.7, 4.1, CARVED, CARVED, true);
  for (const u of [-6.6, -2.6, 2.6, 6.6]) f.box(mesh, u, front + 0.15, 0.36, 0.36, 4.1, 7.8, stone);
  for (const [u, wide] of [[0, 4.8], [-4.6, 3.6], [4.6, 3.6]] as const) {
    leaves(site, f, u, wide, 4.15, 7.2, 7.34, Math.round(wide / 0.65));
    for (const h of [4.4, 4.75, 5.05]) f.box(details, u, front + 0.15, wide, 0.08, h, h + 0.08, RED);
    for (let k = 0; k < 14; k++) f.box(details, u + (k / 13 - 0.5) * wide, front + 0.15, 0.05, 0.05, 4.1, 5.05, RED, RED, false);
  }
  f.box(mesh, 0, front - 0.1, 15.4, 0.4, 7.4, 7.8, TIMBER, TIMBER, true);
  brackets(site, f, 7.4, front + 0.1, 7.4, 1.5);
  const roof = f.moved(0, 0, 7.8);
  pitched(site, roof, 8.3, front + 2.1, 3.1, { eaves: 0.45, ridge: 0.9, horn: 0.5, rolls: true });
  // Gilded dragon heads look in along the ridge, with a red flame between them.
  const gilt = paint('#b98f3a', 'gold');
  for (const s of [-1, 1]) {
    const end = roof.moved(s * 7, 0, 4.2);
    details.tube([end.at(-s * 3, 0, -0.45), end.at(-s * 1.4, 0, -0.2), end.at(0, 0, 0.35), end.at(-s * 0.1, 0, 1)], (t) => 0.13 + t * 0.12, 6, gilt);
    for (let k = 0; k < 7; k++) details.tube([end.at(0, 0, 0.9), end.at(s * Math.cos(k * 0.5 - 1.2) * 0.75, 0, 0.9 + Math.sin(k * 0.5 - 1.2) * 0.75)], (t) => 0.09 - t * 0.07, 4, gilt);
  }
  const [mx, mz] = roof.p(0, 0);
  details.turned(mx, mz, [[0.12, roof.y + 3.5], [0.3, roof.y + 3.75], [0.22, roof.y + 4], [0, roof.y + 4.3]], 8, RED);
}

/** The half-moon pond in its stone basin, and the granite wall behind it. */
function pond(site: Site, f: Place): void {
  const line = ([[-9.5, 50.4], [-7.6, 53.7], [-3.9, 56.7], [1, 57.5], [6.3, 56.8], [10.2, 54.2], [13.5, 50.1]] as P[]).map(([u, v]) => f.p(u, v));
  balustrade(site, f.y + 0.1, [...line, line[0]!]);
  site.mesh.floor([...line].reverse(), f.y + 0.24, paint('#4f6a58'));
  screenWall(site, behind(f.moved(-2.65, 61.1)));
}

function monastery(site: Site): void {
  const f = axis(site, 0);
  celestialKings(site, f.moved(-0.4, 0));
  forecourt(site, f);
  for (const s of [-1, 1]) {
    const beside = s < 0 ? f.moved(-18.7, 20.4) : f.moved(17.6, 20.4);
    const facing = s < 0 ? new Place(beside.x, beside.z, beside.y, f.uz, -f.ux) : new Place(beside.x, beside.z, beside.y, -f.uz, f.ux);
    gallery(site, facing, 24.4, 5.3);
    gallery(site, behind(f.moved(-0.6 + s * 13.1, 35.2)), 15.8, 5.6, {}, 0);
  }
  gate(site, f.moved(-0.6, 35.2));
  archway(site, f.moved(-22.5, 47.2).turned());
  approach(site, f.moved(-0.6, 35.2));
  for (const tree of CLOUDS) if (tree.u < 40) cloudTree(site, f, tree);
  pond(site, f);

  tower(site, f.moved(-21.4, -25.5));

  // The halls along the west side.
  house(site, f.moved(-29.4, 0), 15.8, 15.6, 4.2, 3);
  house(site, f.moved(-31.6, -19.7).turned(), 22.4, 6.8, 4, 1.7, { noEnds: true });
  house(site, f.moved(-21.5, -14.2), 13, 9.6, 3.8, 1.9);
  house(site, f.moved(-28.4, -49.6).turned(), 36.4, 16.8, 6.8, 3.4, { storeys: 2 });
  const walk = f.moved(-17.4, -59.8);
  gallery(site, new Place(walk.x, walk.z, walk.y, f.uz, -f.ux), 16, 4.4);
  house(site, f.moved(-26.8, -78), 19.4, 19.6, 6.8, 3.4, { storeys: 2 });
}

/** The halls on the east side, the pagoda, and the two large halls at the back. */
function east(site: Site): void {
  const f = axis(site, 256);
  // These stand just across the edge of the tile, and are drawn from here to share out the work.
  mahavira(site, f.moved(-1.2, -41.3));
  library(site, f.moved(-2.2, -78.2));
  tower(site, f.moved(18, -25.3));
  archway(site, f.moved(26, 47.7).turned());
  house(site, f.moved(30.2, 0), 17.4, 15.6, 4.2, 3);
  house(site, f.moved(31.3, -12.5), 15.2, 8, 3.9, 1.7);
  house(site, f.moved(31.4, -24), 15.2, 14, 4.4, 2.8);
  house(site, f.moved(25.9, -38.2), 26.6, 13.6, 6.6, 2.8, { storeys: 2 });
  house(site, f.moved(25.9, -52), 26.6, 13.6, 6.6, 2.8, { storeys: 2 });
  // Four wings around a small court.
  house(site, f.moved(25.9, -62.9), 26.6, 7.6, 6.4, 1.7, { storeys: 2 });
  house(site, f.moved(25.9, -80.8), 26.6, 10.8, 6.8, 2.3, { storeys: 2 });
  house(site, f.moved(15.8, -71).turned(), 9, 6.2, 6.2, 1.5, { storeys: 2, noEnds: true });
  house(site, f.moved(35, -71).turned(), 9, 8.4, 6.2, 1.8, { storeys: 2, noEnds: true });
  guanYinHall(site, f.moved(55, -58.3).turned());
  house(site, f.moved(29.5, 33).turned(), 16, 6.4, 3.4, 1.5);
  dragonLight(site, f.moved(52.75, 22.7));
  boundary(site, f.y, ([[7.2, 61.7], [68.7, 34], [68.9, -32.3], [67.8, -95], [67.4, -103.9], [-40.9, -102.5], [-42.1, -1.7]] as P[]).map(([u, v]) => f.p(u, v)));
  for (const tree of CLOUDS) if (tree.u > 40) cloudTree(site, f, tree);
  for (const u of [48.6, 56.9]) stoneLantern(site, f, u, 32.2, 1.1);
}

/** The long hall of Guan Yin: white walls between dark red pillars, with eight-sided windows. */
function guanYinHall(site: Site, at: Place): void {
  const { mesh, details } = site;
  const [long, deep, tall] = [65.4, 19.4, 9.2];
  at.box(mesh, 0, 0, long + 0.2, deep + 0.2, 0, 0.9, GRANITE);
  at.box(mesh, 0, 0, long, deep, 0.9, tall + 0.3, paint('#c9c4b6'));
  const ends = at.turned();
  for (const [face, wide, v, n] of [[at, long, deep / 2, 11], [behind(at), long, deep / 2, 11], [ends, deep, long / 2, 3], [behind(ends), deep, long / 2, 3]] as const) {
    for (let i = 0; i <= n; i++) face.box(mesh, (i / n - 0.5) * (wide - 0.5), v + 0.1, 0.5, 0.4, 0, tall, RED);
    for (const h of [4.2, tall - 0.6]) face.box(mesh, 0, v + 0.08, wide, 0.2, h, h + 0.35, RED);
    for (let i = 0; i < n; i++) {
      const u = ((i + 0.5) / n - 0.5) * (wide - 0.5);
      disc(mesh, face, u, 6.3, v + 0.03, 1.15, paint('#39454a'), 8);
      hoop(details, face, u, 6.3, v + 0.05, 1.2, 0.09, TIMBER, 8);
      for (const k of [-0.42, 0.42]) {
        face.box(details, u + k, v + 0.05, 0.06, 0.05, 5.3, 7.3, TIMBER, TIMBER, false);
        face.box(details, u, v + 0.05, 2, 0.05, 6.27 + k, 6.33 + k, TIMBER);
      }
      if ((face === ends && i === 1) || i % 3 === 1) leaves(site, face, u, 2.8, 0.3, 3.3, v + 0.06, 4);
      else barred(site, face, u, 2.4, 1.6, 3.3, v);
    }
  }
  pitched(site, at.moved(0, 0, tall), long / 2 + 0.6, deep / 2 + 1.3, 4.2, { eaves: 0.5, ridge: 1, horn: 0.9 });
}

/** The middle of the first hall. u runs east along the fronts, and v out of them towards the road. */
function axis(site: Site, west: number): Place {
  return new Place(MIDDLE.e - 119 * 256 - west, 136 * 256 - MIDDLE.n, groundAt(site, 204 - west, 150), ...MIDDLE.u);
}

const REPLACED = [
  '87f58fe5', '819328ba', '3d0d312e', 'b2d29d0b', '47b5c003', '6d8bd036', 'e61c9339', '3ae38910', '388b6314', '22eb4c0f', 'a2ab9301', 'd77c8cef', '99e0d3ee', '161d66f5',
  '11824530', 'cae3786b', 'de2d6960', 'ab456af1', 'cd69f04f', 'f72504be', 'e3ac6b4b', '04c317d9', '754b8eea', '6103d011',
];

export default {
  models: [
    { name: 'Shuang Lin Monastery', tile: '119_135', build: monastery },
    { name: 'Shuang Lin Monastery, east side and pagoda', tile: '120_135', build: east },
  ],
  corrections: Object.fromEntries(REPLACED.map((id) => [id, { hide: true, why: 'Shuang Lin Monastery is modelled by hand' }])),
} satisfies Landmark;
