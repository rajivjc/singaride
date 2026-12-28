/**
 * The covered walk from HarbourFront over the water to Sentosa, with its rounded roof and petal-shaped rests,
 * and the open sheds of the bus interchange and the food centre at its landward end. The walk
 * follows photos of the deck. The sheds are guessed from their outlines and from others like them.
 */
import type { Site } from '../generic.ts';
import type { P, Ring } from '../shape.ts';
import { centroid, contains, inset, orient, strip, tidy } from '../shape.ts';
import type { V3 } from '../mesh.ts';
import { around, belt, lowest, sides } from './downtown-kit.ts';
import { BRONZE, DEEP, GREEN, bush } from './sentosa-gateway-beds.ts';
import type { Landmark } from './index.ts';
import { LEAVES, STEEL, ball, paint } from './kit.ts';
import { streetBy } from './marina-kit.ts';

const ROOFING = paint('#8d9498', 'metal');
const UNDER = paint('#a3683f', 'metal');
const EDGE = paint('#4a4541', 'metal');
const LEG = paint('#4b4642', 'metal');
const LAMP = paint('#f0e2bf', 'plain', 'lamp');
const CONCRETE = paint('#b5b1a6');

/** Metres of roof in one colour, along the walk. */
const BANDS = [['orange', 2.2], ['dark', 3.3], ['light', 2.2], ['dark', 1.1], ['light', 1.1], ['orange', 1.1], ['dark', 2.2], ['light', 3.3], ['dark', 2.2]] as const;
const SHELL = { orange: paint('#d98a4e', 'metal'), dark: paint('#77716c', 'metal'), light: paint('#a7a8a8', 'metal') };
/** Half the width of the rounded roof. */
const HALF = 2.7;

interface Step { p: P; t: P; s: number }

/** Places along the middle of the rounded roof, which keeps to the road side of the outline. */
function middle(ring: Ring, gap: number): Step[] {
  const edge = ring.slice(ring.findIndex(([x, z]) => z > 453 && x > -2));
  const line = [...edge, ...ring.slice(0, 1)].filter(([x, z]) => z > -106 && x > -2).reverse();
  const steps: Step[] = [];
  let s = 0;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1]!, line[i]!];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const t: P = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    for (; s < l; s += gap) steps.push({ p: [a[0] + t[0] * s - t[1] * HALF, a[1] + t[1] * s + t[0] * HALF], t, s: steps.length * gap });
    s -= l;
  }
  // Soft bends, so that the roof has no kinks where the outline turns.
  return steps.map((q, i) => {
    const near = steps.slice(Math.max(0, i - 4), i + 5);
    const [x, z] = [0, 1].map((k) => near.reduce((sum, r) => sum + r.t[k]!, 0)) as P;
    const l = Math.hypot(x, z);
    const even = steps.slice(i - Math.min(4, i, steps.length - 1 - i), i + Math.min(4, i, steps.length - 1 - i) + 1);
    const p = [0, 1].map((k) => even.reduce((sum, r) => sum + r.p[k]!, 0) / even.length) as P;
    return { ...q, p, t: [x / l, z / l] };
  });
}

/** Where creepers grow over the roof, in metres along it from its north end. */
const GROWN = [[14, 30], [44, 66], [92, 118], [146, 166], [190, 222], [246, 268], [300, 340], [356, 390], [412, 440], [462, 500]] as const;
/** Metres from the trellis to the middle of a pot. */
const POT = 0.4;
/** Height of the eaves over the deck. */
const EAVES = 3.3;

function* trellis(steps: Step[]): Generator<{ step: Step; k: number }> {
  for (const [from, to] of GROWN) {
    let k = 0;
    for (const step of steps) if (step.s >= from && step.s <= to) yield { step, k: k++ };
  }
}

/** The leaves for tools/trees/thickets.ts, in metres of tile 105_105: over the eaves, down the trellis and in the pots. */
export function creepers(outline: Ring): { at: P; out: P; lift: number; scale: number; pot: boolean }[] {
  const found = [];
  for (const { step: { p, t }, k } of trellis(middle(tidy(outline, 0.35), 1.1))) {
    const out: P = [t[1], -t[0]];
    const place = (far: number): P => [p[0] + out[0] * far, p[1] + out[1] * far];
    // A gap here and there lets the roof show.
    if (k % 7 !== 5) found.push({ at: place(HALF - 0.1), out, lift: EAVES - 0.8 + (k % 3) * 0.15, scale: 0.3 + (k % 2) * 0.1, pot: false });
    if (k % 5 === 2) found.push({ at: place(HALF - 0.1), out, lift: 1.4, scale: 0.5, pot: false });
    if (k % 3 === 1) found.push({ at: place(HALF + POT), out, lift: 0.4, scale: 0.3 + (k % 2) * 0.2, pot: true });
  }
  return found;
}

/** A rounded roof in grey and orange on dark posts, with flat rests on the side of the water, and creepers. */
function walk(site: Site): void {
  const { mesh, details, blockers } = site;
  const ring = tidy(site.city.outline('105_105', '88c44bf3'), 0.35);
  const y = lowest(site, ring.filter(([, z]) => z > 0 && z < 250));
  const [low, crown] = [y + EAVES, 1.15];
  const steps = middle(ring, 1.1);
  const beside = ({ p, t }: Step, out: number): P => [p[0] + t[1] * out, p[1] - t[0] * out];

  // The rounded roof: `out` is towards the road.
  const arch = (q: Step, wide: number, up: number): V3[] => Array.from({ length: 6 }, (_, i) => {
    const a = (i / 5) * Math.PI;
    const [x, z] = beside(q, Math.cos(a) * wide);
    return [x, up + Math.sin(a) ** 0.8 * crown, z];
  });
  for (let i = 0, k = 0; i + 1 < steps.length; k++) {
    const [colour, long] = BANDS[k % BANDS.length]!;
    const end = Math.min(steps.length - 1, i + Math.round(long / 1.1));
    mesh.sheet([steps[i]!, steps[end]!].map((q) => arch(q, HALF, low)), SHELL[colour], [4, long / 2]);
    mesh.sheet([steps[end]!, steps[i]!].map((q) => arch(q, HALF - 0.05, low - 0.06)), UNDER, [4, long / 2]);
    i = end;
  }
  // Beams along both eaves, and a pair of posts with a tie between them.
  for (const s of [-1, 1]) mesh.tube(steps.filter((_, i) => i % 5 === 0 || i === steps.length - 1).map((q): V3 => { const [x, z] = beside(q, s * (HALF - 0.12)); return [x, low - 0.06, z]; }), 0.09, 5, EDGE);
  for (let i = 1; i < steps.length; i += 4) {
    const q = steps[i]!;
    for (const s of [-1, 1]) {
      const foot = beside(q, s * (HALF - 0.2));
      if (streetBy(site, foot, -0.6)) continue;
      mesh.turned(...foot, [[0.12, y - 0.2], [0.12, low - 0.02]], 7, LEG);
      blockers.circles.push([...foot, 0.18, y - 0.5, low]);
    }
    details.box(...q.p, q.t[1], -q.t[0], HALF * 2 - 0.3, 0.07, low - 0.14, low - 0.05, EDGE, EDGE, true);
    if (i % 8 === 1) details.turned(...q.p, [[0.17, low - 0.2], [0.17, low - 0.14]], 9, LAMP);
  }

  // The rests: flat roofs between the outline on the water side and the rounded roof.
  for (const [from, to] of [[151.1, 201], [315.6, 452.8]] as const) {
    const a = ring.findIndex(([x, z]) => z >= from - 0.3 && x < 27.5);
    let b = a;
    while (ring[b]![1] < to - 0.3) b++;
    const inner = steps.map((q) => beside(q, 0.3 - HALF)).filter(([, z]) => z > ring[a]![1] && z < ring[b]![1]).filter((_, i) => i % 5 === 0);
    const rest = orient([...ring.slice(a, b + 1), ...inner.reverse()]);
    mesh.walls(rest, low - 0.05, low + 0.25, EDGE);
    mesh.floor(rest, low + 0.25, ROOFING);
    mesh.floor(rest, low - 0.05, UNDER, [], true);
    for (const { at: [x, z], side: { n } } of around(inset(rest, 0.7), 6)) {
      const foot: P = [x - n[0] * 0.4, z - n[1] * 0.4];
      if (!contains(rest, ...foot) || streetBy(site, foot, -0.6) || steps.some(({ p }) => Math.hypot(p[0] - foot[0], p[1] - foot[1]) < HALF + 1)) continue;
      mesh.turned(...foot, [[0.12, y - 0.2], [0.12, low]], 7, LEG);
      blockers.circles.push([...foot, 0.18, y - 0.5, low]);
    }
  }

  // A trellis along the road side for some stretches, with pots at its foot. The leaves are plants: see creepers().
  for (const { step: q, k } of trellis(steps)) {
    const [x, z] = beside(q, HALF + 0.05);
    if (streetBy(site, [x, z], 0.5)) continue;
    details.box(x, z, ...q.t, 0.035, 0.035, y + 0.1, low, EDGE);
    for (const h of [0.9, 1.7, 2.5]) details.box(x, z, ...q.t, 1.12, 0.03, y + h, y + h + 0.03, EDGE);
    const pot = beside(q, HALF + POT);
    if (k % 3 === 1 && !streetBy(site, pot, 0.7)) mesh.box(...pot, ...q.t, 0.95, 0.42, y - 0.05, y + 0.5, LEG);
  }
  // Beds between the covered walk and the paved walk by the road: low leaves, clipped hedges and flowers in turn.
  for (let from = 6, k = 0; from < steps.at(-1)!.s - 12; k++) {
    const long = [9, 7, 12, 8][k % 4]!;
    const part = steps.filter((q) => q.s >= from && q.s < from + long);
    const [leaves, high] = ([[GREEN, 0.5], [BRONZE, 0.35], [DEEP, 0.95], [GREEN, 0.4]] as const)[k % 4]!;
    const q = part[Math.floor(part.length / 2)]!;
    const free = (out: number): boolean => part.every((r) => {
      const [x, z] = beside(r, out);
      return !streetBy(site, [x, z], 0.35) && !site.city.isWater(x - site.dx, z - site.dz);
    });
    if (free(HALF + 1.7) && free(HALF + 3.4)) bush(site, ...beside(q, HALF + 2.4), y, q.t, long, 1.4, high, 5, leaves);
    from += long + 3;
  }
  // Curved timber benches and planting in the petals.
  for (const [x, z, turn] of [[14, 149.5, 0.5], [9.6, 175, Math.PI / 2], [13.5, 199, -0.6]] as const) {
    const arc = Array.from({ length: 9 }, (_, i): V3 => { const a = turn + (i / 8 - 0.5) * 1.8; return [x + Math.cos(a) * 2.6 - 1.4, y + 0.42, z + Math.sin(a) * 2.6]; });
    mesh.tube(arc, 0.24, 6, UNDER);
    blockers.circles.push([arc[4]![0], arc[4]![2], 0.5, y - 0.5, y + 0.6]);
  }
  // Troughs of shrubs between the shelter and the open deck.
  for (let z = -80; z < 300; z += 16) {
    const x = 17.2 - Math.max(0, z - 200) * 0.09;
    const p: P = [x, z];
    if (contains(ring, ...p) || streetBy(site, p, 1.2)) continue;
    const g = y;
    mesh.box(x, z, 0, 1, 5.5, 1.1, g - 0.1, g + 0.55, CONCRETE);
    for (const k of [-1.8, 0, 1.8]) ball(details, [x, g + 0.95, z + k], [0.62, 0.55, 1.05], LEAVES, z + k, 7);
  }
}

/** The long roof of the interchange, without the office at its west end, which is in seah-im-road.ts. */
const INTERCHANGE: Ring = [[126, 233.2], [16.5, 151.8], [10.6, 159.6], [19.5, 170.9], [71.4, 210.1], [117.6, 244.4], [121.3, 239.3]];

/** Pitched roofs over an open floor, cut to the outline. The ridge runs along the longest side. */
function shed(site: Site, tile: string, id: string, eaves: number, rise: number, roofs: number, stalls: boolean, own?: Ring): void {
  const { mesh, details, blockers } = site;
  const ring = own ? orient(own) : tidy(site.city.outline(tile, id), 1);
  const y = lowest(site, ring);
  const long = sides(ring).reduce((a, b) => (b.length > a.length ? b : a));
  const n = long.n;
  const across = ring.map(([x, z]) => x * n[0] + z * n[1]);
  const [from, to] = [Math.min(...across) - 1, Math.max(...across) + 1];
  const step = (to - from) / roofs;
  const wide = inset(ring, -1.2);
  const tiles = paint(stalls ? '#7d878b' : '#9aa19f', 'metal');
  for (let k = 0; k < roofs; k++) {
    const mid = from + (k + 0.5) * step;
    for (const s of [-1, 1]) {
      const part = orient(strip(wide, n[0], n[1], s < 0 ? mid - step / 2 : mid, s < 0 ? mid : mid + step / 2) as Ring);
      if (part.length < 3) continue;
      const level = (x: number, z: number): number => y + eaves + rise * (1 - Math.abs(x * n[0] + z * n[1] - mid) / (step / 2));
      mesh.floor(part, level, tiles);
      mesh.floor(part, (x, z) => level(x, z) - 0.18, paint('#cfcbbf', 'metal'), [], true);
    }
  }
  belt(mesh, inset(ring, -1.1), y + eaves - 0.35, 0.4, 0.15, paint('#d4d1c6'));
  // Rows of columns under every valley.
  const t = long.t;
  const run = ring.map(([x, z]) => x * t[0] + z * t[1]);
  for (let k = 0; k <= roofs; k++) {
    const c = from + 1.4 + (k * (to - from - 2.8)) / roofs;
    for (let u = Math.min(...run) + 2; u < Math.max(...run); u += 8) {
      const p: P = [t[0] * u + n[0] * c, t[1] * u + n[1] * c];
      if (!contains(ring, ...p) || streetBy(site, p, 0.3)) continue;
      mesh.turned(...p, [[0.24, y - 0.2], [0.24, y + eaves + 0.1]], 8, paint('#d8d5ca'));
      blockers.circles.push([...p, 0.27, y - 0.5, y + eaves]);
    }
  }
  if (!stalls) {
    // Queue rails and benches where the buses pull in.
    for (let u = Math.min(...run) + 6; u < Math.max(...run) - 4; u += 8) {
      const p: P = [t[0] * u + n[0] * (from + to) / 2, t[1] * u + n[1] * (from + to) / 2];
      if (!contains(inset(ring, 1.5), ...p) || streetBy(site, p, 1)) continue;
      mesh.box(...p, n[0], n[1], 3, 0.4, y + 0.38, y + 0.46, paint('#5f8f6a', 'metal'), undefined, true);
      mesh.box(...p, n[0], n[1], 2.4, 0.12, y, y + 0.4, STEEL);
      blockers.circles.push([...p, 0.9, y - 0.5, y + 0.6]);
    }
    return;
  }
  // Two back-to-back rows of stalls, with lit fronts, and round tables between.
  const [cx, cz] = centroid(ring);
  const mid = cx * n[0] + cz * n[1];
  const signs = ['#b5402f', '#2f6f63', '#c9912f', '#35557a', '#8b3f5c', '#4d7a3a'];
  for (const off of [-0.18, 0.2]) {
    const c = mid + (to - from) * off;
    for (let u = Math.min(...run) + 5, i = 0; u < Math.max(...run) - 5; u += 3.1, i++) {
      const p: P = [t[0] * u + n[0] * c, t[1] * u + n[1] * c];
      const corners = [-2.4, 2.4].flatMap((a) => [-1.6, 1.6].map((b): P => [p[0] + n[0] * a + t[0] * b, p[1] + n[1] * a + t[1] * b]));
      if (corners.some((q) => !contains(ring, ...q) || streetBy(site, q, 0.4))) continue;
      mesh.box(...p, t[0], t[1], 3.1, 4.4, y, y + 2.7, paint('#cfcabb'), paint('#a9a59a'));
      for (const s of [-1, 1]) {
        const at = (a: number, d: number): P => [p[0] + t[0] * a + n[0] * d * s, p[1] + t[1] * a + n[1] * d * s];
        const [l, r] = s > 0 ? [at(1.4, 2.22), at(-1.4, 2.22)] : [at(-1.4, 2.22), at(1.4, 2.22)];
        const flip = -(r[1] - l[1]) * n[0] * s + (r[0] - l[0]) * n[1] * s > 0;
        const [a, b] = flip ? [l, r] : [r, l];
        mesh.quad([a[0], y + 1.05, a[1]], [b[0], y + 1.05, b[1]], [b[0], y + 2.1, b[1]], [a[0], y + 2.1, a[1]], paint('#e2cf9f', 'foyer', 'timber', i % 5), [0, 0.2, 0.3, 0.7]);
        mesh.sign([a[0], y + 2.15, a[1]], [b[0], y + 2.15, b[1]], [b[0], y + 2.75, b[1]], [a[0], y + 2.75, a[1]], signs[(i * 5 + (s > 0 ? 2 : 0)) % signs.length]!, [0, 1, 2, 4, 5, 6, 8, 9, 10, 11, 12, 13, 14, 15, 30, 31][(i * 7 + (s > 0 ? 3 : 0)) % 16]!);
      }
    }
  }
  for (const off of [-0.36, 0.01, 0.38]) {
    const c = mid + (to - from) * off;
    for (let u = Math.min(...run) + 6; u < Math.max(...run) - 5; u += 3.4) {
      const p: P = [t[0] * u + n[0] * c, t[1] * u + n[1] * c];
      if (!contains(inset(ring, 1.4), ...p) || streetBy(site, p, 1.2)) continue;
      mesh.turned(...p, [[0.09, y], [0.09, y + 0.7], [0.55, y + 0.7], [0.55, y + 0.75], [0, y + 0.75]], 10, paint('#d9d2bd'));
      for (let q = 0; q < 5; q++) { const a = (q / 5) * Math.PI * 2; details.turned(p[0] + Math.cos(a) * 0.95, p[1] + Math.sin(a) * 0.95, [[0.06, y], [0.06, y + 0.42], [0.19, y + 0.42], [0, y + 0.47]], 7, paint(u % 2 > 1 ? '#c05a35' : '#3f7a72')); }
      blockers.circles.push([...p, 0.9, y - 0.5, y + 0.8]);
    }
  }
}

export default {
  models: [
    { name: 'Sentosa Boardwalk', tile: '105_105', build: walk },
    { name: 'HarbourFront bus interchange', tile: '103_108', build: (site) => shed(site, '103_108', 'f518963d', 5.2, 1.6, 1, false, INTERCHANGE) },
    { name: 'Seah Im food centre', tile: '103_108', build: (site) => shed(site, '103_108', 'abbdbe5c', 4.6, 3.2, 2, true) },
  ],
  corrections: {
    '88c44bf3': { hide: true, why: 'A covered walk, modelled by hand in sentosa-boardwalk.ts' },
    f518963d: { hide: true, why: 'An open shed, modelled by hand in sentosa-boardwalk.ts' },
    abbdbe5c: { hide: true, why: 'An open shed, modelled by hand in sentosa-boardwalk.ts' },
  },
} satisfies Landmark;
