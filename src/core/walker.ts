import { Vector3 } from 'three';
import type { AppModule } from './module.ts';

/** Stands in when there is no bike module. Arrows or WASD to move, Shift to go fast. */
export function createWalker(): AppModule {
  const keys = new Set<string>();
  const down = (...codes: string[]): number => (codes.some((c) => keys.has(c)) ? 1 : 0);
  const look = new Vector3();

  return {
    id: 'walker',
    order: 100,
    init({ rider, events }) {
      addEventListener('keydown', (e) => keys.add(e.code));
      addEventListener('keyup', (e) => keys.delete(e.code));
      addEventListener('blur', () => keys.clear());
      events.on('spawn', ({ x, y, z, heading }) => {
        rider.position.set(x, y, z);
        rider.heading = heading;
      });
    },
    update(dt, { rider, world, camera }) {
      const p = rider.position;
      const fast = down('ShiftLeft', 'ShiftRight') ? 8 : 1;
      rider.heading += (down('ArrowRight', 'KeyD') - down('ArrowLeft', 'KeyA')) * 1.6 * dt;
      rider.speed = (down('ArrowUp', 'KeyW') - down('ArrowDown', 'KeyS')) * 7 * fast;

      const fx = Math.sin(rider.heading);
      const fz = -Math.cos(rider.heading);
      const x = p.x + fx * rider.speed * dt;
      const z = p.z + fz * rider.speed * dt;
      const ground = world.groundAt(x, z, p.y);
      if (ground) p.set(x, ground.height, z);
      else rider.speed = 0;

      camera.position.set(p.x - fx * 7, p.y + 3, p.z - fz * 7);
      camera.lookAt(look.set(p.x + fx * 6, p.y + 1.2, p.z + fz * 6));
    },
  };
}
