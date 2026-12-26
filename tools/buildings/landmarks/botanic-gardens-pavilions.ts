/**
 * The small buildings of the Singapore Botanic Gardens: shelters beside the paths, glasshouses, and sheds.
 * The larger houses and halls are written down in surveys/botanic-gardens.json.
 *
 * Outlines come from the map, and so does which of them are shelters, where it says so. Guessed: all heights
 * and roofs, and which of the unnamed ones are open at the sides.
 */
import type { Site } from '../generic.ts';
import type { Correction } from '../city.ts';
import type { Paint, V3 } from '../mesh.ts';
import { Face } from '../relief.ts';
import { area, boundingBox, inset, rectangle, tidy, type P, type Ring } from '../shape.ts';
import type { Landmark } from './index.ts';
import { groundAt, mix, paint, steps } from './kit.ts';

const TIMBER = paint('#4b3b30');
const FLOOR = paint('#a59c8c', 'tiles');
const EDGE = paint('#97907f');
const SEAT = paint('#6a5140');
const WHITE = paint('#d8d6cc');
const FRAME = paint('#c9ceca');
const GLASS = paint('#a9bdb6', 'greenhouse');
const MIST = paint('#8fa39a', 'greenhouse');
const ROOFS = { clay: paint('#9a573b', 'tiles'), shingle: paint('#5c4f45', 'tiles'), slate: paint('#676b69', 'tiles') };

type Shelter = { posts?: Paint; roof: keyof typeof ROOFS; seats?: boolean };

/** By tile. The first eight characters of the ids. */
const SHELTERS: Record<string, [string, Shelter][]> = {
  '100_127': [['4e5039e2', { roof: 'shingle' }], ['b10f7494', { roof: 'clay', posts: WHITE }]],
  '101_125': [['5730c8d8', { roof: 'shingle', seats: true }], ['0db4e93a', { roof: 'shingle', seats: true }], ['87cf9744', { roof: 'shingle', seats: true }]],
  '101_126': [['bb89137a', { roof: 'shingle' }], ['aea3e3b8', { roof: 'slate' }], ['ba488547', { roof: 'slate' }], ['0334fa43', { roof: 'clay', posts: WHITE, seats: true }]],
  '101_127': [['6af4390b', { roof: 'shingle', seats: true }]],
  '101_128': [['f6f30849', { roof: 'slate' }], ['56554164', { roof: 'slate', seats: true }], ['a5cfd4b5', { roof: 'slate' }], ['67b1dd20', { roof: 'shingle' }]],
  '101_130': [['f33e1928', { roof: 'shingle', seats: true }]],
  '101_131': [['bb6cd6f3', { roof: 'shingle', seats: true }], ['49ac0782', { roof: 'shingle', seats: true }], ['70b9c71e', { roof: 'shingle' }]],
  '101_132': [['5ecc5e15', { roof: 'slate', seats: true }]],
  '102_125': [['91ac6675', { roof: 'slate', seats: true }], ['09316e70', { roof: 'shingle', seats: true }]],
  '102_126': [
    ['7f63b361', { roof: 'clay', posts: WHITE, seats: true }], ['0cc5d8d8', { roof: 'clay', posts: WHITE }], ['c4ae4714', { roof: 'clay', posts: WHITE }],
    ['14595727', { roof: 'shingle', seats: true }], ['6f4215f4', { roof: 'clay', posts: WHITE }],
  ],
  '102_129': [['e073b90f', { roof: 'shingle', seats: true }], ['7c6d7970', { roof: 'shingle', seats: true }]],
  '102_131': [
    ['d5fb9060', { roof: 'shingle', seats: true }], ['b631c68b', { roof: 'shingle', seats: true }], ['8309a6b7', { roof: 'shingle', seats: true }], ['825d2b51', { roof: 'shingle' }],
    ['00edf4c7', { roof: 'shingle' }], ['db0fb897', { roof: 'slate', seats: true }], ['c8867bd5', { roof: 'slate', seats: true }], ['d1ac4bd7', { roof: 'shingle', seats: true }],
    ['f4f56b3b', { roof: 'slate' }], ['0089c7b3', { roof: 'slate' }],
  ],
  '103_131': [['9d9ceb92', { roof: 'slate', seats: true }], ['0b6eb61c', { roof: 'slate' }], ['115e4568', { roof: 'slate' }], ['02377c62', { roof: 'slate', seats: true }]],
  '99_129': [['bc09f535', { roof: 'slate', seats: true }], ['502c6874', { roof: 'slate' }]],
};

const GLASSHOUSES: Record<string, [string, number, Paint][]> = {
  '101_128': [['b49f57d8', 9, GLASS], ['a01c61da', 7, MIST], ['9080ceaf', 6, GLASS]],
};

/** Tiled roofs of the houses and halls: which building, which tiles, and how high its walls are in the survey. */
const TILED: Record<string, [string, keyof typeof ROOFS, number][]> = {
  '100_127': [['6738ce9d', 'shingle', 3.2]],
  '101_126': [['fccd8c10', 'shingle', 3.2], ['84257b0f', 'shingle', 3.2], ],
  '101_127': [['8bf887c7', 'slate', 3.6], ['7d8c32e9', 'shingle', 3.2], ['ec0ba0ea', 'shingle', 3.2], ['8d967c0a', 'shingle', 3.2], ['e0e86317', 'shingle', 3.2]],
  '101_128': [['84b064dd', 'shingle', 3.2], ['3881403a', 'shingle', 3.2], ['94b945d8', 'shingle', 3.2]],
  '101_129': [['144fb3a4', 'clay', 7.2], ['3a00089b', 'slate', 4.2], ['c0a43057', 'slate', 4]],
  '101_130': [['92ffbc90', 'clay', 6.7], ['283edaf4', 'clay', 6.7], ['4208d1ab', 'clay', 6.7], ['dc76f32d', 'clay', 6.7], ['3735260e', 'clay', 6.7]],
  '101_131': [['1f17a449', 'shingle', 3.2]],
  '102_126': [['9e30cda1', 'clay', 7.1], ['1ae5f624', 'clay', 6.7], ['7fdc090f', 'shingle', 3.2], ['b7cb851a', 'shingle', 3.2]],
  '102_127': [['76ae84b5', 'clay', 6.7], ['bc42bc4f', 'clay', 6.7], ['54b55045', 'shingle', 3.2], ['ee1fdbc3', 'shingle', 3.2]],
  '102_129': [['864e413b', 'clay', 7.2], ],
  '102_130': [['9729382c', 'clay', 3.9], ['79c4c4a5', 'clay', 6.7], ['b3cc91d4', 'clay', 6.7]],
  '102_131': [['d405685a', 'slate', 3.6], ['83e901c6', 'slate', 3.6], ['1e553d24', 'slate', 3.6], ['a60c6848', 'slate', 3.6], ['6ab9ef50', 'slate', 3.6], ['1291ff8b', 'shingle', 3.2], ['5bba7578', 'shingle', 3.2], ['42182695', 'shingle', 3.2], ['c0632524', 'shingle', 3.2]],
  '103_131': [['c80045eb', 'slate', 3.6]],
  '99_128': [['b3396148', 'clay', 7.5]],
};

/** Sheds, toilets, pump rooms and plant stores: low, pale and quiet, as nobody goes there to look at them. */
const SHEDS: [Correction, string][] = [
  [{ height: 3.6, look: { kind: 'pavilion', wall: 'plain', street: null, colour: '#cfc9b8', roof: 'hip', banners: false }, roofColour: '#5c4f45' },
    `68e90726 a5c16c3c 515eb911 17777435 96fff508 e7577110 4ce23b63 502c3e29 491b2258 9914b284 63ff5f69 8c418cd9 7254a6f7 c079ea37 16ff620d afb1b0ac 5c9f49b7
     b0c3a504 9e79a180 be950728 b0a80223 405ee9e5 8e0f3459 e5c7c8e0 b5de86d8 79ba6fd0 ce0d0112 da34efc5 be97f17c 27968c25 dec57aac 257de673 8c30388e 3ab60d59 7cd55a2f
     45e25c42 fe9eba07 24fa70e5 15ecd639 4223fb6c 197e1960 8d40f979 18315168 3cf7e5d9 263a559e 2b609114 6b553d17 1b9aefab d62c1170 b6f80238 1bf10f89 d20c327e f90569d0 03456523 ee6d8956`],
  // Under green netting and clear sheets, plants wait to be planted out.
  [{ height: 3.4, look: { kind: 'pavilion', wall: 'greenhouse', street: null, colour: '#93a08f', roof: 'flat', banners: false }, roofColour: '#7f8b7c' },
    `ef11d9d3 cde4a6f5 3eadbba4 5bb64e69 d872383a c749904a bc44a8aa aa7e3617 398f62b0 210caf9a 64878179 81cf868b 1e6ddfb2 a15c8110 026a234f fe626493 6654dc0c 740502fb ad42d0e6 c407d51d bc8aacaa 7d9b7ba9 48ae3ed4`],
];

/** Paths lead through some shelters, and no post should stand in one. */
function onPath(site: Site, [x, z]: P): boolean {
  const [px, pz] = [x - site.dx, z - site.dz];
  return site.city.streetsNear(px, pz, 3).some(({ points, width }) => points.slice(1).some(([bx, , bz], i) => {
    const [ax, , az] = points[i]!;
    const long = (bx - ax) ** 2 + (bz - az) ** 2;
    const t = Math.min(1, Math.max(0, ((px - ax) * (bx - ax) + (pz - az) * (bz - az)) / (long || 1)));
    return Math.hypot(px - ax - (bx - ax) * t, pz - az - (bz - az) * t) < width / 2 + 0.5;
  }));
}

function shelter(site: Site, tile: string, id: string, { posts = TIMBER, roof, seats }: Shelter): void {
  const { mesh, details } = site;
  const { cx, cz, ux, uz, along, across } = boundingBox(site.city.outline(tile, id));
  const y = groundAt(site, cx, cz);
  const at = (u: number, w: number): P => [cx + ux * u - uz * w, cz + uz * u + ux * w];
  const ring = (more: number): P[] => rectangle(cx, cz, ux, uz, along + more, across + more);
  const eave = y + 2.75;
  const rise = Math.min(2.6, Math.max(0.7, across * 0.62));
  mesh.prism(ring(0.1), y - 0.2, y + 0.1, EDGE, FLOOR);
  const n = Math.max(1, Math.round((along * 2) / 3.6));
  const m = Math.max(1, Math.round((across * 2) / 4));
  for (let i = 0; i <= n; i++) {
    for (let k = 0; k <= m; k++) {
      if (i > 0 && i < n && k > 0 && k < m) continue;
      const post = at(mix(-along + 0.3, along - 0.3, i / n), mix(-across + 0.3, across - 0.3, k / m));
      if (!onPath(site, post)) mesh.box(...post, ux, uz, 0.2, 0.2, y, eave, posts);
    }
  }
  // Tiles over a dark underside, with a board along the edge.
  mesh.walls(ring(0.65), eave - 0.02, eave + 0.16, posts);
  mesh.floor(ring(0.65), eave - 0.02, posts, [], true);
  mesh.loft(ring(0.65), eave + 0.16, rectangle(cx, cz, ux, uz, Math.max(0.06, along - across), 0.06), eave + 0.16 + rise, ROOFS[roof]);
  if (!seats) return;
  for (const s of [-1, 1]) {
    const half = along - 0.7;
    details.box(...at(0, s * (across - 0.45)), ux, uz, half * 2, 0.4, y + 0.44, y + 0.5, SEAT, SEAT, true);
    for (const u of [-half + 0.2, 0, half - 0.2]) details.box(...at(u, s * (across - 0.45)), ux, uz, 0.08, 0.32, y + 0.1, y + 0.44, posts);
  }
}

/** Glass walls in a pale steel frame, stepped in towards a flat top. */
function glasshouse(site: Site, tile: string, id: string, height: number, glass: Paint): void {
  const { mesh, details } = site;
  const ring = site.city.outline(tile, id);
  const y = groundAt(site, ...ring[0]!);
  const eave = y + height * 0.72;
  mesh.walls(ring, y - 0.2, y + 0.6, WHITE);
  mesh.walls(ring, y + 0.6, eave, glass);
  const inner = inset(ring, 1.8);
  const top = inner.length === ring.length ? inner : ring;
  mesh.loft(ring, eave, top, y + height, glass);
  mesh.floor(top, y + height, glass);
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    const f = new Face(mesh, a, b);
    f.block(0, f.length, eave - 0.1, eave + 0.1, -0.05, 0.12, FRAME, true);
    const n = Math.max(1, Math.round(f.length / 3));
    for (const t of steps(n)) {
      const u = t * f.length;
      f.on(details).block(Math.max(0, u - 0.05), Math.min(f.length, u + 0.05), y + 0.6, eave, 0, 0.1, FRAME);
      const [c, d]: [P, P] = [top[i]!, top[(i + 1) % top.length]!];
      const p = f.at(u, eave, 0.03);
      const q: V3 = [mix(c[0], d[0], t), y + height + 0.03, mix(c[1], d[1], t)];
      details.tube([p, q], 0.05, 4, FRAME);
    }
  });
}

/**
 * A tiled roof that follows an outline of any shape, sloping in from every side. Where a building is
 * wide the top stays flat, which nobody sees from the ground.
 */
function tiled(site: Site, tile: string, id: string, roof: keyof typeof ROOFS, walls: number): void {
  const { mesh } = site;
  const ring = tidy(site.city.outline(tile, id), 0.5);
  const y = groundAt(site, ...ring[0]!) + walls;
  const box = boundingBox(ring);
  const eaves = overhang(ring, 0.7);
  mesh.walls(eaves, y - 0.02, y + 0.2, WHITE);
  mesh.floor(eaves, y - 0.02, WHITE, [], true);
  if (area(ring) > box.along * box.across * 4 * 0.93) {
    const { cx, cz, ux, uz, along, across } = box;
    mesh.loft(rectangle(cx, cz, ux, uz, along + 0.7, across + 0.7), y + 0.2, rectangle(cx, cz, ux, uz, Math.max(0.06, along - across), 0.06), y + 0.2 + across * 0.55, ROOFS[roof]);
    return;
  }
  // As deep as the narrowest wing allows.
  let [deep, top] = [0, eaves];
  for (let d = 0.6; d <= 5; d += 0.2) {
    const next = overhang(eaves, -d);
    if (!keeps(eaves, next)) break;
    [deep, top] = [d, next];
  }
  mesh.loft(eaves, y + 0.2, top, y + 0.2 + deep * 0.6, ROOFS[roof]);
  mesh.floor(top, y + 0.2 + deep * 0.6, ROOFS[roof]);
}

/** Moves every side of an outline out by the same distance, or in when negative, keeping its corners. */
function overhang(ring: Ring, by: number): Ring {
  const normal = (a: P, b: P): P => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
  return ring.map((p, i) => {
    const m = normal(ring.at(i - 1)!, p);
    const n = normal(p, ring[(i + 1) % ring.length]!);
    const k = by / Math.max(0.35, 1 + m[0] * n[0] + m[1] * n[1]);
    return [p[0] + (m[0] + n[0]) * k, p[1] + (m[1] + n[1]) * k];
  });
}

/** Whether a shrunken outline still has every side, running the same way, and doesn't cross itself. */
function keeps(ring: Ring, small: Ring): boolean {
  const n = ring.length;
  const side = (r: Ring, i: number): P => [r[(i + 1) % n]![0] - r[i]![0], r[(i + 1) % n]![1] - r[i]![1]];
  for (let i = 0; i < n; i++) {
    const [a, b] = [side(ring, i), side(small, i)];
    if (a[0] * b[0] + a[1] * b[1] <= 0) return false;
    for (let j = i + 2; j < n; j++) if ((j + 1) % n !== i && crosses(small[i]!, small[i + 1]!, small[j]!, small[(j + 1) % n]!)) return false;
  }
  return true;
}

const turn = (a: P, b: P, c: P): number => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const crosses = (a: P, b: P, c: P, d: P): boolean => turn(a, b, c) * turn(a, b, d) < 0 && turn(c, d, a) * turn(c, d, b) < 0;

const tiles = [...new Set([...Object.keys(SHELTERS), ...Object.keys(GLASSHOUSES), ...Object.keys(TILED)])];
const modelled = [...Object.values(SHELTERS), ...Object.values(GLASSHOUSES)].flat().map(([id]) => id);

export default {
  models: tiles.map((tile) => ({
    name: `Botanic Gardens, shelters and roofs in ${tile}`,
    tile,
    build: (site: Site) => {
      for (const [id, kind] of SHELTERS[tile] ?? []) shelter(site, tile, id, kind);
      for (const [id, height, glass] of GLASSHOUSES[tile] ?? []) glasshouse(site, tile, id, height, glass);
      for (const [id, roof, walls] of TILED[tile] ?? []) tiled(site, tile, id, roof, walls);
    },
  })),
  corrections: {
    ...Object.fromEntries(modelled.map((id) => [id, { hide: true, why: 'A shelter or glasshouse modelled in botanic-gardens-pavilions.ts' }])),
    ...Object.fromEntries(SHEDS.flatMap(([look, ids]) => ids.split(/\s+/).map((id) => [id, { ...look, why: 'A low building of the Botanic Gardens. The map gives no height' }]))),
  },
} satisfies Landmark;
