/**
 * Clarke Quay: flower-like canopies over round dining decks along the water,
 * tall see-through canopies over the streets behind, and the pavilion upstream
 * of Coleman Bridge.
 */
import { mix, paint, range, split, type P, type V3 } from '../../src/modules/river/pen.ts';
import type { Buildings } from './buildings.ts';
import { facing, table, type Taken } from './dining.ts';
import { chance, type Scene } from './scene.ts';
import { spotOn, type Bank, type Gaps } from './shore.ts';

const WHITE = paint('#cdcdc6');
const STEEL = paint('#90979a', 'metal');
const DECK = paint('#8a6a4c', 'timber', 0.14);
const GLOW = paint('#ffe2b0', 'glow');
const PETALS = ['#4a7488', '#64855a', '#b07f42', '#94526c', '#6d6088', '#4d8480'];

/** A raised round deck, half over the water, under a drooping bell of cloth on a bent stem. */
function lilypad(scene: Scene, [x, z]: P, dir: P, n: number): void {
  const { far, near, river } = scene;
  const land = river.floor(x - (-dir[1]) * 2.5, z - dir[0] * 2.5).height;
  const floor = Math.max(3.12, land) + 0.16;
  const r = 2.75;
  const colour = PETALS[n % PETALS.length]!;
  far.at([x, 0, z], dir, () => {
    // v is towards the water.
    far.turned(0, 0, [[r - 0.35, floor - 0.42], [r, floor - 0.2], [r, floor - 0.02], [r - 0.04, floor]], 28, WHITE);
    far.face(range(28).map((i): V3 => [Math.cos((i / 28) * Math.PI * 2) * (r - 0.04), floor, Math.sin((i / 28) * Math.PI * 2) * (r - 0.04)]), DECK, [0, 0, 0]);
    far.turned(0, 1.2, [[0.45, -0.7], [0.32, 1.6], [1.1, floor - 0.4]], 10, WHITE);
    // The stem rises from the land side and bends over the middle.
    const stem = range(13).map((i): V3 => {
      const t = i / 12;
      return [0, floor + 6.0 * Math.sin(t * Math.PI * 0.56) ** 0.9, -r + 0.3 + (r - 0.3) * (1 - Math.cos(t * Math.PI * 0.5)) ** 1.1];
    });
    far.tube(stem, (t) => 0.15 - 0.07 * t, 8, WHITE);
    const [, top, v] = stem.at(-1)!;
    far.tube([[0, top, v], [0, top - 0.6, v]], 0.05, 6, WHITE);
    // Bell of cloth with a wavy rim, in broad petals.
    const petals = 8;
    const wide = r + 0.75;
    for (const p of range(petals)) {
      const rows = range(7).map((i) => range(5).map((j): V3 => {
        const t = i / 6;
        const a = ((p + j / 4) / petals) * Math.PI * 2;
        const lobe = Math.sin((j / 4) * Math.PI);
        const reach = 0.12 + (wide - 0.12) * t ** 0.75 * (1 + 0.09 * lobe * t);
        const drop = 0.55 + 1.55 * t ** 2.1 + 0.32 * lobe * t ** 3 - 0.18 * lobe * t * (1 - t);
        return [Math.cos(a) * reach, top - drop, v + Math.sin(a) * reach];
      }));
      far.sheet(rows, paint(colour, 'fabric'), [0, top - 6, v]);
      const a = (p / petals) * Math.PI * 2;
      far.tube(range(6).map((i): V3 => {
        const t = i / 5;
        return [Math.cos(a) * (0.12 + (wide - 0.12) * t ** 0.75), top - 0.53 - 1.55 * t ** 2.1, v + Math.sin(a) * (0.12 + (wide - 0.12) * t ** 0.75)];
      }), 0.03, 4, WHITE);
    }
    far.ball([0, top - 0.95, v], 0.2, GLOW, 0.24, 8);
  });
  near.at([x, 0, z], dir, () => {
    // Railing round the water side, from one end of the bank to the other.
    const m = 14;
    const ring = (i: number, y: number): V3 => {
      const a = mix(-0.12, 1.12, i / m) * Math.PI;
      return [Math.cos(a) * (r - 0.1), floor + y, Math.sin(a) * (r - 0.1)];
    };
    for (const i of range(m + 1)) near.bar(ring(i, 0), ring(i, 1.05), 0.035, 0.035, STEEL);
    for (const y of [0.2, 0.4, 0.6, 0.8]) near.bars(range(m + 1).map((i) => ring(i, y)), 0.014, 0.014, STEEL);
    near.bars(range(m + 1).map((i) => ring(i, 1.06)), 0.07, 0.04, paint('#80593a', 'timber', 0.3));
    for (const i of range(28)) near.ball([Math.cos((i / 28) * Math.PI * 2) * (r + 0.02), floor - 0.11, Math.sin((i / 28) * Math.PI * 2) * (r + 0.02)], 0.03, GLOW, 0.03, 4);
  });
  // The step up is drawn, and too high to ride over with chairs behind it.
  const m = 16;
  const rim = (i: number): P => {
    const a = (i / m) * Math.PI * 2;
    return [x + (dir[0] * Math.cos(a) - dir[1] * Math.sin(a)) * r, z + (dir[1] * Math.cos(a) + dir[0] * Math.sin(a)) * r];
  };
  for (const i of range(m)) scene.walls.push([rim(i), rim(i + 1), 2.5, floor + 1.1]);
  for (const k of range(3)) {
    const a = (k / 3) * Math.PI * 2 + 0.55;
    const [u, w] = [Math.cos(a) * 1.42, Math.sin(a) * 1.42];
    table(scene, [x + dir[0] * u - dir[1] * w, z + dir[1] * u + dir[0] * w], floor, facing(dir) + a, n % 2 ? 'quay-round' : 'quay-teak');
  }
}

/** A tall canopy over the street: one column, four arms and a pillow roof with a scalloped edge. */
function angel(scene: Scene, [x, z]: P, dir: P, top: number, r: number, n: number): void {
  const { far, near, river } = scene;
  const floor = river.floor(x, z).height;
  const y = floor + top;
  far.at([x, 0, z], dir, () => {
    far.turned(0, 0, [[0.55, floor], [0.55, floor + 0.5], [0.3, floor + 0.62], [0.24, y - 4.2], [0.34, y - 4]], 12, WHITE);
    for (const k of range(4)) {
      const a = Math.PI / 4 + (k * Math.PI) / 2;
      const c: P = [Math.cos(a), Math.sin(a)];
      far.tube(range(6).map((i): V3 => { const t = i / 5; return [c[0] * r * 0.72 * t, y - 4.1 + 3.7 * Math.sin(t * Math.PI / 2), c[1] * r * 0.72 * t]; }), (t) => 0.14 - 0.07 * t, 6, WHITE);
    }
    const skin = paint(['#c5cfcf', '#c9cbbb', '#bccbd0'][n % 3]!, 'fabric');
    const sectors = 8;
    for (const p of range(sectors)) {
      const rows = range(5).map((i) => range(5).map((j): V3 => {
        const t = i / 4;
        const a = ((p + j / 4) / sectors) * Math.PI * 2;
        const lobe = Math.sin((j / 4) * Math.PI);
        // A rounded square, puffed up between the ribs.
        const square = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) ** 0.55;
        const reach = r * t * square * (1 - 0.06 * lobe * t);
        return [Math.cos(a) * reach, y + 0.5 - 1.1 * t ** 2 + 0.45 * lobe * Math.sin(t * Math.PI), Math.sin(a) * reach];
      }));
      far.sheet(rows, skin, [0, y - 20, 0]);
      const a = (p / sectors) * Math.PI * 2;
      const square = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) ** 0.55;
      far.bars(range(4).map((i): V3 => { const t = i / 3; return [Math.cos(a) * r * t * square, y + 0.42 - 1.1 * t ** 2, Math.sin(a) * r * t * square]; }), 0.1, 0.16, WHITE);
    }
  });
  near.at([x, 0, z], dir, () => {
    near.turned(0, 0, [[0.27, floor + 2.7], [0.36, floor + 2.75], [0.36, floor + 2.95], [0.27, floor + 3]], 12, GLOW);
    near.turned(0, 0, [[1.05, floor], [1.05, floor + 0.42], [0.55, floor + 0.44]], 20, DECK);
  });
  scene.posts.push([x, z, 1.05, floor - 0.3, y]);
}

/** The promenade passes both ends of the pavilion, so its mapped outline is cut back to here. */
const ENDS = [-511, -450] as const;

function pavilion(scene: Scene, outline: P[]): void {
  const { far, near } = scene;
  const ring = outline
    .map(([x, z]): P => [Math.max(ENDS[0], Math.min(ENDS[1], x)), z])
    .filter((p, i, all) => Math.hypot(p[0] - all.at(i - 1)![0], p[1] - all.at(i - 1)![1]) > 0.05);
  const floor = 3.12;
  const slab = paint('#c3bcae', 'plaster');
  far.prism(ring, -0.6, floor + 0.12, paint('#9c9282', 'granite', 0.45), DECK);
  far.prism(ring, floor + 4.3, floor + 4.62, slab, paint('#8d8a80', 'plaster'), true);
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length]!;
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    scene.walls.push([p, q, 2, floor + 4.5]);
    const dir: P = [(q[0] - p[0]) / l, (q[1] - p[1]) / l];
    const n = split(l, 2.4);
    far.at([p[0], floor + 0.12, p[1]], dir, () => {
      for (const y of [0.18, 0.4, 0.62, 0.84]) far.bar([0, y, 0], [l, y, 0], 0.03, 0.03, STEEL);
      far.bar([0, 1.08, 0], [l, 1.08, 0], 0.08, 0.05, STEEL);
      for (const k of range(n)) far.turned((k / n) * l, 0, [[0.09, 0], [0.09, 4.2]], 6, WHITE);
    });
    near.at([p[0], floor + 0.12, p[1]], dir, () => {
      for (const k of range(split(l, 0.6))) near.ball([((k + 0.5) / split(l, 0.6)) * l, 4.1, 0], 0.045, GLOW, 0.05, 4);
    });
  });
  const xs = ring.map((p) => p[0]);
  const zs = ring.map((p) => p[1]);
  const inside = ([x, z]: P): boolean => {
    let odd = false;
    for (let i = 0; i < ring.length; i++) {
      const [a, b] = [ring[i]!, ring[(i + 1) % ring.length]!];
      if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) odd = !odd;
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const t = Math.max(0, Math.min(1, ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / l ** 2));
      if (Math.hypot(a[0] + (b[0] - a[0]) * t - x, a[1] + (b[1] - a[1]) * t - z) < 1.15) return false;
    }
    return odd;
  };
  for (let x = Math.min(...xs); x < Math.max(...xs); x += 2.5) for (let z = Math.min(...zs); z < Math.max(...zs); z += 2.5) {
    if (inside([x, z]) && chance(x, z) < 0.8) table(scene, [x, z], floor + 0.12, Math.PI / 4 + 0.2, chance(Math.floor(x / 14), 1) < 0.5 ? 'quay-blue' : 'quay-teak');
  }
}

/** The five streets under the canopies, from the middle outwards. */
const STREETS: [P, P][] = [
  [[-600, -350], [-600, -350]],
  [[-597, -363], [-558, -452]],
  [[-608, -340], [-637, -273]],
  [[-590, -343], [-536, -321]],
  [[-613, -361], [-663, -381]],
];

export function clarkeQuay(scene: Scene, banks: Bank[], gaps: Gaps, buildings: Buildings, ids: { pavilion: string; kiosk: string }, taken: Taken[]): void {
  const { river } = scene;
  // Round decks wherever there is room between the path and the water.
  let n = 0;
  for (const bank of banks) {
    let last = -99;
    for (let s = 4; s < bank.length - 4; s += 0.5) {
      const { at, dir } = spotOn(bank, s, 0.35);
      const [x, z] = at;
      if (s - last < 8.2 || !(x < -524 && x > -712 && z < -262 && z > -400) || !river.wet(x - dir[1] * 3, z + dir[0] * 3)) continue;
      // Only the north bank, where the land is inside the river's bend.
      if (Math.hypot(x + 600, z + 340) > 118 || buildings.toWall(x, z) < 3.4) continue;
      if (river.toPath(x, z) < 2.85 || river.toTree(x, z) < 3 || taken.some((t) => Math.hypot(t.at[0] - x, t.at[1] - z) < t.radius + 2.8)) continue;
      lilypad(scene, at, dir, n++);
      last = s;
      taken.push({ at, radius: 3.4 });
      gaps.set(bank, [...(gaps.get(bank) ?? []), [s - 2.75, s + 2.75]]);
    }
  }
  let k = 0;
  for (const [a, b] of STREETS) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const count = l < 1 ? 1 : split(l, 13.5);
    const dir: P = l < 1 ? [0.9, 0.44] : [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    for (const i of range(count)) {
      const t = l < 1 ? 0 : (i + 0.6) / count;
      angel(scene, [mix(a[0], b[0], t), mix(a[1], b[1], t)], dir, l < 1 ? 19 : 16.2 + (k % 2) * 1.1, l < 1 ? 10 : 7.6, k);
      k++;
    }
  }
  pavilion(scene, buildings.outline(ids.pavilion));
}
