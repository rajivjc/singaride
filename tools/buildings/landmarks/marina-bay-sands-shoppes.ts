/**
 * The Shoppes at Marina Bay Sands and what stands behind and in front of them:
 * the petal roofs of the theatres, casino and convention centre, the rain oculus
 * and the crystal pavilion on the water. Outlines, and the height of every petal,
 * are from the map. How each petal curves is an estimate.
 */
import { shop } from '../../shopfronts/kit.ts';
import { nearestOn } from '../city.ts';
import type { Site } from '../generic.ts';
import type { Paint, V3 } from '../mesh.ts';
import { centroid, circle, contains, inset, orient, type P, type Ring } from '../shape.ts';
import type { Landmark } from './index.ts';
import { ball, groundAt, mix, paint, steps } from './kit.ts';
import { setBack } from './marina-bay-sands-avenue.ts';

/** See material.ts: glass without blinds and lamps. */
const CALM = 127;
const WHITE = paint('#d9dad6');
const SOFFIT = paint('#b9bbb8');
const STEELWORK = paint('#ccd1d2');
const PETAL = paint('#d6d7d2', 'metal');
/** Panels with joints, for the underside of the big canopy. */
const CEILING = paint('#c4c6c2', 'metal');
const LAMP = paint('#fff1d2');
const FOYER = paint('#b9c2c4', 'foyer', 'aluminium');
const SHOPS = paint('#c6c3ba', 'lobby', 'aluminium', 18);
const UPPER = paint('#9fb4bc', 'curtain', 'aluminium', CALM);
const CLERESTORY = paint('#58656b', 'fins', 'charcoal', CALM);
const CANOPY = paint('#d3d5d3', 'metal');
const CABLE = paint('#c2c7c8');
const GREENS = ['#4c7a3f', '#5a8646', '#3f6b37'].map((c) => paint(c, 'planting', 'planting'));
const VAULT = paint('#b3c4c9', 'greenhouse', 'white', CALM);
const PODIUM = 19;
const FRONT = 11.8;

const lerp = (a: P, b: P, t: number): P => [mix(a[0], b[0], t), mix(a[1], b[1], t)];
const distance = (a: P, b: P): number => Math.hypot(a[0] - b[0], a[1] - b[1]);

function spaced(line: P[], n: number): P[] {
  const at = [0];
  for (let i = 1; i < line.length; i++) at.push(at[i - 1]! + distance(line[i]!, line[i - 1]!));
  let k = 1;
  return steps(n).map((t) => {
    const d = t * at.at(-1)!;
    while (k < line.length - 1 && at[k]! < d) k++;
    return lerp(line[k - 1]!, line[k]!, (d - at[k - 1]!) / (at[k]! - at[k - 1]! || 1));
  });
}

/** Outward directions along a line that has the building on its left, looking along it. */
function outwards(line: P[]): P[] {
  return line.map((_, i) => {
    const a = line[Math.max(0, i - 1)]!;
    const b = line[Math.min(line.length - 1, i + 1)]!;
    const l = distance(a, b) || 1;
    return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
  });
}

const nearest = (ring: Ring, q: P): number => ring.reduce((best, p, i) => (distance(p, q) < distance(ring[best]!, q) ? i : best), 0);
function walk(ring: Ring, from: number, to: number): P[] {
  const out: P[] = [];
  for (let i = from; ; i = (i + 1) % ring.length) {
    out.push(ring[i]!);
    if (i === to) return out;
  }
}

// --- Petal roofs --------------------------------------------------------------

/** One petal: a long strip that rises from the bay side, crests and falls away behind. */
function petal(site: Site, ring: Ring, ground: number, height: number, crest: P): void {
  const { mesh } = site;
  // The two short ends are the edges furthest to either side along the strip.
  let [far, a, b] = [0, ring[0]!, ring[1]!];
  for (const p of ring) for (const q of ring) if (distance(p, q) > far) [far, a, b] = [distance(p, q), p, q];
  if (a[0] > b[0]) [a, b] = [b, a];
  const [ux, uz] = [(b[0] - a[0]) / far, (b[1] - a[1]) / far];
  const along = ring.map((p, i) => {
    const q = ring[(i + 1) % ring.length]!;
    return ((p[0] + q[0]) / 2) * ux + ((p[1] + q[1]) / 2) * uz;
  });
  const eastEnd = along.indexOf(Math.max(...along));
  const westEnd = along.indexOf(Math.min(...along));
  const next = (i: number): number => (i + 1) % ring.length;
  const n = 12;
  const north = spaced(walk(ring, next(eastEnd), westEnd).reverse(), n);
  const south = spaced(walk(ring, next(westEnd), eastEnd), n);
  const top = (t: number): number => ground + height - (t < 0.4 ? 4 * ((0.4 - t) / 0.4) ** 2 : 6 * ((t - 0.4) / 0.6) ** 2);
  const at = (i: number, side: number, drop = 0): V3 => {
    const p = lerp(south[i]!, north[i]!, side);
    return [p[0], top(i / n) - drop + (side - 0.5) * tilt, p[1]];
  };
  const all = steps(n).map((t) => Math.round(t * n));
  // Each petal tips up on the side away from the highest one, so the row reads as a sawtooth.
  const tilt = (distance(north[4]!, crest) > distance(south[4]!, crest) ? 1 : -1) * 2.2;
  const wide = distance(south[4]!, north[4]!);
  mesh.sheet([0, 1].map((s) => all.map((i) => at(i, s))), PETAL, [far / 3, wide / 3]);
  // Edge beams, and glass under them down to the podium.
  for (const [side, order] of [[0, all], [1, [...all].reverse()]] as const) {
    mesh.sheet([0.9, 0].map((d) => order.map((i) => at(i, side, d))), WHITE);
    const inner = order.filter((i) => i > 0);
    for (let k = 0; k + 1 < inner.length; k++) {
      const [p, q] = [at(inner[k]!, side ? 0.97 : 0.03, 0.8), at(inner[k + 1]!, side ? 0.97 : 0.03, 0.8)];
      const low = ground + PODIUM - 0.5;
      mesh.panel([p[0], low, p[2]], [q[0], low, q[2]], q, p, CLERESTORY);
    }
  }
  // The bay end overhangs its glass.
  mesh.quad(at(0, 1, 0.9), at(0, 0, 0.9), at(0, 0), at(0, 1), WHITE);
  mesh.quad(at(0, 1, 0.9), at(1, 1, 0.9), at(1, 0, 0.9), at(0, 0, 0.9), SOFFIT);
  const [p, q] = [at(1, 1, 0.9), at(1, 0, 0.9)];
  mesh.panel([p[0], ground + PODIUM - 0.5, p[2]], [q[0], ground + PODIUM - 0.5, q[2]], q, p, UPPER);
  mesh.quad(at(n, 0, 0.9), at(n, 1, 0.9), at(n, 1), at(n, 0), WHITE);
  const [r, s] = [at(n, 0, 0.9), at(n, 1, 0.9)];
  mesh.panel([r[0], ground + PODIUM - 0.5, r[2]], [s[0], ground + PODIUM - 0.5, s[2]], s, r, CLERESTORY);
}

const roofs = (tile: string, id: string, heights: number[]) => (site: Site): void => {
  const ground = 3;
  const crest = centroid(site.city.outline(tile, id, heights.indexOf(Math.max(...heights))));
  heights.forEach((h, part) => {
    if (h) petal(site, site.city.outline(tile, id, part), ground, h, crest);
  });
};

/** Top of the shops' glass. The dark band with their names takes the next 0.7 m. */
const GLASS = 3.8;
const NAMES = '#2b2e30';

const onPath = ({ city, dx, dz }: Site, x: number, z: number, room: number): boolean =>
  city.streetsNear(x - dx, z - dz, 20).some((s) => nearestOn(s, x - dx, z - dz).distance < s.width / 2 + room);

/** A shop in one bay of a wall, with a white band above its name. */
function tenant(site: Site, a: P, b: P, ground: number, top: number, n: number): void {
  const l = distance(a, b);
  const [nx, nz] = [(-(b[1] - a[1]) / l) * 0.05, ((b[0] - a[0]) / l) * 0.05];
  const v = (p: P, h: number): V3 => [p[0] + nx, ground + h, p[1] + nz];
  const low = GLASS + 0.7;
  site.mesh.quad(v(a, low), v(b, low), v(b, top), v(a, top), WHITE);
  shop(site, { key: `shoppes/${n}`, a, b, floor: ground, head: ground + GLASS, mall: NAMES });
}

/** A way into the mall: a tall glass front in a white portal, with a canopy over sliding doors. */
function entrance({ mesh, details }: Site, a: P, b: P, ground: number): void {
  const l = distance(a, b);
  const [ux, uz] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  const at = (s: number, d: number): P => [a[0] + ux * s - uz * d, a[1] + uz * s + ux * d];
  const box = (into: Site['mesh'], s: number, d: number, along: number, across: number, low: number, high: number, p: Paint): void =>
    into.box(...at(s, d), ux, uz, along, across, ground + low, ground + high, p, p, true);
  mesh.wall(a, b, ground, ground + 5.2, FOYER, { storeys: 1 });
  for (const s of [0.25, l - 0.25]) box(mesh, s, 0.35, 0.5, 0.7, 0, 5.2, WHITE);
  box(mesh, l / 2, 0.35, l, 0.7, 4.7, 5.2, WHITE);
  box(mesh, l / 2, 1.2, l - 1, 2.4, 3.1, 3.32, STEELWORK);
  // Two pairs of sliding doors, with rails and handles.
  for (const s of [l / 2 - 1.9, l / 2, l / 2 + 1.9]) box(details, s, 0.09, 0.09, 0.14, 0, 3.1, STEELWORK);
  for (const s of [l / 2 - 0.95, l / 2 + 0.95]) {
    box(details, s, 0.07, 0.05, 0.1, 0, 2.7, STEELWORK);
    for (const k of [-0.13, 0.13]) box(details, s + k, 0.14, 0.04, 0.05, 0.8, 1.5, STEELWORK);
  }
  box(details, l / 2, 0.08, 3.9, 0.12, 2.7, 2.82, STEELWORK);
  for (const s of [-1.4, 0, 1.4]) details.turned(...at(l / 2 + s, 1.2), [[0, ground + 3.07], [0.12, ground + 3.08], [0.12, ground + 3.1]], 8, LAMP);
}

// --- The mall along the water -------------------------------------------------

/** Tile 120_115 metres. */
const OCULUS: P = [104.5, 101];
const PODIUMS: [string, string][] = [['120_116', 'd199ba4d'], ['120_115', '8810d8fc'], ['120_114', 'b60c2035']];

function mall(site: Site): void {
  const { mesh, details, city } = site;
  const ground = 3;
  const ring = city.outline('120_115', '961112fa');
  const [first, last] = [nearest(ring, [251, -150]), nearest(ring, [-39, 333])];
  // Two glass pavilions already stand under the canopy.
  const pavilions = ['7b4d36b1', '9eefbc0c'].map((id) => inset(city.outline('120_115', id), -1.5));
  const front = walk(ring, first, last);
  const rest = walk(ring, last, first);
  // The front steps back around the rain oculus, leaving an open forecourt.
  const k = nearest(front, [118, 66]);
  const j = nearest(front, [75, 141]);
  const parts: { line: P[]; canopy: boolean }[] = [
    { line: front.slice(0, k + 1), canopy: true },
    { line: [front[k]!, [134.5, 75.3], [91.5, 150.3], front[j]!], canopy: false },
    { line: front.slice(j), canopy: true },
  ];
  const outline = [...parts.flatMap(({ line }, i) => (i ? line.slice(1) : line)), ...rest.slice(1, -1)];
  mesh.floor(outline, ground + FRONT, paint('#b9bbb4', 'roof'));
  for (let i = 0; i + 1 < rest.length; i++) mesh.wall(rest[i]!, rest[i + 1]!, ground, ground + FRONT, UPPER);

  let unit = 0;
  for (const { line, canopy } of parts) {
    // Bays of about six metres, keeping every corner.
    const bays: P[] = [line[0]!];
    for (let i = 0; i + 1 < line.length; i++) {
      const n = Math.max(1, Math.round(distance(line[i]!, line[i + 1]!) / 6));
      for (let s = 1; s <= n; s++) bays.push(lerp(line[i]!, line[i + 1]!, s / n));
    }
    const out = outwards(bays);
    const at = (i: number, d: number, h: number): V3 => [bays[i]![0] + out[i]![0] * d, ground + h, bays[i]![1] + out[i]![1] * d];
    const all = [...bays.keys()];
    for (let i = 0; i + 1 < bays.length; i++) {
      unit++;
      const wide = distance(bays[i]!, bays[i + 1]!);
      if (unit % 9 === 5 && wide > 4.6) entrance(site, bays[i]!, bays[i + 1]!, ground);
      else {
        mesh.wall(bays[i]!, bays[i + 1]!, ground, ground + 5.2, { ...SHOPS, seed: 18 + (i % 60) });
        if (wide > 2.4) tenant(site, bays[i]!, bays[i + 1]!, ground, 5.2, unit);
      }
      mesh.wall(bays[i]!, bays[i + 1]!, ground + 6.2, ground + 11, UPPER, { storeys: 1 });
    }
    const band = (low: number, high: number, d: number): void => {
      mesh.sheet([low, high].map((h) => all.map((i) => at(i, d, h))), WHITE);
      mesh.sheet([0, d].map((e) => all.map((i) => at(i, e, low))), SOFFIT);
      mesh.sheet([d, 0].map((e) => all.map((i) => at(i, e, high))), WHITE);
    };
    band(5.2, 6.2, canopy ? 0.9 : 2.6);
    band(11, 12.5, 0.5);
    if (!canopy) continue;

    // A white roof on curved ribs, sweeping out over the promenade and hung from masts.
    const curve: P[] = [[7.6, 9], [6.2, 11.2], [3.4, 13], [-1, 14.2], [-6.5, 14.6]];
    const skin = curve;
    mesh.sheet(skin.map(([d, h]) => all.map((i) => at(i, d, h))), CANOPY, [bays.length, 3]);
    mesh.sheet([...skin].reverse().map(([d, h]) => all.map((i) => at(i, d, h - 0.06))), CEILING, [bays.length * 2, 3]);
    for (const i of all) {
      mesh.tube(skin.map(([d, h]) => at(i, d, h - 0.25)), 0.17, 4, STEELWORK);
      const foot = at(i, 2.6, 0);
      if (i % 2 || onPath(site, foot[0], foot[2], 1.2) || pavilions.some((ring) => contains(ring, foot[0], foot[2]))) continue;
      // Leaning columns.
      mesh.tube([foot, at(i, 5.4, 11.3)], 0.2, 6, STEELWORK);
      mesh.box(foot[0], foot[2], ...out[i]!, 0.8, 0.8, ground - 0.2, ground + 0.3, SOFFIT);
    }
    // Masts stand through the roof every other bay, with stays fore and aft. Trees grow behind them.
    for (let i = 1; i < bays.length; i += 2) {
      const head = at(i, -4.2, 25);
      mesh.tube([at(i, -3.2, 12), head], (t) => mix(0.3, 0.16, t), 6, STEELWORK);
      for (const [d, h] of [[6.2, 11.4], [-13, 12.6]] as const) mesh.tube([head, at(i, d, h)], 0.07, 3, CABLE);
      for (const k of [-1, 1]) if (bays[i + k]) details.tube([head, at(i + k, 3.4, 13.1)], 0.045, 3, CABLE);
      if (i % 4 !== 1) continue;
      const [x, y, z] = at(i, -10.5, FRONT);
      mesh.turned(x, z, [[0.16, y], [0.1, y + 3.2]], 4, paint('#7b6750'));
      for (let k = 0; k < 3; k++) ball(mesh, [x + Math.cos(k * 2.1 + i) * 1.1, y + 3.7 + k * 0.6, z + Math.sin(k * 2.1 + i) * 1.1], [1.9, 1.2, 1.9], GREENS[(i + k) % 3]!, k, 6);
    }
    // Sunshade blades, close up only.
    for (let i = 0; i + 1 < bays.length; i++) {
      for (let s = 0; s < 9; s++) {
        const t = (s + 0.5) / 9 * 3;
        const [c0, c1] = [curve[Math.floor(t)]!, curve[Math.floor(t) + 1]!];
        const [d, h] = [mix(c0[0], c1[0], t % 1), mix(c0[1], c1[1], t % 1) + 0.28];
        const [p, q, r, u] = [at(i, d, h), at(i + 1, d, h), at(i + 1, d - 0.35, h + 0.2), at(i, d - 0.35, h + 0.2)];
        details.quad(p, q, r, u, STEELWORK);
        details.quad(q, p, u, r, STEELWORK);
      }
      // Joints across the ceiling, and a row of lamps between the ribs.
      for (const [d, h] of [[5.2, 11.86], [2.2, 13.3]] as const) details.tube([at(i, d, h - 0.1), at(i + 1, d, h - 0.1)], 0.05, 4, STEELWORK);
      for (const [d, h] of [[6.6, 10.4], [4.2, 12.45]] as const) {
        const [p, q] = [at(i, d, h), at(i + 1, d, h)];
        const y = p[1] - 0.12;
        details.turned((p[0] + q[0]) / 2, (p[2] + q[2]) / 2, [[0, y - 0.08], [0.2, y - 0.07], [0.2, y + 0.1]], 8, LAMP);
      }
      // Handrail along the upper terrace, and posts between the shopfronts, up to the line of names.
      details.tube([at(i, 0.8, 7.2), at(i + 1, 0.8, 7.2)], 0.04, 4, STEELWORK);
      const [x, , z] = at(i, 0.12, 0);
      details.box(x, z, ...out[i]!, 0.3, 0.34, ground, ground + GLASS, STEELWORK);
    }
    // Cafe tables under the canopy, well clear of the way along the water.
    for (let i = 3; i + 2 < bays.length; i += 7) {
      for (const s of [0, 1]) {
        const p = at(i + s, 1.6, 0);
        const m = lerp([p[0], p[2]], [at(i + s + 1, 1.6, 0)[0], at(i + s + 1, 1.6, 0)[2]], 0.5);
        mesh.turned(m[0], m[1], [[0.28, ground], [0.05, ground + 0.06], [0.05, ground + 0.72], [0.42, ground + 0.74], [0, ground + 0.76]], 8, paint('#6b5a48'));
        for (let c = 0; c < 3; c++) {
          const a = (c / 3) * Math.PI * 2 + i;
          site.seats?.push(...[m[0] + Math.cos(a) * 0.8, ground + 0.44, m[1] + Math.sin(a) * 0.8, Math.atan2(Math.cos(a), Math.sin(a))].map((k) => Math.round(k * 100) / 100));
          details.box(m[0] + Math.cos(a) * 0.8, m[1] + Math.sin(a) * 0.8, Math.cos(a), Math.sin(a), 0.42, 0.42, ground + 0.38, ground + 0.44, paint('#3f4a4c'));
          details.box(m[0] + Math.cos(a) * 1, m[1] + Math.sin(a) * 1, Math.cos(a), Math.sin(a), 0.04, 0.42, ground, ground + 0.88, paint('#3f4a4c'));
        }
      }
    }
  }

  // The pavilions on the promenade are cafes, with a thin roof reaching out over their fronts.
  ['7b4d36b1', '9eefbc0c'].forEach((id, k) => {
    const walls = orient(city.outline('120_115', id));
    mesh.prism(inset(walls, -1.4), ground + 4.35, ground + 4.6, WHITE, WHITE, true);
    walls.forEach((a, i) => {
      const b = walls[(i + 1) % walls.length]!;
      const n = Math.round(distance(a, b) / 5.6);
      for (let s = 0; s < n; s++) {
        const [p, q] = [lerp(a, b, s / n), lerp(a, b, (s + 1) / n)];
        shop(site, { key: `pavilion/${k}/${i}/${s}`, a: p, b: q, floor: ground, head: ground + 3.6, shop: k ? 'bar' : 'coffee', mall: NAMES, board: s === n >> 1 });
      }
    });
  });

  eventCanopy(site, ground);
  galleria(site, [...front.slice(4, k + 1), ...front.slice(j, -1)], ground);
  oculus(site, ground);
}

/** The long glass vault over the middle of the mall. */
function galleria(site: Site, front: P[], ground: number): void {
  const { mesh, details, city } = site;
  const n = 84;
  let path = spaced(front, n);
  for (let round = 0; round < 8; round++) path = path.map((p, i) => (i && i < n ? lerp(p, lerp(path[i - 1]!, path[i + 1]!, 0.5), 0.5) : p));
  const out = outwards(path);
  // Halfway back to the big halls behind, moving out of the way of the forecourt.
  const halls = PODIUMS.flatMap(([tile, id]): P[] => {
    const shift: P = [0, tile === '120_116' ? -256 : tile === '120_114' ? 256 : 0];
    const ring = city.outline(tile, id);
    return ring.flatMap((p, i) => spaced([p, ring[(i + 1) % ring.length]!], 12)).map((p) => [p[0], p[1] + shift[1]]);
  });
  let back = path.map((p) => Math.max(15, Math.min(36, Math.min(...halls.map((q) => distance(p, q))) - 10)));
  path.forEach((p, i) => { if (distance(p, OCULUS) < 50) back[i] = 29; });
  for (let round = 0; round < 14; round++) back = back.map((b, i) => (back[Math.max(0, i - 1)]! + b * 2 + back[Math.min(n, i + 1)]!) / 4);
  const half = 7.5;
  const at = (i: number, a: number, lift = 0): V3 => {
    const d = -back[i]! + Math.cos(a) * half;
    return [path[i]![0] + out[i]![0] * d, ground + FRONT + 0.6 + Math.sin(a) * (4.6 + lift), path[i]![1] + out[i]![1] * d];
  };
  const arch = steps(8).map((t) => t * Math.PI);
  const all = [...path.keys()];
  mesh.sheet(arch.map((a) => all.map((i) => at(i, a))), VAULT, [n, 4]);
  for (const i of all) (i % 3 ? details : mesh).tube(arch.map((a) => at(i, a, 0.15)), i % 3 ? 0.12 : 0.24, 4, STEELWORK);
  for (const s of [1, -1]) {
    mesh.sheet([-0.7, 0].map((h) => (s > 0 ? all : [...all].reverse()).map((i): V3 => { const p = at(i, s > 0 ? 0 : Math.PI); return [p[0], p[1] + h, p[2]]; })), WHITE);
  }
  for (const [i, flip] of [[0, true], [n, false]] as const) {
    const m = at(i, Math.PI / 2);
    const c = mesh.vertex([m[0], ground + FRONT, m[2]], [0.5, 0], VAULT);
    arch.forEach((a) => void mesh.vertex(at(i, a), [0.5 + Math.cos(a), Math.sin(a)], VAULT));
    for (let q = 1; q <= 8; q++) {
      if (flip) mesh.triangle(c, c + q + 1, c + q);
      else mesh.triangle(c, c + q, c + q + 1);
    }
  }
}

/** A wide dish where rain and pumped water swirl down to the canal inside the mall. */
function oculus({ mesh, details, blockers }: Site, y: number): void {
  const [x, z] = OCULUS;
  // The rim alone would leave the water as free ground, and people would stand in it.
  blockers.circles.push([x, z, 12, y - 0.5, y + 1.45]);
  mesh.turned(x, z, [[12, y - 0.3], [12, y + 0.95], [11.3, y + 1.05], [10.9, y + 0.95]], 48, paint('#c5c6c1'));
  const water = paint('#7a999c');
  mesh.turned(x, z, [[10.95, y + 0.98], [8, y + 0.62], [5, y + 0.36], [2.2, y + 0.16], [1.1, y + 0.05]], 40, water);
  mesh.floor(circle(x, z, 1.2, 16), y + 0.07, paint('#47616b'));
  // Streaks of foam lying on the water. They start all over the dish and turn faster towards the hole.
  const level = (r: number): number => {
    const dish = [[1.1, 0.05], [2.2, 0.16], [5, 0.36], [8, 0.62], [10.95, 0.98]] as const;
    const i = Math.max(1, dish.findIndex(([edge]) => r <= edge));
    const [[r0, y0], [r1, y1]] = [dish[i - 1]!, dish[i]!];
    return y + mix(y0, y1, (r - r0) / (r1 - r0)) + 0.012;
  };
  for (let k = 0; k < 46; k++) {
    const chance = (k * 0.618) % 1;
    const outer = mix(10.8, 4, ((k * 0.367) % 1) ** 1.4);
    const inner = Math.max(1.3, outer - mix(2.5, 5, chance));
    const wide = mix(0.03, 0.09, (k * 0.271) % 1);
    const edge = (t: number, side: number): V3 => {
      const r = mix(outer, inner, t) + side * wide * Math.sin(Math.PI * Math.min(1, t + 0.08));
      const a = -(chance * Math.PI * 2 + 3.4 * Math.log(12 / mix(outer, inner, t)));
      return [x + Math.cos(a) * r, level(Math.min(10.9, r)), z + Math.sin(a) * r];
    };
    details.sheet([-1, 1].map((side) => steps(16).map((t) => edge(t, side))), paint(k % 3 ? '#8fb9bf' : '#c3d8da'), [1, 1], true);
  }
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2;
    details.tube([[x + Math.cos(a) * 11.75, y + 0.95, z + Math.sin(a) * 11.75], [x + Math.cos(a) * 11.75, y + 1.45, z + Math.sin(a) * 11.75]], 0.025, 4, STEELWORK);
  }
  details.tube(steps(48).map((t): V3 => [x + Math.cos(t * Math.PI * 2) * 11.75, y + 1.45, z + Math.sin(t * Math.PI * 2) * 11.75]), 0.04, 5, STEELWORK);
}

// --- Crystal pavilion ---------------------------------------------------------

/** One crystal: glass walls that lean out from a dark base to a single tilted roof. */
function shard(site: Site, corners: P[], y: number, height: (x: number, z: number) => number, lean: number, glass: Paint): void {
  const { mesh, details } = site;
  const top = orient(corners);
  const foot = inset(top, lean);
  const h = ([x, z]: P): number => y + height(x, z);
  top.forEach((p, i) => {
    const j = (i + 1) % top.length;
    const [q, a, b] = [top[j]!, foot[i]!, foot[j]!];
    mesh.panel([a[0], y, a[1]], [b[0], y, b[1]], [q[0], h(q), q[1]], [p[0], h(p), p[1]], glass);
    const n = Math.max(1, Math.round(distance(p, q) / 2));
    for (let k = 0; k <= n; k++) {
      const [low, high] = [lerp(a, b, k / n), lerp(p, q, k / n)];
      (k % n ? details : mesh).tube([[low[0], y, low[1]], [high[0], h(high), high[1]]], k % n ? 0.07 : 0.15, 4, STEELWORK);
    }
    mesh.tube([[p[0], h(p), p[1]], [q[0], h(q), q[1]]], 0.16, 4, STEELWORK);
  });
  mesh.floor(top, (x, z) => y + height(x, z), paint('#9fb0b8', 'greenhouse', 'white', CALM));
}

/** Two glass crystals on the water: a long one whose roof dives south, and a small dark one. */
function crystal(site: Site): void {
  const y = groundAt(site, 90, 215) + 0.1;
  shard(site, [[82, 194], [70, 221], [77, 236], [100, 234], [112, 214], [108, 205], [89, 205], [89, 194]], y, (_, z) => mix(15, 7.5, (z - 194) / 42), 2.2, paint('#8d9f96', 'greenhouse', 'aluminium', CALM));
  shard(site, [[79, 237.5], [84, 246], [94, 247], [101, 235.5]], y, (x) => mix(8, 11.5, (x - 79) / 22), 1.8, paint('#4f7078', 'greenhouse', 'charcoal', CALM));
}

/** The great glass arch over the event plaza, on trussed ribs between two pairs of masts. */
function eventCanopy({ mesh, details }: Site, y: number): void {
  const north: P = [109, 61];
  const south: P = [67, 136];
  const l = distance(north, south);
  const [ax, az] = [(south[0] - north[0]) / l, (south[1] - north[1]) / l];
  const [ix, iz] = [az, -ax]; // inland
  const deep = 27;
  const at = (t: number, d: number, lift = 0): V3 => {
    const p = lerp(north, south, t);
    // Highest over the middle, and lower towards the mall behind.
    return [p[0] + ix * d, y + 13.6 + Math.sin(t * Math.PI) * 7 - (d / deep) * 2.2 + lift, p[1] + iz * d];
  };
  const along = steps(16);
  const glass = paint('#a9bfc4', 'greenhouse', 'white', CALM);
  mesh.sheet([-2, 12, deep].map((d) => along.map((t) => at(t, d))), glass, [15, 5]);
  mesh.sheet([deep, 12, -2].map((d) => along.map((t) => at(t, d, -0.08))), glass, [15, 5]);
  for (const d of [-2, 5, 12, 19, deep]) {
    mesh.tube(along.map((t) => at(t, d, 0.1)), 0.24, 5, STEELWORK);
    mesh.tube(along.map((t) => at(t, d, -1.5)), 0.14, 4, STEELWORK);
    along.slice(0, -1).forEach((t, i) => details.tube([at(t, d, i % 2 ? 0 : -1.5), at(along[i + 1]!, d, i % 2 ? -1.5 : 0)], 0.08, 4, STEELWORK));
  }
  for (const t of along) mesh.tube([at(t, -2, 0.1), at(t, deep, 0.1)], 0.12, 4, STEELWORK);
  for (const t of [0.01, 0.99]) {
    const s = t < 0.5 ? -1 : 1;
    const foot = at(t, 5);
    const head: V3 = [foot[0] + ax * s * 4, y + 32, foot[2] + az * s * 4];
    for (const d of [1, 9]) {
      const p = at(t, d);
      mesh.tube([[p[0], y - 0.2, p[2]], head], (k) => mix(0.5, 0.28, k), 8, STEELWORK);
    }
    for (const k of [0.18, 0.34]) for (const d of [-2, 12]) mesh.tube([head, at(t < 0.5 ? k : 1 - k, d, 0.2)], 0.09, 3, CABLE);
  }
}

const petals = (ids: string): NonNullable<Landmark['corrections']> =>
  Object.fromEntries(ids.split(' ').map((id) => [id, { hide: true, why: 'Petal roof, modelled by hand' }]));
/** Behind the frames of marina-bay-sands-avenue.ts, so the walls on that side stand further in. */
const podium = {
  height: PODIUM,
  look: { kind: 'block', wall: 'metal', street: 'lobby', roof: 'flat', colour: '#969ea3', roofColour: '#c4c4be', accent: 'aluminium' },
  why: 'The hall under the petal roofs, which are modelled by hand',
} as const;

const kiosk = {
  look: { kind: 'block', wall: 'curtain', street: null, roof: 'flat', colour: '#9fb4bc', roofColour: '#cfd0cb', accent: 'aluminium', seed: CALM },
  why: 'Glass pavilions along the promenade',
} as const;

export default {
  models: [
    { name: 'The Shoppes at Marina Bay Sands', tile: '120_115', build: mall },
    { name: 'Casino roofs', tile: '120_115', build: roofs('120_115', '8810d8fc', [30, 31, 32, 33, 34, 35, 34, 32, 0, 31, 30, 29, 28, 27, 26]) },
    { name: 'Theatre roofs', tile: '120_116', build: roofs('120_116', 'd199ba4d', [30, 31, 32, 33, 34, 0, 33, 32, 31, 30, 29, 28, 27, 26]) },
    { name: 'Convention centre roofs', tile: '120_114', build: roofs('120_114', 'b60c2035', [36, 35, 34, 33, 32, 31, 30, 29, 28, 27, 30, 31, 32, 33, 34, 35, 0]) },
    { name: 'Crystal Pavilion North', tile: '120_116', build: crystal },
  ],
  corrections: {
    '961112fa': { hide: true, why: 'The Shoppes are modelled by hand' },
    '66317ce6': { hide: true, why: 'Part of the front of the Shoppes' },
    e7e26293: { hide: true, why: 'The Crystal Pavilion is modelled by hand' },
    ...petals('d3bc1594 94f4fc97 3578391e 60975703 417e0964 18d25f98 5e394e35 dad21139 5e4b6f93 c93d5e76 bbe58476 106e607a f62ccfbe aa353842'),
    ...petals('42071526 b5c75b9a 4b35b7ab 249dd6ef 4d380a48 cef99e59 25255962 4816ddf7 e7ecc164 fb4bae42 1259b273 0d17a295 1f427f2a'),
    ...petals('7499be10 1fb41b20 c02b838e 12791729 62fe6686 1b10ab8e 1d2cdab8 22dce0ac 76c35fbf 89682ca8 483f71c8 d7068196 85d5b589 86da119f bea614e4 f6f2e0d7'),
    '7b4d36b1': kiosk,
    '9eefbc0c': kiosk,
    '1a0e6e67': { ...podium, polygons: setBack('1a0e6e67') },
    '7befb4e8': { ...podium, polygons: setBack('7befb4e8') },
    '2aabcd0c': { ...podium, polygons: setBack('2aabcd0c') },
  },
} satisfies Landmark;
