/**
 * Asia Square: two towers of dark blue glass on one long silver base. Each tower is nine
 * glass columns that end at different heights, flecked with short white dashes.
 */
import type { Site } from '../generic.ts';
import type { Paint, V3 } from '../mesh.ts';
import { nearestOn } from '../city.ts';
import { contains, inset, tidy, type P, type Ring } from '../shape.ts';
import { ROOF, entrance, hull, lobby, lowest, rounded, screen, sides, spot } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { DARK, paint } from './kit.ts';

const SHADES = ['#587690', '#5f7f99', '#527089'];
const DASH = paint('#c9d1d4');
const SLOT = paint('#20272d');
const FLOOR = 4.2;
/** The heights of the base's glass ground floor and of its top. */
const [GLASS, BASE] = [5.4, 20];

/** The same number between 0 and 1 each time, for one place on one wall. */
const chance = (a: number, b: number): number => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

function columns(site: Site, tile: string, id: string, heights: number[]): void {
  const { mesh, details, city } = site;
  const cells = heights.map((_, i) => city.outline(tile, id, i));
  const whole = hull(cells.flat());
  const corners = sides(whole).filter((s) => s.length > 15).map((s) => s.a);
  const ground = lowest(site, whole);
  const foot = ground + BASE - 1;
  cells.forEach((cell, i) => {
    const top = ground + heights[i]!;
    const glass: Paint = paint(SHADES[i % 3]!, 'curtain', 'charcoal', 100 + i);
    mesh.walls(cell, foot, top - 6, glass);
    mesh.floor(cell, top - 6, ROOF);
    screen(mesh, cell, top - 6, top, glass);
    mesh.prism(inset(cell, 4), top - 6, top - 2, DARK, ROOF);
    for (const s of sides(cell)) {
      if (s.length < 6 || contains(whole, ...spot(s, s.length / 2, 1.5))) continue;
      const flat = (l0: number, l1: number, y0: number, y1: number, out: number, p: Paint): void => {
        const at = (l: number, y: number): V3 => {
          const [x, z] = spot(s, l, out);
          return [x, y, z];
        };
        mesh.panel(at(l0, y0), at(l1, y0), at(l1, y1), at(l0, y1), p);
      };
      // A dark slot runs up between this column and the next, but not at the tower's corners.
      const atCorner = (q: P): boolean => corners.some((c) => Math.hypot(c[0] - q[0], c[1] - q[1]) < 3);
      if (!atCorner(s.a)) flat(0, 0.9, foot, top - 1, 0.08, SLOT);
      if (!atCorner(s.b)) flat(s.length - 0.9, s.length, foot, top - 1, 0.08, SLOT);
      // White dashes: scattered in the middle of a side, close together near the corners.
      for (let row = 0; foot + (row + 1) * FLOOR < top; row++) {
        const y = foot + row * FLOOR + 1.2;
        for (let k = 0; k * 3 + 4 < s.length; k++) {
          const l = 1.2 + k * 3 + chance(k + i * 9, row) * 0.8;
          const [x, z] = spot(s, l + 1.2);
          const near = Math.min(...corners.map((c) => Math.hypot(c[0] - x, c[1] - z)));
          if (chance(x + row, z) > 0.05 + 0.6 * Math.exp(-near / 8)) continue;
          flat(l, Math.min(s.length - 1, l + 2 + chance(z, row) * 1.6), y, y + 0.75, 0.1, DASH);
        }
      }
    }
  });
  // Thin floor lines close up.
  const lines = paint('#5d7384', 'metal');
  for (const s of sides(whole)) {
    for (let y = foot + FLOOR; y < ground + Math.min(...heights) - 7; y += FLOOR) {
      const [a, b] = [spot(s, 0, 0.06), spot(s, s.length, 0.06)];
      details.quad([a[0], y, a[1]], [b[0], y, b[1]], [b[0], y + 0.12, b[1]], [a[0], y + 0.12, a[1]], lines);
    }
  }
}

/** A pair of revolving doors on each long side, at the spot farthest from any mapped path, since some paths run right through this building. */
function doors(site: Site, glass: Ring, y: number): void {
  const wide = 16;
  for (const s of sides(glass)) {
    if (s.length < 45) continue;
    let best = { l: 0, room: 0 };
    for (let l = wide / 2 + 2; l < s.length - wide / 2 - 2; l += 1.5) {
      const room = Math.min(...[-6, -3, 0, 3, 6].flatMap((k) => {
        const [x, z] = spot(s, l + k, 1.5);
        const [wx, wz] = [x - site.dx, z - site.dz];
        return site.city.streetsNear(wx, wz, 30).filter((o) => o.level === 0).map((o) => nearestOn(o, wx, wz).distance - o.width / 2);
      }));
      if (room > best.room) best = { l, room };
    }
    // A bike needs about this much between the doors and the path.
    if (best.room < 1.5) continue;
    const [a, b] = [spot(s, best.l - wide / 2), spot(s, best.l + wide / 2)];
    entrance(site, { ...s, a, b, length: wide }, y, 3.6, '#c9ccca');
  }
}

/** The base under both towers: a smooth closed band of silver metal, rolled back along its top edge, over a glass ground floor. */
function base(site: Site): void {
  const { mesh } = site;
  const ring = rounded(site.city.outline('117_113', '978cd6c2'), 9, 6);
  const ground = lowest(site, ring);
  lobby(site, ring, { height: GLASS, back: 3.6, stone: '#cfc6b4', gap: 10, radius: 0.45, doors: 0 });
  doors(site, inset(tidy(ring, 0.8), 3.6), ground);
  const silver = paint('#cfd6d8', 'metal');
  const profile: P[] = [[0, GLASS], [0, 15], [0.35, 16.8], [1.2, 18.4], [2.4, 19.5], [4, BASE]];
  const rings = profile.map(([back]) => inset(ring, back));
  profile.slice(1).forEach(([, y1], k) => {
    const y0 = profile[k]![1];
    const [low, high] = [rings[k]!, rings[k + 1]!];
    low.forEach((a, i) => {
      const n = (i + 1) % low.length;
      const [b, c, d] = [low[n]!, high[n]!, high[i]!];
      mesh.panel([a[0], ground + y0, a[1]], [b[0], ground + y0, b[1]], [c[0], ground + y1, c[1]], [d[0], ground + y1, d[1]], silver);
    });
  });
  mesh.floor(rings.at(-1)!, ground + BASE, ROOF);
}

export default {
  models: [
    { name: 'Asia Square base', tile: '117_113', build: base },
    { name: 'Asia Square Tower 1', tile: '117_113', build: (site) => columns(site, '117_113', 'f148b45e', [201, 193, 208, 229, 229, 201, 203, 215, 222]) },
    { name: 'Asia Square Tower 2', tile: '116_113', build: (site) => columns(site, '116_113', 'ac755aa8', [216, 216, 183, 228, 183, 173, 225, 173, 216]) },
  ],
  corrections: {
    f148b45e: { hide: true, why: 'Asia Square Tower 1 is modelled by hand' },
    ac755aa8: { hide: true, why: 'Asia Square Tower 2 is modelled by hand' },
    '978cd6c2': { hide: true, why: 'The base of Asia Square is modelled by hand' },
  },
} satisfies Landmark;
