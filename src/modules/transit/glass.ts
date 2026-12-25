import { DoubleSide, MeshStandardMaterial } from 'three';

/** Clear glass that still catches the sky, for lifts, link bridges and station entrances. */
export function glassMaterial(): MeshStandardMaterial {
  return new MeshStandardMaterial({
    name: 'transit-glass', color: '#8fb0ae', transparent: true, opacity: 0.24, depthWrite: false, side: DoubleSide, roughness: 0.05, metalness: 0.35, envMapIntensity: 1.3,
    // Both faces at once. One after the other would cost two draws, and through glass this clear it looks the same.
    forceSinglePass: true,
  });
}
