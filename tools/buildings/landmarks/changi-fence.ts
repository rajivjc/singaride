/**
 * The security fence round Changi Airport's airfield: pale wire mesh between posts that fork at
 * the top to hold barbed wire, as in street photos of 2023. Where it runs is worked out by
 * tools/buildings/airfield.ts, and is a guess.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseTileId, svy21ToWorld, tileId, tileOrigin } from '../../../src/world/grid.ts';
import type { Site } from '../generic.ts';
import type { P } from '../shape.ts';
import type { Landmark } from './index.ts';
import { groundAt, paint } from './kit.ts';

const POST = paint('#b9bdbb');
const WIRE = paint('#a4aaa8');
const HIGH = 2.4;
const EVERY = 3.2;

/** Pieces no longer than a few posts, by the tile that their middle is in. */
const pieces = new Map<string, [P, P][]>();
for (const line of JSON.parse(readFileSync(join(import.meta.dirname, '../../../data/fences/changi-airport.json'), 'utf8')) as number[][]) {
  const points = Array.from({ length: line.length / 2 }, (_, i): P => { const { x, z } = svy21ToWorld(line[i * 2]!, line[i * 2 + 1]!); return [x, z]; });
  points.slice(1).forEach((b, i) => {
    const a = points[i]!;
    const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / (EVERY * 4)));
    for (let k = 0; k < n; k++) {
      const [p, q] = [k / n, (k + 1) / n].map((t): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]) as [P, P];
      const [e, north] = [(p[0] + q[0]) / 2 + 29952, 29952 - (p[1] + q[1]) / 2];
      const id = tileId(Math.floor(e / 256), Math.floor(north / 256));
      pieces.set(id, [...(pieces.get(id) ?? []), [p, q]]);
    }
  });
}

function fence(site: Site, tile: string): void {
  const { mesh, details, blockers } = site;
  const { tx, ty } = parseTileId(tile);
  const o = tileOrigin(tx, ty);
  for (const [p, q] of pieces.get(tile)!) {
    const [a, b]: [P, P] = [[p[0] - o.x, p[1] - o.z], [q[0] - o.x, q[1] - o.z]];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (long < 0.3) continue;
    const [ux, uz] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
    const y = Math.min(groundAt(site, ...a), groundAt(site, ...b));
    const at = (u: number, v = 0): P => [a[0] + ux * u - uz * v, a[1] + uz * u + ux * v];
    /** A flat bar seen from both sides. */
    const bar = (into: typeof mesh, u0: number, u1: number, y0: number, y1: number, v = 0): void => {
      into.wall(at(u0, v + 0.01), at(u1, v + 0.01), y0, y1, WIRE);
      into.wall(at(u1, v - 0.01), at(u0, v - 0.01), y0, y1, WIRE);
    };
    bar(mesh, 0, long, y + HIGH - 0.04, y + HIGH);
    bar(mesh, 0, long, y + 0.05, y + 0.1);
    for (const [v, h] of [[0.18, 0.2], [0.34, 0.38], [-0.18, 0.2], [-0.34, 0.38]] as P[]) bar(details, 0, long, y + HIGH + h, y + HIGH + h + 0.02, v);
    const posts = Math.max(1, Math.round(long / EVERY));
    for (let i = 0; i < posts; i++) {
      const [x, z] = at((i / posts) * long);
      mesh.box(x, z, ux, uz, 0.07, 0.07, y - 0.2, y + HIGH, POST);
      for (const s of [-1, 1]) {
        const tip = at((i / posts) * long, s * 0.36);
        details.tube([[x, y + HIGH - 0.02, z], [tip[0], y + HIGH + 0.42, tip[1]]], 0.03, 3, POST);
      }
    }
    // The mesh itself is too fine to draw, so a few of its wires stand for it.
    const wires = Math.round(long / 0.4);
    for (let i = 0; i < wires; i++) { const u = ((i + 0.5) / wires) * long; bar(details, u - 0.008, u + 0.008, y + 0.1, y + HIGH); }
    for (const h of [0.55, 1, 1.45, 1.9]) bar(details, 0, long, y + h, y + h + 0.016);
    blockers.walls.push([...a, ...b, y - 0.5, y + 4]);
  }
}

export default {
  models: [...pieces.keys()].sort().map((tile) => ({ name: `Airfield fence in ${tile}`, tile, build: (site: Site) => fence(site, tile) })),
} satisfies Landmark;
