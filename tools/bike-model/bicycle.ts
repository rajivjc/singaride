import {
  BoxGeometry, BufferGeometry, CatmullRomCurve3, CylinderGeometry, ExtrudeGeometry, LatheGeometry, Matrix4, Path, Shape,
  SphereGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3, Float32BufferAttribute,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  BOTTOM_BRACKET, CRANK_LENGTH, DISPLAY, FRONT_AXLE, GRIP, GRIP_SWEEP, HEAD_BOTTOM, HEAD_TOP, PEDAL_X, REAR_AXLE, SADDLE,
  SEAT_CLUSTER, WHEEL_RADIUS as R,
} from '../../src/modules/bike/rig.ts';
import { F } from './finishes.ts';
import { addGrip } from './hand.ts';
import { Part, type Finish } from './part.ts';
import {
  box, cone, cut, ellipsoid, keep, place, smax, smin, smoothstep, sphere, union, type P3, type Sdf,
} from './sdf.ts';

const v = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);
const p3 = (p: Vector3): P3 => [p.x, p.y, p.z];
const at = (x: number, y: number, z: number): Matrix4 => new Matrix4().makeTranslation(x, y, z);
const SIDES = [-1, 1] as const;

/** Right or left grip frame, inside the steering part. */
export const gripMatrix = (side: number): Matrix4 =>
  new Matrix4().makeScale(side, 1, 1).multiply(at(GRIP.x, GRIP.y, GRIP.z)).multiply(new Matrix4().makeRotationY(-GRIP_SWEEP));

/** Turns a profile of [radius, x] pairs around the wheel's axle. */
function ring(profile: [number, number][], segments: number, start = 0, length = Math.PI * 2): BufferGeometry {
  return new LatheGeometry(profile.map(([r, x]) => new Vector2(r, x)), segments, start, length).rotateZ(-Math.PI / 2);
}

export function buildWheel(): Part {
  const part = new Part();
  const tyre = 0.0185;
  const middle = R - tyre;
  const arc = (from: number, to: number, steps: number, radius = tyre): [number, number][] =>
    Array.from({ length: steps + 1 }, (_, i) => {
      const a = from + ((to - from) * i) / steps;
      return [middle + Math.cos(a) * radius, Math.sin(a) * radius];
    });
  part.solid(ring(arc(-0.85, 0.85, 12), 96), F.rubber);
  part.solid(ring(arc(0.85, 2.7, 8), 96), F.tyreWall);
  part.solid(ring(arc(-2.7, -0.85, 8), 96), F.tyreWall);
  // Tread blocks.
  for (let i = 0; i < 72; i++) {
    for (const side of SIDES) {
      const block = new BoxGeometry(0.0062, 0.0022, 0.0085).rotateY(side * 0.5).translate(side * 0.0068, R - 0.0008, 0);
      part.solid(block.rotateX(((i + (side > 0 ? 0.5 : 0)) / 72) * Math.PI * 2), F.rubber);
    }
  }
  const rim = R - 0.052;
  part.solid(ring([
    [rim, 0], [rim + 0.002, 0.006], [rim + 0.012, 0.0115], [rim + 0.0225, 0.012], [rim + 0.024, 0.0105],
    [rim + 0.02, 0.008], [rim + 0.02, -0.008], [rim + 0.024, -0.0105], [rim + 0.0225, -0.012], [rim + 0.012, -0.0115], [rim + 0.002, -0.006], [rim, 0],
  ], 96), F.alloy);
  part.solid(ring([
    [0.004, -0.052], [0.009, -0.051], [0.009, -0.044], [0.012, -0.04], [0.026, -0.036], [0.026, -0.033], [0.013, -0.029],
    [0.011, 0], [0.013, 0.029], [0.026, 0.033], [0.026, 0.036], [0.012, 0.04], [0.009, 0.044], [0.009, 0.051], [0.004, 0.052],
  ], 28), F.chrome);
  const spokes = 28;
  for (let i = 0; i < spokes; i++) {
    const side = i % 2 ? 1 : -1;
    const lean = (i % 4 < 2 ? 1 : -1) * 1.05;
    const a = (i / spokes) * Math.PI * 2;
    const from = v(side * 0.0345, Math.sin(a + lean) * 0.023, Math.cos(a + lean) * 0.023);
    const to = v(side * 0.002, Math.sin(a) * (rim + 0.002), Math.cos(a) * (rim + 0.002));
    part.tube(from, to, 0.001, 0.001, F.chrome, 6);
    part.tube(to.clone().lerp(from, 0.045), to, 0.0019, 0.0019, F.gold, 6);
  }
  part.tube(v(0, rim, 0), v(0, rim - 0.035, 0), 0.003, 0.0026, F.black, 10);
  for (const turn of [0.5, 0.5 + Math.PI]) {
    part.solid(new BoxGeometry(0.008, 0.024, 0.06).translate(0, rim - 0.075, 0).rotateX(turn), F.reflector);
  }
  return part;
}

/** Sprockets on the rear wheel. */
export function buildSprockets(): Part {
  const part = new Part();
  [0.052, 0.046, 0.04, 0.035, 0.03, 0.026].forEach((radius, i) => {
    part.solid(gear(radius, Math.round(radius * 480), 0.0018).translate(0.041 + i * 0.0034, 0, 0), i % 2 ? F.steel : F.darkAlloy);
  });
  return part;
}

/** A toothed disc around the x axis, optionally with a hole. */
function gear(radius: number, teeth: number, thickness: number, hole = 0.01): BufferGeometry {
  const shape = new Shape();
  for (let i = 0; i < teeth; i++) {
    for (const [offset, r] of [[0, radius - 0.003], [0.3, radius - 0.003], [0.45, radius + 0.0015], [0.7, radius + 0.0015], [0.85, radius - 0.003]] as const) {
      const a = ((i + offset) / teeth) * Math.PI * 2;
      if (i === 0 && offset === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
  }
  shape.holes.push(new Path().absarc(0, 0, hole, 0, Math.PI * 2, true));
  return new ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, curveSegments: 20 }).rotateY(Math.PI / 2);
}

function mudguard(part: Part, axle: Vector3, from: number, to: number): void {
  const inner = R + 0.012;
  const outline: [number, number][] = [];
  for (let i = 0; i <= 10; i++) {
    const a = -1.25 + (2.5 * i) / 10;
    outline.push([inner + Math.cos(a) * 0.011, Math.sin(a) * 0.027]);
  }
  for (let i = 10; i >= 0; i--) {
    const a = -1.2 + (2.4 * i) / 10;
    outline.push([inner - 0.0016 + Math.cos(a) * 0.0105, Math.sin(a) * 0.026]);
  }
  outline.push(outline[0]!);
  // Angles run from straight back, up and over to the front. The lathe turns the other way.
  const move = at(axle.x, axle.y, axle.z);
  part.solid(ring(outline, 72, -to, to - from), F.cream, move);
  const stripe: [number, number][] = [[inner + 0.0123, -0.0035], [inner + 0.0125, 0], [inner + 0.0123, 0.0035]];
  part.solid(ring(stripe, 72, -to, to - from), F.frame, move);
}
/** A point on the mudguard's edge, for its stays. Angle from straight back, up and over to the front. */
const guardEdge = (axle: Vector3, angle: number, x: number): Vector3 =>
  v(x, axle.y + Math.sin(angle) * (R + 0.014), axle.z + Math.cos(angle) * (R + 0.014));

export function buildFrame(): Part {
  const part = new Part();
  const seatTop = SEAT_CLUSTER;
  const headIn = HEAD_TOP.clone().lerp(HEAD_BOTTOM, 0.22);
  const headLow = HEAD_TOP.clone().lerp(HEAD_BOTTOM, 0.78);
  const tubes: Sdf = (() => {
    const main = union(
      0.016,
      cone(p3(BOTTOM_BRACKET), p3(seatTop), 0.0165, 0.0155),
      cone(p3(seatTop.clone().add(v(0, -0.012, -0.004))), p3(headIn), 0.0155, 0.0165),
      cone(p3(BOTTOM_BRACKET), p3(headLow), 0.0195, 0.0185),
      cone(p3(HEAD_TOP), p3(HEAD_BOTTOM), 0.0225, 0.0235),
    );
    const shell: Sdf = (x, y, z) => smax(Math.hypot(y - BOTTOM_BRACKET.y, z - BOTTOM_BRACKET.z) - 0.0235, Math.abs(x) - 0.036, 0.003);
    const rear = (['chain', 'seat'] as const).flatMap((which) => SIDES.map((side): Sdf => {
      const end: P3 = [side * 0.062, REAR_AXLE.y, REAR_AXLE.z - 0.012];
      if (which === 'seat') return cone([side * 0.012, seatTop.y - 0.02, seatTop.z + 0.006], end, 0.0085, 0.0068);
      const bend: P3 = [side * 0.034, BOTTOM_BRACKET.y + 0.004, BOTTOM_BRACKET.z + 0.075];
      return union(0.008, cone([side * 0.02, BOTTOM_BRACKET.y, BOTTOM_BRACKET.z + 0.01], bend, 0.0115, 0.0105), cone(bend, end, 0.0105, 0.0072));
    }));
    const dropouts = SIDES.map((side) => ellipsoid([side * 0.06, REAR_AXLE.y, REAR_AXLE.z - 0.004], [0.0045, 0.019, 0.02]));
    const bridge = cone([-0.02, 0.703, -0.2], [0.02, 0.703, -0.2], 0.006, 0.006);
    const stays = union(0.01, ...rear, bridge);
    return (x, y, z) => {
      let d = smin(main(x, y, z), shell(x, y, z), 0.012);
      d = smin(d, stays(x, y, z), 0.01);
      for (const o of dropouts) d = smin(d, o(x, y, z), 0.006);
      const reach = Math.hypot(y - REAR_AXLE.y, z - REAR_AXLE.z);
      return smax(d, 0.0045 - reach, 0.001);
    };
  })();
  part.sculpt([{ shape: tubes, paint: F.frame }], [-0.08, 0.25, -0.9], [0.08, 0.92, 0.04], 0.0024, 15000);
  // Cream panel with a fine gold line at each end, laid over the seat tube.
  const seatAt = (t: number): Vector3 => BOTTOM_BRACKET.clone().lerp(seatTop, t);
  part.tube(seatAt(0.4), seatAt(0.72), 0.0167, 0.0164, F.cream, 32);
  for (const t of [0.4, 0.72]) part.tube(seatAt(t), seatAt(t + 0.007), 0.0171, 0.0171, F.gold, 32);

  lettering(part, 'SATAY', BOTTOM_BRACKET, headLow, 0.0196);
  // Head badge: a gold disc.
  part.solid(new CylinderGeometry(0.011, 0.012, 0.003, 28).rotateX(-Math.PI / 2 + 0.33), F.gold, at(0, 0.812, -0.8545));

  // Headset rings and seat clamp.
  const axis = HEAD_TOP.clone().sub(HEAD_BOTTOM).normalize();
  part.tube(HEAD_TOP, HEAD_TOP.clone().addScaledVector(axis, 0.012), 0.0255, 0.0235, F.chrome, 32);
  part.tube(HEAD_BOTTOM.clone().addScaledVector(axis, -0.012), HEAD_BOTTOM, 0.026, 0.0265, F.chrome, 32);
  const post = SADDLE.clone().add(v(0, -0.045, -0.004));
  const postLine = post.clone().sub(seatTop).normalize();
  part.tube(seatTop.clone().addScaledVector(postLine, -0.01), seatTop.clone().addScaledVector(postLine, 0.012), 0.0205, 0.0205, F.chrome, 28);
  part.tube(seatTop, post, 0.0135, 0.0135, F.alloy, 24);
  addSaddle(part);

  // Rear light on the seat post.
  const lamp = seatTop.clone().lerp(post, 0.62).add(v(0, 0, 0.022));
  part.sculpt([
    { shape: box(p3(lamp), [0.017, 0.024, 0.009], 0.007), paint: F.black },
    { shape: box([lamp.x, lamp.y, lamp.z + 0.005], [0.0145, 0.021, 0.0075], 0.006), paint: F.redLens },
  ], [lamp.x - 0.025, lamp.y - 0.03, lamp.z - 0.016], [lamp.x + 0.025, lamp.y + 0.03, lamp.z + 0.02], 0.0015, 900);

  mudguard(part, REAR_AXLE, 0.02, 2.62);
  for (const side of SIDES) {
    for (const angle of [0.32, 0.95]) {
      part.tube(v(side * 0.058, REAR_AXLE.y + 0.01, REAR_AXLE.z), guardEdge(REAR_AXLE, angle, side * 0.026), 0.0018, 0.0018, F.chrome, 8);
    }
  }
  const tail = guardEdge(REAR_AXLE, 0.42, 0);
  part.solid(new BoxGeometry(0.044, 0.028, 0.008).rotateX(-0.42), F.redLens, at(0, tail.y + 0.006, tail.z + 0.016));

  caliper(part, new Matrix4().makeTranslation(0, 0.695, -0.183).multiply(new Matrix4().makeRotationX(2.7)).multiply(new Matrix4().makeRotationY(Math.PI)));
  addChain(part);
  addBottle(part, BOTTOM_BRACKET, headLow);

  // Kickstand and cable along the top tube.
  part.tube(v(-0.036, 0.285, -0.33), v(-0.075, 0.3, -0.07), 0.0065, 0.005, F.alloy, 14);
  part.solid(new SphereGeometry(0.009, 14, 10), F.rubber, at(-0.076, 0.3, -0.066));
  const under = (t: number, x: number): Vector3 => headIn.clone().lerp(seatTop, t).add(v(x, -0.004, 0));
  part.cable([v(0.026, 0.815, -0.838), under(0.12, 0.021), under(0.5, 0.0185), under(0.9, 0.019), v(0.018, 0.712, -0.2)], 0.0023, F.cable, 40);
  for (const t of [0.2, 0.8]) part.solid(new TorusGeometry(0.0178, 0.0016, 8, 28), F.chrome, at(0, headIn.y + (seatTop.y - headIn.y) * t, headIn.z + (seatTop.z - headIn.z) * t));
  return part;
}

/** Pen strokes for each letter, in a box 1 high. */
const STROKES: Record<string, { width: number; lines: [number, number][][] }> = {
  S: { width: 0.6, lines: [[[0.6, 0.86], [0.48, 0.97], [0.3, 1], [0.12, 0.95], [0.02, 0.8], [0.06, 0.63], [0.2, 0.55], [0.42, 0.46], [0.56, 0.36], [0.6, 0.2], [0.5, 0.06], [0.3, 0], [0.12, 0.03], [0, 0.14]]] },
  A: { width: 0.72, lines: [[[0, 0], [0.36, 1], [0.72, 0]], [[0.14, 0.32], [0.58, 0.32]]] },
  T: { width: 0.66, lines: [[[0, 1], [0.66, 1]], [[0.33, 1], [0.33, 0]]] },
  Y: { width: 0.7, lines: [[[0, 1], [0.35, 0.5], [0.7, 1]], [[0.35, 0.5], [0.35, 0]]] },
};

/** Flat letters with round-ended strokes, standing on y = 0. */
function letters(text: string, size: number): { geometry: BufferGeometry; width: number } {
  const pen = size * 0.095;
  const pieces: BufferGeometry[] = [];
  let x = pen;
  for (const letter of text) {
    const { width, lines } = STROKES[letter]!;
    for (const line of lines) {
      const points = line.map(([px, py]) => new Vector2(x + px * size, py * size));
      for (const [i, a] of points.entries()) {
        pieces.push(new CylinderGeometry(pen, pen, 0.0006, 9).rotateX(Math.PI / 2).translate(a.x, a.y, 0.0003));
        const b = points[i + 1];
        if (!b) continue;
        const length = a.distanceTo(b);
        // Cut into short pieces, so that they can bend around the tube.
        const bar = new BoxGeometry(length, pen * 2, 0.0006, Math.ceil(length / 0.005), 1, 1);
        pieces.push(bar.rotateZ(Math.atan2(b.y - a.y, b.x - a.x)).translate((a.x + b.x) / 2, (a.y + b.y) / 2, 0.0003));
      }
    }
    x += (width + 0.34) * size;
  }
  return { geometry: mergeGeometries(pieces), width: x - 0.34 * size + pen };
}

/** Raised letters wrapped around a tube, reading correctly from both sides. */
function lettering(part: Part, text: string, from: Vector3, to: Vector3, radius: number): void {
  const along = to.clone().sub(from).normalize();
  for (const side of SIDES) {
    const { geometry, width } = letters(text, 0.0215);
    const p = geometry.getAttribute('position');
    const position: number[] = [];
    const centre = from.clone().lerp(to, 0.56);
    const out = v(side, 0, 0);
    // Always from left to right for whoever is looking.
    const right = along.clone().multiplyScalar(side);
    const up = out.clone().cross(right);
    for (let i = 0; i < p.count; i++) {
      const bend = (p.getY(i) - 0.0107) / radius;
      const r = radius + 0.0002 + p.getZ(i);
      const q = centre.clone().addScaledVector(right, (p.getX(i) - width / 2) * 1.12)
        .addScaledVector(up, Math.sin(bend) * r).addScaledVector(out, Math.cos(bend) * r);
      position.push(q.x, q.y, q.z);
    }
    const wrapped = new BufferGeometry();
    wrapped.setAttribute('position', new Float32BufferAttribute(position, 3));
    if (geometry.index) wrapped.setIndex(geometry.index);
    wrapped.computeVertexNormals();
    part.solid(wrapped, F.cream);
  }
}

function addSaddle(part: Part): void {
  const top: Sdf = (x, y, z) => {
    const [py, pz] = [y - SADDLE.y, z - SADDLE.z];
    const t = smoothstep(-0.15, 0.1, pz);
    const half = 0.021 + 0.055 * smoothstep(0.1, 1, t) ** 1.3;
    const sag = 0.008 * Math.sin(Math.PI * smoothstep(-0.17, 0.11, pz));
    const crown = 0.02 - sag - 0.35 * (x * x) / half - 0.016 * smoothstep(-0.12, -0.17, pz);
    const skirt = Math.abs(x) - half - 0.004 * smoothstep(0.02, -0.03, py);
    const ends = Math.max(-0.168 - pz, pz - 0.108 + 1.5 * x * x);
    const lower = -0.02 - 0.012 * smoothstep(0.05, -0.1, pz) - py;
    return smax(smax(py - crown, skirt, 0.02), smax(ends, lower, 0.012), 0.012) * 0.85;
  };
  const slot: Sdf = (x, _y, z) => Math.max(Math.abs(x) - 0.0035, Math.abs(z - SADDLE.z + 0.03) - 0.06);
  part.sculpt([{ shape: cut(top, (x, y, z) => Math.max(slot(x, y, z), SADDLE.y - 0.005 - y), 0.004), paint: (x, y, z) => (Math.abs(top(x, y, z)) < 0.002 && y < SADDLE.y - 0.018 ? F.tanDark : F.tan) }],
    [-0.1, SADDLE.y - 0.05, SADDLE.z - 0.185], [0.1, SADDLE.y + 0.035, SADDLE.z + 0.125], 0.0022, 7000);
  for (const side of SIDES) {
    part.cable([
      v(side * 0.012, SADDLE.y - 0.02, SADDLE.z - 0.14), v(side * 0.02, SADDLE.y - 0.036, SADDLE.z - 0.07),
      v(side * 0.022, SADDLE.y - 0.038, SADDLE.z + 0.03), v(side * 0.04, SADDLE.y - 0.016, SADDLE.z + 0.09),
    ], 0.0035, F.chrome, 24, 10);
    for (const [x, z] of [[0.05, 0.088], [0.028, 0.099]] as const) {
      part.solid(new SphereGeometry(0.0055, 14, 8).scale(1, 0.4, 1), F.gold, at(side * x, SADDLE.y + 0.0125 - (0.35 * x * x) / 0.076, SADDLE.z + z - 0.004));
    }
    // Coil springs.
    const coil = Array.from({ length: 41 }, (_, i) => {
      const a = (i / 40) * Math.PI * 2 * 4;
      return v(side * 0.045 + Math.cos(a) * 0.011, SADDLE.y - 0.052 + (i / 40) * 0.036, SADDLE.z + 0.078 + Math.sin(a) * 0.011);
    });
    part.cable(coil, 0.0023, F.chrome, 80, 6);
  }
  part.solid(new BoxGeometry(0.052, 0.018, 0.03), F.darkAlloy, at(0, SADDLE.y - 0.043, SADDLE.z - 0.004));
}

/** A side-pull brake, hanging from the origin with the rim below. */
function caliper(part: Part, matrix: Matrix4): void {
  const arms = SIDES.map((side) => union(
    0.006,
    cone([0, 0.004, -0.012], [side * 0.026, 0.0, -0.014], 0.007, 0.006),
    cone([side * 0.026, 0.0, -0.014], [side * 0.031, -0.032, -0.006], 0.006, 0.0045),
  ));
  const pads = SIDES.map((side) => box([side * 0.0195, -0.037, 0], [0.0055, 0.005, 0.022], 0.003));
  part.sculpt([
    { shape: union(0.005, ...arms, cone([0.02, 0.004, -0.013], [0.03, 0.024, -0.013], 0.0045, 0.0035)), paint: F.alloy },
    ...pads.map((shape) => ({ shape, paint: F.rubber as Finish })),
    { shape: sphere([0, 0.004, -0.02], 0.0055), paint: F.chrome },
  ], [-0.045, -0.05, -0.032], [0.045, 0.035, 0.03], 0.0018, 2600, matrix);
}

function addChain(part: Part): void {
  const big = 0.0855;
  const small = 0.041;
  const x = 0.0455;
  const [cy, cz] = [BOTTOM_BRACKET.y, BOTTOM_BRACKET.z];
  const [sy, sz] = [REAR_AXLE.y, REAR_AXLE.z];
  const path: Vector3[] = [];
  const base = Math.atan2(sy - cy, sz - cz);
  const spread = Math.acos((big - small) / Math.hypot(sy - cy, sz - cz));
  for (let i = 0; i <= 16; i++) {
    const a = base + spread + ((Math.PI * 2 - spread * 2) * i) / 16;
    path.push(v(x, cy + Math.sin(a) * big, cz + Math.cos(a) * big));
  }
  for (let i = 0; i <= 10; i++) {
    const a = base - spread + (spread * 2 * i) / 10;
    path.push(v(x, sy + Math.sin(a) * small, sz + Math.cos(a) * small));
  }
  const curve = new CatmullRomCurve3(path, true, 'centripetal');
  const links = Math.round(curve.getLength() / 0.0127);
  for (let i = 0; i < links; i++) {
    const a = curve.getPointAt(i / links);
    const b = curve.getPointAt((i + 1) / links);
    const mid = a.clone().lerp(b, 0.5);
    const outer = i % 2 === 0;
    const turn = new Matrix4().makeRotationX(-Math.atan2(b.y - a.y, b.z - a.z)).setPosition(mid);
    for (const side of SIDES) {
      part.solid(new BoxGeometry(0.0012, 0.0074, 0.0172).translate(side * (outer ? 0.0034 : 0.0022), 0, 0), outer ? F.steel : F.darkAlloy, turn);
    }
  }
  // Rear derailleur.
  part.sculpt([
    { shape: union(0.006, cone([0.062, sy - 0.02, sz], [0.066, sy - 0.05, sz - 0.02], 0.009, 0.0085), cone([0.056, sy - 0.05, sz - 0.018], [0.053, sy - 0.12, sz - 0.05], 0.0075, 0.0065)), paint: F.darkAlloy },
  ], [0.035, sy - 0.14, sz - 0.075], [0.085, sy, sz + 0.02], 0.0022, 1400);
}

function addBottle(part: Part, from: Vector3, to: Vector3): void {
  const axis = to.clone().sub(from).normalize();
  const out = v(0, axis.z, -axis.y).multiplyScalar(-1);
  const base = from.clone().lerp(to, 0.36).addScaledVector(out, 0.058);
  const frame = [[1, 0, 0], p3(axis), p3(out)] as const;
  const body: Sdf = (x, y, z) => {
    const r = Math.hypot(x, z);
    const waist = 0.035 - 0.003 * Math.exp(-(((y - 0.105) / 0.012) ** 2)) - 0.0006 * Math.cos(y * 700) * smoothstep(0.02, 0.05, y) * smoothstep(0.09, 0.07, y);
    return smax(r - waist, Math.abs(y - 0.07) - 0.072, 0.012);
  };
  const lid: Sdf = (x, y, z) => smin(smax(Math.hypot(x, z) - 0.031, Math.abs(y - 0.148) - 0.012, 0.006), smax(Math.hypot(x, z) - 0.009, Math.abs(y - 0.168) - 0.014, 0.004), 0.008);
  part.sculpt([
    { shape: place(body, p3(base), frame), paint: F.cream },
    { shape: place(lid, p3(base), frame), paint: F.bag },
  ], [-0.05, base.y - 0.05, base.z - 0.17], [0.05, base.y + 0.19, base.z + 0.06], 0.0026, 3400);
  const m = new Matrix4().makeBasis(v(1, 0, 0), axis, out).setPosition(base);
  for (const y of [0.012, 0.1]) part.solid(new TorusGeometry(0.0375, 0.0022, 8, 36).rotateX(Math.PI / 2), F.alloy, m.clone().multiply(at(0, y, 0)));
  for (const side of SIDES) part.tube(v(side * 0.03, -0.004, -0.023).applyMatrix4(m), v(side * 0.03, 0.1, -0.023).applyMatrix4(m), 0.0022, 0.0022, F.alloy, 8);
}

export function buildCranks(): Part {
  const part = new Part();
  const arm = (side: number): Sdf => {
    const x = side * 0.078;
    const blade = union(0.01, cone([x, 0, 0], [x + side * 0.006, 0, side * CRANK_LENGTH * 0.55], 0.0155, 0.0105), cone([x + side * 0.006, 0, side * CRANK_LENGTH * 0.55], [x + side * 0.01, 0, side * CRANK_LENGTH], 0.0105, 0.0125));
    return keep(blade, (px) => Math.abs(px - x - side * 0.004) - 0.0072, 0.003);
  };
  part.sculpt([{ shape: arm(-1), paint: F.alloy }, { shape: arm(1), paint: F.alloy }], [-0.1, -0.022, -0.19], [0.1, 0.022, 0.19], 0.0022, 3600);
  part.solid(new CylinderGeometry(0.0135, 0.0135, 0.15, 20).rotateZ(Math.PI / 2), F.steel);
  part.solid(gear(0.088, 44, 0.003, 0.07), F.alloy, at(0.044, 0, 0));
  part.solid(new TorusGeometry(0.0695, 0.0028, 8, 56).rotateY(Math.PI / 2), F.alloy, at(0.0455, 0, 0));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    part.tube(v(0.05, 0, 0), v(0.0455, Math.sin(a) * 0.072, Math.cos(a) * 0.072), 0.0085, 0.0055, F.alloy, 12);
    part.solid(new CylinderGeometry(0.0042, 0.0042, 0.008, 10).rotateZ(Math.PI / 2), F.gold, at(0.0475, Math.sin(a) * 0.068, Math.cos(a) * 0.068));
  }
  for (const side of SIDES) {
    part.solid(new CylinderGeometry(0.009, 0.009, 0.004, 18).rotateZ(Math.PI / 2), F.black, at(side * 0.0865, 0, 0));
    part.tube(v(side * 0.085, 0, side * CRANK_LENGTH), v(side * (PEDAL_X + 0.03), 0, side * CRANK_LENGTH), 0.0055, 0.0045, F.steel, 12);
  }
  return part;
}

export function buildPedal(): Part {
  const part = new Part();
  const body = cut(cut(box([0, 0, 0], [0.047, 0.0115, 0.042], 0.006), box([0.022, 0, 0], [0.016, 0.03, 0.028], 0.005)), box([-0.022, 0, 0], [0.016, 0.03, 0.028], 0.005));
  const axle: Sdf = (x, y, z) => smax(Math.hypot(y, z) - 0.009, Math.abs(x) - 0.046, 0.002);
  part.sculpt([{ shape: union(0.004, body, axle), paint: F.black }], [-0.055, -0.018, -0.05], [0.055, 0.018, 0.05], 0.0022, 2200);
  for (const z of [-0.0425, 0.0425]) part.solid(new BoxGeometry(0.05, 0.012, 0.002), { ...F.reflector, colour: '#d8912a' }, at(0, 0, z));
  for (const x of [-0.04, 0, 0.04]) for (const z of [-0.034, 0.034]) for (const y of [-0.0125, 0.0125]) part.solid(new CylinderGeometry(0.0016, 0.0016, 0.004, 6), F.steel, at(x, y, z));
  return part;
}

/** Handlebar, levers, bell, lamp, fork and front mudguard: all that turns. Origin at HEAD_TOP. */
export function buildSteering(): Part {
  const part = new Part();
  const toAxle = FRONT_AXLE.clone().sub(HEAD_TOP);
  const low = HEAD_BOTTOM.clone().sub(HEAD_TOP);
  const clamp = v(0, 0.13, -0.045);

  const half = [clamp, v(0.03, 0.13, -0.045), v(0.075, 0.135, -0.047), v(0.125, 0.159, -0.036), v(0.166, 0.171, -0.0118), v(0.195, 0.172, -0.0007)];
  const right = v(0.066, 0, 0).applyMatrix4(gripMatrix(1));
  const bar = [...half, right];
  const whole = [...bar.slice(1).reverse().map((p) => v(-p.x, p.y, p.z)), ...bar];
  part.solid(new TubeGeometry(new CatmullRomCurve3(whole, false, 'centripetal'), 90, 0.0118, 20), F.chrome);

  // Stem, blended into one casting.
  const column: P3 = [0, 0.108, 0.037];
  const casting = union(
    0.018,
    cone([0, 0.008, 0.003], column, 0.0145, 0.0145),
    cone([0, 0.104, 0.034], p3(clamp), 0.0155, 0.0145),
    (x, y, z) => smax(Math.hypot(y - clamp.y, z - clamp.z) - 0.0205, Math.abs(x) - 0.024, 0.004),
  );
  const seam: Sdf = (_x, _y, z) => Math.abs(z - clamp.z + 0.004) - 0.0008;
  part.sculpt([{ shape: cut(casting, seam, 0.001), paint: F.alloy }], [-0.034, -0.01, -0.075], [0.034, 0.16, 0.062], 0.0018, 7000);
  for (const [x, y] of [[-0.016, 0.0125], [0.016, 0.0125], [-0.016, -0.0125], [0.016, -0.0125]] as const) {
    part.solid(new CylinderGeometry(0.0034, 0.0034, 0.004, 12).rotateX(Math.PI / 2), F.black, at(x, clamp.y + y, clamp.z - 0.0165));
  }
  part.solid(new CylinderGeometry(0.0062, 0.0062, 0.004, 6), F.black, at(0, 0.1235, 0.0375));

  addDisplayCase(part, clamp);
  for (const side of SIDES) {
    addGrip(part, gripMatrix(side));
    addLever(part, gripMatrix(side));
  }
  addShifter(part, gripMatrix(1));
  addBell(part);

  // Outer cables, looping forwards and down like real ones.
  const loop = (points: [number, number, number][], radius = 0.0025): void => {
    part.cable(points.map((p) => v(...p)), radius, F.cable, 40, 8);
  };
  loop([[-0.146, 0.166, -0.05], [-0.118, 0.163, -0.095], [-0.066, 0.12, -0.137], [-0.032, 0.02, -0.14], [-0.02, -0.075, -0.115], [0.008, -0.128, -0.098]]);
  loop([[0.146, 0.166, -0.05], [0.12, 0.163, -0.1], [0.07, 0.112, -0.137], [0.045, 0.03, -0.12], [0.036, -0.03, -0.068], [0.027, -0.058, -0.03]]);
  loop([[0.14, 0.158, -0.018], [0.112, 0.146, -0.085], [0.058, 0.09, -0.12], [0.034, 0.02, -0.095], [0.03, -0.05, -0.05], [0.024, -0.085, -0.032]], 0.0022);

  addFork(part, low, toAxle);
  const move = new Matrix4().makeTranslation(0, low.y - 0.035, low.z - 0.02).multiply(new Matrix4().makeRotationX(-0.33));
  caliper(part, move);
  mudguard(part, toAxle, 0.3, 2.5);
  for (const side of SIDES) {
    for (const angle of [0.55, 0.62]) part.tube(v(side * 0.056, toAxle.y, toAxle.z), guardEdge(toAxle, angle, side * 0.026), 0.0018, 0.0018, F.chrome, 8);
  }
  addLamp(part);
  return part;
}

function addDisplayCase(part: Part, clamp: Vector3): void {
  const { centre, radius, tilt } = DISPLAY;
  const up: P3 = [0, Math.cos(tilt), Math.sin(tilt)];
  const across: P3 = [0, -Math.sin(tilt), Math.cos(tilt)];
  const shell: Sdf = (x, y, z) => {
    const r = Math.hypot(x, z);
    const drum = smax(r - radius - 0.0035 + 0.12 * Math.max(0, -y - 0.004), Math.abs(y + 0.0065) - 0.0075, 0.004);
    return smax(drum, -smax(r - radius, -0.0006 - y, 0.0005), 0.0008);
  };
  const housing = place(shell, p3(centre), [[1, 0, 0], up, across]);
  const bracket = union(0.01, cone([0, centre.y - 0.012, centre.z - 0.01], [0, clamp.y + 0.017, clamp.z + 0.002], 0.011, 0.0095));
  const buttons = SIDES.map((side) => place(ellipsoid([side * (radius + 0.004), -0.006, 0], [0.004, 0.0035, 0.009]), p3(centre), [[1, 0, 0], up, across]));
  part.sculpt([
    { shape: union(0.006, housing, bracket), paint: F.black },
    ...buttons.map((shape) => ({ shape, paint: F.frame as Finish })),
  ], [-0.05, clamp.y - 0.005, -0.065], [0.05, centre.y + 0.045, 0.038], 0.0012, 9000);
  const m = new Matrix4().makeBasis(v(1, 0, 0), v(...up), v(...across)).setPosition(centre);
  part.solid(new TorusGeometry(radius + 0.0022, 0.0016, 10, 72).rotateX(Math.PI / 2), F.chrome, m.clone().multiply(at(0, 0.0012, 0)));
}

function addLever(part: Part, matrix: Matrix4): void {
  const clampRing: Sdf = (x, y, z) => smax(Math.hypot(y, z) - 0.0165, Math.abs(x + 0.099) - 0.0075, 0.003);
  const body = union(0.012, clampRing, cone([-0.1, -0.002, -0.014], [-0.093, -0.006, -0.043], 0.0095, 0.0085), cone([-0.105, -0.002, -0.032], [-0.119, 0.0, -0.038], 0.0068, 0.0055));
  const path: P3[] = [[-0.09, -0.008, -0.047], [-0.055, -0.011, -0.0565], [-0.01, -0.012, -0.0595], [0.035, -0.012, -0.0565], [0.056, -0.012, -0.0585]];
  const blade = union(0.003, ...path.slice(1).map((b, i) => cone(path[i]!, b, 0.007, 0.007)), sphere(path[4]!, 0.0076));
  // Flattened to a finger-friendly strap.
  const flat: Sdf = (x, y, z) => smax(blade(x, y, z), Math.abs(y + 0.0113 - 0.035 * (x + 0.09) * (x < -0.055 ? 1 : 0)) - 0.0048, 0.003);
  part.sculpt([{ shape: body, paint: F.darkAlloy }, { shape: flat, paint: F.alloy }], [-0.13, -0.03, -0.074], [0.07, 0.022, 0.022], 0.0013, 5000, matrix);
  part.solid(new CylinderGeometry(0.0045, 0.0045, 0.019, 14), F.chrome, matrix.clone().multiply(at(-0.09, -0.007, -0.0455)));
  part.solid(new CylinderGeometry(0.0055, 0.0055, 0.012, 12).rotateZ(Math.PI / 2 - 0.4), F.chrome, matrix.clone().multiply(at(-0.119, 0.0005, -0.0385)));
}

function addShifter(part: Part, matrix: Matrix4): void {
  const pod = union(0.008, ellipsoid([-0.093, 0.006, 0.016], [0.016, 0.0115, 0.0135]), cone([-0.088, -0.004, 0.02], [-0.08, -0.004, 0.036], 0.0065, 0.0055));
  part.sculpt([
    { shape: pod, paint: F.black },
    { shape: ellipsoid([-0.093, 0.0145, 0.0155], [0.0085, 0.0042, 0.0062]), paint: { ...F.clearLens, pattern: 'plain' } },
  ], [-0.12, -0.02, -0.008], [-0.065, 0.028, 0.05], 0.0014, 2600, matrix);
  part.solid(new BoxGeometry(0.0014, 0.001, 0.008), { ...F.redLens, pattern: 'plain' }, matrix.clone().multiply(at(-0.0915, 0.0187, 0.0155)));
}

function addBell(part: Part): void {
  const o = v(-0.133, 0.178, -0.035);
  const dome = new LatheGeometry([[0.0002, 0.0185], [0.006, 0.018], [0.013, 0.0145], [0.0185, 0.008], [0.0215, 0.001], [0.0232, -0.0015], [0.0232, -0.0028], [0.0205, -0.0025], [0.014, -0.002], [0.0002, -0.002]].reverse().map(([x, y]) => new Vector2(x, y)), 48);
  const m = new Matrix4().makeTranslation(o.x, o.y + 0.009, o.z).multiply(new Matrix4().makeRotationX(0.18)).multiply(new Matrix4().makeRotationZ(0.3));
  part.solid(dome, F.bell, m);
  part.solid(new TorusGeometry(0.0232, 0.0011, 8, 48).rotateX(Math.PI / 2), F.gold, m.clone().multiply(at(0, -0.002, 0)));
  part.solid(new SphereGeometry(0.0035, 14, 10).scale(1, 0.7, 1), F.gold, m.clone().multiply(at(0, 0.0188, 0)));
  // Five petals, a nod to the national flower.
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    part.solid(new SphereGeometry(0.0034, 12, 8).scale(1, 0.22, 1.75).translate(0, 0, 0.0078).rotateX(0.42), F.cream,
      m.clone().multiply(at(0, 0.0182, 0)).multiply(new Matrix4().makeRotationY(a)));
  }
  part.tube(v(o.x, o.y - 0.012, o.z), v(o.x, o.y + 0.008, o.z), 0.006, 0.0045, F.black, 14);
  part.solid(new TorusGeometry(0.0135, 0.003, 10, 28).rotateY(Math.PI / 2 - 0.45), F.black, at(o.x + 0.001, 0.1615, -0.0335));
  part.cable([v(o.x + 0.014, o.y + 0.002, o.z + 0.008), v(o.x + 0.026, o.y + 0.002, o.z + 0.016), v(o.x + 0.031, o.y + 0.006, o.z + 0.022)], 0.0022, F.chrome, 12, 8);
  part.solid(new SphereGeometry(0.0045, 12, 8), F.chrome, at(o.x + 0.031, o.y + 0.007, o.z + 0.023));
}

function addFork(part: Part, low: Vector3, axle: Vector3): void {
  const crown: P3 = [0, low.y - 0.022, low.z - 0.007];
  const legs = SIDES.map((side) => {
    const shoulder: P3 = [side * 0.043, low.y - 0.034, low.z - 0.012];
    const middle: P3 = [side * 0.049, axle.y + 0.15, axle.z + 0.055];
    return union(0.005, cone([side * 0.01, crown[1], crown[2]], shoulder, 0.015, 0.0125), cone(shoulder, middle, 0.0125, 0.0105), cone(middle, [side * 0.058, axle.y + 0.004, axle.z + 0.001], 0.0105, 0.0065), ellipsoid([side * 0.058, axle.y, axle.z], [0.0045, 0.014, 0.012]));
  });
  const shape = union(0.014, sphere(crown, 0.021), ...legs);
  part.sculpt([{
    shape,
    paint: (_x, y) => (y < axle.y + 0.1 ? F.chrome : F.frame),
  }], [-0.07, axle.y - 0.02, axle.z - 0.03], [0.07, low.y + 0.005, low.z + 0.03], 0.0024, 9000);
  for (const side of SIDES) {
    part.tube(v(side * 0.0515, axle.y + 0.098, axle.z + 0.0365), v(side * 0.0513, axle.y + 0.104, axle.z + 0.0385), 0.0101, 0.0103, F.gold, 24);
  }
  part.tube(low.clone().multiplyScalar(0.9), v(0, 0.014, 0.005), 0.0135, 0.0135, F.steel, 20);
  for (const side of SIDES) part.solid(new CylinderGeometry(0.0085, 0.0085, 0.009, 6).rotateZ(Math.PI / 2), F.chrome, at(side * 0.066, axle.y, axle.z));
}

/** Chrome bullet headlamp. */
function addLamp(part: Part): void {
  const m = new Matrix4().makeTranslation(0, 0.052, -0.108).multiply(new Matrix4().makeRotationX(0.06));
  const shell = new LatheGeometry([[0.0002, 0.062], [0.008, 0.06], [0.018, 0.05], [0.026, 0.032], [0.031, 0.01], [0.032, 0], [0.0335, -0.001], [0.0335, -0.005], [0.03, -0.0055]].reverse().map(([x, y]) => new Vector2(x, y)), 48).rotateX(Math.PI / 2);
  part.solid(shell, F.chrome, m);
  part.solid(new SphereGeometry(0.0305, 32, 8, 0, Math.PI * 2, 0, 0.75).scale(1, 0.35, 1).translate(0, -0.006, 0).rotateX(-Math.PI / 2), F.clearLens, m.clone().multiply(at(0, 0, 0)));
  part.sculpt([{ shape: union(0.006, cone([0, 0.03, -0.075], [0, 0.0, -0.052], 0.0065, 0.0055), cone([0, 0.0, -0.052], [0, -0.03, -0.034], 0.0055, 0.0055)), paint: F.chrome }],
    [-0.015, -0.045, -0.09], [0.015, 0.045, -0.02], 0.0018, 900);
}

/** Kopi to go: coffee in a plastic bag on a red string. Hangs from the origin. */
export function buildKopi(): Part {
  const part = new Part();
  const pouch: Sdf = (x, y, z) => {
    const t = smoothstep(-0.105, -0.16, y);
    const wide = 0.0055 + 0.031 * t ** 0.8 + 0.0025 * bulge(y);
    const deep = 0.005 + 0.0205 * t;
    // The gathered plastic folds into the knot.
    const a = Math.atan2(z / deep, x / wide);
    const pleat = 1 + 0.09 * Math.sin(a * 9) * smoothstep(-0.185, -0.12, y) + 0.018 * Math.sin(a * 5 + y * 80);
    const r = Math.hypot(x / (wide * pleat), z / (deep * pleat));
    const side = (r - 1) * deep;
    return smax(side, -0.222 + 5 * x * x - y, 0.016) * 0.8;
  };
  const ruffle: Sdf = (x, y, z) => {
    const flare = 0.0045 + 0.011 * smoothstep(-0.104, -0.078, y);
    const a = Math.atan2(z, x);
    const r = Math.hypot(x, z) - flare * (1 + 0.28 * Math.sin(a * 7 + 0.6));
    return smax(Math.abs(r) - 0.0011, Math.abs(y + 0.092) - 0.0135, 0.001) * 0.7;
  };
  const surface = -0.148;
  part.sculpt([
    { shape: pouch, paint: (_x, y) => (y < surface ? F.kopi : y < surface + 0.0025 ? { colour: '#a9774f', rough: 0.2 } : F.plastic) },
    { shape: ruffle, paint: F.plastic },
  ], [-0.05, -0.236, -0.036], [0.05, -0.072, 0.036], 0.0012, 15000);
  for (const y of [-0.103, -0.1065, -0.1]) part.solid(new TorusGeometry(0.0066, 0.0013, 8, 24).rotateX(Math.PI / 2), F.raffia, at(0, y, 0));
  const top = 0.0135;
  part.cable([v(0.005, -0.103, 0.004), v(0.008, -0.055, 0.0135), v(0.004, -0.012, 0.0142), v(0.0, top, 0), v(-0.004, -0.012, -0.0142), v(-0.007, -0.055, -0.0125), v(-0.005, -0.103, -0.004)], 0.0013, F.raffia, 60, 7);
  part.cable([v(0.006, -0.103, 0.004), v(0.018, -0.116, 0.012), v(0.021, -0.139, 0.021)], 0.0012, F.raffia, 14, 6);
  part.tube(v(0.004, -0.11, 0), v(0.03, -0.036, 0.022), 0.0032, 0.0032, F.straw, 14);
  for (let i = 0; i < 5; i++) {
    const a = v(0.004, -0.11, 0).lerp(v(0.03, -0.036, 0.022), 0.3 + i * 0.15);
    const b = v(0.004, -0.11, 0).lerp(v(0.03, -0.036, 0.022), 0.36 + i * 0.15);
    part.tube(a, b, 0.0033, 0.0033, F.cream, 14);
  }
  return part;
}
/** A slow bulge down the bag, so it isn't a perfect drop. */
const bulge = (y: number): number => Math.sin(y * 62);
