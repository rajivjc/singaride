/**
 * Clifford Pier (1933): a stepped street front with a half-round fanlight under a
 * long canopy, then a white hall of arches with a red tiled roof running out over
 * the bay. Follows the mapped hall and photos on Wikimedia Commons.
 */
import type { Site } from '../generic.ts';
import type { V3 } from '../mesh.ts';
import { Face } from '../relief.ts';
import type { P } from '../shape.ts';
import type { Landmark } from './index.ts';
import { groundAt, mix, paint } from './kit.ts';

const WALL = paint('#dcd8cc');
const TRIM = paint('#e6e2d7');
const SHADE = paint('#a9a498');
const TILES = paint('#b4583f', 'tiles');
const GLASS = paint('#4f6267', 'curtain', 'white', 5);
const BLUE = paint('#4d86a5');
const RAIL = paint('#c9cdcc');

// Corners of the hall: street end north and south, bay end south and north.
const NW: P = [7.3, 88];
const SW: P = [6.3, 108.4];
const SE: P = [72.8, 111.6];
const NE: P = [73.8, 91.2];
const EAVES = 5;
const RIDGE = 9.3;

function hall({ mesh, details }: Site, y: number): void {
  for (const [a, b] of [[SW, SE], [NE, NW]] as const) {
    const f = new Face(mesh, a, b);
    const bays = 13;
    f.storey(y, y + EAVES, { bays, wide: 3.9, low: y + 0.12, high: y + 4, deep: 0.55, wall: WALL, glass: GLASS, panes: [4, 3], arch: true });
    const bay = f.length / bays;
    for (let i = 0; i <= bays; i++) {
      // Buttresses, each with a lamp.
      const u = Math.min(f.length - 0.35, Math.max(0.35, i * bay));
      f.block(u - 0.32, u + 0.32, y, y + 4.3, 0, 0.42, TRIM);
      f.block(u - 0.42, u + 0.42, y + 4.3, y + 4.5, 0, 0.55, TRIM);
      const lamp = f.on(details);
      lamp.block(u - 0.09, u + 0.09, y + 3.1, y + 3.5, 0.42, 0.62, paint('#d9c48e'));
    }
    for (let i = 0; i < bays; i++) {
      const g = f.on(details);
      const c = (i + 0.5) * bay;
      // Glazing bars: a cross and a spray in the arch.
      g.flat(c - 0.04, c + 0.04, y + 0.12, y + 4, -0.5, TRIM);
      g.flat(c - 1.9, c + 1.9, y + 2.05, y + 2.15, -0.5, TRIM);
    }
    f.block(-0.4, f.length + 0.4, y + EAVES - 0.35, y + EAVES, 0, 0.7, TRIM);
  }
  // Roof, with a raised lantern along the ridge.
  const over = 0.9;
  const north = new Face(mesh, NE, NW);
  const south = new Face(mesh, SW, SE);
  const long = south.length + 1;
  const wide = Math.hypot(SW[0] - NW[0], SW[1] - NW[1]);
  const top = (f: Face, u: number, up: number): V3 => f.at(u, y + up, -wide / 2);
  for (const f of [north, south]) {
    const [s, e] = f === south ? [-0.2, long] : [-1, long - 0.8];
    mesh.quad(f.at(s, y + EAVES - 0.1, over), f.at(e, y + EAVES - 0.1, over), top(f, e, RIDGE), top(f, s, RIDGE), TILES, [0, 0, long / 4, 3]);
    mesh.panel(top(f, s, RIDGE - 0.05), top(f, e, RIDGE - 0.05), f.at(e, y + EAVES - 0.15, over), f.at(s, y + EAVES - 0.15, over), TRIM);
    f.flat(s, e, y + EAVES - 0.32, y + EAVES - 0.1, over, SHADE);
    mesh.panel(f.at(s, y + EAVES - 0.32, 0), f.at(e, y + EAVES - 0.32, 0), f.at(e, y + EAVES - 0.32, over), f.at(s, y + EAVES - 0.32, over), TRIM);
    const g = f.on(details);
    for (let u = 0.5; u < f.length; u += 0.9) g.block(u - 0.05, u + 0.05, y + EAVES - 0.5, y + EAVES - 0.33, 0, over - 0.05, SHADE);
  }
  const ridge = [mix(NW[0], SW[0], 0.5), mix(NW[1], SW[1], 0.5)] as const;
  const far = [mix(NE[0], SE[0], 0.5), mix(NE[1], SE[1], 0.5)] as const;
  mesh.tube([[ridge[0], y + RIDGE, ridge[1]], [far[0], y + RIDGE, far[1]]], 0.17, 6, paint('#9c4a35'));
  bayEnd({ mesh, details } as Site, y);
}

/** The end over the water: three arches under a gable with a blue half-round window. */
function bayEnd({ mesh }: Site, y: number): void {
  const f = new Face(mesh, SE, NE);
  const w = f.length;
  f.storey(y, y + EAVES, { bays: 3, wide: 5, low: y + 0.12, high: y + 4.3, deep: 0.5, wall: TRIM, glass: GLASS, panes: [5, 3], arch: true });
  const slope = (u: number): number => mix(EAVES - 0.1, RIDGE - 0.05, 1 - Math.abs(u - w / 2) / (w / 2));
  mesh.panel(f.at(0, y + EAVES), f.at(w / 2, y + EAVES), f.at(w / 2, y + slope(w / 2)), f.at(0, y + slope(0)), TRIM);
  mesh.panel(f.at(w / 2, y + EAVES), f.at(w, y + EAVES), f.at(w, y + slope(w)), f.at(w / 2, y + slope(w / 2)), TRIM);
  fan(f, w / 2, y + 5.3, 4.2, 1.9, 0.08);
  for (const [a, b] of [[0, w / 2], [w / 2, w]] as const) {
    for (const d of [0.35]) {
      mesh.panel(f.at(a, y + slope(a) - 0.3, d), f.at(b, y + slope(b) - 0.3, d), f.at(b, y + slope(b) + 0.1, d), f.at(a, y + slope(a) + 0.1, d), TRIM);
      mesh.panel(f.at(a, y + slope(a) + 0.1, d), f.at(b, y + slope(b) + 0.1, d), f.at(b, y + slope(b) + 0.1, -0.2), f.at(a, y + slope(a) + 0.1, -0.2), TILES);
      mesh.panel(f.at(a, y + slope(a) - 0.3, 0), f.at(b, y + slope(b) - 0.3, 0), f.at(b, y + slope(b) - 0.3, d), f.at(a, y + slope(a) - 0.3, d), TRIM);
    }
  }
  // The railing round the deck belongs to the promenade (tools/promenade).
}

/** Half-round window with bars that spread like a fan. */
function fan(f: Face, c: number, y: number, half: number, high: number, out: number): void {
  const n = 12;
  const p = (k: number, r: number, o: number): V3 => {
    const a = Math.PI * (1 - k / n);
    return f.at(c + Math.cos(a) * half * r, y + Math.sin(a) * high * r, o);
  };
  for (let k = 0; k < n; k++) {
    const middle = f.at(c, y, out);
    f.mesh.panel(middle, p(k + 1, 1, out), p(k, 1, out), middle, BLUE);
    f.mesh.panel(p(k, 0.96, out + 0.12), p(k + 1, 0.96, out + 0.12), p(k + 1, 1.08, out + 0.12), p(k, 1.08, out + 0.12), TRIM);
    f.mesh.panel(p(k, 0.4, out + 0.04), p(k + 1, 0.4, out + 0.04), p(k + 1, 0.46, out + 0.04), p(k, 0.46, out + 0.04), TRIM);
  }
  for (let k = 1; k < n; k++) f.mesh.panel(p(k + 0.07, 0.1, out + 0.05), p(k + 0.07, 1, out + 0.05), p(k - 0.07, 1, out + 0.05), p(k - 0.07, 0.1, out + 0.05), TRIM);
}

/** The street front climbs in steps to a fluted fan in the middle. */
function front({ mesh, details }: Site, y: number): void {
  const run = new Face(mesh, NW, SW);
  const f = new Face(mesh, run.spot(-1.4), run.spot(run.length + 1.4));
  const c = f.length / 2;
  const heights: P[] = [[1.1, 10.4], [1.9, 10.1], [2.7, 9.7], [3.5, 9.2], [4.3, 8.7], [5.4, 8.3], [9.2, 7.9], [10.2, 7.3], [11, 6.8], [c, 6.2]];
  const door = 5.6;
  const lintel = 4.4;
  let from = 0;
  for (const [to, top] of heights) {
    for (const s of [-1, 1]) {
      const [u0, u1] = s > 0 ? [c + from, c + to] : [c - to, c - from];
      const low = to <= door ? lintel : 0;
      if (from < door && to > door) {
        const [w0, w1] = s > 0 ? [c + door, c + to] : [c - to, c - door];
        const [d0, d1] = s > 0 ? [c + from, c + door] : [c - door, c - from];
        f.block(w0, w1, y, y + top, -4.4, 0, WALL, true);
        f.block(d0, d1, y + lintel, y + top, -4.4, 0, WALL, true);
      } else f.block(u0, u1, y + low, y + top, -4.4, 0, WALL, true);
      // Flutes on the fan, courses of stone beside it.
      const g = f.on(details);
      if (to <= 4.3) g.block(s > 0 ? u1 - 0.16 : u0, s > 0 ? u1 : u0 + 0.16, y + 6.6, y + top + 0.12, 0, 0.16, TRIM);
      else for (let h = 0.62; h < top - 0.2; h += 0.62) if (h > 4.8 || to > door) g.flat(Math.max(u0, h < 4.8 && s > 0 ? c + door : u0), Math.min(u1, h < 4.8 && s < 0 ? c - door : u1), y + h, y + h + 0.05, 0.012, SHADE);
      f.block(u0, u1, y + top, y + top + 0.14, -0.6, 0.1, TRIM);
    }
    from = to;
  }
  // Doors well back in the shade.
  f.glass(c - door, c + door, y, y + lintel, -2, GLASS, [8, 3]);
  for (let i = -3; i <= 3; i++) f.block(c + i * 1.75 - 0.08, c + i * 1.75 + 0.08, y, y + lintel, -2, -1.8, TRIM);
  fan(f, c, y + 5.15, 4.4, 1.5, 0.03);
  // A canopy over the pavement hangs from rods.
  const canopy = 7;
  f.block(c - 9.6, c + 9.6, y + 4.55, y + 5.05, 0, canopy, SHADE);
  f.block(c - 9.8, c + 9.8, y + 4.95, y + 5.12, 0, canopy + 0.2, TRIM);
  const g = f.on(details);
  for (let u = c - 9.4; u < c + 9.4; u += 0.45) g.flat(u, u + 0.1, y + 4.6, y + 4.92, canopy + 0.02, TRIM);
  for (const u of [-8, -5.8, 5.8, 8]) mesh.tube([f.at(c + u, y + 7, 0), f.at(c + u, y + 5.1, canopy * 0.7)], 0.05, 5, RAIL);
  // Shield and flagpole.
  g.block(c - 0.42, c + 0.42, y + 8.7, y + 9.7, 0, 0.14, paint('#c3bba7'));
  const [px, pz] = f.spot(c, -1);
  mesh.turned(px, pz, [[0.09, y + 10.4], [0.05, y + 16.5], [0.1, y + 16.6], [0, y + 16.75]], 8, TRIM);
}

function cliffordPier(site: Site): void {
  const y = groundAt(site, 40, 100);
  hall(site, y);
  front(site, y);
}

export default {
  models: [{ name: 'Clifford Pier', tile: '118_115', build: cliffordPier }],
  corrections: { '7fcea1a9': { hide: true, why: 'Clifford Pier, modelled by hand' } },
} satisfies Landmark;
