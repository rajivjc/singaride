import { dot, pick, SHIRTS, sitter, SKIN, stander } from './crew.ts';
import { along, drawDeck, drawHull, skin, type Hull } from './hull.ts';
import { mix, paint, Pen, range, type P, type V3 } from './pen.ts';

/*
 * The boats of Marina Bay. Every one points along +u with the water at y = 0. All are
 * made up: no operator's name, badge or livery. Each comes twice, in full and
 * plain, with the same outline and colours, because the plain one takes over at a distance.
 */

const WHITE = paint('#cfd1cc');
const OFF_WHITE = paint('#b9bcb7');
const DARK = paint('#1d2226');
const GLASS = paint('#25343b', 'glass');
const STEEL = paint('#a5abad', 'metal');
const RUBBER = paint('#17181a', 'rubber');
const PLANKS = paint('#8a6c4c', 'timber', 0.12);
const ORANGE = paint('#c65a22');
const LIME = paint('#a9bd2e', 'fabric');

const ring = (pen: Pen, [u, y, v]: V3, r: number, thick: number, colour = ORANGE): void => {
  pen.tube(range(13).map((k): V3 => [u + Math.cos((k / 12) * Math.PI * 2) * r, y + Math.sin((k / 12) * Math.PI * 2) * r, v]), thick, 6, colour);
};

/** Posts and two rails through points on the deck. */
const railing = (pen: Pen, path: V3[], tall: number): void => {
  for (const [u, y, v] of path) pen.bar([u, y, v], [u, y + tall, v], 0.035, 0.035, STEEL);
  for (const h of [0.5, 1]) pen.tube(path.map(([u, y, v]): V3 => [u, y + tall * h, v]), 0.022, 5, STEEL);
};

// ---- A long, low sightseeing boat with a glass cabin, 18 m.

const CRUISER: Hull = {
  lines: [[-9, 2.05, 1.05], [-7, 2.25, 1.0], [0, 2.3, 1.02], [4, 2.15, 1.12], [6.5, 1.5, 1.3], [8.2, 0.7, 1.5], [9.2, 0.06, 1.66]],
  low: -0.4,
  bands: [[0, 0.36, DARK], [0.36, 0.62, WHITE], [0.62, 0.78, paint('#1f6f78')], [0.78, 1, WHITE]],
  tuck: 0.8,
  rake: 1.1,
  stern: WHITE,
};

export function drawCruiser(full: boolean): Pen {
  const pen = new Pen();
  const stations = drawHull(pen, CRUISER, full ? 26 : 8);
  drawDeck(pen, CRUISER, stations, (u) => along(CRUISER.lines, u).top - 0.18, 0.96, full ? PLANKS : paint('#7c6247'));
  const [aft, fore, sill, head, side] = [-6.2, 4.6, 1.5, 2.62, 1.86];
  // Cabin: a white base, glass between slim posts, and a front that leans back.
  pen.box(aft, fore, 0.85, sill, -side, side, WHITE, 'bottom');
  const front = fore + 0.9;
  for (const s of [-1, 1]) pen.face([[aft, sill, s * (side - 0.03)], [front, sill, s * (side - 0.03)], [fore - 0.1, head, s * (side - 0.03)], [aft, head, s * (side - 0.03)]], GLASS, [0, 2, 0]);
  pen.face([[front, sill, -side], [front, sill, side], [fore - 0.1, head, side], [fore - 0.1, head, -side]], GLASS, [0, 2, 0]);
  pen.face([[aft, sill, -side], [aft, sill, side], [aft, head, side], [aft, head, -side]], GLASS, [0, 2, 0]);
  pen.box(fore, front + 0.12, 0.95, sill, -side, side, WHITE, 'bottom');
  if (full) {
    for (const s of [-1, 1]) {
      for (const i of range(10)) pen.bar([mix(aft, fore - 0.4, i / 9), sill, s * side], [mix(aft, fore - 0.4, i / 9), head, s * side], 0.07, 0.07, WHITE);
      pen.bar([front, sill, s * side], [fore - 0.1, head, s * side], 0.09, 0.09, WHITE);
      pen.bar([aft, sill + 0.02, s * (side + 0.01)], [front, sill + 0.02, s * (side + 0.01)], 0.05, 0.07, paint('#1f6f78'));
      // Fenders hang along each side.
      for (const u of [-7.4, -4, -0.6, 2.8]) {
        const [, , v] = skin(CRUISER, u, 0.8, s, 0.12);
        pen.turned(u, v, [[0.03, 0.2], [0.12, 0.28], [0.12, 0.72], [0.03, 0.82]], 8, DARK);
        pen.bar([u, 0.8, v], skin(CRUISER, u, 1, s), 0.02, 0.02, OFF_WHITE);
      }
      ring(pen, [-5.6, 1.18, s * (side + 0.05)], 0.24, 0.06);
      ring(pen, [3.6, 1.18, s * (side + 0.05)], 0.24, 0.06);
    }
    for (const v of [-0.62, 0.62]) pen.bar([front, sill, v], [fore - 0.1, head, v], 0.06, 0.06, WHITE);
    for (const s of [-1, 1]) pen.bars(stations.map((u) => skin(CRUISER, u, 1, s, 0.02)), 0.09, 0.07, RUBBER);
  }
  // Roof, a little rounded, reaching out over the stern deck.
  const arc = range(full ? 9 : 4).map((i, _, all): P => { const t = i / (all.length - 1); return [mix(-2.05, 2.05, t), 0.2 * (1 - (2 * t - 1) ** 2)]; });
  const [back, nose] = [-8.2, fore + 0.35];
  pen.sheet([back, nose].map((u) => arc.map(([v, y]): V3 => [u, head + 0.1 + y, v])), WHITE, [0, 0, 0]);
  pen.face([[back, head, -2.05], [nose, head, -2.05], [nose, head, 2.05], [back, head, 2.05]], OFF_WHITE, [0, 9, 0]);
  for (const s of [-1, 1]) pen.box(back, nose, head, head + 0.1, s * 2.05 - 0.01, s * 2.05 + 0.01, WHITE);
  for (const u of [back, nose]) pen.face([...arc.map(([v, y]): V3 => [u, head + 0.1 + y, v]), [u, head, 2.05], [u, head, -2.05]], WHITE, [0, head, 0]);
  // Solar panels.
  for (const i of range(full ? 5 : 1)) for (const s of full ? [-1, 1] : [0]) {
    const [a, b] = full ? [-6.6 + i * 1.9, -4.85 + i * 1.9] : [-6.6, 2.75];
    pen.box(a, b, head + 0.2, head + 0.36, full ? s * 0.68 - 0.6 : -1.28, full ? s * 0.68 + 0.6 : 1.28, paint('#182338', 'glass'), 'bottom');
  }
  for (const s of [-1, 1]) pen.block(back + 0.2, s * 1.9, 0.08, 0.08, 0.85, head, WHITE, 'topbottom');
  pen.bar([3.9, head + 0.25, 0], [3.7, head + 1.35, 0], 0.07, 0.07, WHITE);
  if (full) {
    pen.box(3.45, 4.1, head + 0.8, head + 0.9, -0.42, 0.42, WHITE);
    pen.ball([3.7, head + 1.42, 0], 0.07, paint('#d9d6c4', 'glow'), 0.07, 6);
    railing(pen, [-1, 1].flatMap((s) => (s < 0 ? [8.6, 7.6, 6.4, 5.7] : [5.7, 6.4, 7.6, 8.6]).map((u): V3 => [u, along(CRUISER.lines, u).top, s * along(CRUISER.lines, u).half * 0.9])).sort((p, q) => Math.atan2(p[2], p[0] - 5) - Math.atan2(q[2], q[0] - 5)), 0.75);
    railing(pen, [[-6.6, 1, -2], [-8, 1, -2.02], [-8.9, 1, -1.95], [-8.9, 1, 0], [-8.9, 1, 1.95], [-8, 1, 2.02], [-6.6, 1, 2]], 0.85);
    pen.tube([[-8.95, 1.5, 0], [-9.25, 3, 0]], 0.025, 5, STEEL);
    pen.box(-10, -9.25, 2.68, 2.93, -0.01, 0.01, paint('#a83a34', 'fabric'));
    pen.box(-10, -9.25, 2.43, 2.68, -0.01, 0.01, paint('#cbc8bf', 'fabric'));
    pen.at([-7.5, 0.86, 1.1], [0, 1], () => stander(pen, 4, undefined, undefined, [1]));
    pen.at([-7.9, 0.86, 0.3], [-0.6, 1], () => stander(pen, 7, undefined, undefined, [-1, 1]));
    pen.at([-7.2, 0.86, -1.1], [-0.2, -1], () => stander(pen, 1, undefined, pick(SHIRTS, 6)));
  } else {
    for (const [i, [u, v]] of ([[-7.5, 1.1], [-7.9, 0.3], [-7.2, -1.1]] as P[]).entries()) dot(pen, u, v, 0.86, 1.7, [4, 7, 1][i]!);
  }
  return pen;
}

// ---- A harbour patrol launch, 9 m.

const LAUNCH: Hull = {
  lines: [[-4.4, 1.32, 0.85], [-2, 1.42, 0.86], [1, 1.36, 0.98], [2.8, 0.98, 1.16], [4, 0.45, 1.32], [4.7, 0.04, 1.42]],
  low: -0.3,
  bands: [[0, 0.3, DARK], [0.3, 0.74, paint('#27415f')], [0.74, 0.82, ORANGE], [0.82, 1, WHITE]],
  tuck: 0.74,
  rake: 0.8,
  stern: WHITE,
};

export function drawLaunch(full: boolean): Pen {
  const pen = new Pen();
  const stations = drawHull(pen, LAUNCH, full ? 20 : 7);
  drawDeck(pen, LAUNCH, stations, (u) => (u > 0.9 ? along(LAUNCH.lines, u).top - 0.06 : 0.45), 0.94, OFF_WHITE);
  const cabin = (low: number, high: number, wide: number, lean: number, colour: typeof WHITE): void => {
    const [a, b] = [-1.2, 1.5];
    const at = (y: number, s: number, k: number): V3[] => [[a, y, s * wide * k], [b - (y - 1.3) * lean, y, s * wide * k]];
    for (const s of [-1, 1]) {
      const [p, q] = [at(low, s, 1), at(high, s, 0.94)];
      pen.face([p[0]!, p[1]!, q[1]!, q[0]!], colour, [0, 1, 0]);
    }
    for (const k of [0, 1]) pen.face([at(low, -1, 1)[k]!, at(low, 1, 1)[k]!, at(high, 1, 0.94)[k]!, at(high, -1, 0.94)[k]!], colour, [0, 1, 0]);
  };
  cabin(0.45, 1.35, 1.02, 0, WHITE);
  cabin(1.35, 2.1, 1.02, 0.75, GLASS);
  pen.box(-1.6, 1.15, 2.1, 2.2, -1.06, 1.06, WHITE);
  // Arch with radar and a blue lamp.
  for (const s of [-1, 1]) pen.bar([-1.4, 2.2, s * 0.9], [-1.1, 2.75, s * 0.6], 0.07, 0.07, WHITE);
  pen.box(-1.25, -0.95, 2.72, 2.8, -0.68, 0.68, WHITE);
  pen.box(-1.2, -1, 2.8, 2.93, -0.4, 0.4, paint('#2456b8', 'glow'), 'bottom');
  // Outboard engines.
  for (const s of [-1, 1]) {
    pen.box(-4.95, -4.45, 0.75, 1.3, s * 0.45 - 0.17, s * 0.45 + 0.17, DARK);
    pen.box(-4.8, -4.6, -0.3, 0.75, s * 0.45 - 0.07, s * 0.45 + 0.07, DARK, 'topbottom');
  }
  if (full) {
    for (const s of [-1, 1]) {
      for (const u of [-1.2, -0.1]) pen.bar([u, 1.35, s * 1.03], [u, 2.1, s * 0.97], 0.07, 0.07, WHITE);
      pen.bar([1.46, 1.35, s * 1.02], [0.9, 2.1, s * 0.96], 0.08, 0.08, WHITE);
      pen.tube(stations.map((u) => skin(LAUNCH, u, 0.97, s, 0.03)), 0.06, 6, RUBBER);
      ring(pen, [-0.6, 0.95, s * 1.06], 0.22, 0.055);
    }
    pen.bar([1.46, 1.35, 0], [0.9, 2.1, 0], 0.05, 0.05, WHITE);
    railing(pen, ([[1.7, -1], [2.8, -1], [3.9, -1], [4.45, 0], [3.9, 1], [2.8, 1], [1.7, 1]] as P[]).map(([u, s]): V3 => [u, along(LAUNCH.lines, u).top, s * along(LAUNCH.lines, u).half * 0.88]), 0.6);
    pen.turned(-0.6, 0, [[0.05, 2.2], [0.05, 2.42], [0.3, 2.45], [0.3, 2.6], [0.05, 2.66]], 10, WHITE);
    for (const s of [-1, 1]) pen.tube([[-1.1, 2.8, s * 0.6], [-1.5, 4.1, s * 0.66]], 0.014, 4, OFF_WHITE);
    pen.at([-2.6, 0.45, 0.5], [0.4, 1], () => stander(pen, 2, LIME, paint('#22354a', 'fabric'), []));
  } else dot(pen, -2.6, 0.5, 0.45, 1.7, 3, LIME);
  return pen;
}

// ---- The wooden passenger boats of Changi Point, 11 m: a long cabin with open windows on a blue and white hull.

const FERRY: Hull = {
  lines: [[-5.5, 1.25, 1.15], [-3, 1.6, 1.05], [1, 1.6, 1.1], [3.4, 1.2, 1.35], [4.8, 0.55, 1.65], [5.5, 0.06, 1.85]],
  low: -0.5,
  bands: [[0, 0.42, DARK], [0.42, 0.86, paint('#2d6da8')], [0.86, 1, WHITE]],
  tuck: 0.6,
  rake: 0.8,
  stern: WHITE,
};

export function drawFerry(full: boolean): Pen {
  const pen = new Pen();
  const blue = paint('#2d6da8');
  const stations = drawHull(pen, FERRY, full ? 16 : 6);
  drawDeck(pen, FERRY, stations, (u) => along(FERRY.lines, u).top - (u > 2.2 ? 0.08 : 0.4), 0.95, OFF_WHITE);
  const [back, front, wide] = [-4.4, 1.8, 1.32];
  // The cabin: a wall to the sills, windows with posts between, and a flat roof with a blue edge.
  pen.box(back, front, 0.6, 1.5, -wide, wide, WHITE);
  pen.box(back + 0.1, front - 0.1, 1.5, 2.2, -wide + 0.08, wide - 0.08, GLASS);
  pen.box(back - 0.5, front + 0.45, 2.2, 2.32, -wide - 0.2, wide + 0.2, blue);
  pen.box(back - 0.4, front + 0.35, 2.32, 2.38, -wide - 0.12, wide + 0.12, WHITE);
  // The wheelhouse, a little higher at the front.
  pen.box(0.7, 2.1, 2.38, 2.86, -0.8, 0.8, WHITE);
  pen.box(0.55, 2.3, 2.86, 2.94, -0.95, 0.95, blue);
  if (!full) return pen;
  pen.box(2.1, 2.13, 2.46, 2.78, -0.66, 0.66, GLASS);
  for (const s of [-1, 1]) {
    for (let i = 0; i <= 6; i++) pen.bar([back + ((front - back) * i) / 6, 1.5, s * wide], [back + ((front - back) * i) / 6, 2.2, s * wide], 0.09, 0.09, WHITE);
    pen.tube(stations.map((u) => skin(FERRY, u, 0.9, s, 0.04)), 0.07, 6, RUBBER);
    // Old tyres hang along the sides.
    for (const u of [-3.4, -1.2, 1]) ring(pen, [u, 0.72, s * 1.7], 0.3, 0.09, RUBBER);
  }
  pen.bar([1.2, 2.94, 0], [1.2, 4.1, 0], 0.05, 0.05, WHITE);
  return pen;
}

// ---- The boat that picks up leaves and litter, 8 m, on two floats.

export function drawSweeper(full: boolean): Pen {
  const pen = new Pen();
  const float = paint('#c07f1e');
  for (const s of [-1, 1]) {
    const v = s * 1.25;
    pen.box(-3.9, 3, -0.3, 0.55, v - 0.42, v + 0.42, float, 'bottom');
    pen.face([[3, 0.55, v - 0.42], [3, 0.55, v + 0.42], [4, 0.55, v + 0.3], [4, 0.55, v - 0.3]], float, [3, 0, v]);
    pen.face([[4, 0.55, v - 0.3], [4, 0.55, v + 0.3], [3.4, -0.3, v + 0.3], [3.4, -0.3, v - 0.3]], float, [3, 0, v]);
    for (const k of [-1, 1]) pen.face([[3, 0.55, v + k * 0.42], [4, 0.55, v + k * 0.3], [3.4, -0.3, v + k * 0.3], [3, -0.3, v + k * 0.42]], float, [3, 0, v]);
  }
  pen.box(-3.9, 1.6, 0.55, 0.7, -1.7, 1.7, paint('#6d7476'), 'bottom');
  // The belt runs down between the floats into the water, and drops what it lifts in the bin.
  const belt: [V3, V3] = [[4.1, -0.3, 0], [0.7, 1.5, 0]];
  pen.bar(belt[0], belt[1], 1.5, 0.12, DARK, true);
  for (const s of [-1, 1]) pen.bar([4.1, -0.12, s * 0.8], [0.7, 1.68, s * 0.8], 0.08, 0.3, STEEL, true);
  pen.box(-1.3, 0.75, 0.7, 1.3, -1, 1, paint('#3f6b52'), 'bottom');
  pen.box(-1.2, 0.65, 1.3, 1.42, -0.9, 0.9, paint('#4a4a2a', 'fabric'), 'bottom');
  // Canopy over the wheel.
  for (const u of [-3.7, -1.7]) for (const s of [-1, 1]) pen.block(u, s * 1.4, 0.07, 0.07, 0.7, 2.75, WHITE, 'topbottom');
  pen.box(-3.95, -1.45, 2.75, 2.84, -1.6, 1.6, paint('#3a6a86'));
  pen.box(-2.2, -1.85, 0.7, 1.6, -0.45, 0.45, WHITE, 'bottom');
  pen.box(-4.3, -3.9, 0.5, 1.25, -0.2, 0.2, DARK);
  const net: [V3, V3] = [[1.45, 1.75, 1.4], [3.3, 0.5, 1.95]];
  if (full) {
    for (const i of range(9)) {
      const t = (i + 0.5) / 9;
      const [u, y] = [mix(4.1, 0.7, t), mix(-0.2, 1.6, t)];
      pen.box(u - 0.03, u + 0.03, y - 0.03, y + 0.06, -0.72, 0.72, STEEL, 'bottom');
      if (i % 2) pen.ball([u - 0.15, y + 0.09, Math.sin(i * 7) * 0.45], 0.13, paint('#3f4d24', 'fabric'), 0.07, 6);
    }
    for (const i of range(14)) pen.ball([-1.05 + ((i * 0.37) % 1.6), 1.42, Math.sin(i * 2.4) * 0.72], 0.2, paint(['#4d5a2b', '#5c4a2c', '#39461f', '#98a09c'][i % 4]!, 'fabric'), 0.13, 6);
    for (const s of [-1, 1]) {
      railing(pen, [[-3.8, 0.7, s * 1.62], [-2.4, 0.7, s * 1.62], [-1.2, 0.7, s * 1.62]], 0.9);
      ring(pen, [-2.4, 1.2, s * 1.68], 0.24, 0.06, paint('#cf5a26'));
      for (const u of [-3, -1, 1]) pen.box(u, u + 0.5, 0.05, 0.4, s * 1.67, s * 1.75, RUBBER);
    }
    pen.tube(range(13).map((k): V3 => [-2 + Math.cos((k / 12) * Math.PI * 2) * 0.02 - 0.3, 1.62 + Math.sin((k / 12) * Math.PI * 2) * 0.2, Math.cos((k / 12) * Math.PI * 2) * 0.2]), 0.02, 5, DARK);
    pen.at([-2.95, 0.7, 0], [1, 0], () => stander(pen, 5, LIME, paint('#c9c6bb', 'fabric'), [-1, 1]));
    pen.at([1.15, 0.7, 1.25], [1, 0.35], () => stander(pen, 8, LIME, paint('#c9c6bb', 'fabric'), [-1, 1]));
    pen.tube(net, 0.02, 5, STEEL);
    pen.at(net[1], [1, 0.2], () => { ring(pen, [0.25, -0.1, 0], 0.27, 0.02, STEEL); });
  } else {
    dot(pen, -2.95, 0, 0.7, 1.7, 5, LIME);
    dot(pen, 1.15, 1.25, 0.7, 1.7, 8, LIME);
  }
  return pen;
}

// ---- A dragon boat with twenty at the paddles, a drummer and someone to steer, 12.4 m.

const DRAGON: Hull = {
  lines: [[-6.2, 0.16, 0.72], [-5, 0.4, 0.5], [-2.5, 0.56, 0.42], [2, 0.57, 0.42], [4.6, 0.4, 0.5], [6.2, 0.08, 0.78]],
  low: -0.2,
  bands: [[0, 0.45, paint('#8f2a22')], [0.45, 0.8, paint('#a8342a')], [0.8, 1, paint('#c0953a')]],
  tuck: 0.7,
  rake: 0.5,
  stern: paint('#a8342a'),
};
const ROWS = range(10).map((i) => 3.6 - i * 0.82);
const TEAM = paint('#c4702a', 'fabric');
const GOLD = paint('#c0953a');

export function drawDragonBoat(full: boolean): Pen {
  const pen = new Pen();
  const stations = drawHull(pen, DRAGON, full ? 22 : 8);
  drawDeck(pen, DRAGON, stations, () => 0.12, 0.85, PLANKS);
  const rows = ROWS;
  if (full) {
    for (const s of [-1, 1]) {
      // Scales along the side.
      for (const i of range(26)) {
        const [u, y, v] = skin(DRAGON, -4.6 + i * 0.36, 0.64, s, 0.012);
        pen.plate(range(5).map((k): P => [u + Math.cos((k / 4) * Math.PI) * 0.16, y - 0.03 + Math.sin((k / 4) * Math.PI) * 0.1]), v, v + s * 0.006, GOLD, null);
      }
      pen.bars(stations.filter((_, i) => i % 2 === 0).map((u) => skin(DRAGON, u, 1, s)), 0.05, 0.04, GOLD);
    }
    for (const u of rows) pen.box(u - 0.12, u + 0.1, 0.34, 0.38, -0.5, 0.5, PLANKS);
    for (const [i, u] of rows.entries()) for (const s of [-1, 1]) {
      pen.at([u, 0.36, s * 0.26], [1, 0], () => paddler(pen, i * 2 + (s > 0 ? 1 : 0), s));
    }
    // Drum and drummer, who faces the crew.
    pen.turned(4.35, 0, [[0.16, 0.2], [0.24, 0.42], [0.24, 0.5], [0.19, 0.74]], 12, paint('#8f2a22'));
    pen.turned(4.35, 0, [[0.2, 0.74], [0, 0.745]], 12, paint('#cbbd9b'));
    pen.at([4.95, 0.52, 0], [-1, 0], () => sitter(pen, 3, TEAM));
    pen.at([-5.15, 0.2, 0], [1, 0], () => stander(pen, 6, TEAM, paint('#c9c6bb', 'fabric'), [1]));
    pen.tube([[-4.6, 1.42, 0.34], [-6.9, -0.25, 0.62]], 0.03, 6, PLANKS);
    pen.at([-6.75, -0.1, 0.6], [1, -0.12], () => pen.box(-0.55, 0.1, -0.25, 0, -0.015, 0.015, PLANKS));
  } else {
    for (const [i, u] of rows.entries()) for (const s of [-1, 1]) dot(pen, u + 0.16, s * 0.26, 0.36, 0.74, i * 2 + (s > 0 ? 1 : 0), TEAM);
    dot(pen, 4.95, 0, 0.5, 0.86, 3, TEAM);
    dot(pen, -5.15, 0, 0.2, 1.7, 6, TEAM);
  }
  dragonHead(pen, full);
  // The tail is a carved board.
  const curl: P[] = [[-5.7, 0.5], [-6.2, 0.55], [-6.5, 0.8], [-6.66, 1.15], [-6.62, 1.5], [-6.75, 1.95]];
  const inside: P[] = [[-6.45, 1.55], [-6.45, 1.15], [-6.3, 0.95], [-6, 0.85], [-5.7, 0.75]];
  pen.plate([...curl, ...inside], -0.05, 0.05, DRAGON.stern);
  return pen;
}

function dragonHead(pen: Pen, full: boolean): void {
  const red = DRAGON.stern;
  pen.tube([[5.6, 0.5, 0], [6.15, 0.75, 0], [6.4, 1.1, 0], [6.55, 1.4, 0]], (t) => mix(0.24, 0.17, t), full ? 9 : 4, red);
  pen.box(6.4, 6.85, 1.3, 1.62, -0.19, 0.19, red);
  pen.box(6.85, 7.3, 1.42, 1.58, -0.15, 0.15, red);
  pen.box(6.8, 7.2, 1.24, 1.31, -0.13, 0.13, GOLD);
  if (!full) return;
  pen.ball([7.3, 1.56, 0], 0.13, GOLD, 0.09, 8);
  for (const s of [-1, 1]) {
    pen.ball([6.78, 1.65, s * 0.13], 0.085, paint('#d2cfc4'), 0.085, 8);
    pen.ball([6.84, 1.66, s * 0.15], 0.045, DARK, 0.045, 6);
    pen.tube([[6.5, 1.6, s * 0.12], [6.3, 1.85, s * 0.17], [6.05, 1.95, s * 0.2]], (t) => mix(0.045, 0.012, t), 6, GOLD);
    pen.tube([[7.28, 1.5, s * 0.1], [7.5, 1.42, s * 0.24], [7.45, 1.2, s * 0.32]], (t) => mix(0.02, 0.006, t), 5, GOLD);
    for (const k of range(4)) pen.box(6.92 + k * 0.1, 6.96 + k * 0.1, 1.35, 1.43, s * 0.12 - 0.015, s * 0.12 + 0.015, paint('#d2cfc4'));
  }
  // Mane.
  for (const k of range(6)) {
    const t = k / 5;
    pen.plate([[mix(6.42, 5.75, t), mix(1.66, 0.75, t)], [mix(6.5, 5.95, t), mix(1.36, 0.6, t)], [mix(6.12, 5.45, t), mix(1.58, 0.95, t)]], -0.02, 0.02, paint('#3f6b52'));
  }
}

/** Leaning forward, both hands towards the paddle on side s. The paddle itself is drawn apart, since it moves. */
function paddler(pen: Pen, n: number, s: number): void {
  const cap = n % 4 === 1 ? paint('#c9c6bb', 'fabric') : undefined;
  pen.at([0, 0, 0], [1, 0], () => {
    const colour = pick(SKIN, n);
    pen.tube([[0, 0.05, 0], [0.12, 0.32, 0], [0.24, 0.55, 0]], (t) => mix(0.14, 0.17, t), 7, TEAM);
    pen.ball([0.34, 0.7, 0], 0.1, colour, 0.125, 8);
    pen.ball([0.32, 0.735, 0], 0.112, cap ?? DARK, 0.105, 8);
    for (const k of [-1, 1]) pen.tube([[0.22, 0.52, k * 0.16], [0.42, 0.45, k * 0.12 + s * 0.12], [0.52, k === s ? 0.28 : 0.62, s * 0.3]], 0.035, 5, colour);
    for (const k of [-1, 1]) pen.tube([[0, 0.05, k * 0.08], [0.36, 0.2, k * 0.1], [0.5, -0.2, k * 0.1]], 0.055, 5, DARK);
  });
}

/** All twenty paddles at once. They go round together, as a crew's should. */
export function drawPaddles(): Pen {
  const pen = new Pen();
  for (const u of ROWS) for (const s of [-1, 1]) {
    const top: V3 = [u + 0.5, 1.0, s * 0.52];
    pen.tube([top, [u + 0.6, 0.12, s * 0.74]], 0.018, 5, PLANKS);
    pen.at([u + 0.6, 0.12, s * 0.74], [1, 0], () => pen.plate([[-0.04, 0], [-0.1, -0.14], [-0.1, -0.42], [0.1, -0.42], [0.1, -0.14], [0.04, 0]], -0.012, 0.012, PLANKS));
    pen.box(u + 0.44, u + 0.56, 0.99, 1.03, s * 0.52 - 0.02, s * 0.52 + 0.02, PLANKS);
  }
  return pen;
}

// ---- A sea kayak, 4.4 m.

export function drawKayak(full: boolean, colour: string, n: number): Pen {
  const pen = new Pen();
  const shell = paint(colour);
  const hull: Hull = {
    lines: [[-2.2, 0.02, 0.32], [-1.4, 0.2, 0.24], [0, 0.31, 0.22], [1.4, 0.2, 0.26], [2.2, 0.02, 0.38]],
    low: -0.1, bands: [[0, 1, shell]], tuck: 0.6, rake: 0.6, sharpStern: true, stern: shell,
  };
  const stations = drawHull(pen, hull, full ? 14 : 4);
  // The deck rises to a ridge.
  for (const s of [-1, 1]) pen.sheet([stations.map((u) => skin(hull, u, 1, s)), stations.map((u): V3 => [u, along(hull.lines, u).top + 0.09 * (1 - Math.abs(u) / 2.2), 0])], shell, [0, -1, 0]);
  const vest = paint('#b8452c', 'fabric');
  if (!full) {
    dot(pen, -0.2, 0, 0.12, 0.84, n, vest);
    return pen;
  }
  pen.turned(-0.15, 0, [[0.3, 0.26], [0.29, 0.34], [0.24, 0.34]], 14, DARK);
  pen.tube([[-0.25, 0.1, 0], [-0.22, 0.4, 0], [-0.17, 0.66, 0]], (t) => mix(0.17, 0.19, t), 8, vest);
  pen.ball([-0.13, 0.84, 0], 0.1, pick(SKIN, n), 0.125, 8);
  pen.ball([-0.15, 0.88, 0], 0.115, pick([paint('#c9c6bb', 'fabric'), DARK], n), 0.1, 8);
  pen.box(-0.09, 0.07, 0.9, 0.915, -0.08, 0.08, pick([paint('#c9c6bb', 'fabric'), DARK], n));
  for (const s of [-1, 1]) pen.tube([[-0.17, 0.62, s * 0.2], [0.02, 0.45, s * 0.32], [0.26, 0.5, s * 0.3]], 0.038, 5, pick(SKIN, n));
  for (const s of [-1, 1]) for (const u of [0.7, 1.1]) pen.bar([u, 0.31, s * 0.2], [u + 0.2, 0.36, 0], 0.012, 0.012, DARK);
  return pen;
}

/** A paddle with a blade at each end, to rock about the middle. */
export function drawKayakPaddle(): Pen {
  const pen = new Pen();
  pen.tube([[0, 0, -0.85], [0, 0, 0.85]], 0.016, 5, DARK);
  for (const s of [-1, 1]) pen.box(-0.012, 0.012, -0.085, 0.085, s < 0 ? -1.25 : 0.82, s < 0 ? -0.82 : 1.25, WHITE);
  return pen;
}
