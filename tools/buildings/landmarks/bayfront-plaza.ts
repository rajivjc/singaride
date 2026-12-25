/**
 * Bayfront Plaza, at the hotel end of Gardens by the Bay: the SG50 Lattice, an open
 * shell of perforated aluminium panels on a steel grid, and the IMBA Theatre beside it.
 *
 * The outlines are mapped, and the lattice follows published figures and two photos: a low,
 * wide mound with a nearly closed silver skin and thick rims round its arches. The halls
 * have a white ceiling on slim dark columns, as in photos. Where their rooms are is a
 * guess, and so are the theatre's height and walls.
 */
import { PAVING } from '../../../src/modules/gardens/layout.ts';
import { slice } from '../blocking.ts';
import { nearestOn, type Block } from '../city.ts';
import { edgesOf, solid, type Edge, type Site } from '../generic.ts';
import type { V3 } from '../mesh.ts';
import { boundingBox, centroid, circle, contains, inset, type P, type Ring } from '../shape.ts';
import type { Landmark } from './index.ts';
import { groundAt, mix, paint, resample } from './kit.ts';

const LATTICE = 'd2de4165';
const THEATRE = 'f9c60379';

const HALLS = ['d803e3a3', '18bc1b2f'];

const SKIN = paint('#a7adb0', 'metal');
const INNER = paint('#8f9496', 'metal');
const RIM = paint('#d3d5d2');
const FLOOR = paint('#cfc7b8', 'roof');

/**
 * The six corners of the lattice, in tile metres. Its sides are open and closed in turn:
 * an arch for people to walk in by, then a long stretch that comes down to the ground.
 */
const CORNERS: P[] = [[95.23, 129.51], [129.17, 128.17], [139.08, 152.38], [133.37, 167.87], [98.64, 181.55], [78.57, 154.66]];
const RISE = 15.5;
/** Rows of triangles from the crown down to the edge. */
const ROWS = 19;
/**
 * The skin leans so far that the bike must stop at several heights of it, in metres above
 * the ground. The highest keeps a rider's head clear of the grid behind it.
 */
const STOPS = [0.2, 0.8, 1.4, 2, 2.5];

/** The outline from each corner to the next. */
function arcs(ring: Ring): P[][] {
  const start = CORNERS.map(([x, z]) => ring.reduce((best, p, i) => (Math.hypot(p[0] - x, p[1] - z) < Math.hypot(ring[best]![0] - x, ring[best]![1] - z) ? i : best), 0));
  const forward = (start[1]! - start[0]! + ring.length) % ring.length < ring.length / 2 ? 1 : -1;
  return start.map((from, k) => {
    const to = start[(k + 1) % start.length]!;
    const line: P[] = [ring[from]!];
    for (let i = from; i !== to;) line.push(ring[i = (i + forward + ring.length) % ring.length]!);
    return line;
  });
}

/** The point a share of the way along a line. */
function alongLine(line: P[], t: number): P {
  const lengths = line.slice(1).map((p, i) => Math.hypot(p[0] - line[i]![0], p[1] - line[i]![1]));
  let left = t * lengths.reduce((a, b) => a + b, 0);
  for (let i = 0; i < lengths.length; i++) {
    if (left <= lengths[i]!) return [mix(line[i]![0], line[i + 1]![0], left / lengths[i]!), mix(line[i]![1], line[i + 1]![1], left / lengths[i]!)];
    left -= lengths[i]!;
  }
  return line.at(-1)!;
}

function lattice(site: Site): void {
  const { mesh, details } = site;
  const ring = site.city.outline('121_114', LATTICE);
  const [cx, cz] = centroid(ring);
  const y = groundAt(site, cx, cz);
  const sides = arcs(ring);
  const paths = site.city.streetsNear(cx - site.dx, cz - site.dz, 40).filter((s) => s.level === 0);

  /** How high the edge is at each step along a side. */
  const edges = sides.map((line, side) => {
    const span = Math.hypot(line.at(-1)![0] - line[0]![0], line.at(-1)![1] - line[0]![1]);
    const steps = Array.from({ length: ROWS + 1 }, (_, i) => i / ROWS);
    if (side % 2 === 0) return steps.map((t) => Math.min(8.4, span * 0.3) * Math.sin(Math.PI * t) ** 0.8);
    // On the ground, but lifted into a low doorway where a mapped path goes through.
    return steps.map((t) => {
      const [x, z] = alongLine(line, t);
      const off = Math.min(...paths.map((s) => nearestOn(s, x - site.dx, z - site.dz).distance - s.width / 2));
      return 3.4 * Math.min(1, Math.max(0, (4.8 - off) / 2.4)) ** 0.7;
    });
  });

  /** A joint of the grid: `row` out from the crown, `step` of `row` along one side, `drop` below the skin. */
  const joint = (side: number, row: number, step: number, drop = 0): V3 => {
    const s = (side + (step === row ? 1 : 0)) % sides.length;
    const t = row && step < row ? step / row : 0;
    const [px, pz] = alongLine(sides[s]!, t);
    const at = t * ROWS;
    const low = edges[s]![Math.floor(at)]!;
    const edge = mix(low, edges[s]![Math.min(ROWS, Math.floor(at) + 1)]!, at % 1);
    const k = row / ROWS;
    // Round over the sides, and a soft hump that flattens out towards the corners.
    const corner = Math.cos(Math.PI * t) ** 2;
    const fall = mix(k ** 2.1, k * k * (3 - 2 * k), corner);
    return [mix(cx, px, k * (1 - drop * 0.02)), Math.max(y + 0.02, y + mix(RISE, edge, fall) - drop), mix(cz, pz, k * (1 - drop * 0.02))];
  };

  const between = (a: V3, b: V3, k: number): V3 => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
  /** Both faces of a flat piece. */
  const plate = (to: typeof mesh, a: V3, b: V3, c: V3, d: V3, p: typeof SKIN): void => {
    to.quad(a, b, c, d, p);
    to.quad(d, c, b, a, p);
  };
  /**
   * One triangle of the skin: slim bars along two of its sides, and a perforated plate in the
   * middle that touches them and leaves three small holes.
   */
  const cell = (a: V3, b: V3, c: V3): void => {
    for (const h of STOPS) {
      const cut = slice([a, b, c], y + h);
      if (cut) site.blockers.walls.push([...cut[0], ...cut[1], y - 1, y + 3]);
    }
    const slim = 0.17;
    plate(mesh, a, b, between(b, c, slim), between(a, c, slim), SKIN);
    plate(mesh, a, between(a, b, slim), between(c, b, slim), c, SKIN);
    const [p, q, r] = [between(a, b, 0.5), between(b, c, 0.5), between(c, a, 0.5)];
    for (const [u, v, w] of [[p, q, r], [r, q, p]] as const) {
      const i = mesh.vertex(u, [0, 0], SKIN);
      mesh.vertex(v, [0.3, 0], SKIN);
      mesh.vertex(w, [0.15, 0.3], SKIN);
      mesh.triangle(i, i + 1, i + 2);
    }
  };

  for (let side = 0; side < sides.length; side++) {
    for (let row = 1; row <= ROWS; row++) {
      for (let i = 0; i < row; i++) {
        const [a, b, c] = [joint(side, row, i), joint(side, row, i + 1), joint(side, row - 1, i)];
        cell(a, b, c);
        if (i < row - 1) cell(joint(side, row - 1, i + 1), c, b);
      }
    }
    // The steel grid behind the skin has triangles twice as wide, so it needs even rows.
    for (let row = 2; row <= ROWS; row += 2) {
      for (let i = 0; i < row; i += 2) {
        const [a, b, c] = [joint(side, row, i, 0.6), joint(side, row, i + 2, 0.6), joint(side, row - 2, i, 0.6)];
        // Low bars are part of the model that stops the bike, and the others are only seen from near.
        for (const [p, q] of [[a, b], [b, c], [c, a]] as const) (Math.min(p[1], q[1]) < y + 2.2 ? mesh : details).tube([p, q], 0.06, 3, INNER);
      }
    }
    // A thick smooth rim stands proud round each arch, and a slim one lies along the ground.
    const edge = Array.from({ length: ROWS + 1 }, (_, i) => joint(side, ROWS, i));
    mesh.tube(edge, side % 2 === 0 ? 0.34 : 0.12, side % 2 === 0 ? 8 : 5, RIM);
  }
  // A hair under the mapped path, which crosses it.
  for (const paved of [ring, ...HALLS.map((id) => site.city.outline('121_114', id))]) mesh.floor(paved, y + PAVING - 0.015, FLOOR);
}

/** A little blue, because the ground throws warm light up at a ceiling. */
const ROOF = paint('#dfe6f4');
const FASCIA = paint('#3b3e40');
const RIBBED = paint('#6e5646');
const HALL_GLASS = paint('#c4c6c0', 'lobby');

/** The halls round the lattice: a flat white ceiling on slim dark columns, open at the sides, with round rooms under it. */
function hall(block: Block, site: Site): void {
  const { mesh, details, city, dx, dz } = site;
  const { ground, top } = block;
  const ring = block.ring.map(([x, z]): P => [x + dx, z + dz]);
  const ceiling = top - 0.55;
  mesh.walls(ring, ceiling, top, FASCIA);
  mesh.floor(ring, top, paint('#c9c6bc', 'roof'));
  mesh.floor(ring, ceiling, ROOF, [], true);
  const isFree = ([x, z]: P, room: number): boolean => city.streetsNear(x - dx, z - dz, 14).every((s) => s.level !== 0 || nearestOn(s, x - dx, z - dz).distance > s.width / 2 + room);

  const line = inset(ring, 0.7);
  for (const p of resample(line, Math.round(perimeter(line) / 5.5))) {
    if (!isFree(p, 0.5)) continue;
    mesh.walls(circle(...p, 0.13, 7), ground, ceiling, FASCIA);
    site.blockers.circles.push([...p, 0.13, ground - 0.5, ceiling]);
  }

  // Rooms go where the roof is widest.
  const { cx, cz } = boundingBox(ring);
  const spots: { at: P; room: number }[] = [];
  for (let x = cx - 90; x < cx + 90; x += 1.5) {
    for (let z = cz - 90; z < cz + 90; z += 1.5) {
      if (contains(ring, x, z)) spots.push({ at: [x, z], room: toEdge(ring, [x, z]) });
    }
  }
  const rooms: { at: P; radius: number }[] = [];
  for (const { at, room } of spots.sort((a, b) => b.room - a.room)) {
    const radius = Math.min(room - 2.2, 7.5);
    if (radius < 1.6) break;
    if (rooms.some((r) => Math.hypot(r.at[0] - at[0], r.at[1] - at[1]) < r.radius + radius + 3) || !isFree(at, radius + 0.8)) continue;
    rooms.push({ at, radius });
  }
  rooms.forEach(({ at, radius }, i) => {
    const round = circle(...at, radius, Math.round(radius * 5) + 6);
    // Every third room is a glass one, and the others have ribs of dark timber.
    mesh.walls(round, ground, ceiling, i % 3 === 0 ? HALL_GLASS : RIBBED);
    site.blockers.rings.push({ points: round, bottom: ground - 0.5, top: ceiling });
    if (i % 3) {
      for (const [x, z] of circle(...at, radius + 0.04, Math.round(radius * 16))) {
        const [ux, uz] = [(x - at[0]) / radius, (z - at[1]) / radius];
        details.box(x, z, -uz, ux, 0.12, 0.14, ground, ceiling, RIBBED);
      }
    }
  });
}

const perimeter = (ring: Ring): number => ring.reduce((sum, p, i) => sum + Math.hypot(ring[(i + 1) % ring.length]![0] - p[0], ring[(i + 1) % ring.length]![1] - p[1]), 0);

/** How far a point is from the nearest side of an outline. */
const toEdge = (ring: Ring, [x, z]: P): number => Math.min(...ring.map((a, i) => {
  const b = ring[(i + 1) % ring.length]!;
  const l = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2;
  const t = l ? Math.max(0, Math.min(1, ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / l)) : 0;
  return Math.hypot(x - mix(a[0], b[0], t), z - mix(a[1], b[1], t));
}));

const CONCRETE = '#b9b4a9';
const LINE = paint('#a39e93');
const LEAVES = paint('#4f7440', 'planting', 'planting');
const LEDGE = paint('#c6c1b6');
const GLASS = paint('#b9c0bf', 'foyer');
const FRAME = paint('#3f4446', 'metal');
/** Heights of the planted ledges above the ground. */
const LEDGES = [6.6, 13.2];

/** A stable number from 0 to 1 for each place. */
const chance = (x: number, z: number): number => {
  const n = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return n - Math.floor(n);
};

/** Boxes standing out from a wall. `from` and `to` are metres along it. */
function onWall(site: Site, edge: Edge, detail: boolean) {
  const [ux, uz] = [(edge.b[0] - edge.a[0]) / edge.length, (edge.b[1] - edge.a[1]) / edge.length];
  return (from: number, to: number, out: number, low: number, high: number, p: typeof LINE): void => {
    const m = (from + to) / 2;
    (detail ? site.details : site.mesh).box(edge.a[0] + ux * m + (edge.nx * out) / 2 + site.dx, edge.a[1] + uz * m + (edge.nz * out) / 2 + site.dz, ux, uz, to - from, out, low, high, p, p, true);
  };
}

/** Creepers over the edge of a ledge: tapering strands of uneven length, in two layers, with gaps between the clumps. */
function hang(site: Site, edge: Edge, y: number): void {
  const [ux, uz] = [(edge.b[0] - edge.a[0]) / edge.length, (edge.b[1] - edge.a[1]) / edge.length];
  const at = (along: number, out: number, h: number): V3 => [edge.a[0] + ux * along + edge.nx * out + site.dx, h, edge.a[1] + uz * along + edge.nz * out + site.dz];
  for (const layer of [0, 1]) {
    for (let m = 0.4 + layer * 0.17; m < edge.length - 0.4; m += 0.34) {
      const clump = 0.5 + 0.3 * Math.sin((edge.a[0] + y * 7 + m) * 0.9) + 0.2 * Math.sin((edge.a[1] + m) * 2.3);
      if (clump < 0.15) continue;
      const r = chance(edge.a[0] + m, y + layer);
      const drop = 0.4 + clump * 2 + r * 1.1;
      const out = 0.84 + layer * 0.1 + r * 0.08;
      const lean = (r - 0.5) * 0.3;
      const [wide, waist] = [0.3, 0.2 + r * 0.06];
      // Out over the edge, down in front of it, and in to a point.
      site.details.quad(at(m - wide, out, y + 0.1), at(m + wide, out, y + 0.1), at(m + wide, out - 0.35, y + 0.5), at(m - wide, out - 0.35, y + 0.5), LEAVES, [0, 0, 0.15, 0.13]);
      site.details.quad(at(m + lean - waist, out + 0.05, y - drop * 0.6), at(m + lean + waist, out + 0.05, y - drop * 0.6), at(m + wide, out, y + 0.1), at(m - wide, out, y + 0.1), LEAVES, [0, 0, 0.15, drop * 0.17]);
      site.details.quad(at(m + lean - 0.04, out - 0.05, y - drop), at(m + lean + 0.04, out - 0.05, y - drop), at(m + lean + waist, out + 0.05, y - drop * 0.6), at(m + lean - waist, out + 0.05, y - drop * 0.6), LEAVES, [0, 0, 0.15, drop * 0.1]);
    }
  }
}

function plaza(block: Block, site: Site): boolean {
  if (HALLS.includes(block.feature.id.slice(0, 8))) {
    hall(block, site);
    return true;
  }
  if (!block.feature.id.startsWith(THEATRE)) return false;
  // Drawn as a canopy, the walls and roof get no shop fronts, banners or pipes.
  solid({ ...block, look: { ...block.look, kind: 'canopy' } }, site);
  const { ground, top } = block;
  const edges = edgesOf(block.ring, block, site.city);
  // The mapped path to the doors ends in the recess in the east wall.
  const door = edges.reduce((best, e) => {
    const far = ({ a, b }: Edge): number => {
      const m: P = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      return Math.hypot(m[0] + site.dx - 227.7, m[1] + site.dz - 190.6);
    };
    return far(e) < far(best) ? e : best;
  });
  for (const edge of edges) {
    const near = onWall(site, edge, true);
    const solidly = onWall(site, edge, false);
    // Horizontal lines, as if cast against boards.
    for (let h = 1.1; h < top - ground - 0.6; h += 1.1) near(0, edge.length, 0.07, ground + h - 0.05, ground + h + 0.05, LINE);
    if (edge === door) {
      solidly(0.2, edge.length - 0.2, 0.12, ground + 0.05, ground + 5.6, GLASS);
      for (let i = 0; i <= 5; i++) {
        const at = mix(0.3, edge.length - 0.3, i / 5);
        near(at - 0.05, at + 0.05, 0.24, ground, ground + 5.6, FRAME);
      }
      near(0.2, edge.length - 0.2, 0.24, ground + 2.5, ground + 2.62, FRAME);
      solidly(0, edge.length, 2.4, ground + 5.6, ground + 5.95, LEDGE);
      continue;
    }
    if (edge.length < 6) continue;
    for (const ledge of LEDGES) {
      solidly(0, edge.length, 0.8, ground + ledge - 0.35, ground + ledge, LEDGE);
      solidly(0.1, edge.length - 0.1, 0.7, ground + ledge, ground + ledge + 0.5, LEAVES);
      hang(site, edge, ground + ledge);
    }
  }
  return true;
}

export default {
  models: [{ name: 'SG50 Lattice', tile: '121_114', build: lattice }],
  draw: plaza,
  corrections: {
    [LATTICE]: { hide: true, why: 'SG50 Lattice: an open shell, modelled by hand' },
    d803e3a3: {
      height: 4.6,
      look: { kind: 'canopy', wall: 'plain', street: null },
      why: 'The low hall that winds round the lattice: the measured 16 m is the top of the lattice',
    },
    '18bc1b2f': {
      look: { kind: 'canopy', wall: 'plain', street: null },
      why: 'Bayfront Pavilion: halls for events, not a row of shops',
    },
    [THEATRE]: {
      height: 20,
      look: { wall: 'plain', street: null, colour: CONCRETE },
      why: 'IMBA Theatre: the map guesses 193 m from the hotel towers; its largest hall is 12.5 m high inside',
    },
  },
} satisfies Landmark;
