/**
 * The ground floor of a terrace house that is a home, not a shop: double doors with carved
 * half-doors before them, shuttered windows, pots along the covered walk and bamboo blinds.
 */
import { dice } from '../shopfronts/kit.ts';
import type { Site } from './generic.ts';
import { brightness } from './look.ts';
import type { Paint, V3 } from './mesh.ts';
import type { P } from './shape.ts';

export interface Home {
  /** Decides everything left to chance. */
  key: string;
  /** The line of the door, left to right along the outline, in tile metres. */
  a: P;
  b: P;
  /** The line of the pillars. */
  street: { a: P; b: P };
  floor: number;
  head: number;
  wall: string;
  wood: string;
}

const plain = (colour: string): Paint => ({ facade: 'plain', colour });
const FRAME = plain('#d8d2c2');
const DARK = plain('#2c2a27');
const CANE = plain('#b0956a');
const EARTH = plain('#54402f');
const POTS = ['#8c4f38', '#2c4a5c', '#3f5a46', '#a8937a'].map(plain);
const LEAVES = ['#4f7a3a', '#3f6a35', '#6a8f45'].map(plain);

export function home({ mesh, details, blockers }: Site, { key, a, b, street, floor, head, wall, wood }: Home): void {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (long < 2.2) return;
  const roll = dice(key);
  const t: P = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
  const at = (s: number, out: number): P => [a[0] + t[0] * s - t[1] * out, a[1] + t[1] * s + t[0] * out];
  const v = (s: number, out: number, y: number): V3 => { const [x, z] = at(s, out); return [x, floor + y, z]; };
  const flat = (to: typeof mesh, s0: number, s1: number, y0: number, y1: number, out: number, p: Paint): void =>
    to.quad(v(s0, out, y0), v(s1, out, y0), v(s1, out, y1), v(s0, out, y1), p, [0, 0, 0.1, 0.1]);
  const bar = (s0: number, s1: number, y0: number, y1: number, near: number, far: number, p: Paint): void => {
    const [x, z] = at((s0 + s1) / 2, (near + far) / 2);
    details.box(x, z, t[0], t[1], s1 - s0, far - near, floor + y0, floor + y1, p, p, true);
  };
  // Doors of dark wood go with pale shutters.
  const timber = plain(brightness(wood) > 0.6 ? '#6b3f2c' : wood);

  // A dado of darker paint, then the door in the middle and a window either side.
  const m = long < 3.6 ? long * 0.32 : long / 2;
  const [half, tall] = [0.78, 2.45];
  bar(m - half - 0.12, m + half + 0.12, 0, tall + 0.14, 0, 0.07, FRAME);
  flat(mesh, m - half, m + half, 0.02, tall, 0.09, timber);
  for (const s of [m - half / 2, m + half / 2]) for (const [y0, y1] of [[0.25, 0.95], [1.1, 2.25]] as const) flat(details, s - 0.25, s + 0.25, y0, y1, 0.1, plain(shade(timber.colour, 0.8)));
  flat(details, m - 0.015, m + 0.015, 0.02, tall, 0.1, DARK);
  if (roll(1) < 0.6) {
    // The half-doors, lower than a person, let the breeze in when the tall ones stand open.
    for (const w of [-1, 1]) {
      const [l, r] = w < 0 ? [m - half, m - 0.03] : [m + 0.03, m + half];
      flat(details, l, r, 0.32, 1.42, 0.2, timber);
      flat(details, l + 0.1, r - 0.1, 0.9, 1.28, 0.21, plain('#9a7440'));
    }
  }
  flat(details, m - half, m + half, tall + 0.28, tall + 0.5, 0.03, DARK);
  const windows = long < 3.6 ? [long * 0.76] : [(m - half - 0.1) / 2 + 0.02, long - (long - m - half - 0.1) / 2 - 0.02];
  for (const s of windows) {
    const w = Math.min(0.5, (long < 3.6 ? long * 0.24 : (m - half) / 2) - 0.16);
    if (w < 0.25) continue;
    bar(s - w - 0.09, s + w + 0.09, 0.82, 2.4, 0, 0.06, FRAME);
    const open = roll(2) < 0.3;
    flat(mesh, s - w, s + w, 0.9, 2.32, 0.08, open ? DARK : timber);
    if (open) for (let k = 1; k < 6; k++) flat(details, s - w + (w * k) / 3 - 0.014, s - w + (w * k) / 3 + 0.014, 0.9, 2.32, 0.1, FRAME);
    else for (let k = 0; k < 4; k++) flat(details, s - w + 0.07, s + w - 0.07, 1.06 + k * 0.3, 1.11 + k * 0.3, 0.09, DARK);
    flat(details, s - 0.32, s + 0.32, 2.55, 2.78, 0.03, DARK);
  }
  flat(mesh, 0.02, long - 0.02, 0, 0.42, 0.02, plain(shade(wall, 0.8)));

  // A lamp under the ceiling of the walk.
  const depth = Math.hypot(street.a[0] - a[0], street.a[1] - a[1]);
  if (depth > 1.4) {
    const [x, z] = at(m, depth / 2);
    details.box(x, z, t[0], t[1], 0.3, 0.3, head - 0.24, head - 0.02, { facade: 'plain', colour: '#efe2c2', accent: 'lamp' }, undefined, true);
  }

  // Two pots of leaves by the pillars, out of the way of the walk, and one by the door.
  if (depth < 1.4) return;
  const pots: [number, number][] = [[0.42, depth - 0.72], [long - 0.42, depth - 0.72], [m + half + 0.42, 0.34]];
  pots.forEach(([s, out], i) => {
    if (roll(10 + i) < 0.28) return;
    const size = 0.75 + roll(20 + i) * 0.4;
    const [x, z] = at(s, out);
    const r = 0.22 * size;
    details.turned(x, z, [[r * 0.65, floor], [r, floor + 0.36 * size]], 6, POTS[Math.floor(roll(30 + i) * POTS.length)]!);
    details.turned(x, z, [[r, floor + 0.36 * size], [0, floor + 0.37 * size]], 6, EARTH);
    blockers.circles.push([x, z, r, floor - 0.5, floor + 0.9]);
    const leaf = LEAVES[Math.floor(roll(40 + i) * LEAVES.length)]!;
    for (let k = 0; k < 4; k++) {
      const g = (k / 4) * Math.PI * 2 + roll(50 + i) * 6;
      const [c, d] = [Math.cos(g), Math.sin(g)];
      const reach = (0.26 + 0.16 * roll(60 + i * 7 + k)) * size;
      const up = (0.55 + 0.5 * roll(90 + i * 7 + k)) * size;
      const y = floor + 0.34 * size;
      const p = (o: number, h: number, w: number): V3 => [x + c * o - d * w, y + h, z + d * o + c * w];
      for (const f of [0.055, -0.055]) {
        details.quad(p(0, 0, -f * 0.4), p(0, 0, f * 0.4), p(reach * 0.6, up, f), p(reach * 0.6, up, -f), leaf, [0, 0, 0.1, 0.1]);
        const j = details.vertex(p(reach * 0.6, up, -f), [0, 0], leaf);
        details.vertex(p(reach * 0.6, up, f), [0, 0], leaf);
        details.vertex(p(reach, up * 0.82, 0), [0, 0], leaf);
        details.triangle(j, j + 1, j + 2);
      }
    }
  });
  if (roll(3) < 0.42) {
    // Rolled down to just above head height.
    const low = floor + 2.05 + roll(4) * 0.5;
    const line = (s: number, o: number): P => [street.a[0] + (street.b[0] - street.a[0]) * s - t[1] * o, street.a[1] + (street.b[1] - street.a[1]) * s + t[0] * o];
    const [p, q] = roll(5) < 0.5 ? [line(0.09, -0.24), line(0.91, -0.24)] : [line(0.09, -0.24), line(0.5, -0.24)];
    const c = (w: P, y: number): V3 => [w[0], y, w[1]];
    mesh.quad(c(p, low), c(q, low), c(q, head), c(p, head), CANE, [0, 0, 0.1, 0.1]);
    mesh.quad(c(q, low), c(p, low), c(p, head), c(q, head), CANE, [0, 0, 0.1, 0.1]);
    const n = Math.floor((head - low) / 0.3);
    for (let k = 1; k <= n; k++) {
      const y = low + ((head - low) * k) / (n + 1);
      const [e, f] = [[p[0] - t[1] * 0.01, p[1] + t[0] * 0.01], [q[0] - t[1] * 0.01, q[1] + t[0] * 0.01]] as [P, P];
      details.quad(c(e, y), c(f, y), c(f, y + 0.025), c(e, y + 0.025), plain('#8f7549'), [0, 0, 0.1, 0.1]);
    }
    const [x, z] = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    details.box(x, z, t[0], t[1], Math.hypot(q[0] - p[0], q[1] - p[1]), 0.07, low - 0.06, low, plain('#8a6243'));
  }
}

function shade(colour: string, by: number): string {
  const n = parseInt(colour.slice(1), 16);
  return `#${[n >> 16, (n >> 8) & 255, n & 255].map((c) => Math.round(c * by).toString(16).padStart(2, '0')).join('')}`;
}
