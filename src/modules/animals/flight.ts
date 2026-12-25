import type { Spot } from './spots.ts';

export interface Style {
  /** Metres per second, once under way, and how quickly it gets there. */
  cruise: number;
  push: number;
  /** Speed left when the feet touch, and how hard it brakes. */
  touch: number;
  brake: number;
}

const STEPS = 12;

/** A smooth path through the air, flown at a pace that rises after take-off and falls before landing. */
export class Flight {
  readonly length: number;
  /** Metres flown, and metres per second now. */
  gone = 0;
  speed: number;
  /** Which way it is going now. Not quite a unit vector near corners. */
  readonly way = { x: 0, y: 0, z: -1 };
  readonly at: Spot;
  private readonly points: Spot[] = [];
  private readonly far: number[] = [0];
  private readonly style: Style;
  readonly lands: boolean;
  private i = 0;

  /** With `lands` false it keeps its speed to the end of the path. */
  constructor(through: readonly Spot[], style: Style, lands = true) {
    this.style = style;
    this.lands = lands;
    this.speed = Math.min(style.cruise, 1.2);
    const n = through.length;
    const p = (i: number): Spot => through[Math.min(n - 1, Math.max(0, i))]!;
    for (let i = 0; i < n - 1; i++) {
      for (let s = 0; s < STEPS; s++) this.points.push(curve(p(i - 1), p(i), p(i + 1), p(i + 2), s / STEPS));
    }
    this.points.push({ ...p(n - 1) });
    for (let i = 1; i < this.points.length; i++) {
      const [a, b] = [this.points[i - 1]!, this.points[i]!];
      this.far.push(this.far[i - 1]! + Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z));
    }
    this.length = this.far.at(-1)!;
    this.at = { ...this.points[0]! };
    this.aim(1);
  }

  get left(): number {
    return this.length - this.gone;
  }

  /** Moves along. Returns true once it has arrived. */
  step(dt: number): boolean {
    const { style, far, points } = this;
    let wanted = Math.min(style.cruise, this.speed + style.push * dt);
    if (this.lands) wanted = Math.min(wanted, Math.sqrt(style.touch ** 2 + 2 * style.brake * Math.max(0, this.left)));
    this.speed = Math.max(0.3, wanted);
    this.gone = Math.min(this.length, this.gone + this.speed * dt);
    while (this.i < far.length - 2 && far[this.i + 1]! < this.gone) this.i++;
    const { i, at } = this;
    const [a, b] = [points[i]!, points[i + 1]!];
    const t = (this.gone - far[i]!) / (far[i + 1]! - far[i]! || 1);
    at.x = a.x + (b.x - a.x) * t;
    at.y = a.y + (b.y - a.y) * t;
    at.z = a.z + (b.z - a.z) * t;
    this.aim(1 - Math.exp(-dt * 12));
    return this.gone >= this.length;
  }

  private aim(share: number): void {
    const { way, points, i } = this;
    const [a, b] = [points[i]!, points[i + 1] ?? points[i]!];
    const l = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) || 1;
    way.x += ((b.x - a.x) / l - way.x) * share;
    way.y += ((b.y - a.y) / l - way.y) * share;
    way.z += ((b.z - a.z) / l - way.z) * share;
  }
}

/** Catmull-Rom, with corners rounded by the distance between points so that it never loops back. */
function curve(a: Spot, b: Spot, c: Spot, d: Spot, t: number): Spot {
  const gap = (p: Spot, q: Spot): number => Math.max(0.05, Math.sqrt(Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z)));
  const [t1, t2, t3] = [gap(a, b), gap(a, b) + gap(b, c), gap(a, b) + gap(b, c) + gap(c, d)];
  const u = t1 + (t2 - t1) * t;
  const blend = (p: Spot, q: Spot, from: number, to: number): Spot => {
    const s = (u - from) / (to - from);
    return { x: p.x + (q.x - p.x) * s, y: p.y + (q.y - p.y) * s, z: p.z + (q.z - p.z) * s };
  };
  const [ab, bc, cd] = [blend(a, b, 0, t1), blend(b, c, t1, t2), blend(c, d, t2, t3)];
  return blend(blend(ab, bc, 0, t2), blend(bc, cd, t1, t3), t1, t2);
}
