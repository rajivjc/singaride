import { BufferAttribute, BufferGeometry, DoubleSide, Matrix4, Ray, Vector3 } from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { BOTTOM_BRACKET, EYES, FRONT_AXLE, HEAD_TOP, HOOK, pedalAt, REAR_AXLE, STEERING_AXIS } from '../../src/modules/bike/rig.ts';
import type { Part } from './part.ts';

/**
 * Finds what the rider can see of each part from the saddle, however they look
 * around, steer or pedal. The rest needn't be drawn in their view.
 */

/** Where the eyes get to when the rider tucks down, sways or leans, or the bike rocks under them. */
const HEADS: Vector3[] = [];
for (const x of [-0.09, 0, 0.09]) for (const y of [-0.08, 0, 0.05]) for (const z of [-0.1, 0, 0.05]) HEADS.push(new Vector3(x, y, z).add(EYES));
const STEER = [-0.76, -0.5, -0.25, 0, 0.25, 0.5, 0.76];

const moved = (by: Vector3): Matrix4 => new Matrix4().makeTranslation(by);
const steered = STEER.map((angle) => moved(HEAD_TOP).multiply(new Matrix4().makeRotationAxis(STEERING_AXIS, -angle)));
const turned = (at: Vector3, turns: number): Matrix4[] => Array.from({ length: turns }, (_, i) => moved(at).multiply(new Matrix4().makeRotationX((i / turns) * Math.PI * 2)));

/** Every way a part can sit in the bike's frame. */
const POSES: Record<string, Matrix4[]> = {
  frame: [new Matrix4()],
  steering: steered,
  kopi: steered.flatMap((bar) => [-0.5, 0, 0.5].flatMap((x) => [-0.5, 0, 0.5].map((z) => (
    bar.clone().multiply(moved(HOOK)).multiply(new Matrix4().makeRotationX(x)).multiply(new Matrix4().makeRotationZ(z)))))),
  wheel: [
    ...turned(REAR_AXLE, 24),
    ...[steered[0]!, steered[3]!, steered[6]!].flatMap((bar) => turned(FRONT_AXLE.clone().sub(HEAD_TOP), 24).map((m) => bar.clone().multiply(m))),
  ],
  sprockets: turned(REAR_AXLE, 24),
  cranks: turned(BOTTOM_BRACKET, 24),
  pedal: [-1, 1].flatMap((side) => Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2;
    return moved(pedalAt(side < 0 ? a : a - Math.PI, side, new Vector3()))
      .multiply(new Matrix4().makeRotationX(-0.05 - 0.13 * Math.sin(a - 0.9)));
  })),
};

/** Parts that bend can't hide themselves for certain, so they only lose what faces well away. */
const BENDS: Record<string, number> = { arms: 0.45, legs: 0.93 };

/** `places` are the hands' two spots on the bar, for example. `nearby` moves with the part and may hide it. */
export function seenFromSeat(name: string, part: Part, list: ArrayLike<number>, places: Matrix4[], nearby: BufferGeometry | null): number[] {
  const away = BENDS[name] ?? 0.04;
  const poses = POSES[name] ?? (name === 'hand' ? steered.flatMap((bar) => places.map((m) => bar.clone().multiply(moved(HEAD_TOP).invert()).multiply(m))) : [new Matrix4()]);
  const eyes = poses.flatMap((pose) => {
    const back = pose.clone().invert();
    return HEADS.map((head) => head.clone().applyMatrix4(back));
  });
  let bvh: MeshBVH | null = null;
  if (!(name in BENDS)) {
    const own = new BufferGeometry();
    own.setAttribute('position', new BufferAttribute(Float32Array.from(part.position), 3));
    own.setIndex([...part.index]);
    bvh = new MeshBVH(nearby ?? own);
  }
  const ray = new Ray();
  const [a, b, c, middle, normal, to, from] = Array.from({ length: 7 }, () => new Vector3()) as [Vector3, Vector3, Vector3, Vector3, Vector3, Vector3, Vector3];
  const seen = new Uint8Array(list.length / 3);
  const corners = [a, b, c];
  let last = 0;
  const visible = (): boolean => {
    // The eye that saw the last triangle most likely sees this one.
    for (let k = 0; k < eyes.length; k++) {
      const eye = eyes[(k + last) % eyes.length]!;
      for (const p of [middle, ...corners]) {
        to.copy(eye).sub(p);
        const length = to.length();
        to.divideScalar(length);
        if (to.dot(normal) < -away) break;
        if (bvh) {
          ray.origin.copy(from.copy(p).lerp(middle, 0.05)).addScaledVector(normal, 0.0004);
          ray.direction.copy(to);
          if (bvh.raycastFirst(ray, DoubleSide, 0.0002, length)) continue;
        }
        last = (k + last) % eyes.length;
        return true;
      }
    }
    return false;
  };
  for (let i = 0; i < seen.length; i++) {
    corners.forEach((v, k) => v.fromArray(part.position, list[i * 3 + k]! * 3));
    middle.copy(a).add(b).add(c).divideScalar(3);
    normal.copy(b).sub(a).cross(to.copy(c).sub(a)).normalize();
    seen[i] = Number(visible());
  }
  // And their neighbours, for what shows between the poses tried here.
  const touched = new Set<string>();
  const key = (i: number): string => part.position.slice(list[i]! * 3, list[i]! * 3 + 3).map((v) => Math.round(v * 20000)).join();
  for (let i = 0; i < list.length; i++) if (seen[Math.floor(i / 3)]) touched.add(key(i));
  const out: number[] = [];
  for (let i = 0; i < seen.length; i++) {
    if (seen[i] || [0, 1, 2].some((k) => touched.has(key(i * 3 + k)))) out.push(list[i * 3]!, list[i * 3 + 1]!, list[i * 3 + 2]!);
  }
  return out;
}
