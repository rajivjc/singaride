import { readFile } from 'node:fs/promises';
import { type BufferGeometry, Vector3 } from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { joinParts } from '../src/modules/bike/join.ts';
import { type ModelPart, unpackModel } from '../src/modules/bike/modelfile.ts';
import { bendJoint, BONES, FOREARM, SHIN, SHOULDER, THIGH, UPPER_ARM, restPose, WHEEL_RADIUS } from '../src/modules/bike/rig.ts';

let parts: Map<string, ModelPart>;
let photo: Map<string, ModelPart>;
let bytes = 0;
beforeAll(async () => {
  const read = (name: string) => readFile(new URL(`../src/modules/bike/${name}`, import.meta.url));
  const file = await read('bike.model');
  bytes = file.length;
  parts = await unpackModel(new Uint8Array(file));
  photo = await unpackModel(new Uint8Array(await read('photo.model')));
});

const triangles = (geometry?: BufferGeometry) => (geometry?.index!.count ?? 0) / 3;

describe('the bike model file', () => {
  it('has every part the bike is put together from', () => {
    expect([...parts.keys()].sort()).toEqual([
      'arms', 'cranks', 'frame', 'hand', 'head', 'kopi', 'legs', 'pedal', 'shade', 'sprockets', 'steering', 'upper', 'wheel',
    ]);
  });

  it('stays small to download and light to draw', () => {
    expect(bytes).toBeLessThan(560_000);
    const twice = new Set(['wheel', 'pedal', 'hand']);
    const total = (level: keyof ModelPart) => [...parts].filter(([name]) => name !== 'shade').reduce((sum, [name, part]) => sum + triangles(part[level]) * (twice.has(name) ? 2 : 1), 0);
    expect(total('full')).toBeLessThan(90_000);
    expect(total('seat')).toBeLessThan(75_000);
    expect(triangles(parts.get('shade')!.full)).toBeLessThan(7_000);
  });

  it('only points at vertices that exist', () => {
    for (const [name, part] of parts) {
      for (const { index, attributes } of [part.full, ...(part.seat ? [part.seat] : [])]) {
        expect(index!.count % 3, name).toBe(0);
        expect((index!.array as Uint16Array).reduce((a, b) => Math.max(a, b), 0), name).toBeLessThan(attributes.position!.count);
      }
    }
  });

  it('is in metres, with wheels that match the physics', () => {
    const wheel = parts.get('wheel')!.full;
    wheel.computeBoundingBox();
    expect(wheel.boundingBox!.max.y).toBeCloseTo(WHEEL_RADIUS, 2);
    expect(wheel.boundingBox!.min.z).toBeCloseTo(-WHEEL_RADIUS, 2);
  });

  it('ties every vertex that bends to real bones, with weights that add up', () => {
    for (const name of ['upper', 'arms', 'legs', 'shade']) {
      const { skinIndex, skinWeight } = parts.get(name)!.full.attributes;
      let worst = 0;
      let highest = 0;
      for (let i = 0; i < skinIndex!.count; i++) {
        const weights = [0, 1, 2, 3].map((k) => skinWeight!.getComponent(i, k));
        worst = Math.max(worst, Math.abs(weights.reduce((a, b) => a + b, 0) - 1));
        highest = Math.max(highest, ...[0, 1, 2, 3].map((k) => skinIndex!.getComponent(i, k)));
      }
      expect(worst, name).toBeLessThan(0.005);
      expect(highest, name).toBeLessThan(BONES.length);
    }
  });
});

describe('one shape for the whole bike', () => {
  it('keeps every triangle, and turns the mirrored hand the right way out', () => {
    const { full } = joinParts(parts, [{ part: 'hand', joint: 3 }, { part: 'hand', joint: 4, mirrored: true }], ['full']);
    const one = parts.get('hand')!.full;
    expect(triangles(full)).toBe(triangles(one) * 2);
    /** Six times the volume inside. It is negative for a shape that is inside out. */
    const volume = (from: number, to: number) => {
      const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
      let sum = 0;
      for (let i = from; i < to; i += 3) {
        [a, b, c].forEach((v, k) => v.fromBufferAttribute(full.attributes.position!, full.index!.getX(i + k)));
        sum += a.dot(b.cross(c));
      }
      return sum;
    };
    const half = one.index!.count;
    expect(volume(0, half)).toBeGreaterThan(0);
    expect(volume(half, half * 2)).toBeCloseTo(volume(0, half), 8);
    expect(full.attributes.skinIndex!.getX(0)).toBe(3);
    expect(full.attributes.skinIndex!.getX(full.attributes.skinIndex!.count - 1)).toBe(4);
  });

  it('leaves the head and shirt out of the rider\'s own view, and has them all for photos', () => {
    expect(parts.get('head')!.seat).toBeUndefined();
    expect(parts.get('upper')!.seat).toBeUndefined();
    expect(parts.get('hand')!.seat).toBeDefined();
    for (const [name, part] of photo) expect(triangles(part.full), name).toBeGreaterThanOrEqual(triangles(parts.get(name)!.full));
    expect(photo.size).toBe(parts.size - 1);
  });
});

describe('the lighter copies', () => {
  it('fill the same space as the full shape, with no triangle stretched across it', () => {
    const longest = (geometry: ModelPart['full']) => {
      const [a, b] = [new Vector3(), new Vector3()];
      const { array, count } = geometry.index!;
      let most = 0;
      for (let i = 0; i < count; i++) {
        a.fromBufferAttribute(geometry.attributes.position!, array[i]!);
        b.fromBufferAttribute(geometry.attributes.position!, array[i % 3 === 2 ? i - 2 : i + 1]!);
        most = Math.max(most, a.distanceTo(b));
      }
      return most;
    };
    // The arms once came out as webs from glove to sleeve.
    expect(longest(parts.get('arms')!.full)).toBeLessThan(0.1);
    expect(longest(parts.get('hand')!.full)).toBeLessThan(0.06);
  });
});

describe('bending limbs', () => {
  it('keeps each half of a limb its own length', () => {
    const hip = new Vector3(0.09, 0.98, -0.2);
    for (let a = 0; a < 6; a += 0.5) {
      const ankle = new Vector3(0.13, 0.4 + Math.sin(a) * 0.17, -0.35 - Math.cos(a) * 0.17);
      const knee = bendJoint(hip, ankle, THIGH, SHIN, new Vector3(0.12, 0.35, -1), new Vector3());
      expect(knee.distanceTo(hip)).toBeCloseTo(THIGH, 5);
      expect(knee.distanceTo(ankle)).toBeCloseTo(SHIN, 5);
      expect(knee.z).toBeLessThan(hip.z);
    }
  });

  it('straightens rather than breaking when something is out of reach', () => {
    const from = new Vector3();
    const joint = bendJoint(from, new Vector3(0, -3, 0), THIGH, SHIN, new Vector3(0, 0, -1), new Vector3());
    expect(joint.distanceTo(from)).toBeCloseTo(THIGH, 5);
    expect(joint.y).toBeCloseTo(-THIGH, 1);
  });

  it('puts both hands on the grips, as mirror images', () => {
    const [left, right] = [restPose(-1), restPose(1)];
    expect(left.wrist.x).toBeCloseTo(-right.wrist.x, 6);
    expect(right.elbow.distanceTo(right.shoulder)).toBeCloseTo(UPPER_ARM, 5);
    expect(right.elbow.distanceTo(right.wrist)).toBeCloseTo(FOREARM, 5);
    expect(right.elbow.y).toBeLessThan(SHOULDER.y);
  });
});
