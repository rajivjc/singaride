import {
  BufferAttribute, Color, CylinderGeometry, InstancedMesh, LatheGeometry, Matrix4, MeshBasicMaterial, Quaternion, TorusGeometry, Vector2, Vector3,
  type BufferGeometry,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MOVING } from '../../look/cast.ts';
import type { Who } from '../play/hub.ts';
import type { Bag } from './bags.ts';

/** Bags drawn at once: more than there can be as close as they show. */
const MOST = 72;
/** How far away they show, how high they hang over where they are, and their size: at least, at most, and for each metre away. */
const HANGS: Record<Who, { far: number; high: number; least: number; most: number; grows: number }> = {
  bike: { far: 260, high: 2.3, least: 1.3, most: 5, grows: 0.045 },
  otter: { far: 320, high: 0, least: 9, most: 17, grows: 0.06 },
};
/** Metres over which they grow at the edge of that, instead of popping up. */
const GROWS_IN = 40;

function coloured(geometry: BufferGeometry, colour: string, alpha = 1): BufferGeometry {
  const { r, g, b } = new Color(colour);
  const normal = geometry.getAttribute('normal');
  // Light from above, painted on: the same by day and at night, when it has to be found as well.
  geometry.setAttribute('color', new BufferAttribute(Float32Array.from({ length: normal.count * 4 }, (_, i) => {
    const light = 0.8 + 0.2 * normal.getY(i >> 2) + 0.1 * normal.getZ(i >> 2);
    return [r * light, g * light, b * light, alpha][i % 4]!;
  }), 4));
  return geometry;
}
const turned = (points: [r: number, y: number][]): BufferGeometry => new LatheGeometry(points.map(([r, y]) => new Vector2(r, y)), 16).scale(1, 1, 0.76);

/** Kopi to take away, one metre high: a clear bag on raffia, with a straw, in a gold ring that can be seen from far away. The middle is at the origin. */
function kopi(): BufferGeometry {
  const stick = (r: number, long: number, colour: string, turn: number, x: number, y: number, z = 0): BufferGeometry =>
    coloured(new CylinderGeometry(r, r, long, 6).rotateZ(turn).translate(x, y, z), colour);
  // The clear bag comes last, because it is drawn over what is in it.
  return mergeGeometries([
    coloured(new TorusGeometry(0.72, 0.055, 6, 32), '#ffc42e'),
    coloured(turned([[0, -0.5], [0.16, -0.48], [0.215, -0.36], [0.21, -0.18], [0.19, -0.04], [0, -0.03]]), '#7a3d1c'),
    stick(0.014, 0.42, '#e0304a', 0.16, -0.035, 0.33),
    stick(0.014, 0.42, '#e0304a', -0.16, 0.035, 0.33),
    coloured(new CylinderGeometry(0.062, 0.062, 0.05, 10).translate(0, 0.13, 0), '#e0304a'),
    stick(0.018, 0.8, '#ffffff', -0.12, 0.05, 0.08, 0.03),
    coloured(turned([[0, -0.52], [0.17, -0.5], [0.232, -0.36], [0.22, -0.06], [0.11, 0.07], [0.055, 0.13], [0.13, 0.22]]), '#ffffff', 0.32),
  ]);
}

const at = new Vector3();
const turn = new Quaternion();
const size = new Vector3();
const matrix = new Matrix4();
const UP = new Vector3(0, 1, 0);

/** All the bags, in one draw. */
export class BagView {
  readonly mesh = new InstancedMesh(kopi(), new MeshBasicMaterial({ vertexColors: true, transparent: true }), MOST);

  constructor() {
    this.mesh.name = 'boost-bags';
    this.mesh.frustumCulled = false;
    this.mesh.layers.set(MOVING);
    this.mesh.count = 0;
  }

  draw(bags: Iterable<Bag>, who: Who, x: number, z: number, time: number, grown: (bag: Bag) => number): void {
    const { mesh } = this;
    const { far, high, least, most, grows } = HANGS[who];
    let n = 0;
    for (const bag of bags) {
      const away = Math.hypot(bag.x - x, bag.z - z);
      if (away > far || n === MOST) continue;
      const much = Math.min(most, Math.max(least, away * grows)) * Math.min(1, (far - away) / GROWS_IN + 0.01) * grown(bag);
      at.set(bag.x, bag.y + high + much * (0.04 * Math.sin(time * 2 + bag.x)), bag.z);
      mesh.setMatrixAt(n++, matrix.compose(at, turn.setFromAxisAngle(UP, bag.heading === undefined ? time * 1.1 + bag.z : 0.3 * Math.sin(time * 1.1 + bag.z) - bag.heading), size.setScalar(much)));
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = n > 0;
  }

  hide(): void {
    this.mesh.count = 0;
  }
}
