import { Color, Vector3 } from 'three';
import { FACE } from './face.ts';
import type { Kind, Sparks } from './sparks.ts';

export type Shape = 'peony' | 'willow' | 'ring' | 'palm' | 'double' | 'face';

const BALL: Kind = { life: 2.7, drag: 1.7, sink: 7, tail: 0.3, width: 1.1, glitter: 0.5 };
/** Long golden threads that hang in the air. */
const WILLOW: Kind = { life: 5.2, drag: 1.15, sink: 7.5, tail: 0.85, width: 0.9, glitter: 0.8 };
const PALM: Kind = { life: 3.4, drag: 1.3, sink: 9, tail: 0.8, width: 1.7, glitter: 0.3 };
const RING: Kind = { life: 2.6, drag: 1.7, sink: 6, tail: 0.22, width: 1.3, glitter: 0.2 };
/** A picture has to stay as it is for a while. */
const PICTURE: Kind = { life: 5.5, drag: 2.4, sink: 1.6, tail: 0.1, width: 4.2, glitter: 0.1 };
const RISE: Kind = { life: 1.5, drag: 0.9, sink: 0, tail: 0.4, width: 1.3, glitter: 0 };
/** A soft glow in the middle, so that a burst lights the air around it. */
const GLOW: Kind = { life: 1.3, drag: 1, sink: 0, tail: 0, width: 1, glitter: 0 };

/** Seconds from the water up to where it opens. */
export const CLIMBS = 1.3;

export interface Shell {
  shape: Shape;
  /** Where it opens, in metres, and how far its sparks get. */
  x: number;
  y: number;
  z: number;
  wide: number;
  colours: readonly [string, string];
  /** How many sparks, of what is usual for it. */
  share: number;
  /** Where the one stands who looks at it. Pictures face there. */
  eye: Readonly<Vector3>;
  /** Straight from the air, without a way up. */
  near?: true;
}
const USUAL: Record<Shape, number> = { peony: 150, willow: 130, ring: 80, palm: 40, double: 190, face: FACE.length };

const from = new Vector3();
const way = new Vector3();
const across = new Vector3();
const up = new Vector3();
const ahead = new Vector3();
const [first, second] = [new Color(), new Color()];

/** Evenly all round, for the i-th of n. */
function round(i: number, n: number, out: Vector3): Vector3 {
  const y = 1 - (2 * i + 1) / n;
  const flat = Math.sqrt(1 - y * y);
  const turn = i * 2.399963;
  return out.set(Math.cos(turn) * flat, y, Math.sin(turn) * flat);
}

/** The streak on the way up. */
export function rise(sparks: Sparks, { x, y, z, colours }: Shell, water: number): void {
  // As fast as it takes to be up there when it opens.
  const far = (1 - Math.exp(-RISE.drag * CLIMBS)) / RISE.drag;
  const slant = 0.12 * (y - water);
  from.set(x + slant * Math.sin(x), water, z + slant * Math.cos(z));
  way.set(x - from.x, y - water, z - from.z).divideScalar(far);
  first.set(colours[0]).lerp(second.set('#ffd9a0'), 0.6);
  for (let i = 0; i < 3; i++) sparks.light(from, way, first, 1.6 - i * 0.45, { ...RISE, tail: 0.2 + 0.25 * i }, 0, CLIMBS + 0.12);
}

/** It opens. */
export function open(sparks: Sparks, { shape, x, y, z, wide, colours, share, eye, near }: Shell): void {
  const n = shape === 'face' ? FACE.length : Math.max(12, Math.round(USUAL[shape] * share));
  first.set(colours[0]);
  second.set(colours[1]);
  from.set(x, y, z);
  // Towards whoever looks, level with the horizon.
  ahead.set(eye.x - x, 0, eye.z - z).normalize();
  across.set(-ahead.z, 0, ahead.x);
  up.set(0, 1, 0);
  const vary = (much: number): number => 1 - much + 2 * much * Math.random();
  const send = (kind: Kind, reach: number, colour: Color, strength: number): void => {
    // The air stops a spark this far out.
    way.multiplyScalar(reach * kind.drag);
    sparks.light(from, way, colour, strength, kind, 0, kind.life * vary(0.14));
  };
  sparks.light(from, way.set(0, 0, 0), first, near ? 0.1 : 0.22, { ...GLOW, width: wide * 2.2 });
  if (shape === 'face') {
    for (const { x: px, y: py, colour } of FACE) {
      way.set(0, 0, 0).addScaledVector(across, px).addScaledVector(up, py);
      second.set(colour);
      way.multiplyScalar(wide * PICTURE.drag);
      sparks.light(from, way, second, 2.6, PICTURE, 0, PICTURE.life * vary(0.05));
    }
    return;
  }
  if (shape === 'ring') {
    const lean = Math.random() * Math.PI;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      way.copy(across).multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a) * Math.cos(lean) * 0.9).addScaledVector(ahead, Math.sin(a) * Math.sin(lean) * 0.9);
      send(RING, wide, first, 2.4);
    }
    for (let i = 0; i < n / 2; i++) send(BALL, wide * 0.42, (round(i, n / 2, way), second), 2);
    return;
  }
  if (shape === 'palm') {
    for (let i = 0; i < n; i++) {
      round(i, n, way);
      way.y = Math.abs(way.y) * 0.8 + 0.15;
      const reach = wide * vary(0.12);
      const [wx, wy, wz] = [way.x, way.y, way.z];
      for (const late of [0, 1, 2]) {
        way.set(wx, wy, wz);
        send({ ...PALM, width: PALM.width * (1 - 0.25 * late) }, reach * (1 - 0.09 * late), first, 2.2 - 0.5 * late);
      }
    }
    return;
  }
  const kind = shape === 'willow' ? WILLOW : BALL;
  const inner = shape === 'double' ? Math.round(n * 0.35) : 0;
  for (let i = 0; i < n - inner; i++) send(kind, wide * vary(shape === 'willow' ? 0.16 : 0.05), (round(i, n - inner, way), i % 5 === 0 ? second : first), shape === 'willow' ? 1.5 : 2.2);
  for (let i = 0; i < inner; i++) send(BALL, wide * 0.5 * vary(0.06), (round(i, inner, way), second), 2.3);
}
