/** PARKROYAL COLLECTION Pickering: three glass blocks on tall columns, over and between terraces that swell like weathered rock. */
import type { Site } from '../generic.ts';
import type { Mesh, Paint, V3 } from '../mesh.ts';
import { inset, orient, type P, type Ring } from '../shape.ts';
import { fins, lobby, lowest, screen } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { DARK, LEAVES, ball, paint } from './kit.ts';

const GLASS: Paint = paint('#93aabb', 'sheer', 'aluminium', 31);
const BACK: Paint = paint('#4d565b', 'curtain', 'charcoal', 32);
const TRIM = paint('#aab2b6', 'metal');
/** Dark, grey-brown layers. */
const STRATA: Paint[] = ['#6e665c', '#5b544c', '#7b7267', '#655d54'].map((c) => paint(c));
const PILLAR = paint('#a0978a');
const TRUNK = paint('#75614a');
/** Darker, duller leaves than on the trees, as on shaded ledges. */
const CREEPER: Paint = paint('#3f5a2e', 'planting', 'moss');
const VINE: Paint = paint('#66703c', 'planting', 'olive');
/** Heights above the ground. */
const FOOT = 9;
const DECK = 21;
const BLOCK = 38;
const TOP = 89;
/** Length along Upper Pickering Street and depth towards the park. */
const LONG = 155.8;
const DEEP = 33.2;
const WINGS: P[] = [[3, 24], [67, 88], [131.5, 152.5]];

/**
 * A clump of shrubs on a ledge with creepers hanging from it in a ragged curtain.
 * `at` places a point by its distance along the ledge, out from it and up.
 */
function thicket({ mesh, details }: Site, at: (along: number, out: number, up: number) => V3, size: number, drop: number, n: number, yaw: number): void {
  const half = 4.2 * size;
  ball(mesh, at(-half * 0.25, -0.7, 0.6 * size), [half * 0.75, 1.5 * size, 1.6], CREEPER, yaw, 6);
  ball(details, at(half * 0.5, -0.6, 0.3 * size), [half * 0.5, 1 * size, 1.3], CREEPER, yaw, 6);
  // Many fine strands. Most are short, and a few reach nearly to the floor below.
  const strands = Math.round(half * 4.4);
  for (let i = 0; i < strands; i++) {
    const m = -half + (half * 2 * (i + 0.5)) / strands + 0.12 * Math.sin(i * 5.1 + n);
    const mixed = Math.abs(Math.sin(i * 2.4 + n * 1.3) * Math.sin(i * 0.9 + n * 2.1));
    const long = drop * (0.12 + 0.95 * mixed);
    const wide = 0.13 + 0.09 * Math.abs(Math.sin(i * 3.7 + n));
    const out = 0.35 + 0.2 * Math.sin(i * 1.9);
    mesh.panel(at(m + 0.03, out + 0.1, -long), at(m - 0.03, out + 0.1, -long), at(m - wide, out, 0.4), at(m + wide, out, 0.4), i % 4 ? CREEPER : VINE);
  }
}

/** A low, ragged line of leaves along the edge of a ledge. `at` takes the share of the way along, how far out, and the height. */
function fringe(mesh: Mesh, at: (t: number, out: number, up: number) => V3, pieces: number, n: number): void {
  for (let i = 0; i < pieces; i++) {
    const [a, b] = [i / pieces, (i + 1) / pieces];
    const hang = (k: number): number => -0.25 - 0.55 * Math.abs(Math.sin(k * 1.7 + n) * Math.sin(k * 0.6 + n * 2));
    const rise = (k: number): number => 0.35 + 0.45 * Math.abs(Math.sin(k * 1.1 + n * 1.4));
    mesh.panel(at(b, 0.2, hang(i + 1)), at(a, 0.2, hang(i)), at(a, 0.05, rise(i)), at(b, 0.05, rise(i + 1)), CREEPER);
    mesh.panel(at(b, 0.05, rise(i + 1)), at(a, 0.05, rise(i)), at(a, -1.3, 0.1), at(b, -1.3, 0.1), CREEPER);
  }
}

function parkroyal(site: Site): void {
  const { mesh, details } = site;
  const u: P = [0.877, 0.4805];
  const yaw = Math.atan2(u[1], u[0]);
  /** `s` runs along the street, `d` runs from the back towards the park. */
  const at = (s: number, d: number): P => [179.75 + u[0] * s + u[1] * d, 142.42 + u[1] * s - u[0] * d];
  const block = (s0: number, s1: number, d0: number, d1: number): Ring => orient([at(s0, d0), at(s1, d0), at(s1, d1), at(s0, d1)]);
  const whole = block(0, LONG, 0, DEEP);
  const ground = lowest(site, whole);
  const y = (h: number): number => ground + h;

  lobby(site, whole, { height: FOOT, back: 5, stone: '#a58a68', gap: 10.4, radius: 0.6, column: PILLAR, doors: 2, canopy: '#6e665c' });

  // The podium: slabs whose edges swell and sink, each a little out of step with the one below.
  const swell = (t: number, h: number): number =>
    2.4 + 2.1 * Math.sin(t * 0.082 + h * 0.16) + 1.5 * Math.sin(t * 0.19 - h * 0.31) + 0.5 * Math.sin(t * 0.4 + h * 0.5);
  const edge = (h: number, less: number): Ring => {
    const out: Ring = [];
    for (let s = 0; s < LONG; s += 8) out.push(at(s, -(swell(s + 400, h) - less) * 0.35));
    for (let d = 0; d < DEEP; d += 4) out.push(at(LONG + (swell(200 + d, h) - less) * 0.5, d));
    for (let s = LONG; s > 0; s -= 3.2) out.push(at(s, DEEP + swell(s, h) - less));
    for (let d = DEEP; d > 0; d -= 4) out.push(at(-(swell(300 + d, h) - less) * 0.5, d));
    return orient(out);
  };
  mesh.walls(inset(whole, 3), y(FOOT), y(DECK), DARK);
  // Three bundles of thin layers, with an open, planted floor between them.
  [9, 13.4, 17.8].forEach((base, bundle) => {
    [[0, 0.7, 0.9], [0.75, 0.7, 0], [1.5, 0.8, 0.5], [2.35, 0.55, 1.4]].forEach(([from, tall, less], k) => {
      const ring = edge(base + from! * 1.6, less!);
      mesh.walls(ring, y(base + from!), y(base + from! + tall!), STRATA[(k + bundle) % 4]!);
      mesh.floor(ring, y(base + from! + tall!), STRATA[(k + 1) % 4]!);
      mesh.floor(ring, y(base + from!), STRATA[1]!, [], true);
    });
    fringe(mesh, (t, out, up) => {
      const [x, z] = at(1 + t * (LONG - 2), DEEP + swell(1 + t * (LONG - 2), base + 2.35 * 1.6) - 1.4 + out);
      return [x, y(base + 2.95 + up), z];
    }, 64, bundle);
    // Plants gather in a few uneven thickets, with bare rock between them.
    let s = 4 + bundle * 5;
    for (let n = 0; s < LONG - 4; n++) {
      const big = 0.5 + 0.5 * Math.abs(Math.sin(n * 2.3 + bundle * 1.9));
      thicket(site, (t, out, h) => {
        const [x, z] = at(s + t, DEEP + swell(s + t, base + 2.4) - 0.4 + out);
        return [x, y(base + 2.9 + h), z];
      }, big, bundle ? 4.2 * big : 2.2 * big, n + bundle * 7, yaw);
      s += 7 + big * 5 + 5 * Math.abs(Math.sin(n * 1.7 + bundle));
    }
  });
  mesh.floor(edge(DECK, 1.2), y(DECK), paint('#8a8478', 'roof'));

  // Rooms along the back, behind the hanging gardens.
  const spine = block(3, 152.5, 1, 11);
  mesh.walls(spine, y(DECK), y(TOP - 6), BACK);
  mesh.floor(spine, y(TOP - 6), paint('#a9aba8', 'roof'));
  for (const s of [32, 54, 96, 118]) mesh.box(...at(s, 6), u[0], u[1], 7, 5, y(TOP - 6), y(TOP - 3), TRIM);

  // Plain glass blocks, held clear of the podium on round columns.
  for (const [s0, s1] of WINGS) {
    const wing = block(s0, s1, 10, DEEP - 0.5);
    mesh.walls(wing, y(BLOCK), y(TOP - 2.5), GLASS);
    mesh.floor(wing, y(BLOCK), paint('#7d776d', 'metal'), [], true);
    mesh.floor(wing, y(TOP - 2.5), paint('#a9aba8', 'roof'));
    screen(mesh, wing, y(TOP - 2.5), y(TOP), GLASS);
    fins(details, wing, y(BLOCK), y(TOP), 3, 0.12, TRIM, 0.08);
    for (const s of [s0 + 2.6, (s0 + s1) / 2, s1 - 2.6]) {
      for (const d of [14, 22, 30]) {
        const [x, z] = at(s, d);
        mesh.turned(x, z, [[0.85, y(DECK)], [0.85, y(BLOCK)]], 12, PILLAR);
      }
    }
  }

  // Gardens every four floors: deep scoops that run out to the front of the glass at either end.
  const bays: P[] = [[WINGS[0]![1], WINGS[1]![0]], [WINGS[1]![1], WINGS[2]![0]]];
  bays.forEach(([s0, s1], bay) => {
    [36, 48, 60, 72].forEach((h, level) => {
      const phase = level * 1.7 + bay * 2.6;
      const front = (t: number, layer: number): number => {
        const scoop = Math.sin(Math.PI * t) ** 0.8;
        return 32 - scoop * (8 + 2.5 * Math.sin(phase)) + scoop * (4.4 * Math.sin(t * 8 + phase) + 1.7 * Math.sin(t * 15 + phase + layer * 0.9));
      };
      const slab = (layer: number, less: number): Ring => {
        const n = 20;
        const curve = Array.from({ length: n + 1 }, (_, i): P => at(s0 + ((s1 - s0) * i) / n, front(i / n, layer) - less));
        return orient([at(s1, 10.5), at(s0, 10.5), ...curve]);
      };
      [[-2.7, 0.8, 2.6], [-1.85, 0.8, 0.9], [-1, 0.8, 1.6], [-0.15, 1.1, 0]].forEach(([from, tall, less], layer) => {
        const ring = slab(layer, less!);
        mesh.walls(ring, y(h + from!), y(h + from! + tall!), STRATA[(layer + level) % 4]!);
        mesh.floor(ring, y(h + from! + tall!), layer === 3 ? LEAVES : STRATA[1]!);
        mesh.floor(ring, y(h + from!), STRATA[1]!, [], true);
      });
      const wide = s1 - s0;
      fringe(mesh, (t, out, up) => {
        const [x, z] = at(s0 + wide * t, front(t, 3) + out);
        return [x, y(h + 0.95 + up), z];
      }, 24, level + bay * 4);
      // Three thickets of different sizes, each trailing down towards the garden below.
      [0.16, 0.47, 0.8].forEach((t0, i) => {
        const n = i + level * 3 + bay * 5;
        const t = t0 + 0.07 * Math.sin(n * 2.9);
        const big = 0.55 + 0.6 * Math.abs(Math.sin(n * 1.9 + 0.6));
        thicket(site, (along, out, up) => {
          const k = Math.min(0.98, Math.max(0.02, t + along / wide));
          const [x, z] = at(s0 + wide * k, front(k, 3) - 0.2 + out);
          return [x, y(h + 0.9 + up), z];
        }, big, 4 + 5 * big, n, yaw);
      });
      for (let i = 0; i < 4; i++) {
        const n = i * 7 + level * 3 + bay;
        const t = 0.14 + i * 0.23 + 0.06 * Math.sin(n);
        const [x, z] = at(s0 + wide * t, front(t, 3) - 3.6);
        const tall = 3.4 + (n % 5) * 0.9;
        const wideness = 1.9 + (n % 4) * 0.5;
        details.turned(x, z, [[0.16, y(h + 0.9)], [0.1, y(h + tall)]], 5, TRUNK);
        ball(mesh, [x, y(h + tall + 0.6), z], [wideness, 1.2, wideness], LEAVES, n, 6);
        ball(details, [x + 0.9, y(h + tall + 1.5), z + 0.5], [wideness * 0.65, 0.9, wideness * 0.65], LEAVES, n + 1, 6);
      }
    });
  });

  // The pool deck, with painted birdcages for sitting in, hanging over the edge.
  mesh.floor(block(26, 130, 25.5, 30), y(DECK + 0.12), paint('#4f8f9c', 'metal'));
  mesh.floor(block(26, 65, 12, 22), y(DECK + 0.1), LEAVES);
  mesh.floor(block(90, 130, 12, 22), y(DECK + 0.1), LEAVES);
  for (const [s, colour] of [[34, '#d08a2e'], [56, '#4f8f9c'], [99, '#b8523a'], [121, '#d08a2e']] as const) {
    const [x, z] = at(s, DEEP + 0.2);
    const bar = paint(colour, 'metal');
    const shape: P[] = [[2, 0.2], [2.3, 1.6], [2.2, 3], [1.5, 4.3], [0.6, 5.1], [0.45, 6], [0.65, 6.5]];
    mesh.turned(x, z, [[2, y(DECK)], [2, y(DECK + 0.25)], [0, y(DECK + 0.25)]], 14, bar);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      details.tube(shape.map(([r, h]): V3 => [x + Math.cos(a) * r, y(DECK + h), z + Math.sin(a) * r]), 0.05, 3, bar);
    }
    for (const [r, h] of [[2.3, 1.6], [1.5, 4.3], [0.45, 6]] as P[]) {
      details.tube(Array.from({ length: 15 }, (_, i): V3 => [x + Math.cos((i / 14) * Math.PI * 2) * r, y(DECK + h), z + Math.sin((i / 14) * Math.PI * 2) * r]), 0.05, 3, bar);
    }
    ball(details, [x, y(DECK + 0.6), z], [1.5, 0.45, 1.5], paint('#c98a3a'), 0, 8);
  }
}

export default {
  models: [{ name: 'PARKROYAL COLLECTION Pickering', tile: '114_116', build: parkroyal }],
  corrections: {
    '511716ad': { hide: true, why: 'PARKROYAL COLLECTION Pickering is modelled by hand. The map guesses 28 m for the whole block' },
  },
} satisfies Landmark;
