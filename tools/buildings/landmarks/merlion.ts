/** Merlion Park: the Merlion, its cub, the steps into the bay and the viewing jetty. */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { MERLION } from '../../../src/modules/merlion/place.ts';
import { MOSAIC, TILES } from '../../../src/modules/merlion/surface.ts';
import { unpackTile } from '../../../src/world/tilefile.ts';
import type { Site } from '../generic.ts';
import type { V3 } from '../mesh.ts';
import { Face, railing } from '../relief.ts';
import { circle, type P } from '../shape.ts';
import type { Landmark } from './index.ts';
import { ball, paint } from './kit.ts';
import type { Sculpture } from '../sculpture.ts';

// Made by tools/merlion/sculpt.ts.
const file = await readFile(join(import.meta.dirname, '../../merlion/merlion.bin'));
const parts = new Map((await unpackTile(file.buffer.slice(file.byteOffset, file.byteOffset + file.length) as ArrayBuffer)).meshes!.map((m) => [m.material, m]));

const STONE: V3 = [0.878, 0.867, 0.829];
const CEMENT: V3 = [0.71, 0.69, 0.645];
/** Broken white plates. */
const PLATES: V3 = [0.87, 0.878, 0.87];
const GRANITE = paint('#a9a499');
const STEEL = paint('#b9bec0', 'plain');
const TIMBER = paint('#8a6a4a');
const rgb = (hex: string): V3 => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as V3;

/** Sets a sculpted part in place. Its folds are darker. Without a skin of its own it is made of `skin`. */
function place(to: Sculpture, name: string, [x, z]: P, y: number, turn: number, size: number, paint: V3, skin = 0): void {
  const part = parts.get(name)!;
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const ids: number[] = [];
  for (let i = 0; i < part.position.length; i += 3) {
    const [px, py, pz] = [part.position[i]!, part.position[i + 1]!, part.position[i + 2]!];
    const [nx, ny, nz] = [part.normal![i]!, part.normal![i + 1]!, part.normal![i + 2]!];
    // Green and damp near the foot.
    const damp = Math.max(0, 1 - py / 1.6);
    const k = (0.46 + 0.54 * part.color![i]!) * (1 - 0.14 * damp);
    const uv: P = skin || !part.uv ? [skin, 0] : [part.uv[(i / 3) * 2]!, part.uv[(i / 3) * 2 + 1]!];
    ids.push(to.corner([x + (px * c - pz * s) * size, y + py * size, z + (px * s + pz * c) * size], [nx * c - nz * s, ny, nx * s + nz * c], uv, [paint[0] * k, paint[1] * k * (1 + 0.02 * damp), paint[2] * k]));
  }
  for (let i = 0; i < part.index.length; i += 3) to.triangle(ids[part.index[i]!]!, ids[part.index[i + 1]!]!, ids[part.index[i + 2]!]!);
}

const at = (forward: number, up: number, right: number): V3 => [
  MERLION.x + Math.cos(MERLION.turn) * forward - Math.sin(MERLION.turn) * right,
  MERLION.y + up,
  MERLION.z + Math.sin(MERLION.turn) * forward + Math.cos(MERLION.turn) * right,
];

/** Bands of glazed tiles roll round the foot like a swell, each a small step below the last and higher in front where the wave breaks. */
function swell({ carved }: Site): void {
  const bands = ['#3a7a9e', '#c0c5b9', '#2f6595', '#c6c9bc', '#2b4f8c', '#bcc3b8', '#2e407e', '#c3c7ba', '#2a3a6c'].map(rgb);
  const round = 56;
  /** The wave at an angle, `s` of the way down its face from the statue to the rim. */
  const spot = (a: number, s: number, lift: number): V3 => {
    const front = Math.max(0, Math.cos(a));
    const turned = (Math.min(1, s) * Math.PI) / 2;
    const [t, h] = [Math.sin(turned) ** 0.9, Math.max(0, Math.cos(turned)) ** 0.75];
    const roll = 0.16 * Math.sin(a * 2 + 0.6) + 0.1 * Math.sin(a * 3 - t * 1.4);
    const wide = 1 + 0.02 * Math.sin(a * 5 + s * 4);
    return at(Math.cos(a) * ((1.15 + t * 1.9) * wide + lift * t) - 0.02, (1 + 0.26 * front ** 2 + roll) * h + 0.02 + lift * h, Math.sin(a) * ((0.75 + t * 1.95) * wide + lift * t));
  };
  bands.forEach((paint, b) => {
    const [s0, s1] = [b / bands.length, (b + 1) / bands.length];
    let along = TILES;
    const lengths = Array.from({ length: round + 1 }, (_, i) => {
      if (i) {
        const [p, q] = [spot(((i - 1) / round) * Math.PI * 2, s1, 0), spot((i / round) * Math.PI * 2, s1, 0)];
        along += Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
      }
      return along;
    });
    // Rows run upwards. Columns go round so that the front faces out.
    const row = (k: number, lift: number, v: number, shade: number): { at: V3; uv: P; paint: V3 }[] => lengths.map((u, i) => ({
      at: spot(-(i / round) * Math.PI * 2, s0 + (s1 - s0) * k, lift), uv: [u, b * 2 + v], paint: paint.map((c) => c * shade) as V3,
    }));
    // Rounded over, with its lower edge standing proud of the next band.
    carved!.sheet([row(1.02, -0.03, 0, 0.45), row(1, 0.05, 0.12, 0.92), row(0.55, 0.075, 1, 1), row(0, 0.012, 1.98, 0.8)], true);
  });
}

/** A round plinth with a softened edge. */
function drum({ carved }: Site, [x, z]: P, radius: number, low: number, high: number, sides: number, paint: V3): void {
  const ring = (r: number, y: number, shade = 1): { at: V3; uv: P; paint: V3 }[] => Array.from({ length: sides + 1 }, (_, i) => {
    const a = -(i / sides) * Math.PI * 2;
    return { at: [x + Math.cos(a) * r, y, z + Math.sin(a) * r], uv: [0, 0], paint: paint.map((c) => c * shade) as V3 };
  });
  const nose = Math.min(0.05, radius * 0.05);
  carved!.sheet([ring(radius, low, 0.8), ring(radius, high - nose)], true);
  carved!.sheet([ring(radius, high - nose), ring(radius - nose * 0.3, high - nose * 0.3), ring(radius - nose, high)], true);
  carved!.sheet([ring(radius - nose, high), ring(0.01, high, 0.9)], true);
}

function statue(site: Site): void {
  const { mesh, details, carved, carvedDetails } = site;
  const spot: P = [MERLION.x, MERLION.z];
  const foot = MERLION.y - 0.06;
  place(carved!, 'statue', spot, foot, MERLION.turn, 1, STONE);
  place(carved!, 'mane', spot, foot, MERLION.turn, 1, STONE);
  place(carvedDetails!, 'scales', spot, foot, MERLION.turn, 1, STONE);
  swell(site);
  for (const s of [-1, 1]) {
    ball(details, at(0.79, 7.83, s * 0.535), [0.2, 0.17, 0.2], paint('#ddd6c6'), MERLION.turn, 12);
    ball(details, at(0.945, 7.85, s * 0.6), [0.06, 0.075, 0.075], paint('#6d3a26'), MERLION.turn, 10);
    ball(details, at(0.985, 7.855, s * 0.615), [0.03, 0.036, 0.036], paint('#1c1512'), MERLION.turn, 8);
  }
  // The nozzle in its mouth.
  const pipe = 10;
  for (let i = 0; i < pipe; i++) {
    const p = (f: number, r: number, k: number): V3 => at(f, 6.83 + Math.sin((k / pipe) * Math.PI * 2) * r, Math.cos((k / pipe) * Math.PI * 2) * r);
    for (const [f0, r0, f1, r1, c] of [[0.6, 0.15, 1.12, 0.15, '#8f9693'], [1.12, 0.17, 1.2, 0.17, '#5c6361'], [1.2, 0.17, 1.48, 0.09, '#a4aaa6']] as const) details.panel(p(f0, r0, i + 1), p(f0, r0, i), p(f1, r1, i), p(f1, r1, i + 1), paint(c, 'metal'));
  }
  // A round platform carries it out over the water.
  drum(site, spot, 3.34, -1.5, MERLION.y, 56, CEMENT);
  mesh.prism(circle(spot[0], spot[1], 3.42, 40), 2.55, 2.85, paint('#8f8a80'));
}

/** Two metres tall, clad in broken plates, with blue eyes. */
function cub(site: Site): void {
  const { mesh, carved, carvedDetails } = site;
  const [x, z]: P = [129.3, 40.5];
  const turn = MERLION.turn + 0.1;
  const size = 0.225;
  const y = 3.55;
  drum(site, [x, z], 1.15, 2.9, 3.2, 36, CEMENT);
  drum(site, [x, z], 0.8, 3.2, y, 32, CEMENT);
  place(carved!, 'cub', [x, z], y - 0.01, turn, size, PLATES, MOSAIC);
  place(carvedDetails!, 'cub-mane', [x, z], y - 0.01, turn, size, PLATES, MOSAIC);
  place(carvedDetails!, 'cub-scales', [x, z], y - 0.01, turn, size, PLATES, MOSAIC);
  for (const s of [-1, 1]) {
    const [f, r] = [0.88 * size, s * 0.56 * size];
    ball(mesh, [x + Math.cos(turn) * f - Math.sin(turn) * r, y + 7.86 * size, z + Math.sin(turn) * f + Math.cos(turn) * r], [0.03, 0.026, 0.03], paint('#24407f'), turn, 8);
  }
}

/** The water's edge south of the jetty. */
const SHORE: [P, P] = [[155.7, 52.2], [152.3, 20.4]];

/** Granite steps on both sides of the statue run down into the bay. */
function steps({ mesh, details }: Site): void {
  const edge = new Face(mesh, SHORE[0], SHORE[1]);
  const middle = edge.length - Math.hypot(MERLION.x - SHORE[1][0], MERLION.z - SHORE[1][1]);
  for (const [from, to] of [[1, middle - 3.2], [middle + 3.2, edge.length - 3.4]] as const) {
    const count = 10;
    for (let i = 0; i < count; i++) {
      const top = 2.96 - i * 0.27;
      const p = i % 2 ? paint('#aaa498') : paint('#b4aea2');
      edge.block(from, to, top - 0.6, top, i * 0.42, (i + 1) * 0.42, p);
      // A darker strip marks each edge; the lowest treads are green with weed.
      edge.on(details).flat(from, to, top - 0.07, top - 0.005, (i + 1) * 0.42 + 0.008, paint(i > 6 ? '#5f6650' : '#6e6a62'));
    }
    for (const u of [from, to]) edge.block(u - 0.22, u + 0.22, -1.2, 3.12, 0, count * 0.42 + 0.3, GRANITE);
    // Bollards keep wheels off the steps.
    const n = Math.round((to - from) / 1.35);
    for (let i = 0; i <= n; i++) {
      const [x, z] = edge.spot(from + (i / n) * (to - from), -0.2);
      mesh.turned(x, z, [[0.15, 2.95], [0.15, 3.78], [0.12, 3.86], [0, 3.88]], 8, GRANITE);
    }
  }
}

function jetty({ mesh, details }: Site): void {
  const path: P[] = [[143.3, 16.7], [168.6, 7.7], [185.8, 23.3], [178, 31], [162.5, 17.3], [152.3, 20.4]];
  railing(details, path, 3.1, { post: STEEL, rail: STEEL, gap: 1.8 });
  for (let i = 0; i + 1 < path.length; i++) {
    // The outside is on the right of this path, so walk it backwards.
    const f = new Face(mesh, path[i + 1]!, path[i]!);
    f.block(0, f.length, 2.45, 3.1, 0, 0.3, paint('#a8a396'));
    const n = Math.max(1, Math.round(f.length / 3.6));
    for (let k = 0; k <= n; k++) {
      const [x, z] = f.spot((k / n) * f.length, 0.3);
      mesh.turned(x, z, [[0.24, -1.5], [0.24, 2.9], [0.2, 2.98], [0, 3]], 8, paint('#8b877c'));
    }
  }
}

/** Two open shelters by the water, with seats. */
function shelters({ mesh, details }: Site): void {
  for (const [a, b, deep] of [[[153.76, 65.6], [149.83, 77.28], 3.7], [[160.09, 69.36], [156.95, 78.25], 3.3]] as [P, P, number][]) {
    const f = new Face(mesh, b, a);
    for (const u of [0.5, f.length / 2, f.length - 0.5]) {
      for (const d of [-0.4, -deep + 0.4]) f.block(u - 0.07, u + 0.07, 3, 5.75, d - 0.07, d + 0.07, STEEL, true);
      f.block(u - 0.05, u + 0.05, 5.75, 5.95, -deep - 0.3, 0.3, STEEL);
    }
    // A thin roof that tips up towards the bay.
    const roof = (d: number): number => 5.98 + (d + deep) * 0.12;
    const c = (u: number, d: number, up: number): V3 => f.at(u, roof(d) + up, d);
    const [u0, u1, d0, d1] = [-0.7, f.length + 0.7, -deep - 0.8, 0.9];
    const skin = paint('#dcdedb', 'metal');
    mesh.panel(c(u0, d1, 0.12), c(u1, d1, 0.12), c(u1, d0, 0.12), c(u0, d0, 0.12), skin);
    mesh.panel(c(u0, d0, 0), c(u1, d0, 0), c(u1, d1, 0), c(u0, d1, 0), paint('#b8a98e'));
    mesh.panel(c(u0, d1, 0), c(u1, d1, 0), c(u1, d1, 0.12), c(u0, d1, 0.12), skin);
    mesh.panel(c(u1, d0, 0), c(u0, d0, 0), c(u0, d0, 0.12), c(u1, d0, 0.12), skin);
    mesh.panel(c(u0, d0, 0), c(u0, d1, 0), c(u0, d1, 0.12), c(u0, d0, 0.12), skin);
    mesh.panel(c(u1, d1, 0), c(u1, d0, 0), c(u1, d0, 0.12), c(u1, d1, 0.12), skin);
    f.block(1, f.length - 1, 3, 3.46, -deep / 2 - 0.3, -deep / 2 + 0.3, GRANITE, true);
    for (let u = 1; u < f.length - 1; u += 0.16) f.on(details).block(u, u + 0.11, 3.46, 3.5, -deep / 2 - 0.32, -deep / 2 + 0.32, TIMBER);
  }
}

/** A plaque on a sloping stone tells the story. */
function plaque({ mesh, details }: Site): void {
  const f = new Face(mesh, [146.4, 40.4], [146.6, 38.9]);
  f.block(0, 1.5, 3, 3.9, -0.4, 0, GRANITE, true);
  f.on(details).flat(0.12, 1.38, 3.3, 3.8, 0.012, paint('#6b5a3a', 'metal'));
  for (let i = 0; i < 6; i++) f.on(details).flat(0.22, 1.28 - (i % 3) * 0.16, 3.7 - i * 0.06, 3.72 - i * 0.06, 0.02, paint('#cbb889'));
}

function park(site: Site): void {
  statue(site);
  cub(site);
  steps(site);
  jetty(site);
  shelters(site);
  plaque(site);
}

export default {
  models: [{ name: 'Merlion Park', tile: MERLION.tile, build: park }],
  corrections: {
    c8db6b88: { hide: true, why: 'The Merlion, modelled by hand' },
    '7f946633': { hide: true, why: 'The Merlion cub, modelled by hand' },
    '069660fb': { hide: true, why: 'Shelter in Merlion Park, modelled by hand' },
    '67436c5b': { hide: true, why: 'Shelter in Merlion Park, modelled by hand' },
  },
} satisfies Landmark;
