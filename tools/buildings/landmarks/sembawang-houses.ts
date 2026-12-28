/**
 * The homes of the old naval base at Sembawang: black-and-white houses, the low buildings beside them, the flats of
 * the 1950s, and the hall on Gibraltar Crescent that is known as the Japanese Theatre.
 *
 * Known: outlines from the map; white walls, black timber, wide eaves and long verandahs, the flats' deep window
 * frames, and the hall's low white front with a gabled porch, from photos in the National Heritage Board's guide to
 * the Sembawang Heritage Trail. Guessed: which houses have two floors (all the large ones here), window sizes,
 * and roof shapes. The homes are lived in, so nothing here says who lives where.
 */
import type { Site } from '../generic.ts';
import { Face, band } from '../relief.ts';
import type { P, Ring } from '../shape.ts';
import { lowest } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { paint } from './kit.ts';
import { BLACK, LIME, TILES, hipped, rooms, turnedWith } from './sembawang-kit.ts';

/** Two floors: outlines of 230 square metres and more. */
const HOUSES = new Set(`
  0521da8e 3fc61422 4130ca4f 5c694ce6 68544806 a68f4c20 ab23b16e b91c1d67 e5f8fc73 eae213fb 1072259c 17ca1994 1a689cf5 2f739733 38a197d6 64930013
  988fcd02 9d453653 d09ea53f f5ef8b24 48953924 61ce9cb6 71aa1ddf 7427b1fa 8507a2cb d6099bd0 f0d0f517 2faf7a82 578a7ac7 58a97e3f 5d4fb44f
  77042345 bdcd168d c236d5f7 e119869c 06f90ab0 cfdd34a1 252b060d 43d8cda0 65a14d17 663a2e0c 8a7ff6ec b9c1b3b4 cb2097d9 0e7dd484 0fc2cb7f 1fc51b51
  2a7a5c72 2ef00fec 38242ef6 4fa6c450 4fc52603 57fb7c69 85459075 8606f944 be04eae1 f5b1ea10 f92d66cb fefff310 017b8b45 22659501 2a38d697 3b4fa95d
  671b9fec 6cd7b2fd 9e5dcec6 b2a84305 f8210238 fad2f01b 35f3ab1d 5da1c920 6fe432e8 b1c9cda1 e6c73bcf f8c2ee3d f1cd8209 0d31fdd7 0e2ab3b4 1b70219e
  1e8144d3 2a2e84b4 2e690399 34ca4a2d 92831504 9782778c bed877f0 e503f9d6 1151a310 53f2be5b 7aa55e42 9e86bfc7 b26699f5 d8f9b89c dc358fe2 eda13f0c
  58fecd9a 01a294e1 4e2a7d67 76f5d29b 832189fc aa76bb11 cd31a4bb dde31a9a 3e5ce026 7796da03 911441e7 93cadb15 c3a3feb4 cfe25c07 e4435c80 e5afa635
  e85e157b efd17107 1bd4785b 1e4fe45e 50b5713e 923d4ebb b0c577e1
`.trim().split(/\s+/));
/** One floor, from 90 square metres. */
const LOW = new Set(`
  28e2cd5d 440df1fb 4e5ccf83 520e47e9 5a62154f 7187bdbb a45513d3 a58fc68a d7cf8a38 f39da17c 08a4f815 0bb219d2 218948ea 23a6b7e3 37c1687e a154dd4f
  f4f29ce7 fca82974 3462d81e 4539b434 74bd6f5d 74c41ece 1085714f 5f04c3ce 7b2a33ca 8f868b77 a9ded2ab af61762e c7476823 79057a9a 95833b49 b3a97ffa
  f06ee5b4 f78facc1 953deada a1bdd966 a5bc43ec a8314a29 bfef305a c8a83ab8 1e223074 2820d2ac 35b03713 49442424 4af47e3f 559be9a4 94a688d9 979f97ed
  9ca98c54 b5dc5c9f d6f60b7e f29c3bbf f47633ae 0b815326 15d7d5ce 26eaa16d 2a5e13c3 35720208 6dbe12bf 8bbbee54 9dbba787 c5e3eb3b c8089768 e4e78b52
  fb253700 0fd93873 30ceef2f 62d31166 65c3d6f0 b19b34a2 f4e71e52 39a34b9e 892dff8d ad77743f b78978df
`.trim().split(/\s+/));
/** Garages, stores and quarters. */
const HUTS = new Set(`
  33c0ea8a bf1723a1 e0b7c5c1 f4574588 ff36bcb1 1f8fcd95 367dd8cb b4d0dec3 c67557f4 d432471d 42e94529 6033e140 7b226ded fa90c495 0617b343 31f2248d
  61e9387d 903d3ae7 9d108507 b073c119 ff587a1d 0dd761b1 12e691ce 1cdcc38d 22d753da 34f27957 9b767096 c67d65a5 e69e0886 f83f273d 0443c4e0 33950ff3
  4199b40e 7486818d 81f12288 926ee835 a448336f da710d7c de571ae9 f28634c1 f3fe4e8b 327ba9cf 3e8fb2f6 59176a15 9034b627 98e4d3f5 a43fe1f2 b5f30d02
  bcc6580b ce69d912 dba5ad0a f197a7ec 1f9a59f2 6f4e8705 758050cb 7c286345 a9749d16 ec69130c 1a3dd4e1 9b75eac6 e4108249 066917d0 0851154f 08ebc89c
  1d44b9f6 1dbf4e71 25aba034 4f86eec6 6777446a 7842150a 81ec2e8f 8be02f24 94adae5f ab573aaf c7299f9e dc82956d f2efa134 17a5bf17 47df8004 56442e99
  5f149c0d aa06a036 d71016e5 57eeb019 8a623596 a1bf42bf 19d27ecb 2b0d898e 3de0e67f 4ea27b38 613da997 7f77917b 858221db b0b4353d c17cf30a c9dcd185
  d5c3d1e0 e4898fbb e6f544c6 e858d407 ed8abe05 28d6734f 366e8779 4c9ead58 874305e7 d084ff9d d667b539 52ee7184 ada990d7 6ac94c06 6eb0d1e9 acd82fa8
  e32de36b 04b17725
`.trim().split(/\s+/));
const FLATS = new Set('caef8e3a 780b5e37 631117f6 ad6acd39 0106a483 99369596 c0b3cebd c961ab4f'.split(' '));
const HALL = '01177ffe';

const SHUTTER = paint('#3a3d3b', 'louvred');
const PANES = paint('#46504f', 'colonial');
const CREAM = paint('#d9cfb4');
const FRAME = paint('#e6dfca');
const BROWN = paint('#7c4f40', 'tiles');
const ROOFS = [TILES, paint('#a65a44', 'tiles'), paint('#8c4a3d', 'tiles'), paint('#7d5a4e', 'tiles')];

/** A steady number for a building, so a rebuild gives the same one. */
const pick = (id: string, n: number): number => parseInt(id.slice(0, 6), 16) % n;

function house(ring: Ring, id: string, site: Site, floors: 1 | 2, tall = 3.1): boolean {
  const { mesh } = site;
  const y = lowest(site, ring);
  const foot = y + 0.55;
  const eave = foot + tall * floors + (floors - 1) * 0.25;
  ring.forEach((a, i) => {
    const f = new Face(mesh, a, ring[(i + 1) % ring.length]!);
    f.flat(0, f.length, y - 0.4, foot, 0.04, BLACK);
    const bays = Math.floor(f.length / (floors === 2 ? 2.3 : 2.8));
    if (!bays) return f.flat(0, f.length, foot, eave, 0, LIME);
    const upper = foot + tall + 0.25;
    f.storey(foot, foot + tall, { bays, wide: 1.15, low: foot + 0.95, high: foot + tall - 0.65, deep: 0.1, wall: LIME, glass: (i + pick(id, 5)) % 3 ? SHUTTER : PANES, panes: [2, 2] });
    if (floors === 1) return;
    f.block(0, f.length, foot + tall, upper, 0, 0.09, BLACK);
    // The upper floor: posts, a sill of white panels, and blinds or shutters nearly from post to post.
    const bay = f.length / bays;
    f.storey(upper, eave, { bays, wide: bay - 0.16, low: upper + 0.95, high: eave - 0.42, deep: 0.16, wall: LIME, glass: SHUTTER, panes: [3, 2], side: BLACK });
    f.block(0, f.length, upper + 0.86, upper + 0.96, 0, 0.05, BLACK);
    for (let k = 0; k <= bays; k++) { const u = Math.min(f.length - 0.08, Math.max(0.08, k * bay)); f.post(u - 0.08, u + 0.08, upper, eave, 0, 0.06, BLACK); }
  });
  const t = turnedWith(ring);
  const tiles = ROOFS[pick(id, ROOFS.length)]!;
  const all = rooms(ring, t, floors === 2 ? 2 : 1.6);
  // Each a little lower than the last, so that where two roofs share a slope only one is seen.
  all.forEach((room, i) => hipped(mesh, t, room, eave - i * 0.05, { tiles, eave: floors === 2 ? 1.2 : 0.7, pitch: floors === 2 ? 0.6 : 0.5 }));
  // Over nooks that are too small for a roof of their own.
  mesh.floor(ring, eave - 0.02, tiles);
  return true;
}

function flats(ring: Ring, site: Site): boolean {
  const { mesh } = site;
  const y = lowest(site, ring);
  const [tall, floors] = [3.2, 3];
  const top = y + 0.4 + tall * floors + 0.5;
  for (let i = 0; i < ring.length; i++) {
    const f = new Face(mesh, ring[i]!, ring[(i + 1) % ring.length]!);
    f.flat(0, f.length, y - 0.4, y + 0.4, 0.03, BLACK);
    const bays = Math.floor(f.length / 3.1);
    for (let k = 0; k < floors; k++) {
      const [a, b] = [y + 0.4 + k * tall, y + 0.4 + (k + 1) * tall];
      if (!bays) { f.flat(0, f.length, a, b, 0, CREAM); continue; }
      f.storey(a, b, { bays, wide: 2.3, low: a + 0.75, high: b - 0.45, deep: 0.12, wall: CREAM, glass: PANES, panes: [4, 2] });
      // The deep frames that keep the sun off the windows.
      for (let n = 0; n < bays; n++) {
        const m = (n + 0.5) * (f.length / bays);
        for (const [u0, u1, y0, y1] of [[-1.25, 1.25, b - 0.45, b - 0.33], [-1.25, 1.25, a + 0.63, a + 0.75], [-1.25, -1.13, a + 0.75, b - 0.45], [1.13, 1.25, a + 0.75, b - 0.45]] as const) f.block(m + u0, m + u1, y0, y1, 0, 0.55, FRAME);
      }
    }
    f.flat(0, f.length, top - 0.5, top, 0, CREAM);
  }
  band(mesh, ring, top - 0.3, top, 0.5, FRAME);
  mesh.floor(ring, top, paint('#a9a59b', 'roof'));
  return true;
}

/** One floor of white walls on a dark foot, long rows of small windows, and a porch under a gable towards the road. */
function hall(ring: Ring, site: Site): boolean {
  const { mesh } = site;
  const y = lowest(site, ring);
  const eave = y + 4.1;
  const t = turnedWith(ring);
  const [main, wing] = rooms(ring, t, 4);
  if (!main || !wing) return false;
  // The end of the wing is the side furthest from the middle of the long part.
  const off = (i: number): number => Math.abs((t.read(ring[i]!)[1] + t.read(ring[(i + 1) % ring.length]!)[1]) / 2 - (main[2] + main[3]) / 2);
  const front = ring.reduce((best, _, i) => (off(i) > off(best) ? i : best), 0);
  ring.forEach((a, i) => {
    const f = new Face(mesh, a, ring[(i + 1) % ring.length]!);
    if (i === front) return porch(f, y, eave);
    f.flat(0, f.length, y - 0.4, y + 0.9, 0.03, BLACK);
    const bays = Math.max(1, Math.floor(f.length / 1.5));
    f.storey(y + 0.9, eave, { bays, wide: 1.15, low: y + 1.9, high: y + 3.1, deep: 0.1, wall: LIME, glass: PANES, panes: [2, 1] });
  });
  hipped(mesh, t, main, eave, { eave: 0.8, pitch: 0.55, tiles: BROWN });
  // The wing's roof runs on into the long one.
  const [d0, d1, o0, o1] = wing;
  const middle = (main[2] + main[3]) / 2;
  hipped(mesh, t, off(front) && o1 > main[3] + 1 ? [d0, d1, middle, o1] : [d0, d1, o0, middle], eave - 0.05, { eave: 0.6, pitch: 0.6, gable: LIME, tiles: BROWN });
  return true;
}

/** An open way in with wooden doors at the back of it, and a small window on each side. */
function porch(f: Face, y: number, eave: number): void {
  const [m, half] = [f.length / 2, 2.1];
  for (const [from, to] of [[0, m - half], [m + half, f.length]] as const) {
    f.flat(from, to, y - 0.4, y + 0.6, 0.03, BLACK);
    f.storey(y + 0.6, eave, { from, to, bays: 1, wide: 1, low: y + 1.9, high: y + 3.1, deep: 0.1, wall: LIME, glass: PANES, panes: [2, 1] });
  }
  f.storey(y - 0.1, eave, { from: m - half, to: m + half, bays: 1, wide: half * 2 - 0.1, low: y, high: y + 3.3, deep: 2.8, wall: LIME, glass: paint('#6e4230', 'shutters'), panes: [4, 2] });
  f.block(m - 0.3, m + 0.3, eave + 1.2, eave + 1.8, 0, 0.03, BLACK);
}

export default {
  draw(block, site) {
    const id = block.feature.id.slice(0, 8);
    const ring = block.ring.map(([x, z]): P => [x + site.dx, z + site.dz]);
    // Some drives on the map run on into a house. Its walls stop the bike there too.
    const solid = [HOUSES, LOW, HUTS, FLATS].some((ids) => ids.has(id)) || id === HALL;
    if (solid) site.blockers.rings.push({ points: ring, bottom: block.ground - 0.5, top: block.ground + 3 });
    if (HOUSES.has(id)) return house(ring, id, site, 2);
    if (LOW.has(id)) return house(ring, id, site, 1);
    if (HUTS.has(id)) return house(ring, id, site, 1, 2.6);
    if (FLATS.has(id)) return flats(ring, site);
    return id === HALL && hall(ring, site);
  },
} satisfies Landmark;
