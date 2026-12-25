import { BufferAttribute, type BufferGeometry } from 'three';

/**
 * Chendol's plant material looks up shade a little towards the sun, by the size of
 * the crown, so that leaves don't shade themselves. Plants on a wall need only a little.
 */
export function withoutSway(geometry: BufferGeometry, crown = 0.6): BufferGeometry {
  const count = geometry.getAttribute('position').count;
  const size = new Float32Array(count).fill(crown);
  geometry.computeBoundingSphere();
  return geometry.setAttribute('crownSize', new BufferAttribute(size, 1));
}
