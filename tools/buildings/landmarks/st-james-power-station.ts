/**
 * The brick power station of 1927 beside Sentosa Gateway, with its two white chimneys and
 * white top floor, now offices. Checked against photos from the north lawn and the drive to
 * the west. Guessed: the heights, the east side and the roofs.
 */
import type { Site } from '../generic.ts';
import type { V3 } from '../mesh.ts';
import { Face, band } from '../relief.ts';
import { inset, orient, strip, tidy, type P, type Ring } from '../shape.ts';
import { lowest, sides } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { paint } from './kit.ts';
import { slab } from './marina-kit.ts';

const TILE = '105_107';
const ID = 'a4d55bc7';
const BRICK = paint('#9a6a55', 'brick', 'floodlit');
const PALE = paint('#dcd9d0', 'plain', 'floodlit');
const PORCH = paint('#a5765c', 'brick');
const GLASS = paint('#4f7d7c', 'curtain', 'white', 12);
const NIGHT = paint('#33403f', 'curtain', 'white', 12);
const SLATE = paint('#454a4d', 'metal');
const FLAT = paint('#a9a8a2', 'roof');
/** Between the lower half beside the lawn and the taller old boiler house. */
const SPLIT = 171.5;

interface Style { floors: number[]; brick: number; top: number; bay: number; arch: boolean }

function wing(site: Site, ring: Ring, y: number, o: Style): void {
  const { mesh, details } = site;
  for (const { a, b, length } of sides(ring)) {
    const f = new Face(mesh, a, b);
    if (length < 3.2) {
      f.flat(0, length, y - 0.3, y + o.brick, 0, BRICK);
      f.flat(0, length, y + o.brick, y + o.top, 0, PALE);
      continue;
    }
    const bays = Math.max(1, Math.round(length / o.bay));
    // The ground floor is a plain brick base with square openings.
    f.storey(y - 0.3, y + o.floors[0]!, { bays, wide: o.bay * 0.5, low: y + 0.7, high: y + o.floors[0]! - 0.7, deep: 0.45, wall: BRICK, glass: NIGHT, panes: [3, 2] });
    o.floors.slice(0, -1).forEach((h, i) => {
      const last = i === o.floors.length - 2;
      const [low, high] = [y + h, y + o.floors[i + 1]!];
      f.storey(low, high, { bays, wide: o.bay * 0.52, low: low + 0.55, high: high - (last ? 0.5 : 0.15), deep: 0.35, wall: BRICK, glass: o.arch ? NIGHT : GLASS, panes: [3, 2], arch: o.arch && last });
      // White sills between the windows of one bay.
      for (let k = 0; k < bays; k++) {
        const m = ((k + 0.5) * length) / bays;
        const w = Math.min(o.bay * 0.27, (length / bays) * 0.43);
        f.block(m - w, m + w, low - 0.12, low + 0.55, -0.3, 0.1, PALE);
        if (o.arch && last) {
          const r = w + 0.05;
          const spring = high - 0.5 - w;
          const arc = Array.from({ length: 11 }, (_, q): V3 => { const t = (q / 10) * Math.PI; return f.at(m - Math.cos(t) * (r + 0.2), spring + Math.sin(t) * (r + 0.2), 0.06); });
          mesh.tube(arc, 0.24, 5, PALE);
        } else if (last) f.block(m - w - 0.15, m + w + 0.15, high - 0.5, high - 0.1, 0, 0.12, PALE);
      }
    });
    // The white top floor with its small windows.
    f.storey(y + o.brick, y + o.top - 1.4, { bays, wide: o.bay * 0.42, low: y + o.brick + 1.5, high: y + Math.min(o.brick + 3, o.top - 1.8), deep: 0.25, wall: PALE, glass: GLASS, panes: [2, 1] });
    f.flat(0, length, y + o.top - 1.4, y + o.top, 0, PALE);
    for (let k = 0; k <= bays; k++) {
      const u = Math.min(length - 0.35, Math.max(0.35, (k * length) / bays));
      details.quad(f.at(u - 0.3, y + o.brick + 0.8, 0.03), f.at(u + 0.3, y + o.brick + 0.8, 0.03), f.at(u + 0.3, y + o.brick + 1.1, 0.03), f.at(u - 0.3, y + o.brick + 1.1, 0.03), paint('#bdb9ae'));
    }
  }
  band(mesh, ring, y + o.brick - 0.1, y + o.brick + 0.6, 0.55, PALE);
  band(mesh, ring, y + o.top - 1.5, y + o.top - 1.15, 0.35, PALE);
  band(mesh, ring, y + o.floors[0]! - 0.15, y + o.floors[0]! + 0.2, 0.12, PALE);
  mesh.floor(ring, y + o.top - 0.9, FLAT);
  const inner = inset(ring, 0.4);
  inner.forEach((p, i) => mesh.wall(inner[(i + 1) % inner.length]!, p, y + o.top - 0.9, y + o.top, PALE));
  ring.forEach((p, i) => {
    const j = (i + 1) % ring.length;
    const h = y + o.top;
    mesh.quad([p[0], h, p[1]], [ring[j]![0], h, ring[j]![1]], [inner[j]![0], h, inner[j]![1]], [inner[i]![0], h, inner[i]![1]], PALE);
  });
}

function station(site: Site): void {
  const { mesh, details } = site;
  const ring = tidy(site.city.outline(TILE, ID, 2), 0.6);
  const y = lowest(site, ring);
  const north = orient(tidy(strip(ring, 0.085, 0.996, -1e4, SPLIT + 12), 0.4));
  const south = orient(tidy(strip(ring, 0.085, 0.996, SPLIT + 12, 1e4), 0.4));
  wing(site, north, y, { floors: [4.2, 8, 12.4], brick: 12.4, top: 17.6, bay: 5.2, arch: false });
  wing(site, south, y, { floors: [4.4, 8.6, 12.8, 17.2], brick: 17.4, top: 22, bay: 4.6, arch: true });

  // Stepped blocks at the corners of the taller half.
  const [t, n]: [P, P] = [[0.996, -0.085], [0.085, 0.996]];
  for (const [x, z, long, deep] of [[153, 201, 14, 14], [203, 198, 12, 13], [178, 204, 13, 9]] as const) {
    mesh.box(x, z, t[0], t[1], long, deep, y + 21, y + 24.6, PALE, FLAT);
    mesh.box(x, z, t[0], t[1], long + 0.7, deep + 0.7, y + 23.7, y + 24.1, PALE, PALE, true);
    mesh.box(x, z, t[0], t[1], long - 2.4, deep - 2.4, y + 24.6, y + 26, PALE, FLAT);
  }
  // Long low roofs of dark slate, and the lanterns over the old halls.
  for (const [x, z, long, deep, h] of [[170, 152, 46, 18, 16.7], [178, 189, 44, 11, 21.1]] as const) {
    const at = (u: number, v: number, up: number): V3 => [x + t[0] * u + n[0] * v, y + h + up, z + t[1] * u + n[1] * v];
    const [L, D] = [long / 2, deep / 2];
    mesh.panel(at(-L, D, 0), at(L, D, 0), at(L - 5, 0, 3.4), at(-L + 5, 0, 3.4), SLATE);
    mesh.panel(at(L, -D, 0), at(-L, -D, 0), at(-L + 5, 0, 3.4), at(L - 5, 0, 3.4), SLATE);
    for (const k of [-1, 1]) {
      const c = [at(k * L, k * D, 0), at(k * L, -k * D, 0), at(k * (L - 5), 0, 3.4)];
      const i = mesh.vertex(c[0]!, [0, 0], SLATE);
      mesh.vertex(c[1]!, [1, 0], SLATE);
      mesh.vertex(c[2]!, [0.5, 1], SLATE);
      mesh.triangle(i, i + 1, i + 2);
    }
  }

  for (const [x, z] of [[143.2, 178.8], [207.2, 174]] as const) {
    mesh.turned(x, z, [[2.15, y - 0.3], [2.1, y + 6], [1.85, y + 35.4], [2.15, y + 35.6], [2.15, y + 36.4], [1.5, y + 36.4], [1.5, y + 35]], 20, PALE);
    for (let h = 4; h < 35; h += 4.4) details.turned(x, z, [[2.14 - h * 0.0085, y + h], [2.16 - h * 0.0085, y + h + 0.12], [2.1 - h * 0.0085, y + h + 0.16]], 20, paint('#b9b6ae'));
    // The ladder up its side.
    for (const s of [-0.22, 0.22]) details.tube([[x + s, y + 3, z + 2.35], [x + s, y + 35, z + 2.12]], 0.035, 4, SLATE);
    for (let h = 3.2; h < 35; h += 0.45) details.box(x, z + 2.33 - h * 0.006, 1, 0, 0.44, 0.03, y + h, y + h + 0.03, SLATE);
  }
}

/** The long brick porch over the drive on the west side. */
function porch(site: Site): void {
  const { mesh } = site;
  const y = lowest(site, [[126, 150], [128, 208]]);
  const line = sides([[123.6, 144], [131.4, 209]])[0]!;
  const gap = 5.2;
  const n = Math.round(line.length / gap);
  // Seen from the west, so the line runs the other way.
  const west = sides([line.b, line.a])[0]!;
  slab(mesh, west, 0, west.length, y + 4, y + 5, -6.6, 0, PORCH, FLAT);
  slab(mesh, west, 0, west.length, y + 3.5, y + 4, -6.2, -0.4, PALE);
  for (let i = 0; i <= n; i++) {
    const u = (west.length * i) / n;
    for (const d of [-6.2, -0.45]) slab(mesh, west, u - 0.45, u + 0.45, y - 0.2, y + 4, d - 0.4, d + 0.4, PORCH);
  }
}

export default {
  models: [
    { name: 'St James Power Station', tile: TILE, build: station },
    { name: 'The porch of St James Power Station', tile: TILE, build: porch },
  ],
  corrections: {
    [ID]: { hide: true, why: 'Modelled by hand in st-james-power-station.ts' },
    '70979e59': { hide: true, why: 'The brick porch over the drive, modelled in st-james-power-station.ts' },
    '2e5aa0c3': { height: 4, why: 'Low plant room beside the chimney' },
    db78dda6: { height: 4, why: 'Low plant room beside the chimney' },
    cabe12cd: { height: 3.2, why: 'Guard house' },
    c1a293cd: { height: 8, why: 'Low brick building behind the power station' },
    '2a332029': { height: 8, why: 'Low brick building behind the power station' },
    cf5b1bd5: { height: 4, why: 'Low plant room' },
    '24f31508': { height: 4, why: 'Low shed' },
  },
} satisfies Landmark;
