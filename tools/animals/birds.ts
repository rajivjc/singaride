import { EGRET, MYNAH, PIGEON, RIGS, type Kind, type TwoLegs } from '../../src/modules/animals/rigs.ts';
import { cone, ellipsoid, noise, type P3, type Sdf, smax, smin, smoothstep, sphere } from '../bike-model/sdf.ts';
import { blend, both, drape, egg, limb, mixed, Model, nearestBones, oneBone, type Holds, type Skin } from './sculpt.ts';

const bodyBones = (n: string): boolean => /^(body|neck\d|head|thigh.)$/.test(n);

/** Scaly legs with three toes in front and one behind, each with a claw. */
function addFeet(m: Model, kind: Kind, b: TwoLegs, r: number, toe: number, colour: string, foot = colour): void {
  const rig = RIGS[kind];
  const [ax, ay, az] = b.ankle;
  const [tx, ty, tz] = b.toes;
  for (const side of [-1, 1]) {
    const s = side < 0 ? 'L' : 'R';
    const at = (x: number, y: number, z: number): P3 => [side * x, y, z];
    const shank: Sdf = (x, y, z) => {
      const d = smin(cone(at(ax, ay, az), at(tx, ty + r * 0.4, tz), r * 1.02, r * 0.86)(x, y, z), sphere(at(ax, ay, az), r * 1.35)(x, y, z), r);
      // Plates across the front of the leg.
      return d - r * 0.05 * Math.sin((y / r) * 5);
    };
    const upper = cone(at(b.hip[0], b.hip[1], b.hip[2]), at(ax, ay, az), r * 1.4, r * 1.05);
    m.around = shank;
    const lo: P3 = [Math.min(side * ax, side * tx) - r * 4, ty - r, Math.min(az, tz) - r * 5];
    const hi: P3 = [Math.max(side * ax, side * tx) + r * 4, b.hip[1], Math.max(az, tz, b.hip[2]) + r * 5];
    m.sculpt((x, y, z) => smin(shank(x, y, z), upper(x, y, z), r), { colour, rough: 0.5 }, nearestBones(rig, (n) => n === `thigh${s}` || n === `shank${s}` || n === `foot${s}`, r * 2),
      { min: lo, max: hi, cell: Math.max(r * 0.42, 0.0009), triangles: 420, reach: r * 2 });
    const toes: Sdf[] = [];
    const claws: Sdf[] = [];
    for (const [turn, long] of [[-0.5, 0.86], [0, 1], [0.48, 0.88], [Math.PI, 0.72]] as const) {
      const dir = [Math.sin(turn + side * 0.1), -Math.cos(turn + side * 0.1)] as const;
      const q = (t: number, y: number): P3 => at(tx, 0, tz).map((v, i) => (i === 0 ? v + dir[0] * toe * long * t : i === 1 ? y : v + dir[1] * toe * long * t)) as unknown as P3;
      toes.push(limb([[...q(0, r * 1.1), r * 0.9], [...q(0.45, r * 0.95), r * 0.72], [...q(0.85, r * 0.62), r * 0.6]] as [number, number, number, number][], r * 0.5));
      claws.push(limb([[...q(0.88, r * 0.75), r * 0.42], [...q(1.02, r * 0.7), r * 0.32], [...q(1.13, r * 0.15), r * 0.1]] as [number, number, number, number][], r * 0.2));
    }
    const all: Sdf = (x, y, z) => { let d = Infinity; for (const t of toes) d = smin(d, t(x, y, z), r * 0.7); return d; };
    const nails: Sdf = (x, y, z) => { let d = Infinity; for (const t of claws) d = Math.min(d, t(x, y, z)); return d; };
    m.around = (x, y, z) => Math.min(all(x, y, z), nails(x, y, z));
    m.sculpt(m.around, (x, y, z) => (nails(x, y, z) < all(x, y, z) ? { colour: '#1d1915', rough: 0.4 } : { colour: foot, rough: 0.5 }), oneBone(rig, `foot${s}`),
      { min: [side * tx - toe * 1.3, -r, tz - toe * 1.3], max: [side * tx + toe * 1.3, r * 3, tz + toe * 1.3], cell: Math.max(r * 0.42, 0.0009), triangles: 640, reach: r * 2 });
  }
}

type Colour = (feather: number, along: number, across: number) => string;
interface Row {
  /** Where the first and last feather start, and which way each points, on the right-hand side. */
  from: [P3, P3];
  to: [P3, P3];
  count: number;
  width: number;
  /** Metres above the body. */
  height: number;
  colour: Colour;
}

/** A closed wing: rows of real feathers laid over the body like roof tiles. */
function addFold(m: Model, kind: Kind, body: Sdf, rows: Row[], bend = 5): void {
  const rig = RIGS[kind];
  m.around = null;
  for (const side of [-1, 1]) {
    const holds = oneBone(rig, side < 0 ? 'foldL' : 'foldR');
    for (const row of rows) {
      for (let i = 0; i < row.count; i++) {
        const t = row.count > 1 ? i / (row.count - 1) : 0.5;
        const [a, b] = [mixed(row.from[0], row.from[1], t), mixed(row.to[0], row.to[1], t)];
        const path = Array.from({ length: bend }, (_, k) => {
          const s = k / (bend - 1);
          // The tips lift off a little, and each feather rides on the next.
          const [x, y, z] = drape(body, mixed(a, b, s), row.height + i * 0.00012 + 0.0005 * s);
          return [side * Math.abs(x), y, z] as P3;
        });
        const up = (p: P3): readonly number[] => {
          const e = 0.0008;
          return [body(p[0] + e, p[1], p[2]) - body(p[0] - e, p[1], p[2]), body(p[0], p[1] + e, p[2]) - body(p[0], p[1] - e, p[2]), body(p[0], p[1], p[2] + e) - body(p[0], p[1], p[2] - e)];
        };
        m.blade(path, up, row.width, (u, v) => row.colour(i, u, v), holds, { under: false, cup: 0.1 });
      }
    }
  }
}

interface Wing {
  chord: number;
  /** Feathers of the hand and of the arm. */
  primaries: number;
  secondaries: number;
  primary: Colour;
  secondary: Colour;
  covert: string;
  under: string;
  thick: number;
}

/** An open wing, flat and spread, as it is half way through a beat. */
function addWing(m: Model, kind: Kind, b: TwoLegs, wing: Wing): void {
  const rig = RIGS[kind];
  m.around = null;
  const [sx, sy, sz] = b.shoulder;
  const [wx, , wz] = b.wrist;
  const [tx, , tz] = b.tip;
  const { chord } = wing;
  const end = [wx + (tx - wx) * 0.34, wz + (tz - wz) * 0.1] as const;
  for (const side of [-1, 1]) {
    const s = side < 0 ? 'L' : 'R';
    const [arm, hand] = [oneBone(rig, `wing${s}`), oneBone(rig, `hand${s}`)];
    const joint: Holds = (p) => {
      const t = smoothstep(wx * 0.9, wx * 1.08, Math.abs(p[0]));
      return [[rig.findIndex((q) => q.name === `wing${s}`), 1 - t], [rig.findIndex((q) => q.name === `hand${s}`), t]];
    };
    const up = (): readonly number[] => [0, 1, 0];
    const along = 5;
    const add = (root: P3, dir: P3, long: number, width: number, colour: (u: number, v: number) => string, holds: Holds, height: number): void => {
      const path = Array.from({ length: along }, (_, k): P3 => {
        const u = k / (along - 1);
        // Feathers droop and curve back towards the tip.
        return [side * (root[0] + dir[0] * long * u), root[1] + height - 0.05 * long * u * u, root[2] + dir[2] * long * u + 0.05 * long * u * u];
      });
      m.blade(path, up, width, colour, holds, { round: 0.35 });
    };
    for (let i = 0; i < wing.secondaries; i++) {
      const t = i / (wing.secondaries - 1);
      const x = sx * 0.75 + (wx - sx * 0.75) * t;
      add([x, sy, sz + (wz - sz) * t + chord * 0.08], [0.12 * t, 0, 1], chord * (0.86 + 0.06 * Math.sin(t * 3)), ((wx - sx) / (wing.secondaries - 1)) * 1.7, (u, v) => wing.secondary(i, u, v), t > 0.93 ? joint : arm, -i * 0.0002);
    }
    for (let i = 0; i < wing.primaries; i++) {
      const t = i / (wing.primaries - 1);
      // Fans from straight back at the wrist to straight out at the tip.
      const a = 0.16 + 1.22 * t ** 0.85;
      const long = chord * 0.92 + (tx - end[0] - chord * 0.92) * Math.sin(Math.min(1, t * 1.12) * Math.PI * 0.5) - (t > 0.9 ? chord * 0.06 : 0);
      add([wx + (end[0] - wx) * t, sy, wz + (end[1] - wz) * t + chord * 0.06 * (1 - t)], [Math.sin(a), 0, Math.cos(a)], long, chord * (0.235 - 0.05 * t), (u, v) => wing.primary(i, u, v), hand, -0.001 - i * 0.0003);
    }
    // Flesh and small feathers along the front edge.
    const sheet: Sdf = (x, y, z) => {
      const px = side * x;
      const t = Math.min(1, Math.max(0, (px - sx * 0.6) / (end[0] * 1.06 - sx * 0.6)));
      const front = px < wx ? sz + (wz - sz) * ((px - sx) / (wx - sx)) : wz + (end[1] - wz) * ((px - wx) / (end[0] - wx));
      const deep = chord * (0.5 - 0.3 * t * t);
      const v = (z - front) / deep;
      const thick = wing.thick * (1 - 0.6 * t) * Math.sqrt(Math.max(0, v + 0.06)) * (1 - 0.86 * Math.min(1, Math.max(0, v)) ** 0.7);
      return Math.max(Math.abs(y - sy - wing.thick * 0.25) - Math.max(0.0007, thick), (v - 1) * deep, (-0.05 - v) * deep, px - end[0] * 1.06, sx * 0.3 - px) * 0.7;
    };
    m.sculpt(sheet, (_x, y): Skin => ({ colour: y > sy + wing.thick * 0.1 ? wing.covert : wing.under, rough: 0.7, texture: 'down' }), joint, {
      min: [Math.min(side * sx * 0.2, side * end[0] * 1.15), sy - 0.02, Math.min(sz, wz, end[1]) - 0.01],
      max: [Math.max(side * sx * 0.2, side * end[0] * 1.15), sy + 0.03, Math.max(sz, wz, end[1]) + chord * 0.62], cell: Math.max(0.0016, chord * 0.018), triangles: 700,
    });
  }
}

/** Overlapping feathers in a narrow fan. The middle one lies on top. */
function addTail(m: Model, kind: Kind, from: P3, to: P3, count: number, width: number, spread: number, colour: (u: number, v: number, i: number) => string): void {
  m.around = null;
  const holds = oneBone(RIGS[kind], 'tail');
  const slope = Math.atan2(from[1] - to[1], to[2] - from[2]);
  const up = [0, Math.cos(slope), Math.sin(slope)];
  const middle = (count - 1) / 2;
  for (let i = 0; i < count; i++) {
    const t = (i - middle) / middle;
    const drop = Math.abs(i - middle) * 0.0006;
    const long = 1 - 0.06 * t * t;
    const path = Array.from({ length: 5 }, (_, k): P3 => {
      const u = (k / 4) * long;
      return [from[0] + t * (0.25 * width + spread * u), from[1] + (to[1] - from[1]) * u - up[1]! * (drop + 0.0016 * t * t), from[2] + (to[2] - from[2]) * u - up[2]! * drop];
    });
    m.blade(path, () => up, width, (u, v) => colour(u, v, i), holds, { round: 0.22 });
  }
}

/** A Javan myna: grey-black, yellow bill, eye and legs, a small crest, and white under the tail. */
export function sculptMynah(coarse = false): Model {
  const m = new Model(coarse);
  const rig = RIGS.mynah;
  const [DARK, SLATE, BROWN, BILL] = ['#1b1c1e', '#434549', '#2a2623', '#d99a1c'];
  const trunk: Sdf = (x, y, z) => {
    let d = egg([0, 0.116, 0.002], [0.0355, 0.0375, 0.062], 0.62, 0.12)(x, y, z);
    d = smin(d, egg([0, 0.086, 0.05], [0.0165, 0.0135, 0.028], 0.75)(x, y, z), 0.022);
    // Feathered thighs.
    return smin(d, both(limb([[0.017, 0.092, 0.012, 0.0155], [0.019, 0.058, 0.018, 0.0062]], 0.01))(x, y, z), 0.014);
  };
  const H: P3 = [0, 0.187, -0.06];
  const at = (x: number, y: number, z: number): P3 => [H[0] + x, H[1] + y, H[2] + z];
  const neck = limb([[0, 0.138, -0.026, 0.0285], [0, 0.164, -0.045, 0.0215], [0, 0.182, -0.054, 0.0175]], 0.02);
  const skull: Sdf = (x, y, z) => {
    let d = egg(at(0, 0.001, 0.002), [0.0158, 0.0152, 0.0198], 0.1)(x, y, z);
    // The short tuft that stands up over the bill.
    for (const [x0, up, out] of [[0, 0.0175, -0.022], [0.002, 0.0165, -0.0185], [-0.002, 0.017, -0.015], [0, 0.0158, -0.009]] as const) {
      d = smin(d, limb([[...at(x0 * 0.5, 0.0095, out * 0.72), 0.0046], [...at(x0, up, out), 0.0008]], 0.003)(x, y, z), 0.004);
    }
    return d;
  };
  const eyeAt = at(0.0122, 0.0035, -0.0088);
  const lids = both(sphere(eyeAt, 0.0042));
  const upper = limb([[...at(0, -0.0012, -0.0155), 0.0052], [...at(0, -0.0014, -0.025), 0.0039], [...at(0, -0.0032, -0.0345), 0.0022], [...at(0, -0.0056, -0.0405), 0.0007]], 0.002);
  const lower = limb([[...at(0, -0.0052, -0.0145), 0.0042], [...at(0, -0.0058, -0.025), 0.0026], [...at(0, -0.0068, -0.0385), 0.0007]], 0.002);
  // Two halves that part when it calls.
  const half = (s: Sdf): Sdf => (x, y, z) => s(x * 1.18, y, z) / 1.18;
  const plumage: Sdf = (x, y, z) => {
    let d = smin(trunk(x, y, z), neck(x, y, z), 0.022);
    d = smin(d, smax(skull(x, y, z), -lids(x, y, z), 0.0018), 0.011);
    return d - 0.0006 * noise(x * 190, y * 150, z * 110) * smoothstep(0.215, 0.17, y);
  };
  const all = plumage;
  m.around = all;
  const skin = (x: number, y: number, z: number): Skin => {
    if (z < -0.05 && lids(x, y, z) < 0.0009) return { colour: '#0c0b0a', rough: 0.5 };
    const white = smoothstep(0.086, 0.078, y + 0.35 * (z - 0.045)) * smoothstep(0.028, 0.04, z);
    const black = smoothstep(0.155, 0.178, y);
    const belly = smoothstep(0.02, -0.02, z) * smoothstep(0.12, 0.09, y);
    const base = blend(blend(SLATE, DARK, black), '#5a5c60', belly * 0.6);
    return { colour: blend(base, '#c9c6bd', white), rough: 0.62, texture: 'down' };
  };
  const holds = nearestBones(rig, bodyBones, 0.012);
  const cut = (_x: number, y: number, z: number): number => (y - 0.17) * 0.8 - (z + 0.048) * 0.6;
  m.sculpt((x, y, z) => smax(all(x, y, z), cut(x, y, z), 0.0004), skin, holds, { min: [-0.05, 0.048, -0.08], max: [0.05, 0.19, 0.09], cell: 0.0019, triangles: 3000, whole: all, reach: 0.02 });
  m.sculpt((x, y, z) => smax(all(x, y, z), -cut(x, y, z) - 0.005, 0.0004), skin, holds, { min: [-0.034, 0.125, -0.106], max: [0.034, 0.22, -0.02], cell: 0.00085, triangles: 3800, whole: all, reach: 0.01 });
  for (const [shape, bone] of [[upper, 'head'], [lower, 'jaw']] as const) {
    m.sculpt(half(shape), (_x, _y, z) => ({ colour: blend(BILL, '#c9791a', smoothstep(-0.085, -0.07, z) * 0.6), rough: 0.34 }), oneBone(rig, bone),
      { min: [-0.008, 0.172, -0.106], max: [0.008, 0.194, -0.066], cell: 0.0007, triangles: 500, reach: 0.006 });
  }
  for (const side of [-1, 1]) {
    m.eye([side * eyeAt[0], eyeAt[1], eyeAt[2]], 0.0038, [side, 0.08, -0.42], (a) => (a < 0.5 ? '#060606' : a < 1.08 ? blend('#e8c43a', '#f0dc7a', (a - 0.5) * 2) : '#0b0a09'), oneBone(rig, 'eyes'), 16);
  }
  const edge = (c: string, u: number, v: number): string => blend(blend(c, '#6a665f', smoothstep(0.7, 1, Math.abs(v)) * 0.5 + smoothstep(0.85, 1, u) * 0.25), '#0c0b0b', v === 0 ? 0.45 : 0);
  addFold(m, 'mynah', plumage, [
    // The long feathers of the hand, with the white at their roots just showing.
    { from: [[0.034, 0.104, 0.012], [0.035, 0.112, 0.008]], to: [[0.01, 0.066, 0.092], [0.008, 0.078, 0.088]], count: 6, width: 0.0125, height: 0.0008, colour: (_i, u, v) => (u < 0.3 ? '#cbc8bf' : edge('#191716', u, v)) },
    { from: [[0.036, 0.108, -0.002], [0.01, 0.15, 0.012]], to: [[0.018, 0.084, 0.06], [0.003, 0.104, 0.062]], count: 10, width: 0.0145, height: 0.0014, colour: (_i, u, v) => edge(BROWN, u, v) },
    { from: [[0.036, 0.108, -0.014], [0.008, 0.156, -0.002]], to: [[0.034, 0.1, 0.018], [0.006, 0.142, 0.03]], count: 10, width: 0.0125, height: 0.0022, colour: (_i, u, v) => edge('#2a2725', u, v) },
    { from: [[0.034, 0.112, -0.026], [0.01, 0.16, -0.014]], to: [[0.036, 0.106, -0.004], [0.008, 0.153, 0.012]], count: 10, width: 0.0115, height: 0.0028, colour: (_i, u, v) => edge('#2f2e2e', u, v) },
    { from: [[0.029, 0.118, -0.036], [0.013, 0.162, -0.026]], to: [[0.034, 0.112, -0.016], [0.011, 0.158, -0.004]], count: 9, width: 0.0112, height: 0.0032, colour: (_i, u, v) => edge(SLATE, u, v) },
  ]);
  addTail(m, 'mynah', [0, 0.092, 0.046], [0, 0.034, 0.116], 9, 0.0155, 0.0105, (u, v, i) => (u > 0.86 - Math.abs(i - 4) * 0.02 ? '#cfccc3' : edge('#131212', u, v)));
  addWing(m, 'mynah', MYNAH, {
    chord: 0.078, primaries: 9, secondaries: 9, covert: SLATE, under: '#3a3d40', thick: 0.0075,
    primary: (_i, u, v) => (u < 0.42 ? '#d0cdc4' : edge('#181615', u, v)), secondary: (_i, u, v) => edge(BROWN, u, v),
  });
  addFeet(m, 'mynah', MYNAH, 0.0024, 0.02, '#d08f24');
  return m;
}

/** A feral pigeon. Its neck shines green and purple, and its coat decides how dark it is. */
export function sculptPigeon(coarse = false): Model {
  const m = new Model(coarse);
  const rig = RIGS.pigeon;
  const GREY = '#878e97';
  const trunk: Sdf = (x, y, z) => {
    let d = egg([0, 0.126, 0.0], [0.054, 0.053, 0.092], 0.3, 0.16)(x, y, z);
    d = smin(d, egg([0, 0.105, 0.075], [0.026, 0.02, 0.045], 0.28)(x, y, z), 0.035);
    return smin(d, both(limb([[0.026, 0.09, 0.012, 0.021], [0.027, 0.052, 0.024, 0.0095]], 0.012))(x, y, z), 0.018);
  };
  const neck = limb([[0, 0.15, -0.052, 0.041], [0, 0.178, -0.073, 0.0275], [0, 0.203, -0.084, 0.0185], [0, 0.219, -0.09, 0.0155]], 0.03);
  const H: P3 = [0, 0.224, -0.097];
  const at = (x: number, y: number, z: number): P3 => [H[0] + x, H[1] + y, H[2] + z];
  const skull = egg(at(0, 0, 0), [0.0165, 0.0178, 0.0208], 0.05);
  const eyeAt = at(0.0148, 0.0025, -0.0068);
  const lids = both(sphere(eyeAt, 0.0047));
  const bill = limb([[...at(0, -0.0035, -0.0165), 0.0044], [...at(0, -0.0052, -0.0275), 0.0028], [...at(0, -0.0068, -0.036), 0.0024], [...at(0, -0.0092, -0.0405), 0.001]], 0.002);
  const cere = both(ellipsoid(at(0.0022, 0.0004, -0.0215), [0.0034, 0.0028, 0.0058]));
  const plumage: Sdf = (x, y, z) => {
    let d = smin(trunk(x, y, z), neck(x, y, z), 0.032);
    d = smin(d, smax(skull(x, y, z), -lids(x, y, z), 0.0018), 0.012);
    return d - 0.0007 * noise(x * 150, y * 120, z * 90) * smoothstep(0.21, 0.17, y);
  };
  const beak: Sdf = (x, y, z) => Math.min(smax(bill(x, y, z), -(Math.abs(y - H[1] + 0.0058 + 0.09 * (z - H[2] + 0.02) * -1) - 0.0003), 0.0004), cere(x, y, z));
  const all: Sdf = (x, y, z) => Math.min(plumage(x, y, z), beak(x, y, z));
  m.around = all;
  const skin = (x: number, y: number, z: number): Skin => {
    if (beak(x, y, z) < plumage(x, y, z)) return cere(x, y, z) < 0.0004 ? { colour: '#c9c2b8', rough: 0.8 } : { colour: '#2b2829', rough: 0.4 };
    if (z < -0.085 && lids(x, y, z) < 0.0011) return { colour: '#7f746d', rough: 0.6 };
    // Shiny from the chin to the top of the breast.
    const collar = smoothstep(0.215, 0.203, y) * smoothstep(-0.03, -0.055, z + (0.15 - y) * 0.5);
    if (collar > 0.4) return { colour: '#4f5a5c', rough: 0.38, texture: 'sheen', dyed: true };
    const rump = smoothstep(0.035, 0.06, z) * smoothstep(0.105, 0.115, y);
    return { colour: blend(blend(GREY, '#5b626b', smoothstep(0.2, 0.216, y)), '#c2c3c1', rump), rough: 0.68, texture: 'down', dyed: true };
  };
  const holds = nearestBones(rig, bodyBones, 0.016);
  const cut = (_x: number, y: number, z: number): number => (y - 0.2) * 0.8 - (z + 0.085) * 0.6;
  m.sculpt((x, y, z) => smax(all(x, y, z), cut(x, y, z), 0.0005), skin, holds, { min: [-0.07, 0.04, -0.125], max: [0.07, 0.225, 0.135], cell: 0.0029, triangles: 3200, whole: all, reach: 0.028 });
  m.sculpt((x, y, z) => smax(all(x, y, z), -cut(x, y, z) - 0.0075, 0.0005), skin, (p) => (beak(...p) < plumage(...p) ? [[rig.findIndex((b) => b.name === 'head'), 1]] : holds(p)),
    { min: [-0.045, 0.15, -0.145], max: [0.045, 0.25, -0.05], cell: 0.0011, triangles: 2600, whole: all, reach: 0.012 });
  for (const side of [-1, 1]) {
    m.eye([side * eyeAt[0], eyeAt[1], eyeAt[2]], 0.0042, [side, 0.05, -0.32], (a) => (a < 0.45 ? '#050505' : a < 1.05 ? blend('#e08a2a', '#b8431a', (a - 0.45) * 1.7) : '#141010'), oneBone(rig, 'eyes'), 14);
  }
  const edge = (c: string, u: number, v: number): string => blend(blend(c, '#a4a9ae', smoothstep(0.75, 1, Math.abs(v)) * 0.35 + smoothstep(0.88, 1, u) * 0.3), '#33373c', v === 0 ? 0.3 : 0);
  const BAR = '#24262a';
  addFold(m, 'pigeon', plumage, [
    { from: [[0.05, 0.112, 0.012], [0.05, 0.12, 0.01]], to: [[0.016, 0.092, 0.138], [0.012, 0.104, 0.128]], count: 6, width: 0.02, height: 0.0018, colour: (_i, u, v) => edge('#3d4148', u, v) },
    { from: [[0.054, 0.112, 0.004], [0.034, 0.165, 0.014]], to: [[0.034, 0.104, 0.082], [0.008, 0.13, 0.078]], count: 10, width: 0.018, height: 0.003, colour: (_i, u, v) => (u > 0.72 && u < 0.93 ? BAR : edge('#8b929b', u, v)) },
    { from: [[0.054, 0.114, -0.016], [0.034, 0.17, 0.0]], to: [[0.052, 0.11, 0.032], [0.028, 0.153, 0.044]], count: 9, width: 0.0165, height: 0.0044, colour: (_i, u, v) => (u > 0.68 && u < 0.95 ? BAR : edge('#949aa3', u, v)) },
    { from: [[0.05, 0.12, -0.034], [0.03, 0.174, -0.016]], to: [[0.054, 0.113, 0.002], [0.032, 0.166, 0.018]], count: 9, width: 0.0155, height: 0.0054, colour: (_i, u, v) => edge('#959ba4', u, v) },
    { from: [[0.042, 0.128, -0.052], [0.026, 0.176, -0.034]], to: [[0.052, 0.12, -0.02], [0.031, 0.172, -0.004]], count: 8, width: 0.0155, height: 0.006, colour: (_i, u, v) => edge('#8f959e', u, v) },
  ]);
  addTail(m, 'pigeon', [0, 0.106, 0.072], [0, 0.062, 0.196], 11, 0.024, 0.0125, (u, v) => (u > 0.76 && u < 0.95 ? '#202226' : edge('#757c85', u, v)));
  addWing(m, 'pigeon', PIGEON, {
    chord: 0.112, primaries: 10, secondaries: 10, covert: '#939aa3', under: '#c3c5c5', thick: 0.012,
    primary: (_i, u, v) => edge(blend('#6b727b', '#33363c', smoothstep(0.2, 0.8, u)), u, v), secondary: (_i, u, v) => (u > 0.72 ? BAR : edge('#8b929b', u, v)),
  });
  addFeet(m, 'pigeon', PIGEON, 0.0031, 0.028, '#a8443f');
  return m;
}

/** A little egret: white, on black legs with yellow feet. */
export function sculptEgret(coarse = false): Model {
  const m = new Model(coarse);
  const rig = RIGS.egret;
  const [WHITE, SHADE, LEG] = ['#d6d3ca', '#bdb9ae', '#1c1b1a'];
  const trunk: Sdf = (x, y, z) => {
    let d = egg([0, 0.335, 0.005], [0.055, 0.06, 0.125], 0.42, 0.1)(x, y, z);
    d = smin(d, egg([0, 0.285, 0.105], [0.026, 0.021, 0.055], 0.45)(x, y, z), 0.045);
    return smin(d, both(limb([[0.027, 0.3, 0.03, 0.028], [0.028, 0.225, 0.042, 0.0085]], 0.02))(x, y, z), 0.025);
  };
  const neck = limb([[0, 0.365, -0.075, 0.04], [0, 0.392, -0.118, 0.026], [0, 0.425, -0.137, 0.0178], [0, 0.46, -0.122, 0.0148], [0, 0.505, -0.103, 0.0132], [0, 0.54, -0.105, 0.0135]], 0.03);
  const H: P3 = [0, 0.552, -0.122];
  const at = (x: number, y: number, z: number): P3 => [H[0] + x, H[1] + y, H[2] + z];
  const skull = egg(at(0, 0, 0), [0.0148, 0.0152, 0.03], -0.06, -0.15);
  const eyeAt = at(0.0115, 0.0035, -0.0125);
  const lids = both(sphere(eyeAt, 0.0045));
  const bill = limb([[...at(0, -0.001, -0.024), 0.0074], [...at(0, -0.004, -0.055), 0.0044], [...at(0, -0.0085, -0.112), 0.0009]], 0.003);
  const plumage: Sdf = (x, y, z) => {
    let d = smin(trunk(x, y, z), neck(x, y, z), 0.04);
    d = smin(d, smax(skull(x, y, z), -lids(x, y, z), 0.002), 0.012);
    return d - 0.001 * noise(x * 90, y * 80, z * 40) * smoothstep(0.44, 0.38, y);
  };
  const beak: Sdf = (x, y, z) => smax(bill(x * 1.25, y, z) / 1.25, -(Math.abs(y - H[1] + 0.0005 - 0.078 * (z - H[2])) - 0.0004), 0.0005);
  const all: Sdf = (x, y, z) => Math.min(plumage(x, y, z), beak(x, y, z));
  m.around = all;
  const skin = (x: number, y: number, z: number): Skin => {
    if (beak(x, y, z) < plumage(x, y, z)) return { colour: blend('#1a1a1b', '#8f8a4e', smoothstep(H[2] - 0.036, H[2] - 0.024, z)), rough: 0.36 };
    // Bare skin from the eye to the bill.
    if (z < H[2] - 0.011 && Math.abs(x) > 0.004 && Math.abs(y - H[1] - 0.001) < 0.0062) return { colour: '#a8a35a', rough: 0.6 };
    return { colour: WHITE, rough: 0.78, texture: 'down' };
  };
  const holds = nearestBones(rig, bodyBones, 0.016);
  const cut = (_x: number, y: number, z: number): number => (y - 0.5) * 0.98 + (z + 0.105) * 0.1;
  m.sculpt((x, y, z) => smax(all(x, y, z), cut(x, y, z), 0.0008), skin, holds, { min: [-0.075, 0.2, -0.17], max: [0.075, 0.51, 0.19], cell: 0.0038, triangles: 3400, whole: all, reach: 0.04 });
  m.sculpt((x, y, z) => smax(all(x, y, z), -cut(x, y, z) - 0.01, 0.0008), skin, (p) => (beak(...p) < plumage(...p) ? [[rig.findIndex((b) => b.name === 'head'), 1]] : holds(p)),
    { min: [-0.03, 0.49, -0.24], max: [0.03, 0.58, -0.07], cell: 0.0014, triangles: 2200, whole: all, reach: 0.014 });
  for (const side of [-1, 1]) {
    m.eye([side * eyeAt[0], eyeAt[1], eyeAt[2]], 0.004, [side, 0, -0.45], (a) => (a < 0.42 ? '#050505' : a < 1.05 ? '#e3cf4f' : '#1a1a16'), oneBone(rig, 'eyes'), 12);
  }
  const edge = (c: string, u: number, v: number): string => blend(c, SHADE, smoothstep(0.6, 1, Math.abs(v)) * 0.55 + (v === 0 ? 0.3 : 0) + smoothstep(0.9, 1, u) * 0.3);
  const white = (_i: number, u: number, v: number): string => edge(WHITE, u, v);
  addFold(m, 'egret', plumage, [
    { from: [[0.05, 0.315, 0.02], [0.05, 0.33, 0.02]], to: [[0.02, 0.268, 0.17], [0.014, 0.285, 0.162]], count: 5, width: 0.026, height: 0.002, colour: white },
    { from: [[0.054, 0.32, 0.0], [0.034, 0.385, 0.012]], to: [[0.034, 0.282, 0.125], [0.008, 0.318, 0.125]], count: 9, width: 0.024, height: 0.0036, colour: white },
    { from: [[0.054, 0.325, -0.026], [0.032, 0.395, -0.012]], to: [[0.052, 0.31, 0.045], [0.026, 0.368, 0.052]], count: 8, width: 0.023, height: 0.0052, colour: white },
    { from: [[0.05, 0.335, -0.052], [0.028, 0.4, -0.036]], to: [[0.054, 0.322, 0.002], [0.031, 0.39, 0.012]], count: 8, width: 0.022, height: 0.0064, colour: white },
  ]);
  addTail(m, 'egret', [0, 0.292, 0.11], [0, 0.25, 0.2], 7, 0.03, 0.01, (u, v) => edge(WHITE, u, v));
  addWing(m, 'egret', EGRET, { chord: 0.185, primaries: 10, secondaries: 12, covert: WHITE, under: WHITE, thick: 0.014, primary: white, secondary: white });
  // Two thin plumes from the back of the head.
  const head = oneBone(rig, 'head');
  for (const side of [-1, 1]) m.hair(at(side * 0.002, 0.008, 0.025), at(side * 0.008, -0.03, 0.12), 0.012, 0.0022, WHITE, head);
  addFeet(m, 'egret', EGRET, 0.0036, 0.05, LEG, '#c9b03a');
  return m;
}
