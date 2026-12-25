/**
 * The Cathay, 2 Handy Road: a curved drum of pale glass on round columns, with the
 * cinema front of 1939 kept before it, a white and stone back on Adis Road, and flats above.
 *
 * Looked at in photos from 2009 to October 2025. The name on the front is left out. The east and west sides, and all heights, are estimates.
 */
import type { Site } from '../generic.ts';
import type { V3 } from '../mesh.ts';
import { Face, railing } from '../relief.ts';
import { orient, type P, type Ring } from '../shape.ts';
import { lowest } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { along, paint, steps } from './kit.ts';

const TILE = '115_122';
const ID = '57105a2a';

const PIPE = paint('#e3e6e6');
const PANEL = paint('#dcdfde');
const JOINT = paint('#b3b8b9');
const FROST = paint('#b9cfd0');
const GLASS = paint('#c2d8dd', 'curtain', 'aluminium', 11);
const CLEAR = paint('#d3e2e5', 'curtain', 'aluminium', 12);
const MULLION = paint('#8d989b');
const DOOR_GLASS = paint('#9ec3ba', 'curtain', 'aluminium', 5);
const SHOP = paint('#3d4646', 'curtain', 'charcoal', 9);
const SOFFIT = paint('#c9ccca');
const CREAM = paint('#c5c5c2');
const CREAM_EDGE = paint('#a5a5a2');
const HOLE = paint('#38342f');
const STONE = paint('#d2c7ba');
const STONE_JOINT = paint('#b5a999');
const LOUVRE = paint('#5c6065');
const SLAT = paint('#8a8e93');
const BLIND = paint('#cfdcdd');
const STEEL = paint('#7f8486', 'metal');
const ROOF = paint('#a9aba8', 'roof');
const RAIL = paint('#2f6b4a');
const FLAT = paint('#d3d5d3');

/** Heights above the ground. */
const SOFFIT_AT = 5;
const STOREY = 4;
const DRUM = 30;
const BOX = 17;
const FRONT = 13.4;
const BACK = 14.6;
const FLATS = 57;

/** The glass drum is part of a circle: its middle and radius fit the mapped front to half a metre. */
const MIDDLE: P = [161, 117];
const RADIUS = 81.3;
const [WEST, EAST] = [2.246, 1.011];
const onDrum = (t: number, off = 0): P => {
  const a = WEST + (EAST - WEST) * t;
  return [MIDDLE[0] + Math.cos(a) * (RADIUS + off), MIDDLE[1] + Math.sin(a) * (RADIUS + off)];
};
const drum = (n: number, off = 0, from = 0, to = 1): P[] => steps(n).map((t) => onDrum(from + (to - from) * t, off));
const lift = (path: P[], y: number): V3[] => path.map(([x, z]) => [x, y, z]);

/** A glazed front, bay by bay along a path, with a white pipe at every storey. */
function glazing(site: Site, path: P[], y: number, floors: number, reach = 0.16): void {
  const { mesh, details } = site;
  for (let i = 0; i + 1 < path.length; i++) {
    const f = new Face(mesh, path[i]!, path[i + 1]!);
    const close = f.on(details);
    for (let k = 0; k < floors; k++) {
      const low = y + k * STOREY;
      f.flat(0, f.length, low, low + 1.25, 0, FROST);
      f.glass(0, f.length, low + 1.25, low + STOREY, 0, GLASS, [2, 2]);
      // Some rooms have their blinds down.
      const roll = Math.abs(Math.sin(i * 12.9 + k * 78.2) * 43758.5) % 1;
      if (roll < 0.3) f.flat(0.05, f.length - 0.05, roll < 0.12 ? low + 1.25 : low + 2.64, low + STOREY, 0.03, BLIND);
      close.flat(0, f.length, low + 2.6, low + 2.68, 0.05, MULLION);
    }
    close.post(-0.035, 0.035, y, y + floors * STOREY, 0, 0.09, MULLION);
  }
  for (let k = 0; k <= floors; k++) mesh.tube(lift(path.map((p, i) => {
    const q = path[Math.min(i + 1, path.length - 1)]!;
    const o = path[Math.max(i - 1, 0)]!;
    const l = Math.hypot(q[0] - o[0], q[1] - o[1]);
    return [p[0] - ((q[1] - o[1]) / l) * reach, p[1] + ((q[0] - o[0]) / l) * reach] as P;
  }), y + k * STOREY), 0.15, 6, PIPE);
}

/** The drum, the hall under it, and its roof. */
function glassDrum(site: Site, g: number, ring: Ring): void {
  const { mesh, details } = site;
  const front = drum(40);
  const behind: P[] = [[203, 163], [121, 152]];
  const body = orient([...front, ...behind]);
  glazing(site, front, g + SOFFIT_AT, 5);
  // The uppermost storey is a screen in front of a terrace: glass from top to bottom, under a white rim.
  const crown = g + SOFFIT_AT + 5 * STOREY;
  for (let i = 0; i + 1 < front.length; i++) {
    const f = new Face(mesh, front[i]!, front[i + 1]!);
    f.glass(0, f.length, crown, g + DRUM, 0, CLEAR, [2, 3]);
    new Face(mesh, front[i + 1]!, front[i]!).glass(0, f.length, crown, g + DRUM, 0, CLEAR, [2, 3]);
    f.on(details).post(-0.05, 0.05, crown, g + DRUM, 0, 0.12, PIPE);
  }
  mesh.floor(body, crown, ROOF);
  const rim = drum(40, 0.5);
  const inner = drum(40, -1.1);
  mesh.sheet([lift(rim, g + DRUM), lift(rim, g + DRUM + 0.5), lift(inner, g + DRUM + 0.5), lift(inner, g + DRUM), lift(rim, g + DRUM)], PIPE);
  const [east, south] = [front.at(-1)!, behind[0]!];
  mesh.wall(east, south, g + BACK, crown + 1, PANEL);
  mesh.wall(south, behind[1]!, g + BACK, crown + 1, PANEL);
  mesh.wall(behind[1]!, front[0]!, g + BACK, crown + 1, PANEL);

  // Under the drum: columns, and a hall of pale glass, white doors and a dark shop front.
  mesh.floor(orient([...front, ...drum(40, -4).reverse()]), g + SOFFIT_AT, SOFFIT, [], true);
  const inside = drum(24, -3.8, 0.02, 0.66);
  for (let i = 0; i + 1 < inside.length; i++) {
    const f = new Face(mesh, inside[i]!, inside[i + 1]!);
    const kind = i < 3 ? PANEL : i < 12 ? DOOR_GLASS : i < 16 ? PANEL : SHOP;
    f.flat(0, f.length, g - 0.3, g + 0.35, 0, PANEL);
    if (kind === PANEL) {
      f.flat(0, f.length, g + 0.35, g + SOFFIT_AT, 0, PANEL);
      if (i > 12) for (const u of [0.35, f.length / 2 + 0.05]) f.on(details).block(u, u + f.length / 2 - 0.4, g + 0.02, g + 2.5, 0, 0.05, PIPE);
    } else {
      f.glass(0, f.length, g + 0.35, g + 4.1, 0, kind, [2, 2]);
      f.flat(0, f.length, g + 4.1, g + SOFFIT_AT, 0, kind === SHOP ? HOLE : PANEL);
    }
  }
  for (const t of [0.05, 0.15, 0.25, 0.35, 0.45, 0.545]) {
    const [x, z] = onDrum(t, -1.1);
    mesh.turned(x, z, [[0.62, g - 0.3], [0.62, g + SOFFIT_AT]], 14, PIPE);
  }
  // Plain walls close the hall at both ends, and the way through between the entrance tower and the side.
  for (const [a, b] of [[onDrum(0, 0.2), inside[0]!], [inside.at(-1)!, [177.4, 194]], [[190.8, 192.3], [195, 190.9]]] as [P, P][]) {
    const f = new Face(mesh, a, b);
    f.flat(0, f.length, g - 0.3, g + SOFFIT_AT, 0, PANEL);
  }
  // The end of the drum towards Mount Sophia is a tall white blade.
  const [a, b] = [onDrum(0, 0.9), ring.reduce((best, p) => (Math.hypot(p[0] - 120.5, p[1] - 152.9) < Math.hypot(best[0] - 120.5, best[1] - 152.9) ? p : best))];
  blade(site, a, along(a, b, 0.55), g, g + DRUM + 1.2);
  blade(site, onDrum(1, 0.4), [203.4, 171], g + BACK - 4, g + DRUM + 1.6);
}

/** A thin wall of white panels, seen from both sides. */
function blade(site: Site, a: P, b: P, low: number, high: number): void {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [ux, uz] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
  const m = along(a, b, 0.5);
  site.mesh.box(m[0], m[1], ux, uz, length, 0.5, low - 0.3, high, PANEL);
  for (const f of [new Face(site.details, a, b), new Face(site.details, b, a)]) {
    for (let y = low + 1.4; y < high - 0.5; y += 1.4) f.flat(0, length, y, y + 0.04, 0.27, JOINT);
    for (let u = 3; u < length - 1; u += 3) f.flat(u, u + 0.04, low, high, 0.27, JOINT);
  }
}

/** The glass box between the drum and the old front, and the frosted screen above it. */
function glassBox(site: Site, g: number): void {
  const { mesh } = site;
  const [a, b, c, d]: P[] = [[144.6, 196.4], [145.4, 200.6], [159.4, 208.2], [168.9, 211.2]] as P[] as [P, P, P, P];
  const front = [a, ...steps(3).map((t) => along(b, c, t)), ...steps(4).slice(1).map((t) => along(c, d, t))];
  glazing(site, front, g + SOFFIT_AT, 3);
  const ring = orient([...front, [168.9, 197.5]]);
  mesh.floor(ring, g + BOX, ROOF);
  mesh.floor(ring, g + SOFFIT_AT, SOFFIT, [], true);
  const side = new Face(mesh, d, [168.9, 197.5]);
  side.glass(0, side.length, g + FRONT - 1, g + BOX, 0, GLASS, [8, 2]);
  const [x, z] = [163.5, 206.6];
  mesh.turned(x, z, [[0.5, g - 0.3], [0.5, g + SOFFIT_AT]], 12, PIPE);

  const screen = drum(10, 0.7, 0.42, 0.73);
  for (let i = 0; i + 1 < screen.length; i++) {
    const f = new Face(mesh, screen[i]!, screen[i + 1]!);
    f.flat(0, f.length, g + BOX + 0.6, g + 25.6, 0, paint(i % 2 ? '#bfd3d2' : '#c6d8d6'));
    f.on(site.details).post(-0.04, 0.04, g + BOX + 0.6, g + 25.6, 0, 0.08, JOINT);
  }
  for (const y of [BOX + 0.6, 25.6]) mesh.tube(lift(screen, g + y), 0.13, 6, PIPE);
}

/**
 * The cinema front of 1939, in pale grey concrete: from the west three small half-round piers, a wide
 * one, a flat piece and the biggest curve, joined by two ledges; then the entrance tower on the corner.
 */
function oldFront(site: Site, g: number): void {
  const { mesh, details } = site;
  const line = new Face(mesh, [169.2, 210.4], [189.2, 206.9]);
  const fine = line.on(details);
  const parts = [[3, 1.4], [3, 1.4], [3, 1.4], [4.1, 1.9], [3, 0], [3.9, 2.3]] as const;
  const scale = line.length / parts.reduce((t, [w]) => t + w, 0);
  const from = parts.map((_, i) => parts.slice(0, i).reduce((t, [w]) => t + w * scale, 0));
  /** One part's outer edge, `more` further out than the wall. */
  const curve = (i: number, more: number): P[] => {
    const [w, bulge] = parts[i]!;
    return steps(10).map((t) => line.spot(from[i]! + t * w * scale, 0.05 + more + (bulge ? Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)) * bulge : 1.5)));
  };
  const edge = (more: number): P[] => parts.flatMap((_, i) => curve(i, more));
  const back = [line.spot(line.length, -9), line.spot(0, -9)];
  const mass = (more: number, low: number, high: number, p = CREAM, under = false): void =>
    mesh.prism(orient([...edge(more), ...back]), g + low, g + high, p, CREAM_EDGE, under);
  mass(0.12, -0.3, 4.9);
  mass(0, 4.9, 8.4);
  mass(1.1, 8.4, 8.8, CREAM, true);
  mass(0, 8.8, 11.6);
  mass(1.1, 11.6, 12, CREAM, true);
  mass(0, 12, FRONT);

  // Tall dark openings at the foot, and narrow windows in the folds under each ledge.
  const slot = (u: number, w: number, low: number, high: number, out: number): void => {
    line.block(u, u + w, g + low, g + high, 0, out, HOLE);
    for (const k of [0, 1, 2]) fine.block(u + (k * (w - 0.05)) / 2, u + (k * (w - 0.05)) / 2 + 0.05, g + low, g + high, out, out + 0.05, PIPE);
    for (const k of [1, 2, 3]) fine.block(u, u + w, g + low + ((high - low) * k) / 4, g + low + ((high - low) * k) / 4 + 0.04, out, out + 0.05, PIPE);
  };
  for (const i of [1, 2, 3]) {
    line.block(from[i]! - 0.5, from[i]! + 0.5, g, g + 3.1, 0, 1.15, HOLE);
    slot(from[i]! - 0.36, 0.72, 6.9, 8.4, 0.85);
    slot(from[i]! - 0.36, 0.72, 10.1, 11.6, 0.85);
  }
  line.block(from[4]! - 0.3, from[4]! + 0.7, g, g + 3.1, 0, 1.7, HOLE);
  // Bands of louvred windows bend round the two wide curves.
  for (const [i, t0, t1] of [[3, 5, 9], [5, 2, 7]] as const) {
    const path = curve(i, 0.03).slice(t0, t1 + 1);
    for (let k = 0; k + 1 < path.length; k++) {
      const f = new Face(mesh, path[k]!, path[k + 1]!);
      for (const low of [6.9, 10.1]) {
        f.flat(0, f.length, g + low, g + low + 1.4, 0, HOLE);
        const c = f.on(details);
        for (let n = 0; n < 7; n++) c.flat(0, f.length, g + low + 0.05 + n * 0.2, g + low + 0.15 + n * 0.2, 0.04, BLIND);
        c.block(0, 0.05, g + low, g + low + 1.4, 0, 0.07, PIPE);
      }
    }
  }
  entrance(site, g);
}

/** The entrance tower: a pleated front that climbs in steps to a tall fin, over a deep canopy. */
function entrance(site: Site, g: number): void {
  const { mesh, details } = site;
  // It is turned about 40 degrees from the rest of the front, towards the square.
  const f = new Face(mesh, [189.1, 209.2], [196.9, 200.4]);
  const fine = f.on(details);
  const l = f.length;
  const m = l / 2;
  mesh.prism(orient([f.spot(0), f.spot(m - 2.9), f.spot(m - 2.9, -5.5), f.spot(0, -5.5)]), g - 0.3, g + 13.9, CREAM, CREAM_EDGE);
  mesh.prism(orient([f.spot(m + 2.9), f.spot(l), f.spot(l, -5.5), f.spot(m + 2.9, -5.5)]), g - 0.3, g + 13.9, CREAM, CREAM_EDGE);
  // The doors stand back in a dark hall.
  mesh.floor(orient([f.spot(m - 2.9), f.spot(m + 2.9), f.spot(m + 2.9, -1.5), f.spot(m - 2.9, -1.5)]), g + 3.9, SOFFIT, [], true);
  f.glass(m - 2.9, m + 2.9, g - 0.1, g + 3.9, -1.5, SHOP, [6, 2]);
  // The pleats: folds standing out like an open fan, higher towards the middle.
  const OUT = 0.95;
  const fold = (u0: number, u1: number, out: number, top: number): void => {
    const c = (u0 + u1) / 2;
    const plan = orient([f.spot(u0, -4), f.spot(u0, 0.12), f.spot(c, out), f.spot(u1, 0.12), f.spot(u1, -4)]);
    mesh.prism(plan, g + 6.1, g + top, CREAM, CREAM_EDGE);
    // Each fold ends in a point below.
    mesh.triangle(mesh.vertex(f.at(u0, g + 6.1, 0.12), [0, 0], CREAM), mesh.vertex(f.at(c, g + 5.6, 0.12), [0, 0], CREAM), mesh.vertex(f.at(c, g + 6.1, out), [0, 0], CREAM));
    mesh.triangle(mesh.vertex(f.at(c, g + 6.1, out), [0, 0], CREAM), mesh.vertex(f.at(c, g + 5.6, 0.12), [0, 0], CREAM), mesh.vertex(f.at(u1, g + 6.1, 0.12), [0, 0], CREAM));
  };
  f.flat(m - 2.9, m + 2.9, g + 3.9, g + 6.1, 0.1, CREAM);
  for (const s of [-1, 1]) {
    for (const [k, top] of [[0, 16.6], [1, 15.7], [2, 14.8]] as const) {
      const [a, b] = [0.5 + k * 0.8, 1.3 + k * 0.8];
      fold(m + (s < 0 ? -b : a), m + (s < 0 ? -a : b), OUT, top);
      // Small windows of pale louvres run across the folds on both floors.
      if (k < 2) for (const low of [6.9, 10.2]) {
        const [u0, u1] = s < 0 ? [m - b, m - a] : [m + a, m + b];
        for (const half of [0, 1]) {
          const [p, q]: P[] = half ? [f.spot((u0 + u1) / 2, OUT + 0.05), f.spot(u1, 0.2)] : [f.spot(u0, 0.2), f.spot((u0 + u1) / 2, OUT + 0.05)];
          const w = new Face(mesh, p!, q!);
          w.flat(0.06, w.length - 0.02, g + low, g + low + 1.35, 0, LOUVRE);
          for (let n = 0; n < 6; n++) w.on(details).flat(0.06, w.length - 0.02, g + low + 0.05 + n * 0.22, g + low + 0.19 + n * 0.22, 0.03, BLIND);
        }
      }
    }
    // A little glass wing beside the top of the fin.
    const [p, q] = s < 0 ? [m - 1.5, m - 0.45] : [m + 0.45, m + 1.5];
    fine.block(p, q, g + 16.1, g + 16.9, 0.1, 0.5, GLASS);
  }
  // The fin that carried the cinema's name. It is left blank.
  f.block(m - 0.5, m + 0.5, g + 5.6, g + 18.6, -0.6, 1.5, CREAM, true);
  fine.block(m - 0.3, m + 0.3, g + 9.8, g + 18.1, 1.5, 1.62, PIPE);
  // The canopy, with an empty board between two mouldings.
  const board = paint('#8f9f98');
  f.block(m - 5.3, m + 5.3, g + 3.9, g + 4.3, 0, 3.8, CREAM);
  f.block(m - 5.1, m + 5.1, g + 4.3, g + 5.2, 0, 3.55, board);
  f.block(m - 5.3, m + 5.3, g + 5.2, g + 5.6, 0, 3.8, CREAM);
  for (let u = m - 4.4; u < m + 4.5; u += 1.1) fine.block(u, u + 0.5, g + 3.85, g + 3.9, 0.5, 3.3, PIPE);
  for (const x of [-4.2, 4.2]) {
    f.block(m + x - 0.65, m + x + 0.65, g + 0.9, g + 2.95, 0, 0.12, LOUVRE);
    fine.flat(m + x - 0.45, m + x + 0.45, g + 1.1, g + 2.65, 0.14, BLIND);
  }
  for (const y of [5.6, 9.8]) for (const [a, b] of [[0, m - 2.9], [m + 2.9, l]] as const) fine.flat(a, b, g + y, g + y + 0.04, 0.02, CREAM_EDGE);

  // Behind the tower the wall turns the corner in one more curve, with the two ledges running on.
  const round = (r: number): Ring => {
    const [cx, cz]: P = [194.6, 196.6];
    return orient([...steps(12).map((t): P => { const a = -Math.PI * 0.62 + t * Math.PI * 1.02; return [cx + Math.cos(a) * r, cz + Math.sin(a) * r]; }), [190.5, 200], [190.5, 193]]);
  };
  for (const [low, high, r] of [[-0.3, 8.4, 3.6], [8.8, 11.6, 3.6], [12, FRONT, 3.6]] as const) mesh.prism(round(r), g + low, g + high, CREAM, CREAM_EDGE);
  for (const y of [8.4, 11.6]) mesh.prism(round(4.7), g + y, g + y + 0.4, CREAM, CREAM_EDGE, true);
  // A plain block closes the gap between the front and the lower building.
  mesh.prism(orient([[176, 207], [189.5, 204.6], [191, 192.5], [184, 192.5], [177, 194]]), g - 0.3, g + 12.6, CREAM, CREAM_EDGE);
}

/** The lower building behind the drum. Its long wall on Adis Road is stone below and white above. */
function rear(site: Site, g: number): void {
  const { mesh, details } = site;
  const low = 7.2;
  const body = orient([[203.2, 162.8], [201.4, 150.2], [184.3, 122.8], [122, 132.8], [124.7, 150], [120.5, 152.9], [114.6, 169], [203.3, 172]]);
  mesh.floor(body, g + BACK, ROOF);
  const wall = (a: P, b: P): Face => new Face(mesh, a, b);

  const long = wall([184.3, 122.8], [122, 132.8]);
  const l = long.length;
  // Seen from the road: stone on the left, then the way in under a canopy, then a white end over an open bay.
  const [door, end] = [[l - 27, l - 10], l - 8.5] as const;
  long.flat(0, door[0], g - 0.3, g + low, 0, STONE);
  long.flat(door[0], door[1], g + SOFFIT_AT + 1.4, g + low, 0, STONE);
  long.flat(door[1], end, g - 0.3, g + low, 0, STONE);
  recess(long, door[0], door[1], g, g + SOFFIT_AT + 1.4, 3);
  long.glass(door[0] + 1, door[0] + 8, g, g + 4.6, -2.96, DOOR_GLASS, [6, 2]);
  long.glass(door[0] + 10, door[1] - 1, g, g + 4.6, -2.96, SHOP, [4, 2]);
  for (const u of [door[0] + 8.4, door[1] - 0.8]) long.block(u, u + 0.9, g - 0.3, g + SOFFIT_AT + 1.4, -0.9, 0.02, STONE);
  recess(long, end, l - 0.6, g, g + 4.4, 4);
  long.flat(l - 0.6, l, g - 0.3, g + low, 0, PANEL);
  long.flat(end, l - 0.6, g + 4.4, g + low, 0, PANEL);
  // The canopy, a flat steel wing with lamps under it.
  long.block(door[0] - 2.5, door[1] + 1, g + 5, g + 5.4, 0, 3.4, STEEL);
  const close = long.on(details);
  for (let u = door[0] - 1.5; u < door[1]; u += 1.6) close.block(u, u + 0.12, g + 4.92, g + 5.02, 0.4, 3.1, PIPE);
  for (let y = 0.9; y < low - 0.2; y += 0.9) { close.flat(0, door[0], g + y, g + y + 0.035, 0.03, STONE_JOINT); close.flat(door[1], end, g + y, g + y + 0.035, 0.03, STONE_JOINT); }
  for (const u of [3, 6.2, 15, 19]) slats(site, long, u, u + 1.4, g + (u < 10 ? 0.7 : 3), g + (u < 10 ? 4 : 6.8), 0.04);
  const bays = Math.round((end - 1) / 3.35);
  long.storey(g + low, g + BACK, { bays, to: end, wide: 1.45, low: g + 8.9, high: g + 12.4, deep: 0.25, wall: PANEL, glass: null });
  for (let i = 0; i < bays; i++) { const u = ((i + 0.5) / bays) * end; slats(site, long, u - 0.725, u + 0.725, g + 8.9, g + 12.4, -0.25); }
  long.flat(end, l, g + low, g + BACK, 0, PANEL);
  slats(site, long, end + 0.6, l - 0.8, g + 7.8, g + 13.2, 0.05);

  // The corner with the car park: two openings side by side, and a louvred window with one slanting side high up.
  const park = wall([201.4, 150.2], [184.3, 122.8]);
  const p = park.length;
  for (const [u0, u1] of [[8, 15.5], [17, 24.5]] as const) recess(park, u0, u1, g, g + 4.6, 6);
  for (const [u0, u1] of [[0, 8], [15.5, 17], [24.5, p]] as const) park.flat(u0, u1, g - 0.3, g + 4.6, 0, u0 > 20 ? STONE : PANEL);
  park.flat(0, p, g + 4.6, g + BACK, 0, PANEL);
  slats(site, park, 9, 24, g + 8, g + 13.4, 0.06, 1.8);
  const arm = park.on(details);
  for (const u of [8.4, 17.4]) {
    arm.block(u, u + 0.3, g, g + 1.1, 0.5, 0.8, paint('#a63a34'));
    arm.block(u + 0.3, u + 6.2, g + 0.95, g + 1.05, 0.62, 0.68, PIPE);
    site.blockers.walls.push([...arm.spot(u, 0.65), ...arm.spot(u + 6.2, 0.65), g - 0.5, g + 1.1]);
  }

  // The sides, which no photo shows well: white panels over cream stone.
  const east = [[202.6, 183.3], [202.5, 178.1], [203.2, 162.8], [201.4, 150.2]] as P[];
  const west = [[122, 132.8], [124.7, 150], [120.5, 152.9], [111.3, 177.7]] as P[];
  for (const path of [east, west]) {
    for (let i = 0; i + 1 < path.length; i++) {
      const f = wall(path[i]!, path[i + 1]!);
      f.flat(0, f.length, g - 0.3, g + 4.6, 0, path === east ? STONE : PANEL);
      f.flat(0, f.length, g + 4.6, g + BACK, 0, PANEL);
      for (let y = 6; y < BACK; y += 1.4) f.on(details).flat(0, f.length, g + y, g + y + 0.04, 0.03, JOINT);
      if (f.length > 12) slats(site, f, f.length / 2 - 3, f.length / 2 + 3, g + 8.4, g + 12.6, 0.05);
    }
  }
  const stub: P[] = [[195, 190.9], [199.6, 188.8], [199, 183.3], [202.6, 183.3]];
  for (let i = 0; i + 1 < stub.length; i++) {
    const f = wall(stub[i]!, stub[i + 1]!);
    f.flat(0, f.length, g - 0.3, g + SOFFIT_AT, 0, STONE);
  }
}

/** Slats across a dark opening. The left side may slant inwards by `lean` on its way up. */
function slats(site: Site, f: Face, u0: number, u1: number, low: number, high: number, out: number, lean = 0): void {
  f.mesh.quad(f.at(u0, low, out), f.at(u1, low, out), f.at(u1, high, out), f.at(u0 + lean, high, out), LOUVRE);
  const close = f.on(site.details);
  for (let y = low + 0.1; y < high - 0.1; y += 0.32) close.flat(u0 + ((y - low) / (high - low)) * lean, u1, y, y + 0.18, out + 0.05, SLAT);
}

/** An open bay with dark walls and a floor. */
function recess(f: Face, u0: number, u1: number, low: number, high: number, deep: number): void {
  const q = (u: number, y: number, d: number): V3 => f.at(u, y, d);
  const inside = paint('#8b8982');
  f.flat(u0, u1, low - 0.3, high, -deep, inside);
  f.mesh.panel(q(u0, low - 0.3, 0), q(u0, low - 0.3, -deep), q(u0, high, -deep), q(u0, high, 0), inside);
  f.mesh.panel(q(u1, low - 0.3, -deep), q(u1, low - 0.3, 0), q(u1, high, 0), q(u1, high, -deep), inside);
  f.mesh.panel(q(u0, high, -deep), q(u1, high, -deep), q(u1, high, 0), q(u0, high, 0), SOFFIT);
}

/** The flats: a pale slab with white bands across a slightly bowed glass front, under a thin roof that reaches out. */
function flats(site: Site, g: number): void {
  const { mesh, details } = site;
  const ring = site.city.outline(TILE, ID, 0);
  const base = g + BACK;
  const [a, b]: [P, P] = [[119.3, 179.4], [165.2, 170.4]];
  const line = new Face(mesh, a, b);
  const bow = steps(12).map((t) => line.spot(t * line.length, Math.sin(t * Math.PI) * 1.6));
  const floors = Math.round((FLATS - SOFFIT_AT - 5 * STOREY) / 3.2);
  const from = FLATS - floors * 3.2;
  for (let i = 0; i + 1 < bow.length; i++) {
    const f = new Face(mesh, bow[i]!, bow[i + 1]!);
    f.flat(0, f.length, base, g + from, 0, FLAT);
    for (let k = 0; k < floors; k++) {
      const y = g + from + k * 3.2;
      // Most bays are glass behind a white band. Every fourth is a balcony set back in the shade.
      const balcony = i % 4 === 2;
      f.flat(0, f.length, y, y + 0.9, 0, balcony ? FROST : FLAT);
      f.glass(0, f.length, y + 0.9, y + 3.2, balcony ? -1.1 : -0.12, balcony ? SHOP : GLASS, [3, 1]);
      f.on(details).block(0, f.length, y + 0.82, y + 0.95, 0, 0.12, PIPE);
    }
  }
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length]!;
    if (Math.hypot(p[0] - a[0], p[1] - a[1]) < 1 && Math.hypot(q[0] - b[0], q[1] - b[1]) < 1) return;
    const long = Math.hypot(q[0] - p[0], q[1] - p[1]) > 9;
    mesh.wall(p, q, base, g + FLATS, { ...FLAT, facade: long ? 'punched' : 'plain', seed: 7 });
  });
  mesh.floor(ring, g + FLATS, ROOF);
  const cover = orient([...bow.map((p, i): P => { const f = new Face(mesh, bow[Math.max(0, i - 1)]!, bow[Math.min(12, i + 1)]!); return [p[0] + f.nx * 1.6, p[1] + f.nz * 1.6]; }), line.spot(line.length, -9), line.spot(0, -9)]);
  mesh.prism(cover, g + FLATS, g + FLATS + 0.9, PANEL, ROOF, true);
}

function theCathay(site: Site): void {
  const ring = site.city.outline(TILE, ID);
  const g = lowest(site, ring);
  glassDrum(site, g, ring);
  glassBox(site, g);
  oldFront(site, g);
  rear(site, g);
  flats(site, g);
  // The green railing beside the ramp under the drum.
  const ramp = drum(9, 1.6, 0.2, 0.42);
  railing(site.details, ramp, g, { post: RAIL, rail: RAIL, gap: 1.8, cables: 5 });
  // It is only drawn close up, so it says itself that it stops the bike.
  for (let i = 0; i + 1 < ramp.length; i++) site.blockers.walls.push([...ramp[i]!, ...ramp[i + 1]!, g - 0.5, g + 1.1]);
}

export default {
  models: [{ name: 'The Cathay', tile: TILE, build: theCathay }],
  corrections: { [ID]: { hide: true, why: 'Modelled by hand' } },
} satisfies Landmark;
