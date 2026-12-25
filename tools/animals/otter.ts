import { OTTER, RIGS } from '../../src/modules/animals/rigs.ts';
import { cone, ellipsoid, noise, type P3, type Sdf, smax, smin, smoothstep } from '../bike-model/sdf.ts';
import { blend, both, egg, limb, Model, nearestBones, oneBone, type Skin } from './sculpt.ts';

const rig = RIGS.otter;
const BACK = '#3b2d23';
const THROAT = '#7d6a55';
const FOOT = '#4b3a30';

/** A smooth-coated otter, as seen in Marina Bay: sleek, blunt-nosed, with a tail flattened from above. */
export function sculptOtter(coarse = false): Model {
  const m = new Model(coarse);
  const { shoulder: s, elbow: e, wrist: w, fingers: f, hip: h, knee: k, hock: o, toes: t } = OTTER;
  const p = (v: P3, r: number, dx = 0, dy = 0, dz = 0): [number, number, number, number] => [v[0] + dx, v[1] + dy, v[2] + dz, r];

  const trunk: Sdf = (x, y, z) => {
    let d = egg([0, 0.188, -0.155], [0.064, 0.066, 0.12], -0.14)(x, y, z);
    d = smin(d, egg([0, 0.21, 0.01], [0.069, 0.07, 0.15], -0.03)(x, y, z), 0.08);
    d = smin(d, egg([0, 0.196, 0.15], [0.068, 0.072, 0.115], 0.2)(x, y, z), 0.08);
    return smin(d, limb([[0, 0.186, -0.23, 0.055], [0, 0.2, -0.3, 0.05], [0, 0.205, -0.345, 0.048]], 0.04)(x, y, z), 0.05);
  };
  const tail: Sdf = (x, y, z) => {
    // Wider than it is thick.
    const flat = 1 - 0.38 * smoothstep(0.24, 0.42, z);
    const mid = 0.046 + 0.142 * (1 - smoothstep(0.12, 0.78, z)) - 0.006;
    const r = 0.05 - 0.043 * smoothstep(0.18, 0.7, z);
    const d = Math.hypot(x * flat, y - mid) - r * (0.9 + 0.1 * flat);
    return smax(smax(d * 0.9, z - 0.7, 0.015), 0.2 - z, 0.02);
  };
  const front = both(limb([p(s, 0.046, -0.01, -0.01), p(e, 0.029, -0.004), p(w, 0.0205)], 0.03));
  const back = both(limb([p(h, 0.058, -0.01, -0.02, -0.005), p(k, 0.038, -0.004), p(o, 0.021)], 0.03));
  /** A broad foot with five toes and webbing between them. */
  const foot = (from: P3, to: P3, long: number): Sdf => {
    const toes = [-2, -1, 0, 1, 2].map((i) => {
      const reach = long * (1 - 0.055 * i * i);
      const [x, z] = [to[0] + i * 0.0125, to[2] - reach];
      return { knuckle: [to[0] + i * 0.0085, 0.014, to[2] - 0.004] as P3, tip: [x, 0.0075, z] as P3 };
    });
    const bones = toes.map(({ knuckle, tip }) => cone(knuckle, tip, 0.0078, 0.0068));
    const palm = cone([from[0], from[1], from[2]], [to[0], 0.016, to[2]], 0.019, 0.0155);
    return both((x, y, z) => {
      let d = Infinity;
      for (const b of bones) d = smin(d, b(x, y, z), 0.006);
      const across = Math.abs(x - to[0]) / 0.027;
      const web = Math.max(Math.abs(y - 0.0075) - 0.0022, to[2] - long * (0.78 - 0.2 * across * across) - z, z - to[2], (across - 1) * 0.027);
      d = smin(d, web, 0.005);
      return smax(smin(d, palm(x, y, z), 0.016), 0.0004 - y, 0.003);
    });
  };
  const frontFeet = foot(w, f, 0.034);
  const backFeet = foot(o, t, 0.05);

  const H: P3 = [0, 0.207, -0.372];
  const at = (x: number, y: number, z: number): P3 => [H[0] + x, H[1] + y, H[2] + z];
  const skull: Sdf = (x, y, z) => {
    let d = ellipsoid(at(0, 0.003, 0.015), [0.0535, 0.0415, 0.056])(x, y, z);
    d = smin(d, both(ellipsoid(at(0.0215, -0.013, -0.028), [0.026, 0.021, 0.03]))(x, y, z), 0.022);
    d = smin(d, cone(at(0, 0.011, -0.03), at(0, 0.001, -0.061), 0.022, 0.0145)(x, y, z), 0.02);
    // Puffed whisker pads and a small chin.
    d = smin(d, both(ellipsoid(at(0.0135, -0.0125, -0.0545), [0.0178, 0.0135, 0.0185]))(x, y, z), 0.009);
    return smin(d, ellipsoid(at(0, -0.026, -0.044), [0.0168, 0.0098, 0.019])(x, y, z), 0.009);
  };
  const ears = both((x, y, z) => {
    const c = at(0.0475, 0.0185, 0.032);
    const d = ellipsoid(c, [0.0075, 0.0125, 0.0125])(x, y, z);
    return smax(d, -ellipsoid([c[0] + 0.0055, c[1] + 0.001, c[2] - 0.0075], [0.0065, 0.0088, 0.0085])(x, y, z), 0.003);
  });
  const eyeAt = at(0.0262, 0.0135, -0.0345);
  const lids = both(ellipsoid(eyeAt, [0.0078, 0.007, 0.0078]));
  const nose: Sdf = (x, y, z) => {
    const d = ellipsoid(at(0, 0.0015, -0.0725), [0.0128, 0.0095, 0.0068])(x, y, z);
    const nostril = both(ellipsoid(at(0.0066, 0.0005, -0.0785), [0.0036, 0.0026, 0.0034]))(x, y, z);
    return smax(d, -nostril, 0.0015);
  };
  const mouth = both(limb([[0, H[1] - 0.012, H[2] - 0.0745, 0.0011], [0.001, H[1] - 0.02, H[2] - 0.071, 0.0011], [0.016, H[1] - 0.0245, H[2] - 0.061, 0.0012], [0.03, H[1] - 0.0225, H[2] - 0.036, 0.001]], 0.001));
  const all: Sdf = (x, y, z) => {
    let d = trunk(x, y, z);
    d = smin(d, tail(x, y, z), 0.05);
    d = smin(d, back(x, y, z), 0.035);
    d = smin(d, front(x, y, z), 0.035);
    d = smin(d, Math.min(frontFeet(x, y, z), backFeet(x, y, z)), 0.012);
    let head = smax(skull(x, y, z), -lids(x, y, z), 0.003);
    head = smin(smin(head, ears(x, y, z), 0.005), nose(x, y, z), 0.002);
    head = smax(head, -mouth(x, y, z), 0.0018);
    d = smin(d, head, 0.028);
    // Wet fur sticks together in points that run backwards.
    return d - 0.0013 * noise(x * 80, y * 80, z * 26) - 0.0006 * noise(x * 210, y * 210, z * 60);
  };
  m.around = all;
  const skin = (x: number, y: number, z: number): Skin => {
    if (z < -0.42 && nose(x, y, z) < 0.0008) return { colour: '#1b1614', rough: 0.34 };
    if (z < -0.4 && mouth(x, y, z) < 0.0012) return { colour: '#3a2320', rough: 0.5 };
    if (y < 0.021 && Math.abs(x) > 0.03) return { colour: FOOT, rough: 0.55 };
    if (z < -0.38 && y > 0.21 && lids(x, y, z) < 0.0012) return { colour: '#16100c', rough: 0.4 };
    // Pale from the lip down the throat, fading out over the chest and belly.
    const line = z < -0.3 ? 0.197 + 0.02 * smoothstep(-0.38, -0.43, z) - 0.006 : 0.172 - 0.03 * smoothstep(-0.3, -0.1, z) - 0.01 * smoothstep(0, 0.2, z);
    const pale = smoothstep(line + 0.018, line - 0.02, y + 0.008 * noise(x * 40, y * 40, z * 18)) * (1 - 0.75 * smoothstep(-0.27, -0.12, z)) * (z > 0.3 ? 0.4 : 1);
    return { colour: blend(BACK, THROAT, pale), rough: 0.55, texture: 'fur' };
  };
  const cut = (_x: number, y: number, z: number): number => (y - 0.19) * 0.35 - (z + 0.3) * 0.94;
  const bones = nearestBones(rig, (n) => !['jaw', 'eyes', 'earL', 'earR'].includes(n), 0.03);
  const jaw = rig.findIndex((b) => b.name === 'jaw');
  const ofHead = (q: P3): [number, number][] => {
    const base = bones(q);
    const open = smoothstep(-0.0215, -0.027, q[1] - H[1]) * smoothstep(-0.385, -0.41, q[2]);
    return open ? [...base.map(([i, v]): [number, number] => [i, v * (1 - open)]), [jaw, open * base.reduce((n, [, v]) => n + v, 0)]] : base;
  };
  m.sculpt((x, y, z) => smax(all(x, y, z), cut(x, y, z), 0.0008), skin, bones, { min: [-0.13, -0.004, -0.36], max: [0.13, 0.31, 0.72], cell: 0.0052, triangles: 5200, whole: all, reach: 0.06 });
  m.sculpt((x, y, z) => smax(all(x, y, z), -cut(x, y, z) - 0.013, 0.0008), skin, ofHead, { min: [-0.075, 0.12, -0.46], max: [0.075, 0.27, -0.27], cell: 0.0024, triangles: 4200, whole: all, reach: 0.03 });
  for (const side of [-1, 1]) {
    m.eye([side * eyeAt[0], eyeAt[1], eyeAt[2] + 0.0006], 0.007, [side * 0.75, 0.25, -1], (a) => (a < 0.7 ? '#050404' : blend('#2a1a10', '#0c0806', smoothstep(0.7, 1.1, a))), oneBone(rig, 'eyes'), 10);
  }
  const head = oneBone(rig, 'head');
  for (const side of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      const [a, b] = [i % 3, Math.floor(i / 3)];
      const from = at(side * (0.02 + b * 0.0035), -0.008 - a * 0.0045, -0.062 + b * 0.007);
      m.hair(from, [from[0] + side * (0.036 + b * 0.006), from[1] - 0.004 - a * 0.008, from[2] - 0.006 + b * 0.014], 0.012, 0.0011, '#b9ab94', head);
    }
  }
  return m;
}
