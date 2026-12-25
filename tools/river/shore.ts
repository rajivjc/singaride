/** The river walls: stone facing, copings, railings, chains, and steps down to the water. */
import { COURSE, WATER } from '../../src/modules/river/course.ts';
import { mix, paint, range, split, type P, type V3 } from '../../src/modules/river/pen.ts';
import { distance, type River } from './ground.ts';
import type { Scene } from './scene.ts';

const STONE = paint('#9c9282', 'granite', 0.45);
const COPING = paint('#b5ac9b', 'granite', 1.4);
const IRON = paint('#262b2a');
const STEEL = paint('#8e9596', 'metal');
const RAIL_TOP = paint('#80593a', 'timber', 0.3);

/** Land is this high along the river, and paving a little higher. */
const TOP = 3.17;
/** The bottom of the steps, where boats come alongside. */
const DOCK = WATER + 0.36;

/** One unbroken stretch of bank. The water is on the right of travel. */
export interface Bank {
  points: P[];
  /** Metres from the start to each point. */
  along: number[];
  length: number;
}

/** Joins the map's short wall pieces into banks. */
export function findBanks(river: River): Bank[] {
  const near = river.shore.filter(([ax, az, bx, bz]) => {
    const m: P = [(ax + bx) / 2, (az + bz) / 2];
    if (m[0] > 236 || m[0] < -905) return false;
    // Nothing in midstream is a bank.
    const off = COURSE.reduce((best, p, i) => (i ? Math.min(best, distance(m, COURSE[i - 1]!, p)) : best), Infinity);
    return off > 13 && off < 62;
  });
  const pieces: [P, P][] = near.flatMap(([ax, az, bx, bz]): [P, P][] => {
    const l = Math.hypot(bx - ax, bz - az);
    if (l < 0.02) return [];
    const [nx, nz] = [-(bz - az) / l, (bx - ax) / l]; // to the right of a to b
    const [mx, mz] = [(ax + bx) / 2, (az + bz) / 2];
    // The map's water is only known to the metre, so look a little further out.
    const right = [0.8, 1.6, 2.4].filter((k) => river.wet(mx + nx * k, mz + nz * k)).length;
    const left = [0.8, 1.6, 2.4].filter((k) => river.wet(mx - nx * k, mz - nz * k)).length;
    if (right === left) return [];
    return right > left ? [[[ax, az], [bx, bz]]] : [[[bx, bz], [ax, az]]];
  });
  const banks: Bank[] = [];
  const left = new Set(pieces);
  const close = (p: P, q: P): boolean => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.35;
  while (left.size) {
    const first = [...left][0]!;
    left.delete(first);
    const points: P[] = [...first];
    for (let grown = true; grown;) {
      grown = false;
      for (const piece of left) {
        if (close(piece[0], points.at(-1)!)) points.push(piece[1]);
        else if (close(piece[1], points[0]!)) points.unshift(piece[0]);
        else continue;
        left.delete(piece);
        grown = true;
      }
    }
    const clean = points.filter((p, i) => i === 0 || Math.hypot(p[0] - points[i - 1]![0], p[1] - points[i - 1]![1]) > 0.12);
    const along = [0];
    for (let i = 1; i < clean.length; i++) along.push(along[i - 1]! + Math.hypot(clean[i]![0] - clean[i - 1]![0], clean[i]![1] - clean[i - 1]![1]));
    if (along.at(-1)! > 1) banks.push({ points: clean, along, length: along.at(-1)! });
  }
  return banks;
}

export interface Spot {
  at: P;
  /** Unit vector along the bank, with the water on its right. */
  dir: P;
}

/** A place on a bank, s metres from its start and `out` metres towards the water. */
export function spotOn(bank: Bank, s: number, out = 0): Spot {
  const k = Math.max(0, Math.min(bank.length, s));
  let i = 0;
  while (i + 2 < bank.along.length && bank.along[i + 1]! < k) i++;
  const [p, q] = [bank.points[i]!, bank.points[i + 1]!];
  const l = bank.along[i + 1]! - bank.along[i]!;
  const dir: P = [(q[0] - p[0]) / l, (q[1] - p[1]) / l];
  const t = (k - bank.along[i]!) / l;
  return { at: [mix(p[0], q[0], t) - dir[1] * out, mix(p[1], q[1], t) + dir[0] * out], dir };
}

/** The bank moved sideways, with proper corners. */
function moved(points: P[], out: number): P[] {
  return points.map((p, i) => {
    const dirs = [[points[i - 1], p], [p, points[i + 1]]].flatMap(([a, b]): P[] => {
      if (!a || !b) return [];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [[-(b[1] - a[1]) / l, (b[0] - a[0]) / l]];
    });
    const n: P = [dirs.reduce((s, d) => s + d[0], 0), dirs.reduce((s, d) => s + d[1], 0)];
    const l = Math.hypot(...n) || 1;
    const [nx, nz] = [n[0] / l, n[1] / l];
    const reach = out / Math.max(0.6, nx * dirs[0]![0] + nz * dirs[0]![1]);
    return [p[0] + nx * reach, p[1] + nz * reach];
  });
}

/** Historic Boat Quay keeps an open edge with bollards and chains. */
const chained = ([x, z]: P): boolean => x > -200 && z > -192 && !(x > -60 && z < 70) && x < 190;

/** Places with steps down to the boats. The nearest bank is used. */
const LANDINGS: P[] = [[-158, -70], [-150, 12], [-100, 100], [10, 156], [110, 146], [-30, -52], [-262, -236], [-430, -288], [-560, -222], [-600, -272], [-745, -300], [-400, -330]];

export interface Landing extends Spot {
  bank: Bank;
  s: number;
}

export function landings(banks: Bank[]): Landing[] {
  return LANDINGS.flatMap((p) => {
    let best: (Landing & { distance: number }) | null = null;
    for (const bank of banks) {
      for (let s = 6; s < bank.length - 8; s += 0.5) {
        const spot = spotOn(bank, s);
        const d = Math.hypot(spot.at[0] - p[0], spot.at[1] - p[1]);
        if (!best || d < best.distance) best = { ...spot, bank, s, distance: d };
      }
    }
    return best && best.distance < 25 ? [best] : [];
  });
}

/** Leaves out the railing where something else, such as a dining deck, takes over. */
export type Gaps = Map<Bank, [number, number][]>;

export function shore(scene: Scene, banks: Bank[], gaps: Gaps): void {
  const { far, near } = scene;
  for (const bank of banks) {
    // Facing stone, just in front of the map's own wall.
    const face = moved(bank.points, 0.05);
    const lip = moved(bank.points, 0.16);
    const back = moved(bank.points, -0.5);
    const up = ([x, z]: P, y: number): V3 => [x, y, z];
    for (let i = 0; i + 1 < face.length; i++) {
      const j = i + 1;
      const land: V3 = [(back[i]![0] + back[j]![0]) / 2, 1.5, (back[i]![1] + back[j]![1]) / 2];
      far.face([up(face[i]!, 0), up(face[j]!, 0), up(face[j]!, TOP - 0.2), up(face[i]!, TOP - 0.2)], STONE, land);
      const inside: V3 = [land[0], TOP - 0.1, land[2]];
      const middle: V3 = [(face[i]![0] + back[i]![0]) / 2, TOP - 0.1, (face[i]![1] + back[i]![1]) / 2];
      far.face([up(lip[i]!, TOP - 0.24), up(lip[j]!, TOP - 0.24), up(lip[j]!, TOP), up(lip[i]!, TOP)], COPING, inside);
      far.face([up(lip[i]!, TOP), up(lip[j]!, TOP), up(back[j]!, TOP), up(back[i]!, TOP)], COPING, [inside[0], 0, inside[2]]);
      far.face([up(lip[i]!, TOP - 0.24), up(lip[j]!, TOP - 0.24), up(face[j]!, TOP - 0.24), up(face[i]!, TOP - 0.24)], COPING, [inside[0], 9, inside[2]]);
      far.face([up(back[i]!, 2.95), up(back[j]!, 2.95), up(back[j]!, TOP), up(back[i]!, TOP)], COPING, middle);
    }
    const cut = gaps.get(bank) ?? [];
    const free = (s: number): boolean => !cut.some(([a, b]) => s > a && s < b);
    // Bollards and chains, or a railing.
    const n = split(bank.length, 2.2);
    const spots = range(n + 1).map((i) => ({ s: (i / n) * bank.length, ...spotOn(bank, Math.min(bank.length - 0.05, Math.max(0.05, (i / n) * bank.length)), -0.16) }));
    for (const [i, spot] of spots.entries()) {
      const next = spots[i + 1];
      const [x, z] = spot.at;
      const old = chained(spot.at);
      if (!free(spot.s) && !(next && free(next.s))) continue;
      if (old) {
        far.turned(x, z, [[0.13, TOP], [0.13, TOP + 0.08], [0.085, TOP + 0.14], [0.075, TOP + 0.66], [0.11, TOP + 0.72], [0.11, TOP + 0.78], [0.05, TOP + 0.86], [0, TOP + 0.87]], 8, IRON);
      } else {
        far.at([x, 0, z], spot.dir, () => far.plate([[-0.03, TOP], [0.03, TOP], [0.03, TOP + 1.08], [-0.03, TOP + 1.08]], -0.05, 0.05, STEEL));
      }
      if (!next || !free((spot.s + next.s) / 2)) continue;
      const [nx, nz] = next.at;
      const between = (t: number, y: number): V3 => [mix(x, nx, t), y, mix(z, nz, t)];
      if (old || chained(next.at)) {
        for (const y of [0.7, 0.38]) {
          const hang = (t: number): V3 => between(t, TOP + y - 0.16 * (1 - (2 * t - 1) ** 2));
          far.bars(range(4).map((k) => hang(k / 3)), 0.025, 0.025, IRON);
          if (y < 0.5) continue;
          for (const k of range(12)) {
            const [a, b] = [hang(k / 12), hang((k + 0.8) / 12)];
            near.bar(a, b, k % 2 ? 0.07 : 0.03, k % 2 ? 0.03 : 0.07, IRON);
          }
        }
      } else {
        far.bar(between(0, TOP + 1.1), between(1, TOP + 1.1), 0.13, 0.05, RAIL_TOP);
        for (const y of [0.14, 0.36, 0.58, 0.8, 0.97]) (y === 0.58 ? far : near).bar(between(0, TOP + y), between(1, TOP + y), 0.018, 0.018, STEEL);
      }
      // Now and then a life-ring on its stand, and iron mooring rings low on the wall.
      const count = Math.round(spot.s / 2.2);
      if (count % 26 === 9) {
        near.at([x, 0, z], spot.dir, () => {
          near.block(0.6, -0.12, 0.07, 0.07, TOP, TOP + 1.5, paint('#a8322a'));
          near.box(0.22, 0.98, TOP + 0.75, TOP + 1.5, -0.2, -0.16, paint('#a8322a'));
          const ring = range(13).map((k): V3 => [0.6 + Math.cos((k / 12) * Math.PI * 2) * 0.26, TOP + 1.13 + Math.sin((k / 12) * Math.PI * 2) * 0.26, -0.24]);
          near.tube(ring, 0.05, 5, paint('#d06a2c'));
        });
      }
      if (count % 5 === 2) {
        const [wx, wz] = spotOn(bank, spot.s, 0.1).at;
        near.at([wx, 0, wz], spot.dir, () => {
          near.tube(range(9).map((k): V3 => [Math.cos((k / 8) * Math.PI * 2) * 0.16, 2.2 + Math.sin((k / 8) * Math.PI * 2) * 0.16, 0.05]), 0.022, 4, IRON);
          near.block(0, 0, 0.12, 0.1, 2.3, 2.42, IRON);
        });
      }
      // Storm drains.
      if (count % 31 === 17) {
        const [wx, wz] = spotOn(bank, spot.s, 0.05).at;
        near.at([wx, 0, wz], spot.dir, () => {
          near.plate(range(14).map((k): P => [Math.cos((k / 14) * Math.PI * 2) * 0.55, 1.85 + Math.sin((k / 14) * Math.PI * 2) * 0.55]), 0.0, 0.05, COPING);
          near.plate(range(14).map((k): P => [Math.cos((k / 14) * Math.PI * 2) * 0.42, 1.85 + Math.sin((k / 14) * Math.PI * 2) * 0.42]), 0.0, 0.06, paint('#0d0f0e', 'rubber'));
        });
      }
    }
  }

  for (const [i, { at, dir }] of landings(banks).entries()) {
    // A boat waits at every other one, lying along the wall.
    if (i % 2 === 0) {
      const [u, v] = [4.2 + 1.8, 4.75];
      scene.moored.push({ at: [at[0] + dir[0] * u - dir[1] * v, WATER, at[1] + dir[1] * u + dir[0] * v], yaw: Math.atan2(-dir[1], dir[0]) });
    }
    const count = 14;
    const drop = (TOP - DOCK - 0.02) / count;
    far.at([at[0], 0, at[1]], dir, () => {
      far.box(-1.5, 0, 0, TOP - 0.02, 0.05, 1.75, STONE, 'bottom');
      for (const i of range(count)) far.box(i * 0.3, (i + 1) * 0.3, 0, TOP - 0.02 - (i + 1) * drop, 0.05, 1.75, i % 2 ? STONE : COPING, 'bottom');
      far.box(count * 0.3, count * 0.3 + 3.2, 0, DOCK, 0.05, 2.3, STONE, 'bottom');
      for (const u of [count * 0.3 + 0.5, count * 0.3 + 2.8]) far.turned(u, 2.05, [[0.11, DOCK], [0.09, DOCK + 0.08], [0.09, DOCK + 0.45], [0.13, DOCK + 0.55], [0, DOCK + 0.6]], 8, IRON);
    });
    near.at([at[0], 0, at[1]], dir, () => {
      const line = (u: number, h: number): V3 => [u, TOP + h - Math.max(0, u / 0.3) * drop, 1.65];
      const end = count * 0.3;
      for (const u of [-1.4, 0, end / 3, (end * 2) / 3, end]) near.bar(line(u, 0), line(u, 0.95), 0.035, 0.035, STEEL);
      for (const h of [0.5, 0.95]) near.bars([line(-1.4, h), line(0, h), line(end, h)], 0.035, 0.035, STEEL);
      near.bars([[-1.45, TOP + 0.95, 0.1], [-1.45, TOP + 0.95, 1.65]], 0.035, 0.035, STEEL);
      // Tyres, for boats to rub against.
      for (const u of [end + 0.9, end + 2.2]) near.tube(range(11).map((k): V3 => [u + Math.cos((k / 10) * Math.PI * 2) * 0.24, WATER + 0.12 + Math.sin((k / 10) * Math.PI * 2) * 0.24, 2.36]), 0.085, 5, paint('#1c1c1b', 'rubber'));
    });
  }
}
