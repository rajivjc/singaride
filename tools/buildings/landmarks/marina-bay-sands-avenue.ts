/**
 * The Bayfront Avenue side of Marina Bay Sands. Behind The Shoppes, the halls of the theatres,
 * casino and convention centre share one front: tall concrete frames with a deep flat top, planting
 * along its edge, and a thin canopy on struts. What stands behind the frames differs: grey panels in
 * staggered rows and tall clear glass at the convention centre, upright strips of metal over a deep
 * blue base at the casino, bands of teal glass at the theatres. Across the avenue, north of the
 * hotel, stands a low block behind a metal screen with a covered ramp climbing over it. All of this
 * is from street photos of July 2023 and two photos from above of March 2014. Sizes, and where one
 * kind of wall gives way to the next, are read off them by eye.
 */
import { nearestOn } from '../city.ts';
import type { Site } from '../generic.ts';
import type { V3 } from '../mesh.ts';
import type { P } from '../shape.ts';
import type { Landmark } from './index.ts';
import { mix, paint } from './kit.ts';

const FRAME = paint('#c3c1ba');
const SOFFIT = paint('#d4d3cd');
const STEEL = paint('#d9dbda', 'metal');
const CANOPY = paint('#9fb3b5', 'greenhouse', 'white', 127);
const TEAL = paint('#5f8f92', 'curtain', 'aluminium', 127);
const VENTS = paint('#4d5154', 'louvred', 'charcoal');
const CLEAR = paint('#8fb0bb', 'curtain', 'aluminium', 127);
const PANELS = ['#b9bdbf', '#aeb3b6', '#c3c6c7', '#a5abae'].map((c) => paint(c, 'metal'));
const JOINT = paint('#7f8588');
const STRIPS = ['#8c9298', '#b4babf', '#6d737a', '#cdd1d4', '#7d838b', '#a2a8ae'].map((c) => paint(c, 'metal'));
const BASE = paint('#4a4f92', 'metal');
const LEAVES = [paint('#4a7a3c', 'planting', 'planting'), paint('#7d5a3a', 'planting', 'planting'), paint('#5c7a3a', 'planting', 'planting')];
const LAMP = paint('#fff1d2');
const GROUND = 3;
/** How far the walls stand behind the frames. */
const DEEP = 4.6;
const UNDER = 16.4;
const TOP = 19.6;

/** `bands`: teal glass and vents. `hung`: panels level with the flat top. `panels`: the same behind the frames. */
type Wall = 'bands' | 'hung' | 'panels' | 'glass' | 'louvres' | 'strips';

/**
 * Each hall's outline in world metres. The first `front` points are its side on the avenue, going north.
 * `walls` says what stands behind the frames, and up to how many metres from the south end.
 */
const HALLS: Record<string, { tile: P; front: P[]; rest: P[]; walls: [number, Wall][] }> = {
  // Theatres
  '7befb4e8': {
    tile: [768, 0],
    front: [[1053.9, 313.6], [1076.3, 258.6], [1078.6, 242], [1084.8, 195.9], [1084.9, 172.8]],
    rest: [[1066.7, 172.2], [1067.3, 167.8], [1073.3, 168.8], [1078.6, 161.1], [1071.1, 156.1], [1062.8, 152.5], [1053.6, 149.7], [1042.6, 148], [1033.4, 147.8], [1020.8, 149.3], [1009.1, 154], [999.4, 160.2], [991.6, 164.9], [985.1, 171.8], [975, 186.4], [961.3, 215.6], [957, 233.8]],
    walls: [[Infinity, 'bands']],
  },
  // Casino
  '1a0e6e67': {
    tile: [768, 256],
    front: [[960.6, 459.9], [975.5, 445.1], [990.1, 425.1], [1014.7, 391], [1032.8, 359.9], [1042.7, 339.4], [1047.2, 330.8]],
    rest: [[951.2, 253.4], [938.6, 283.2], [899.2, 361.9], [954.7, 451.4]],
    walls: [[22, 'louvres'], [140, 'strips'], [Infinity, 'louvres']],
  },
  // Convention centre
  '2aabcd0c': {
    tile: [768, 512],
    front: [[823.4, 648.3], [874.3, 590.3], [882.4, 582.1], [917.2, 533.3], [937.6, 506.9], [941.3, 499.9]],
    rest: [[928.5, 478.6], [880.6, 406.3], [846.7, 456.5], [808, 506.1], [769, 549.7], [729.1, 589], [735.7, 594.6], [758.2, 611.6], [778, 626.2], [795.9, 637.1]],
    walls: [[62, 'panels'], [82, 'hung'], [136, 'glass'], [Infinity, 'hung']],
  },
};

/** Where the line through a and b meets the line through c and d. */
function meet(a: P, b: P, c: P, d: P): P {
  const [ux, uz, vx, vz] = [b[0] - a[0], b[1] - a[1], d[0] - c[0], d[1] - c[1]];
  const t = ((c[0] - a[0]) * vz - (c[1] - a[1]) * vx) / (ux * vz - uz * vx);
  return [a[0] + ux * t, a[1] + uz * t];
}

/** The front moved in by `by` metres, with both ends still on the walls beside it. */
function inwards({ front, rest }: { front: P[]; rest: P[] }, by: number): P[] {
  const moved = front.slice(1).map((b, i): [P, P] => {
    const a = front[i]!;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    // The avenue is on the right going north.
    const [nx, nz] = [((b[1] - a[1]) / l) * by, (-(b[0] - a[0]) / l) * by];
    return [[a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz]];
  });
  return front.map((p, i) => {
    if (i === 0) return meet(...moved[0]!, rest.at(-1)!, p);
    if (i === front.length - 1) return meet(...moved.at(-1)!, p, rest[0]!);
    return meet(...moved[i - 1]!, ...moved[i]!);
  });
}

/** The hall's outline for the map's own building, with the front set back. */
export function setBack(id: string): number[][][] {
  const hall = HALLS[id]!;
  const ring = [...inwards(hall, DEEP), ...hall.rest];
  return [[ring.flatMap(([x, z]) => [x - hall.tile[0], z - hall.tile[1]])]];
}

const lerp = (a: P, b: P, t: number): P => [mix(a[0], b[0], t), mix(a[1], b[1], t)];
const far = (a: P, b: P): number => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Whether anyone rides or walks within `room` metres of the edge of a path here. World metres. */
const onPath = (site: Site, [x, z]: P, room: number): boolean =>
  site.city.streetsNear(x, z, 20).some((s) => s.level === 0 && nearestOn(s, x, z).distance < s.width / 2 + room);

const frames = (id: string) => (site: Site): void => {
  const { mesh, details, dx, dz } = site;
  const hall = HALLS[id]!;
  const outer = hall.front;
  const inner = inwards(hall, DEEP);
  const v = ([x, z]: P, y: number): V3 => [x + dx, GROUND + y, z + dz];

  // The deep flat top, its underside and the planting along its edge.
  for (let i = 0; i + 1 < outer.length; i++) {
    const [a, b, c, d] = [outer[i]!, outer[i + 1]!, inner[i + 1]!, inner[i]!];
    mesh.quad(v(a, UNDER), v(b, UNDER), v(b, TOP), v(a, TOP), FRAME);
    mesh.quad(v(d, UNDER), v(c, UNDER), v(b, UNDER), v(a, UNDER), SOFFIT);
    mesh.quad(v(a, TOP), v(b, TOP), v(c, TOP), v(d, TOP), FRAME);
    const [ux, uz, l] = [(b[0] - a[0]) / far(a, b), (b[1] - a[1]) / far(a, b), far(a, b)];
    const n = Math.max(1, Math.round(l / 3));
    for (let k = 0; k < n; k++) {
      const [x, , z] = v(lerp(a, b, (k + 0.5) / n), 0);
      const high = 0.7 + (((k * 7 + i * 3) % 5) / 5) * 0.6;
      mesh.box(x + uz * 0.9, z - ux * 0.9, ux, uz, l / n + 0.1, 1.5, GROUND + TOP, GROUND + TOP + high, LEAVES[(k * 5 + i) % 4 % 3]!);
    }
  }

  let passed = 0;
  // Frames about every nine metres, counted along the whole front.
  for (let i = 0; i + 1 < outer.length; i++) {
    const [a, b, c, d] = [outer[i]!, outer[i + 1]!, inner[i + 1]!, inner[i]!];
    const l = far(a, b);
    const [ux, uz] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    const n = Math.max(1, Math.round(l / 9));
    for (let k = 0; k < n; k++) {
      const middle = passed + ((k + 0.5) / n) * l;
      const wall = hall.walls.find(([end]) => middle < end)![1];
      // The bay's two edges at a distance in from the front of the flat top.
      const bay = (deep: number): [P, P] => {
        const [p, q] = [lerp(a, b, k / n), lerp(a, b, (k + 1) / n)];
        return [[p[0] + uz * deep + dx, p[1] - ux * deep + dz], [q[0] + uz * deep + dx, q[1] - ux * deep + dz]];
      };
      behind(site, wall, bay, k + i * 5);
    }
    passed += l;
    for (let k = 0; k <= n; k++) {
      // The corner's frame belongs to the next stretch.
      if (k === n && i + 2 < outer.length) continue;
      const t = Math.max(0.6 / l, Math.min(1 - 0.6 / l, k / n));
      const [p, q] = [lerp(a, b, t), lerp(d, c, t)];
      // Where a path runs along the front, the column stands further in, and where one goes in there is none.
      const back = [0.55, 1.4, 2.2, 3, 3.8].find((by) => !onPath(site, [p[0] + uz * by, p[1] - ux * by], 1.3));
      const open = back === undefined;
      const [x, , z] = v([p[0] + uz * (back ?? 0.55), p[1] - ux * (back ?? 0.55)], 0);
      if (!open) mesh.box(x, z, ux, uz, 0.95, 1.05, GROUND - 0.2, GROUND + UNDER, FRAME);
      const m = v(lerp(p, q, 0.5), 0);
      mesh.box(m[0], m[2], uz, -ux, far(p, q), 0.6, GROUND + UNDER - 0.9, GROUND + UNDER, FRAME, FRAME, true);
      if (open) continue;
      // Struts from the column down to the edge of the canopy.
      for (const s of [-1, 1]) {
        const tip = Math.max(0.3, Math.min(l - 0.3, t * l + s * 2.4));
        const [ex, , ez] = v([a[0] + ux * tip - uz * 1.5, a[1] + uz * tip + ux * 1.5], 0);
        details.tube([[x - uz * 0.5, GROUND + 8.6, z + ux * 0.5], [ex, GROUND + 5.35, ez]], 0.09, 5, STEEL);
      }
    }
    // The canopy, from the glass to just past the frames.
    const edge = (s: number, out: number, y: number): V3 => v([a[0] + ux * s - uz * out, a[1] + uz * s + ux * out], y);
    for (const [y, flip] of [[5.3, false], [5.18, true]] as const) {
      const corners = [edge(0, 1.6, y), edge(l, 1.6, y), v(c, y), v(d, y)] as const;
      if (flip) mesh.quad(corners[3], corners[2], corners[1], corners[0], CANOPY);
      else mesh.quad(...corners, CANOPY);
    }
    mesh.quad(edge(0, 1.6, 5.1), edge(l, 1.6, 5.1), edge(l, 1.6, 5.36), edge(0, 1.6, 5.36), STEEL);
    const ribs = Math.max(2, Math.round(l / 1.5));
    for (let k = 0; k <= ribs; k++) {
      const p = edge((k / ribs) * l, 1.6, 5.36);
      const q = v(lerp(d, c, k / ribs), 5.36);
      details.tube([p, q], 0.04, 4, STEEL);
      if (k % 3 === 1) details.turned(mix(p[0], q[0], 0.5), mix(p[2], q[2], 0.5), [[0, GROUND + 5.1], [0.13, GROUND + 5.11], [0.13, GROUND + 5.17]], 8, LAMP);
    }
  }
};

/** The wall of one bay, seen between two frames. */
function behind(site: Site, wall: Wall, bay: (deep: number) => [P, P], seed: number): void {
  const { mesh, dx, dz } = site;
  const [p, q] = bay(DEEP - 0.06);
  if (wall === 'bands') {
    mesh.wall(p, q, GROUND + 6.4, GROUND + 9.4, TEAL, { storeys: 1 });
    mesh.wall(p, q, GROUND + 14.2, GROUND + UNDER, VENTS, { storeys: 1 });
  } else if (wall === 'glass') {
    mesh.wall(p, q, GROUND + 5.6, GROUND + 7.8, VENTS, { storeys: 1 });
    mesh.wall(p, q, GROUND + 8.6, GROUND + UNDER, CLEAR, { storeys: 3 });
  } else if (wall === 'louvres') {
    staggered(mesh, bay(DEEP - 0.3), 5.6, UNDER, seed);
    const [c, d] = bay(DEEP - 0.36);
    for (const y of [7.4, 10.4, 13.4]) mesh.wall(lerp(c, d, 0.35), d, GROUND + y, GROUND + y + 1.7, VENTS, { storeys: 1 });
  } else if (wall === 'strips') {
    for (const [t0, t1] of [[0.12, 0.44], [0.54, 0.9]] as const) {
      const [c, d] = [lerp(p, q, t0), lerp(p, q, t1)];
      // Left out where a road goes in.
      if (![0, 0.5, 1].some((t) => onPath(site, [lerp(c, d, t)[0] - dx, lerp(c, d, t)[1] - dz], 1))) mesh.wall(c, d, GROUND + 0.9, GROUND + 4.4, BASE);
    }
    // Upright strips at slightly different depths, so that they shade each other.
    const [c, d] = bay(DEEP - 0.55);
    const n = Math.max(4, Math.round(far(p, q) / 0.62));
    for (let k = 0; k < n; k++) {
      const [t0, t1] = [k / n, (k + 1) / n];
      const out = (k + seed) % 2 === 0;
      const colour = STRIPS[(k * 5 + seed * 3) % STRIPS.length]!;
      mesh.wall(lerp(p, q, t0), lerp(out ? c : p, out ? d : q, t1), GROUND + 5.6, GROUND + UNDER - 0.9, colour);
    }
  } else {
    // A closed box with its underside at first floor height.
    const deep = wall === 'hung' ? -0.06 : 2.2;
    const [c, d] = bay(deep);
    staggered(mesh, [c, d], 9, UNDER + (wall === 'hung' ? 0.4 : 0), seed);
    mesh.wall(p, c, GROUND + 9, GROUND + UNDER, JOINT);
    mesh.wall(d, q, GROUND + 9, GROUND + UNDER, JOINT);
    const at = ([x, z]: P): V3 => [x, GROUND + 9, z];
    mesh.quad(at(p), at(q), at(d), at(c), SOFFIT);
    mesh.wall(p, q, GROUND + 5.6, GROUND + 8.6, wall === 'hung' ? VENTS : TEAL, { storeys: 1 });
  }
}

/** Small upright panels in rows, each row half a panel along from the one below. */
function staggered(mesh: Site['mesh'], [p, q]: [P, P], low: number, high: number, seed: number): void {
  const rows = Math.max(1, Math.round((high - low) / 1.25));
  const n = Math.max(2, Math.round(far(p, q) / 0.95));
  const l = far(p, q);
  const [nx, nz] = [(-(q[1] - p[1]) / l) * 0.05, ((q[0] - p[0]) / l) * 0.05];
  mesh.wall(p, q, GROUND + low, GROUND + high, JOINT);
  for (let r = 0; r < rows; r++) {
    const [y0, y1] = [mix(low, high, r / rows), mix(low, high, (r + 1) / rows)];
    for (let k = 0; k <= n; k++) {
      const half = r % 2 ? 0.5 : 0;
      const t0 = Math.max(0, (k - half + 0.05) / n);
      const t1 = Math.min(1, (k - half + 0.95) / n);
      if (t1 <= t0) continue;
      const [c, d] = [lerp(p, q, t0), lerp(p, q, t1)];
      mesh.wall([c[0] + nx, c[1] + nz], [d[0] + nx, d[1] + nz], GROUND + y0 + 0.05, GROUND + y1 - 0.05, PANELS[(k * 7 + r * 5 + seed * 3 + k * r) % PANELS.length]!);
    }
  }
}

// --- The screened block north of the hotel ------------------------------------

/** Small hanging plates that catch the light differently from strip to strip. */
const SCREEN = ['#8d8375', '#7d7468', '#9a9184', '#857a6b', '#746c61'].map((c) => paint(c, 'tiles'));
const POST = paint('#a9a69d');
const ROOF = paint('#d3d6d6', 'metal');
/** Its side on the avenue, going south. World metres. */
const WEST: P[] = [[1138.4, 142.8], [1138.7, 181.1], [1138, 189.2], [1135.1, 219.7], [1128.3, 249.3], [1122, 273.2]];
const HIGH = 17;

function screened(site: Site): void {
  const { mesh, details, dx, dz } = site;
  const total = WEST.slice(1).reduce((sum, p, i) => sum + far(p, WEST[i]!), 0);
  let passed = 0;
  /** Height of the ramp's floor, from the pavement in the north to the hotel in the south. */
  const ramp = (s: number): number => mix(0.6, 13.6, s / total);
  for (let i = 0; i + 1 < WEST.length; i++) {
    const [a, b] = [WEST[i]!, WEST[i + 1]!];
    const l = far(a, b);
    const [ux, uz] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    const at = (s: number, out: number): P => [a[0] + ux * s - uz * out + dx, a[1] + uz * s + ux * out + dz];
    const n = Math.max(1, Math.round(l / 4.5));
    for (let k = 0; k < n; k++) {
      const [s0, s1] = [(k / n) * l, ((k + 1) / n) * l];
      const p = at(s0, 0.3);
      const free = (s: number): boolean => !onPath(site, [at(s, 0.5)[0] - dx, at(s, 0.5)[1] - dz], 0.5);
      if (free(s0)) mesh.box(p[0], p[1], ux, uz, 0.45, 0.6, GROUND - 0.2, GROUND + HIGH, POST);
      // The screen hangs lowest in the south, where it covers the wall down to the ground.
      const low = [s0, (s0 + s1) / 2, s1].every(free) ? 0.4 : 5.6;
      const above = ramp(passed + (s0 + s1) / 2);
      if (above > low + 1.4) {
        for (let j = 0; j < 4; j++) {
          const [p0, p1] = [at(mix(s0, s1, j / 4), 0.7), at(mix(s0, s1, (j + 1) / 4), 0.7)];
          mesh.wall(p0, p1, GROUND + low, GROUND + above, SCREEN[(k * 7 + j * 3 + i) % SCREEN.length]!);
        }
      }
      details.tube([[at(s0, 0.75)[0], GROUND + HIGH - 3, at(s0, 0.75)[1]], [at(s1, 0.75)[0], GROUND + HIGH - 3, at(s1, 0.75)[1]]], 0.06, 4, POST);
    }
    // The covered ramp: a pale box that climbs along the front.
    const [y0, y1] = [ramp(passed), ramp(passed + l)];
    const side = (s: number, out: number, y: number): V3 => { const q = at(s, out); return [q[0], GROUND + y, q[1]]; };
    mesh.quad(side(0, 1.5, y0), side(l, 1.5, y1), side(l, 1.5, y1 + 1.5), side(0, 1.5, y0 + 1.5), ROOF);
    if (i === 0) {
      // Its foot is closed down to the ground until there is room to walk below.
      const [e, y] = [26, ramp(26)];
      mesh.quad(side(0, 1.5, -0.2), side(e, 1.5, -0.2), side(e, 1.5, y), side(0, 1.5, y0), ROOF);
      mesh.quad(side(0, 0, -0.2), side(0, 1.5, -0.2), side(0, 1.5, y0 + 1.5), side(0, 0, y0 + 1.5), ROOF);
      mesh.quad(side(e, 1.5, -0.2), side(e, 0, -0.2), side(e, 0, y), side(e, 1.5, y), ROOF);
    }
    mesh.quad(side(0, 1.5, y0 + 1.5), side(l, 1.5, y1 + 1.5), side(l, 0, y1 + 1.5), side(0, 0, y0 + 1.5), ROOF);
    mesh.quad(side(0, 0, y0), side(l, 0, y1), side(l, 1.5, y1), side(0, 1.5, y0), ROOF);
    // The roof's thick white edge.
    const m = at(l / 2, 0.4);
    mesh.box(m[0], m[1], ux, uz, l + 0.6, 1.8, GROUND + HIGH, GROUND + HIGH + 1, ROOF, ROOF, true);
    passed += l;
  }
}

export default {
  models: [
    { name: 'Theatres, avenue side', tile: '120_116', build: frames('7befb4e8') },
    { name: 'Casino, avenue side', tile: '120_115', build: frames('1a0e6e67') },
    { name: 'Convention centre, avenue side', tile: '120_114', build: frames('2aabcd0c') },
    { name: 'Screened block by the hotel', tile: '121_116', build: screened },
  ],
  corrections: {
    '604a3aa2': { height: 17.5, look: { kind: 'block', wall: 'curtain', street: null, colour: '#4e5a5c', accent: 'charcoal', roof: 'flat', roofColour: '#c9cbc9' }, why: 'Photos show a long dark glass hall behind a metal screen, about as high as five floors' },
    e9e01024: { hide: true, why: 'Only the bus shelter stands here, which is drawn with the bus stop' },
  },
} satisfies Landmark;
