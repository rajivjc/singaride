/**
 * Nagore Dargah at Telok Ayer Street and Boon Tat Street: a pale pink shrine with banded corner
 * towers, arched doors between pilasters, and a wall of small openings and spikes above them.
 *
 * Looked at in Wikimedia photos of both streets and the garden side. Heights are estimates.
 */
import { type Hole, archTrim, cutWall, spike } from '../cutwall.ts';
import type { Site } from '../generic.ts';
import { Face } from '../relief.ts';
import type { P } from '../shape.ts';
import { lowest } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { paint } from './kit.ts';

const [TILE, ID] = ['115_114', '6a44a8b9'];
const WALL = paint('#dfcbb6');
const PINK = paint('#cfa798');
const SHADOW = paint('#a08674');
const DARK = paint('#3a3230');
const GATE = paint('#38332f');
const PALE = paint('#e0d3bf');
const ROOF = paint('#a69c8f', 'roof');
/** Top of the doors' storey, and of the pierced wall over it. */
const [CORNICE, WALLTOP] = [5.2, 7.7];

/** Corners on the ground: front left, front right, back right, back left. The front looks at Telok Ayer Street. */
const [A, B, C, D]: [P, P, P, P] = [[185.9, 127.8], [191.9, 117.1], [173, 106.7], [167, 117.3]];

/** A corner tower: broad banded blocks below, then ten short storeys with square openings all round. */
function tower({ mesh, details }: Site, f: Face, u: number, d: number, g: number): void {
  const [x, z] = f.spot(u, d);
  const box = (wide: number, y0: number, y1: number, p = WALL): void => mesh.box(x, z, f.ux, f.uz, wide, wide, g + y0, g + y1, p, p, true);
  box(1.6, 0, CORNICE);
  for (let k = 0; k < 6; k++) {
    const y = (k * CORNICE) / 6;
    box(1.9, y + 0.16, y + 0.66);
    box(2.02, y + 0.66, y + 0.8, PINK);
  }
  const [count, tall] = [10, 0.67];
  for (let k = 0; k < count; k++) {
    const y = CORNICE + k * tall;
    const wide = 1.52 - k * 0.025;
    box(wide, y, y + tall);
    box(wide + 0.22, y + tall - 0.1, y + tall, PINK);
    for (const [nx, nz] of [[f.nx, f.nz], [-f.nx, -f.nz], [f.ux, f.uz], [-f.ux, -f.uz]] as const) {
      const [tx, tz] = [-nz * -1, -nx];
      const face = new Face(details, [x + nx * (wide / 2) - tx * (wide / 2), z + nz * (wide / 2) - tz * (wide / 2)], [x + nx * (wide / 2) + tx * (wide / 2), z + nz * (wide / 2) + tz * (wide / 2)]);
      for (const s of [-0.42, 0, 0.42]) face.flat(wide / 2 + s - 0.1, wide / 2 + s + 0.1, g + y + 0.2, g + y + 0.44, 0.02, SHADOW);
    }
  }
  const top = CORNICE + count * tall;
  box(1.75, top, top + 0.16, PINK);
  box(1.1, top + 0.16, top + 0.5);
  mesh.turned(x, z, [[0.62, g + top + 0.5], [0.5, g + top + 0.72], [0.2, g + top + 0.95], [0.28, g + top + 1.1], [0.12, g + top + 1.3], [0.05, g + top + 1.8], [0, g + top + 1.85]], 8, WALL);
}

/** The wall above the cornice: three rows of small openings and spikes along the top. */
function crown({ mesh, details }: Site, f: Face, g: number, from: number, to: number, spikes: number): void {
  f.on(mesh).block(from, to, g + CORNICE, g + WALLTOP, -0.5, 0, WALL, true);
  f.block(from, to, g + CORNICE - 0.14, g + CORNICE + 0.08, 0, 0.24, PINK);
  for (const y of [6.05, 6.85, WALLTOP - 0.06]) f.block(from, to, g + y, g + y + 0.12, 0, 0.12, PINK);
  const small = f.on(details);
  const n = Math.round((to - from) / 0.36);
  for (let i = 0; i < n; i++) {
    const u = from + ((i + 0.5) * (to - from)) / n;
    for (const y of [5.5, 6.3, 7.1]) small.flat(u - 0.09, u + 0.09, g + y, g + y + 0.36, 0.015, SHADOW);
  }
  const wide = (to - from) / spikes;
  for (let i = 0; i < spikes; i++) {
    const u = from + i * wide;
    if (Math.abs(i + 0.5 - spikes / 2) < 0.6) spike(f, u - 0.3, u + wide + 0.3, g + WALLTOP, g + WALLTOP + 1.35, -0.4, -0.05, PALE);
    else spike(f, u + 0.08, u + wide - 0.08, g + WALLTOP, g + WALLTOP + 0.72, -0.4, -0.05, PALE);
  }
}

function dargah(site: Site): void {
  const { mesh, details } = site;
  const g = lowest(site, site.city.outline(TILE, ID));
  const front = new Face(mesh, A, B);
  const side = new Face(mesh, B, C);
  const [w, long] = [front.length, side.length];

  // The front: two arched windows with fans above their grilles, and a lower scalloped door between them.
  const mid = w / 2;
  const holes: Hole[] = [
    { at: mid - 2.5, wide: 1.75, low: 0.35, high: 4.1, arch: true, deep: 0.5, fill: DARK },
    { at: mid, wide: 1.9, low: 0, high: 3.35, arch: true, deep: 0.7, fill: DARK },
    { at: mid + 2.5, wide: 1.75, low: 0.35, high: 4.1, arch: true, deep: 0.5, fill: DARK },
  ];
  cutWall(front, g, [1.6, w - 1.6], [0, CORNICE], WALL, holes, { side: PALE });
  const fine = front.on(details);
  for (const h of holes) {
    archTrim(front, g, h, 0.3, 0.06, PINK);
    const r = h.wide / 2;
    const [foot, head] = [h.low + 0.05, h.high - r - 0.1];
    for (let k = 0; k <= 8; k++) fine.flat(h.at - r + (k * h.wide) / 8 - 0.02, h.at - r + (k * h.wide) / 8 + 0.02, g + foot, g + head, -0.36, GATE);
    for (const y of [foot + 1, head]) fine.block(h.at - r, h.at + r, g + y, g + y + 0.12, -0.42, -0.3, h.at === mid ? GATE : PALE);
    for (let k = 1; k < 6; k++) {
      const a = (k / 6) * Math.PI;
      details.tube([front.at(h.at, g + head + 0.1, -0.36), front.at(h.at + Math.cos(a) * r, g + head + 0.1 + Math.sin(a) * r, -0.36)], 0.025, 3, PALE);
    }
  }
  for (const u of [mid - 3.75, mid - 1.28, mid + 1.28, mid + 3.75]) {
    front.block(u - 0.27, u + 0.27, g, g + 2.75, 0, 0.2, PALE);
    front.block(u - 0.36, u + 0.36, g + 2.75, g + 3.1, 0, 0.32, PINK);
    front.block(u - 0.2, u + 0.2, g + 3.1, g + 4.7, 0, 0.14, WALL);
    front.block(u - 0.3, u + 0.3, g + 4.7, g + CORNICE - 0.14, 0, 0.26, PINK);
  }
  crown(site, front, g, 0.9, w - 0.9, 7);

  // The long side on Boon Tat Street: a row of arched doors with sloping piers between them.
  const doors = 9;
  const bay = (long - 3.2) / doors;
  const row = Array.from({ length: doors }, (_, i): Hole => ({ at: 1.6 + (i + 0.5) * bay, wide: 1.25, low: 0.15, high: 3.5, arch: true, deep: 0.45, fill: DARK }));
  cutWall(side, g, [1.6, long - 1.6], [0, CORNICE], WALL, row, { side: PALE });
  for (const h of row) {
    archTrim(side, g, h, 0.16, 0.04, PINK);
    for (let k = 1; k < 5; k++) side.on(details).flat(h.at - 0.575 + k * 0.23 - 0.015, h.at - 0.575 + k * 0.23 + 0.015, g + 0.2, g + 2.5, -0.3, PALE);
  }
  for (let i = 0; i <= doors; i++) {
    const u = 1.6 + i * bay;
    const pier = (y: number, d: number): [ReturnType<Face['at']>, ReturnType<Face['at']>] => [side.at(u - 0.2, g + y, d), side.at(u + 0.2, g + y, d)];
    const [[a, b], [c, d], [e, h], [k, l]] = [pier(0, 0.42), pier(3, 0.1), pier(0, 0), pier(3, 0)];
    mesh.panel(a, b, d, c, PALE);
    mesh.panel(e, a, c, k, PALE);
    mesh.panel(b, h, l, d, PALE);
    side.block(u - 0.26, u + 0.26, g + 3, g + 3.2, 0, 0.2, PINK);
    side.block(u - 0.13, u + 0.13, g + CORNICE, g + WALLTOP, 0, 0.16, PALE);
  }
  crown(site, side, g, 0.9, long - 0.9, 17);

  // The garden side and the back are bare up to the pierced wall.
  const garden = new Face(mesh, D, A);
  const back = new Face(mesh, C, D);
  for (const f of [garden, back]) {
    cutWall(f, g, [0.9, f.length - 0.9], [0, CORNICE], WALL, []);
    crown(site, f, g, 0.9, f.length - 0.9, Math.round(f.length / 1.25));
  }
  mesh.floor([...[A, B, C, D]].reverse(), g + WALLTOP - 1, ROOF);

  tower(site, front, 0.95, -0.95, g);
  tower(site, front, w - 0.95, -0.95, g);
  tower(site, side, long - 0.95, -0.95, g);
  tower(site, garden, 0.95, -0.95, g);
}

export default {
  models: [{ name: 'Nagore Dargah', tile: TILE, build: dargah }],
  corrections: { [ID]: { hide: true, why: 'Modelled by hand. The map says it is 1 m high' } },
} satisfies Landmark;
