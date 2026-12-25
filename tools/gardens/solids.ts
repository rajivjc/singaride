/** Everything at Gardens by the Bay that carries the bike or stops it, in world metres. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cloudBeds, floorStrip, summit } from '../../src/modules/gardens/domes.ts';
import {
  BEDS, BED_KERB, CLOUD_MIDDLE, DOMES, DOOR, GROUND, KERB, LIFT, MOUNTAIN, PAVING, PLANTER_HEIGHT, PLAZAS, RIB, SKYWAY, SKYWAY_ENDS, SUMMIT, SUPERTREES, WALK_STEPS, archRibs, bedRing, circle, landing, liftPath, mountainBump, mountainRadius, onWalk, planterRadius, skyway, trunkRadius, type Point,
} from '../../src/modules/gardens/layout.ts';
import { GARDEN_BEDS } from '../../src/modules/gardens/planting.ts';
import { tileOrigin } from '../../src/world/grid.ts';
import { toRing, triangulate } from '../buildings/shape.ts';

/** The SG50 Lattice and the halls beside it. tools/buildings/landmarks/bayfront-plaza.ts draws their paving. */
const PLAZA_HALLS = ['d2de4165', 'd803e3a3', '18bc1b2f'];

export interface Solids {
  floors: { surface: string; corners: [number, number, number][] }[];
  walls: { a: Point; b: Point; bottom: number; top: number }[];
  circles: { x: number; z: number; radius: number; bottom: number; top: number }[];
}

export function solids(): Solids {
  const out: Solids = { floors: [], walls: [], circles: [] };
  const wall = (a: Point, b: Point, bottom: number, top: number): void => void out.walls.push({ a, b, bottom, top });

  // Supertrees: the bench round the foot, and above it the trunk.
  for (const tree of SUPERTREES) {
    const { x, z } = tree;
    const r = planterRadius(tree);
    if (!tree.lift) {
      out.circles.push({ x, z, radius: r, bottom: GROUND - 1, top: GROUND + PLANTER_HEIGHT });
      out.circles.push({ x, z, radius: trunkRadius(tree, 0.04) + 0.15, bottom: GROUND + PLANTER_HEIGHT, top: GROUND + 14 });
    } else {
      // The same ring with a gap for the lift, and walls along both sides of the way in.
      const [ux, uz] = tree.lift;
      const half = Math.asin((LIFT.half + 0.3) / r);
      const door = Math.atan2(uz, ux);
      const n = 28;
      const p = (i: number): Point => {
        const a = door + half + (i / n) * (Math.PI * 2 - half * 2);
        return [x + Math.cos(a) * r, z + Math.sin(a) * r];
      };
      for (let i = 0; i < n; i++) wall(p(i), p(i + 1), GROUND - 1, GROUND + 3);
      const q = (d: number, w: number): Point => [x + ux * d - uz * w, z + uz * d + ux * w];
      for (const w of [-LIFT.half, LIFT.half]) wall(q(LIFT.back, w), q(r + 0.35, w), GROUND - 1, GROUND + 3);
      wall(q(LIFT.back, -LIFT.half), q(LIFT.back, LIFT.half), GROUND - 1, GROUND + 3);
      const [a, b] = liftPath(tree);
      const edge = ([ax, az]: Point, w: number): [number, number, number] => [ax - uz * w, GROUND + PAVING, az + ux * w];
      out.floors.push({ surface: 'plaza', corners: [edge(a, LIFT.half), edge(b, LIFT.half), edge(b, -LIFT.half), edge(a, -LIFT.half)] });
    }
  }

  // Round floors under the trees. The path round their edge has a kerb of its own.
  SUPERTREES.forEach(({ x, z }, i) => {
    const edge = circle(x, z, PLAZAS[i]!, 48);
    edge.forEach((a, k) => {
      const b = edge[(k + 1) % edge.length]!;
      out.floors.push({ surface: 'plaza', corners: [[x, GROUND + PAVING, z], [a[0], GROUND + PAVING, a[1]], [b[0], GROUND + PAVING, b[1]]] });
    });
  });
  for (let i = 0; i < GARDEN_BEDS.length; i += 3) {
    const ring = bedRing(i).filter((_, k) => k % 3 === 0);
    ring.forEach((a, k) => wall(a, ring[(k + 1) % ring.length]!, GROUND - 1, GROUND + BED_KERB));
  }

  const here = tileOrigin(121, 114);
  const mapped = JSON.parse(readFileSync(join(import.meta.dirname, '../../data/map/buildings/121_114.json'), 'utf8')) as { id: string; polygons: number[][][] }[];
  for (const { polygons } of mapped.filter((b) => PLAZA_HALLS.includes(b.id.slice(0, 8)))) {
    const ring = toRing(polygons[0]![0]!);
    for (const t of triangulate(ring)) {
      out.floors.push({ surface: 'plaza', corners: t.map((i): [number, number, number] => [ring[i]![0] + here.x, GROUND + PAVING, ring[i]![1] + here.z]) });
    }
  }

  const { floor, rails } = skyway();
  for (const t of floor.triangles) out.floors.push({ surface: 'boardwalk', corners: t.map(([x, z]): [number, number, number] => [x, floor.y, z]) });
  for (const { a, b, y } of rails) wall(a, b, y - 0.3, y + SKYWAY.rail);
  for (const tree of SKYWAY_ENDS) {
    const [a] = landing(tree);
    const [ux, uz] = tree.lift!;
    wall([a[0] - uz * LIFT.half, a[1] + ux * LIFT.half], [a[0] + uz * LIFT.half, a[1] - ux * LIFT.half], SKYWAY.y - 0.3, SKYWAY.y + 2.7);
  }
  domes(out, wall);
  return out;
}

function domes(out: Solids, wall: (a: Point, b: Point, bottom: number, top: number) => void): void {
  const y = GROUND + PAVING;
  const flat = (points: Point[], h = y): [number, number, number][] => points.map(([x, z]) => [x, h, z]);
  for (const dome of DOMES) {
    for (const quad of floorStrip(dome)) out.floors.push({ surface: 'plaza', corners: flat(quad) });
    for (const line of [dome.land, dome.water]) {
      for (let i = 0; i + 1 < line.length; i++) {
        const [a, b] = [line[i]!, line[i + 1]!];
        if (dome.doors.some((d) => Math.hypot((a[0] + b[0]) / 2 - d.x, (a[1] + b[1]) / 2 - d.z) < DOOR.half + 0.2)) continue;
        wall(a, b, GROUND - 1, GROUND + 20);
      }
    }
    // The feet of the arches stand just outside the glass.
    for (const { feet } of archRibs(dome)) {
      for (const [x, z] of feet) out.circles.push({ x, z, radius: RIB.radius * 0.72, bottom: GROUND - 1, top: GROUND + 4 });
    }
    for (const { x, z, out: [ux, uz], apron } of dome.doors) {
      const p = (d: number, w: number): Point => [x + ux * d - uz * w, z + uz * d + ux * w];
      const { half, inside, outside } = DOOR;
      for (const w of [-half - 0.15, half + 0.15]) wall(p(-inside, w), p(outside, w), GROUND - 1, GROUND + DOOR.height);
      out.floors.push({ surface: 'plaza', corners: flat([p(-inside, half), p(apron, half), p(apron, -half), p(-inside, -half)]) });
    }
  }

  const kerb = (ring: Point[]): void => ring.forEach((a, i) => wall(a, ring[(i + 1) % ring.length]!, GROUND - 1, y + KERB));
  for (const { ring } of [...BEDS, ...cloudBeds()]) kerb(ring);

  // Cloud Mountain is cut off at the height of a rider, as it is drawn.
  const [mx, mz] = CLOUD_MIDDLE;
  const p = (a: number, r: number): Point => [mx + Math.cos(a) * r, mz + Math.sin(a) * r];
  const sides = 56;
  const foot = (i: number): Point => {
    const a = (i / sides) * Math.PI * 2;
    return p(a, mountainRadius(0.8) * mountainBump(a, 0.8) + 0.2);
  };
  for (let i = 0; i < sides; i++) wall(foot(i), foot(i + 1), GROUND - 1, GROUND + 9);
  const { pool, fall, walk } = MOUNTAIN;
  const arc = 12;
  for (let i = 0; i < arc; i++) {
    const [a, b] = [i, i + 1].map((k) => fall - pool.half + (k / arc) * pool.half * 2) as [number, number];
    wall(p(a, pool.to), p(b, pool.to), GROUND - 1, y + KERB);
  }
  for (const k of [-1, 1]) wall(p(fall + pool.half * k, pool.from), p(fall + pool.half * k, pool.to), GROUND - 1, y + KERB);

  // The way up.
  for (let i = 0; i < WALK_STEPS; i += 2) {
    const [s, e] = [onWalk(i / WALK_STEPS), onWalk(Math.min(1, (i + 2) / WALK_STEPS))];
    const [r0, r1] = [walk.radius - walk.half, walk.radius + walk.half];
    const corner = (q: typeof s, r: number): [number, number, number] => [...p(q.a, r), q.y].map((_, k, l) => [l[0]!, l[2]!, l[1]!][k]!) as [number, number, number];
    out.floors.push({ surface: 'boardwalk', corners: [corner(s, r0), corner(s, r1), corner(e, r1), corner(e, r0)] });
    for (const r of [r0, r1]) {
      if (r === r0 && i + 2 >= WALK_STEPS - 12) continue;
      wall(p(s.a, r), p(e.a, r), Math.min(s.y, e.y) - 0.3, Math.max(s.y, e.y) + walk.rail);
    }
  }
  const { rails, bridge } = summit();
  for (const piece of bridge) out.floors.push({ surface: 'boardwalk', corners: flat(piece, SUMMIT.y) });
  const top = circle(mx, mz, SUMMIT.radius, 40);
  top.forEach((a, i) => out.floors.push({ surface: 'boardwalk', corners: flat([[mx, mz], a, top[(i + 1) % top.length]!], SUMMIT.y) }));
  for (const [a, b] of rails) wall(a, b, SUMMIT.y - 0.3, SUMMIT.y + walk.rail);
  out.circles.push({ x: mx, z: mz, radius: SUMMIT.garden, bottom: SUMMIT.y - 0.3, top: SUMMIT.y + KERB });
}
