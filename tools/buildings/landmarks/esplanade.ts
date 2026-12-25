/** Esplanade - Theatres on the Bay: two spiky shells, the mall between them, the outdoor theatre and the quay. */
import { type Site, solid } from '../generic.ts';
import type { Mesh, Paint, V3 } from '../mesh.ts';
import { cross, unit } from '../mesh.ts';
import { boundingBox, circle, contains, orient, type P, type Ring } from '../shape.ts';
import { lobby } from '../../shopfronts/kit.ts';
import { halls } from '../halls.ts';
import type { Landmark } from './index.ts';
import { DARK, STEEL, along, groundAt, mix, paint, steps } from './kit.ts';

/**
 * Everything outside the shells is drawn in the metres of this tile, which holds
 * the waterfront. x runs east along the quay and z south towards the water.
 */
const TILE = '119_117';

/** Champagne aluminium. Three close tones, because no two sheets weather alike. */
const HOODS = ['#d6cbaf', '#cfc4a6', '#dcd2b8'].map((c) => paint(c, 'plain', 'aluminium'));
const LININGS = paint('#8d8466', 'plain', 'aluminium');
const GLASS = paint('#4b7469', 'greenhouse', 'aluminium', 17);
const WHITE_STEEL = paint('#d6d6d0');
/** The mall is faced in pinkish brown granite. */
const ROSE = paint('#8f756b');
const ROSE_PALE = paint('#ab938a');
const FOYER = paint('#6f8d88', 'curtain', 'aluminium', 5);
const HALL = paint('#6f8d88', 'curtain', 'aluminium', 127);
/** Which of the kit's wall colours the foyer has. */
const FOYER_WALLS = 2;
const POSTERS = [['#2f4f74', '#c98a2b'], ['#8f2f2a', '#d3cab4'], ['#3f7f74', '#d9b04a']].map((p) => p.map((c) => paint(c)) as [Paint, Paint]);
const DOOR = paint('#3b4143', 'plain', 'aluminium');
const ROSE_DARK = paint('#5f4c45');
const UMBRELLA = [paint('#d3cab4'), paint('#8c4038')];
const FAN = paint('#878e94');
const SEAM = paint('#747b81');
const SEAMED = paint('#878e94', 'metal');
const GRANITE = paint('#b5aca1');
const GRANITE_DARK = paint('#8b847c');
const FRAME = paint('#c3c7c8', 'plain', 'aluminium');
const TIMBER = paint('#94714f');
const SAIL = paint('#d9d8d2');

const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const between = (a: V3, b: V3, t: number): V3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** One triangle, turned so that its front faces `towards`. */
function facet(mesh: Mesh, a: V3, b: V3, c: V3, towards: V3, p: Paint): void {
  const n = cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]);
  const [q, r] = dot(n, towards) > 0 ? [b, c] : [c, b];
  const i = mesh.vertex(a, [0, 0], p);
  mesh.vertex(q, [0.4, 0], p);
  mesh.vertex(r, [0.2, 0.5], p);
  mesh.triangle(i, i + 1, i + 2);
}

// --- The shells ---------------------------------------------------------------

interface Dome {
  tile: string;
  id: string;
  /** Height of the crown above the ground. */
  crown: number;
  /** The rim the glass stands on slopes: its height above the ground at the low and the high end. */
  low: number;
  high: number;
  /** Points towards the high end. */
  uphill: P;
}

/**
 * A rounded glass shell carrying a net of diamond-shaped panes, each with a folded
 * aluminium hood. The net is even all over, as on the real one, so that it has no
 * pole where the panes bunch up.
 *
 * Hoods are open on their lower side. To the east and west, and on top, they close
 * down over the panes against the sun and the shell looks pale. To the north and
 * south they stand wide open, and it looks dark, with a sharp line between the two.
 */
function dome(site: Site, { tile, id, crown, low, high, uphill }: Dome): void {
  const { mesh, details } = site;
  const ring = site.city.outline(tile, id);
  const box = boundingBox(ring);
  const c: P = [box.cx, box.cz];
  const ground = groundAt(site, ...c);
  const [ux, uz] = [box.ux, box.uz];

  /** Distance from the middle to the outline in a direction. */
  const reach = (dx: number, dz: number): number => {
    for (let i = 0; i < ring.length; i++) {
      const [ax, az] = ring[i]!;
      const [bx, bz] = ring[(i + 1) % ring.length]!;
      const [ex, ez] = [bx - ax, bz - az];
      const k = dx * ez - dz * ex;
      if (Math.abs(k) < 1e-9) continue;
      const t = ((ax - c[0]) * ez - (az - c[1]) * ex) / k;
      const s = ((ax - c[0]) * dz - (az - c[1]) * dx) / k;
      if (t > 0 && s >= -1e-6 && s <= 1 + 1e-6) return t;
    }
    throw new Error(`The outline of ${id} doesn't surround its middle`);
  };
  // The outline has corners where the halls meet the mall. Glass doesn't, so round them off.
  const TURNS = 180;
  const raw = Array.from({ length: TURNS }, (_, i) => reach(Math.cos((i / TURNS) * Math.PI * 2), Math.sin((i / TURNS) * Math.PI * 2)));
  const radii = raw.map((r, i) => {
    let sum = 0;
    for (let k = -5; k <= 5; k++) sum += raw[(i + k + TURNS) % TURNS]!;
    return Math.min(r, sum / 11);
  });
  const radius = (dx: number, dz: number): number => {
    const a = ((Math.atan2(dz, dx) / (Math.PI * 2)) * TURNS + TURNS) % TURNS;
    return mix(radii[Math.floor(a) % TURNS]!, radii[(Math.floor(a) + 1) % TURNS]!, a % 1);
  };

  /** How far down the shell a point of the flat net is: 0 at the crown, 1 at the foot. */
  const down = ([x, z]: P): number => {
    const l = Math.hypot(x, z);
    return l < 1e-6 ? 0 : l / radius(x / l, z / l);
  };
  // Even steps on the flat net should be even steps over the glass, or the panes by the rim come out twice as tall.
  const STEPS = 200;
  const typical = radii.reduce((a, b) => a + b, 0) / TURNS;
  const run = (a: number): P => [Math.sin(a) ** 0.92 * typical, Math.cos(a) ** 0.86 * (crown - (low + high) / 2)];
  const lengths = [0];
  for (let i = 1; i <= STEPS; i++) {
    const [p, q] = [run(((i - 1) / STEPS) * Math.PI * 0.5), run((i / STEPS) * Math.PI * 0.5)];
    lengths.push(lengths[i - 1]! + Math.hypot(q[0] - p[0], q[1] - p[1]));
  }
  const angle = (t: number): number => {
    const want = Math.min(1, t) * lengths[STEPS]!;
    let i = 1;
    while (i < STEPS && lengths[i]! < want) i++;
    return ((i - 1 + (want - lengths[i - 1]!) / (lengths[i]! - lengths[i - 1]!)) / STEPS) * Math.PI * 0.5;
  };
  const half = box.along * 1.04;
  const rim = (x: number, z: number): number =>
    ground + mix(low, high, Math.min(1, Math.max(0, 0.5 + (x * uphill[0] + z * uphill[1]) / half / 2)));
  const onShell = ([x, z]: P): V3 => {
    const l = Math.hypot(x, z);
    if (l < 1e-6) return [c[0], ground + crown, c[1]];
    const r = radius(x / l, z / l);
    const a = angle(l / r);
    const out = Math.sin(a) ** 0.92 * r;
    return [c[0] + (x / l) * out, mix(rim((x / l) * out, (z / l) * out), ground + crown, Math.cos(a) ** 0.86), c[1] + (z / l) * out];
  };

  // The net: diamonds with one corner uphill along the sides.
  const WIDE = 1.62;
  const TALL = 1.72;
  const corner = (i: number, j: number): P => {
    const u = ((i + j) * WIDE) / 2;
    const v = ((i - j) * TALL) / 2;
    return [ux * u - uz * v, uz * u + ux * v];
  };
  const n = Math.ceil((box.along + box.across) * 1.3);
  const longest = Math.max(...radii);
  const shortest = Math.min(...radii);
  const spine = Math.max(0, longest - shortest) * 0.8;
  const pane = new Map<string, number>();
  const glassAt = (i: number, j: number): number => {
    const key = `${i},${j}`;
    let v = pane.get(key);
    if (v === undefined) {
      // Back and forth over one pane of the pattern, so that no pane has blinds or a light on.
      v = mesh.vertex(onShell(corner(i, j)), [Math.abs(i % 2) / 2, Math.abs(j % 2) / 2], GLASS);
      pane.set(key, v);
    }
    return v;
  };
  let hoods = 0;
  for (let i = -n; i < n; i++) {
    for (let j = -n; j < n; j++) {
      const q = [corner(i, j), corner(i + 1, j), corner(i + 1, j + 1), corner(i, j + 1)];
      const depth = q.map(down);
      if (Math.min(...depth) >= 1) continue;
      const [a, b, d, e] = [glassAt(i, j), glassAt(i + 1, j), glassAt(i + 1, j + 1), glassAt(i, j + 1)];
      const p = q.map(onShell);
      const middle = between(between(p[0]!, p[2]!, 0.5), between(p[1]!, p[3]!, 0.5), 0.5);
      let normal = unit(cross(add(p[2]!, p[0]!, -1), add(p[3]!, p[1]!, -1)));
      if (dot(normal, [middle[0] - c[0], middle[1] - ground + 2, middle[2] - c[1]]) < 0) normal = [-normal[0], -normal[1], -normal[2]];
      const flipped = dot(cross(add(p[1]!, p[0]!, -1), add(p[2]!, p[0]!, -1)), normal) < 0;
      if (flipped) { mesh.triangle(a, d, b); mesh.triangle(a, e, d); } else { mesh.triangle(a, b, d); mesh.triangle(a, d, e); }

      // Uphill is towards the ridge that runs along the shell.
      const centre: P = [(q[0]![0] + q[2]![0]) / 2, (q[0]![1] + q[2]![1]) / 2];
      const s = Math.max(-spine, Math.min(spine, centre[0] * ux + centre[1] * uz));
      const away: P = [centre[0] - ux * s, centre[1] - uz * s];
      let top = 0;
      let best = -Infinity;
      q.forEach((at, k) => {
        const score = -((at[0] - centre[0]) * away[0] + (at[1] - centre[1]) * away[1]);
        if (score > best) { best = score; top = k; }
      });
      const raised = p.map((at) => add(between(at, middle, 0.035), normal, 0.22));
      const [T, L, B, R] = [raised[top]!, raised[(top + 1) % 4]!, raised[(top + 2) % 4]!, raised[(top + 3) % 4]!];
      const sun = Math.abs(normal[0]) / (Math.hypot(normal[0], normal[2]) || 1);
      const closed = Math.max(smooth(0.57, 0.64, sun), smooth(0.86, 0.93, normal[1]));
      // The open sides keep a clear band of glass around the foot, where the foyers look out.
      if (Math.max(...depth) > (closed > 0.5 ? 0.99 : 0.982)) continue;
      // Near the rim the shell stands upright, and longer hoods hang down over the glass.
      const skirt = smooth(0.62, 0.9, depth.reduce((a, b) => a + b) / 4);
      const tip = add(between(between(L, R, 0.5), B, mix(mix(0.12, 0.42, skirt), 0.74, closed)), normal, mix(mix(1.1, 1.3, skirt), 0.6, closed) * mix(1, 0.6, smooth(0.8, 1, normal[1])));
      const metal = HOODS[(((i * 7 + j * 13) % 3) + 3) % 3]!;
      facet(mesh, T, L, tip, normal, metal);
      facet(mesh, T, R, tip, normal, metal);
      const inside: V3 = [-normal[0], -normal[1], -normal[2]];
      // The undersides of the open ones are what darkens the shell from across the bay.
      const lining = closed < 0.5 ? mesh : details;
      facet(lining, T, L, tip, inside, LININGS);
      facet(lining, T, R, tip, inside, LININGS);
      hoods++;
    }
  }
  if (hoods < 2500 || hoods > 4800) throw new Error(`${id} has ${hoods} hoods; the real shells have about 3,500 each`);

  // The white rim, which reaches out past the glass.
  const turn = (t: number, out: number): P => {
    const a = t * Math.PI * 2;
    const r = radius(Math.cos(a), Math.sin(a)) + out;
    return [Math.cos(a) * r, Math.sin(a) * r];
  };
  const LOOP = 120;
  const hoop = (out: number, up: number): V3[] => Array.from({ length: LOOP + 1 }, (_, i): V3 => {
    const [x, z] = turn(-i / LOOP, out);
    return [c[0] + x, rim(x, z) + up, c[1] + z];
  });
  mesh.sheet([hoop(-3.6, -0.75), hoop(0.6, -0.75), hoop(1.7, -0.2), hoop(1.7, 0.1), hoop(-0.6, 0.18)], WHITE_STEEL);

  // V-shaped legs in front of a tall glass foyer.
  // The glass leans outwards as it rises.
  const SIDES = 72;
  for (let i = 0; i < SIDES; i++) {
    const at = (k: number, out: number, up: number | null): V3 => {
      const [x, z] = turn(-k / SIDES, out);
      return [c[0] + x, up === null ? rim(x, z) - 0.7 : ground + up, c[1] + z];
    };
    mesh.panel(at(i, -5.9, 0), at(i + 1, -5.9, 0), at(i + 1, -5.9, 0.6), at(i, -5.9, 0.6), ROSE);
    mesh.panel(at(i, -5.9, 0.6), at(i + 1, -5.9, 0.6), at(i + 1, -3.4, null), at(i, -3.4, null), FOYER);
  }
  // Paving under the rim.
  const pave = (out: number): V3[] => Array.from({ length: LOOP + 1 }, (_, i): V3 => {
    const [x, z] = turn(-i / LOOP, out);
    return [c[0] + x, ground + 0.047, c[1] + z];
  });
  mesh.sheet([pave(1.6), pave(-5.9)], GRANITE);
  const { hall } = splitMall(mallOutline(site));
  // From this tile's metres to those of the mall.
  const [mx, mz] = tile === '118_117' ? [-256, 0] : [0, -256];
  const legs = Math.round((radii.reduce((a, b) => a + b, 0) / TURNS) * Math.PI * 2 / 8.6);
  for (let i = 0; i < legs; i++) {
    const [fx, fz] = turn(i / legs, -2.4);
    // The mall hides them, except over the low roof of the entrance hall.
    const [ox, oz] = [c[0] + fx * 1.08, c[1] + fz * 1.08];
    if (site.city.over(ox - site.dx, oz - site.dz).length && !contains(hall, ox + mx, oz + mz)) continue;
    const long = Math.hypot(fx, fz);
    mesh.box(c[0] + fx, c[1] + fz, -fz / long, fx / long, 1.9, 1.3, ground, ground + 0.5, GRANITE_DARK, GRANITE);
    if (i % 3 === 0) {
      // A show banner between two pairs of legs.
      const [bx, bz] = turn((i + 0.5) / legs, -2);
      const l = Math.hypot(bx, bz);
      const [tx, tz] = [-bz / l, bx / l];
      const banner = paint(['#8f2f2a', '#2c4a6b', '#c98a2b', '#3f8f8a'][(i / 3) % 4]!);
      const [px, pz] = [c[0] + bx, c[1] + bz];
      details.box(px, pz, tx, tz, 1.1, 0.05, ground + 1.1, ground + 3.9, banner, banner, true);
      for (const e of [-0.62, 0.62]) mesh.turned(px + tx * e, pz + tz * e, [[0.05, ground], [0.05, ground + 4.1], [0, ground + 4.12]], 6, STEEL);
      details.box(px, pz, tx, tz, 0.8, 0.07, ground + 1.5, ground + 1.62, WHITE_STEEL);
      details.box(px, pz, tx, tz, 0.55, 0.07, ground + 1.78, ground + 1.86, WHITE_STEEL);
    }
    for (const s of [-0.42, 0.42]) {
      const [x, z] = turn((i + s) / legs, -0.5);
      mesh.tube([[c[0] + fx, ground, c[1] + fz], [c[0] + x, rim(x, z) - 0.6, c[1] + z]], 0.36, 8, WHITE_STEEL);
    }
  }
}

// --- The mall and its roof terrace --------------------------------------------

/** Whether a stretch of wall is out in the open, with nothing built against it. */
const inTheOpen = (rings: Ring[], a: P, b: P): boolean => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [0.15, 0.5, 0.85].every((t) => {
    const [x, z] = along(a, b, t);
    const [ox, oz] = [x - ((b[1] - a[1]) / l) * 0.8, z + ((b[0] - a[0]) / l) * 0.8];
    return !rings.some((r) => contains(r, ox, oz));
  });
};

/** A post-and-rail balustrade with thin wires. */
function railing(mesh: Mesh, fine: Mesh, a: P, b: P, y: number, tall = 1.1, gap = 2): void {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (l < 0.3) return;
  const [ux, uz] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  const n = Math.max(1, Math.round(l / gap));
  for (let i = 0; i <= n; i++) {
    const [x, z] = along(a, b, i / n);
    fine.box(x, z, ux, uz, 0.05, 0.09, y, y + tall, STEEL);
  }
  const m = along(a, b, 0.5);
  mesh.box(m[0], m[1], ux, uz, l, 0.09, y + tall, y + tall + 0.06, STEEL, STEEL, true);
  for (let k = 1; k <= 4; k++) fine.tube([[a[0], y + (tall * k) / 5, a[1]], [b[0], y + (tall * k) / 5, b[1]]], 0.012, 3, STEEL);
}

/** The middle of the round court that opens towards the outdoor theatre. */
const COURT: P = [63.5, 2];

/**
 * The mall's outline is one shape, but the entrance hall between the shells is far
 * lower than the rest. Its corners run from one shell round the front to the other.
 */
function splitMall(body: Ring): { hall: Ring; rest: Ring } {
  const nearest = (to: P): number => body.reduce((best, p, i) => (Math.hypot(p[0] - to[0], p[1] - to[1]) < Math.hypot(body[best]![0] - to[0], body[best]![1] - to[1]) ? i : best), 0);
  const [from, to] = [nearest([-4.6, -38.9]), nearest([-9.6, -26.2])];
  return { hall: body.slice(from, to + 1), rest: [...body.slice(0, from + 1), ...body.slice(to)] };
}
const mallOutline = (site: Site): Ring => site.city.outline('119_118', 'deb320d2').map(([x, z]) => [x, z - 256]);

/**
 * The entrance hall: a low glass front with a stone centre over the doors, under a
 * grey roof that rises towards the gap between the shells.
 */
function entranceHall({ mesh, details, shops }: Site, hall: Ring, y: number): void {
  const EAVES = 5.7;
  const FASCIA = 6.5;
  const RIDGE = 10.7;
  const line = hall.slice(1, -1);
  // The front line moved outwards, with its corners kept closed.
  const outwards = (i: number, out: number): P => {
    const ways = [line[i - 1] && [line[i - 1]!, line[i]!], line[i + 1] && [line[i]!, line[i + 1]!]].filter((w) => !!w) as [P, P][];
    const normals = ways.map(([a, b]): P => {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
    });
    const [nx, nz] = [normals.reduce((t, n) => t + n[0], 0), normals.reduce((t, n) => t + n[1], 0)];
    const k = out / (nx * normals[0]![0] + nz * normals[0]![1]);
    return [line[i]![0] + nx * k, line[i]![1] + nz * k];
  };
  const OVER = 3.4;
  const edge = line.map((_, i) => outwards(i, OVER));
  mesh.prism(orient([...line, ...[...edge].reverse()]), y + EAVES, y + FASCIA, FAN, FAN, true);

  // The roof, with seams running down from the ridge.
  const [first, last] = [hall[0]!, hall.at(-1)!];
  const outer: V3[] = [];
  const ridge: V3[] = [];
  const spans = edge.slice(1).map((b, i) => Math.hypot(b[0] - edge[i]![0], b[1] - edge[i]![1]));
  const total = spans.reduce((a, b) => a + b, 0);
  let gone = 0;
  spans.forEach((l, i) => {
    const n = Math.max(1, Math.round(l / 1.1));
    for (let k = 0; k < n + (i === spans.length - 1 ? 1 : 0); k++) {
      const [x, z] = along(edge[i]!, edge[i + 1]!, k / n);
      const [rx, rz] = along(first, last, (gone + (l * k) / n) / total);
      outer.push([x, y + FASCIA + 0.01, z]);
      ridge.push([rx, y + RIDGE, rz]);
    }
    gone += l;
  });
  for (let i = 0; i + 1 < outer.length; i++) {
    facet(mesh, outer[i]!, outer[i + 1]!, ridge[i]!, [0, 1, 0], FAN);
    facet(mesh, outer[i + 1]!, ridge[i + 1]!, ridge[i]!, [0, 1, 0], FAN);
    details.tube([add(outer[i]!, [0, 0.04, 0], 1), add(between(outer[i]!, ridge[i]!, 0.8), [0, 0.04, 0], 1)], 0.045, 3, SEAM);
  }
  // Glass down both sides, where the roof runs past the foyers of the shells.
  mesh.wall(first, line[0]!, y, y + FASCIA, HALL, { rise: [RIDGE - FASCIA, 0] });
  mesh.wall(line.at(-1)!, last, y, y + FASCIA, HALL, { rise: [0, RIDGE - FASCIA] });

  const heart = line.slice(1).reduce((best, b, i) => {
    const m = along(line[i]!, b, 0.5);
    const d = Math.hypot(m[0] + 49, m[1] + 52);
    return d < best.d ? { d, i } : best;
  }, { d: Infinity, i: 0 }).i;
  for (let i = 0; i + 1 < line.length; i++) {
    const [a, b] = [line[i]!, line[i + 1]!];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [ux, uz] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    const [nx, nz] = [-uz, ux];
    const at = (along: number, h: number, out = 0): V3 => [a[0] + ux * along + nx * out, y + h, a[1] + uz * along + nz * out];
    const slab = (to: Mesh, from: number, until: number, low: number, high: number, out: number, thick: number, coat: Paint): void => {
      const [x, , z] = at((from + until) / 2, 0, out + thick / 2);
      to.box(x, z, ux, uz, until - from, thick, y + low, y + high, coat, coat, true);
    };
    mesh.panel(at(0, 0), at(l, 0), at(l, EAVES), at(0, EAVES), HALL);
    // The ends are stone, with show posters.
    if (i === 0 || i === line.length - 2) {
      slab(mesh, 0, l, 0, EAVES, 0, 0.25, ROSE_PALE);
      const n = Math.max(1, Math.floor(l / 6));
      for (let k = 0; k < n; k++) {
        const [p, q] = [(l * (k + 0.5)) / n - 2.3, (l * (k + 0.5)) / n + 2.3];
        const [ground, mark] = POSTERS[(k + (i ? 1 : 0)) % POSTERS.length]!;
        slab(details, p, q, 1.3, 4.5, 0.25, 0.08, ground);
        slab(details, p + 0.5, p + 2.1, 2.2, 3.8, 0.33, 0.02, mark);
        slab(details, p + 2.5, q - 0.4, 3.2, 3.5, 0.33, 0.02, WHITE_STEEL);
        slab(details, p + 2.5, q - 0.9, 2.7, 2.85, 0.33, 0.02, WHITE_STEEL);
      }
      continue;
    }
    if (i === heart) {
      // Stone panels over a wide doorway, with glass doors standing open on either side.
      const c = l / 2;
      for (let k = 0; k < 6; k++) slab(mesh, c - 4.5 + k * 1.5 + 0.02, c - 3 + k * 1.5 - 0.02, 2.75, EAVES, 0, 0.45, k % 2 ? ROSE : ROSE_PALE);
      slab(mesh, c - 4.6, c + 4.6, 2.6, 2.75, 0, 0.6, STEEL);
      shops.room(at(c - 4.5, 0.02, 0.04), at(c + 4.5, 0.02, 0.04), 2.58, 'gallery', 9, true, FOYER_WALLS);
      for (let k = 0; k <= 6; k++) slab(details, c - 4.5 + k * 1.5 - 0.05, c - 4.5 + k * 1.5 + 0.05, 0, 2.6, 0.04, 0.12, DOOR);
      for (const k of [-3.75, -2.25, -0.75, 0.75, 2.25, 3.75]) slab(details, c + k - 0.02, c + k + 0.02, 0.8, 1.7, 0.16, 0.05, STEEL);
      continue;
    }
    // The foyer, seen between slim uprights.
    const parts = Math.max(1, Math.round(l / 9));
    for (let k = 0; k < parts; k++) shops.room(at((l * k) / parts, 0.02, 0.04), at((l * (k + 1)) / parts, 0.02, 0.04), EAVES - 0.1, 'gallery', 10, true, FOYER_WALLS);
    const panes = Math.max(1, Math.round(l / 1.5));
    for (let k = 0; k <= panes; k++) slab(details, (l * k) / panes - 0.04, (l * k) / panes + 0.04, 0, EAVES, 0.04, 0.14, FRAME);
    slab(details, 0, l, 2.6, 2.68, 0.04, 0.08, FRAME);
    slab(details, 0, l, 0, 0.12, 0.04, 0.1, DOOR);
  }

  // White lamp posts in two rows lead up to the doors.
  const [p, q] = [line[heart]!, line[heart + 1]!];
  const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
  const [ux, uz] = [(q[0] - p[0]) / l, (q[1] - p[1]) / l];
  const middle = along(p, q, 0.5);
  for (const side of [-1, 1]) {
    for (const out of [10, 17, 24]) {
      const [x, z] = [middle[0] - uz * out + ux * side * (7 + out * 0.12), middle[1] + ux * out + uz * side * (7 + out * 0.12)];
      mesh.turned(x, z, [[0.13, y], [0.11, y + 5], [0, y + 5.02]], 8, WHITE_STEEL);
    }
  }
}

function mall(site: Site): void {
  const { mesh, details } = site;
  // Outlines from the neighbouring tiles, moved into this one.
  const move = (r: Ring, x: number, z: number): Ring => r.map(([a, b]) => [a + x, b + z]);
  const { hall, rest: body } = splitMall(mallOutline(site));
  const halls = [move(site.city.outline('119_118', 'e4834e0e'), 0, -256), move(site.city.outline('118_117', '89fa5d79'), -256, 0)];
  const y = groundAt(site, 40, 40);
  const top = y + 13;
  for (let i = 0; i < body.length; i++) {
    const a = body[i]!;
    const b = body[(i + 1) % body.length]!;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l < 0.4 || (hall.includes(a) && hall.includes(b))) continue;
    const [ux, uz] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    const [nx, nz] = [-uz, ux];
    const m = along(a, b, 0.5);
    if (!inTheOpen(halls, a, b)) {
      // The shell leans in from the edge of the terrace. Close the gap behind the parapet.
      const p = (q: P, out: number): V3 => [q[0] + nx * out, top - 1.1, q[1] + nz * out];
      facet(mesh, p(a, -0.5), p(b, -0.5), p(b, 6), [0, 1, 0], GRANITE);
      facet(mesh, p(a, -0.5), p(b, 6), p(a, 6), [0, 1, 0], GRANITE);
      continue;
    }
    // Deep square openings: thick granite piers and bands stand in front of the glass.
    const DEEP = 0.85;
    for (const [h0, h1] of [[4.35, 5.75], [8.3, 9.5], [11.9, 13.05]] as const) {
      mesh.box(m[0] + (nx * DEEP) / 2, m[1] + (nz * DEEP) / 2, ux, uz, l + DEEP * 0.9, DEEP, y + h0, y + h1, ROSE, ROSE, true);
      // The joint under each course of stone.
      details.box(m[0] + nx * (DEEP + 0.004), m[1] + nz * (DEEP + 0.004), ux, uz, l + DEEP * 0.9, 0.012, y + (h0 + h1) / 2, y + (h0 + h1) / 2 + 0.035, ROSE_DARK);
    }
    mesh.box(m[0] + nx * 0.5, m[1] + nz * 0.5, ux, uz, l + 1, 1.15, y + 13.05, y + 13.3, ROSE_PALE, ROSE_PALE, true);
    // A shallow glass canopy over the shopfronts.
    mesh.box(m[0] + nx * 1, m[1] + nz * 1, ux, uz, l + 0.5, 2, y + 4.2, y + 4.32, FRAME, paint('#93a5a8', 'greenhouse'), true);
    const posts = Math.max(1, Math.round(l / 4.2));
    for (let k = 0; k < posts; k++) {
      const [x, z] = along(a, b, (k + 0.5) / posts);
      details.tube([[x + nx * 0.1, y + 5.4, z + nz * 0.1], [x + nx * 1.8, y + 4.32, z + nz * 1.8]], 0.03, 4, STEEL);
    }
    const bays = Math.max(1, Math.round(l / 3.6));
    for (let k = 0; k <= bays; k++) {
      const [x, z] = along(a, b, k / bays);
      const wide = k % bays ? 1.15 : 0.7;
      mesh.box(x + (nx * DEEP) / 2, z + (nz * DEEP) / 2, ux, uz, wide, DEEP, y + 5.75, y + 8.3, ROSE);
      mesh.box(x + (nx * DEEP) / 2, z + (nz * DEEP) / 2, ux, uz, wide, DEEP, y + 9.5, y + 11.9, ROSE);
      for (const h of [6.6, 7.45, 10.3, 11.1]) details.box(x + nx * (DEEP + 0.004), z + nz * (DEEP + 0.004), ux, uz, wide, 0.012, y + h, y + h + 0.03, ROSE_DARK);
    }
    // Restaurants put tables out on the side towards the bay.
    if (nz > 0.45 && m[1] > 20 && l > 2.6) {
      const n = Math.max(1, Math.floor(l / 4.2));
      for (let k = 0; k < n; k++) {
        const [x0, z0] = along(a, b, (k + 0.5) / n);
        const [x, z] = [x0 + nx * 3.1, z0 + nz * 3.1];
        mesh.turned(x, z, [[0.45, y], [0.05, y + 0.06], [0.05, y + 0.72], [0.5, y + 0.74], [0.5, y + 0.78], [0, y + 0.78]], 10, TIMBER);
        details.turned(x, z, [[0.03, y + 0.78], [0.03, y + 2.5]], 5, STEEL);
        details.turned(x, z, [[1.45, y + 2.25], [1.45, y + 2.4], [0, y + 2.85]], 8, UMBRELLA[(i + k) % 2]!);
        details.turned(x, z, [[0, y + 2.8], [1.44, y + 2.27]].reverse() as P[], 8, UMBRELLA[(i + k) % 2]!);
        for (const e of [-0.85, 0.85]) {
          details.box(x + ux * e, z + uz * e, ux, uz, 0.42, 0.42, y + 0.42, y + 0.47, DARK, DARK, true);
          details.box(x + ux * e * 1.25, z + uz * e * 1.25, ux, uz, 0.04, 0.42, y + 0.47, y + 0.9, DARK);
          for (const f of [-0.18, 0.18]) details.box(x + ux * e, z + uz * e + f, 1, 0, 0.36, 0.03, y, y + 0.42, DARK);
        }
      }
    }
    railing(mesh, details, a, b, top, 0.55, 2.4);
    // Terraces ring the round court.
    if (Math.hypot(m[0] - COURT[0], m[1] - COURT[1]) < 15) {
      for (const h of [4.6, 8.7]) {
        const [p, q]: [P, P] = [[a[0] + nx * 1.95, a[1] + nz * 1.95], [b[0] + nx * 1.7, b[1] + nz * 1.7]];
        const slab: Ring = orient([a, b, q, p]);
        mesh.prism(slab, y + h, y + h + 0.4, ROSE_PALE, GRANITE, true);
        railing(mesh, details, p, q, y + h + 0.4, 1, 1.8);
      }
    }
  }

  // The roof terrace: timber walks, lawns and frangipani tubs.
  const taken: [number, number, number][] = [[9.6, 21.8, 29], [66, -44, 16], [-34, -44, 34]];
  const free = (x: number, z: number, margin: number): boolean => {
    if (taken.some(([a, b, r]) => Math.hypot(x - a, z - b) < r + margin * 0.6)) return false;
    const ring = circle(x, z, margin, 8);
    return ring.every(([a, b]) => contains(body, a, b) && !halls.some((h) => contains(h, a, b)));
  };
  const deck = top - 1.05;
  for (let gx = -52; gx < 100; gx += 9) {
    for (let gz = -90; gz < 48; gz += 9) {
      const x = gx + ((gz / 9) % 2 ? 2 : 0);
      if (!free(x, gz, 5.2) || Math.abs(Math.round(gx * 5 + gz * 3)) % 4 > 1) continue;
      const lawn = Math.abs(Math.round(gx * 3 + gz)) % 3 !== 0;
      mesh.box(x, gz, 1, 0, 7, 6.4, deck, deck + 0.45, GRANITE, paint(lawn ? '#5f8a45' : '#4f7a3c', 'planting', 'planting'));
      if (!lawn) {
        for (let k = 0; k < 5; k++) {
          const a = k * 2.4 + gx;
          details.turned(x + Math.cos(a) * 1.9, gz + Math.sin(a) * 1.7, [[0.75, deck + 0.4], [1, deck + 1], [0.55, deck + 1.6], [0, deck + 1.75]], 7, paint('#4f7a3c', 'planting', 'planting'));
        }
      }
    }
  }
  // The drum beside the concert hall: a dark window band under a wide grey roof.
  const drum = (x: number, z: number, r: number, eaves: number, peak: number, roof: Paint): void => {
    mesh.turned(x, z, [[r - 1.6, deck], [r - 1.6, deck + eaves]], 48, paint('#4d5a5e', 'curtain', 'aluminium', 7), [r, eaves / 8]);
    mesh.turned(x, z, [[r - 1.6, deck + eaves - 0.35], [r + 1.1, deck + eaves - 0.1], [r + 1.1, deck + eaves + 0.15], [r * 0.5, mix(deck + eaves + 0.15, deck + peak, 0.55)], [0, deck + peak]], 48, roof, [r / 2, 3]);
  };
  drum(9.6, 21.8, 26.4, 2.6, 5.4, SEAMED);
  // The round hall between the theatre and the court.
  drum(66, -44, 13.4, 2.4, 3.1, paint('#b8ada0', 'metal'));
  entranceHall(site, hall, y);
  // The paved forecourt in front of it.
  mesh.floor(orient([[-30, -77], [-40, -81], [-51, -64], [-58, -55], [-68, -52], [-67, -36], [-67, -20], [-63, -11], [-56, -14], [-56, -30], [-52, -43], [-46, -55], [-38, -67]]), y + 0.047, GRANITE);
}

// --- The outdoor theatre ------------------------------------------------------

/** Curved stone steps looking over a round stage to the bay, under two white sails hung from tall masts. */
function outdoorTheatre(site: Site): void {
  const { mesh, details } = site;
  const y = groundAt(site, 62, 60);
  const stage: P = [61.8, 74.2];

  // The point is paved in pale stone. This lies just above the ground and below the paths.
  mesh.floor(orient([[34, 58], [44, 50.5], [56, 46], [68, 46], [80, 49.5], [91, 57], [87, 76.5], [89, 80.4], [84.3, 83.4], [77.7, 86.7], [70.5, 88.7], [63.1, 89.1], [54.8, 88.6], [46.8, 85.8], [41.2, 82.8], [37, 79.7], [33.8, 76.7], [36.2, 73]]), y + 0.047, GRANITE);

  // Seats: five steps, each a comfortable bench high, cut by two aisles.
  const at = (r: number, a: number): P => [stage[0] + Math.sin(a) * r, stage[1] - Math.cos(a) * r];
  const SPREAD = 1.02;
  const FIRST = 11.4;
  const DEEP = 1.35;
  const STEP = 0.46; // also just high enough for the builder to stop the bike at the first row
  const blocks: [number, number][] = [[-SPREAD, -0.38], [-0.31, 0.31], [0.38, SPREAD]];
  const sector = (r0: number, r1: number, a0: number, a1: number): Ring => {
    const n = 10;
    return orient([...steps(n).map((t) => at(r1, mix(a0, a1, t))), ...steps(n).reverse().map((t) => at(r0, mix(a0, a1, t)))]);
  };
  for (let k = 0; k < 5; k++) {
    const r = FIRST + k * DEEP;
    for (const [a0, a1] of blocks) {
      mesh.prism(sector(r, FIRST + 5 * DEEP, a0, a1), y + k * STEP, y + (k + 1) * STEP, GRANITE_DARK, GRANITE);
      // Timber slats on the front half of each step.
      details.prism(sector(r + 0.08, r + 0.62, a0 + 0.012, a1 - 0.012), y + (k + 1) * STEP, y + (k + 1) * STEP + 0.05, TIMBER);
    }
    // Aisle steps, two to a row.
    for (const [a0, a1] of [[-0.38, -0.31], [0.31, 0.38]] as const) {
      mesh.prism(sector(r, FIRST + 5 * DEEP, a0, a1), y + k * STEP, y + (k + 0.5) * STEP, GRANITE);
      mesh.prism(sector(r + DEEP / 2, FIRST + 5 * DEEP, a0, a1), y + (k + 0.5) * STEP, y + (k + 1) * STEP, GRANITE);
    }
  }
  const back = FIRST + 5 * DEEP;
  for (const t of steps(14).slice(0, -1)) railing(mesh, details, at(back - 0.1, mix(-SPREAD, SPREAD, t)), at(back - 0.1, mix(-SPREAD, SPREAD, t + 1 / 14)), y + 5 * STEP, 1.05, 1.6);

  // The stage, with the bay behind it.
  const boards = circle(stage[0], stage[1], 7.4, 40);
  mesh.prism(boards, y, y + 0.85, paint('#5b544c'), TIMBER);
  mesh.walls(circle(stage[0], stage[1], 7.46, 40), y + 0.66, y + 0.8, FRAME);
  for (const s of [-1, 1]) {
    // Loudspeakers and monitors.
    details.box(stage[0] + s * 6, stage[1] - 1.5, 1, 0, 0.8, 0.75, y + 0.85, y + 2.6, DARK);
    details.box(stage[0] + s * 2.3, stage[1] - 6, 1, 0, 0.7, 0.45, y + 0.85, y + 1.2, DARK);
  }

  // The big sail over the seats: a fan of five bays, scalloped at the back, with a high arch facing the stage.
  const BAYS = 5;
  const bend = (p: P[], t: number): P => { // through three points
    const [a, b, c] = p as [P, P, P];
    const [k0, k1, k2] = [2 * (t - 0.5) * (t - 1), -4 * t * (t - 1), 2 * t * (t - 0.5)];
    return [a[0] * k0 + b[0] * k1 + c[0] * k2, a[1] * k0 + b[1] * k1 + c[1] * k2];
  };
  const bay = (t: number): number => Math.abs(Math.sin(t * BAYS * Math.PI)); // 0 on the ridges between bays
  const big = (t: number, k: number): V3 => {
    const front = bend([[46.5, 68], [61.5, 63.5], [76, 68.5]], t);
    const behind = bend([[35.5, 56.5], [62, 46.8], [87.5, 58]], t);
    const reach = k * (1 - 0.13 * bay(t) * k);
    const arch = 6.2 + 7.6 * Math.sin(t * Math.PI) ** 0.8;
    const eaves = 6.4 + 3.4 * Math.sin(t * Math.PI);
    return [mix(front[0], behind[0], reach), y + mix(arch, eaves, k) - 1.5 * Math.sin(k * Math.PI * 0.75) - 1.15 * bay(t) * k, mix(front[1], behind[1], reach)];
  };
  // The small sail over the stage: a vault that narrows to its two feet, open to the seats and to the bay.
  const small = (t: number, k: number): V3 => {
    const wide = 2.2 + 4.8 * Math.sin(t * Math.PI);
    const height = 2.9 + 6.9 * Math.sin(t * Math.PI) ** 0.75;
    return [mix(45.8, 78.2, t), y + height - 1.1 * Math.sin(k * Math.PI) * Math.sin(t * Math.PI) + (0.5 - k) * 1.4 * Math.sin(t * Math.PI), 75.8 + (k - 0.5) * 2 * wide];
  };
  const LINING = paint('#c9c7be');
  for (const [sail, across, deep] of [[big, BAYS * 8, 7], [small, 24, 5]] as const) {
    const rows = (drop: number): V3[][] => steps(deep).map((k) => steps(across).map((t): V3 => add(sail(t, k), [0, -drop, 0])));
    const upward = (r: V3[][]): boolean => {
      const [a, b, d] = [r[0]![1]!, r[0]![2]!, r[1]![1]!];
      return cross(add(b, a, -1), add(d, a, -1))[1] > 0;
    };
    const flip = (r: V3[][]): V3[][] => r.map((row) => [...row].reverse());
    const cloth = rows(0);
    const below = rows(0.07);
    mesh.sheet(upward(cloth) ? cloth : flip(cloth), SAIL);
    mesh.sheet(upward(below) ? flip(below) : below, LINING);
    // Steel pipe along the front arch, and cables in the other edges.
    mesh.tube(steps(across).map((t) => sail(t, 0)), 0.17, 6, WHITE_STEEL);
    mesh.tube(steps(across).map((t) => sail(t, 1)), sail === small ? 0.17 : 0.06, 5, WHITE_STEEL);
    for (const t of [0, 1]) mesh.tube(steps(deep).map((k) => sail(t, k)), 0.1, 5, WHITE_STEEL);
  }
  for (const k of steps(BAYS).slice(1, -1)) details.tube(steps(6).map((t) => add(big(k, t), [0, -0.12, 0])), 0.07, 5, WHITE_STEEL);

  // Tapered white masts. The tallest stands at the water's edge.
  const mast = (foot: P, head: V3, thick: number, ties: V3[]): void => {
    mesh.tube([[foot[0], y, foot[1]], between([foot[0], y, foot[1]], head, 0.35), head], (t) => thick * (t < 0.4 ? 0.75 + t * 0.625 : 1 - ((t - 0.4) / 0.6) * 0.86), 12, WHITE_STEEL);
    mesh.turned(foot[0], foot[1], [[thick * 1.7, y], [thick * 1.7, y + 0.5], [0, y + 0.5]], 14, GRANITE_DARK);
    for (const tie of ties) mesh.tube([between([foot[0], y, foot[1]], head, 0.93), tie], 0.035, 4, STEEL);
  };
  mast([41.6, 78.6], [39.2, y + 25, 80.4], 0.78, [small(0.12, 0.5), small(0.4, 0.5), big(0.02, 0), [44.8, y, 82.6]]);
  mast([43.4, 51.9], [41.6, y + 17, 49.6], 0.42, [big(0.2, 1), big(0, 1)]);
  mast([62, 46.9], [62, y + 20, 44.6], 0.46, [big(0.4, 1), big(0.6, 1), big(0.5, 0)]);
  mast([80.6, 52.6], [82.6, y + 17, 50.4], 0.42, [big(0.8, 1), big(1, 1)]);
  // Struts that hold the corners of the sails.
  for (const [foot, corner] of [[[44.6, 69.4], big(0, 0)], [[78, 70], big(1, 0)], [[45, 75.8], small(0, 0.5)], [[79, 75.8], small(1, 0.5)], [[36.8, 58.4], big(0, 1)], [[86.4, 59.8], big(1, 1)]] as [P, V3][]) {
    mesh.tube([[foot[0], y, foot[1]], corner], 0.16, 8, WHITE_STEEL);
  }
  // A lighting truss over the front of the stage.
  for (const h of [0, 0.45]) details.tube([[53, y + 8.2 + h, 67.6], [70.6, y + 8.2 + h, 67.6]], 0.04, 4, STEEL);
  for (let i = 0; i <= 16; i++) {
    const x = 53 + i * 1.1;
    details.tube([[x, y + 8.2, 67.6], [x + 0.55, y + 8.65, 67.6]], 0.025, 3, STEEL);
    if (i % 2 === 0) details.turned(x, 67.6, [[0.17, y + 7.65], [0.12, y + 8.1], [0, y + 8.15]], 8, DARK);
  }
  for (const x of [53, 70.6]) details.tube([[x, y + 8.6, 67.6], [x, y + 11, 67.6]], 0.03, 4, STEEL);
}

// --- The Singtel Waterfront Theatre -------------------------------------------

/**
 * A long box beside the outdoor theatre. The side to the bay is a deep steel frame
 * split into uneven shelves; the other sides are folded metal, after the shells.
 */
function waterfrontTheatre(site: Site): void {
  const { mesh, details } = site;
  const box = site.city.outline(TILE, '9de00120');
  const corner = (x: number, z: number): P => box.reduce((best, p) => (Math.hypot(p[0] - x, p[1] - z) < Math.hypot(best[0] - x, best[1] - z) ? p : best));
  const [nw, ne, se, sw] = [corner(158.8, 20.6), corner(228, 25.5), corner(226, 54.8), corner(156.8, 50)];
  const y = groundAt(site, 190, 38);
  const top = y + 17;
  const hall: Ring = orient([nw, ne, se, sw]);
  const metal = [paint('#b7ab95', 'plain', 'aluminium'), paint('#aa9f8a', 'plain', 'aluminium')];
  const glass = paint('#7f959b', 'curtain', 'aluminium', 21);

  // The back and the two ends.
  for (const [a, b] of [[sw, nw], [nw, ne], [ne, se]] as const) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [nx, nz] = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
    mesh.wall(b, a, y, y + 4.8, paint('#b9ab93', 'lobby', 'aluminium', 9));
    halls(site, b, a, y + 0.03, y + 4.8, { key: `waterfront/${a[0]}`, rooms: ['lounge', 'gallery', 'lobby'], metal: '#4a4038', stone: '#a4967e' });
    const across = Math.round(l / 5);
    const tall = 12.2 / 3;
    for (let r = 0; r < 3; r++) {
      for (let k = 0; k < across; k++) {
        const at = (t: number, h: number, out: number): V3 => {
          const [x, z] = along(a, b, (k + t) / across);
          return [x + nx * out, y + 4.8 + (r + h) * tall, z + nz * out];
        };
        // Each panel is folded along one diagonal; neighbours fold the other way.
        const odd = (r + k) % 2 === 0;
        const [p, q, s, t] = [at(0, 0, 0), at(1, 0, 0), at(1, 1, 0), at(0, 1, 0)];
        const m = at(odd ? 0.35 : 0.65, 0.4, 0.75);
        for (const [e, f, shade] of [[p, q, 1], [q, s, 0], [s, t, 0], [t, p, 1]] as const) facet(mesh, e, f, m, [nx, 0.01, nz], metal[shade]!);
      }
    }
  }
  mesh.floor(hall, top, paint('#a59c8f', 'roof'));
  mesh.box(192, 33, (ne[0] - nw[0]) / 69.4, (ne[1] - nw[1]) / 69.4, 30, 14, top, top + 3.4, paint('#b9ab93', 'metal'), GRANITE_DARK);

  // The side to the bay: a glass wall behind shelves.
  const l = Math.hypot(se[0] - sw[0], se[1] - sw[1]);
  const [ux, uz] = [(se[0] - sw[0]) / l, (se[1] - sw[1]) / l];
  const [nx, nz] = [-uz, ux];
  mesh.wall(sw, se, y, y + 4.8, paint('#a9b4b4', 'lobby', 'aluminium', 3));
  // The foyer with its doors in the middle, a cafe to one side and pictures to the other.
  const [left, right] = [along(sw, se, 0.33), along(sw, se, 0.67)];
  const glazing = { metal: '#33383b', stone: '#8f9698', bay: 11.5 };
  halls(site, sw, left, y + 0.03, y + 4.8, { key: 'waterfront/left', rooms: ['cafe', 'cafe'], ...glazing });
  lobby(site, { key: 'waterfront', a: left, b: right, floor: y + 0.03, head: y + 4.8, metal: glazing.metal, named: false });
  halls(site, right, se, y + 0.03, y + 4.8, { key: 'waterfront/right', rooms: ['gallery', 'lounge'], ...glazing });
  mesh.wall(sw, se, y + 4.8, top, glass);
  const DEPTH = 1.9;
  const bar = (from: number, to: number, h0: number, h1: number, thick: number): void => {
    const [x, z] = along(sw, se, (from + to) / 2);
    mesh.box(x + (nx * DEPTH) / 2, z + (nz * DEPTH) / 2, ux, uz, (to - from) * l + thick, DEPTH, y + h0, y + h1, FRAME, FRAME, true);
  };
  for (const h of [4.8, 8.9, 13, 16.9]) bar(0, 1, h, h + 0.3, 0.3);
  const splits = [[0, 0.09, 0.24, 0.33, 0.52, 0.61, 0.79, 0.88, 1], [0, 0.15, 0.24, 0.42, 0.52, 0.7, 0.79, 1], [0, 0.09, 0.33, 0.42, 0.61, 0.7, 0.88, 1]];
  splits.forEach((cuts, r) => {
    const low = [4.8, 8.9, 13][r]!;
    for (const t of cuts) bar(t, t, low, low + 4.1, 0.28);
    cuts.slice(0, -1).forEach((t, k) => {
      const u = cuts[k + 1]!;
      // Some shelves are halved, as on an old curio cabinet.
      if ((k + r) % 3 === 0) bar(t, u, low + 2.2, low + 2.36, 0);
      if ((k * 2 + r) % 5 === 1) {
        const [x, z] = along(sw, se, (t + u) / 2);
        details.box(x + nx, z + nz, ux, uz, (u - t) * l - 1, 0.6, y + low + 0.3, y + low + 0.75, GRANITE_DARK, paint('#4f7a3c', 'planting', 'planting'));
      }
    });
  });
  // Round columns carry the front of the frame.
  for (const t of [0.01, 0.17, 0.33, 0.5, 0.67, 0.83, 0.99]) {
    const [x, z] = along(sw, se, t);
    mesh.turned(x + nx * 1.5, z + nz * 1.5, [[0.27, y], [0.27, y + 4.8]], 12, FRAME);
  }
}

// --- The quay -----------------------------------------------------------------

/** The water's edge from Esplanade Bridge to the far side of the Waterfront Theatre, as the ground tiles have it. */
const QUAY: P[] = [
  [-74.3, 64.8], [-50.5, 62.9], [0, 64.7], [29.8, 65.8], [35.3, 73.2], [32.6, 77], [36.2, 80.3], [40.7, 83.6], [46.3, 86.7], [54.6, 89.5], [63.1, 90],
  [70.7, 89.6], [78.1, 87.6], [84.8, 84.2], [89.9, 80.6], [87.8, 76.6], [95, 69.1], [117, 70.3], [115.7, 95.5], [112, 95.5], [112, 98.9], [121, 99.2], [121.1, 95.5], [118.5, 95.5], [119.8, 70.5],
  [137.1, 71.6], [206.3, 75], [223.5, 86.6], [229.7, 100.2],
];

function quay(site: Site): void {
  const { mesh, details } = site;
  const y = groundAt(site, 20, 60);
  // Seen from the land the water is on the right, so step to the left to stand on the quay.
  for (let i = 0; i + 1 < QUAY.length; i++) {
    const [a, b] = [QUAY[i]!, QUAY[i + 1]!];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [ux, uz] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    const back = (p: P): P => [p[0] + uz * 0.18, p[1] - ux * 0.18];
    const m = along(back(a), back(b), 0.5);
    mesh.box(m[0], m[1], ux, uz, l + 0.3, 0.46, y - 0.3, y + 0.5, GRANITE_DARK, GRANITE);
    railing(mesh, details, back(a), back(b), y + 0.5, 0.67, 2.5);
  }
}

export default {
  models: [
    { name: 'Esplanade Concert Hall', tile: '118_117', build: (site) => dome(site, { tile: '118_117', id: '89fa5d79', crown: 34, low: 5.5, high: 11, uphill: [0.97, -0.24] }) },
    { name: 'Esplanade Theatre', tile: '119_118', build: (site) => dome(site, { tile: '119_118', id: 'e4834e0e', crown: 35, low: 5.5, high: 11.5, uphill: [0.3, 0.95] }) },
    { name: 'Esplanade Mall', tile: TILE, build: mall },
    { name: 'Esplanade Outdoor Theatre', tile: TILE, build: outdoorTheatre },
    { name: 'Singtel Waterfront Theatre', tile: TILE, build: waterfrontTheatre },
    { name: 'Esplanade quay', tile: TILE, build: quay },
  ],
  draw(block, site) {
    if (!block.feature.id.startsWith('deb320d2')) return false;
    // Without the entrance hall, which is far lower. Its front is drawn where the outline is.
    solid({ ...block, ring: splitMall(block.ring.map(([x, z]) => [x + site.dx, z + site.dz - 256])).rest.map(([x, z]) => [x - site.dx, z - site.dz + 256]) }, site);
    return true;
  },
  corrections: {
    '89fa5d79': { hide: true, why: 'Esplanade Concert Hall is modelled by hand' },
    e4834e0e: { hide: true, why: 'Esplanade Theatre is modelled by hand' },
    '6ee3b851': { hide: true, why: 'Esplanade Outdoor Theatre is modelled by hand' },
    '9de00120': { hide: true, why: 'Singtel Waterfront Theatre is modelled by hand' },
    '160ed51c': {
      look: { kind: 'block', wall: 'punched', street: 'mall', colour: '#8f756b', roof: 'flat', roofColour: '#a59c8f' },
      why: 'Esplanade Annexe, in the same stone as the mall',
    },
    deb320d2: {
      look: { kind: 'block', wall: 'ribbon', street: 'mall', colour: '#8f756b', roof: 'flat', roofColour: '#a59c8f' },
      why: 'Esplanade Mall. Its sunshades, canopies and roof terrace are modelled by hand',
    },
  },
} satisfies Landmark;
