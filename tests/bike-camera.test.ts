import { PerspectiveCamera, Vector3 } from 'three';
import { expect, it } from 'vitest';
import type { Blocker, World } from '../src/core/module.ts';
import { BikeCamera } from '../src/modules/bike/camera.ts';
import type { BikePose } from '../src/modules/bike/physics.ts';
import { SURFACES } from '../src/world/surfaces.ts';

const surface = SURFACES[2]!;

function setUp(blockers: Blocker[]) {
  const world: Pick<World, 'groundAt' | 'blockersNear'> = {
    groundAt: () => ({ height: 0, surface, nx: 0, ny: 1, nz: 0, deck: false }),
    blockersNear: () => blockers,
  };
  const camera = new PerspectiveCamera();
  const view = new BikeCamera(camera, world);
  const pose: BikePose = { x: 0, y: 0, z: 0, heading: 0, pitch: 0, lean: 0, steer: 0, speed: 0, yawRate: 0 };
  view.snap(pose);
  return { camera, view, pose };
}

const trunk = (x: number, z: number): Blocker => ({ kind: 'circle', x, z, radius: 0.3, bottom: 0, top: 6 });
const head = new Vector3();

it('starts clear of a trunk beside the camera', () => {
  const { camera, view, pose } = setUp([trunk(0.6, 2.5)]);
  view.update(1 / 60, pose, head);
  expect(Math.hypot(camera.position.x - 0.6, camera.position.z - 2.5)).toBeGreaterThan(1.4);
});

it('is not moved by trunks a road width away', () => {
  const { camera, view, pose } = setUp([trunk(2, 2), trunk(-2, 4)]);
  view.update(1 / 60, pose, head);
  expect(camera.position.x).toBeCloseTo(0, 5);
});

it('glides past a row of close trunks', () => {
  const row = Array.from({ length: 20 }, (_, i) => trunk(0.7, -20 - i * 8));
  const { camera, view, pose } = setUp(row);
  pose.speed = 8;
  let last = camera.position.x;
  let fastest = 0;
  let nearest = Infinity;
  // Once it has settled beside the row.
  const inRow: number[] = [];
  for (let t = 0; t < 20; t += 1 / 60) {
    pose.z -= 8 / 60;
    view.update(1 / 60, pose, head);
    const { x, z } = camera.position;
    fastest = Math.max(fastest, Math.abs(x - last) * 60);
    last = x;
    for (const b of row) if (b.kind === 'circle') nearest = Math.min(nearest, Math.hypot(x - b.x, z - b.z));
    if (z < -60 && z > -150) inRow.push(x);
  }
  expect(nearest).toBeGreaterThan(1.4);
  expect(fastest).toBeLessThan(1.2);
  // Hardly any swaying from one tree to the next.
  expect(Math.max(...inRow) - Math.min(...inRow)).toBeLessThan(0.1);
});
