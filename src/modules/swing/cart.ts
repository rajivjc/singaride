import { BoxGeometry, BufferAttribute, type BufferGeometry, Color, ConeGeometry, CylinderGeometry, PlaneGeometry, SphereGeometry, TorusGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { skinUv } from './skin.ts';

const WOOD = '#8a5a34';
const DARK = '#5a3820';
const CREAM = '#efe3c4';
const GREEN = '#2c7a5b';
const TIN = '#b9bdc0';
const KOPI = '#4a2412';
const RED = '#d92b3a';

const shade = new Color();

function tinted(geometry: BufferGeometry, colour: string): BufferGeometry {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const n = flat.getAttribute('position').count;
  shade.set(colour);
  flat.setAttribute('color', new BufferAttribute(new Float32Array(n * 3).map((_, i) => shade.toArray()[i % 3]!), 3));
  flat.setAttribute('uv', new BufferAttribute(new Float32Array(n * 2).map((_, i) => skinUv.white[i % 2]!), 2));
  return flat;
}
const box = (w: number, h: number, l: number, x: number, y: number, z: number, colour: string, tilt = 0): BufferGeometry =>
  tinted(new BoxGeometry(w, h, l).rotateX(tilt).translate(x, y, z), colour);
const can = (top: number, bottom: number, h: number, x: number, y: number, z: number, colour: string, sides = 14): BufferGeometry =>
  tinted(new CylinderGeometry(top, bottom, h, sides).translate(x, y, z), colour);

/** A wheel with spokes, that turns across the cart. */
const wheel = (x: number): BufferGeometry[] => [
  tinted(new TorusGeometry(0.5, 0.05, 8, 26).rotateY(Math.PI / 2).translate(x, 0.55, 0.3), DARK),
  tinted(new CylinderGeometry(0.09, 0.09, 0.14, 12).rotateZ(Math.PI / 2).translate(x, 0.55, 0.3), RED),
  ...[0, 1, 2, 3].map((i) => tinted(new BoxGeometry(0.035, 0.96, 0.045).rotateX((i * Math.PI) / 4).translate(x, 0.55, 0.3), CREAM)),
];

/** A tall pot with a long spout. */
const pot = (x: number, z: number, colour: string): BufferGeometry[] => [
  can(0.12, 0.17, 0.42, x, 1.67, z, colour),
  tinted(new SphereGeometry(0.12, 14, 8).scale(1, 0.5, 1).translate(x, 1.88, z), colour),
  tinted(new SphereGeometry(0.035, 8, 6).translate(x, 1.96, z), DARK),
  tinted(new CylinderGeometry(0.022, 0.05, 0.46, 8).rotateZ(-0.62).translate(x + 0.28, 1.73, z), colour),
  tinted(new TorusGeometry(0.12, 0.02, 6, 12, Math.PI).rotateZ(Math.PI / 2).translate(x - 0.15, 1.7, z), DARK),
];

/** A bag of kopi on its string. */
const bag = (x: number, z: number): BufferGeometry[] => [
  tinted(new ConeGeometry(0.1, 0.3, 10).rotateX(Math.PI).translate(x, 1.98, z), KOPI),
  can(0.1, 0.1, 0.05, x, 2.15, z, '#c98a4b', 10),
  can(0.012, 0.012, 0.22, x, 2.28, z, RED, 5),
];

const sign = (turn: number, x: number, z: number): BufferGeometry => {
  const flat = new PlaneGeometry(1.5, 0.375).rotateY(turn).translate(x, 2.72, z).toNonIndexed();
  const uv = flat.getAttribute('uv');
  const out: number[] = [];
  for (let i = 0; i < uv.count; i++) out.push(...skinUv.sign(uv.getX(i), 1 - uv.getY(i)));
  flat.setAttribute('uv', new BufferAttribute(new Float32Array(out), 2));
  flat.setAttribute('color', new BufferAttribute(new Float32Array(uv.count * 3).fill(1), 3));
  return flat;
};

/** A kopi uncle's pushcart, as large as life. It looks towards -z and stands on 0. */
export function kopiCart(): BufferGeometry {
  const parts: BufferGeometry[] = [
    // The box, with panels, a shelf and a counter.
    box(1.16, 0.72, 2.1, 0, 0.98, 0, GREEN),
    ...[-1, 1].flatMap((s) => [-0.68, 0, 0.68].map((z) => box(0.03, 0.5, 0.56, s * 0.585, 0.98, z, CREAM))),
    ...[-1, 1].map((s) => box(0.9, 0.5, 0.03, 0, 0.98, s * 1.06, CREAM)),
    box(1.44, 0.07, 2.36, 0, 1.38, 0, WOOD),
    box(1.24, 0.07, 2.18, 0, 0.6, 0, DARK),
    // Legs at the front, wheels in the middle, handles at the back.
    ...[-1, 1].map((s) => box(0.08, 0.6, 0.08, s * 0.5, 0.3, -0.92, DARK)),
    ...wheel(-0.68), ...wheel(0.68),
    ...[-1, 1].map((s) => box(0.06, 0.06, 0.8, s * 0.48, 1.22, 1.4, WOOD)),
    box(1.02, 0.06, 0.06, 0, 1.22, 1.78, WOOD),
    // Four posts and a striped awning.
    ...[-1, 1].flatMap((s) => [-1, 1].map((e) => box(0.06, 1.12, 0.06, s * 0.62, 1.94, e * 1.08, WOOD))),
    ...Array.from({ length: 9 }, (_, i) => [-1, 1].map((s) => {
      const z = -1.24 + i * 0.31;
      return tinted(new BoxGeometry(0.98, 0.04, 0.31).rotateZ(s * -0.32).translate(s * 0.46, 2.62, z), i % 2 ? CREAM : RED);
    })).flat(),
    ...Array.from({ length: 9 }, (_, i) => [-1, 1].map((s) => box(0.03, 0.16, 0.31, s * 0.925, 2.4, -1.24 + i * 0.31, i % 2 ? CREAM : RED))).flat(),
    ...pot(-0.25, -0.75, TIN), ...pot(-0.25, -0.32, '#d8d2c0'),
    // Cups, tins and the sock that the kopi goes through.
    ...[0, 1, 2].flatMap((i) => [0, 1].map((k) => can(0.075, 0.055, 0.1, 0.35, 1.47 + k * 0.1, -0.85 + i * 0.2, CREAM, 10))),
    ...[0, 1, 2].map((i) => can(0.085, 0.085, 0.2, -0.35, 1.52, 0.2 + i * 0.22, i % 2 ? '#2f6fb0' : RED, 12)),
    can(0.17, 0.17, 0.3, 0.25, 1.56, 0.55, TIN, 16),
    tinted(new ConeGeometry(0.12, 0.34, 12).rotateX(Math.PI).translate(0.25, 1.86, 0.55), '#a8794c'),
    ...[-0.8, -0.35, 0.1, 0.55].flatMap((z) => bag(0.78, z)), ...[-0.6, -0.15, 0.3, 0.75].flatMap((z) => bag(-0.78, z)),
    // Its name, for both sides of the street and for whoever comes after it.
    ...[-1, 1].map((s) => box(0.05, 0.42, 1.56, s * 0.3, 2.94, 0, DARK)),
    sign(Math.PI / 2, 0.33, 0).translate(0, 0.22, 0), sign(-Math.PI / 2, -0.33, 0).translate(0, 0.22, 0),
    box(1.56, 0.42, 0.05, 0, 2.94, 1.1, DARK), box(1.56, 0.42, 0.05, 0, 2.94, -1.1, DARK),
    sign(0, 0, 1.13).translate(0, 0.22, 0), sign(Math.PI, 0, -1.13).translate(0, 0.22, 0),
  ];
  return mergeGeometries(parts)!;
}
