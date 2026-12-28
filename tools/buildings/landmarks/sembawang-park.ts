/**
 * Beaulieu House in Sembawang Park, and the jetty in front of it.
 *
 * Known: outlines and the line of the jetty from the map. From photos in the National Heritage Board's guide to the
 * Sembawang Heritage Trail: the porch with four columns under a wide flat canopy, the white wall above it with the
 * name, dark bands and a small roof on top, the windowed verandahs with white ironwork, black steps, red tiles on the
 * wings; and the jetty's concrete deck on pairs of piles, green railings and tall lamps. Guessed: all heights, that
 * the front looks north to the sea, the sides and back.
 */
import type { Site } from '../generic.ts';
import type { V3 } from '../mesh.ts';
import { lettering } from '../../hdb/kit.ts';
import { Face, band } from '../relief.ts';
import type { P, Ring } from '../shape.ts';
import { lowest } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { groundAt, paint } from './kit.ts';
import { BLACK, LIME, SOFFIT, Turned, hipped, inTile, type Room } from './sembawang-kit.ts';

const PANES = paint('#5d6b6c', 'colonial');
const IRON = paint('#d9d8d2');
const DOOR = paint('#40392f', 'shutters');
const FLAT = paint('#8f8b82', 'roof');
const LINE = paint('#cfccc2');

/** Its middle and the way its front runs, from west to east. `o` counts to the south, so the front has the least. */
const FRONT = { at: [28397, 49434] as P, u: [0.981, 0.196] as P };
const PORCH: Room = [-11.4, -1.4, -16.8, -9.7];
const EAST: Room = [6.8, 19, -14.2, 1.35];
const WEST: Room = [-20.2, -11.4, -9.6, 4.5];
const BACK: Room = [-12.25, 3.6, 4.5, 16.9];
const SIDE: Room = [3.6, 13.65, -9.8, 10.65];

const FLOOR = 0.95;
const EAVE = 4.3;

/** Rings and bars of white ironwork between two posts. Seen from both sides. */
function ironwork(f: Face, u0: number, u1: number, y: number, out: number): void {
  f.block(u0, u1, y + 0.05, y + 0.12, out - 0.05, out + 0.05, IRON, true);
  f.block(u0, u1, y + 0.9, y + 1, out - 0.07, out + 0.07, IRON, true);
  const n = Math.max(1, Math.round((u1 - u0) / 0.36));
  const step = (u1 - u0) / n;
  for (let i = 0; i < n; i++) {
    const m = u0 + (i + 0.5) * step;
    const c = (r: number, k: number): V3 => f.at(m + Math.cos((k / 6) * Math.PI * 2) * r, y + 0.5 + Math.sin((k / 6) * Math.PI * 2) * r, out);
    for (let k = 0; k < 6; k++) {
      const q = [c(0.155, k), c(0.155, k + 1), c(0.1, k + 1), c(0.1, k)] as const;
      f.mesh.panel(q[0], q[1], q[2], q[3], IRON);
      f.mesh.panel(q[1], q[0], q[3], q[2], IRON);
    }
    for (const [a, b] of [[0.12, 0.35], [0.65, 0.9]] as const) f.block(m - 0.025, m + 0.025, y + a, y + b, out - 0.02, out + 0.02, IRON, true);
  }
}

function house(ring: Ring, site: Site): boolean {
  const { mesh, details } = site;
  const t = new Turned(inTile('110_193')(FRONT.at), FRONT.u);
  const y = lowest(site, ring);
  const [floor, eave] = [y + FLOOR, y + EAVE];
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    const f = new Face(mesh, a, b);
    f.flat(0, f.length, y - 0.4, floor, 0.05, BLACK);
    const [d, o] = t.read([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]);
    const bays = Math.max(1, Math.round(f.length / 1.25));
    if (d < 6.7 && o < -9 && o > -16) {
      // Verandahs and the sides of the porch: white panels below, windows from post to post above.
      f.storey(floor, eave, { bays, wide: f.length / bays - 0.09, low: floor + 1.05, high: eave - 0.4, deep: 0.12, wall: LIME, glass: PANES, panes: [1, 2] });
      ironwork(f.on(details), 0.1, f.length - 0.1, floor, 0.06);
      return;
    }
    if (o < -16) return porch(f, site, floor, eave, y);
    const few = Math.max(1, Math.round(f.length / 2.4));
    f.storey(floor, eave, { bays: few, wide: 1.25, low: floor + 0.9, high: eave - 0.55, deep: 0.14, wall: LIME, glass: PANES, panes: [2, 2] });
  });
  // Tiled wings, and flat roofs with a dark edge between them.
  hipped(mesh, t, EAST, eave, { eave: 0.8, pitch: 0.5 });
  hipped(mesh, t, [WEST[0], WEST[1], -6.4, WEST[3]], eave + 0.35, { eave: 0.5, pitch: 0.5 });
  hipped(mesh, t, BACK, eave, { eave: 0.7, pitch: 0.5 });
  hipped(mesh, t, SIDE, eave - 0.05, { eave: 0.6, pitch: 0.45 });
  mesh.floor(ring, eave + 0.02, FLAT);
  canopy(site, t, [WEST[0] - 0.7, PORCH[0], WEST[2] - 0.8, -6], eave - 0.1);
  canopy(site, t, [PORCH[1], EAST[0], -10.6, -6], eave - 0.1);
  canopy(site, t, [PORCH[0] - 2.4, PORCH[1] + 2.4, PORCH[2] - 1.9, -7], eave + 0.25);
  attic(site, t, eave + 0.45);
  return true;
}

/** A thin flat roof with a dark edge and a pale underside. */
function canopy({ mesh }: Site, t: Turned, [d0, d1, o0, o1]: Room, y: number): void {
  const ring = [t.p(d0, o1), t.p(d1, o1), t.p(d1, o0), t.p(d0, o0)];
  mesh.walls(ring, y, y + 0.24, BLACK);
  mesh.floor(ring, y + 0.24, FLAT);
  mesh.floor(ring, y, SOFFIT, [], true);
}

/** The porch: four round columns, windows on both sides of the door, ironwork, and dark steps with white sides. */
function porch(f: Face, site: Site, floor: number, eave: number, y: number): void {
  const { mesh, details, blockers } = site;
  const third = f.length / 3;
  for (const k of [0, 2]) f.storey(floor, eave + 0.3, { from: k * third, to: (k + 1) * third, bays: 1, wide: third - 0.5, low: floor + 0.1, high: eave - 0.25, deep: 0.5, wall: LIME, glass: PANES, panes: [2, 3], side: BLACK });
  f.storey(floor, eave + 0.3, { from: third, to: 2 * third, bays: 1, wide: third - 0.5, low: floor + 0.02, high: eave - 0.25, deep: 0.9, wall: LIME, glass: DOOR, panes: [3, 2] });
  for (const u of [0, 1, 2, 3]) {
    const [x, z] = f.spot(u * third, 0.1);
    mesh.box(x, z, f.ux, f.uz, 0.62, 0.62, y - 0.2, floor + 0.2, BLACK);
    mesh.turned(x, z, [[0.24, floor + 0.2], [0.21, eave + 0.2]], 14, LIME);
    mesh.box(x, z, f.ux, f.uz, 0.58, 0.58, eave - 0.05, eave + 0.28, LIME, LIME, true);
  }
  for (const k of [0, 2]) ironwork(f.on(details), k * third + 0.3, (k + 1) * third - 0.3, floor, 0.1);
  // Four steps, wide at the foot.
  const rise = FLOOR / 5;
  for (let i = 0; i < 4; i++) {
    const out = 0.3 + (i + 1) * 0.28;
    f.block(third * 0.25 - i * 0.2, f.length - third * 0.25 + i * 0.2, y - 0.2, floor - (i + 1) * rise, 0.05, out, BLACK);
  }
  for (const [u, s] of [[third - 0.1, -1], [2 * third + 0.1, 1]] as const) {
    // White rails that spread out beside the steps, ending in a square post with a pot of flowers.
    const post = f.spot(u + s * 0.5, 1.55);
    mesh.box(...post, f.ux, f.uz, 0.5, 0.5, y - 0.2, y + 1.15, LIME);
    mesh.box(...post, f.ux, f.uz, 0.56, 0.56, y - 0.2, y + 0.35, BLACK);
    details.turned(...post, [[0.13, y + 1.15], [0.2, y + 1.36]], 8, paint('#a4553a'));
    details.turned(...post, [[0.05, y + 1.34], [0.3, y + 1.48], [0.2, y + 1.68], [0.02, y + 1.74]], 8, paint('#a8364a', 'planting'));
    const [a, b] = [f.at(u, floor + 0.95, 0.2), [post[0], y + 1.05, post[1]] as V3];
    details.tube([a, b], 0.06, 6, IRON);
    for (let k = 1; k < 6; k++) {
      const m = a.map((v, i) => v + (b[i]! - v) * (k / 6)) as V3;
      details.tube([[m[0], m[1] - 0.85, m[2]], m], 0.03, 4, IRON);
    }
  }
  const foot = [f.spot(0, 1.7), f.spot(f.length, 1.7), f.spot(f.length, 0), f.spot(0, 0)];
  blockers.rings.push({ points: foot, bottom: y - 0.5, top: floor });
}

/** The white wall above the porch: the name, dark bands, and a small roof that stands out on top. */
function attic(site: Site, t: Turned, y: number): void {
  const { mesh } = site;
  const [d0, d1, o0, o1] = [PORCH[0] + 0.3, PORCH[1] - 0.3, PORCH[2] + 1.6, 1.5];
  const ring = [t.p(d0, o1), t.p(d1, o1), t.p(d1, o0), t.p(d0, o0)];
  mesh.walls(ring, y - 0.4, y + 3.1, LIME);
  band(mesh, ring, y + 1.55, y + 1.72, 0.12, BLACK);
  band(mesh, ring, y + 1.72, y + 1.95, 0.28, BLACK);
  band(mesh, ring, y + 2.55, y + 2.65, 0.1, LINE);
  band(mesh, ring, y + 2.72, y + 3, 0.3, BLACK);
  hipped(mesh, t, [d0, d1, o0, o1], y + 3.25, { eave: 0.75, pitch: 0.14, tiles: paint('#8f8c84', 'tiles') });
  const f = t.face(mesh, [d1, o0], [d0, o0]);
  const third = f.length / 3;
  ['BEAULIEU', '', 'HOUSE'].forEach((words, k) => {
    const [u0, u1] = [k * third + 0.35, (k + 1) * third - 0.35];
    for (const [a, b, c, d] of [[u0, u1, 0.62, 0.69], [u0, u1, 1.25, 1.32], [u0, u0 + 0.07, 0.62, 1.32], [u1 - 0.07, u1, 0.62, 1.32]] as const) f.block(a, b, y + c, y + d, 0, 0.03, BLACK);
    if (words) lettering(mesh, words, ...f.spot((u0 + u1) / 2, 0.01), f, y + 0.74, 0.46, { ...LIME, accent: 'charcoal' }, 2.2);
  });
}

const SEA = 0.8;
const STONE = paint('#8f897b');
const BEAM = paint('#b3aea2');
const PILE = paint('#a29c8f');
const WET = paint('#514d42');
const UNDER = paint('#23292a');
const GREEN = paint('#3f7a5e');
const STEEL = paint('#5f6462');
const LAMP = paint('#efe9d6', 'plain', 'lamp');

/** The edge of the jetty from the east side of its foot, out to the head and back, and what holds each side up. */
const EDGE: P[] = [[28419.6, 49497.6], [28424.4, 49514.4], [28421, 49515.7], [28429.9, 49538], [28432.2, 49539], [28435.1, 49537.8], [28436.3, 49541.2], [28424.4, 49545.4], [28423.2, 49542.5], [28425.2, 49541.9], [28426.2, 49539.4], [28417.3, 49517.1], [28414.2, 49518.2], [28405.1, 49502]];
const ON_STONE = new Set([0, 1, 11, 12]);
const LAMPS: P[] = [[28412.6, 49513.6], [28422.8, 49511.2], [28420.9, 49526.8], [28428.6, 49533.6], [28425.6, 49543.6], [28434.4, 49540.6]];

/**
 * The jetty in the part that lies in one tile. The map builder makes it solid down to the sea, so its piles stand
 * half out of dark walls, which look like the shade below the deck.
 */
function jetty(tile: string): (site: Site) => void {
  return (site) => {
    const { mesh, details, blockers } = site;
    const here = inTile(tile);
    const inside = ([x, z]: P): boolean => x >= 0 && x < 256 && z >= 0 && z < 256;
    for (let i = 0; i + 1 < EDGE.length; i++) {
      const f = new Face(mesh, here(EDGE[i]!), here(EDGE[i + 1]!));
      const g = f.on(details);
      const n = Math.max(1, Math.round(f.length / 2));
      for (let k = 0; k < n; k++) {
        const [u0, u1] = [(k * f.length) / n, ((k + 1) * f.length) / n];
        const middle = f.spot((u0 + u1) / 2, -0.4);
        if (!inside(middle)) continue;
        const y = groundAt(site, ...middle);
        f.block(u0, u1, y - 0.5, y + 0.12, 0, 0.12, BEAM);
        if (ON_STONE.has(i)) f.flat(u0, u1, 0, y - 0.5, 0.06, STONE);
        else {
          f.flat(u0, u1, 0, y - 0.5, 0.04, UNDER);
          if (k % 2 === 0) {
            const c = f.spot((u0 + u1) / 2, 0.02);
            mesh.turned(...c, [[0.33, -1.2], [0.33, SEA + 0.6]], 10, WET);
            mesh.turned(...c, [[0.29, SEA + 0.55], [0.29, y - 0.45]], 10, PILE);
          }
        }
        for (const h of [0.55, 1.1]) f.block(u0, u1, y + h - 0.04, y + h + 0.04, -0.2, -0.12, GREEN, true);
        f.block(u0 - 0.05, u0 + 0.05, y - 0.1, y + 1.14, -0.21, -0.11, GREEN, true);
        for (let b = 1; b < 12; b++) { const u = u0 + ((u1 - u0) * b) / 12; g.block(u - 0.012, u + 0.012, y + 0.12, y + 1.06, -0.172, -0.148, GREEN, true); }
        g.block(u0, u1, y + 0.1, y + 0.14, -0.18, -0.14, GREEN, true);
        blockers.walls.push([...f.spot(u0, -0.16), ...f.spot(u1, -0.16), y - 0.5, y + 1.15]);
      }
    }
    for (const p of LAMPS) {
      const [x, z] = here(p);
      if (!inside([x, z])) continue;
      const y = groundAt(site, x, z);
      mesh.turned(x, z, [[0.1, y - 0.2], [0.07, y + 5.6]], 8, STEEL);
      mesh.box(x, z, 1, 0, 1.3, 0.09, y + 5.55, y + 5.64, STEEL, STEEL, true);
      for (const s of [-0.5, 0.5]) mesh.box(x + s, z, 1, 0, 0.42, 0.26, y + 5.42, y + 5.56, LAMP, STEEL, true);
      blockers.circles.push([x, z, 0.14, y - 0.5, y + 5.6]);
    }
  };
}

const small = (why: string) => ({ height: 3.2, floors: 1, why });

export default {
  models: ['110_193', '111_193'].map((tile) => ({ name: `Beaulieu Jetty in ${tile}`, tile, build: jetty(tile) })),
  corrections: {
    c4fd21a1: { hide: true, why: 'Photos show lawn and a path in front of Beaulieu House, no building' },
    '2f36df9a': small('A low building beside Beaulieu House; the map only guesses its height'),
    '8c2f3a6c': small('A low building behind Beaulieu House; the map only guesses its height'),
    dba7a756: small('A low building in Sembawang Park; the map only guesses its height'),
    '96e15b4a': small('A low building in Sembawang Park; the map only guesses its height'),
  },
  draw(block, site) {
    if (!block.feature.id.startsWith('c567cc2b')) return false;
    return house(block.ring.map(([x, z]): P => [x + site.dx, z + site.dz]), site);
  },
} satisfies Landmark;
