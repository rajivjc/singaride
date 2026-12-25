/** Eating out by the water: Boat Quay's shelters, and tables along the promenades. */
import { SEAT, SETTINGS } from '../../src/modules/river/models.ts';
import { mix, paint, range, split, type P, type V3 } from '../../src/modules/river/pen.ts';
import type { Buildings } from './buildings.ts';
import { chance, type Scene } from './scene.ts';
import { spotOn, type Bank, type Landing } from './shore.ts';

const GLOW = paint('#ffdca3', 'glow');
const RED_GLOW = paint('#d8432c', 'glow');
const DARK = paint('#33302c');
const TEAK = paint('#7f5636', 'timber', 0.12);
const TILES = paint('#a0533a', 'tiles', 0.32);

const TABLES = ['quay-round', 'quay-teak', 'quay-red', 'quay-blue', 'quay-barrel'];
const PARASOLS = ['quay-parasol-cream', 'quay-parasol-red', 'quay-parasol-green', 'quay-parasol-navy'];

/** A table with its four seats, its blocker, and perhaps a parasol. */
export function table(scene: Scene, [x, z]: P, floor: number, turn: number, model: string, cover?: string): void {
  scene.copies.push({ model, at: [x, floor, z], yaw: turn, scale: 1 });
  // One table in six is bare.
  const setting = chance(x, z, 21) * 1.2;
  if (setting < 1) {
    const [name, kinds] = model === 'quay-barrel' ? ['quay-round-of-drinks', SETTINGS.rounds] as const : ['quay-meal', SETTINGS.meals] as const;
    scene.copies.push({ model: `${name}-${Math.floor(setting * kinds)}`, at: [x, floor, z], yaw: turn + Math.floor(chance(x, z, 22) * 4) * (Math.PI / 2), scale: 1 });
  }
  if (cover) {
    const shut = chance(x, z, 23) < 0.1 ? '-closed' : '';
    scene.copies.push({ model: cover + shut, at: [x, floor, z], yaw: chance(x, z, 24) * Math.PI * 2, scale: 0.96 + chance(x, z, 25) * 0.07 });
  }
  for (const k of range(4)) {
    const yaw = turn + Math.PI / 4 + (k * Math.PI) / 2;
    const h = model === 'quay-barrel' ? SEAT.stool : SEAT.height;
    scene.seats.push({ at: [x + Math.sin(yaw) * SEAT.reach, floor + h, z + Math.cos(yaw) * SEAT.reach], yaw });
  }
  scene.posts.push([x, z, 0.95, floor - 0.3, floor + 1.1]);
}

/** Yaw that lines a model's x axis up with a direction on the map. */
export const facing = ([ux, uz]: P): number => Math.atan2(-uz, ux);

interface Box {
  centre: P;
  /** Along the bank, with the water on the right. */
  dir: P;
  long: number;
  deep: number;
}

function boxOf(scene: Scene, ring: P[]): Box {
  let dir: P = [1, 0];
  let best = 0;
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length]!;
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (l > best) [best, dir] = [l, [(q[0] - p[0]) / l, (q[1] - p[1]) / l]];
  });
  const us = ring.map(([x, z]) => x * dir[0] + z * dir[1]);
  const vs = ring.map(([x, z]) => -x * dir[1] + z * dir[0]);
  const [u, v] = [(Math.min(...us) + Math.max(...us)) / 2, (Math.min(...vs) + Math.max(...vs)) / 2];
  const centre: P = [u * dir[0] - v * dir[1], u * dir[1] + v * dir[0]];
  let [long, deep] = [Math.max(...us) - Math.min(...us), Math.max(...vs) - Math.min(...vs)];
  // Try all four ways round for the one that looks at the water.
  const turns: [P, boolean][] = [[dir, false], [[-dir[1], dir[0]], true], [[-dir[0], -dir[1]], false], [[dir[1], -dir[0]], true]];
  const toWater = ([d]: [P, boolean]): number => {
    for (let k = 1; k < 30; k += 0.5) if (scene.river.wet(centre[0] - d[1] * k, centre[1] + d[0] * k)) return k;
    return 99;
  };
  const [way, swap] = turns.sort((a, b) => toWater(a) - toWater(b))[0]!;
  if (swap) [long, deep] = [deep, long];
  return { centre, dir: way, long, deep };
}

/** A lantern on a cord. */
function lantern(scene: Scene, at: V3, red: boolean): void {
  scene.near.ball(at, red ? 0.17 : 0.13, red ? RED_GLOW : GLOW, red ? 0.14 : 0.15, 8);
  scene.near.bar([at[0], at[1] + 0.12, at[2]], [at[0], at[1] + 0.42, at[2]], 0.012, 0.012, DARK);
}

function shelter(scene: Scene, box: Box, n: number): void {
  const { far, near, river } = scene;
  const { centre, dir, long, deep } = box;
  const floor = river.floor(...centre).height;
  const pick = chance(centre[0], centre[1]);
  const kind = n % 4;
  const [u1, v1] = [long / 2, deep / 2];
  const place = (u: number, v: number): P => [centre[0] + dir[0] * u - dir[1] * v, centre[1] + dir[1] * u + dir[0] * v];
  far.at([centre[0], floor, centre[1]], dir, () => {
    const post = paint(kind === 0 ? '#4a3a2c' : kind === 1 ? '#c6c1b4' : '#2f3432');
    const bays = split(long, 4);
    const eave = 2.75;
    for (const i of range(bays + 1)) {
      const u = mix(-u1 + 0.12, u1 - 0.12, i / bays);
      for (const v of [-v1 + 0.12, v1 - 0.12]) far.block(u, v, 0.12, 0.12, 0, eave, post, 'bottom');
    }
    const o = 0.45;
    if (kind === 0) {
      // Hipped roof of clay tiles.
      const ridge = eave + 0.32 * (deep / 2 + o) + 0.5;
      const r = Math.max(0, long / 2 - deep / 2 + 0.2);
      const c = (u: number, v: number): V3 => [u * (u1 + o), eave - 0.08, v * (v1 + o)];
      const under: V3 = [0, 0, 0];
      for (const s of [-1, 1]) {
        far.face([c(-1, s), c(1, s), [r, ridge, 0], [-r, ridge, 0]], TILES, under);
        far.face([c(s, -1), c(s, 1), [s * r, ridge, 0]], TILES, under);
        far.bar([s * r, ridge, 0], c(s, -1), 0.14, 0.1, paint('#8c4732'));
        far.bar([s * r, ridge, 0], c(s, 1), 0.14, 0.1, paint('#8c4732'));
        far.bar(c(-1, s), c(1, s), 0.05, 0.16, post);
        far.bar(c(s, -1), c(s, 1), 0.05, 0.16, post);
      }
      if (r > 0.1) far.bar([-r, ridge + 0.03, 0], [r, ridge + 0.03, 0], 0.2, 0.14, paint('#8c4732'));
    } else if (kind === 1 || kind === 3) {
      // Peaked canvas tents, one to a bay, with a scalloped edge.
      const cloth = ['#c0b598', '#93443a', '#48665a', '#ad8246'][Math.floor(pick * 4)]!;
      const fabric = paint(cloth, 'fabric');
      for (const i of range(bays)) {
        const [a, b] = [mix(-u1 - 0.2, u1 + 0.2, i / bays), mix(-u1 - 0.2, u1 + 0.2, (i + 1) / bays)];
        const [v0, v2] = [-v1 - 0.25, v1 + 0.25];
        const top: V3 = [(a + b) / 2, eave + 1.35, 0];
        const corners: V3[] = [[a, eave, v0], [b, eave, v0], [b, eave, v2], [a, eave, v2]];
        corners.forEach((p, k) => {
          const q = corners[(k + 1) % 4]!;
          // Cloth pulled to a peak sags inwards.
          const rows = range(5).map((r) => range(4).map((s): V3 => {
            const t = r / 4;
            const [x, z] = [mix(p[0], q[0], s / 3), mix(p[2], q[2], s / 3)];
            return [mix(x, top[0], t), eave + 1.35 * t ** 1.55, mix(z, top[2], t)];
          }));
          far.sheet(rows, fabric, [top[0], 0, 0]);
          const m = split(Math.hypot(q[0] - p[0], q[2] - p[2]), 0.5);
          for (const s of range(m)) {
            const at = (t: number, y: number): V3 => [mix(p[0], q[0], t), eave + y, mix(p[2], q[2], t)];
            far.face([at(s / m, 0), at((s + 1) / m, 0), at((s + 0.8) / m, -0.24), at((s + 0.2) / m, -0.24)], fabric);
          }
        });
        far.turned(top[0], 0, [[0.05, eave + 1.3], [0.05, eave + 1.55], [0, eave + 1.62]], 6, post);
      }
    } else {
      // A sloping awning on a steel frame, in broad stripes.
      const [low, high] = [eave - 0.25, eave + 0.45];
      const m = split(long + 0.8, 0.55);
      const colours = pick < 0.5 ? ['#8f3a30', '#c2bbab'] : ['#35544a', '#c2bbab'];
      for (const i of range(m)) {
        const [a, b] = [mix(-u1 - 0.4, u1 + 0.4, i / m), mix(-u1 - 0.4, u1 + 0.4, (i + 1) / m)];
        const stripe = paint(colours[i % 2]!, 'fabric');
        far.face([[a, low, v1 + 0.6], [b, low, v1 + 0.6], [b, high, -v1 - 0.5], [a, high, -v1 - 0.5]], stripe, [0, 0, 0]);
        far.face([[a, low, v1 + 0.6], [b, low, v1 + 0.6], [b, low - 0.26, v1 + 0.6], [a, low - 0.26, v1 + 0.6]], stripe, [0, low, 0]);
        far.face([[a, high, -v1 - 0.5], [b, high, -v1 - 0.5], [b, high - 0.26, -v1 - 0.5], [a, high - 0.26, -v1 - 0.5]], stripe, [0, high, 0]);
      }
      for (const v of [-v1 + 0.12, v1 - 0.12]) far.bar([-u1, eave - 0.03, v], [u1, eave - 0.03, v], 0.07, 0.1, post);
    }
  });
  near.at([centre[0], floor, centre[1]], dir, () => {
    // Fairy lights along the eaves, lanterns inside, and a menu board out front.
    const bulbs = split(long, 0.6);
    for (const i of range(bulbs)) near.ball([mix(-u1, u1, (i + 0.5) / bulbs), 2.5 - 0.06 * Math.sin((i / bulbs) * Math.PI * 4) ** 2, -v1 - 0.1], 0.035, GLOW, 0.045, 4);
    const m = split(long, 2);
    for (const i of range(m)) lantern(scene, [mix(-u1, u1, (i + 0.5) / m), 2.35, 0], kind === 0 || kind === 2);
    near.at([u1 - 0.45, 0, -v1 - 0.3], [1, 0.25], () => {
      near.plate([[-0.3, 0.15], [0.3, 0.15], [0.3, 1.25], [-0.3, 1.25]], -0.03, 0.03, TEAK);
      near.plate([[-0.25, 0.25], [0.25, 0.25], [0.25, 1.2], [-0.25, 1.2]], -0.045, -0.03, paint('#20292a'));
      for (const k of range(6)) near.box(-0.18, -0.18 + 0.18 + chance(k, n) * 0.2, 0.36 + k * 0.13, 0.385 + k * 0.13, -0.052, -0.045, paint('#c9c5b6'));
      near.bar([-0.25, 0, 0.25], [-0.25, 1.2, 0.02], 0.03, 0.03, TEAK);
      near.bar([0.25, 0, 0.25], [0.25, 1.2, 0.02], 0.03, 0.03, TEAK);
    });
  });
  // Plants close off both ends.
  for (const s of [-1, 1]) {
    const m = split(deep - 0.6, 1.2);
    for (const i of range(m)) {
      const [x, z] = place(s * (u1 - 0.1), mix(-v1 + 0.5, v1 - 0.1, (i + 0.5) / m));
      scene.copies.push({ model: 'quay-planter', at: [x, floor, z], yaw: facing(dir) + Math.PI / 2, scale: 1 });
    }
    scene.walls.push([place(s * u1, -v1 + 0.4), place(s * u1, v1), floor - 0.3, floor + 1.1]);
  }
  // As many tables as fit with room for the waiters.
  const [nu, nv] = [Math.max(1, Math.floor((long - 0.9) / 2.05)), Math.max(1, Math.floor((deep - 0.2) / 2.05))];
  const model = TABLES[Math.floor(chance(centre[0], centre[1], 2) * 5)]!;
  for (const i of range(nu)) for (const j of range(nv)) {
    const u = mix(-u1 + 0.5, u1 - 0.5, (i + 0.5) / nu);
    const v = mix(-v1 + 0.1, v1 - 0.1, (j + 0.5) / nv);
    table(scene, place(u, v), floor, facing(dir) + (model === 'quay-round' || model === 'quay-barrel' ? chance(u, v, n) * 1.5 : Math.PI / 4), model);
  }
}

export interface Taken {
  at: P;
  radius: number;
}

export function boatQuay(scene: Scene, shelters: P[][], banks: Bank[], steps: Landing[], buildings: Buildings, taken: Taken[]): void {
  shelters.forEach((ring, n) => {
    const box = boxOf(scene, ring);
    shelter(scene, box, n);
    for (const i of range(split(box.long, 2) + 1)) {
      const u = mix(-box.long / 2, box.long / 2, i / split(box.long, 2));
      taken.push({ at: [box.centre[0] + box.dir[0] * u, box.centre[1] + box.dir[1] * u], radius: box.deep / 2 + 0.7 });
    }
  });
  for (const { at, dir } of steps) for (const u of [-1, 0.5]) taken.push({ at: [at[0] + dir[0] * u, at[1] + dir[1] * u], radius: 3 });

  // Tables under parasols in the gaps, in runs that belong to one restaurant.
  const busy = ([x, z]: P): boolean => (x > -205 && x < -30 && z > -190 && z < 165) || (x > -700 && x < -520 && z > -400 && z < -255) || (x > -430 && x < -290 && z > -350 && z < -315);
  const { river } = scene;
  const free = ([x, z]: P, r: number): boolean =>
    river.toPath(x, z) > r + 0.15 && river.toTree(x, z) > Math.max(r + 0.35, 3.1) && buildings.toWall(x, z) > r + 0.3 && !river.wet(x, z) &&
    !river.top(x, z).deck && taken.every(({ at, radius }) => Math.hypot(at[0] - x, at[1] - z) > r + radius);
  for (const bank of banks) {
    for (const row of [1.75, 3.9, 6.1, 8.3, 10.5, 12.7, 14.9]) {
      for (let s = 2; s < bank.length - 2; s += 0.6) {
        const { at, dir } = spotOn(bank, s, -row);
        if (!busy(at) || !free(at, 0.95)) continue;
        const run = Math.floor(s / 13);
        const place = chance(run, Math.round(bank.points[0]![0]), row > 5 ? 1 : 0);
        if (place < 0.2) continue;
        const model = TABLES[Math.floor(chance(run, 7, row > 5 ? 3 : 2) * 5)]!;
        // Each restaurant has its colour, and a few from another set.
        const colour = Math.floor(chance(run, 3, row > 5 ? 5 : 4) * 4);
        const cover = PARASOLS[chance(s, row, 11) < 0.25 ? (colour + 2) % 4 : colour]!;
        table(scene, at, river.floor(...at).height, facing(dir) + (model === 'quay-round' ? chance(s, row) * 1.5 : Math.PI / 4), model, chance(s, row, 9) < 0.7 ? cover : undefined);
        taken.push({ at, radius: 1.15 });
      }
    }
  }
}

/** Lamp posts along the copings with strings of bulbs between them. */
export function festoons(scene: Scene, banks: Bank[], taken: Taken[]): void {
  const { far, near, river } = scene;
  const lit = ([x, z]: P): boolean => (x > -205 && x < 60 && z > -190 && !(x > -60 && z < 80)) || (x > -700 && x < -520 && z < -255);
  for (const bank of banks) {
    const n = split(bank.length, 12);
    let last: V3 | null = null;
    for (const i of range(n)) {
      const { at, dir } = spotOn(bank, ((i + 0.5) / n) * bank.length, -0.75);
      if (!lit(at) || river.toPath(...at) < 0.25 || river.toTree(...at) < 2.3 || taken.some((t) => t.radius < 3.5 && Math.hypot(t.at[0] - at[0], t.at[1] - at[1]) < t.radius - 0.1)) continue;
      const y = river.floor(...at).height;
      far.at([at[0], y, at[1]], dir, () => {
        far.turned(0, 0, [[0.15, 0], [0.15, 0.35], [0.075, 0.5], [0.055, 4.4]], 8, DARK);
        for (const s of [-1, 1]) {
          far.tube([[0, 4.1, 0], [s * 0.3, 4.28, 0], [s * 0.55, 4.22, 0]], 0.022, 4, DARK);
          far.turned(s * 0.55, 0, [[0.09, 3.82], [0.13, 4.1], [0.05, 4.22]], 6, GLOW);
        }
        far.ball([0, 4.45, 0], 0.08, DARK, 0.1, 6);
      });
      scene.posts.push([at[0], at[1], 0.12, y, y + 4]);
      const top: V3 = [at[0], y + 4.38, at[1]];
      if (last && Math.hypot(last[0] - top[0], last[2] - top[2]) < 27) {
        const from = last;
        const span = Math.hypot(from[0] - top[0], from[2] - top[2]);
        const hang = (t: number): V3 => [mix(from[0], top[0], t), mix(from[1], top[1], t) - span * 0.055 * (1 - (2 * t - 1) ** 2), mix(from[2], top[2], t)];
        near.bars(range(13).map((k) => hang(k / 12)), 0.014, 0.014, DARK);
        const bulbs = split(span, 0.7);
        for (const k of range(bulbs)) {
          const [x, h, z] = hang((k + 0.5) / bulbs);
          near.ball([x, h - 0.07, z], 0.04, GLOW, 0.055, 4);
        }
      }
      last = top;
    }
  }
}
