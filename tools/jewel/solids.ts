/** Everything in Jewel that carries the bike or stops it, in world metres. */
import { PARK_BEDS, parkGap } from '../../src/modules/jewel/inside.ts';
import { supportSpots } from '../../src/modules/jewel/links.ts';
import {
  ARCH, ARCHES, BEDS, BED_KERB, BRIDGE, PIER, PIERS, TRACK, LINK, LINKS, atBridge, atLink, bridgeEnd, place, share, COLUMN, COLUMNS, DOOR, DOORS, FLOOR, GARDEN, GATE, GATES, GROUND, HALF, HILL, HILLS, HILL_PARTS, LEVELS, PARK, POOL, SHOPS, atDoor, atGate, byDoor, inArch, isBend, onOval, type Oval, type Point,
} from '../../src/modules/jewel/layout.ts';
import type { Solids } from '../gardens/ride-layer.ts';

const FULL = Math.PI * 2;
const RAIL = 1.15;

export function solids(): Solids {
  const out: Solids = { floors: [], walls: [], circles: [] };
  const wall = (a: Point, b: Point, bottom: number, top: number): void => void out.walls.push({ a, b, bottom, top });
  const up = ([x, z]: Point, y: number): [number, number, number] => [x, y, z];
  const along = (oval: Oval, n: number, visit: (a: Point, b: Point, angle: number) => void): void => {
    for (let i = 0; i < n; i++) visit(onOval(oval, (i / n) * FULL), onOval(oval, ((i + 1) / n) * FULL), ((i + 0.5) / n) * FULL);
  };
  const ring = (inner: Oval, outer: Oval, y: number, surface: string): void => {
    for (let i = 0; i < 96; i++) {
      const [a, b] = [(i / 96) * FULL, ((i + 1) / 96) * FULL];
      out.floors.push({ surface, corners: [up(onOval(inner, a), y), up(onOval(outer, a), y), up(onOval(outer, b), y), up(onOval(inner, b), y)] });
    }
  };

  // The ground floor, out to the glass, with the four ways through.
  ring([0, 0], HALF, FLOOR, 'plaza');
  along([HALF[0] - 0.4, HALF[1] - 0.4], 200, (a, b) => {
    const m: Point = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    if (!DOORS.some((d) => Math.hypot(m[0] - d.x, m[1] - d.z) < DOOR.half + 0.6)) wall(a, b, GROUND - 1, GROUND + 14);
  });
  along(SHOPS, 200, (a, b) => {
    if (!atDoor([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2])) wall(a, b, GROUND - 1, GROUND + LEVELS[1]);
  });
  // The upright glass in the arches stands in front of the rest, on both sides of the door.
  for (const d of ARCHES) {
    for (const s of [-1, 1]) {
      const foot = (side: number, back = 0): Point => { const [x, , z] = inArch(d, side * s, 0, back); return [x, z]; };
      wall(foot(DOOR.half + 0.35), foot(ARCH.half), GROUND - 1, GROUND + ARCH.height);
      wall(foot(ARCH.half), foot(ARCH.half, 5), GROUND - 1, GROUND + 6);
    }
  }
  for (const d of DOORS) {
    for (const w of [-DOOR.half - 0.35, DOOR.half + 0.35]) {
      wall(byDoor(d, DOOR.porch - 0.4, w), byDoor(d, -HALF[0] + SHOPS[0] - 3, w), GROUND - 1, GROUND + DOOR.height);
    }
    const [a, b] = [DOOR.porch, -2];
    out.floors.push({ surface: 'plaza', corners: [[a, -DOOR.half], [a, DOOR.half], [b, DOOR.half], [b, -DOOR.half]].map(([o, w]) => up(byDoor(d, o!, w!), FLOOR)) });
  }

  // The pool and the round beds.
  out.circles.push({ x: POOL.at[0], z: POOL.at[1], radius: POOL.radius + 0.55, bottom: GROUND - 1, top: FLOOR + 1.1 });
  for (const { at: [x, z], r } of BEDS) out.circles.push({ x, z, radius: r, bottom: GROUND - 1, top: FLOOR + BED_KERB });
  for (const { at: [x, z] } of COLUMNS) out.circles.push({ x, z, radius: COLUMN, bottom: GROUND - 1, top: GROUND + 34 });

  for (const [x, z] of PIERS) out.circles.push({ x, z, radius: PIER, bottom: GROUND - 1, top: GROUND + TRACK.top - TRACK.deep });

  hillsides(out, wall, up);

  // The bridge across, with a railing on both sides.
  {
    const [y, { across, half }] = [GROUND + LEVELS[4], BRIDGE];
    const reach = bridgeEnd(PARK.inner, half) + 4;
    out.floors.push({ surface: 'plaza', corners: [place(-reach, across - half), place(reach, across - half), place(reach, across + half), place(-reach, across + half)].map((p) => up(p, y)) });
    for (const side of [-half, half]) {
      const end = bridgeEnd(PARK.inner, side);
      wall(place(-end, across + side), place(end, across + side), y - 0.3, y + RAIL);
    }
  }

  // The gallery that the hillside paths reach, and the park under the roof.
  for (const [y, inner, outer] of [[GROUND + LEVELS[2], GARDEN, SHOPS], [GROUND + LEVELS[4], PARK.inner, PARK.outer]] as [number, Oval, Oval][]) {
    ring(inner, outer, y, 'plaza');
    along(outer, 640, (a, b) => void ((y < GROUND + LEVELS[4] && atLink([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], -0.1)) || wall(a, b, y - 0.3, y + 3)));
    along(inner, 480, (a, b, angle) => {
      if (y > GROUND + HILL.top + 1 ? !atBridge([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]) : !atGate(angle)) wall(a, b, y - 0.3, y + RAIL);
    });
  }
  // The glass bridges to the terminals.
  for (const [i, link] of LINKS.entries()) for (const [x, z] of supportSpots(link, i)) out.circles.push({ x, z, radius: 0.55, bottom: GROUND - 1, top: GROUND + 5 });
  for (const { line, edges } of LINKS) {
    for (let i = 0; i + 1 < line.length; i++) {
      out.floors.push({ surface: 'plaza', corners: [edges[0][i]!, edges[1][i]!, edges[1][i + 1]!, edges[0][i + 1]!].map((p) => up(p, LINK.y)) });
      for (const edge of edges) {
        const [a, b] = [edge[i]!, edge[i + 1]!];
        // Inside Jewel the walls begin at the shops.
        if (i) wall(a, b, LINK.y - 0.3, LINK.y + 3);
        else {
          const cut = [...Array(100).keys()].map((k): Point => [a[0] + ((b[0] - a[0]) * k) / 100, a[1] + ((b[1] - a[1]) * k) / 100]).find((p) => share(SHOPS, p) >= 1)!;
          wall(cut, b, LINK.y - 0.3, LINK.y + 3);
        }
      }
    }
    wall(edges[0].at(-1)!, edges[1].at(-1)!, LINK.y - 0.3, LINK.y + 3);
  }
  const y = GROUND + LEVELS[4];
  PARK_BEDS.forEach(([inner, outer], row) => {
    for (const oval of [inner, outer]) along(oval, 168, (a, b, angle) => void (parkGap(angle, row) || wall(a, b, y - 0.3, y + 0.5)));
    for (let i = 0; i < 168; i++) {
      const [a, m, n] = [(i / 168) * FULL, ((i - 0.5) / 168) * FULL, ((i + 0.5) / 168) * FULL];
      if (parkGap((m + FULL) % FULL, row) !== parkGap(n, row)) wall(onOval(inner, a), onOval(outer, a), y - 0.3, y + 0.5);
    }
  });
  return out;
}

function hillsides(out: Solids, wall: (a: Point, b: Point, bottom: number, top: number) => void, up: (p: Point, y: number) => [number, number, number]): void {
  const last = HILL.lengths - 1;
  for (const { inner, outer, y } of HILLS) {
    for (let i = 0; i <= last; i++) {
      for (let k = 0; k < HILL_PARTS; k++) {
        const [a, b, c, d] = [inner[i]![k]!, outer[i]![k]!, outer[i]![k + 1]!, inner[i]![k + 1]!];
        const [p, q] = [y[i]![k]!, y[i]![k + 1]!];
        const [low, high] = [Math.min(p, q), Math.max(p, q)];
        out.floors.push({ surface: 'plaza', corners: [up(a, p), up(b, p), up(c, q), up(d, q)] });
        // Solid below, so that nobody rides under the hillside.
        if (!(i && isBend(i - 1, k))) wall(a, d, i ? low - 0.3 : GROUND - 1, high + RAIL);
        const gate = i === last && k >= HILL_PARTS - GATE;
        if (i === last) wall(b, c, GROUND - 1, gate ? low - 0.3 : high + RAIL);
        else if (!isBend(i, k)) wall(b, c, low - 0.3, high + 0.6);
        if (i < last && isBend(i, k)) {
          const [e, f] = [inner[i + 1]![k]!, inner[i + 1]![k + 1]!];
          out.floors.push({ surface: 'plaza', corners: [up(b, p), up(e, y[i + 1]![k]!), up(f, y[i + 1]![k + 1]!), up(c, q)] });
        }
      }
      if (i === last) continue;
      // The inner side of each bend.
      const k = i % 2 ? 2 : HILL_PARTS - 2;
      const [b, e] = [outer[i]![k]!, inner[i + 1]![k]!];
      wall(b, e, y[i]![k]! - 0.3, y[i]![k]! + RAIL);
    }
    // Both ends, from the floor up. The path begins at one of them.
    for (const k of [0, HILL_PARTS]) {
      for (let i = 0; i <= last; i++) {
        const h = y[i]![k]!;
        if (i || k) wall(inner[i]![k]!, outer[i]![k]!, GROUND - 1, h + RAIL);
        if (i < last) wall(outer[i]![k]!, inner[i + 1]![k]!, GROUND - 1, Math.max(h, y[i + 1]![k]!) + RAIL);
      }
    }
  }
  // From each path across to the gallery.
  for (const { path, gallery } of GATES) {
    const y = GROUND + HILL.top;
    for (let k = 0; k + 1 < path.length; k++) out.floors.push({ surface: 'plaza', corners: [up(path[k]!, y), up(gallery[k]!, y), up(gallery[k + 1]!, y), up(path[k + 1]!, y)] });
    for (const k of [0, path.length - 1]) wall(path[k]!, gallery[k]!, y - 0.3, y + RAIL);
  }
}
