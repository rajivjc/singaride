import {
  Bone, type BufferGeometry, Group, MathUtils, Matrix4, type MeshStandardMaterial, Quaternion, type Scene,
  type ShaderMaterial, Skeleton, SkinnedMesh, Sphere, type Texture, Vector3, type WebGLRenderer,
} from 'three';
import { shadowOnly as castOnly } from '../../look/cast.ts';
import { joinParts, type Placed } from './join.ts';
import { createBikeMaterial, createFallbackSky, shadowOnly } from './material.ts';
import { type ModelPart, unpackModel } from './modelfile.ts';
import { RideMotion } from './motion.ts';
import type { BikePose } from './physics.ts';
import {
  ANKLE, BENDING, bendJoint, BONES, type BoneName, BOTTOM_BRACKET, ELBOW_HINT, EYES, FOREARM, FRONT_AXLE, GRIP, GRIP_SWEEP,
  gripToSteering, HEAD, HEAD_TOP, HIP, HOOK, KNEE_HINT, NECK, pedalAt, REAR_AXLE, restPose, SHIN, SHOULDER, STEERING_AXIS, TURNING_EYES,
  THIGH, UPPER_ARM, WHEEL_RADIUS, WRIST,
} from './rig.ts';
import { Speedometer } from './speedometer.ts';

/** Metres travelled for each turn of the cranks: about 80 rpm when cruising. */
const GEAR = 6;
const SIDES = [-1, 1] as const;
/** How far the eyes have to be on their way up before they are clear of the shirt. */
const SHOULDERS_AT = 0.75;

const joint = (name: BoneName): number => BONES.indexOf(name);
const PLACED: readonly Placed[] = [
  { part: 'frame', joint: joint('frame') },
  { part: 'wheel', joint: joint('rearWheel') },
  { part: 'sprockets', joint: joint('rearWheel') },
  { part: 'wheel', joint: joint('frontWheel') },
  { part: 'cranks', joint: joint('cranks') },
  { part: 'pedal', joint: joint('pedalL') },
  { part: 'pedal', joint: joint('pedalR') },
  { part: 'steering', joint: joint('steering') },
  { part: 'hand', joint: joint('handL'), mirrored: true },
  { part: 'hand', joint: joint('handR') },
  { part: 'kopi', joint: joint('kopi') },
  { part: 'upper' }, { part: 'arms' }, { part: 'legs' },
  // Last, so that everything but the head can be drawn.
  { part: 'head', joint: joint('skull') },
];

interface Limb {
  a: Bone;
  b: Bone;
  /** Turns each bone back from the pose it was sculpted in. */
  restA: Quaternion;
  restB: Quaternion;
}

export class BikeModel {
  readonly group = new Group();
  /** Where the rider's own view is seen from, in world space. Updated by `update`. */
  readonly eyes = new Vector3();
  /** Keeps the eyes still while the bike rocks and shakes under them. */
  steady = false;
  /** Which way the rider looks from straight ahead, and from 0 to 1 how far that counts as looking round. */
  looking: Readonly<{ yaw: number; round: number }> = { yaw: 0, round: 0 };
  /** What pedalling, balancing and the road add to the ride. */
  readonly motion = new RideMotion();

  private readonly brakeGlow = { value: 0.5 };
  private readonly material: MeshStandardMaterial = createBikeMaterial(this.brakeGlow);
  private readonly shade: ShaderMaterial = shadowOnly();
  private readonly speedometer: Speedometer;
  private readonly fallbackSky: Texture;
  /** The whole bike and rider: what the rider sees of it from the saddle, and all of it. */
  private readonly shapes: Record<'seat' | 'full', BufferGeometry>;
  /** Every detail, once a photo has asked for it. */
  private photo: BufferGeometry | null = null;
  private asked: Promise<void> | null = null;
  private posing = false;
  private inside = false;
  /** Corners of the triangles in `full` that aren't the head's. */
  private readonly headless: number;
  private readonly body: SkinnedMesh;
  private readonly shadow: SkinnedMesh;

  private readonly bones = Object.fromEntries(BONES.map((name) => [name, new Bone()])) as Record<BoneName, Bone>;
  /**
   * The upper arms as they are drawn. The camera sits between the real ones, so in the rider's
   * own view they carry straight on from the forearms and leave the picture at the sides.
   * The shadow keeps the real pose.
   */
  private readonly drawnArms = [new Bone(), new Bone()] as const;
  private readonly pedals = [this.bones.pedalL, this.bones.pedalR];
  private readonly legs: Limb[];
  private readonly arms: Limb[];

  private crankAngle = 0;
  private wheelAngle = 0;
  /** 1 with a foot on the ground, 0 when riding. */
  private footDown = 1;
  private effort = 0;
  private braking = 0;
  private breath = 0;
  private lastSpeed = 0;
  private push = 0;
  /** The drink bag swings on its string: angle and speed, sideways and fore and aft. */
  private readonly swing = { x: 0, z: 0, vx: 0, vz: 0 };

  private readonly hip = new Vector3();
  private readonly joint = new Vector3();
  private readonly end = new Vector3();
  private readonly hint = new Vector3();
  private readonly ground = new Vector3();
  private readonly turn = new Quaternion();

  static async load(file: Promise<ArrayBuffer>, renderer: WebGLRenderer): Promise<BikeModel> {
    return new BikeModel(await unpackModel(new Uint8Array(await file)), renderer);
  }

  constructor(parts: Map<string, ModelPart>, renderer: WebGLRenderer) {
    this.group.name = 'bike';
    this.group.rotation.order = 'YXZ';
    this.fallbackSky = createFallbackSky(renderer);
    this.speedometer = new Speedometer(renderer.capabilities.getMaxAnisotropy());

    const { bones } = this;
    const { rearWheel, frontWheel, cranks, steering, kopi } = bones;
    // Animals look for it by name, to sit on the handlebar.
    steering.name = 'steering';
    rearWheel.position.copy(REAR_AXLE);
    cranks.position.copy(BOTTOM_BRACKET);
    steering.position.copy(HEAD_TOP);
    frontWheel.position.copy(FRONT_AXLE).sub(HEAD_TOP);
    kopi.position.copy(HOOK);
    for (const side of SIDES) {
      const hand = side < 0 ? bones.handL : bones.handR;
      hand.position.set(side * GRIP.x, GRIP.y, GRIP.z);
      hand.rotation.y = -side * GRIP_SWEEP;
    }

    const rest = SIDES.map((side) => restPose(side));
    bones.torso.position.set(0, HIP.y, HIP.z);
    bones.head.position.copy(HEAD);
    rest.forEach((pose, i) => {
      const s = i ? 'R' : 'L';
      bones[`thigh${s}`].position.copy(pose.hip);
      bones[`shin${s}`].position.copy(pose.knee);
      bones[`foot${s}`].position.copy(pose.ankle);
      bones[`upperArm${s}`].position.copy(pose.shoulder);
      bones[`forearm${s}`].position.copy(pose.elbow);
    });

    const all = BONES.map((name) => bones[name]);
    const skeleton = new Skeleton(all, all.map((bone, i) => (
      // The rest pose is the group's own frame, wherever the group is.
      i < BENDING ? new Matrix4().makeTranslation(bone.position).invert() : new Matrix4())));
    const drawn = all.slice();
    drawn[joint('upperArmL')] = this.drawnArms[0];
    drawn[joint('upperArmR')] = this.drawnArms[1];
    this.group.add(...all, ...this.drawnArms);
    steering.add(frontWheel, kopi, bones.handL, bones.handR, this.speedometer.mesh);

    this.shapes = joinParts(parts, PLACED, ['seat', 'full']);
    this.headless = this.shapes.full.index!.count - parts.get('head')!.full.index!.count;
    this.body = new SkinnedMesh(this.shapes.full, this.material);
    this.body.name = 'bike-and-rider';
    this.body.receiveShadow = true;
    this.shadow = new SkinnedMesh(joinParts(parts, [{ part: 'shade' }], ['full']).full, this.shade);
    this.shadow.name = 'shadow';
    castOnly(this.shadow, 'near');
    for (const mesh of [this.body, this.shadow]) {
      mesh.bind(mesh === this.body ? new Skeleton(drawn, skeleton.boneInverses) : skeleton, new Matrix4());
      // The camera is always on the rider, so there is nothing to gain from bounds that follow every joint.
      mesh.frustumCulled = false;
      mesh.boundingSphere = new Sphere(new Vector3(0, 0.85, -0.5), 1.4);
      this.group.add(mesh);
    }

    const limb = (a: Bone, b: Bone, from: Vector3, joint: Vector3, to: Vector3): Limb => ({
      a, b,
      restA: aim(from, joint, from, joint, to).invert(),
      restB: aim(joint, to, from, joint, to).invert(),
    });
    this.legs = rest.map(({ hip, knee, ankle }, i) => limb(this.bones[i ? 'thighR' : 'thighL'], this.bones[i ? 'shinR' : 'shinL'], hip, knee, ankle));
    this.arms = rest.map(({ shoulder, elbow, wrist }, i) => limb(this.bones[i ? 'upperArmR' : 'upperArmL'], this.bones[i ? 'forearmR' : 'forearmL'], shoulder, elbow, wrist));
  }

  /** In the rider's own view their head and shirt are left out, but still cast shadows. */
  set riderView(inside: boolean) {
    this.posing = false;
    this.inside = inside;
    this.chooseShape();
  }

  /**
   * Looking ahead, only what shows from the saddle is drawn, with the arms stretched out past
   * the camera. Looking round, the eyes are higher up, and see the rider's own shoulders and back.
   */
  private chooseShape(): void {
    const { seat, full } = this.shapes;
    const round = this.inside && this.looking.round > SHOULDERS_AT;
    this.body.geometry = this.inside && !round ? seat : full;
    full.setDrawRange(0, round ? this.headless : Infinity);
  }

  /**
   * The whole rider, for a photo from close by. The finest detail is a download
   * of its own, asked for the first time and shown when it arrives. Null does without it.
   */
  showAll(detail: (() => Promise<ArrayBuffer>) | null): void {
    this.posing = true;
    this.shapes.full.setDrawRange(0, Infinity);
    this.body.geometry = this.photo ?? this.shapes.full;
    if (!detail) return;
    this.asked ??= detail().then(async (file) => {
      this.photo = joinParts(await unpackModel(new Uint8Array(file)), PLACED, ['full']).full;
      if (this.posing) this.body.geometry = this.photo;
    }).catch((error: unknown) => {
      console.warn('The detailed bike for photos did not load', error);
      this.asked = null;
    });
  }

  /** Paint and chrome reflect the scene's sky, or a plain one until it is ready. */
  reflect(scene: Scene): void {
    const sky = scene.environment ? null : this.fallbackSky;
    if (this.material.envMap === sky) return;
    this.material.envMap = sky;
    this.speedometer.sky = sky;
  }

  update(dt: number, pose: Readonly<BikePose>, effort: number, braking: boolean, surface: string): void {
    if (!this.posing) this.chooseShape();
    const ease = (rate: number) => 1 - Math.exp(-rate * dt);
    const { speed } = pose;
    this.effort += (effort - this.effort) * ease(6);
    this.braking += (Number(braking) - this.braking) * ease(12);
    this.footDown += (Number(Math.abs(speed) < 0.35 && effort === 0) - this.footDown) * ease(speed > 0.5 ? 9 : 6);
    this.breath += dt * (1.6 + this.effort);

    this.turnCranks(dt, speed);
    const { group, motion } = this;
    motion.update(dt, pose, this.effort, this.crankAngle, surface);
    // The rider's eyes go by the bike without its rocking and shaking.
    group.position.set(pose.x, pose.y, pose.z);
    group.rotation.set(pose.pitch, -pose.heading, -pose.lean + this.footDown * 0.1);
    this.placeEyes(pose);
    group.position.y += motion.lift;
    group.rotation.x += motion.pitch;
    group.rotation.z -= motion.rock;
    const steer = pose.steer + motion.steer;

    this.wheelAngle = (this.wheelAngle + (speed * dt) / WHEEL_RADIUS) % (Math.PI * 2);
    this.bones.rearWheel.rotation.x = -this.wheelAngle;
    this.bones.frontWheel.rotation.x = -this.wheelAngle;
    this.bones.steering.quaternion.setFromAxisAngle(STEERING_AXIS, -steer);
    this.bones.steering.updateMatrix();

    this.poseRider(pose);
    this.swingDrink(dt, pose);
    this.speedometer.update(dt, speed, pose.heading);

    this.brakeGlow.value = 0.5 + this.braking * 4;
    group.updateMatrixWorld();
  }

  dispose(): void {
    this.group.removeFromParent();
    for (const geometry of [...Object.values(this.shapes), this.shadow.geometry, ...(this.photo ? [this.photo] : [])]) geometry.dispose();
    this.material.dispose();
    this.shade.dispose();
    this.fallbackSky.dispose();
    this.speedometer.dispose();
  }

  private placeEyes(pose: Readonly<BikePose>): void {
    const tuck = Math.max(0, this.effort - 1);
    this.eyes.set(pose.steer * 0.03 - pose.lean * 0.04, tuck * -0.034 + this.footDown * 0.011, tuck * -0.055 + this.footDown * 0.018).add(EYES);
    const { yaw, round } = this.looking;
    if (round > 0) {
      const { neck, forward } = TURNING_EYES;
      this.end.set(neck.x + Math.sin(yaw) * forward, neck.y, neck.z - Math.cos(yaw) * forward);
      this.eyes.lerp(this.end, round);
    }
    if (!this.steady) {
      this.eyes.add(this.motion.body);
      this.eyes.y += this.motion.lift;
    }
    this.group.updateMatrix();
    this.eyes.applyMatrix4(this.group.matrix);
  }

  private turnCranks(dt: number, speed: number): void {
    const turn = Math.PI * 2;
    if (this.effort > 0.05 && speed > 0) {
      this.crankAngle += (speed / GEAR) * turn * dt * Math.min(1, this.effort * 2);
    } else {
      // Coasting: settle with the pedals level.
      const level = Math.round(this.crankAngle / Math.PI) * Math.PI;
      this.crankAngle += (level - this.crankAngle) * (1 - Math.exp(-4 * dt));
    }
    this.bones.cranks.rotation.x = -this.crankAngle;
    this.pedals.forEach((pedal, i) => {
      pedalAt(this.crankAngle, SIDES[i]!, pedal.position);
      pedal.rotation.x = this.footAngle(i);
    });
  }

  /** The heel lifts a little as the foot comes up behind. */
  private footAngle(leg: number): number {
    return -0.05 - 0.13 * Math.sin(this.crankAngle + leg * Math.PI - 0.9) * Math.min(1, this.effort);
  }

  private poseRider(pose: Readonly<BikePose>): void {
    // Sprinting tucks the rider down. The hips stay on the saddle, more or less, while the shoulders lean over each stroke.
    const tuck = Math.max(0, this.effort - 1);
    const { body, rock } = this.motion;
    const { torso, head } = this.bones;
    torso.position.set(body.x * 0.4, HIP.y + tuck * 0.012 + body.y, HIP.z + body.z * 0.5);
    torso.rotation.set(
      -(tuck * 0.15 - this.footDown * 0.05 + Math.sin(this.breath) * 0.006) + body.z * 0.8,
      pose.steer * -0.12,
      pose.lean * 0.12 + rock - body.x,
    );
    torso.updateMatrix();
    const fromHips = (point: Vector3) => point.sub(HIPS).applyMatrix4(torso.matrix);

    // The neck moves with the back. The eyes stay level and turn into the corner.
    fromHips(this.end.copy(NECK));
    this.bones.skull.rotation.set(-tuck * 0.06, -pose.steer * 0.4 - pose.yawRate * 0.16, pose.lean * 0.45);
    this.bones.skull.position.copy(HEAD).sub(NECK).applyEuler(this.bones.skull.rotation).add(this.end);
    head.position.copy(this.bones.skull.position);
    head.quaternion.copy(this.bones.skull.quaternion);

    this.legs.forEach((leg, i) => {
      const side = SIDES[i]!;
      const foot = this.bones[i ? 'footR' : 'footL'];
      const ankle = pedalAt(this.crankAngle, side, this.end);
      let point = this.footAngle(i);
      this.hint.copy(ANKLE).applyAxisAngle(X, point);
      ankle.add(this.hint);
      // The left foot steps down when stopped.
      if (side < 0 && this.footDown > 0.001) {
        const roll = this.group.rotation.z;
        const ground = this.ground.set(-0.27, 0.094, -0.34).applyAxisAngle(Z, -roll);
        ankle.lerp(ground, this.footDown);
        ankle.y += Math.sin(this.footDown * Math.PI) * 0.05;
        point *= 1 - this.footDown;
      }
      const hip = fromHips(this.hip.set(side * HIP.x, HIP.y, HIP.z));
      reach(leg, hip, ankle, THIGH, SHIN, this.hint.set(side * KNEE_HINT.x, KNEE_HINT.y, KNEE_HINT.z), this.joint);
      foot.position.copy(ankle);
      foot.rotation.x = point;
    });

    this.arms.forEach((arm, i) => {
      const side = SIDES[i]!;
      const shoulder = fromHips(this.hip.set(side * SHOULDER.x, SHOULDER.y, SHOULDER.z));
      const wrist = gripToSteering(this.end.copy(WRIST), side).applyMatrix4(this.bones.steering.matrix);
      reach(arm, shoulder, wrist, UPPER_ARM, FOREARM, this.hint.set(side * ELBOW_HINT.x, ELBOW_HINT.y, ELBOW_HINT.z), this.joint);
      const upper = this.drawnArms[i]!;
      upper.position.copy(arm.a.position);
      upper.quaternion.copy(arm.a.quaternion);
      if (this.body.geometry !== this.shapes.seat) return;
      upper.position.copy(this.joint).addScaledVector(this.hint.copy(wrist).sub(this.joint).normalize(), -UPPER_ARM);
      upper.quaternion.copy(arm.b.quaternion).multiply(this.turn.copy(arm.restB).invert()).multiply(arm.restA);
    });
  }

  /** A pendulum that hangs along whatever pull the drink feels, in the bike's own frame. */
  private swingDrink(dt: number, pose: Readonly<BikePose>): void {
    if (dt <= 0) return;
    const push = MathUtils.clamp((pose.speed - this.lastSpeed) / dt, -7, 7);
    this.lastSpeed = pose.speed;
    this.push += (push - this.push) * (1 - Math.exp(-10 * dt));
    const aside = MathUtils.clamp((pose.speed * pose.yawRate) / 9.81, -0.7, 0.7);
    const wantedX = Math.atan2(this.push, 9.81) * -0.8 - pose.pitch;
    const wantedZ = -this.group.rotation.z - Math.atan(aside);
    // The road shakes it a little at speed.
    const jolt = Math.min(Math.abs(pose.speed) / 10, 1) * 2.2;
    const { swing } = this;
    for (let left = Math.min(dt, 0.1); left > 0; left -= 1 / 120) {
      const step = Math.min(left, 1 / 120);
      swing.vx += ((wantedX - swing.x) * 46 - swing.vx * 1.7 + (Math.random() - 0.5) * jolt * 6) * step;
      swing.vz += ((wantedZ - swing.z) * 46 - swing.vz * 1.7 + (Math.random() - 0.5) * jolt * 6) * step;
      swing.x = MathUtils.clamp(swing.x + swing.vx * step, -0.8, 0.8);
      swing.z = MathUtils.clamp(swing.z + swing.vz * step, -0.7, 0.7);
    }
    // The bar turns above the drink. The string passes only part of that on.
    this.bones.kopi.rotation.set(swing.x, pose.steer * 0.6, swing.z);
  }
}

const X = new Vector3(1, 0, 0);
const Z = new Vector3(0, 0, 1);
const HIPS = new Vector3(0, HIP.y, HIP.z);

/** Turns +y along a limb from `from` to `to`, with x square to the plane it bends in. */
function aim(from: Vector3, to: Vector3, start: Vector3, joint: Vector3, end: Vector3, out = new Quaternion()): Quaternion {
  const y = AXES[1].copy(to).sub(from).normalize();
  const x = AXES[0].copy(joint).sub(start).cross(AXES[3].copy(end).sub(joint)).normalize();
  return out.setFromRotationMatrix(BASIS.makeBasis(x, y, AXES[2].crossVectors(x, y)));
}
const AXES = [new Vector3(), new Vector3(), new Vector3(), new Vector3()] as const;
const BASIS = new Matrix4();

/** Two-bone reach from `from` to `to`, moving the two bones of a limb. */
function reach(limb: Limb, from: Vector3, to: Vector3, a: number, b: number, hint: Vector3, joint: Vector3): void {
  bendJoint(from, to, a, b, hint, joint);
  limb.a.position.copy(from);
  limb.b.position.copy(joint);
  aim(from, joint, from, joint, to, limb.a.quaternion).multiply(limb.restA);
  aim(joint, to, from, joint, to, limb.b.quaternion).multiply(limb.restB);
}
