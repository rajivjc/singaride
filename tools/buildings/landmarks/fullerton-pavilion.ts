/**
 * The Fullerton Pavilion: a squat glass dome in white curved ribs, afloat beside
 * the boardwalk. Two stairs wind up its sides to the roof terrace. Follows the
 * map and photos on Wikimedia Commons; heights are judged by eye.
 */
import type { Site } from '../generic.ts';
import type { V3 } from '../mesh.ts';
import { Face } from '../relief.ts';
import type { P } from '../shape.ts';
import type { Landmark } from './index.ts';
import { groundAt, mix, paint } from './kit.ts';

const WHITE = paint('#dfe1dd');
const GLASS = paint('#7f9aa3', 'curtain', 'white', 14);
const STEEL = paint('#bfc5c6');
const DARK = paint('#3b2a22');
const MIDDLE: P = [93.2, 17.7];
/** Radius and height of the dome from the deck to the terrace. */
const CURVE: P[] = [[10.9, 0], [11.7, 1], [12.2, 2.2], [12.3, 3.3], [11.9, 4.5], [11, 5.6], [9.9, 6.3], [8.6, 6.8]];
/** The door faces the boardwalk. */
const DOOR = Math.PI;

const spin = (a: number, r: number, y: number): V3 => [MIDDLE[0] + Math.cos(a) * r, y, MIDDLE[1] + Math.sin(a) * r];

function dome({ mesh, details }: Site, y: number): void {
  const parts = 40;
  for (let i = 0; i < parts; i++) {
    const [a, b] = [(i / parts) * Math.PI * 2, ((i + 1) / parts) * Math.PI * 2];
    for (let k = 0; k + 1 < CURVE.length; k++) {
      const [[r0, h0], [r1, h1]] = [CURVE[k]!, CURVE[k + 1]!];
      mesh.quad(spin(b, r0, y + h0), spin(a, r0, y + h0), spin(a, r1, y + h1), spin(b, r1, y + h1), GLASS, [0, 0, 0.5, 0.5]);
      // Thin rings between the ribs.
      if (k) details.panel(spin(b, r0 + 0.06, y + h0 - 0.03), spin(a, r0 + 0.06, y + h0 - 0.03), spin(a, r0 + 0.06, y + h0 + 0.03), spin(b, r0 + 0.06, y + h0 + 0.03), STEEL);
    }
    const near = Math.abs(a - DOOR) < 0.2;
    if (!near) mesh.tube(CURVE.map(([r, h]) => spin(a, r + 0.1, y + h)), 0.1, 4, WHITE);
  }
  mesh.floor(Array.from({ length: parts }, (_, i): P => { const [x, , z] = spin((i / parts) * Math.PI * 2, 8.6, 0); return [x, z]; }).reverse(), y + 6.8, paint('#a88c6b'));
  mesh.floor(Array.from({ length: parts }, (_, i): P => { const [x, , z] = spin((i / parts) * Math.PI * 2, 8.6, 0); return [x, z]; }), y + 6.8, paint('#a88c6b'));
  // Terrace rail, a bar and sunshades.
  for (let i = 0; i < parts; i++) {
    const [a, b] = [(i / parts) * Math.PI * 2, ((i + 1) / parts) * Math.PI * 2];
    for (const h of [0.35, 0.7, 1.05]) details.tube([spin(a, 8.5, y + 6.8 + h), spin(b, 8.5, y + 6.8 + h)], h > 1 ? 0.035 : 0.015, 4, STEEL);
    details.tube([spin(a, 8.5, y + 6.8), spin(a, 8.5, y + 7.85)], 0.025, 4, STEEL);
  }
  for (let i = 0; i < 6; i++) {
    const [x, , z] = spin(i * 1.047 + 0.4, 5.6, 0);
    mesh.turned(x, z, [[0.04, y + 6.8], [0.04, y + 9.1]], 5, STEEL);
    mesh.turned(x, z, [[1.5, y + 8.9], [0, y + 9.6]], 6, paint('#e2dccd'));
    mesh.turned(x, z, [[0, y + 8.9], [1.5, y + 8.9]], 6, paint('#b9b2a2'));
  }
  mesh.turned(MIDDLE[0], MIDDLE[1], [[1.9, y + 6.8], [1.9, y + 7.9], [0, y + 7.9]], 16, paint('#6b4a35'));
}

/** A tapering white frame round a dark timber door. */
function door({ mesh }: Site, y: number): void {
  const f = new Face(mesh, [MIDDLE[0] - 13.1, MIDDLE[1] - 2.3], [MIDDLE[0] - 13.1, MIDDLE[1] + 2.3]);
  const w = f.length;
  for (const [u0, u1] of [[0, 0.35], [w - 0.35, w]] as const) f.block(u0, u1, y, y + 3.7, -3, 0, WHITE);
  f.block(-0.15, w + 0.15, y + 3.7, y + 4.05, -3.4, 0.15, WHITE);
  f.flat(0.35, w - 0.35, y, y + 3.7, -0.9, DARK);
  f.glass(1.1, w - 1.1, y, y + 2.5, -0.86, paint('#c99a55', 'curtain', 'white', 3), [2, 1]);
  f.flat(1, w - 1, y + 2.65, y + 3.45, -0.86, paint('#b59a5f'));
}

/** Open steps climb round the dome on each side of the door. */
function stairs({ mesh, details }: Site, y: number): void {
  const count = 36;
  for (const s of [-1, 1]) {
    const turn = (t: number): number => DOOR + s * mix(0.34, 1.62, t);
    const out = (t: number): number => mix(14.6, 11.4, t ** 1.6);
    const wide = 1.7;
    for (let i = 0; i < count; i++) {
      const [t0, t1] = [i / count, (i + 1) / count];
      const h = y + ((i + 1) / count) * 6.8;
      const q = [spin(turn(t0), out(t0) - wide, h), spin(turn(t0), out(t0), h), spin(turn(t1), out(t1), h), spin(turn(t1), out(t1) - wide, h)] as [V3, V3, V3, V3];
      const flip = s < 0;
      const put = (a: V3, b: V3, c: V3, d: V3, p: ReturnType<typeof paint>): void => (flip ? mesh.panel(d, c, b, a, p) : mesh.panel(a, b, c, d, p));
      const low = (v: V3, by: number): V3 => [v[0], v[1] - by, v[2]];
      put(q[0], q[1], q[2], q[3], paint('#c8b28e'));
      put(low(q[1], 0.19), low(q[0], 0.19), low(q[0], 0), low(q[1], 0), WHITE);
      put(low(q[3], 0.3), low(q[2], 0.3), low(q[1], 0.3), low(q[0], 0.3), WHITE);
    }
    for (const side of [0, wide]) {
      const path = Array.from({ length: 19 }, (_, i): V3 => spin(turn(i / 18), out(i / 18) - side, y + (i / 18) * 6.8 + 1));
      mesh.tube(path.map(([a, b, c]) => [a, b - 1, c]), 0.13, 5, WHITE);
      details.tube(path, 0.035, 4, STEEL);
      path.forEach(([a, b, c]) => details.tube([[a, b - 1, c], [a, b, c]], 0.02, 4, STEEL));
    }
  }
}

/** Thin white roofs shade the boardwalk to the pier. */
function covers({ mesh }: Site, y: number): void {
  for (const [a, b, wide] of [[[76, 14], [72.8, 74.2], 3.1], [[89.8, 37.5], [87, 79.6], 3], [[83.1, -8.3], [82.2, 9.6], 2.6]] as [P, P, number][]) {
    const f = new Face(mesh, b, a);
    f.block(0, f.length, y + 4.35, y + 4.5, -wide / 2, wide / 2, WHITE, true);
    f.block(0, f.length, y + 4.2, y + 4.35, -0.1, 0.1, STEEL, true);
    const n = Math.round(f.length / 6);
    for (let i = 0; i <= n; i++) {
      const u = 0.3 + (i / n) * (f.length - 0.6);
      f.block(u - 0.06, u + 0.06, y + 4.2, y + 4.35, -wide / 2, wide / 2, STEEL, true);
      mesh.turned(...f.spot(u, wide / 2 - 0.15), [[0.07, y - 1.5], [0.07, y + 4.35]], 6, STEEL);
    }
  }
}

function pavilion(site: Site): void {
  const y = groundAt(site, MIDDLE[0], MIDDLE[1]);
  dome(site, y);
  door(site, y);
  stairs(site, y);
  covers(site, y);
}

export default {
  models: [{ name: 'The Fullerton Pavilion', tile: '118_115', build: pavilion }],
  corrections: {
    '2fbc23df': { hide: true, why: 'The Fullerton Pavilion, modelled by hand' },
    '3f26bb51': { hide: true, why: 'Boardwalk roof, modelled with the Fullerton Pavilion' },
    '9d1ffbc0': { hide: true, why: 'Boardwalk roof, modelled with the Fullerton Pavilion' },
    a9bf0211: { hide: true, why: 'Boardwalk roof, modelled with the Fullerton Pavilion' },
  },
} satisfies Landmark;
