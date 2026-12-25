/**
 * The pavilions, pergolas and covered walks of Gardens by the Bay. The map has their
 * outlines but few heights, and the usual builder turned them into houses and small
 * office blocks. Outlines are mapped. Heights, roof shapes and materials are estimated.
 */
import { evenly, smooth } from '../../../src/modules/gardens/layout.ts';
import { svy21ToWorld } from '../../../src/world/grid.ts';
import type { Correction, Street } from '../city.ts';
import { nearestOn } from '../city.ts';
import type { Site } from '../generic.ts';
import type { V3 } from '../mesh.ts';
import { area, boundingBox, centroid, circle, contains, inset, type P, type Ring } from '../shape.ts';
import type { Landmark, Model } from './index.ts';
import { groundAt, mix, paint, resample } from './kit.ts';

const TIMBER = paint('#8a6a4a');
const TIMBER_DARK = paint('#6b5038');
const SLATS = paint('#a98560');
const SHINGLES = paint('#6f5a48', 'tiles');
const STEEL = paint('#c9ccc9');
const EDGE = paint('#d4d2c8');
const SEAT = paint('#b8ad9b');
const GREEN = paint('#5b7f42', 'planting', 'planting');
const CLIMBERS = paint('#4f7a3c', 'planting', 'planting');

/** Paths on the ground and on the small arched bridges, but not the skyway far above or tunnels below. */
const isLow = (s: Street): boolean => s.level >= 0 && Math.min(...s.points.map((p) => p[1])) < 5;

/** Whether something 0.3 m wide can stand here without being in the way of a path. */
function clear(site: Site, [x, z]: P, room = 0.45): boolean {
  const [wx, wz] = [x - site.dx, z - site.dz];
  return site.city.streetsNear(wx, wz, 9).every((s) => !isLow(s) || nearestOn(s, wx, wz).distance > s.width / 2 + room);
}

/** Lowest ground under an outline. Everything here stands on level land. */
const footing = (site: Site, ring: Ring): number => Math.max(...ring.map(([x, z]) => groundAt(site, x, z)));

/** A round post, on a small stone foot unless it may stand in water. */
function post(site: Site, at: P, y: number, top: number, radius = 0.11, p = TIMBER_DARK, foot = true): void {
  if (!clear(site, at)) return;
  site.mesh.turned(at[0], at[1], [[radius, y - (foot ? 1 : 4)], [radius, top]], 7, p);
  if (foot) site.details.turned(at[0], at[1], [[radius * 1.9, y], [radius * 1.7, y + 0.28], [radius, y + 0.3]], 7, SEAT);
}

/** A bench along a line, open underneath. */
function bench(site: Site, a: P, b: P, y: number): void {
  const mid: P = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  if (![a, b, mid].every((p) => clear(site, p, 0.7))) return;
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [ux, uz] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  site.mesh.box(...mid, ux, uz, l, 0.42, y + 0.38, y + 0.46, TIMBER, TIMBER, true);
  for (const k of [-1, 1]) site.mesh.box(mid[0] + ux * k * (l / 2 - 0.3), mid[1] + uz * k * (l / 2 - 0.3), ux, uz, 0.14, 0.36, y - 0.1, y + 0.38, SEAT);
}

/** Sloping sides from one outline up to another, with a boarded ceiling. */
function hipped(site: Site, ring: Ring, eaves: number, rise: number, tiles = SHINGLES): void {
  const { mesh, details } = site;
  const middle = centroid(ring);
  const wide = inset(ring, -0.75);
  mesh.prism(wide, eaves - 0.12, eaves, TIMBER, TIMBER, true);
  mesh.pyramid(wide, eaves, [middle[0], eaves + rise, middle[1]], tiles);
  details.turned(...middle, [[0.14, eaves + rise - 0.2], [0.18, eaves + rise + 0.05], [0.03, eaves + rise + 0.5]], 6, TIMBER_DARK);
  // Rafters under the eaves.
  resample(wide, Math.max(12, Math.round(area(wide) ** 0.5 * 3))).forEach(([x, z]) => {
    const [dx, dz] = [middle[0] - x, middle[1] - z];
    const l = Math.hypot(dx, dz);
    details.box(x + (dx / l) * 0.75, z + (dz / l) * 0.75, dx / l, dz / l, 1.5, 0.07, eaves - 0.24, eaves - 0.12, TIMBER_DARK, TIMBER_DARK, true);
  });
}

/** A small square shelter with a bench on the sides that no path uses. */
function hut(site: Site, ring: Ring): void {
  const y = footing(site, ring);
  const line = inset(ring, 0.35);
  for (const p of line) post(site, p, y, y + 2.75, 0.1);
  line.forEach((a, i) => {
    const b = line[(i + 1) % line.length]!;
    if (i % 2 || Math.hypot(b[0] - a[0], b[1] - a[1]) < 2.4) return;
    bench(site, [mix(a[0], b[0], 0.14), mix(a[1], b[1], 0.14)], [mix(a[0], b[0], 0.86), mix(a[1], b[1], 0.86)], y);
  });
  hipped(site, ring, y + 2.8, 1.5);
}

/** A larger hall on posts, with a second, smaller roof on top to let the heat out. */
function hall(site: Site, ring: Ring): void {
  const y = footing(site, ring);
  for (const p of resample(inset(ring, 0.6), 14)) post(site, p, y, y + 3.6, 0.16);
  hipped(site, ring, y + 3.7, 3.4);
  const middle = centroid(ring);
  const small = ring.map(([x, z]): P => [mix(middle[0], x, 0.42), mix(middle[1], z, 0.42)]);
  site.mesh.walls(small, y + 5.6, y + 6.7, SLATS);
  const over = inset(small, -0.8);
  site.mesh.prism(over, y + 6.6, y + 6.72, TIMBER, TIMBER, true);
  site.mesh.pyramid(over, y + 6.72, [middle[0], y + 8.9, middle[1]], SHINGLES);
}

/** A leaf-shaped roof that rises to a rib along its middle. */
function leaf(site: Site, ring: Ring): void {
  const { mesh } = site;
  const y = footing(site, ring);
  const n = 28;
  const line = resample(inset(ring, -0.35), n);
  const { cx, cz, ux, uz, along } = boundingBox(ring);
  // Each rim point rises towards the nearest place on the rib.
  const lift = ([x, z]: P): number => 2.75 + 0.55 * Math.abs(((x - cx) * ux + (z - cz) * uz) / along);
  const rib = ([x, z]: P): V3 => {
    const u = Math.max(-0.72, Math.min(0.72, ((x - cx) * ux + (z - cz) * uz) / along)) * along;
    return [cx + ux * u, y + 3.75 + 0.35 * Math.abs(u / along), cz + uz * u];
  };
  const loop = [...line, line[0]!];
  const row = (t: number, drop: number): V3[] => loop.map((p) => {
    const [rx, ry, rz] = rib(p);
    const s = 1 - (1 - t) ** 1.8;
    return [mix(p[0], rx, t), mix(y + lift(p), ry, s) - drop, mix(p[1], rz, t)];
  });
  mesh.sheet([0, 0.2, 0.45, 0.7, 1].map((t) => row(t, 0)), GREEN, [4, 1]);
  mesh.sheet([1, 0.7, 0.45, 0.2, 0].map((t) => row(t, 0.14)), SLATS, [8, 1]);
  mesh.sheet([row(0, 0.14), row(0, 0)], TIMBER);
  for (const p of resample(inset(ring, 0.7), 5)) post(site, p, y, y + 3.05, 0.09, STEEL);
}

/** Posts and beams with climbers on top, along the outline's long sides. */
function pergola(site: Site, ring: Ring): void {
  const { mesh, details } = site;
  const y = footing(site, ring);
  const { cx, cz, ux, uz, along, across } = boundingBox(ring);
  const at = (u: number, v: number): P => [cx + ux * u - uz * v, cz + uz * u + ux * v];
  // A covered bridge rises with the deck under it.
  const decks = site.city.streetsNear(cx - site.dx, cz - site.dz, along).filter(isLow).flatMap((s) => s.points)
    .filter(([x, , z]) => contains(ring, x + site.dx, z + site.dz)).map((p) => p[1]);
  const top = Math.max(y, ...decks) + 2.9;
  const side = across - 0.25;
  const bays = Math.max(2, Math.round((along * 2) / 3.2));
  for (let i = 0; i <= bays; i++) {
    const u = mix(-along + 0.2, along - 0.2, i / bays);
    for (const v of [-side, side]) post(site, at(u, v), y, top, 0.1, TIMBER_DARK, false);
  }
  for (const v of [-side, side]) mesh.box(...at(0, v), ux, uz, along * 2 + 0.5, 0.14, top, top + 0.22, TIMBER, TIMBER, true);
  const beams = Math.round((along * 2) / 0.65);
  for (let i = 0; i <= beams; i++) {
    details.box(...at(mix(-along, along, i / beams), 0), -uz, ux, across * 2 + 0.7, 0.07, top + 0.22, top + 0.38, TIMBER, TIMBER, true);
  }
  // Climbers lie in uneven clumps, so light still falls through between them.
  const clumps = Math.round(along * 1.1);
  for (let i = 0; i < clumps; i++) {
    const wave = Math.sin(i * 2.4 + cx);
    const [x, z] = at(mix(-along + 0.8, along - 0.8, i / Math.max(1, clumps - 1)), wave * across * 0.5);
    mesh.turned(x, z, [[0.95, top + 0.3], [1.1 + 0.25 * wave, top + 0.46], [0.6, top + 0.72], [0.02, top + 0.8]], 8, CLIMBERS, [3, 1]);
  }
}

/** Where the roof of a covered walk needs support: along both edges, and never on a path or in a building. */
function supports(site: Site, ring: Ring, gap: number, inward: number): P[] {
  const n = Math.max(4, Math.round(ring.reduce((sum, p, i) => sum + Math.hypot(ring[(i + 1) % ring.length]![0] - p[0], ring[(i + 1) % ring.length]![1] - p[1]), 0) / gap));
  return resample(inset(ring, inward), n).filter((p) => contains(ring, ...p) && clear(site, p));
}

/** A thin flat roof on slim steel posts. */
function walk(site: Site, ring: Ring, height: number, planted: boolean): void {
  const { mesh, details } = site;
  const y = footing(site, ring);
  const top = y + height;
  mesh.walls(ring, top - 0.26, top, EDGE);
  mesh.floor(ring, top, planted ? GREEN : paint('#b9b8b0', 'metal'));
  mesh.floor(ring, top - 0.26, SLATS, [], true);
  for (const [x, z] of supports(site, ring, 6, 0.8)) mesh.turned(x, z, [[0.09, y - 1], [0.09, top - 0.26]], 7, STEEL);
  details.walls(inset(ring, -0.05), top - 0.05, top + 0.05, STEEL);
}

/**
 * The roofs between the two domes: long pale leaves that lie side by side at the bay end
 * and fan out towards the gardens. Each line runs down the middle of one leaf, in world
 * metres on the national grid, with half its greatest width and its height above the ground.
 */
const LEAVES: { line: P[]; half: number; height: number }[] = [
  { line: [[31586, 29650], [31573, 29637], [31556, 29619], [31533, 29605.5], [31506, 29598.5]], half: 5.8, height: 7.9 },
  { line: [[31588, 29649], [31575, 29628], [31557, 29607], [31530, 29592], [31505, 29568]], half: 6, height: 9.3 },
  { line: [[31590, 29648], [31578, 29622], [31568, 29599], [31564, 29575], [31573, 29545], [31569, 29528]], half: 5.8, height: 10.7 },
  { line: [[31592, 29647], [31583, 29622], [31576, 29598], [31574, 29577], [31582, 29562], [31604, 29545]], half: 5.6, height: 9.5 },
  { line: [[31594, 29644], [31588, 29624], [31581.5, 29606], [31580, 29588], [31585, 29570], [31592, 29557]], half: 4, height: 8.2 },
];
const LEAF_TOP = paint('#cdd0cb', 'metal');
/** The gutter along both edges, which sets one leaf off from the next. */
const GUTTER = paint('#7f8684', 'metal');

function canopy(site: Site, ring: Ring): void {
  const { mesh, details } = site;
  const y = footing(site, ring);
  for (const { line, half, height } of LEAVES) {
    const middle = curve(line.map(([e, n]): P => {
      const { x, z } = svy21ToWorld(e, n);
      return [x + site.dx, z + site.dz];
    }), 44);
    const n = middle.length - 1;
    const side = middle.map((_, i): P => {
      const [a, b] = [middle[Math.max(0, i - 1)]!, middle[Math.min(n, i + 1)]!];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
    });
    // Blunt at the bay, widest a third of the way along, and drawn out to a point.
    const wide = (t: number): number => half * (0.12 + 0.88 * Math.sin(Math.PI * Math.min(1, 0.16 + 0.84 * t) ** 0.8) ** 0.75);
    const top = (t: number): number => y + height + 0.9 * Math.sin(Math.PI * t) - 2.4 * Math.max(0, (t - 0.62) / 0.38) ** 1.6;
    const across = [-1, -0.6, -0.2, 0.2, 0.6, 1];
    const row = (k: number, drop: number): V3[] => middle.map((p, i): V3 => {
      const t = i / n;
      // A shallow curve from edge to edge, with thin edges.
      const w = wide(t) * k;
      return [p[0] + side[i]![0] * w, top(t) + 0.55 * (1 - k * k) - drop * (1 - 0.7 * k * k), p[1] + side[i]![1] * w];
    });
    mesh.sheet([-0.9, -0.6, -0.2, 0.2, 0.6, 0.9].map((k) => row(k, 0)), LEAF_TOP, [1, 24]);
    for (const edge of [[-1, -0.9], [0.9, 1]]) mesh.sheet(edge.map((k) => row(k, 0.05)), GUTTER);
    mesh.sheet([...across].reverse().map((k) => row(k, 0.5)), SLATS, [2, 24]);
    mesh.sheet([row(-1, 0.5), row(-1, 0)], EDGE);
    mesh.sheet([row(1, 0), row(1, 0.5)], EDGE);
    // Posts that branch near the top, in pairs where the roof is wide.
    for (let i = 5; i < n - 1; i += 6) {
      const t = i / n;
      for (const k of wide(t) > 4 ? [-0.55, 0.55] : [0]) {
        const at: P = [middle[i]![0] + side[i]![0] * wide(t) * k, middle[i]![1] + side[i]![1] * wide(t) * k];
        if (!contains(ring, ...at) || !clear(site, at, 0.7)) continue;
        const under = top(t) - 0.1;
        mesh.turned(...at, [[0.2, y - 1], [0.15, under - 3.2]], 9, STEEL);
        for (let b = 0; b < 4; b++) {
          const a = Math.PI / 4 + (b * Math.PI) / 2;
          mesh.tube([[at[0], under - 3.3, at[1]], [at[0] + Math.cos(a) * 1.4, under, at[1] + Math.sin(a) * 1.4]], 0.08, 5, STEEL);
        }
      }
    }
    // Slim downlights along the ceiling.
    for (let i = 3; i < n; i += 3) details.prism(circle(...middle[i]!, 0.14, 8), top(i / n) - 0.03, top(i / n) + 0.08, paint('#e0d8c4'), undefined, true);
  }
}

/** Even points on a smooth curve through a few places. */
function curve(line: P[], count: number): P[] {
  return evenly(smooth(line, 8), smoothLength(line) / count);
}
const smoothLength = (line: P[]): number => smooth(line, 8).reduce((sum, p, i, all) => sum + (i ? Math.hypot(p[0] - all[i - 1]![0], p[1] - all[i - 1]![1]) : 0), 0);

type Build = (site: Site, ring: Ring) => void;
const low: Build = (site, ring) => walk(site, ring, 4.7, true);
const glassy: Build = (site, ring) => walk(site, ring, 6.4, false);

const PAVILIONS: [string, Build, string[]][] = [
  ['122_113', pergola, ['5de092b3']],
  ['122_114', hut, ['22fa8900', '43143480', '7efb6f12', '8c29e5c9', '3b5511ce']],
  ['122_114', leaf, ['2539b714', '3b0c3dff', '5bef06c3', '78d8c781', 'fb310c4c', '3241edc5', '3a599d2c', '84c4cf81', 'a11ede7c']],
  ['122_114', pergola, ['7bdc0146', '9607ed26', 'cfabb28f']],
  ['122_114', hall, ['fe095a3f']],
  ['122_115', hut, ['82a9b180', '900eba63', 'c8ab4c41', 'ea1b700c', '7d3aaec2', '81d75bd4', '6fc1c66b']],
  ['122_115', leaf, ['8e6c55d9', 'de8aec32']],
  ['122_115', pergola, ['c8b655ad', '64321ce6']],
  ['123_114', hut, ['b8561ffa', '51ec1637', '1397f80e', '219a57c8', '2bb937b0', '418805ca', '438bf963', '62a82929', 'ac406d34', 'ed779213', 'fe5d09d1']],
  ['123_114', pergola, ['2e8ac804', 'f7ee95bd']],
  ['123_114', low, ['2afc6d2a']],
  ['123_115', hut, ['106fb19a', 'b385dff9', 'f55729c3']],
  ['123_115', pergola, ['57b960e5', '9244cd19']],
  ['123_115', glassy, ['172fb615']],
  ['123_115', canopy, ['7beebe73']],
  ['123_115', low, ['b6262bfe']],
  ['124_115', hut, ['a71c06cd']],
  ['124_115', low, ['6d430f64']],
];

/** Real buildings: single-storey and glazed, under planted roofs. */
const LODGES: Record<string, number> = {
  '1e075e8c': 4.4, '420d07df': 4.4, '22d05ccf': 4.2, '106654b7': 4.6, '485235d1': 3.9, a3c4762d: 4.4, edbf68f7: 4.4, ef622960: 4.4, '97b504c6': 4.4,
  '6dfe48e6': 5.6, fd780cce: 5.6, '94c307b4': 4.4, '278a650a': 4.4, '712fa0a7': 4.6, c4579c07: 5,
};
const lodge = (height: number): Correction => ({
  height,
  look: { kind: 'block', wall: 'lobby', street: null, colour: '#a99a80', accent: 'timber', roof: 'flat', green: true },
  why: 'A low garden building. The guessed height copied the Supertrees or the domes nearby',
});

/** Mapped as buildings, but drawn by src/modules/gardens or only a patch of paving. */
const GONE: Record<string, string> = {
  '1b8b44e0': 'Supertree of the Golden Garden, drawn by the gardens module',
  '67af0047': 'Supertree of the Golden Garden, drawn by the gardens module',
  '5d8a43c9': 'Supertree of the Golden Garden, drawn by the gardens module',
  '57f6a306': 'The floor under the three Supertrees of the Silver Garden',
  '25c02822': 'A paved clearing, not a building',
  dd1dec8d: 'A raised path, not a building',
  '000f0ecd': 'A platform at ground level, not a building',
};

const corrections: Record<string, Correction> = {};
for (const [, , ids] of PAVILIONS) for (const id of ids) corrections[id] = { hide: true, why: 'A garden pavilion, modelled by hand' };
for (const [id, height] of Object.entries(LODGES)) corrections[id] = lodge(height);
for (const [id, why] of Object.entries(GONE)) corrections[id] = { hide: true, why };

export default {
  models: PAVILIONS.flatMap(([tile, draw, ids]) =>
    ids.map((id): Model => ({ name: `Gardens pavilion ${id}`, tile, build: (site) => draw(site, site.city.outline(tile, id)) }))),
  corrections,
} satisfies Landmark;
