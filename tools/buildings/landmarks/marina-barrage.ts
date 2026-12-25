/**
 * The pump house and visitor centre of Marina Barrage: a turf-covered spiral round an
 * open court. After three photos: an open hall on round columns by the plaza, teal glass
 * on the curved end, an almost closed panelled wall along the water, and a wide sloping
 * edge of pale concrete under the lawn. The outline is mapped.
 *
 * The real building has two storeys. This one is lower, because the roof has to stay
 * under the mapped paths that people ride on.
 */
import { nearestOn, type Block } from '../city.ts';
import { edgesOf, solid, streetsThrough, type Edge, type Site } from '../generic.ts';
import type { V3 } from '../mesh.ts';
import { centroid, inset, type P, type Ring } from '../shape.ts';
import type { Landmark } from './index.ts';
import { mix, paint } from './kit.ts';

const ID = 'bc14edc3';
const SAIL = 'cd7dbbd3';
const CONCRETE = '#cbc7bc';
const EDGE = paint('#d2cdc1');
const COLUMN = paint('#cdc8bc');
const CEILING = paint('#bcc2cf');
const JOINT = paint('#a7a398');
const FRAME = paint('#5c6265', 'metal');
const PANEL = paint('#c2c5c4', 'metal');
const OPENING = paint('#3c4346');
const GLASS = paint('#c4c6c0', 'lobby');
const TEAL = paint('#5fa39b', 'sheer');
const SLAT = paint('#8a7e72');
const SOLAR = paint('#27303d', 'metal');
const CANVAS = paint('#e6e5df');
const MAST = paint('#d5d8d8', 'metal');

/** The length of wall that gets one window or one stretch of concrete, in metres. */
const BAY = 5.5;
/** How far the edge of the roof sticks out, and how much lower its foot is than the lawn. */
const OUT = 1.7;
const DEEP = 0.85;
/** How far back the wall of the open hall stands behind the edge of the roof. */
const HALL = 7;

type Side = 'hall' | 'water' | 'bridge' | 'slats' | 'court';

/** Which part of the building a wall belongs to, by its middle and direction in tile metres. */
function sideOf([x, z]: P, nx: number, nz: number): Side {
  if (z > 262 && x < 162 && (nz > 0.2 || nx < -0.5)) return 'hall';
  if (x > 162 && z > 222 && nx + nz > 0.6) return 'bridge';
  if (nx > 0.6 && nz < 0.2 && x > 128 && x - z > 20) return 'water';
  if (nx < 0 && nz > 0.6 && x < 130 && x > 60) return 'slats';
  return 'court';
}

/** Whether a path goes through the wall here. Paths over the roof don't count. */
const isCrossed = (block: Block, site: Site, [x, z]: P): boolean =>
  streetsThrough(block, site.city).some((s) => {
    const near = nearestOn(s, x, z);
    return near.y < block.top && near.distance < s.width / 2 + BAY / 2 + 0.6;
  });

/** Pieces that stand out from one length of wall. `from` and `to` are shares of the edge. */
function onWall(site: Site, edge: Edge) {
  const { mesh, details, dx, dz } = site;
  const at = (t: number, out: number): P => [mix(edge.a[0], edge.b[0], t) + edge.nx * out + dx, mix(edge.a[1], edge.b[1], t) + edge.nz * out + dz];
  const strip = (from: number, to: number, low: number, high: number, deep: number, p: typeof FRAME): void => {
    details.box(...at((from + to) / 2, deep / 2), edge.nz, -edge.nx, (to - from) * edge.length, deep, low, high, p, p, true);
  };
  return {
    strip,
    post: (t: number, wide: number, low: number, high: number, deep: number, p: typeof FRAME): void => strip(t - wide / 2 / edge.length, t + wide / 2 / edge.length, low, high, deep, p),
    pane: (from: number, to: number, low: number, high: number, p: typeof FRAME): void => mesh.wall(at(from, 0.06), at(to, 0.06), low, high, p, { storeys: 1 }),
  };
}

function bay(site: Site, edge: Edge, from: number, to: number, y: number, top: number, side: Side, i: number): void {
  const { strip, post, pane } = onWall(site, edge);
  const head = top - DEEP;
  const inside = 0.3 / edge.length;
  const [f, t] = [from + inside, to - inside];
  if (side === 'bridge') {
    // Two bands of teal glass over a dark foot.
    pane(from, to, y + 0.75, head, TEAL);
    strip(from, to, y, y + 0.7, 0.08, OPENING);
    for (const h of [0.7, 1.55]) strip(from, to, y + h, y + h + 0.12, 0.16, FRAME);
    for (let k = 0; k < 4; k++) post(mix(from, to, k / 4), 0.07, y + 0.75, head, 0.14, FRAME);
  } else if (side === 'water') {
    // Metal panels, with a small square opening here and there.
    pane(from, to, y + 0.35, head, PANEL);
    for (let k = 0; k < 3; k++) post(mix(from, to, k / 3), 0.03, y + 0.35, head, 0.1, JOINT);
    strip(from, to, y + 1.4, y + 1.43, 0.1, JOINT);
    for (const k of [0, 1, 2]) if ((i * 7 + k * 5) % 4 < 2) post(mix(from, to, (k + 0.5) / 3), 0.55, y + 1.6, y + 2.15, 0.1, OPENING);
  } else if (side === 'slats') {
    // Glass rooms, with rows of slats over the upper half.
    pane(from, to, y + 0.15, head, GLASS);
    for (let k = 0; k < 4; k++) post(mix(from, to, k / 4), 0.08, y, head, 0.14, FRAME);
    for (let h = 1.45; h < head - y; h += 0.24) strip(from, to, y + h, y + h + 0.1, 0.38, SLAT);
  } else if (side === 'hall' || i % 3 !== 2) {
    pane(f, t, y + 0.2, head, GLASS);
    for (let k = 0; k <= 3; k++) post(mix(f, t, k / 3), 0.09, y + 0.2, head, 0.16, FRAME);
    strip(f, t, y + 0.14, y + 0.26, 0.16, FRAME);
  } else {
    post(to, 0.04, y, head, 0.02, JOINT);
  }
}

/** The outline with its corners at the hall drawn back, so that the walls stand behind the columns. */
function wallLine(ring: Ring, site: Site): { line: Ring; open: boolean[] } {
  const back = inset(ring, HALL);
  const open = ring.map((a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return sideOf([(a[0] + b[0]) / 2 + site.dx, (a[1] + b[1]) / 2 + site.dz], -(b[1] - a[1]) / l, (b[0] - a[0]) / l) === 'hall';
  });
  // A corner moves back only if both of its walls belong to the hall.
  return { line: ring.map((p, i) => (open[i] && open[(i - 1 + ring.length) % ring.length] ? back[i]! : p)), open };
}

function barrage(block: Block, site: Site): boolean {
  if (!block.feature.id.startsWith(ID)) return false;
  const { mesh, dx, dz } = site;
  const { ground, top } = block;
  const outline = block.ring;
  const { line, open } = wallLine(outline, site);
  // From here on the building is what stands on the ground, and that is what stops the bike.
  block.ring = line;
  // Drawn as a canopy, the walls and roof get no shop fronts, doors, pipes or planters.
  solid({ ...block, look: { ...block.look, kind: 'canopy' } }, site);

  let count = 0;
  for (const edge of edgesOf(line, block, site.city)) {
    if (edge.hidden > -Infinity) continue;
    const n = Math.max(1, Math.round(edge.length / BAY));
    for (let i = 0; i < n; i++, count++) {
      const middle: P = [mix(edge.a[0], edge.b[0], (i + 0.5) / n), mix(edge.a[1], edge.b[1], (i + 0.5) / n)];
      if (isCrossed(block, site, middle) || edge.length < 1) continue;
      bay(site, edge, i / n, (i + 1) / n, ground, top, sideOf([middle[0] + dx, middle[1] + dz], edge.nx, edge.nz), count);
    }
  }

  // The edge of the roof: a sloping band of concrete all round.
  const wide = inset(outline, -OUT);
  const at = ([x, z]: P, y: number): V3 => [x + dx, y, z + dz];
  outline.forEach((a, i) => {
    const j = (i + 1) % outline.length;
    const [b, c, d] = [outline[j]!, wide[i]!, wide[j]!];
    if (Math.hypot(c[0] - a[0], c[1] - a[1]) > OUT * 2.2 || Math.hypot(d[0] - b[0], d[1] - b[1]) > OUT * 2.2) return;
    mesh.panel(at(a, top - DEEP), at(b, top - DEEP), at(d, top - 0.3), at(c, top - 0.3), EDGE);
    mesh.panel(at(c, top - 0.3), at(d, top - 0.3), at(d, top - 0.02), at(c, top - 0.02), EDGE);
    mesh.panel(at(c, top - 0.02), at(d, top - 0.02), at(b, top - 0.02), at(a, top - 0.02), EDGE);
    if (!open[i]) return;
    // The roof and ceiling over the open hall.
    const [p, q] = [line[i]!, line[j]!];
    mesh.panel(at(a, top), at(b, top), at(q, top), at(p, top), paint(block.look.roofColour, 'planting', 'planting'));
    mesh.panel(at(p, top - DEEP), at(q, top - DEEP), at(b, top - DEEP), at(a, top - DEEP), CEILING);
  });

  // Two rows of round columns.
  const free = (p: P): boolean => site.city.streetsNear(...p, 9).every((s) => s.level !== 0 || nearestOn(s, ...p).distance > s.width / 2 + 0.8);
  outline.forEach((a, i) => {
    if (!open[i]) return;
    const j = (i + 1) % outline.length;
    const n = Math.max(1, Math.round(Math.hypot(outline[j]![0] - a[0], outline[j]![1] - a[1]) / 6));
    for (const row of [0.12, 0.6]) {
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n;
        const [e, f] = [i, j].map((m): P => [mix(outline[m]![0], line[m]![0], row), mix(outline[m]![1], line[m]![1], row)]) as [P, P];
        const p: P = [mix(e[0], f[0], t), mix(e[1], f[1], t)];
        if (!free(p)) continue;
        const [x, z] = [p[0] + dx, p[1] + dz];
        mesh.turned(x, z, [[0.33, ground - 0.2], [0.33, top - DEEP + 0.02]], 12, COLUMN);
        site.blockers.circles.push([x, z, 0.33, ground - 0.5, top - DEEP]);
      }
    }
  });
  return true;
}

/** What stands on the lawn: a white sail near the bridge, and a field of solar panels over the hall. */
function onTheRoof(site: Site): void {
  const { mesh, details } = site;
  const lawn = 3 + 3.4;
  const above = (x: number, z: number): boolean => site.city.streetsNear(x - site.dx, z - site.dz, 12).every((s) => s.level < 1 || nearestOn(s, x - site.dx, z - site.dz).distance > s.width / 2 + 0.6);
  const [cx, cz] = centroid(site.city.outline('125_114', SAIL));
  // Three low corners and one high one, hollow between them.
  const [ux, uz] = [0.55, 0.835];
  const corner = (u: number, v: number, h: number): V3 => [cx + ux * u - uz * v, lawn + h, cz + uz * u + ux * v];
  const corners = [corner(-9, -3.2, 2.7), corner(8, -5, 3.2), corner(11, 3.5, 6.8), corner(-6, 5, 2.9)] as const;
  const rows = Array.from({ length: 9 }, (_, i) => Array.from({ length: 9 }, (_, j): V3 => {
    const [s, t] = [i / 8, j / 8];
    const [a, b, c, d] = corners;
    const p = [0, 1, 2].map((k) => mix(mix(a[k]!, b[k]!, s), mix(d[k]!, c[k]!, s), t)) as V3;
    const pull = 0.16 * (Math.sin(Math.PI * s) * (1 - 2 * t) * Math.abs(1 - 2 * t));
    return [p[0] - uz * pull * 8, p[1] - Math.sin(Math.PI * s) * Math.sin(Math.PI * t) * 0.9, p[2] + ux * pull * 8];
  }));
  mesh.sheet(rows, CANVAS, [1, 1], true);
  for (const [x, h, z] of corners) if (above(x, z)) mesh.tube([[x, lawn - 0.1, z], [x, h, z]], 0.09, 6, MAST);

  for (let row = 0; row < 7; row++) {
    for (let k = 0; k < 9; k++) {
      const [x, z] = [123 + k * 2.3 + row * 1.1, 281 + row * 2.4 + k * 1.05];
      if (!above(x, z)) continue;
      const [vx, vz] = [0.91, 0.415];
      const p = (u: number, v: number, h: number): V3 => [x + vx * u - vz * v, lawn + h, z + vz * u + vx * v];
      details.panel(p(-1.05, 0.8, 0.35), p(1.05, 0.8, 0.35), p(1.05, -0.8, 0.75), p(-1.05, -0.8, 0.75), SOLAR);
      details.panel(p(1.05, 0.8, 0.33), p(-1.05, 0.8, 0.33), p(-1.05, -0.8, 0.73), p(1.05, -0.8, 0.73), MAST);
      for (const u of [-0.8, 0.8]) details.tube([p(u, -0.6, 0), p(u, -0.6, 0.7)], 0.03, 3, MAST);
    }
  }
}

export default {
  draw: barrage,
  models: [{ name: 'Marina Barrage roof', tile: '125_114', build: onTheRoof }],
  corrections: {
    [ID]: {
      height: 3.4,
      look: { wall: 'plain', street: null, colour: CONCRETE, roofColour: '#7f9a55', green: true },
      why: 'Marina Barrage: people ride on its green roof, 6.5 m up',
    },
    [SAIL]: { hide: true, why: 'The sail on the roof of Marina Barrage, modelled by hand' },
  },
} satisfies Landmark;
