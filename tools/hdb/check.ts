/**
 * Draws HDB blocks on flat ground, without the rest of the city, and looks for trouble:
 *
 *     node tools/hdb/fetch.ts --all --out .cache/hdb/island
 *     node tools/hdb/check.ts .cache/hdb/island                # every block on the island, a few minutes
 *     node tools/hdb/check.ts .cache/hdb/island --part 1/4     # a quarter of them, to run four side by side
 *     node tools/hdb/check.ts                        # the blocks in data/map/hdb
 *
 * It finds broken shapes and unusually heavy blocks, and rides a bike-sized circle
 * into every open ground floor to see how much of it can be reached from outside.
 */
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { blockModel } from '../buildings/blocking.ts';
import { ROOT, type City } from '../buildings/city.ts';
import type { Site } from '../buildings/generic.ts';
import { Fronts } from '../buildings/fronts.ts';
import { Mesh } from '../buildings/mesh.ts';
import { Shade } from '../buildings/shade.ts';
import { ShopMesh } from '../shopfronts/mesh.ts';
import { drawPlan, setNeighbours } from './draw.ts';
import { contained, makePlans, Near, type Plan } from './plan.ts';

const BIKE = 0.4;
const STEP = 0.25;
const LAND = 3;

const { values, positionals } = parseArgs({ allowPositionals: true, options: { part: { type: 'string', default: '1/1' } } });
const [part, parts] = values.part.split('/').map(Number) as [number, number];
const { plans } = await makePlans({ blocks: positionals[0] ? join(process.cwd(), positionals[0]) : join(ROOT, 'data/map/hdb') });
const near = new Near(plans);
setNeighbours((plan, x, z) => near.at(x, z).some((p) => p !== plan && p !== plan.on && contained(p.ring, p.holes, x, z)));
const city = { groundAt: () => LAND, pavingAt: () => LAND, streetsNear: () => [], over: () => [] } as unknown as City;

/** The share of an open ground floor that a bike can get to. */
function reach(plan: Plan, walls: Site['blockers']['walls'], dx: number, dz: number): number {
  const xs = plan.ring.map((p) => p[0] + dx);
  const zs = plan.ring.map((p) => p[1] + dz);
  const [x0, z0] = [Math.min(...xs) - 3, Math.min(...zs) - 3];
  const [w, d] = [Math.ceil((Math.max(...xs) + 3 - x0) / STEP), Math.ceil((Math.max(...zs) + 3 - z0) / STEP)];
  const cells = new Uint8Array(w * d);
  const pad = Math.ceil(BIKE / STEP);
  const disc: number[] = [];
  for (let j = -pad; j <= pad; j++) for (let i = -pad; i <= pad; i++) if (Math.hypot(i, j) * STEP <= BIKE) disc.push(j * w + i);
  const stamped = new Set<number>();
  for (const [ax, az, bx, bz] of walls) {
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / STEP));
    for (let k = 0; k <= n; k++) {
      const [i, j] = [Math.floor((ax + ((bx - ax) * k) / n - x0) / STEP), Math.floor((az + ((bz - az) * k) / n - z0) / STEP)];
      const c = j * w + i;
      if (i < pad || j < pad || i >= w - pad || j >= d - pad || stamped.has(c)) continue;
      stamped.add(c);
      for (const o of disc) cells[c + o] = 1;
    }
  }
  const queue = [0];
  cells[0] = 2;
  while (queue.length) {
    const c = queue.pop()!;
    const i = c % w;
    for (const [n, ok] of [[c - 1, i > 0], [c + 1, i < w - 1], [c - w, c >= w], [c + w, c < w * (d - 1)]] as const) {
      if (ok && cells[n] === 0) {
        cells[n] = 2;
        queue.push(n);
      }
    }
  }
  let [all, reached] = [0, 0];
  for (let j = 0; j < d; j += 2) {
    for (let i = 0; i < w; i += 2) {
      if (!contained(plan.ring, plan.holes, x0 + (i + 0.5) * STEP - dx, z0 + (j + 0.5) * STEP - dz)) continue;
      all++;
      if (cells[j * w + i] === 2) reached++;
    }
  }
  return all ? reached / all : 1;
}

let triangles = 0;
let small = 0;
const heavy: [number, string][] = [];
const shares: [number, string][] = [];
const broken: string[] = [];
const kinds = new Map<string, number>();
const mine = plans.filter((_, i) => i % parts === part - 1);
for (const plan of mine) {
  const name = `${plan.block.block} ${plan.block.street ?? '?'}`;
  const kind = plan.on ? 'homes on a podium' : plan.kind === 'homes' ? `homes, ground floor ${plan.ground}` : plan.kind;
  kinds.set(kind, (kinds.get(kind) ?? 0) + 1);
  const [mesh, details] = [new Mesh(), new Mesh()];
  const site: Site = { mesh, shade: new Shade(), details, shops: new ShopMesh(), goods: new ShopMesh(), placed: [], copies: new Map(), fronts: new Fronts(), city, blockers: { circles: [], walls: [], rings: [] }, dx: -plan.ring[0]![0], dz: -plan.ring[0]![1] };
  try {
    drawPlan(plan, site);
    for (const layer of [mesh, details]) for (const t of layer.drawn(0)) if (!t.flat().every(Number.isFinite)) throw new Error('a corner is not a number');
  } catch (error) {
    broken.push(`${name}: ${(error as Error).message}`);
    continue;
  }
  triangles += mesh.triangles;
  small += details.triangles;
  heavy.push([mesh.triangles + details.triangles, name]);
  if (plan.kind === 'homes' && plan.ground === 'open' && !plan.on) {
    blockModel(mesh.drawn(0), site);
    shares.push([reach(plan, site.blockers.walls, site.dx, site.dz), name]);
  }
}

heavy.sort((a, b) => b[0] - a[0]);
shares.sort((a, b) => a[0] - b[0]);
console.log(`${mine.length} pieces drawn, ${broken.length} broken: ${broken.slice(0, 8).join('; ')}`);
console.log([...kinds].sort((a, b) => b[1] - a[1]).map(([kind, n]) => `${n} ${kind}`).join(', '));
console.log(`${Math.round(triangles / mine.length)} triangles each seen from afar, ${Math.round(small / mine.length)} more close up. Heaviest: ${heavy.slice(0, 5).map(([n, name]) => `${name} ${n}`).join(', ')}`);
if (shares.length) {
  const shut = shares.filter(([s]) => s < 0.4);
  console.log(`${shares.length} open ground floors: a bike reaches ${Math.round(shares[Math.floor(shares.length / 2)]![0] * 100)}% of the middle one. ${shut.length} are under 40%: ${shut.slice(0, 8).map(([s, name]) => `${name} ${Math.round(s * 100)}%`).join(', ')}`);
}
if (broken.length) process.exitCode = 1;
