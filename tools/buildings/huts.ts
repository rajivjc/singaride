/** The small service buildings that stand beside every road: guard posts, switch rooms, pump houses and air shafts. */
import { nearestOn, type Block, type City } from './city.ts';
import { edgesOf, type Edge, type Site } from './generic.ts';
import { hash, pick } from './look.ts';
import type { Paint } from './mesh.ts';
import { Face } from './relief.ts';
import { contains, inset, type P, type Ring } from './shape.ts';

const WALLS = ['#d8d2c2', '#cfd2cd', '#d9c9ae', '#c8c4b8', '#dcdad2'];
const DOORS = ['#4f7a63', '#6c7d86', '#8a6a48', '#5c6f8a'];
const SLAB: Paint = { facade: 'plain', colour: '#bdb9ae' };
const ROOF: Paint = { facade: 'roof', colour: '#aaa79e' };
const STEEL: Paint = { facade: 'metal', colour: '#9aa0a1' };
const DARK: Paint = { facade: 'plain', colour: '#3c4041' };

/** Whether an outline is a mistake or long gone: nothing small stands on a road. */
export function inTheRoad(block: Block, city: City): boolean {
  const [xs, zs] = [block.ring.map((p) => p[0]), block.ring.map((p) => p[1])];
  let [road, all] = [0, 0];
  for (let x = Math.min(...xs) + 0.5; x < Math.max(...xs); x++) {
    for (let z = Math.min(...zs) + 0.5; z < Math.max(...zs); z++) {
      if (!contains(block.ring, x, z)) continue;
      all++;
      if (city.isRoad(x, z)) road++;
    }
  }
  return road > all * 0.4;
}

/** False when the building is too large or oddly shaped for this. */
export function hut(block: Block, site: Site): boolean {
  const { bottom, ground, top, area, ring } = block;
  if (bottom > ground + 0.3 || top - bottom < 2.4 || top - bottom > 5 || area > 60 || ring.length > 16 || block.holes.length) return false;
  const { mesh, dx, dz } = site;
  // Huts that stand together belong together, so they look alike.
  const h = hash(`hut${Math.round(ring[0]![0] / 40)},${Math.round(ring[0]![1] / 40)}`);
  const eaves = top - 0.18;
  const wall: Paint = { facade: 'plain', colour: pick(WALLS, h), seed: block.look.seed };
  const door: Paint = { facade: 'plain', colour: pick(DOORS, h >>> 3) };
  const here = (r: Ring): Ring => r.map(([x, z]): P => [x + dx, z + dz]);
  const edges = edgesOf(ring, block, site.city);
  // Between homes stand plain painted switch rooms.
  const plain = block.look.home;
  const kind = plain ? 3 : (h >>> 6) % 4;
  // A guard has windows all round, so those posts are the smaller ones.
  const guard = kind === 0 && area < 26;
  const roof = here(inset(ring, guard ? -0.55 : -0.28));
  mesh.prism(roof, eaves, top, SLAB, ROOF, true);
  // The door faces the nearest street, if that side is wide enough for one.
  const away = (e: Edge): number => {
    const [x, z] = [(e.a[0] + e.b[0]) / 2 + e.nx, (e.a[1] + e.b[1]) / 2 + e.nz];
    return Math.min(40, ...site.city.streetsNear(x, z, 30).filter((s) => s.level === 0 && s.kind === 'road').map((s) => nearestOn(s, x, z).distance)) - Math.min(e.length, 3);
  };
  const front = edges.filter((e) => e.length >= 1.9).sort((a, b) => away(a) - away(b))[0] ?? edges.reduce((a, b) => (b.length > a.length ? b : a));
  for (const edge of edges) {
    const f = new Face(mesh, ...(here([edge.a, edge.b]) as [P, P]));
    const l = f.length;
    if (l < 0.9) {
      f.flat(0, l, bottom, eaves, 0, wall);
      continue;
    }
    if (guard) {
      const [low, high] = [ground + 1, Math.min(eaves - 0.25, ground + 2.4)];
      f.storey(bottom, eaves, { bays: 1, wide: l - 0.44, low, high, deep: 0.08, wall, glass: { facade: 'lobby', colour: '#cfd6d8' }, panes: [Math.max(1, Math.round(l / 1.2)), 1] });
      f.flat(0, l, ground + 0.75, ground + 0.9, 0.012, { facade: 'plain', colour: '#c0843a' });
    } else if (kind === 1) {
      // Slats all round, with the wall showing at the corners.
      f.flat(0, l, bottom, eaves, 0, wall);
      f.flat(0.25, l - 0.25, ground + 0.35, eaves - 0.3, 0.06, { ...STEEL, colour: '#8f8f88' });
      for (let y = ground + 0.5; y < eaves - 0.45; y += 0.34) {
        const slat = f.on(site.details);
        slat.flat(0.3, l - 0.3, y, y + 0.09, 0.15, STEEL);
        slat.mesh.panel(slat.at(0.3, y + 0.09, 0.15), slat.at(l - 0.3, y + 0.09, 0.15), slat.at(l - 0.3, y + 0.09, 0.06), slat.at(0.3, y + 0.09, 0.06), STEEL);
      }
    } else if (kind === 2) {
      f.flat(0, l, bottom, eaves, 0, { facade: 'plain', colour: '#7d5c40' });
      const n = Math.max(3, Math.round(l / 0.42));
      for (let i = 0; i < n; i++) f.on(site.details).post(((i + 0.18) * l) / n, ((i + 0.72) * l) / n, ground + 0.12, eaves - 0.05, 0, 0.07, { facade: 'plain', colour: i % 3 ? '#a07a55' : '#93704d' });
    } else {
      f.flat(0, l, bottom, eaves, 0, { ...wall, facade: h % 2 || plain ? 'plain' : 'brick', ...(h % 2 || plain ? {} : { colour: '#a9704f' }) });
      f.flat(0, l, eaves - 0.42, eaves - 0.3, 0.05, SLAB);
      if (edge !== front && l > 1.4) for (let y = eaves - 1.15; y < eaves - 0.55; y += 0.12) f.on(site.details).flat(l / 2 - 0.45, l / 2 + 0.45, y, y + 0.06, 0.03, DARK);
    }
    if (edge !== front || guard || l < 1.6) continue;
    // Double doors with vents in them.
    const w = Math.min(0.95, l * 0.3);
    f.block(l / 2 - w - 0.09, l / 2 + w + 0.09, bottom, ground + 2.24, 0, 0.17, SLAB);
    for (const side of [-1, 1]) {
      const [u0, u1] = side < 0 ? [l / 2 - w, l / 2 - 0.01] : [l / 2 + 0.01, l / 2 + w];
      f.flat(u0, u1, ground + 0.05, ground + 2.14, 0.185, door);
      for (let y = ground + 0.35; y < ground + 0.85; y += 0.1) f.on(site.details).flat(u0 + 0.14, u1 - 0.14, y, y + 0.045, 0.195, DARK);
    }
    f.flat(l / 2 + 0.06, l / 2 + 0.1, ground + 1, ground + 1.25, 0.2, STEEL);
    if (kind === 3) f.flat(l / 2 - w * 0.5 - 0.12, l / 2 - w * 0.5 + 0.12, ground + 1.45, ground + 1.69, 0.2, { facade: 'plain', colour: '#d9a62e' });
  }
  return true;
}

/** Something mapped as a building but no higher than a seat or a table: a planted bed with a stone edge. */
export function bed(block: Block, { mesh, dx, dz }: Site): void {
  const ring = block.ring.map(([x, z]): P => [x + dx, z + dz]);
  const top = Math.max(block.ground + 0.35, Math.min(block.top, block.ground + 0.9));
  mesh.walls(ring, block.ground - 0.2, top, SLAB);
  mesh.floor(ring, top, { facade: 'planting', colour: '#6f8a4c', accent: 'planting', seed: block.look.seed });
}
