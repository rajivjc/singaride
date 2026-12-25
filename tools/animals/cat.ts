import { CAT, CAT_EYE, RIGS } from '../../src/modules/animals/rigs.ts';
import { BufferGeometry, Float32BufferAttribute } from 'three';
import { cone, ellipsoid, noise, type P3, type Sdf, smax, smin, smoothstep } from '../bike-model/sdf.ts';
import { blend, both, egg, limb, Model, nearestBones, oneBone, type Skin } from './sculpt.ts';

const rig = RIGS.cat;
const NOSE = '#a8685c';
const FUR: Skin = { colour: '#ffffff', rough: 0.86, texture: 'fur', dyed: true };

/** A short-haired street cat, lean, with the clipped left ear that says it has been neutered. */
export function sculptCat(coarse = false): Model {
  const m = new Model(coarse);
  const { shoulder: s, elbow: e, wrist: w, fingers: f, hip: h, knee: k, hock: o, toes: t } = CAT;
  const p = (v: P3, r: number, dx = 0, dy = 0, dz = 0): [number, number, number, number] => [v[0] + dx, v[1] + dy, v[2] + dz, r];

  const trunk: Sdf = (x, y, z) => {
    let d = egg([0, 0.196, -0.095], [0.05, 0.066, 0.088], 0.06)(x, y, z);
    d = smin(d, egg([0, 0.2, 0.02], [0.05, 0.057, 0.1], 0)(x, y, z), 0.05);
    d = smin(d, egg([0, 0.2, 0.115], [0.05, 0.056, 0.07], -0.15)(x, y, z), 0.05);
    // Loose skin under the belly.
    return smin(d, egg([0, 0.158, 0.075], [0.022, 0.026, 0.07], 0.2)(x, y, z), 0.03);
  };
  const neck = limb([[0, 0.212, -0.14, 0.046], [0, 0.25, -0.19, 0.037], [0, 0.285, -0.225, 0.035]], 0.03);
  const front = both(limb([p(s, 0.034, -0.004, -0.02, 0.005), p(e, 0.0185, -0.002), p(w, 0.0115), p(w, 0.0125, 0, -0.015, -0.004)], 0.02));
  const back = both(limb([p(h, 0.045, -0.002, -0.025, -0.012), p(k, 0.027, -0.006, 0.006, 0.01), p(o, 0.0115), p(t, 0.0115, 0, 0.006, 0.02)], 0.022));
  const paw = (at: P3, long: number): Sdf => {
    const toe = [-0.0105, -0.0037, 0.0037, 0.0105].map((x, i) => egg([at[0] + x, 0.0085, at[2] - 0.002 - (i === 1 || i === 2 ? 0.0055 : 0)], [0.0052, 0.0078, 0.0095], 0.1));
    const pad = egg([at[0], 0.011, at[2] + 0.012], [0.0145, 0.0112, long], 0);
    return both((x, y, z) => {
      let d = pad(x, y, z);
      let toes = Infinity;
      for (const s of toe) toes = Math.min(toes, s(x, y, z));
      d = smin(d, toes, 0.004);
      return smax(d, -y + 0.0005, 0.003);
    });
  };
  const paws: Sdf = (x, y, z) => Math.min(paw(f, 0.016)(x, y, z), paw(t, 0.02)(x, y, z));
  // Many street cats here have a short or kinked tail. This one has a kink near the tip.
  const tail = limb([[0, 0.222, 0.155, 0.017], [0, 0.227, 0.19, 0.0125], [0, 0.225, 0.235, 0.0112], [0, 0.215, 0.3, 0.0108], [0, 0.205, 0.36, 0.0104], [0.002, 0.199, 0.405, 0.0098], [0.004, 0.2, 0.418, 0.008]], 0.012);

  const H: P3 = [0, 0.3, -0.232];
  const at = (x: number, y: number, z: number): P3 => [H[0] + x, H[1] + y, H[2] + z];
  const skull: Sdf = (x, y, z) => {
    let d = ellipsoid(at(0, 0.002, 0.004), [0.0395, 0.0355, 0.0425])(x, y, z);
    // Cheeks, brow, bridge of the nose, muzzle and chin.
    d = smin(d, both(ellipsoid(at(0.0235, -0.013, -0.012), [0.0185, 0.0185, 0.02]))(x, y, z), 0.014);
    d = smin(d, cone(at(0, 0.008, -0.034), at(0, -0.0065, -0.0525), 0.0115, 0.0068)(x, y, z), 0.014);
    d = smin(d, both(ellipsoid(at(0.0082, -0.0155, -0.0465), [0.0108, 0.0085, 0.0115]))(x, y, z), 0.007);
    d = smin(d, ellipsoid(at(0, -0.0255, -0.0405), [0.0098, 0.0072, 0.0105])(x, y, z), 0.007);
    return d;
  };
  const eyeAt: P3 = at(CAT_EYE.at[0], CAT_EYE.at[1] - H[1], CAT_EYE.at[2] - H[2]);
  // Almond openings, higher at the outer corner.
  const lids = both((x, y, z) => ellipsoid([eyeAt[0] + 0.0012, eyeAt[1] + 0.0002, eyeAt[2] - 0.006], [0.0092, 0.0066, 0.0105])(x, y - (x - eyeAt[0]) * 0.22, z));
  const mouth = both(limb([[0, H[1] - 0.0145, H[2] - 0.0585, 0.0009], [0.0005, H[1] - 0.0195, H[2] - 0.058, 0.0009], [0.009, H[1] - 0.0232, H[2] - 0.0525, 0.001], [0.0165, H[1] - 0.022, H[2] - 0.04, 0.0008]], 0.001));
  const nose: Sdf = (x, y, z) => {
    const [px, py, pz] = [Math.abs(x), y - H[1] + 0.0095, z - H[2] + 0.0582];
    // A small upside-down triangle.
    return smax(Math.hypot(px, py * 1.05, pz * 1.2) - 0.0058, px * 0.75 - py * 0.66 - 0.0028, 0.002);
  };
  const face: Sdf = (x, y, z) => {
    let d = skull(x, y, z);
    d = smax(d, -lids(x, y, z), 0.0035);
    d = smin(d, nose(x, y, z), 0.0018);
    return smax(d, -mouth(x, y, z), 0.0016);
  };
  const all: Sdf = (x, y, z) => {
    let d = smin(trunk(x, y, z), neck(x, y, z), 0.03);
    d = smin(d, back(x, y, z), 0.022);
    d = smin(d, front(x, y, z), 0.022);
    d = smin(d, paws(x, y, z), 0.008);
    d = smin(d, tail(x, y, z), 0.012);
    d = smin(d, face(x, y, z), 0.016);
    // Fur lies in soft clumps.
    return d - 0.0009 * noise(x * 95, y * 95, z * 42);
  };
  m.around = all;
  const skin = (x: number, y: number, z: number): Skin => {
    if (z < -0.27 && nose(x, y, z) < 0.0009) return { colour: NOSE, rough: 0.42 };
    if (z < -0.265 && mouth(x, y, z) < 0.0011) return { colour: '#5a332f', rough: 0.6 };
    if (y < 0.0035 && y > -0.01) return { colour: '#8a5c55', rough: 0.7 };
    return FUR;
  };

  // The head is sculpted finer than the rest, with the join hidden in the neck.
  const cut = (_x: number, y: number, z: number): number => (y - 0.262) * 0.62 - (z + 0.2) * 0.78;
  const bones = nearestBones(rig, (n) => !['jaw', 'eyes', 'earL', 'earR'].includes(n), 0.014);
  const ofHead = (q: P3): [number, number][] => {
    const [, y, z] = q;
    const base = bones(q);
    const share = (name: string, amount: number): [number, number][] => [...base.map(([i, v]): [number, number] => [i, v * (1 - amount)]), [rig.findIndex((b) => b.name === name), base.reduce((n, [, v]) => n + v, 0) * amount]];
    if (y - H[1] < -0.0195 && z < -0.25) return share('jaw', smoothstep(-0.0195, -0.0235, y - H[1]) * smoothstep(-0.248, -0.265, z));
    return base;
  };
  m.sculpt((x, y, z) => smax(all(x, y, z), cut(x, y, z), 0.0006), skin, bones, { min: [-0.09, -0.004, -0.25], max: [0.09, 0.3, 0.43], cell: 0.0036, triangles: 5600, whole: all });
  m.sculpt((x, y, z) => smax(all(x, y, z), -cut(x, y, z) - 0.009, 0.0006), skin, ofHead, { min: [-0.06, 0.225, -0.3], max: [0.06, 0.37, -0.16], cell: 0.0014, triangles: 5000, whole: all, reach: 0.02 });

  // The shader paints the iris.
  for (const side of [-1, 1]) m.eye([side * eyeAt[0], eyeAt[1], eyeAt[2]], CAT_EYE.radius, [side * CAT_EYE.gaze[0], CAT_EYE.gaze[1], CAT_EYE.gaze[2]], () => '#6f7f38', oneBone(rig, 'eyes'), 10);
  for (const side of [-1, 1]) addEar(m, side);
  const head = oneBone(rig, 'head');
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const [a, b] = [i % 3, Math.floor(i / 3)];
      const from = at(side * (0.013 + b * 0.003), -0.013 - a * 0.0032, -0.049 + b * 0.005);
      m.hair(from, [from[0] + side * (0.05 + a * 0.004), from[1] + 0.012 - a * 0.012, from[2] + 0.004 + b * 0.02], 0.008, 0.0007, '#cfcac0', head);
    }
    m.hair(at(side * 0.018, 0.0175, -0.034), at(side * 0.033, 0.045, -0.044), 0.002, 0.0006, '#cfcac0', head);
  }
  return m;
}

/** A thin cupped shell, furred outside and bare inside. The left one has lost its tip. */
function addEar(m: Model, side: number): void {
  const holds = oneBone(rig, side < 0 ? 'earL' : 'earR');
  const [ACROSS, UP, TALL] = [12, 8, 0.047];
  const top = side < 0 ? 0.68 : 1;
  const turn = 0.42;
  const point = (u: number, t: number, inset: number): P3 => {
    const v = t * top;
    const wide = 0.0225 * (1 - v ** 1.7) + 0.0006 - inset;
    const back = (0.013 - inset * 2) * (1 - u * u) * (1 - 0.72 * v) - inset;
    // Turned outwards, leaning out and a little forward.
    const [a, b] = [u * wide * Math.cos(turn) - back * Math.sin(turn) * -1, back * Math.cos(turn) - u * wide * -Math.sin(turn)];
    return [side * (0.0255 + 0.0095 * v + a), 0.3155 + TALL * v - 0.006 * u * u * (1 - v), -0.236 - 0.005 * v + b];
  };
  for (const inner of [false, true]) {
    const position: number[] = [];
    const index: number[] = [];
    for (let j = 0; j <= UP; j++) for (let i = 0; i <= ACROSS; i++) position.push(...point((i / ACROSS) * 2 - 1, j / UP, inner ? 0.0011 : 0));
    const w = ACROSS + 1;
    for (let j = 0; j < UP; j++) {
      for (let i = 0; i < ACROSS; i++) {
        const [a, b, c, d] = [j * w + i, j * w + i + 1, (j + 1) * w + i, (j + 1) * w + i + 1];
        index.push(...(inner === side < 0 ? [a, b, d, a, d, c] : [a, d, b, a, c, d]));
      }
    }
    const g = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(position, 3)).setIndex(index);
    g.computeVertexNormals();
    let i = 0;
    m.solid(g, () => {
      const [u, v] = [((i % w) / ACROSS) * 2 - 1, Math.floor(i / w) / UP];
      i++;
      // Pale tufts at the front edge, and pink skin deeper in.
      if (!inner) return FUR;
      const edge = smoothstep(0.55, 1, Math.abs(u));
      return { colour: blend(blend('#7d5348', '#b98676', smoothstep(0, 0.6, v)), '#c9b8a4', edge * 0.8), rough: 0.85 };
    }, holds);
  }
}
