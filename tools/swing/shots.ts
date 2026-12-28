import type { TimeOfDay } from '../../src/look/evening.ts';

export const FPS = 30;

export interface Shot {
  time: TimeOfDay;
  seconds: number;
  /** East, up and south in the world's own metres. */
  at: [x: number, y: number, z: number];
  /** Degrees clockwise from north. */
  heading: number;
  /** Already in the air when the shot begins. */
  velocity?: [number, number, number];
  through: [x: number, z: number][];
  end?: number;
  /** A view of its own that goes round the otter: degrees from where it faces, metres up and metres away. */
  camera?: { from: [number, number, number]; to: [number, number, number]; seconds: number; fov: number; lift: number };
}

export const SHOTS: Record<string, Shot> = {
  street: {
    time: 'morning', seconds: 11.5, at: [-133, 3.1, 962], heading: 30,
    through: [[-60, 843], [0, 745], [45, 672], [95, 592], [150, 500], [208, 410], [245, 330], [270, 240], [300, 130]],
  },
  gap: {
    time: 'morning', seconds: 6.8, at: [925, 78, 425], heading: 98, velocity: [24, 4, 3],
    through: [[1000, 441], [1060, 447], [1120, 440], [1200, 420]],
  },
  roof: {
    time: 'morning', seconds: 5.8, at: [1125.2, 207, 263.5], heading: 35, velocity: [1.2, 1, -1.8], through: [],
    camera: { from: [95, 1.5, 6.5], to: [42, 0.55, 3.1], seconds: 3.8, fov: 42, lift: 0.42 },
  },
};
