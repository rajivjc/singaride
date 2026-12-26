/**
 * The shophouse streets of Kampong Glam: walls kept free for the murals of Haji Lane,
 * and what stands on Bussorah Street and Arab Street.
 *
 * Bussorah Street follows photographs: red brick between grey borders, café tables under
 * parasols, black lanterns, big glazed pots and strings of lights. Where each thing stands is made up.
 */
import { MURALS } from '../../../src/modules/murals/list.ts';
import type { Front } from '../../../src/modules/fronts/format.ts';
import type { Block, City, Correction } from '../city.ts';
import type { Site } from '../generic.ts';
import type { Mesh, Paint, V3 } from '../mesh.ts';
import { centroid, circle, type P } from '../shape.ts';
import type { Landmark } from './index.ts';
import { paint } from './kit.ts';

/** The walls with murals stay free of shops, windows and air conditioners. */
const corrections: Record<string, Correction> = {};
for (const { wall } of MURALS) {
  if (!('building' in wall)) continue;
  const { building, faces } = wall;
  const bare = corrections[building]?.look?.bare ?? [];
  corrections[building] = { look: { bare: [...bare, faces] }, why: 'A mural covers its side wall' };
}

const BRICK: Paint = { facade: 'brick', colour: '#a4604a' };
const PAVING: Paint = { facade: 'roof', colour: '#a08d80' };
const SETTS: Paint = { facade: 'brick', colour: '#8b8580' };
const BORDER = paint('#9d9a92');
const INLAY = paint('#7f8588');
const IRON = paint('#24282a');
const GLOW = paint('#f4e7c4');
const WOOD = paint('#8a6243');
const CANE = paint('#cdb48a');
const PICKET = paint('#e6e2d6');
const EARTH = paint('#54402f');
const PARASOLS = ['#2f6b4f', '#8c2f2b', '#e3d8bd', '#2f6b4f', '#d59a35'].map((c) => paint(c));
const GLAZES = ['#2c3a44', '#3b4a3c', '#56352a', '#28455a'].map((c) => paint(c));
const LEAVES = ['#4f7a3a', '#3f6a35', '#6a8f45'].map((c) => paint(c));

/** A place on a street: how far along, and how far to the right of its middle. */
interface Lane {
  length: number;
  /** World x and z. */
  at(along: number, side: number): P;
  /** The direction of travel. */
  heading(along: number): P;
  /** Free width from the middle to the shophouses on one side. */
  room(along: number, side: 1 | -1): number;
  ground: number;
}

function laneOf(city: City, name: string, kind: string, near: P): Lane {
  const size = (points: [number, number, number][]): number => points.reduce((sum, p, i) => sum + (i ? Math.hypot(p[0] - points[i - 1]![0], p[2] - points[i - 1]![2]) : 0), 0);
  const away = (points: [number, number, number][]): number => Math.min(...points.map((p) => Math.hypot(p[0] - near[0], p[2] - near[1])));
  const street = city.streetsNear(...near, 12).filter((s) => s.name === name && s.kind === kind).sort((a, b) => away(a.points) - away(b.points))[0];
  if (!street) throw new Error(`No ${name} near ${near.join(', ')}`);
  const { points } = street;
  const place = (d: number): { p: P; u: P } => {
    let rest = d;
    for (let i = 0; ; i++) {
      const [a, b] = [points[i]!, points[i + 1]!];
      const l = Math.hypot(b[0] - a[0], b[2] - a[2]);
      const u: P = [(b[0] - a[0]) / l, (b[2] - a[2]) / l];
      if (rest <= l || i + 2 === points.length) return { p: [a[0] + u[0] * rest, a[2] + u[1] * rest], u };
      rest -= l;
    }
  };
  const at = (d: number, side: number): P => {
    const { p, u } = place(d);
    return [p[0] - u[1] * side, p[1] + u[0] * side];
  };
  return {
    length: size(points),
    at,
    heading: (d) => place(d).u,
    room(d, side) {
      for (let k = 0; k < 12; k += 0.2) if (city.over(...at(d, k * side)).some((b) => b.look.kind !== 'canopy')) return k;
      return 12;
    },
    ground: points[0]![1],
  };
}

/** Draws at a spot, with `u` along the street and `v` away from its middle. */
interface Spot { x: number; z: number; ux: number; uz: number; y: number }
const spotOn = (site: Site, lane: Lane, d: number, side: number, y: number): Spot => {
  const [x, z] = lane.at(d, side);
  const [ux, uz] = lane.heading(d);
  return { x: x + site.dx, z: z + site.dz, ux, uz, y };
};
const box = (mesh: Mesh, s: Spot, u: number, v: number, long: number, deep: number, y0: number, y1: number, p: Paint): void =>
  mesh.box(s.x + s.ux * u - s.uz * v, s.z + s.uz * u + s.ux * v, s.ux, s.uz, long, deep, s.y + y0, s.y + y1, p, p, true);
const turned = (mesh: Mesh, s: Spot, u: number, v: number, profile: P[], sides: number, p: Paint): void =>
  mesh.turned(s.x + s.ux * u - s.uz * v, s.z + s.uz * u + s.ux * v, profile.map(([r, y]): P => [r, s.y + y]), sides, p);

/** A cast-iron post with a four-sided lamp. */
function lantern({ mesh, details }: Site, s: Spot): void {
  turned(mesh, s, 0, 0, [[0.2, 0], [0.2, 0.35], [0.12, 0.45], [0.1, 0.95], [0.06, 1.05], [0.05, 3.1]], 8, IRON);
  turned(mesh, s, 0, 0, [[0.05, 3.1], [0.15, 3.18], [0.24, 3.72]], 6, GLOW);
  turned(mesh, s, 0, 0, [[0.3, 3.7], [0.27, 3.8], [0.1, 4], [0.05, 4.1], [0, 4.28]], 6, IRON);
  for (const y of [0.5, 2.2, 3.02]) turned(details, s, 0, 0, [[0.06, y], [0.12, y + 0.04], [0.06, y + 0.09]], 8, IRON);
  box(details, s, 0, 0, 0.7, 0.04, 2.72, 2.76, IRON);
}

/** A round table with cane chairs, and a parasol over some. */
function table({ mesh, details, seats }: Site, s: Spot, n: number): void {
  turned(mesh, s, 0, 0, [[0.02, 0.7], [0.42, 0.7], [0.42, 0.74], [0, 0.745]], 12, n % 2 ? WOOD : PICKET);
  turned(details, s, 0, 0, [[0.24, 0], [0.05, 0.06], [0.04, 0.7]], 6, IRON);
  for (const [u, v] of [[0.78, 0], [-0.78, 0], [0, 0.72]] as const) {
    const [du, dv] = [Math.sign(u), Math.sign(v)];
    box(mesh, s, u, v, 0.42, 0.42, 0.42, 0.47, CANE);
    const [ox, oz] = [s.ux * u - s.uz * v, s.uz * u + s.ux * v];
    seats?.push(...[s.x + ox, s.y + 0.47, s.z + oz, Math.atan2(ox, oz)].map((k) => Math.round(k * 100) / 100));
    // The back stands on the side away from the table.
    box(mesh, s, u + du * 0.2, v + dv * 0.2, du ? 0.04 : 0.42, du ? 0.42 : 0.04, 0.47, 0.88, CANE);
    for (const a of [-0.18, 0.18]) for (const b of [-0.18, 0.18]) box(details, s, u + a, v + b, 0.03, 0.03, 0, 0.42, WOOD);
  }
  if (n % 3 === 2) return;
  const cloth = PARASOLS[n % PARASOLS.length]!;
  turned(details, s, 0, 0, [[0.03, 0.74], [0.03, 2.75]], 6, WOOD);
  const ring = circle(s.x, s.z, 1.35, 8);
  details.pyramid(ring, s.y + 2.25, [s.x, s.y + 2.8, s.z], cloth);
  details.pyramid([...ring].reverse(), s.y + 2.25, [s.x, s.y + 2.78, s.z], cloth);
  details.walls(ring, s.y + 2.1, s.y + 2.25, cloth);
  details.walls([...ring].reverse(), s.y + 2.1, s.y + 2.25, cloth);
}

/** Grass and leaves: thin blades fanning out from the middle. */
function tuft(mesh: Mesh, s: Spot, u: number, v: number, y: number, tall: number, wide: number, blades: number, seed: number): void {
  const [cx, cz] = [s.x + s.ux * u - s.uz * v, s.z + s.uz * u + s.ux * v];
  for (let i = 0; i < blades; i++) {
    const a = (i / blades) * Math.PI * 2 + seed;
    const k = 0.7 + 0.3 * Math.abs(Math.sin(seed * 7 + i * 2.4));
    const [c, z] = [Math.cos(a), Math.sin(a)];
    const p = (out: number, h: number, side: number): V3 => [cx + c * out - z * side, s.y + y + h * k, cz + z * out + c * side];
    const leaf = LEAVES[(i + Math.floor(seed)) % LEAVES.length]!;
    const w = wide * 0.13;
    for (const f of [1, -1]) {
      details4(mesh, p(0, 0, -w * f), p(0, 0, w * f), p(wide * 0.55, tall, w * f), p(wide * 0.55, tall, -w * f), leaf);
      const tip = [p(wide * 0.55, tall, -w * f), p(wide * 0.55, tall, w * f), p(wide, tall * 0.72, 0)].map((q) => mesh.vertex(q, [0, 0], leaf)) as [number, number, number];
      mesh.triangle(...tip);
    }
  }
}
const details4 = (mesh: Mesh, a: V3, b: V3, c: V3, d: V3, p: Paint): void => mesh.quad(a, b, c, d, p, [0, 0, 0.1, 0.1]);

function pot({ mesh, details }: Site, s: Spot, u: number, n: number): void {
  const k = 0.85 + (n % 3) * 0.12;
  turned(mesh, s, u, 0, ([[0.24, 0], [0.38, 0.3], [0.4, 0.55], [0.32, 0.78], [0.37, 0.84], [0.32, 0.84], [0.3, 0.74], [0, 0.74]] as P[]).map(([r, y]): P => [r * k, y * k]), 12, GLAZES[n % GLAZES.length]!);
  tuft(details, s, u, 0, 0.72 * k, 1 * k, 0.62 * k, 11, n);
  tuft(details, s, u, 0, 0.72 * k, 0.6 * k, 0.5 * k, 7, n + 0.4);
}

/** A white fence beside the tables. */
function fence({ mesh, details }: Site, s: Spot, long: number): void {
  for (const y of [0.3, 0.75]) box(mesh, s, 0, 0, long, 0.04, y, y + 0.08, PICKET);
  const n = Math.round(long / 0.16);
  for (let i = 0; i <= n; i++) box(details, s, (i / n - 0.5) * long, 0.03, 0.08, 0.02, 0.04, i % 2 ? 0.95 : 1.02, PICKET);
}

/** A grass bed where a palm stands. Trees plants the palm. */
function bed({ mesh, details }: Site, s: Spot, n: number): void {
  box(mesh, s, 0, 0, 2.3, 0.95, 0, 0.16, BORDER);
  box(mesh, s, 0, 0, 2.1, 0.75, 0.1, 0.18, EARTH);
  for (const u of [-0.85, -0.55, 0.55, 0.85]) tuft(details, s, u, n % 2 ? 0.08 : -0.08, 0.16, 0.42, 0.4, 9, n + u);
}

/** Small lamps strung from eave to eave. */
function lights({ details }: Site, a: V3, b: V3): void {
  const n = 12;
  const at = (t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * 0.9, a[2] + (b[2] - a[2]) * t];
  details.tube(Array.from({ length: n + 1 }, (_, i) => at(i / n)), 0.012, 3, IRON);
  for (let i = 1; i < n; i++) {
    const [x, y, z] = at(i / n);
    details.turned(x, z, [[0, y - 0.2], [0.065, y - 0.13], [0.03, y - 0.03], [0, y]], 6, GLOW);
  }
}

function bussorahStreet(site: Site): void {
  const { mesh, city, dx, dz } = site;
  const lane = laneOf(city, 'Bussorah Street', 'plaza', [971.4, -1605.3]);
  // It is mapped from the mosque to Baghdad Street. Both ends open onto crossing streets.
  const [start, end] = [5, lane.length - 9];
  const half = 2.5;
  const strip = (d0: number, d1: number, s0: number, s1: number, y: number, p: Paint): void => {
    const c = (d: number, s: number): V3 => { const [x, z] = lane.at(d, s); return [x + dx, y, z + dz]; };
    mesh.panel(c(d0, s1), c(d1, s1), c(d1, s0), c(d0, s0), p);
  };
  const top = lane.ground + 0.02;
  const n = Math.round((end - start) / 6);
  for (let i = 0; i < n; i++) {
    const [d0, d1] = [start + ((end - start) * i) / n, start + ((end - start) * (i + 1)) / n];
    strip(d0, d1, -half + 0.3, half - 0.3, top, BRICK);
    for (const side of [1, -1] as const) {
      const edge = [half - 0.3, half].map((s) => s * side).sort((a, b) => a - b) as P;
      strip(d0, d1, ...edge, top, BORDER);
    }
    // A stone band across the brick, with a diamond at every third.
    strip(d0, d0 + 0.3, -half + 0.3, half - 0.3, top + 0.012, BORDER);
    if (i % 3 === 1) {
      const m = (d0 + d1) / 2;
      const c = (u: number, s: number): V3 => { const [x, z] = lane.at(m + u, s); return [x + dx, top + 0.012, z + dz]; };
      // Three nested diamonds, cut to fit so that nothing overlaps.
      for (const [k, inner, p] of [[1.9, 1.5, BORDER], [1.5, 0.8, INLAY], [0.8, 0, BORDER]] as const) {
        const corners = (r: number): V3[] => [c(0, r), c(r, 0), c(0, -r), c(-r, 0)];
        const [o, h] = [corners(k), corners(inner)];
        o.forEach((q, j) => mesh.quad(q, o[(j + 1) % 4]!, h[(j + 1) % 4]!, h[j]!, p, [0, 0, 0.1, 0.1]));
      }
    }
  }

  // Lanterns, palms, tables and pots take turns along both sides, as far as there is room beside the brick.
  let k = 0;
  for (const side of [1, -1] as const) {
    for (let d = start + 2, i = side > 0 ? 0 : 2; d < end - 1; d += 3, i++, k++) {
      const room = lane.room(d, side) - half;
      const s = (out: number): Spot => spotOn(site, lane, d, side * (half + out), lane.ground);
      const turn = i % 6;
      if (turn === 0 && room > 0.9) lantern(site, s(0.3));
      else if (turn === 2 && room > 1.3) bed(site, s(0.6), i);
      else if (turn === 5 && room > 1.3) bed(site, s(0.6), i);
      else if (turn === 4 && room > 0.9) for (const [j, u] of [-0.85, 0, 0.8].entries()) pot(site, s(0.42), u, k + j);
      else if ((turn === 1 || turn === 3) && room > 2) {
        table(site, s(1.05), k);
        if (turn === 1) fence(site, s(0.12), 2.2);
      }
    }
  }
  for (let d = start + 6, i = 0; d < end - 4; d += 9, i++) {
    const lean = i % 2 ? 3 : -3;
    const at = (side: 1 | -1): V3 | null => {
      const e = d + side * lean;
      const room = lane.room(e, side);
      if (room > 9) return null;
      const [x, z] = lane.at(e, side * (room - 0.35));
      return [x + dx, lane.ground + 7, z + dz];
    };
    const [a, b] = [at(1), at(-1)];
    if (a && b) lights(site, a, b);
  }
}

/** Paves a narrow lane from wall to wall, with a drain line down each side. */
const pavedLane = (name: string, near: P) => (site: Site): void => {
  const lane = laneOf(site.city, name, 'road', near);
  // The ground here is paving, 12 cm above the street that the line belongs to.
  const y = lane.ground + 0.14;
  const n = Math.round(lane.length / 4);
  for (let i = 0; i < n; i++) {
    const [d0, d1] = [i, i + 1].map((k) => (lane.length * k) / n) as [number, number];
    const c = (d: number, s: number): V3 => { const [x, z] = lane.at(d, s); return [x + site.dx, y, z + site.dz]; };
    // Where a side street or a gap opens, the paving keeps to the lane.
    const [right, left] = ([1, -1] as const).map((side) => {
      const wall = Math.max(lane.room(d0 + 0.3, side), lane.room(d1 - 0.3, side));
      return wall > 6 ? 2 : wall;
    }) as [number, number];
    const drain = 0.2;
    const lines = [-left, 0.6 - left, 0.6 - left + drain, right - 0.6 - drain, right - 0.6, right];
    [PAVING, BORDER, SETTS, BORDER, PAVING].forEach((p, k) => site.mesh.panel(c(d0, lines[k + 1]!), c(d1, lines[k + 1]!), c(d1, lines[k]!), c(d0, lines[k]!), p));
  }
};

/** Woven borders and a row of diamonds, in the plane of a hanging rug. */
function rug(mesh: Mesh, s: Spot, u: number, v: number, wide: number, y0: number, y1: number, colours: Paint[]): void {
  const at = (a: number, h: number, out: number): V3 => [s.x + s.ux * (u + a) - s.uz * (v + out), s.y + h, s.z + s.uz * (u + a) + s.ux * (v + out)];
  for (const f of [1, -1]) {
    const q = (a: number, b: number, c: number, d: number, lift: number, p: Paint): void =>
      details4(mesh, at(a * f, c, -f * lift * 1.8), at(b * f, c, -f * lift * 1.8), at(b * f, d, -f * lift * 1.8), at(a * f, d, -f * lift * 1.8), p);
    const h = wide / 2;
    q(h, -h, y0, y1, 0.015, colours[0]!);
    q(h - 0.08, -h + 0.08, y0 + 0.1, y1 - 0.06, 0.02, colours[1]!);
    q(h - 0.16, -h + 0.16, y0 + 0.18, y1 - 0.12, 0.025, colours[0]!);
    const n = 3;
    for (let i = 0; i < n; i++) {
      const c = y0 + 0.18 + ((y1 - y0 - 0.3) * (i + 0.5)) / n;
      for (const [k, p, lift] of [[1, colours[2]!, 0.03], [0.5, colours[1]!, 0.035]] as const) {
        const [a, b] = [(h - 0.18) * k, ((y1 - y0 - 0.3) / n / 2) * k];
        details4(mesh, at(a * f, c, -f * lift * 1.8), at(0, c - b, -f * lift * 1.8), at(-a * f, c, -f * lift * 1.8), at(0, c + b, -f * lift * 1.8), p);
      }
    }
  }
}

const RUGS = [['#7d2b2b', '#d9b36a', '#2e3f5c'], ['#2f4a63', '#d8c7a0', '#8f3b30'], ['#94552f', '#e4d2a6', '#3f5b4a'], ['#5a2f45', '#d3a95c', '#c9c0a8']].map((set) => set.map((c) => paint(c)));

/** Carpets on a rail and rolled up beside it, outside the textile shops. */
function carpets({ mesh, details }: Site, s: Spot, n: number): void {
  for (const u of [-1.05, 1.05]) {
    box(mesh, s, u, 0, 0.06, 0.06, 0, 1.95, WOOD);
    box(details, s, u, 0, 0.08, 0.5, 0, 0.06, WOOD);
  }
  box(mesh, s, 0, 0, 2.16, 0.06, 1.9, 1.96, WOOD);
  for (const [i, u] of [-0.5, 0.5].entries()) rug(details, s, u, 0, 0.92, 0.35, 1.93, RUGS[(n + i) % RUGS.length]!);
  for (let i = 0; i < 4; i++) {
    const [a] = RUGS[(n + i + 1) % RUGS.length]!;
    const tall = 1.25 + ((n * 3 + i * 5) % 4) * 0.12;
    turned(mesh, s, 1.35 + (i % 2) * 0.2, (i < 2 ? -0.1 : 0.11), [[0.09, 0], [0.09, tall], [0, tall]], 7, a!);
  }
}

function arabStreet(site: Site): void {
  const lane = laneOf(site.city, 'Arab Street', 'road', [914.1, -1568.1]);
  let n = 0;
  for (const side of [1, -1] as const) {
    for (let d = 6; d < lane.length - 6; d += 11) {
      // Only where the pavement leaves room between the kerb and the pillars.
      const room = Math.min(lane.room(d - 1, side), lane.room(d + 1.6, side));
      if (room > 9 || room < 5.7) continue;
      carpets(site, spotOn(site, lane, d, side * (room - 0.35), lane.ground + 0.1), n++);
    }
  }
}

/** Whether a front looks onto the street running from a to b, in world metres. */
function facesStreet(block: Block, front: Front, a: P, b: P): boolean {
  const away = ([x, z]: P): P => {
    const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)));
    return [a[0] + dx * t - x, a[1] + dz * t - z];
  };
  if (Math.min(...block.ring.map((p) => Math.hypot(...away(p)))) > 9) return false;
  const [x, z] = away(centroid(block.ring));
  return (x * Math.sin(front.yaw) + z * Math.cos(front.yaw)) / Math.hypot(x, z) > 0.7;
}

const LANE_SHUTTERS = [0x1f7a78, 0xd08a2c, 0xa8382f, 0x2f5f8f, 0x3f7a4a, 0x7a4a6a];
const BUSSORAH_SHUTTERS = [0x2f6b4f, 0x3d7f7a, 0x8a5a2c, 0x8c2f2b, 0xd9d2bf];

/** Haji Lane is low and plain with bold shutters. Bussorah Street has the arches and plasterwork. */
function front(block: Block, was: Front): Front | undefined {
  if (facesStreet(block, was, [832.4, -1612.3], [972.9, -1435])) {
    return { ...was, kind: was.seed % 4 ? 'early' : was.kind, ornament: was.seed % 4 ? 0 : 1, shutter: LANE_SHUTTERS[was.seed % LANE_SHUTTERS.length]! };
  }
  if (facesStreet(block, was, [999.5, -1564.1], [941.5, -1645])) {
    return { ...was, kind: was.kind === 'deco' ? 'deco' : 'late', ornament: 2, trim: 0xe6e0d0, shutter: BUSSORAH_SHUTTERS[was.seed % BUSSORAH_SHUTTERS.length]! };
  }
  return undefined;
}

export default {
  front,
  models: [
    { name: 'Bussorah Street', tile: '120_123', build: bussorahStreet },
    { name: 'Arab Street', tile: '120_123', build: arabStreet },
    { name: 'Haji Lane, north', tile: '120_123', build: pavedLane('Haji Lane', [832.4, -1612.3]) },
    { name: 'Haji Lane, south', tile: '120_122', build: pavedLane('Haji Lane', [972.9, -1435]) },
    { name: 'Bali Lane', tile: '120_123', build: pavedLane('Bali Lane', [832.5, -1554.1]) },
  ],
  corrections,
} satisfies Landmark;
