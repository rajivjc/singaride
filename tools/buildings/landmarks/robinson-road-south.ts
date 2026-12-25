/** Two towers at the south end of Robinson Road: SBF Center, with a garden floor held open by columns, and round Oxley Tower. */
import type { Site } from '../generic.ts';
import type { Paint, V3 } from '../mesh.ts';
import { centroid, inset, scaled, type Ring } from '../shape.ts';
import { ROOF, around, belt, belts, lobby, lowest, roof, rounded, screen, sides, spot } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { DARK, LEAVES, ball, paint } from './kit.ts';

const NIGHT: Paint = paint('#4d6479', 'sheer', 'charcoal', 141);
const SMOKE: Paint = paint('#5a6468', 'sheer', 'charcoal', 142);
const BAND = paint('#cfd5d8', 'metal');

/** Shrubs and small trees standing just inside an edge. */
function hedge(site: Site, ring: Ring, y: number, gap: number, tall: number): void {
  around(ring, gap).forEach(({ at: [x, z] }, i) => {
    ball(site.mesh, [x, y + tall * (0.4 + (i % 3) * 0.12), z], [gap * 0.6, tall * (0.45 + (i % 4) * 0.12), 1.3], LEAVES, i, 6);
    if (i % 2) ball(site.details, [x, y + tall * 1.1, z], [1.5, 1.1, 1.5], LEAVES, i + 1, 6);
  });
}

function sbf(site: Site): void {
  const { mesh, details, city } = site;
  const part = (i: number): Ring => city.outline('115_113', 'e17d7530', i);
  const [foot, low, high] = [part(0), rounded(part(1), 3), rounded(part(2), 4)];
  const y = lowest(site, foot);
  const [open, lid] = [y + 30, y + 39];
  const start = lobby(site, foot, { height: 9, back: 2.4, stone: '#c4b79e', gap: 8.5, radius: 0.55 });
  mesh.walls(foot, start, open, paint('#5f8fb5', 'sheer', 'aluminium', 143));
  belts(details, foot, start, open, 4.2, 0.18, 0.25, BAND);
  roof(mesh, foot, open, BAND, { parapet: 1.1, plant: 0 });
  // The garden floor, open to the wind between the podium and the tower.
  mesh.walls(inset(low, 5), open, lid, DARK);
  for (const { at: [x, z] } of around(inset(low, 1.1), 7.5)) mesh.turned(x, z, [[0.55, open], [0.55, lid]], 10, BAND);
  hedge(site, inset(low, -0.6), open + 0.6, 4, 2.6);
  mesh.floor(low, lid, paint('#b9bdbb', 'metal'), [], true);
  mesh.walls(low, lid, y + 60, NIGHT);
  roof(mesh, low, y + 60, BAND, { parapet: 1.1, plant: 0 });
  hedge(site, inset(low, 1.8), y + 60.4, 5, 1.8);
  mesh.walls(high, y + 60, y + 178, NIGHT);
  roof(mesh, high, y + 178, BAND, { parapet: 0, plant: 5 });
  screen(mesh, high, y + 178, y + 187, NIGHT);
  // Pale lines round every floor.
  belts(mesh, low, lid, y + 60, 4.2, 0.45, 0.5, BAND);
  belts(mesh, high, y + 64.2, y + 185, 4.2, 0.45, 0.5, BAND);
  // Folds that climb across the front from one floor to another.
  for (const s of sides(high).filter((e) => e.length > 30)) {
    for (const [l, h, rise] of [[0.18, 84, 1], [0.66, 122, -1], [0.3, 152, 1]] as const) {
      const at = (t: number, up: number): V3 => {
        const [x, z] = spot(s, s.length * l + t, 0.55);
        return [x, y + h + up, z];
      };
      mesh.tube([at(0, 0), at(7, 8.4 * rise)], 0.42, 4, BAND);
    }
  }
}

function oxley(site: Site): void {
  const { mesh, details, city } = site;
  const base = city.outline('115_113', '56765c02');
  const shaft = city.outline('115_113', '56765c02', 0);
  const c = centroid(shaft);
  const y = lowest(site, base);
  const start = lobby(site, base, { height: 11.5, back: 2.4, stone: '#b9ab93', gap: 8, radius: 0.5 });
  roof(mesh, base, start, DARK, { parapet: 1, plant: 0 });
  hedge(site, inset(base, 1.6), start + 0.3, 5, 1.6);
  // Wider up to the ring of trees, then a slimmer shaft, with a dark gap below the top floors.
  const wide = scaled(shaft, 1.08, c);
  const ledge = y + 58;
  mesh.walls(wide, start, ledge, SMOKE);
  roof(mesh, wide, ledge, DARK, { parapet: 1.1, plant: 0 });
  hedge(site, inset(wide, 0.5), ledge + 0.8, 3.4, 3.4);
  const slim = scaled(shaft, 0.94, c);
  mesh.walls(slim, ledge, y + 142, SMOKE);
  mesh.floor(slim, y + 142, ROOF);
  mesh.walls(scaled(shaft, 0.86, c), y + 142, y + 146.5, DARK);
  mesh.floor(slim, y + 146.5, DARK, [], true);
  mesh.walls(slim, y + 146.5, y + 167, SMOKE);
  roof(mesh, slim, y + 167, DARK, { parapet: 0, plant: 4 });
  screen(mesh, slim, y + 167, y + 174, { ...SMOKE, facade: 'louvred' });
  for (const h of [142, 146.5, 167]) belt(mesh, slim, y + h - 0.2, 0.4, 0.25, BAND);
  belts(details, wide, start, ledge, 4, 0.1, 0.15, DARK);
}

export default {
  models: [
    { name: 'SBF Center', tile: '115_113', build: sbf },
    { name: 'Oxley Tower', tile: '115_113', build: oxley },
  ],
  corrections: {
    e17d7530: { hide: true, why: 'SBF Center is modelled by hand' },
    '56765c02': { hide: true, why: 'Oxley Tower is modelled by hand' },
  },
} satisfies Landmark;
