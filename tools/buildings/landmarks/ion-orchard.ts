/**
 * The mall on the corner of Orchard Road and Paterson Road, known for its skin of dark
 * triangular panes, the wavy net of steel in front of it and the columns that branch like
 * trees. A block of flats of 218 m stands on its back. Checked against photos of the front.
 * Shop names are invented.
 */
import { lettering } from '../../hdb/kit.ts';
import type { Site } from '../generic.ts';
import { dice } from '../../shopfronts/kit.ts';
import { halls } from '../halls.ts';
import type { Paint, V3 } from '../mesh.ts';
import { circle, tidy, type P } from '../shape.ts';
import { belts, lowest, roof, rounded, sides, spot, fins, screen, belt } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { LEAVES, ball, mix, paint, steps } from './kit.ts';
import { slab } from './marina-kit.ts';
import { boutiques, curve, driveways, on, pane, run, withDrives, type Boutique, type Curve } from './orchard-kit.ts';

const TILE = '108_124';
const ID = '35dff5ca';
/** Heights above the plaza. */
const SHOPS = 6.4;
const EAVES = 22;
const FLATS = 218;

const STEEL = paint('#a2aaac', 'plain', 'floodlit');
const NET = paint('#8b9497', 'plain', 'floodlit');
/** Panes from black to nearly white. Each pane of the net gets one. */
const PANES = ['#141a1d', '#1f272b', '#2c363b', '#414d53', '#66747a', '#929ea2', '#c3cacb'];
const glass = (shade: number): Paint => paint(PANES[Math.max(0, Math.min(PANES.length - 1, Math.floor(shade * PANES.length)))]!, 'sheer', 'aluminium', 9);
const SOFFIT = paint('#6d7173', 'metal');
const DEEP = paint('#2b3133');
const HEDGE = paint('#4f6b3c', 'planting', 'moss');
const STONE = paint('#4c4f50', 'metal');

const smooth = (t: number): number => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };
/** A smooth line through [place, value] pairs. */
const through = (list: P[], t: number): number => {
  let i = 0;
  while (i < list.length - 2 && t > list[i + 1]![0]) i++;
  const [a, b] = [list[i]!, list[i + 1]!];
  return mix(a[1], b[1], smooth((t - a[0]) / (b[0] - a[0])));
};

// --- The net over the plaza -----------------------------------------------------

/** Where the net leaves the roof. It bridges the deep notch of the entrance. */
const SPRING: P[] = [[160, 134], [171, 139], [189, 141], [201, 140], [216, 142], [235, 146], [250, 147], [262, 153]];
/** Its outer edge, from the map. */
const RIM: P[] = [[157.4, 124.4], [165.6, 121.6], [175.5, 121.6], [184.7, 114.8], [190, 113.8], [198.7, 116.4], [213.4, 124.2], [229.2, 132.4], [240, 134.8], [249, 134.9], [257.5, 139.6], [264, 146]];
const RISE: P[] = [[0, 26], [0.13, 30], [0.33, 34.5], [0.5, 33], [0.68, 28.5], [0.85, 23.5], [1, 20.5]];

const spring = curve(SPRING, 1.5, 4);
const rim = curve(RIM, 1.5, 5);
/** u runs from Paterson Road to the east, v from the roof to the edge over the plaza. */
function net(u: number, v: number, y: number): V3 {
  const [a, b] = [on(spring, u), on(rim, u)];
  const high = through(RISE, u);
  return [mix(a[0], b[0], v), y + mix(EAVES + 0.2, high, Math.sin(v * Math.PI * 0.46) / Math.sin(Math.PI * 0.46)) + Math.sin(v * Math.PI) * 1.2, mix(a[1], b[1], v)];
}

function canopy(site: Site, y: number): void {
  const { mesh, details } = site;
  const [U, V] = [46, 10];
  const at = (i: number, j: number): V3 => net(i / U, j / V, y);
  for (let j = 0; j <= V; j++) (j % 2 && j < V - 1 ? details : mesh).tube(steps(U).map((u) => net(u, j / V, y)), j === V ? 0.34 : j === V - 1 ? 0.2 : 0.085, j >= V - 1 ? 6 : 3, j >= V - 1 ? STEEL : NET);
  for (let i = 0; i <= U; i++) (i % 2 ? details : mesh).tube(steps(V / 2).map((v) => net(i / U, v, y)), i === 0 || i === U ? 0.3 : 0.085, i === 0 || i === U ? 6 : 3, NET);
  const roll = dice('net');
  for (let i = 0; i < U; i++) {
    for (let j = 0; j < V; j++) {
      details.tube([at(i, j), at(i + 1, j + 1)], 0.06, 3, NET);
      if (j === V - 1) continue;
      // Glass that has caught the light, mostly near the roof.
      if (j < 2 && roll(i * 40 + j) > 0.1 + j * 0.45) {
        const c = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
        const p = glass(0.72 + roll(i * 40 + j + 7000) * 0.28);
        pane(mesh, c, p, i);
        pane(mesh, [...c].reverse(), p, i);
      }
    }
  }
  // The double edge is braced like a lattice girder.
  for (let i = 0; i < U; i++) mesh.tube([at(i, i % 2 ? V : V - 1), at(i + 1, i % 2 ? V - 1 : V)], 0.13, 4, STEEL);
}

/** A column that swells, narrows and then branches into the net. */
function tree(site: Site, u: number, out: number, y: number): void {
  const { mesh } = site;
  const [x, crown, z] = net(u, out, y);
  const fork = y + (crown - y) * 0.47;
  mesh.turned(x, z, [[0.95, y - 0.2], [1.05, y + 3.4], [1.24, y + 3.5], [1.28, mix(y, fork, 0.62)], [1.1, fork - 0.4], [0.85, fork + 0.5], [0, fork + 0.8]], 14, STEEL);
  mesh.turned(x, z, [[1.36, mix(y, fork, 0.86)], [1.4, mix(y, fork, 0.88)], [1.3, mix(y, fork, 0.9)]], 14, SOFFIT);
  const limb = (a: V3, b: V3, sag: number, r0: number, r1: number, sidesOf: number): void => {
    const path = steps(4).map((t): V3 => [mix(a[0], b[0], t), mix(a[1], b[1], t) - Math.sin(t * Math.PI) * sag, mix(a[2], b[2], t)]);
    mesh.tube(path, (t) => mix(r0, r1, t), sidesOf, STEEL);
  };
  for (const [du, dv, wide] of [[-0.085, -0.12, 1], [0.085, -0.1, 1], [0.02, -0.5, 0.8], [-0.02, 0.12, 0.7]] as const) {
    const reach = net(u + du, Math.max(0.12, Math.min(0.97, out + dv)), y);
    const knee: V3 = [mix(x, reach[0], 0.62), mix(fork, reach[1], 0.6), mix(z, reach[2], 0.62)];
    limb([x, fork - 0.3, z], knee, 0.5, 0.62 * wide, 0.42 * wide, 8);
    for (const [tu, tv] of [[-0.035, 0.05], [0.035, 0.06], [0.005, -0.16]] as const) {
      const tip = net(u + du + tu, Math.max(0.06, Math.min(0.95, out + dv + tv)), y);
      mesh.tube([knee, [mix(knee[0], tip[0], 0.5), mix(knee[1], tip[1], 0.46), mix(knee[2], tip[2], 0.5)], tip], (t) => mix(0.36, 0.15, t) * wide, 6, STEEL);
    }
  }
}

// --- The walls --------------------------------------------------------------------

/** How far the skin swells out over the shops at height t, from 0 at its foot to 1 at the roof. */
const swell = (t: number): number => 0.5 + 2.7 * Math.sin(Math.min(1, t * 1.04) * Math.PI) ** 0.8;

/** The long front: triangles of dark glass, with two leaf-shaped openings where gardens show. */
function facets(site: Site, line: Curve, y: number): void {
  const { mesh } = site;
  const rows = 11;
  const n = line.points.length - 1;
  const roll = dice('facets');
  const at = (r: number, k: number): V3 => {
    const t = r / rows;
    const u = Math.min(1, Math.max(0, (k + (r % 2 ? 0.5 : 0)) / n));
    const [x, z] = on(line, u, swell(t));
    return [x, y + mix(SHOPS, EAVES + 0.6, t), z];
  };
  /** Long thin gaps that sweep across, wide in the middle. */
  const gap = (u: number, t: number): boolean => [[0.36, 0.2, 0.63, 0.09, 0.4], [0.62, 0.17, 0.42, 0.08, 0.5]].some(([m, w, h, tall, lean]) =>
    Math.abs(t - h! - (u - m!) * lean!) < tall! * Math.sqrt(Math.max(0, 1 - ((u - m!) / w!) ** 2)));
  for (let r = 0; r < rows; r++) {
    for (let k = -1; k < n; k++) {
      const odd = r % 2 === 1;
      const [a, b, c, d] = [at(r, k), at(r, k + 1), at(r + 1, k), at(r + 1, k + 1)];
      const pair: [V3, V3, V3][] = odd ? [[a, b, d], [a, d, c]] : [[a, b, c], [b, d, c]];
      pair.forEach((corners, i) => {
        if (Math.hypot(corners[0]![0] - corners[1]![0], corners[0]![2] - corners[1]![2], corners[0]![1] - corners[1]![1]) < 0.05
          || Math.hypot(corners[1]![0] - corners[2]![0], corners[1]![2] - corners[2]![2], corners[1]![1] - corners[2]![1]) < 0.05) return;
        const [u, t] = [(k + 0.6) / n, (r + 0.5) / rows];
        if (gap(u, t)) {
          if (i) return;
          // A dark terrace behind, reaching past the opening on every side, with a hedge along its foot.
          const deep = (du: number, dy: number, by: number): V3 => { const [x, z] = on(line, (k + du) / n, by); return [x, a[1] + dy, z]; };
          const tall = c[1] - a[1];
          const back = swell(t) - 1.3;
          mesh.quad(deep(-0.7, -0.8, back), deep(2.2, -0.8, back), deep(2.2, tall + 1.7, back), deep(-0.7, tall + 1.7, back), DEEP);
          if (!gap(u, (r - 0.5) / rows)) mesh.quad(deep(-0.3, -0.5, back + 0.9), deep(1.8, -0.5, back + 0.9), deep(1.8, 0.7, back + 0.5), deep(-0.3, 0.7, back + 0.5), HEDGE);
          return;
        }
        // Dark below, mirrors scattered through the middle, pale towards the net and the round east end.
        const pale = 0.16 + 0.3 * t ** 3 + 0.5 * smooth((0.26 - u) / 0.2) * smooth((t - 0.2) / 0.5);
        const dice1 = roll(r * 4001 + k * 2 + i);
        const shade = dice1 > 0.84 ? pale + 0.45 : pale * (0.35 + dice1 * 1.3);
        pane(mesh, corners, glass(shade), r * 40 + k);
      });
    }
  }
}

/** Rows of square panes like a chessboard. `lift` raises the top into a rounded shoulder. */
function squares(site: Site, line: Curve, y: number, foot: number, light: number, lift: (u: number) => number, key: string): void {
  const { mesh } = site;
  const n = line.points.length - 1;
  const rows = 9;
  const roll = dice(key);
  const rowAt = (r: number, k: number): V3 => {
    const t = r / rows;
    const u = k / n;
    const top = lift(u);
    // Above the eaves the shoulder curls back over the roof.
    const back = top * 0.9 * Math.max(0, (t - 0.72) / 0.28) ** 2;
    const [x, z] = on(line, u, swell(t) * 0.7 - back);
    return [x, y + mix(foot, EAVES + 0.5 + top, t), z];
  };
  for (let r = 0; r < rows; r++) {
    for (let k = 0; k < n; k++) {
      const u = k / n;
      const wave = 0.5 + 0.5 * Math.sin(u * 19 + r * 0.9);
      const dark = r < 2 ? 0.05 : light * wave;
      const shade = roll(r * 700 + k) > 0.72 ? dark + 0.42 : dark + roll(r * 700 + k + 90000) * 0.2;
      const q = [rowAt(r, k), rowAt(r, k + 1), rowAt(r + 1, k + 1), rowAt(r + 1, k)];
      pane(mesh, q, glass(r > 6 && lift(u) > 1 ? 0.62 + roll(k) * 0.2 : shade), r * 40 + k);
    }
  }
  // The ends, where the skin stands out from the wall beside it.
  for (const k of [0, n]) {
    for (let r = 0; r < rows; r++) {
      const [a, b] = [rowAt(r, k), rowAt(r + 1, k)];
      const [x, z] = on(line, k / n, -1);
      const c: V3[] = [a, [x, a[1], z], [x, b[1], z], b];
      mesh.quad(...((k ? c : c.reverse()) as [V3, V3, V3, V3]), SOFFIT);
    }
  }
  // The back of the shoulder, seen from the flats and from far away.
  for (let k = 0; k < n; k++) {
    if (lift(k / n) < 0.4 && lift((k + 1) / n) < 0.4) continue;
    const [a, b] = [rowAt(rows, k), rowAt(rows, k + 1)];
    mesh.quad([b[0], y + EAVES, b[2]], [a[0], y + EAVES, a[2]], a, b, SOFFIT);
  }
}

const shops: Boutique[] = [
  { wide: 10, colour: '#d9d4c8', room: 'gallery', name: 'KENANGA', open: 0.7 },
  { wide: 13, colour: '#7f9f9b', room: 'jewels', name: 'INTAN', open: 0.6 },
  { wide: 12, colour: '#a08a5c', finish: 'metal', room: 'lounge', name: 'SONGKET', battens: '#b59b66', open: 0.55 },
  { wide: 9, colour: '#cfcac0', room: 'cloth', name: 'MELATI', open: 0.66 },
  { wide: 14, colour: '#6b5540', room: 'gallery', name: 'RATTAN', battens: '#8f7454', open: 0.6 },
  { wide: 8, colour: '#2a2d2f', room: 'jewels', open: 0.72 },
  { wide: 12, colour: '#d3cdc0', room: 'cloth', name: 'MUTIARA', open: 0.64 },
  { wide: 10, colour: '#4a4d4f', finish: 'metal', room: 'lounge', name: 'ANGSANA', open: 0.6 },
];
const westShops: Boutique[] = [
  { wide: 9, colour: '#26292b', room: 'jewels', name: 'CEMPAKA', battens: '#cfd0cc', open: 0.6 },
  { wide: 12, colour: '#303436', room: 'cloth', name: 'KASTURI', battens: '#8c8f8e', open: 0.6 },
  { wide: 11, colour: '#c9c3b4', room: 'gallery', name: 'TEMBUSU', open: 0.66 },
  { wide: 12, colour: '#3a3e40', finish: 'metal', room: 'lounge', open: 0.55 },
];

/** Shops along a line, one flat piece of wall for each. */
function shopLine(site: Site, line: P[], list: Boutique[], y: number, key: string): void {
  const total = list.reduce((sum, b) => sum + b.wide, 0);
  const whole = curve(line, 0.5, 0);
  let from = 0;
  list.forEach((b, i) => {
    const to = from + b.wide / total;
    boutiques(site, sides([on(whole, from), on(whole, to)])[0]!, y, y + SHOPS, [b], `${key}/${i}`);
    from = to;
  });
}

function mall(site: Site): void {
  const { mesh, details, city } = site;
  const ring = tidy(city.outline(TILE, ID, 2), 0.4);
  const y = lowest(site, ring);

  const front = run(ring, [285.18, 159.61], [189.77, 142.5]);
  const west = run(ring, [167.3, 126.49], [119.57, 188.51]);
  const notch = run(ring, [189.77, 142.5], [167.3, 126.49]);
  const east = run(ring, [281.79, 214.61], [285.18, 159.61]);
  const south = run(ring, [119.57, 188.51], [281.79, 214.61]);

  facets(site, curve(front, 1.75, 2), y);
  shopLine(site, front, shops, y, 'ion/front');
  const lobe = (u: number): number => 7.5 * Math.sin(Math.PI * smooth((0.62 - u) / 0.6) * 0.93) ** 0.7;
  squares(site, curve(west, 2, 2), y, SHOPS, 0.42, (u) => (u < 0.62 ? lobe(u) : 0), 'ion/west');
  shopLine(site, west, westShops, y, 'ion/west');

  // The way in: a tall wall of clear glass at the back of the notch.
  const entry = curve(notch, 1.6, 1);
  for (let i = 0; i + 1 < entry.points.length; i++) {
    const [a, b] = [entry.points[i]!, entry.points[i + 1]!];
    mesh.wall(a, b, y + SHOPS, y + EAVES, paint('#54666a', 'curtain', 'aluminium', 15));
    mesh.wall(a, b, y - 0.1, y + SHOPS, paint('#c9bda4', 'foyer', 'timber', 5), { storeys: 1 });
    halls(site, a, b, y + 0.13, y + SHOPS, { key: `ion/entry/${i}`, rooms: ['lobby'], metal: '#8b9092', stone: '#cfcbbf', bay: 4, deep: 12, tint: 2 });
  }
  const door = sides([on(entry, 0.28), on(entry, 0.72)])[0]!;
  slab(mesh, door, -0.6, door.length + 0.6, y + SHOPS, y + SHOPS + 1.6, -0.3, 1.7, paint('#7fa39d', 'plain', 'aluminium'));
  const [sx, sz] = spot(door, door.length / 2, 1.74);
  lettering(mesh, 'ORCHARD', sx, sz, { nx: door.n[0], nz: door.n[1] }, y + SHOPS + 0.3, 1.05, paint('#7fa39d', 'plain', 'white'), door.length);

  // Paterson Road's far end, the lane to the east, and the back, where cars drive in underneath.
  const drives = driveways(site, ring, y);
  for (const [line, key] of [[east, 'ion/east'], [south, 'ion/south']] as const) {
    squares(site, curve(line, 2.4, 1), y, SHOPS, 0.25, () => 0, key);
    for (const s of sides(tidy([...line], 0.8)).slice(0, -1)) {
      withDrives(site, s, y, y + SHOPS, drives, STONE, (c) => {
        mesh.wall(c.a, c.b, y - 0.3, y + SHOPS, STONE);
        for (let d = 1.5; d + 5 < c.length; d += 6.4) halls(site, spot(c, d, 0.04), spot(c, d + 5, 0.04), y + 0.4, y + 3.9, { key: `${key}/${d}`, rooms: ['gallery', 'cloth'], metal: '#2f3335', stone: '#4c4f50', bay: 5, deep: 1.6 });
      });
    }
  }
  // The underside of the skin, where it stands out over the shops.
  for (const line of [front, west, east, south].map((l) => curve(l, 3, 1))) {
    const edge = steps(line.points.length - 1).map((u) => u);
    for (let i = 0; i + 1 < edge.length; i++) {
      const [a, b, c, d] = [on(line, edge[i]!, -0.7), on(line, edge[i + 1]!, -0.7), on(line, edge[i + 1]!, 0.9), on(line, edge[i]!, 0.9)];
      mesh.quad([a[0], y + SHOPS, a[1]], [b[0], y + SHOPS, b[1]], [c[0], y + SHOPS, c[1]], [d[0], y + SHOPS, d[1]], SOFFIT);
    }
  }

  // A garden on the roof, with trees that show over the edge.
  mesh.floor(ring, y + EAVES, paint('#6f8a4c', 'planting', 'moss'));
  const roll = dice('ion/roof');
  [[262, 178], [255, 166], [246, 182], [232, 166], [214, 163], [150, 160], [140, 176], [205, 180], [236, 205], [252, 215], [220, 226]].forEach(([x, z], i) => {
    const tall = 3 + roll(i) * 2.6;
    mesh.turned(x!, z!, [[0.2, y + EAVES], [0.13, y + EAVES + tall]], 5, paint('#75614a'));
    ball(mesh, [x!, y + EAVES + tall + 1.1, z!], [2.6 + roll(i + 20), 2, 2.6], LEAVES, i, 8);
    ball(mesh, [x! + 1.6, y + EAVES + tall + 0.2, z! + 1.1], [1.7, 1.3, 1.8], LEAVES, i + 2, 6);
  });

  canopy(site, y);
  tree(site, 0.3, 0.74, y);
  tree(site, 0.47, 0.76, y);
  tree(site, 0.65, 0.94, y);

  // Red benches curl across the plaza.
  for (const [cx, cz, from] of [[236, 129.5, 2.2], [247.5, 131.5, 2.5]] as const) {
    const arc = Array.from({ length: 13 }, (_, i): V3 => { const a = from + (i / 12) * 2; return [cx + Math.cos(a) * 3, y + 0.52, cz - Math.sin(a) * 3]; });
    mesh.tube(arc, (t) => (t === 0 || t === 1 ? 0.02 : 0.34), 7, paint('#a3241f'));
    for (const i of [2, 6, 10]) details.turned(arc[i]![0], arc[i]![2], [[0.1, y], [0.1, y + 0.4]], 6, SOFFIT);
  }
}

/** The glass bubble over the stairs down to the station. */
function bubble(site: Site): void {
  const { mesh, details } = site;
  const [cx, cz] = [207.2, 115.4];
  const y = lowest(site, circle(cx, cz, 4, 8));
  // t runs along Orchard Road, n points at the plaza's open side.
  const [t, n]: [P, P] = [[0.9, 0.436], [0.436, -0.9]];
  const [wide, tall, deep] = [7.6, 5.3, 6.2];
  const at = (a: number, d: number, k = 1): V3 => {
    const s = Math.sqrt(Math.max(0, 1 - (d / deep) ** 2)) * k;
    const side = Math.sin(a) * wide * s;
    return [cx + t[0] * side + n[0] * d, y + Math.cos(a) * tall * s, cz + t[1] * side + n[1] * d];
  };
  const mouth = deep * 0.42;
  const [A, D] = [14, 7];
  const ang = (i: number): number => ((i / A) * 2 - 1) * (Math.PI / 2);
  const dist = (j: number): number => mix(-deep * 0.985, mouth, j / D);
  for (let j = 0; j < D; j++) {
    for (let i = 0; i < A; i++) {
      const q = [at(ang(i + 1), dist(j)), at(ang(i), dist(j)), at(ang(i), dist(j + 1)), at(ang(i + 1), dist(j + 1))];
      pane(mesh, [...q].reverse(), paint((i * 5 + j * 3) % 4 ? '#7f9596' : '#a9b9b9', 'greenhouse', 'aluminium', 9), i + j * 40);
      details.tube([q[1]!, q[3]!], 0.04, 3, NET);
    }
    mesh.tube(Array.from({ length: A + 1 }, (_, i) => at(ang(i), dist(j + 1), 1.004)), 0.07, 4, STEEL);
  }
  for (let i = 0; i <= A; i += 1) details.tube(Array.from({ length: D + 1 }, (_, j) => at(ang(i), dist(j), 1.004)), 0.05, 3, NET);
  // A thick steel hoop frames the open end. Lit stairs lead down behind it.
  mesh.tube(Array.from({ length: 25 }, (_, i) => at((i / 12 - 1) * (Math.PI / 2), mouth + 0.15, 1.03)), 0.42, 8, STEEL);
  const s = sides([at(-Math.PI / 2, mouth - 0.6, 0.9), at(Math.PI / 2, mouth - 0.6, 0.9)].map(([x, , z]): P => [x, z]))[0]!;
  const facing = s.n[0] * n[0] + s.n[1] * n[1] > 0 ? s : sides([s.b, s.a])[0]!;
  const half = facing.length / 2;
  const cut = 9;
  for (let i = 0; i < cut; i++) {
    const [d0, d1] = [(i / cut) * 2 - 1, ((i + 1) / cut) * 2 - 1];
    const rise = (d: number): number => tall * 0.8 * Math.sqrt(Math.max(0, 1 - d * d));
    mesh.wall(spot(facing, half + d0 * half), spot(facing, half + d1 * half), y - 0.1, y, paint('#d8c49a', 'foyer', 'timber', 5), { rise: [Math.max(0.1, rise(d0)), Math.max(0.1, rise(d1))], storeys: 1 });
  }
  for (const k of [-0.3, 0.3]) {
    slab(details, facing, half + k * half - 1.5, half + k * half + 1.5, y, y + 0.5, 0.7, 1.7, paint('#8d9190'));
    slab(details, facing, half + k * half - 1.4, half + k * half + 1.4, y + 0.45, y + 1.3, 0.78, 1.62, LEAVES);
    site.blockers.circles.push([...spot(facing, half + k * half, 1.2), 1.1, y - 0.5, y + 1.3]);
  }
}

/** Two curved slabs of flats, back to back with a gap, banded with balconies. */
function flats(site: Site): void {
  const { mesh, details, city } = site;
  const ring = rounded(tidy(city.outline(TILE, ID, 0), 0.7), 3, 3);
  const y = lowest(site, ring);
  const [from, top] = [y + EAVES - 0.5, y + FLATS];
  mesh.walls(ring, from, top - 6, paint('#a3adb0', 'spandrel', 'aluminium', 77));
  belts(mesh, ring, from + 8, top - 6, 7.6, 0.55, 0.3, paint('#c6c9c6'));
  belts(details, ring, from + 4.2, top - 9.8, 7.6, 0.35, 0.22, paint('#b4b9b8'));
  fins(mesh, ring, from, top, 7.4, 0.45, paint('#ccd0ce'), 0.4);
  roof(mesh, ring, top - 6, STEEL, { parapet: 0, plant: 0 });
  screen(mesh, ring, top - 6, top, paint('#9aa5a8', 'louvred', 'aluminium', 3), 0.8);
  belt(mesh, ring, top - 0.4, 0.6, 0.3, STEEL);
}

export default {
  models: [
    { name: 'ION Orchard', tile: TILE, build: mall },
    { name: 'ION Orchard station bubble', tile: TILE, build: bubble },
    { name: 'The flats above ION Orchard', tile: TILE, build: flats },
  ],
  corrections: { [ID]: { hide: true, why: 'Modelled by hand in ion-orchard.ts' } },
} satisfies Landmark;
