/**
 * Sculpts the bike and rider and writes src/modules/bike/bike.model, and
 * photo.model with every detail for photos.
 *
 *   npm run bike:model             everything, about a minute
 *   npm run bike:model steering    only these parts; the rest come from the last run
 *
 * Each part is sculpted in its own worker, then lit in another: rays from every
 * vertex find how much sky it can see past the parts around it.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { MeshoptSimplifier } from 'meshoptimizer';
import { BufferAttribute, BufferGeometry, DoubleSide, Matrix4, Ray, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MeshBVH } from 'three-mesh-bvh';
import type { PartData } from '../../src/modules/bike/modelfile.ts';
import {
  type BoneName, BONES, BOTTOM_BRACKET, CRANK_LENGTH, FRONT_AXLE, HEAD, HEAD_TOP, HOOK, PEDAL_X, REAR_AXLE,
} from '../../src/modules/bike/rig.ts';
import { buildCranks, buildFrame, buildKopi, buildPedal, buildSprockets, buildSteering, buildWheel, gripMatrix } from './bicycle.ts';
import { addHand } from './hand.ts';
import { packModel } from './pack.ts';
import { Part } from './part.ts';
import { seenFromSeat } from './seat.ts';
import { buildArms, buildHead, buildLegs, buildUpper } from './rider.ts';

interface Recipe {
  build: () => Part;
  /** Triangles sculpted, from a few metres, for shadows, and in the rider's own view. */
  triangles: [full: number, mid: number, shadow: number, seat: number];
  /** Parts that shade it. Things that spin are only shaded by themselves. */
  near: string[];
}
const RIDER = ['upper', 'arms', 'legs', 'head'];
const RECIPES: Record<string, Recipe> = {
  wheel: { build: buildWheel, triangles: [11000, 5500, 450, 2600], near: ['wheel'] },
  sprockets: { build: buildSprockets, triangles: [2400, 1400, 0, 1000], near: ['sprockets'] },
  frame: { build: buildFrame, triangles: [30000, 12000, 900, 6500], near: ['frame', 'steering', 'legs'] },
  cranks: { build: buildCranks, triangles: [5000, 2000, 160, 1200], near: ['cranks'] },
  pedal: { build: buildPedal, triangles: [1500, 700, 24, 400], near: ['pedal'] },
  steering: { build: buildSteering, triangles: [56000, 9000, 900, 19000], near: ['steering', 'hand', 'frame'] },
  hand: { build: () => { const part = new Part(); addHand(part, new Matrix4()); return part; }, triangles: [28000, 3600, 260, 5000], near: ['hand', 'steering', 'arms'] },
  kopi: { build: buildKopi, triangles: [12000, 2500, 80, 3500], near: ['kopi'] },
  upper: { build: buildUpper, triangles: [24000, 10000, 700, 0], near: [...RIDER, 'frame'] },
  arms: { build: buildArms, triangles: [22000, 5000, 260, 4000], near: [...RIDER, 'hand'] },
  legs: { build: buildLegs, triangles: [24000, 10000, 700, 10000], near: [...RIDER, 'frame'] },
  head: { build: buildHead, triangles: [20000, 7000, 280, 0], near: ['head', 'upper'] },
};

/** Where each part sits on the bike. Some appear twice. */
const at = (p: Vector3): Matrix4 => new Matrix4().makeTranslation(p);
const steering = at(HEAD_TOP);
const PLACES: Record<string, Matrix4[]> = {
  wheel: [at(REAR_AXLE), at(FRONT_AXLE)],
  sprockets: [at(REAR_AXLE)],
  cranks: [at(BOTTOM_BRACKET)],
  pedal: [-1, 1].map((side) => at(new Vector3(side * PEDAL_X, BOTTOM_BRACKET.y, BOTTOM_BRACKET.z + side * CRANK_LENGTH))),
  steering: [steering],
  hand: [1, -1].map((side) => steering.clone().multiply(gripMatrix(side))),
  kopi: [steering.clone().multiply(at(HOOK))],
};
const place = (name: string): Matrix4[] => PLACES[name] ?? [new Matrix4()];

type Raw = Pick<Part, 'position' | 'normal' | 'colour' | 'finish' | 'index' | 'skin' | 'skinWeight'>;
const CACHE = 'node_modules/.cache/bike-model';
const OUT = 'src/modules/bike/bike.model';
const PHOTO = 'src/modules/bike/photo.model';

/** Share of the sky each vertex can see, with near things counting for more. */
function openness(raw: Raw, own: Matrix4, around: BufferGeometry): Float32Array {
  const RAYS = 72;
  const REACH = 0.32;
  const bvh = new MeshBVH(around);
  const ray = new Ray();
  const [p, n, u, w] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  const open = new Float32Array(raw.position.length / 3);
  for (let i = 0; i < open.length; i++) {
    p.fromArray(raw.position, i * 3).applyMatrix4(own);
    n.fromArray(raw.normal, i * 3).transformDirection(own);
    u.set(Math.abs(n.x) > 0.7 ? 0 : 1, Math.abs(n.x) > 0.7 ? 1 : 0, 0).cross(n).normalize();
    w.crossVectors(n, u);
    let seen = 0;
    for (let r = 0; r < RAYS; r++) {
      // Cosine-weighted, turned a little from one vertex to the next.
      const radius = Math.sqrt((r + 0.5) / RAYS);
      const turn = r * 2.399963 + i * 0.7;
      ray.direction.copy(n).multiplyScalar(Math.sqrt(1 - radius * radius))
        .addScaledVector(u, radius * Math.cos(turn)).addScaledVector(w, radius * Math.sin(turn));
      ray.origin.copy(p).addScaledVector(n, 0.0006);
      const hit = bvh.raycastFirst(ray, DoubleSide, 0, REACH);
      seen += hit ? (hit.distance / REACH) ** 0.8 : 1;
    }
    open[i] = seen / RAYS;
  }
  // Vertices buried inside another shape see nothing. Give them their neighbours'
  // light, or they darken the visible end of any triangle they share.
  const BURIED = 0.1;
  for (let pass = 0; pass < 4; pass++) {
    const sum = new Float32Array(open.length);
    const lit = new Float32Array(open.length);
    for (let i = 0; i < raw.index.length; i++) {
      const [a, b] = [raw.index[i]!, raw.index[i % 3 === 2 ? i - 2 : i + 1]!];
      for (const [to, from] of [[a, b], [b, a]] as const) {
        if (open[from]! < BURIED) continue;
        sum[to]! += open[from]!;
        lit[to]! += 1;
      }
    }
    for (let i = 0; i < open.length; i++) if (open[i]! < BURIED && lit[i]) open[i] = sum[i]! / lit[i]!;
  }
  return open;
}

function surroundings(names: string[], raws: Record<string, Raw>): BufferGeometry {
  const pieces = names.flatMap((name) => place(name).map((matrix) => {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(Float32Array.from(raws[name]!.position), 3));
    geometry.setIndex(raws[name]!.index);
    return geometry.applyMatrix4(matrix);
  }));
  return mergeGeometries(pieces);
}

/** In the rider's own view the camera sits between the upper arms, so close up they are left out. */
function forearmsOnly({ index, skin, skinWeight }: Part): number[] {
  const forearms = [BONES.indexOf('forearmL'), BONES.indexOf('forearmR')];
  const kept: number[] = [];
  for (let i = 0; i < index.length; i += 3) {
    const corners = index.slice(i, i + 3);
    if (corners.every((v) => [0, 1, 2, 3].some((k) => forearms.includes(skin[v * 4 + k]!) && skinWeight[v * 4 + k]! > 10))) kept.push(...corners);
  }
  return kept;
}

/** One coarse copy of a part for each place it goes, tied to the joints that move it. */
interface Coarse { position: number[]; skin: number[]; skinWeight: number[]; index: number[] }
interface Lit { data: PartData; photo: PartData; shade: Coarse; seen: number }
/** Parts that don't bend follow one joint, or one for each place. */
const MOVED_BY: Record<string, BoneName[]> = {
  wheel: ['rearWheel', 'frontWheel'], frame: ['frame'], cranks: ['cranks'], pedal: ['pedalL', 'pedalR'],
  steering: ['steering'], hand: ['handR', 'handL'], kopi: ['kopi'], head: ['head'],
};

function coarse(name: string, part: Part, triangles: number): Coarse {
  const out: Coarse = { position: [], skin: [], skinWeight: [], index: [] };
  if (!triangles) return out;
  const index = part.shade(triangles);
  const point = new Vector3();
  place(name).forEach((matrix, copy) => {
    const ids = new Map<string, number>();
    const flip = matrix.determinant() < 0;
    for (let i = 0; i < index.length; i++) {
      const old = index[flip ? i - (i % 3) + [0, 2, 1][i % 3]! : i]!;
      // Shadows have no edges to keep sharp, so corners in the same place are one corner.
      const key = part.position.slice(old * 3, old * 3 + 3).map((v) => Math.round(v * 5000)).join();
      let id = ids.get(key);
      if (id === undefined) {
        id = out.position.length / 3;
        ids.set(key, id);
        point.fromArray(part.position, old * 3);
        if (flip) point.x *= -1;
        out.position.push(point.x, point.y, point.z);
        if (part.skin.length > 0) {
          out.skin.push(...part.skin.slice(old * 4, old * 4 + 4));
          out.skinWeight.push(...part.skinWeight.slice(old * 4, old * 4 + 4));
        } else {
          out.skin.push(BONES.indexOf(MOVED_BY[name]![copy]!), 0, 0, 0);
          out.skinWeight.push(255, 0, 0, 0);
        }
      }
      out.index.push(id);
    }
  });
  return out;
}

/** The whole bike and rider as one shape, so that its shadow is a single thing to draw. */
function joinShade(pieces: Coarse[]): PartData {
  const all: Coarse = { position: [], skin: [], skinWeight: [], index: [] };
  for (const piece of pieces) {
    const base = all.position.length / 3;
    all.index.push(...piece.index.map((i) => i + base));
    all.position.push(...piece.position);
    all.skin.push(...piece.skin);
    all.skinWeight.push(...piece.skinWeight);
  }
  const scale = 0.0002;
  const position = new Int16Array((all.position.length / 3) * 4);
  all.position.forEach((v, i) => { position[Math.floor(i / 3) * 4 + (i % 3)] = Math.round(v / scale); });
  return { scale, position, skinIndex: Uint8Array.from(all.skin), skinWeight: Uint8Array.from(all.skinWeight), index: Uint32Array.from(all.index) };
}

type Job = { step: 'sculpt'; name: string } | { step: 'light'; name: string; raws: Record<string, Raw> };

async function work(job: Job): Promise<Raw | Lit> {
  await MeshoptSimplifier.ready;
  const recipe = RECIPES[job.name]!;
  if (job.step === 'sculpt') {
    const { position, normal, colour, finish, index, skin, skinWeight } = recipe.build().trim(recipe.triangles[0]);
    return { position, normal, colour, finish, index, skin, skinWeight };
  }
  const raw = job.raws[job.name]!;
  const part = Part.from(raw);
  const shade = coarse(job.name, part, recipe.triangles[2]);
  const seen = recipe.triangles[3] === 0 ? null : seenFromSeat(
    job.name, part, job.name === 'arms' ? forearmsOnly(part) : part.index, place(job.name), null,
  );
  part.open = openness(raw, place(job.name)[0]!, surroundings(recipe.near, job.raws));
  if (job.name === 'head') {
    // It turns about its own middle. Its shadow keeps the rest pose, like the neck.
    for (let i = 0; i < part.position.length; i += 3) {
      part.position[i]! -= HEAD.x;
      part.position[i + 1]! -= HEAD.y;
      part.position[i + 2]! -= HEAD.z;
    }
  }
  const data = part.toData({
    index: Uint32Array.from(part.simplify(part.index, recipe.triangles[1], 0.004)),
    ...(seen && { seat: Uint32Array.from(part.simplify(seen, recipe.triangles[3], 0.004)) }),
  });
  return { data, photo: part.toData({ index: Uint32Array.from(part.index) }), shade, seen: (seen?.length ?? 0) / 3 };
}

async function inWorkers<T>(jobs: Job[]): Promise<Record<string, T>> {
  const results: Record<string, T> = {};
  const queue = [...jobs];
  const lane = async (): Promise<void> => {
    for (let job = queue.shift(); job; job = queue.shift()) {
      const { name } = job;
      results[name] = await new Promise<T>((resolve, reject) => {
        const worker = new Worker(new URL(import.meta.url), { workerData: job });
        worker.once('message', resolve).once('error', reject);
      });
    }
  };
  await Promise.all(Array.from({ length: availableParallelism() }, lane));
  return results;
}

if (isMainThread) {
  const names = Object.keys(RECIPES);
  const only = process.argv.slice(2);
  const unknown = only.filter((name) => !RECIPES[name]);
  if (unknown.length) throw new Error(`No part called ${unknown.join(', ')}. Choose from ${names.join(', ')}`);
  const raws: Record<string, Raw> = {};
  await mkdir(CACHE, { recursive: true });
  if (only.length) {
    for (const name of names) if (!only.includes(name)) raws[name] = JSON.parse(await readFile(`${CACHE}/${name}.json`, 'utf8')) as Raw;
  }
  Object.assign(raws, await inWorkers<Raw>((only.length ? only : names).map((name) => ({ step: 'sculpt', name }))));
  for (const name of only.length ? only : names) await writeFile(`${CACHE}/${name}.json`, JSON.stringify(raws[name]));

  const lit = await inWorkers<Lit>(names.map((name) => ({ step: 'light', name, raws })));
  // Always in the same order, so that the same shapes give the same file.
  const parts: Record<string, PartData> = Object.fromEntries(names.map((name) => [name, lit[name]!.data]));
  parts.shade = joinShade(names.map((name) => lit[name]!.shade));
  const photo = Object.fromEntries(names.map((name) => [name, lit[name]!.photo]));
  const count = (list?: ArrayLike<number>): number => (list?.length ?? 0) / 3;
  console.table(Object.fromEntries(names.map((name) => {
    const { data, seen, shade } = lit[name]!;
    return [name, { full: count(photo[name]!.index), behind: count(data.index), seen, seat: count(data.seat), shade: count(shade.index) }];
  })));
  for (const [path, model] of [[OUT, parts], [PHOTO, photo]] as const) {
    const file = await packModel(model);
    await writeFile(path, file);
    console.log(`${path}: ${(file.length / 1000).toFixed(0)} kB`);
  }
} else {
  parentPort!.postMessage(await work(workerData as Job));
}
