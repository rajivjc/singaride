/**
 * Chinatown's streets: lanterns over the shopping lanes, the glass canopy over
 * Smith Street, richer fronts, and a few buildings the map gets wrong.
 */
import { Place } from '../chinese.ts';
import type { Site } from '../generic.ts';
import type { V3 } from '../mesh.ts';
import type { P } from '../shape.ts';
import type { Landmark } from './index.ts';
import { groundAt, paint } from './kit.ts';

const RED = 0xb8261c;
const CABLE = paint('#3b3835');
const LANES = new Set(['Pagoda Street', 'Trengganu Street', 'Sago Street', 'Smith Street']);
/** Between New Bridge Road and Telok Ayer Street, in world metres. */
const [WEST, EAST, NORTH, SOUTH] = [-1024, -256, 256, 1024];
const EVERY = 10;
const HEIGHT = 6.6;

const WHITE = paint('#dcddd6');
const SOFFIT = paint('#c9c6bb');
const EAVES = 10.9;
const BAY = 15;

/** The same spread every time for the same spot. */
const chance = (x: number, z: number): number => {
  const v = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

/**
 * Smith Street's canopy: a row of white steel trees down the middle, holding a flat
 * glass roof above the shophouse eaves. It was put up in 2013 for the food street,
 * which closed in 2021, and photos published in 2026 still show it. The glass itself is left
 * out, because only its frame shows against the sky.
 */
function canopy(site: Site): void {
  const { mesh, details, city } = site;
  const [from, to]: [P, P] = [[118, 77.2], [7, 14]];
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const y = groundAt(site, 60, 45);
  for (let i = 0; (i + 1) * BAY <= length; i++) {
    const t = ((i + 0.5) * BAY) / length;
    const at = new Place(from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, y, to[0] - from[0], to[1] - from[1]);
    // As wide as the street is here, so that it never cuts into a roof.
    const reach = (side: number): number => {
      let clear = 7;
      for (let u = -BAY / 2; u <= BAY / 2; u += 1.5) for (let v = 2; v < clear; v += 0.25) {
        const [x, z] = at.p(u, v * side);
        if (city.over(x - site.dx, z - site.dz).length) clear = v;
      }
      return clear - 0.25;
    };
    const [left, right] = [-reach(-1), reach(1)];
    if (right - left < 5) continue;
    const middle = (left + right) / 2;
    const trunk = at.moved(0, middle);
    const [long, wide] = [BAY - 0.5, right - left];
    trunk.box(mesh, 0, 0, 0.9, 0.9, 0, 8.4, WHITE);
    // The trunk is cased in panels, with a big slow fan on each side of it.
    for (const h of [0, 1.2, 2.6, 6, 7.2]) trunk.box(details, 0, 0, 0.96, 0.96, h, h + 0.08, SOFFIT);
    for (const s of [-1, 1]) {
      const [x, z] = trunk.p(s * 2.4, 0);
      details.tube([trunk.at(s * 0.45, 0, 6.1), trunk.at(s * 2.4, 0, 6.1)], 0.05, 4, WHITE);
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI * 2 + i;
        details.box(x + Math.cos(a) * 0.7, z + Math.sin(a) * 0.7, Math.cos(a), Math.sin(a), 1.3, 0.16, y + 5.98, y + 6.01, SOFFIT, undefined, true);
      }
    }
    // The funnel at the top of the trunk, which drains the roof.
    const [small, large] = [trunk.ring(0.7, 0.7), trunk.ring(5.4, Math.min(5.4, wide * 0.6))];
    mesh.loft(small, y + 8.3, large, y + EAVES - 0.3, SOFFIT);
    mesh.walls(large, y + EAVES - 0.3, y + EAVES, WHITE);
    for (const s of [-1, 1]) for (const r of [-1, 1]) {
      const [a, b] = [trunk.at(s * 0.25, r * 0.25, 6.2), trunk.at(s * (long / 2 - 0.3), r * (wide / 2 - 0.3), EAVES - 0.1)];
      mesh.tube([a, b], 0.13, 5, WHITE);
      mesh.tube([[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2] as V3, trunk.at(s * 2.7, r * wide * 0.3, EAVES - 0.3)], 0.08, 4, WHITE);
    }
    // The frame of the roof: beams round the edge and a finer grid between.
    for (const s of [-1, 1]) {
      trunk.box(mesh, 0, s * (wide / 2 - 0.1), long, 0.2, EAVES, EAVES + 0.28, WHITE);
      trunk.box(mesh, s * (long / 2 - 0.1), 0, 0.2, wide, EAVES, EAVES + 0.28, WHITE);
    }
    const [rows, columns] = [Math.round(wide / 1.7), Math.round(long / 1.8)];
    for (let k = 1; k < rows; k++) trunk.box(mesh, 0, (k / rows - 0.5) * wide, long, 0.08, EAVES + 0.1, EAVES + 0.24, WHITE);
    for (let k = 1; k < columns; k++) trunk.box(mesh, (k / columns - 0.5) * long, 0, 0.06, wide, EAVES + 0.16, EAVES + 0.24, WHITE);
    // A banner on the trunk, on the sides that face along the street.
    for (const s of [-1, 1]) trunk.box(details, s * 0.48, 0, 0.05, 0.6, 3.4, 5.6, paint(i % 2 ? '#a8322a' : '#d8d3c4'));
  }
}

/** Strings of lanterns from wall to wall, sagging in the middle. */
function lanterns(site: Site): void {
  const { city, details, fronts } = site;
  const [ox, oz] = [-site.dx, -site.dz];
  const seen = new Set<string>();
  for (const street of city.streetsNear(ox + 128, oz + 128, 120)) {
    if (!LANES.has(street.name ?? '') || seen.has(street.id + street.points[0]!.join())) continue;
    seen.add(street.id + street.points[0]!.join());
    let left = EVERY / 2;
    for (let i = 0; i + 1 < street.points.length; i++) {
      const [ax, ay, az] = street.points[i]!;
      const [bx, , bz] = street.points[i + 1]!;
      const length = Math.hypot(bx - ax, bz - az);
      for (; left < length; left += EVERY) {
        const [x, z] = [ax + ((bx - ax) * left) / length, az + ((bz - az) * left) / length];
        if (x < ox || x >= ox + 256 || z < oz || z >= oz + 256) continue;
        const [nx, nz] = [-(bz - az) / length, (bx - ax) / length];
        // Out to a wall on both sides, or no string here.
        const reach = [1, -1].map((s) => {
          for (let d = 1.5; d < 11; d += 0.25) if (city.over(x + nx * d * s, z + nz * d * s).some((b) => b.top > ay + HEIGHT + 0.8)) return d;
          return null;
        });
        if (reach[0] == null || reach[1] == null) continue;
        const [from, to] = [-reach[1], reach[0]];
        const loose = 0.35 + chance(x, z) * 0.5;
        const at = (t: number): [number, number, number] => {
          const d = from + (to - from) * t;
          return [x + nx * d + site.dx, ay + HEIGHT - Math.sin(t * Math.PI) * loose, z + nz * d + site.dz];
        };
        details.tube([0, 0.25, 0.5, 0.75, 1].map(at), 0.014, 3, CABLE);
        const n = Math.max(3, Math.round((to - from) / 1.9));
        for (let k = 0; k < n; k++) {
          const [lx, ly, lz] = at((k + 0.5) / n);
          fronts.addRear({ kind: 'lantern', x: lx, y: ly, z: lz, yaw: 0, size: 0.95 + chance(lx, lz) * 0.4, colour: RED });
        }
      }
      left -= length;
    }
  }
}

export default {
  models: [{ name: 'Smith Street canopy', tile: '114_114', build: canopy }, ...['113_114', '114_114', '114_115'].map((tile) => ({ name: `Chinatown lanterns ${tile}`, tile, build: lanterns }))],
  corrections: {
    '3eeafb51': { class: 'retail', look: { kind: 'shophouse', wall: 'arches', street: 'shopfront', colour: '#e9dcc0', accent: 'green' }, why: 'Mapped as a temple, but it stands in a row of shops on Pagoda Street' },
    '12a3b252': { look: { kind: 'shophouse', wall: 'arches', street: 'shopfront', colour: '#e6dcc4', accent: 'oxblood' }, why: 'A hall for events beside the temple, in a row of shops, without a gate tower of its own' },
  },
  front(block, front) {
    const [x, z]: P = block.ring[0]!;
    if (x < WEST || x > EAST || z < NORTH || z > SOUTH) return undefined;
    // This is where the most decorated rows are.
    const rich = front.kind !== 'early' && front.kind !== 'deco' && front.seed % 5 < 3;
    return { ...front, ornament: rich ? 2 : front.ornament };
  },
} satisfies Landmark;
