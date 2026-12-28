/**
 * Air-raid shelters of the old naval base at Sembawang: a concrete one under a banyan in the small wood inside
 * Gibraltar Crescent, a long grass mound at Malta Crescent, and two low mounds beside King's Avenue.
 *
 * Known, from written descriptions only: that shelters stand at these three places, that the first is square and
 * partly covered by a banyan's roots with its door sealed and a locked shaft beside it, and that the others are
 * mounds with vents. Guessed, because no photo that we may use shows them: sizes, exact spots, which way they face, colours.
 * Shelters beside homes elsewhere in the estate are left out on purpose. The banyan's crown and the
 * tree-free spots are in data/trees (placed and clearings, sembawang.json).
 */
import type { Site } from '../generic.ts';
import type { V3 } from '../mesh.ts';
import { Face } from '../relief.ts';
import type { P } from '../shape.ts';
import type { Landmark } from './index.ts';
import { ball, groundAt, paint } from './kit.ts';
import { Turned, inTile } from './sembawang-kit.ts';

const OLD = paint('#b7b4a6');
const DAMP = paint('#85877a');
const MOSS = paint('#5c6a3a');
const BLOCKS = paint('#a39f94', 'brick');
const STEEL = paint('#5c665f', 'metal');
const GRILLE = paint('#59625d', 'louvred');
const BARK = paint('#5f5145');
const PALE = paint('#776a5b');
const TURF = paint('#61722f');

/** A steady number from 0 to 1, so a rebuild gives the same roots. */
const chance = (n: number): number => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

/** A turned frame from an SVY21 spot and a direction, east then north. `o` counts to the right of it. */
const frame = (tile: string, at: P, [e, n]: P): Turned => { const long = Math.hypot(e, n); return new Turned(inTile(tile)(at), [e / long, -n / long]); };

/** A shaft that let air in: a small concrete box with a grille on each side and a lid. */
function vent(site: Site, [x, z]: P, [ux, uz]: P, y: number, wide = 0.8, high = 1.05): void {
  const { mesh, blockers } = site;
  mesh.box(x, z, ux, uz, wide, wide, y - 0.6, y + high, OLD);
  mesh.box(x, z, ux, uz, wide + 0.06, wide * 0.62, y + high * 0.42, y + high * 0.82, GRILLE);
  mesh.box(x, z, ux, uz, wide * 0.62, wide + 0.06, y + high * 0.42, y + high * 0.82, GRILLE);
  mesh.box(x, z, ux, uz, wide + 0.24, wide + 0.24, y + high, y + high + 0.12, DAMP, MOSS, true);
  blockers.circles.push([x, z, wide * 0.6, y - 1, y + high]);
}

/** A doorway in a concrete wall that was closed for good: set back, filled with blocks, with a steel plate over it. */
function sealed(f: Face, m: number, y: number, wide = 1.1, high = 2): void {
  f.storey(y, y + high + 0.3, { from: m - wide / 2 - 0.35, to: m + wide / 2 + 0.35, bays: 1, wide, low: y + 0.02, high: y + high, deep: 0.35, wall: OLD, glass: BLOCKS, panes: [2, 4], out: 0.42 });
  f.block(m - wide * 0.4, m + wide * 0.4, y + 0.3, y + high - 0.25, 0.08, 0.14, STEEL);
  f.block(m - wide / 2 - 0.5, m + wide / 2 + 0.5, y + high + 0.3, y + high + 0.48, 0, 0.75, DAMP);
  for (const s of [-1, 1]) f.block(m + s * (wide / 2 + 0.18) - 0.18, m + s * (wide / 2 + 0.18) + 0.18, y - 0.3, y + high + 0.3, 0, 0.42, OLD);
}

function banyan(site: Site): void {
  const { mesh, details, blockers } = site;
  const tile = '110_190';
  // The front looks down the path, a little west of south.
  const t = frame(tile, [28160, 48868], [-4, -11]);
  const y = groundAt(site, ...t.at);
  const [half, high] = [2.75, 2.6];
  const top = y + high;
  const corners: P[] = [[half, -half], [half, half], [-half, half], [-half, -half]];
  const faces = corners.map((c, i) => t.face(mesh, corners[(i + 1) % 4]!, c)).map((f, i) => {
    // Turned so that each looks away from the middle.
    const m = f.spot(f.length / 2);
    return (m[0] - t.at[0]) * f.nx + (m[1] - t.at[1]) * f.nz > 0 ? f : t.face(mesh, corners[i]!, corners[(i + 1) % 4]!);
  });
  faces.forEach((f, i) => {
    f.flat(0, f.length, y + 0.55, top, 0, OLD);
    f.flat(0, f.length, y - 0.4, y + 0.55, 0.015, DAMP);
    // Moss runs down from the roof in uneven tongues.
    for (let k = 0; k < 14; k++) {
      const u = (k + 0.1) * (f.length / 14);
      const [w, low] = [0.2 + chance(i * 9 + k) * 0.2, top - 0.2 - chance(i * 17 + k) * 1.3];
      mesh.panel(f.at(u + w * 0.45, low, 0.01), f.at(u + w * 0.6, low, 0.01), f.at(u + w, top, 0.01), f.at(u, top, 0.01), MOSS);
    }
  });
  const roof = [t.p(-half - 0.18, half + 0.18), t.p(half + 0.18, half + 0.18), t.p(half + 0.18, -half - 0.18), t.p(-half - 0.18, -half - 0.18)];
  mesh.walls(roof, top, top + 0.24, DAMP);
  mesh.floor(roof, top + 0.24, MOSS);
  mesh.floor(roof, top, DAMP, [], true);
  sealed(faces[0]!, half, y);
  blockers.rings.push({ points: roof, bottom: y - 1, top: top + 0.24 });

  // The trunk stands on the roof, made of stems grown together, and its roots run over the edges into the ground.
  const at = (d: number, o: number, h: number): V3 => t.up(d, o, y + h);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    mesh.tube([at(-0.9 + c * 1.05, 0.5 + s * 1.05, 2.7), at(-0.9 + c * 0.5, 0.5 + s * 0.5, 3.7), at(-0.9 + c * 0.36, 0.5 + s * 0.36, 5), at(-0.9 + c * 0.24, 0.5 + s * 0.24, 6.6)], (k) => 0.36 - k * 0.2, 7, i % 2 ? BARK : PALE);
  }
  for (let i = 0; i < 38; i++) {
    const a = (i / 38) * Math.PI * 2 + chance(i) * 0.2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const reach = (half + 0.26) / Math.max(Math.abs(c), Math.abs(s));
    // Keep the doorway clear of roots.
    if (c > 0.55 && Math.abs(s * reach) < 1.15) continue;
    const sway = (k: number): number => (chance(i * 7 + k) - 0.5) * 0.7;
    const out = (r: number, side: number, h: number): V3 => at(c * r - s * side, s * r + c * side, h);
    const thick = 0.05 + chance(i * 3) * 0.12;
    const path = [at(-0.9 + c * 0.9, 0.5 + s * 0.9, 2.95), out(reach * 0.7, sway(1), 2.88), out(reach, sway(2), 2.84), out(reach + 0.02, sway(3), 1.9), out(reach + 0.05, sway(4), 0.9), out(reach + 0.4, sway(5), 0.08), out(reach + 1.3 + chance(i) * 1.2, sway(6) * 2, -0.12)];
    (thick > 0.12 ? mesh : details).tube(path, (k) => thick * (1.1 - k * 0.45), 6, i % 3 ? BARK : PALE);
    if (i % 2) details.tube([out(reach, sway(2), 2.84), out(reach + 0.03, sway(2) + 0.35, 1.7), out(reach + 0.06, sway(4) + 0.5, 0.7), out(reach + 0.5, sway(5) + 0.7, -0.05)], thick * 0.45, 5, PALE);
  }
  // Thin roots that hang from the branches.
  for (let i = 0; i < 34; i++) {
    const [a, r] = [chance(i * 5 + 1) * Math.PI * 2, 1 + chance(i * 5 + 2) * 2.6];
    const [d, o] = [-0.9 + Math.cos(a) * r, 0.5 + Math.sin(a) * r];
    if (d > half && Math.abs(o) < 1.3) continue;
    const low = 3 + chance(i * 5 + 3) * 1.6;
    details.tube([at(d, o, 9.4), at(d + 0.06, o - 0.05, (low + 9.4) / 2), at(d, o + 0.05, low)], 0.018, 3, PALE);
  }
  vent(site, t.p(5.6, 3.2), t.u, y);
}

/** A bank of grass with rounded ends over a buried shelter. `long` and `wide` are at the ground. */
function mound(site: Site, t: Turned, long: number, wide: number, high: number): void {
  const { mesh, blockers } = site;
  const y = groundAt(site, ...t.at);
  const sides = 40;
  const outline = (k: number, i: number): P => {
    const a = (i / sides) * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const r = Math.pow(Math.abs(c) ** 3 + Math.abs(s) ** 3, -1 / 3) * (1 + 0.03 * Math.sin(a * 5 + long));
    // Slopes are as steep at the ends as at the sides.
    return t.p(c * r * (long / 2 - (1 - k) * (wide / 2)), -s * r * (wide / 2) * k);
  };
  const levels: P[] = [[1.04, -0.12], [0.93, 0.13], [0.78, 0.42], [0.6, 0.72], [0.42, 0.91], [0.2, 0.99], [0, 1]];
  mesh.sheet(levels.map(([k, h]) => Array.from({ length: sides + 1 }, (_, i): V3 => { const [x, z] = outline(k, i % sides); return [x, y + h * high, z]; })), TURF, [Math.round(long / 2), 2]);
  blockers.rings.push({ points: Array.from({ length: 16 }, (_, i) => outline(0.92, (i * sides) / 16)), bottom: y - 1, top: y + high * 0.8 });
}

/** The way in at one end or side: two concrete cheeks that hold the bank back, a slab, and a closed door. */
function portal(site: Site, t: Turned, [d, o]: P, [pd, po]: P, y: number, high = 1.75): void {
  const { mesh, blockers } = site;
  // p points out of the bank, in the frame of the mound.
  const p = new Turned(t.p(d, o), [t.u[0] * pd + t.v[0] * po, t.u[1] * pd + t.v[1] * po]);
  for (const s of [-1, 1]) {
    mesh.box(...p.p(-0.9, s * 0.95), ...p.u, 2.6, 0.22, y - 0.3, y + high * 0.72, OLD);
    mesh.box(...p.p(-0.9, s * 0.95), ...p.u, 2.64, 0.3, y + high * 0.72, y + high * 0.72 + 0.08, DAMP, MOSS);
  }
  mesh.box(...p.p(-1.25, 0), ...p.u, 1.9, 2.3, y + high, y + high + 0.2, OLD, MOSS, true);
  const back = p.face(mesh, [-0.95, 0.95], [-0.95, -0.95]);
  const f = back.nx * p.u[0] + back.nz * p.u[1] > 0 ? back : p.face(mesh, [-0.95, -0.95], [-0.95, 0.95]);
  f.flat(0, f.length, y - 0.2, y + high, 0, DAMP);
  f.block(0.42, f.length - 0.42, y - 0.1, y + high - 0.2, 0, 0.05, STEEL);
  for (const h of [0.35, 0.8, 1.25]) f.block(0.42, f.length - 0.42, y + h, y + h + 0.06, 0.05, 0.09, DAMP);
  mesh.box(...p.p(-0.1, 0), ...p.u, 1.7, 1.7, y - 0.3, y + 0.04, DAMP);
  const ring = [p.p(-1.5, 1.06), p.p(0.4, 1.06), p.p(0.4, -1.06), p.p(-1.5, -1.06)];
  blockers.rings.push({ points: ring, bottom: y - 1, top: y + high });
}

function malta(site: Site): void {
  const t = frame('110_191', [28212, 48973], [0.912, -0.41]);
  const y = groundAt(site, ...t.at);
  mound(site, t, 22, 7, 1.75);
  portal(site, t, [11.1, 0], [1, 0], y);
  portal(site, t, [-5, 3.5], [0, 1], y);
  portal(site, t, [4.5, 3.5], [0, 1], y);
  for (const d of [-6.5, -0.4, 6]) vent(site, t.p(d, -0.2), t.u, y + 1.7, 0.6, 0.65);
}

function avenue(site: Site): void {
  for (const at of [[27966, 48846], [27978, 48829]] as P[]) {
    const t = frame('109_190', at, [0.77, -0.64]);
    const y = groundAt(site, ...t.at);
    mound(site, t, 9, 4.6, 0.95);
    for (const d of [-2, 2]) vent(site, t.p(d, 0), t.u, y + 0.88, 0.6, 0.6);
    // A concrete kerb and a hatch over the way down, closed.
    const [x, z] = t.p(4.9, 0);
    site.mesh.box(x, z, ...t.u, 1.5, 1.3, y - 0.3, y + 0.32, OLD);
    site.mesh.box(x, z, ...t.u, 1.2, 1, y + 0.32, y + 0.38, STEEL);
    site.blockers.circles.push([x, z, 0.8, y - 1, y + 0.35]);
    ball(site.mesh, [...t.p(-4.6, 1.2)].flatMap((v, i) => (i ? [y - 0.05, v] : [v])) as V3, [0.35, 0.25, 0.3], DAMP, 1, 8);
  }
}

export default {
  models: [
    { name: 'Shelter under the banyan, Gibraltar Crescent', tile: '110_190', build: banyan },
    { name: 'Shelter mound, Malta Crescent', tile: '110_191', build: malta },
    { name: "Shelter mounds, King's Avenue", tile: '109_190', build: avenue },
  ],
} satisfies Landmark;
