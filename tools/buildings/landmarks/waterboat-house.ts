/**
 * The Fullerton Waterboat House (1941): it once sold fresh water to ships. Pale
 * stone with round corners, ledges over long low windows, a sweeping balcony and
 * a curved glass wing by the river. Follows the map and photos on Wikimedia Commons.
 */
import type { Site } from '../generic.ts';
import { Face, band, railing } from '../relief.ts';
import { inset, orient, type P, type Ring } from '../shape.ts';
import type { Landmark } from './index.ts';
import { groundAt, paint } from './kit.ts';

const STONE = paint('#c9c6bb');
const TRIM = paint('#d6d3c8');
const JOINT = paint('#aeaba0');
const GLASS = paint('#46545a', 'curtain', 'white', 11);
const CLEAR = paint('#6f929c', 'curtain', 'white', 26);
const RAIL = paint('#d9dbd8');
const RING = orient([[36.6, 20.2], [42.6, 20.3], [42.9, 24.9], [45.9, 24.5], [47.7, 23.8], [50.2, 21.1], [52.1, 18.6], [54.9, 18.6], [56.5, 14.4], [56.2, 8.4], [55.6, 4.3], [53, 0.4], [49.5, -3.2], [44.9, -5.5], [44.8, -2.6], [42.2, -2.6], [42.2, -6.5], [34.2, -6.1], [27.2, 2.4], [30.7, 5.8], [33.5, 9.6], [35.8, 15.6]]);

/** Cuts sharp corners into short pieces of curve. */
function rounded(ring: Ring, passes: number): Ring {
  let out = ring;
  for (let k = 0; k < passes; k++) {
    out = out.flatMap((a, i): P[] => {
      const b = out[(i + 1) % out.length]!;
      return [[a[0] * 0.78 + b[0] * 0.22, a[1] * 0.78 + b[1] * 0.22], [a[0] * 0.22 + b[0] * 0.78, a[1] * 0.22 + b[1] * 0.78]];
    });
  }
  return out;
}

/** The river side is glass from the ground to the roof; the rest is stone. */
const river = (f: Face): boolean => f.spot(f.length / 2)[0] > 48 && f.spot(f.length / 2)[1] < 17;

function waterboat({ mesh, details, ...rest }: Site): void {
  const y = groundAt({ mesh, details, ...rest } as Site, 42, 12);
  const ring = rounded(RING, 1);
  const floors = [0, 3.7, 7.1, 10];
  const roof = 11;
  ring.forEach((a, i) => {
    const f = new Face(mesh, a, ring[(i + 1) % ring.length]!);
    const w = f.length;
    const g = f.on(details);
    if (river(f)) {
      f.glass(0, w, y, y + 8.2, 0.35, CLEAR, [Math.max(1, Math.round(w / 1.5)), 5]);
      const n = Math.max(1, Math.round(w / 1.5));
      for (let k = 0; k < n; k++) g.block((k / n) * w - 0.03, (k / n) * w + 0.03, y, y + 8.2, 0.35, 0.5, RAIL);
      for (const h of [1.7, 3.6, 5.2, 6.8]) g.block(0, w, y + h - 0.03, y + h + 0.03, 0.35, 0.42, RAIL);
      f.flat(0, w, y + 8.2, y + roof, -1.4, STONE);
      mesh.panel(f.at(0, y + 8.2, 0.35), f.at(w, y + 8.2, 0.35), f.at(w, y + 8.2, -1.5), f.at(0, y + 8.2, -1.5), TRIM);
      return;
    }
    for (let k = 0; k < 3; k++) {
      const [low, high] = [y + floors[k]!, y + floors[k + 1]!];
      // Low, long windows under a ledge that runs right round.
      const bays = Math.round(w / 3.4);
      if (bays < 1) f.flat(0, w, low, high, 0, STONE);
      else f.storey(low, high, { bays, wide: 2.5, low: low + 1.25, high: low + 2.55, deep: 0.28, wall: STONE, glass: GLASS, panes: [4, 1] });
      for (let c = 0; c < bays; c++) {
        const u = ((c + 0.5) * w) / bays;
        g.block(u - 1.4, u + 1.4, low + 1.15, low + 1.25, 0, 0.14, TRIM);
        for (const s of [-0.62, 0, 0.62]) g.flat(u + s - 0.05, u + s + 0.05, low + 1.25, low + 2.55, -0.2, TRIM);
      }
      for (let h = 0.62; h < high - low - 0.1; h += 0.62) if (h < 1.1 || h > 2.6) g.flat(0, w, low + h, low + h + 0.03, 0.01, JOINT);
    }
    f.flat(0, w, y + floors[3]!, y + roof, 0, STONE);
  });
  for (const h of [2.75, 6.45, 9.85]) {
    const open: P[][] = [[]];
    ring.forEach((a, i) => {
      const f = new Face(mesh, a, ring[(i + 1) % ring.length]!);
      if (river(f)) open.push([]);
      else f.block(-0.12, f.length + 0.12, y + h, y + h + 0.2, 0, 0.5, TRIM);
    });
  }
  band(mesh, ring, y + roof - 0.1, y + roof + 0.08, 0.15, TRIM);
  mesh.floor(ring, y + roof - 0.35, paint('#a99f8c'));
  const edge = inset(ring, 0.15);
  railing(details, [...edge, edge[0]!], y + roof, { post: RAIL, rail: RAIL, gap: 2, cables: 3, high: 0.95 });
  // The curved balcony on the street side.
  const south = ring.map((a, i): [Face, number] => [new Face(mesh, a, ring[(i + 1) % ring.length]!), i]).filter(([f]) => f.spot(f.length / 2)[0] < 36 && f.spot(f.length / 2)[1] > 1);
  for (const [f] of south) {
    f.block(-0.35, f.length + 0.35, y + 3.55, y + 3.8, 0, 1.4, TRIM);
    railing(details, [f.spot(-0.3, 1.3), f.spot(f.length + 0.3, 1.3)], y + 3.8, { post: RAIL, rail: RAIL, gap: 1.2, cables: 5, high: 1 });
  }
  // Tents over the roof terrace, and a flagpole.
  for (const [x, z] of [[40, 3], [44.5, 9], [41.5, 14]] as P[]) {
    const s = 2.2;
    const corners: P[] = orient([[x - s, z - s], [x + s, z - s], [x + s, z + s], [x - s, z + s]]);
    mesh.pyramid(corners, y + roof + 2.4, [x, y + roof + 4.2, z], paint('#e2dfd4'));
    mesh.floor(corners, y + roof + 2.4, paint('#c9c5b9'), [], true);
    for (const [cx, cz] of corners) mesh.turned(cx, cz, [[0.05, y + roof - 0.3], [0.05, y + roof + 2.45]], 5, RAIL);
  }
  // Glass covers over the steps down to the river walk.
  for (const [a, b, wide] of [[[53, 28.6], [49.2, 24.6], 3.6], [[78, 30.8], [70, 30.6], 4]] as [P, P, number][]) {
    const f = new Face(mesh, a, b);
    f.block(0, f.length, y + 2.9, y + 3.02, -wide / 2, wide / 2, CLEAR, true);
    for (const u of [0.2, f.length - 0.2]) for (const d of [-wide / 2 + 0.15, wide / 2 - 0.15]) mesh.turned(...f.spot(u, d), [[0.06, y], [0.06, y + 2.9]], 6, RAIL);
  }
}

export default {
  models: [{ name: 'The Fullerton Waterboat House', tile: '118_116', build: waterboat }],
  corrections: {
    c411d9c1: { hide: true, why: 'The Fullerton Waterboat House, modelled by hand' },
    abd25f3c: { hide: true, why: 'Stair cover at the Waterboat House, modelled by hand' },
    fc98d4f4: { hide: true, why: 'Shelter at the Waterboat House, modelled by hand' },
  },
} satisfies Landmark;
