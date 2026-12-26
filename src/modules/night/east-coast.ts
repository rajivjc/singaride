import { Color } from 'three';
import type { Halo } from '../../look/halos.ts';
import type { Pool } from '../../look/lamps.ts';

/**
 * After dark by the sea in the east. The lamps on Bedok Jetty stand where
 * tools/buildings/landmarks/east-coast-park.ts puts them: in turn down both sides of the walk, and two at
 * its head.
 */
const light = (strength: number): Color => new Color('#ffdfb8').multiplyScalar(strength);
/** The line down the middle of the walk, and of the platform at its head, in world metres. */
const [WALK, HEAD] = [[10041, -2350, 10166.2, -2014.2], [10141.7, -1993, 10198.7, -2014.4]] as const;
const LAMP = 7.5;

type Line = readonly [number, number, number, number];
/** A place `d` metres along a line and `s` to its right. */
function beside([ax, az, bx, bz]: Line, d: number, s: number): [number, number] {
  const length = Math.hypot(bx - ax, bz - az);
  const [ux, uz] = [(bx - ax) / length, (bz - az) / length];
  return [ax + ux * d - uz * s, az + uz * d + ux * s];
}
const long = ([ax, az, bx, bz]: Line): number => Math.hypot(bx - ax, bz - az);

const jetty: [number, number][] = [];
for (let i = 0, d = 38; d < long(WALK) - 12; i += 2, d += 26) jetty.push(beside(WALK, d + 6.5, -3.9));
for (const t of [0.12, 0.88]) jetty.push(beside(HEAD, long(HEAD) * t, 3.7));

export const jettyLamps: readonly Halo[] = jetty.map(([x, z]) => ({ x, y: LAMP, z, size: 3, colour: light(2.6) }));

export const eastFloods: readonly Pool[] = jetty.map(([x, z]) => ({ x, z, radius: 7.5, top: 8, colour: light(1.2) }));
