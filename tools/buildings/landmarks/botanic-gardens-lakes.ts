/**
 * Water lilies on Symphony Lake in the Singapore Botanic Gardens: giant pads with upturned rims by the stage,
 * and rafts of small ones along the banks.
 *
 * From photos: shapes and colours. Guessed: which parts of the lake they cover.
 * Positions are SVY21 metres, east then north.
 */
import type { Site } from '../generic.ts';
import type { V3 } from '../mesh.ts';
import type { P } from '../shape.ts';
import type { Landmark } from './index.ts';
import { paint } from './kit.ts';

const [TX, TY] = [101, 128];
const here = ([e, n]: P): P => [e - TX * 256, (TY + 1) * 256 - n];

const GIANT = ['#6f9a4a', '#7ea653', '#678f45'].map((c) => paint(c));
const RIM = paint('#8a6a4c');
const PADS = ['#4f7a42', '#5d8748', '#6d8f4c', '#7b8a48'].map((c) => paint(c));
const PETALS = ['#e6dfe2', '#c9789a'].map((c) => paint(c));

const chance = (n: number): number => {
  const s = Math.sin(n * 12.9898) * 43758.5453;
  return s - Math.floor(s);
};

/** Where the rafts lie, with their half length and half width and the way they stretch. */
const RAFTS: { at: P; long: number; wide: number; turn: number; pads: number }[] = [
  { at: [25938, 32925], long: 17, wide: 4, turn: 0.75, pads: 230 },
  { at: [25892, 32962], long: 13, wide: 4.5, turn: 0.75, pads: 190 },
  { at: [25892, 33012], long: 13, wide: 4, turn: -1.25, pads: 170 },
  { at: [25962, 32938], long: 14, wide: 3.5, turn: -0.95, pads: 170 },
];
const GIANTS: P[] = [[25972, 32918], [25947, 32903]];

/** The lake stands at this height, asked for in tools/map/places/botanic-gardens.json. */
const LEVEL = 2.5;

/** Whether a round thing floats free of the banks. */
const afloat = ({ city, dx, dz }: Site, [x, z]: P, radius: number): boolean =>
  [0, 1, 2, 3, 4, 5].every((i) => city.isWater(x - dx + Math.cos(i * 1.047) * radius, z - dz + Math.sin(i * 1.047) * radius));

function lilies(site: Site): void {
  const { details } = site;
  const taken: [number, number, number][] = [];
  const free = ([x, z]: P, r: number): boolean => afloat(site, [x, z], r + 0.4) && taken.every(([a, b, q]) => Math.hypot(a - x, b - z) > q + r);
  const disc = ([x, z]: P, r: number, y: number, sides: number, turn: number): V3[] =>
    Array.from({ length: sides }, (_, i): V3 => [x + Math.cos(turn - (i / sides) * Math.PI * 2) * r, y, z + Math.sin(turn - (i / sides) * Math.PI * 2) * r]);

  GIANTS.forEach((centre, g) => {
    const c = here(centre);
    for (let i = 0; i < 34; i++) {
      const n = i + g * 100;
      const [a, d] = [n * 2.39996, Math.sqrt((i + 0.5) / 34) * 8];
      const r = 0.45 + 0.6 * chance(n);
      const p: P = [c[0] + Math.cos(a) * d, c[1] + Math.sin(a) * d * 0.7];
      if (!free(p, r)) continue;
      taken.push([...p, r]);
      const y = LEVEL + 0.03;
      const top = GIANT[n % 3]!;
      const inner = disc(p, r, y, 12, n);
      const rim = disc(p, r * 1.05, y + 0.11, 12, n);
      details.floor(inner.map(([x, , z]): P => [x, z]), y, top);
      details.sheet([[...inner, inner[0]!], [...rim, rim[0]!]], RIM, [1, 1], true);
    }
  });

  RAFTS.forEach((raft, k) => {
    const c = here(raft.at);
    const [ux, uz] = [Math.cos(raft.turn), Math.sin(raft.turn)];
    for (let i = 0; i < raft.pads; i++) {
      const n = i + k * 1000 + 500;
      const [a, d] = [n * 2.39996, Math.sqrt((i + 0.5) / raft.pads) * (0.85 + 0.3 * chance(n + 0.3))];
      const [s, t] = [Math.cos(a) * d * raft.long, Math.sin(a) * d * raft.wide];
      const p: P = [c[0] + ux * s - uz * t, c[1] + uz * s + ux * t];
      const r = 0.22 + 0.2 * chance(n + 0.7);
      if (!free(p, r)) continue;
      taken.push([...p, r]);
      const y = LEVEL + 0.025;
      details.floor(disc(p, r, y, 6, n).map(([x, , z]): P => [x, z]), y, PADS[n % 4]!);
      if (n % 17 === 0) details.pyramid(disc([p[0] + r, p[1]], 0.13, y, 5, n).map(([x, , z]): P => [x, z]), y + 0.02, [p[0] + r, y + 0.26, p[1]], PETALS[n % 2]!);
    }
  });
}

export default {
  models: [{ name: 'Botanic Gardens, water lilies on Symphony Lake', tile: `${TX}_${TY}`, build: lilies }],
} satisfies Landmark;
