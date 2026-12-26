import { CatmullRomCurve3, Color, CylinderGeometry, Matrix4, SphereGeometry, TorusGeometry, Vector3 } from 'three';
import { HEAD, NECK, restPose, SHOULDER, type BoneName } from '../../src/modules/bike/rig.ts';
import { F } from './finishes.ts';
import { CUFF_LENGTH } from './hand.ts';
import { Part, type Finish, type Weights } from './part.ts';
import {
  box, cone, cut, ellipsoid, gradient, noise, place, smax, smin, smoothstep, sphere, union, type P3, type Sdf,
} from './sdf.ts';

/**
 * The rider, sculpted sitting on the bike with hands on the grips. Every point
 * then follows the bones in rig.ts, blended across each joint.
 */
const p3 = (p: Vector3): P3 => [p.x, p.y, p.z];
const SIDES = [-1, 1] as const;
const POSE = { [-1]: restPose(-1), [1]: restPose(1) } as Record<-1 | 1, ReturnType<typeof restPose>>;
const RIGHT = POSE[1];
/** Works on the right half and mirrors it. */
const both = (s: Sdf): Sdf => (x, y, z) => s(Math.abs(x), y, z);

const unit = (a: Vector3, b: Vector3): Vector3 => b.clone().sub(a).normalize();
const along = (a: Vector3, b: Vector3, t: number): Vector3 => a.clone().lerp(b, t);
/** Metres past `at` in the direction `d`. */
const past = (at: Vector3, d: Vector3): Sdf => (x, y, z) => (x - at.x) * d.x + (y - at.y) * d.y + (z - at.z) * d.z;

const thighDir = unit(RIGHT.hip, RIGHT.knee);
const shinDir = unit(RIGHT.knee, RIGHT.ankle);
const upperDir = unit(RIGHT.shoulder, RIGHT.elbow);
const foreDir = unit(RIGHT.elbow, RIGHT.wrist);

const chestAxes = (() => {
  const up = new Vector3(0, 1.4 - 1.16, -0.42 + 0.235).normalize();
  const front = new Vector3(0, up.z, -up.y);
  return [[1, 0, 0], p3(up), p3(front)] as [P3, P3, P3];
})();

const torso: Sdf = (() => {
  const pelvis = ellipsoid([0, 0.99, -0.2], [0.155, 0.105, 0.115]);
  const belly = ellipsoid([0, 1.115, -0.235], [0.135, 0.12, 0.1]);
  const ribs = place(ellipsoid([0, 0, 0], [0.15, 0.185, 0.108]), [0, 1.295, -0.345], chestAxes);
  const upper = place(ellipsoid([0, 0, 0], [0.165, 0.09, 0.085]), [0, 1.39, -0.425], chestAxes);
  const seat = both(ellipsoid([0.07, 0.965, -0.135], [0.092, 0.095, 0.092]));
  const blade = both(ellipsoid([0.078, 1.375, -0.335], [0.055, 0.075, 0.03]));
  const cap = both(sphere([SHOULDER.x - 0.004, SHOULDER.y - 0.002, SHOULDER.z], 0.056));
  const trap = both(cone([0.02, NECK.y - 0.005, NECK.z + 0.02], [SHOULDER.x - 0.03, SHOULDER.y + 0.014, SHOULDER.z], 0.045, 0.043));
  return union(0.06, pelvis, belly, ribs, upper, seat, blade, trap, cap);
})();

const neck = cone([0, NECK.y - 0.075, NECK.z + 0.04], [0, HEAD.y - 0.06, HEAD.z + 0.035], 0.063, 0.057);

const thigh: Sdf = (() => {
  const { hip, knee } = RIGHT;
  const main = cone(p3(hip), p3(knee), 0.083, 0.052);
  const front = along(hip, knee, 0.45).add(new Vector3(0.004, 0.012, -0.008));
  return union(0.05, main, sphere(p3(front), 0.074));
})();
const lowerLeg: Sdf = (() => {
  const { knee, ankle } = RIGHT;
  const main = cone(p3(knee), p3(ankle), 0.046, 0.0345);
  // The calf sits behind the bone.
  const back = new Vector3(0, shinDir.z, -shinDir.y).multiplyScalar(-1);
  if (back.z < 0) back.negate();
  const calf = along(knee, ankle, 0.3).addScaledVector(back, 0.02);
  const calfLow = along(knee, ankle, 0.52).addScaledVector(back, 0.013);
  const kneecap = knee.clone().add(new Vector3(0, 0.006, -0.018));
  return union(0.028, main, cone(p3(calf), p3(calfLow), 0.045, 0.034), sphere(p3(kneecap), 0.035));
})();
/** Up and to the side of the forearm, square to it. */
const FORE_TOP = new Vector3(0, 1, 0).addScaledVector(foreDir, -foreDir.y).normalize();
const FORE_SIDE = new Vector3().crossVectors(foreDir, FORE_TOP);
const TENDONS = [-0.45, 0.4].map((turn) => {
  const at = (t: number, out: number) => p3(along(RIGHT.elbow, RIGHT.wrist, t)
    .addScaledVector(FORE_TOP, Math.cos(turn) * out).addScaledVector(FORE_SIDE, Math.sin(turn) * out));
  return cone(at(0.62, 0.0225), at(1, 0.0215), 0.0035, 0.0045);
});
const arm: Sdf = (() => {
  const { shoulder, elbow, wrist } = RIGHT;
  const biceps = along(shoulder, elbow, 0.5).add(new Vector3(0, 0.002, -0.012));
  const meat = along(elbow, wrist, 0.24).add(new Vector3(0.008, 0.004, 0));
  return union(
    0.018,
    cone(p3(shoulder), p3(elbow), 0.05, 0.034),
    sphere(p3(biceps), 0.044),
    cone(p3(elbow), p3(wrist), 0.034, 0.0235),
    cone(p3(meat), p3(along(elbow, wrist, 0.5)), 0.039, 0.032),
    // The long muscle over the top of the forearm, and the softer one beneath.
    cone(p3(along(elbow, wrist, 0.1).add(new Vector3(0.012, 0.014, 0.004))), p3(along(elbow, wrist, 0.55).add(new Vector3(0.004, 0.01, 0))), 0.03, 0.019),
    cone(p3(along(elbow, wrist, 0.16).add(new Vector3(-0.012, -0.008, 0))), p3(along(elbow, wrist, 0.62).add(new Vector3(-0.004, -0.004, 0))), 0.031, 0.02),
    // Two tendons that stand out as the hand grips.
    ...TENDONS,
    // The knob of bone by the wrist.
    sphere(p3(along(elbow, wrist, 0.84).add(new Vector3(0.012, 0.012, 0))), 0.0135),
    sphere(p3(elbow.clone().add(new Vector3(0.003, -0.006, 0.008))), 0.028),
  );
})();

const folds = (x: number, y: number, z: number, size: number): number =>
  noise(x * size, y * size * 0.55, z * size) + 0.5 * noise(x * size * 2.1 + 7, y * size * 1.2, z * size * 2.1);

const neckAxis = new Vector3(0, HEAD.y - 0.06 - NECK.y + 0.03, HEAD.z + 0.035 - NECK.z - 0.015).normalize();
const neckBase = new Vector3(0, NECK.y - 0.03, NECK.z + 0.015);
/** Distance outside the shirt's neck opening. */
const neckline: Sdf = (x, y, z) => {
  const [dy, dz] = [y - neckBase.y, z - neckBase.z];
  const t = dy * neckAxis.y + dz * neckAxis.z;
  const across = dy * -neckAxis.z + dz * neckAxis.y;
  return Math.max(Math.hypot(x, across) - 0.0635 - 0.02 * smoothstep(0.03, 0.08, t), -t - 0.012);
};

/** Cotton T-shirt: loose at the waist, with creases where the body bends. */
const shirt: Sdf = (() => {
  const sleeveEnd = along(RIGHT.shoulder, RIGHT.elbow, 0.66);
  const sleevePast = past(sleeveEnd, upperDir);
  const sleeveCore = cone(p3(along(RIGHT.shoulder, RIGHT.elbow, -0.05)), p3(along(RIGHT.shoulder, RIGHT.elbow, 0.75)), 0.062, 0.061);
  const hem = new Vector3(0, 0.985, -0.19);
  const down = new Vector3(0, -0.98, 0.2);
  const hemPast = past(hem, down);
  return (x, y, z) => {
    const ax = Math.abs(x);
    let body = torso(x, y, z) - 0.009;
    if (body > 0.09 && sleeveCore(ax, y, z) > 0.09) return Math.min(body, sleeveCore(ax, y, z)) - 0.02;
    // Blouses out over the waistband.
    body -= 0.012 * Math.exp(-(((y - 1.055) / 0.055) ** 2));
    const bend = Math.exp(-(((y - 1.13) / 0.075) ** 2));
    body += 0.0036 * bend * (0.35 + 0.65 * noise(x * 14 + 5, y * 5, 2)) * Math.sin(y * 150 + 7 * noise(x * 11, y * 6, 1) + z * 50) * smoothstep(-0.14, -0.3, z + (y - 1.1) * 0.5);
    const sleeve = smax(sleeveCore(ax, y, z), sleevePast(ax, y, z), 0.003);
    let d = smin(body, sleeve, 0.03);
    d += (0.0034 + 0.0022 * smoothstep(1.2, 1.05, y)) * folds(x, y, z, 21);
    // Pulled into slanting creases from the shoulder blades to the waist.
    d += 0.0026 * smoothstep(1.34, 1.22, y) * smoothstep(1.0, 1.08, y) * Math.sin((y * 1.1 + ax * 1.6) * 78 + 5 * noise(x * 7, y * 7, z * 7));
    // Pulled tight from armpit to chest.
    const pit = Math.hypot(ax - 0.135, y - 1.36, z + 0.43);
    d += 0.0035 * Math.exp(-((pit / 0.07) ** 2)) * Math.sin((ax * 0.7 + y) * 210);
    d -= 0.0014 * smoothstep(-0.018, -0.0145, sleevePast(ax, y, z)) * smoothstep(0.1, 0.12, ax);
    const low = hemPast(x, y, z);
    d -= 0.0014 * smoothstep(-0.021, -0.018, low);
    d = smax(d, low, 0.004);
    if (y > NECK.y - 0.12) {
      // Round neckline, square to the neck, with a ribbed band.
      const hole = neckline(x, y, z);
      d = smax(d, -hole, 0.003);
      d -= 0.0018 * smoothstep(0.0165, 0.0145, hole) * smoothstep(0.02, 0, d);
    }
    return d;
  };
})();

const shortsEnd = along(RIGHT.hip, RIGHT.knee, 0.76);
const shortsPast = past(shortsEnd, thighDir);
const shorts: Sdf = (() => {
  const waist = past(new Vector3(0, 1.055, -0.2), new Vector3(0, 0.98, -0.2));
  const leg = cone(p3(RIGHT.hip), p3(along(RIGHT.hip, RIGHT.knee, 0.9)), 0.092, 0.079);
  return (x, y, z) => {
    const ax = Math.abs(x);
    const hips = torso(x, y, z) - 0.007;
    // Each leg stays on its own side, so there is a gap between them.
    const legs = smax(leg(ax, y, z), 0.004 - ax, 0.01);
    let d = smin(hips, legs, 0.035);
    d += 0.0032 * folds(x, y, z, 24);
    const crease = Math.hypot(y - 0.985, z + 0.29);
    // Creases fan out from the hip across the thigh.
    d += 0.0034 * smoothstep(0.03, 0.09, crease) * smoothstep(0.3, 0.12, crease) * Math.sin(Math.atan2(y - 1.0, -0.17 - z) * 17 + 4 * noise(x * 9, y * 9, z * 9));
    d += 0.004 * Math.exp(-((crease / 0.055) ** 2)) * Math.sin((y * 0.7 - z * 0.7) * 260);
    const low = shortsPast(ax, y, z);
    d -= 0.0015 * smoothstep(-0.022, -0.019, low);
    // Side seam.
    d += 0.0012 * Math.exp(-(((y - 0.985 + (z + 0.2) * -0.35) / 0.0016) ** 2)) * smoothstep(0.15, 0.165, ax);
    d = smax(d, low, 0.003);
    return smax(d, waist(x, y, z), 0.004);
  };
})();

const weightAt = (side: -1 | 1): { hip: Sdf; knee: Sdf; ankle: Sdf; shoulder: Sdf; elbow: Sdf } => {
  const { hip, knee, ankle, shoulder, elbow, wrist } = POSE[side];
  const mid = (a: Vector3, b: Vector3, c: Vector3): Vector3 => unit(a, b).add(unit(b, c)).normalize();
  return {
    hip: past(hip, unit(hip, knee)),
    knee: past(knee, mid(hip, knee, ankle)),
    ankle: past(ankle, unit(knee, ankle)),
    shoulder: past(shoulder, unit(shoulder, elbow)),
    elbow: past(elbow, mid(shoulder, elbow, wrist)),
  };
};
const JOINTS = { [-1]: weightAt(-1), [1]: weightAt(1) } as Record<-1 | 1, ReturnType<typeof weightAt>>;

const legWeights: Weights = (x, y, z) => {
  const side = x < 0 ? -1 : 1;
  const s = side < 0 ? 'L' : 'R';
  const j = JOINTS[side];
  // Cloth between the legs belongs to neither.
  const hip = smoothstep(-0.03, 0.11, j.hip(x, y, z)) * smoothstep(0, 0.05, Math.abs(x));
  const knee = smoothstep(-0.045, 0.045, j.knee(x, y, z)) * (hip > 0.9 ? 1 : 0);
  const ankle = smoothstep(-0.012, 0.02, j.ankle(x, y, z)) * knee;
  return {
    torso: 1 - hip,
    [`thigh${s}`]: hip * (1 - knee),
    [`shin${s}`]: knee * (1 - ankle),
    [`foot${s}`]: ankle,
  } as Partial<Record<BoneName, number>>;
};
const UPPER_CORE = cone(p3(RIGHT.shoulder), p3(RIGHT.elbow), 0.04, 0.04);
const FOREARM_CORE = cone(p3(RIGHT.elbow), p3(RIGHT.wrist), 0.04, 0.04);
const armWeights: Weights = (x, y, z) => {
  const side = x < 0 ? -1 : 1;
  const s = side < 0 ? 'L' : 'R';
  const j = JOINTS[side];
  // The wrist reaches back past the shoulder's plane, so ask which half of the arm is nearer first.
  const onForearm = FOREARM_CORE(Math.abs(x), y, z) < UPPER_CORE(Math.abs(x), y, z);
  const shoulder = onForearm ? 1 : smoothstep(-0.025, 0.075, j.shoulder(x, y, z)) * smoothstep(0.1, 0.17, Math.abs(x));
  const elbow = smoothstep(-0.03, 0.03, j.elbow(x, y, z)) * (shoulder > 0.95 ? 1 : 0);
  return { torso: 1 - shoulder, [`upperArm${s}`]: shoulder * (1 - elbow), [`forearm${s}`]: elbow } as Partial<Record<BoneName, number>>;
};

/** Only the sleeves follow the arms. The sides of the shirt lie just as far down, so what counts is how near the arm they are. */
const clothWeights: Weights = (x, y, z) => {
  const side = x < 0 ? -1 : 1;
  const down = smoothstep(-0.025, 0.075, JOINTS[side].shoulder(x, y, z)) * smoothstep(0.1, 0.17, Math.abs(x));
  const shoulder = down * smoothstep(0.075, 0.035, UPPER_CORE(Math.abs(x), y, z));
  return { torso: 1 - shoulder, [side < 0 ? 'upperArmL' : 'upperArmR']: shoulder };
};

/** Shirt and backpack. */
export function buildUpper(): Part {
  const part = new Part(clothWeights);
  const throat: Sdf = (x, y, z) => smax(neck(x, y, z), y - HEAD.y + 0.045, 0.002);
  part.sculpt([{ shape: shirt, paint: F.shirt }], [-0.36, 0.93, -0.72], [0.36, 1.53, -0.02], 0.0042, 19000);
  // Contrast bands on the sleeves, just proud of the shirt.
  const band: Sdf = (x, y, z) => smax(shirt(x, y, z) - 0.0009, Math.max(-0.0185 - sleeveAt(Math.abs(x), y, z), 0.17 - Math.abs(x), sleeveCoreAt(Math.abs(x), y, z) - 0.03), 0.0008);
  part.sculpt([{ shape: band, paint: F.frame }], [-0.36, 1.1, -0.72], [0.36, 1.4, -0.3], 0.0032, 2600);
  part.sculpt([{ shape: throat, paint: F.skin }], [-0.12, 1.36, -0.62], [0.12, 1.63, -0.3], 0.0042, 1800);
  addBackpack(part);
  return part;
}
const sleeveAt = past(along(RIGHT.shoulder, RIGHT.elbow, 0.66), upperDir);
const sleeveCoreAt = cone(p3(RIGHT.shoulder), p3(RIGHT.elbow), 0.062, 0.061);

/** Both arms from inside the sleeves to the gloves, seen in the rider's own view as well. */
export function buildArms(): Part {
  const part = new Part(armWeights);
  const end = past(RIGHT.wrist, foreDir);
  const shape: Sdf = (x, y, z) => {
    const ax = Math.abs(x);
    let d = arm(ax, y, z);
    // A tendon and a vein or two.
    d -= 0.0007 * smoothstep(0.35, 0.8, noise(ax * 70, y * 16, z * 16));
    // Thinner where the glove takes over, so that it never shows through the cuff.
    d += 0.006 * smoothstep(-CUFF_LENGTH - 0.016, -CUFF_LENGTH + 0.006, end(ax, y, z));
    return smax(smax(d, -sleeveAt(ax, y, z) - 0.06, 0.001), end(ax, y, z) - 0.006, 0.001);
  };
  // Paler where the glove usually sits, with no sharp edge.
  const tan = new Color(F.skin.colour);
  const pale = new Color(F.skinPale.colour);
  const shades = Array.from({ length: 12 }, (_, i): Finish => ({ ...F.skin, colour: `#${tan.clone().lerp(pale, i / 11).getHexString()}` }));
  const paint = (x: number, y: number, z: number): Finish => shades[Math.round(11 * smoothstep(-0.075, -0.03, end(Math.abs(x), y, z)))]!;
  part.sculpt([{ shape, paint }], [-0.4, 0.95, -0.82], [0.4, 1.45, -0.35], 0.0031, 18000);
  addWatch(part);
  return part;
}

/** A plain diver's watch on the left wrist, just above the glove. */
function addWatch(part: Part): void {
  const { elbow, wrist } = POSE[-1];
  const middle = along(elbow, wrist, 0.735);
  const d = unit(elbow, wrist);
  const off = past(middle, d);
  const skin: Sdf = (x, y, z) => arm(Math.abs(x), y, z);
  const strap: Sdf = (x, y, z) => smax(Math.abs(skin(x, y, z) - 0.0016) - 0.0014, Math.abs(off(x, y, z)) - 0.0095, 0.0012);
  part.sculpt([{ shape: strap, paint: F.black }], [middle.x - 0.05, middle.y - 0.05, middle.z - 0.05], [middle.x + 0.05, middle.y + 0.05, middle.z + 0.05], 0.0013, 2200);
  // Out through the back of the wrist, square to the arm, and towards the rider.
  const up = new Vector3(0.25, 1, 0.25);
  up.addScaledVector(d, -up.dot(d)).normalize();
  const at = middle.clone();
  while (skin(at.x, at.y, at.z) < 0.002) at.addScaledVector(up, 0.0005);
  const m = new Matrix4().makeBasis(new Vector3().crossVectors(up, d), up, d).setPosition(at);
  const turned = (r: number, low: number, high: number) => new CylinderGeometry(r, r, high - low, 40).translate(0, (low + high) / 2, 0);
  part.solid(turned(0.0168, -0.003, 0.0062), F.steel, m);
  part.solid(new TorusGeometry(0.0152, 0.0019, 8, 40).rotateX(Math.PI / 2).translate(0, 0.0064, 0), F.chrome, m);
  part.solid(turned(0.0146, 0.006, 0.0068), F.watchFace, m);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    part.solid(new CylinderGeometry(0.0009, 0.0009, 0.0004, 8).translate(Math.sin(a) * 0.0114, 0.0071, Math.cos(a) * 0.0114), F.thread, m);
  }
  for (const [turn, length] of [[0.9, 0.0068], [-1.05, 0.0098]] as const) {
    part.solid(new CylinderGeometry(0.0005, 0.0007, length, 6).rotateX(Math.PI / 2).translate(0, 0.0073, length / 2).rotateY(turn), F.thread, m);
  }
}

export function buildLegs(): Part {
  const part = new Part(legWeights);
  const sockTop = past(RIGHT.ankle.clone().addScaledVector(shinDir, -0.085), shinDir);
  const ankleEnd = past(RIGHT.ankle.clone().addScaledVector(shinDir, 0.012), shinDir);
  const leg: Sdf = (x, y, z) => {
    const ax = Math.abs(x);
    return smax(smax(smin(thigh(ax, y, z), lowerLeg(ax, y, z), 0.03), Math.max(sockTop(ax, y, z) - 0.012, -(shortsPast(ax, y, z) + 0.05)), 0.002), ankleEnd(ax, y, z), 0.002);
  };
  const sock: Sdf = (x, y, z) => {
    const ax = Math.abs(x);
    const top = sockTop(ax, y, z);
    const ribs = 0.0005 * Math.sin(Math.atan2(ax - RIGHT.ankle.x, z - RIGHT.ankle.z) * 26);
    const cuff = 0.0012 * smoothstep(0.02, 0.016, top);
    return smax(smax(lowerLeg(ax, y, z) - 0.0035 - ribs - cuff, -top, 0.002), ankleEnd(ax, y, z), 0.002);
  };
  part.sculpt([{ shape: shorts, paint: F.shorts }], [-0.26, 0.6, -0.65], [0.26, 1.09, -0.02], 0.0044, 13000);
  part.sculpt([{ shape: leg, paint: F.skin }], [-0.26, 0.3, -0.75], [0.26, 1, -0.02], 0.0044, 8000);
  part.sculpt([{ shape: sock, paint: F.sock }], [-0.26, 0.3, -0.4], [0.26, 0.62, 0.05], 0.003, 5000);
  const ring: Sdf = (x, y, z) => { const t = sockTop(Math.abs(x), y, z); return smax(sock(x, y, z) - 0.0007, Math.abs(t - 0.0085) - 0.003, 0.0005); };
  part.sculpt([{ shape: ring, paint: F.frame }], [-0.26, 0.3, -0.4], [0.26, 0.62, 0.05], 0.0022, 1400);
  for (const side of SIDES) {
    part.weights = () => ({ [side < 0 ? 'footL' : 'footR']: 1 });
    addShoe(part, side);
  }
  return part;
}

function addShoe(part: Part, side: -1 | 1): void {
  const a = POSE[side].ankle;
  const o: P3 = [a.x, a.y, a.z];
  // Foot frame: origin at the ankle, sole 0.092 below, toes forward.
  const outline = (z: number): number => {
    const t = (0.075 - z) / 0.275;
    return t < 0 || t > 1 ? 0.004 : 0.033 + 0.0125 * smoothstep(0.4, 0.72, t) - 0.004 * smoothstep(0.2, 0.42, t) * smoothstep(0.62, 0.42, t) - 0.022 * smoothstep(0.82, 1.02, t) - 0.008 * smoothstep(0.1, 0, t);
  };
  const flat = (x: number, z: number, extra: number): number => {
    const cz = Math.min(0.075 - 0.03, Math.max(-0.2 + 0.034, z));
    const bias = side * 0.006 * smoothstep(-0.05, -0.16, z);
    return Math.hypot(x - bias, (z - cz) * 1.0) - outline(cz) - extra;
  };
  const toeUp = (z: number): number => 0.012 * smoothstep(-0.12, -0.2, z) ** 2;
  const soleShape: Sdf = (px, py, pz) => {
    const [x, y, z] = [px - o[0], py - o[1], pz - o[2]];
    const mid = -0.081 + toeUp(z);
    const groove = 0.0008 * Math.exp(-(((y - mid - 0.002) / 0.0012) ** 2));
    return smax(flat(x, z, 0.0045) + groove, Math.abs(y - mid) - 0.0125 - 0.004 * smoothstep(-0.02, 0.05, z), 0.004) * 0.9;
  };
  const upper: Sdf = (px, py, pz) => {
    const [x, y, z] = [px - o[0], py - o[1], pz - o[2]];
    const height = 0.018 - 0.052 * smoothstep(-0.005, -0.1, z) - 0.022 * smoothstep(-0.1, -0.2, z) - 0.012 * smoothstep(0.02, 0.05, z);
    const wall = flat(x * (1 + 0.55 * smoothstep(-0.07, 0.01, y)), z, 0.0012);
    const tongue = 0.006 * smoothstep(0.02, 0.012, Math.abs(x)) * smoothstep(-0.11, -0.09, z) * smoothstep(0.0, -0.03, z);
    let d = smax(wall, y - height - tongue + 12 * x * x, 0.03);
    d = smax(d, -0.082 - y, 0.002);
    // Opening for the ankle.
    d = smax(d, -Math.max(Math.hypot(x, (z - 0.012) * 0.72) - 0.034, -0.012 - y), 0.006);
    // Toe cap line.
    d += 0.0008 * Math.exp(-(((z + 0.145 + 6 * x * x) / 0.0012) ** 2));
    return d * 0.85;
  };
  part.sculpt([
    { shape: soleShape, paint: (_x, y) => (Math.abs(y - o[1] + 0.0815) < 0.002 ? F.shoeTrim : F.sole) },
    { shape: upper, paint: (_x, py, pz) => (pz - o[2] > 0.045 && py - o[1] > -0.045 ? F.shoeTrim : F.shoe) },
  ], [o[0] - 0.06, o[1] - 0.105, o[2] - 0.215], [o[0] + 0.06, o[1] + 0.045, o[2] + 0.095], 0.0024, 6500);
  // A slanted stripe on each flank.
  const flash: Sdf = (px, py, pz) => smax(upper(px, py, pz) - 0.0008, Math.max(Math.abs(pz - o[2] + 0.03 + (py - o[1] + 0.05) * 0.5) - 0.006, py - o[1] + 0.028, 0.024 - Math.abs(px - o[0])), 0.0006);
  part.sculpt([{ shape: flash, paint: F.shoeTrim }], [o[0] - 0.06, o[1] - 0.1, o[2] - 0.1], [o[0] + 0.06, o[1], o[2] + 0.05], 0.0016, 700);
  // Laces across the tongue.
  for (let i = 0; i < 5; i++) {
    const z = -0.032 - i * 0.0165;
    const top = 0.0235 - 0.052 * smoothstep(-0.005, -0.1, z) - 0.002;
    part.cable([[-0.021, -0.0075], [-0.01, 0.0005], [0, 0.0018], [0.01, 0.0005], [0.021, -0.0075]].map(([x, dy], k) =>
      new Vector3(o[0] + x!, o[1] + top + dy!, o[2] + z + (k - 2) * 0.0022 * (i % 2 ? 1 : -1))), 0.0021, F.sock, 10, 6);
  }
}

/** Nearest point on the shirt. */
function ontoShirt(p: Vector3): P3 {
  for (let i = 0; i < 12; i++) p.addScaledVector(new Vector3(...gradient(shirt, p.x, p.y, p.z, 0.004)), -shirt(p.x, p.y, p.z));
  return p3(p);
}

/** Roll-top canvas backpack: what the camera behind the bike sees most. */
function addBackpack(part: Part): void {
  const [ax, ay, az] = chestAxes;
  const o: P3 = [0, 1.27, -0.215];
  const at = (s: Sdf): Sdf => place(s, o, [ax, ay, az]);
  const sag = (x: number, y: number, z: number): number => 0.0038 * folds(x + 3, y, z, 17);
  const body: Sdf = (x, y, z) => smax(box([0, -0.01, -0.012], [0.128 - 0.012 * smoothstep(0.02, 0.16, y), 0.168, 0.058], 0.042)(x, y, z) + sag(x, y, z), z - 0.045, 0.01);
  const pocket: Sdf = (x, y, z) => box([0, -0.072, -0.068], [0.098, 0.078, 0.026], 0.022)(x, y, z) + sag(x, y + 1, z) * 0.6;
  const roll: Sdf = (x, y, z) => {
    const r = Math.hypot(y - 0.168, z + 0.012);
    const spiral = 0.0014 * Math.sin(Math.atan2(y - 0.168, z + 0.012) + r * 900);
    return smax(r - 0.031 + spiral + 0.4 * folds(x, y, z, 30) * 0.004, Math.abs(x) - 0.126, 0.006);
  };
  const flapStrap = SIDES.map((side): Sdf => (x, y, z) => smax(Math.abs(Math.min(body(x, y, z), pocket(x, y, z), roll(x, y, z)) - 0.0022) - 0.0016, Math.max(Math.abs(x - side * 0.07) - 0.0115, z + 0.012, -0.03 - y), 0.001));
  const label = box([0, -0.05, -0.0955], [0.03, 0.017, 0.003], 0.002);
  const band = (x: number, y: number, z: number): number => Math.max(Math.abs(y + 0.125) - 0.008, z + 0.05, Math.abs(x) - 0.092);
  part.sculpt([
    { shape: at(body), paint: F.bag },
    { shape: at(pocket), paint: F.bag },
    { shape: at(roll), paint: F.bag },
  ], [-0.15, 1.07, -0.38], [0.15, 1.5, -0.02], 0.0032, 9000);
  part.sculpt(flapStrap.map((s) => ({ shape: at(s), paint: F.espresso as Finish })), [-0.15, 1.07, -0.38], [0.15, 1.5, -0.02], 0.0026, 3000);
  part.sculpt([{ shape: at(label), paint: F.tan }], [-0.06, 1.15, -0.2], [0.06, 1.35, -0.02], 0.0018, 300);
  part.sculpt([{ shape: at((x, y, z) => smax(pocket(x, y, z) - 0.0012, band(x, y, z), 0.0006)), paint: F.reflector }], [-0.12, 1.05, -0.35], [0.12, 1.3, -0.02], 0.002, 900);

  // Shoulder straps, lying on the shirt and round under the arms.
  const line = (side: number): P3[] => [
    [side * 0.062, 1.4, -0.29], [side * 0.082, 1.472, -0.37], [side * 0.092, 1.475, -0.455], [side * 0.098, 1.41, -0.53],
    [side * 0.112, 1.31, -0.49], [side * 0.145, 1.2, -0.38], [side * 0.142, 1.13, -0.25],
  ];
  const strap = (side: number): Sdf => {
    const points = new CatmullRomCurve3(line(side).map((p) => new Vector3(...p))).getPoints(26).map(ontoShirt);
    const spine = points.slice(1).map((b, i) => cone(points[i]!, b, 0.021, 0.021));
    return (x, y, z) => {
      let d = Infinity;
      for (const s of spine) d = Math.min(d, s(x, y, z));
      if (d > 0.05) return d;
      return smax(Math.abs(shirt(x, y, z) - 0.0035) - 0.0045, Math.max(d, 0.018 - neckline(x, y, z)), 0.003);
    };
  };
  part.sculpt([{ shape: strap(-1), paint: F.strap }, { shape: strap(1), paint: F.strap }],
    [-0.2, 1.08, -0.6], [0.2, 1.53, -0.2], 0.0034, 5000);
}

/** Head, helmet, sunglasses and straps, all following one bone. */
export function buildHead(): Part {
  const part = new Part();
  const at = (x: number, y: number, z: number): P3 => [HEAD.x + x, HEAD.y + y, HEAD.z + z];
  const m = new Matrix4().makeTranslation(HEAD.x, HEAD.y, HEAD.z);

  const skull = union(0.04, ellipsoid(at(0, 0.03, 0.008), [0.075, 0.094, 0.095]), ellipsoid(at(0, -0.03, -0.028), [0.058, 0.075, 0.062]));
  const jaw = union(0.03, both(cone(at(0.052, -0.045, 0.012), at(0.02, -0.092, -0.062), 0.02, 0.017)), ellipsoid(at(0, -0.094, -0.069), [0.019, 0.015, 0.014]));
  const brow = both(cone(at(0.012, 0.022, -0.085), at(0.046, 0.02, -0.066), 0.0085, 0.0075));
  const cheek = both(sphere(at(0.041, -0.028, -0.062), 0.0175));
  const nose = union(0.01, cone(at(0, 0.014, -0.09), at(0, -0.027, -0.1145), 0.0072, 0.0092), both(sphere(at(0.0098, -0.0315, -0.102), 0.0072)));
  const eyes = both(sphere(at(0.031, 0.0, -0.098), 0.017));
  const mouth: Sdf = (x, y, z) => ellipsoid(at(0, -0.0635, -0.0905), [0.021, 0.0068, 0.0065])(x, y, z) + 0.0016 * Math.exp(-(((y - HEAD.y + 0.0635 - 3 * x * x) / 0.0012) ** 2));
  const ears = both(cut(ellipsoid(at(0.0765, -0.008, 0.014), [0.0095, 0.031, 0.019]), ellipsoid(at(0.0865, -0.006, 0.01), [0.007, 0.02, 0.011]), 0.004));
  const stem = cone(at(0, -0.12, 0.045), at(0, -0.05, 0.026), 0.053, 0.05);
  const face: Sdf = (x, y, z) => {
    let d = smin(skull(x, y, z), jaw(x, y, z), 0.03);
    d = smin(d, cheek(x, y, z), 0.025);
    d = smin(d, brow(x, y, z), 0.014);
    d = smax(d, -eyes(x, y, z), 0.014);
    d = smin(d, nose(x, y, z), 0.011);
    d = smin(d, mouth(x, y, z), 0.006);
    d = smin(d, ears(x, y, z), 0.006);
    return smin(d, stem(x, y, z), 0.022);
  };
  const hair: Sdf = (x, y, z) => {
    const [dy, dz] = [y - HEAD.y, z - HEAD.z];
    // Down to the nape, and in front of the ears.
    const line = Math.min(dy + 0.052 - 0.4 * Math.max(0, 0.04 - dz) - (Math.abs(x) > 0.055 && dz < 0.035 ? 0.045 : 0), dz + 0.028 - 0.6 * (dy - 0.03));
    return smax(face(x, y, z) - 0.0058 - 0.0016 * noise(x * 260, y * 90, z * 260), -line, 0.004);
  };
  part.sculpt([{ shape: face, paint: (x, y, z) => (mouth(x, y, z) < 0.0008 && z < HEAD.z - 0.08 ? F.lips : F.skin) }],
    at(-0.1, -0.16, -0.13), at(0.1, 0.05, 0.12), 0.0026, 9000);
  part.sculpt([{ shape: hair, paint: F.hair }], at(-0.1, -0.12, -0.13), at(0.1, 0.14, 0.12), 0.0028, 5000);

  addHelmet(part, at);

  // Sunglasses: one wrapped lens, with arms back to the ears.
  const lens: Sdf = (x, y, z) => {
    const [px, py, pz] = [x - HEAD.x, y - HEAD.y, z - HEAD.z];
    const shell = Math.abs(Math.hypot(px, pz * 0.8 + 0.006) - 0.0835) - 0.0013;
    const bridge = 0.012 * Math.exp(-((px / 0.011) ** 2));
    const high = 0.017 - 1.6 * px * px;
    return smax(shell, Math.max(py - 0.004 - high * 0.9, -py - 0.0225 + bridge + 3 * px * px, pz + 0.052), 0.003);
  };
  part.sculpt([{ shape: lens, paint: (_x, y) => (y > HEAD.y + 0.0165 ? F.black : F.lens) }], at(-0.09, -0.04, -0.12), at(0.09, 0.04, -0.03), 0.0016, 3200);
  for (const side of SIDES) {
    part.cable([[0.074, 0.008, -0.05], [0.0815, 0.007, -0.02], [0.0815, 0.003, 0.012], [0.079, -0.012, 0.03]].map(([x, y, z]) => new Vector3(...at(side * x!, y!, z!))), 0.0021, F.black, 14, 8);
    // Helmet straps meet under each ear and buckle at the chin.
    part.cable([[0.083, 0.045, -0.03], [0.083, -0.01, -0.013], [0.071, -0.052, -0.004]].map(([x, y, z]) => new Vector3(...at(side * x!, y!, z!))), 0.0032, F.black, 14, 6);
    part.cable([[0.08, 0.035, 0.05], [0.0835, -0.012, 0.03], [0.071, -0.052, -0.004]].map(([x, y, z]) => new Vector3(...at(side * x!, y!, z!))), 0.0032, F.black, 14, 6);
    part.cable([[0.071, -0.052, -0.004], [0.05, -0.095, -0.02], [0.02, -0.117, -0.032], [0, -0.12, -0.034]].map(([x, y, z]) => new Vector3(...at(side * x!, y!, z!))), 0.0032, F.black, 16, 6);
    part.solid(new SphereGeometry(0.006, 12, 8).scale(0.6, 1.1, 1), F.black, m.clone().multiply(new Matrix4().makeTranslation(side * 0.072, -0.052, -0.004)));
  }
  part.solid(new TorusGeometry(0.0105, 0.0035, 8, 24), F.black, m.clone().multiply(new Matrix4().makeTranslation(0, 0.012, 0.1165)));
  return part;
}

function addHelmet(part: Part, at: (x: number, y: number, z: number) => P3): void {
  const c = at(0, 0.052, 0.006);
  const outer: Sdf = (x, y, z) => {
    const [px, py, pz] = [x - c[0], y - c[1], z - c[2]];
    const long = pz < 0 ? 0.122 : 0.132;
    const d = ellipsoid([0, 0, 0], [0.099, 0.096, long])(px, py, pz);
    // Lower at the back, with a crisp brim line.
    const rim = -py - 0.018 - 0.028 * smoothstep(0, 0.12, pz) + 0.02 * smoothstep(-0.05, -0.12, pz);
    return smax(d, rim, 0.01);
  };
  const inner: Sdf = (x, y, z) => ellipsoid([0, 0, 0], [0.084, 0.08, 0.106])(x - c[0], y - c[1] + 0.003, z - c[2]);
  // Long air channels, converging towards the back.
  const vents = [[0, 0.0105, -0.082, 0.07], [0.034, 0.0098, -0.07, 0.078], [0.064, 0.0086, -0.045, 0.07]].map(([x, wide, from, to]): Sdf => (px, py, pz) => {
    const [qx, qz] = [Math.abs(px - c[0]) - x! * (1 - 1.6 * Math.max(0, pz - c[2]) * 1.2), pz - c[2]];
    const middle = (from! + to!) / 2;
    const span = (to! - from!) / 2;
    const split = 0.0055 - Math.abs(qz - middle - 0.012);
    return Math.max(Math.hypot(qx, Math.max(0, Math.abs(qz - middle) - span + wide!)) - wide!, split, c[1] + 0.012 - py);
  });
  const shell: Sdf = (x, y, z) => {
    let d = cut(outer, inner, 0.002)(x, y, z);
    for (const v of vents) d = smax(d, -v(x, y, z), 0.006);
    return d * 0.9;
  };
  const stripe = (x: number, z: number): number => Math.abs(Math.abs(x - c[0]) - (0.0175 - 0.02 * Math.max(0, z - c[2]))) - 0.0028;
  const foam: Sdf = (x, y, z) => smax(Math.abs(inner(x, y, z) - 0.001) - 0.003, -(y - c[1] - 0.004 + 0.02 * smoothstep(0, 0.1, z - c[2])), 0.002);
  part.sculpt([{ shape: shell, paint: F.helmet }], at(-0.11, -0.02, -0.13), at(0.11, 0.16, 0.15), 0.0025, 11000);
  const lines: Sdf = (x, y, z) => smax(Math.abs(shell(x, y, z)) - 0.0017, Math.max(stripe(x, z), c[1] + 0.02 - y), 0.0005);
  part.sculpt([{ shape: lines, paint: F.frame }], at(-0.04, 0.05, -0.13), at(0.04, 0.16, 0.15), 0.0017, 2200);
  part.sculpt([{ shape: foam, paint: F.helmetFoam }], at(-0.11, -0.02, -0.13), at(0.11, 0.16, 0.15), 0.0032, 3000);
}
