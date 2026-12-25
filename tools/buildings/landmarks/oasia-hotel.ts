/** Oasia Hotel Downtown: a rounded tower in dull red mesh, half swallowed by climbers, with tall openings cut through it. */
import type { Site } from '../generic.ts';
import type { V3 } from '../mesh.ts';
import { centroid, inset, type P } from '../shape.ts';
import { around, lobby, lowest } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { LEAVES, ball, paint, resample } from './kit.ts';

const REDS = ['#8c5a55', '#99665f', '#7e504c', '#a3736a', '#86605a'].map((c) => paint(c, 'louvred', 'charcoal', 5));
const FRAME = paint('#84524c');
const BACK = paint('#3f3634');
const VINES = [paint('#566b3f', 'planting', 'olive'), paint('#66743f', 'planting', 'olive'), paint('#4a5f38', 'planting', 'planting')];
/** Heights above the ground. */
const LOBBY = 9;
const TERRACE = 150;
const TOP = 190;
const ROW = 6;
/** The tall openings: from, to, and whether they face along the long sides. */
const OPENINGS: [number, number, boolean][] = [[45, 69, false], [57, 87, true], [99, 123, false], [111, 141, true]];

/** Slow, smooth change round the tower and up it, so that the green grows in drifts. */
const drift = (turn: number, y: number, k: number): number =>
  Math.sin(turn * 2 + k) * 0.4 + Math.sin(turn * 5 + k * 2.3 + y * 0.05) * 0.35 + Math.sin(turn * 11 - y * 0.09 + k) * 0.25;

function oasia(site: Site): void {
  const { mesh, details } = site;
  const ring = site.city.outline('114_112', '164d90bb');
  const ground = lowest(site, ring);
  const c = centroid(ring);
  lobby(site, ring, { height: LOBBY, back: 3, stone: '#b9a58c', gap: 8, radius: 0.6, column: FRAME, canopy: '#8a463e' });

  /** The tower closes in towards its top like the end of an egg. */
  const taper = (y: number): number => {
    const t = Math.max(0, (y - TERRACE + 14) / (TOP - TERRACE + 20));
    return Math.max(0.3, (1 - t ** 2.4) ** (1 / 2.2));
  };
  const spots = around(ring, 3.6);
  const at = (i: number, end: number, y: number, out: number): V3 => {
    const { at: [x, z], side: { t, n, length } } = spots[i]!;
    const half = length > 3.6 * 1.6 ? length / Math.round(length / 3.6) / 2 : 1.95;
    const k = taper(y);
    return [c[0] + (x + t[0] * half * end - c[0]) * k + n[0] * out, ground + y, c[1] + (z + t[1] * half * end - c[1]) * k + n[1] * out];
  };
  const long = spots.reduce((a, b) => (b.side.length > a.side.length ? b : a)).side.t;
  const open = (i: number, y: number): boolean => {
    const { at: [x, z], side: { t, n } } = spots[i]!;
    const across = Math.abs((x - c[0]) * t[0] + (z - c[1]) * t[1]);
    const along = Math.abs(n[0] * long[0] + n[1] * long[1]);
    const facing = along < 0.4;
    return (along < 0.2 || along > 0.98) && across < 7.5 && OPENINGS.some(([from, to, sides]) => sides === facing && y >= from && y < to);
  };

  // The rooms, seen dark through the openings, and the gardens on the floor of each.
  const core = inset(ring, 7);
  mesh.walls(core, ground + LOBBY, ground + TERRACE, paint('#2f3639', 'louvred', 'charcoal', 6));
  for (const [from, to] of OPENINGS) {
    mesh.floor(inset(ring, 0.3), ground + from, paint('#6d6459', 'roof'));
    mesh.floor(inset(ring, 0.3), ground + to, BACK, [], true);
    resample(inset(ring, 3.4), 16).forEach(([x, z], i) => {
      mesh.turned(x, z, [[0.16, ground + from], [0.1, ground + from + 5]], 5, paint('#75614a'));
      ball(mesh, [x, ground + from + 5 + (i % 3), z], [2, 1.7, 2], LEAVES, i, 6);
    });
  }

  for (let y = LOBBY; y < TERRACE; y += ROW) {
    const top = Math.min(y + ROW, TERRACE);
    spots.forEach((_, i) => {
      if (open(i, y + 1)) return;
      mesh.panel(at(i, -1, y, 0), at(i, 1, y, 0), at(i, 1, top, 0), at(i, -1, top, 0), REDS[(i * 7 + Math.round(y / ROW) * 3) % 5]!);
      if (OPENINGS.some(([from, to]) => y + ROW > from && y < to)) mesh.quad(at(i, 1, y, -0.3), at(i, -1, y, -0.3), at(i, -1, top, -0.3), at(i, 1, top, -0.3), BACK);
    });
  }

  // Climbers in uneven strips: all the way up at the corners, lower and thinner in the middle of each face.
  const strips = 3;
  spots.forEach(({ at: [x, z], side: { t } }, i) => {
    const across = Math.abs((x - c[0]) * t[0] + (z - c[1]) * t[1]);
    const corner = Math.min(1, across / 13);
    const turn = Math.atan2(z - c[1], x - c[0]);
    for (let k = 0; k < strips; k++) {
      const n = i * strips + k;
      const [l, r] = [-1 + (2 * k) / strips, -1 + (2 * (k + 1)) / strips];
      const limit = 88 + corner * 85 + drift(turn + k * 0.09, 0, 1) * 26 + Math.sin(n * 2.4) * 7;
      for (let y = LOBBY, j = 0; y < limit; j++) {
        const tall = 6 + 4 * Math.abs(Math.sin(n * 1.9 + j * 2.7));
        const end = Math.min(y + tall, limit, TERRACE + 14);
        const bare = drift(turn + k * 0.05, y, 4) + Math.sin(n * 3.1 + j * 1.7) * 0.35 > 1.3 - (y / TERRACE) * 0.75 * (1.3 - corner * 0.6);
        if (end - y > 1 && !bare && !open(i, y + 1) && !open(i, end - 1)) {
          const vine = VINES[(n * 5 + j * 2) % 3]!;
          const out = 0.3 + 0.35 * Math.abs(Math.sin(n * 4.3 + j));
          const thin = end >= limit - 0.1 ? 0.22 : 0;
          mesh.panel(at(i, l, y - 0.4, out), at(i, r, y - 0.4, out), at(i, r - thin, end, out * 0.7), at(i, l + thin, end, out * 0.7), vine);
          if ((n + j) % 2) ball(details, at(i, (l + r) / 2, (y + end) / 2, out), [0.95, tall * 0.5, 0.5], vine, Math.atan2(t[1], t[0]), 4);
        }
        y = Math.max(end, y + 1);
        if (y >= TERRACE + 14) break;
      }
    }
  });

  // The crown: the same mesh, open to the sky, with some panels left out.
  const rows = 9;
  const height = (r: number): number => TERRACE + ((TOP - TERRACE) * r) / rows;
  for (let r = 0; r < rows; r++) {
    const [y0, y1] = [height(r), height(r + 1)];
    spots.forEach(({ at: [x, z], side: { t, n } }, i) => {
      const [a, b, d, e] = [at(i, -1, y0, 0), at(i, 1, y0, 0), at(i, 1, y1, 0), at(i, -1, y1, 0)];
      mesh.tube([a, e], 0.16, 3, FRAME);
      mesh.tube([a, b], 0.2, 3, FRAME);
      // A tall pointed gap in the middle of each face shows the sky through the crown.
      const across = Math.abs((x - c[0]) * t[0] + (z - c[1]) * t[1]);
      const turned = Math.abs(n[0] * long[0] + n[1] * long[1]);
      if ((turned < 0.2 || turned > 0.98) && across < 7 * Math.sin(Math.PI * Math.min(1, (r + 1.5) / rows))) return;
      const red = REDS[(i * 3 + r) % 5]!;
      mesh.panel(a, b, d, e, red);
      mesh.panel(b, a, e, d, red);
    });
  }
  spots.forEach((_, i) => mesh.tube([at(i, -1, TOP, 0), at(i, 1, TOP, 0)], 0.35, 4, FRAME));

  // A garden and a pool stand on the terrace inside it.
  mesh.floor(ring.map(([x, z]): P => [c[0] + (x - c[0]) * taper(TERRACE), c[1] + (z - c[1]) * taper(TERRACE)]), ground + TERRACE, LEAVES);
  resample(inset(ring, 9), 9).forEach(([x, z], i) => {
    mesh.turned(x, z, [[0.2, ground + TERRACE], [0.12, ground + TERRACE + 7]], 5, paint('#75614a'));
    ball(mesh, [x, ground + TERRACE + 8 + (i % 3), z], [2.6, 2, 2.6], LEAVES, i, 8);
  });
}

export default {
  models: [{ name: 'Oasia Hotel Downtown', tile: '114_112', build: oasia }],
  corrections: {
    '164d90bb': { hide: true, why: 'Oasia Hotel Downtown is modelled by hand' },
  },
} satisfies Landmark;
