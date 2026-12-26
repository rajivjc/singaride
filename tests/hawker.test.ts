import { describe, expect, it } from 'vitest';
import { FIXTURES, PAIRS, STOOL, TABLES, fixtureModel, tableModel, type Pair } from '../src/modules/hawker/kinds.ts';
import type { City } from '../tools/buildings/city.ts';
import { Fronts } from '../tools/buildings/fronts.ts';
import type { Site } from '../tools/buildings/generic.ts';
import { Mesh } from '../tools/buildings/mesh.ts';
import { Shade } from '../tools/buildings/shade.ts';
import { block127, block210, block22, block74, block75, block93 } from '../tools/hawker/centres.ts';
import { flagstones, newton } from '../tools/hawker/newton.ts';
import { area, type Ring } from '../tools/buildings/shape.ts';
import { ShopMesh } from '../tools/shopfronts/mesh.ts';

const LAND = 3;
const city = { groundAt: () => LAND, pavingAt: () => LAND, streetsNear: () => [] } as unknown as City;
const make = (build: (site: Site) => void): Site => {
  const site: Site = {
    mesh: new Mesh(), shade: new Shade(), details: new Mesh(), fronts: new Fronts([]), shops: new ShopMesh(), goods: new ShopMesh(),
    copies: new Map(), placed: [], houses: [], open: [], standing: [], seats: [], bare: [], glow: [], city,
    blockers: { rings: [], circles: [], walls: [] }, dx: 0, dz: 0,
  };
  build(site);
  return site;
};
const MODELS = new Set([...FIXTURES.map(fixtureModel), ...(Object.keys(PAIRS) as Pair[]).flatMap((pair) => TABLES.map((t) => tableModel(t, pair)))]);

describe.each([['75', block75], ['210', block210], ['74', block74], ['22', block22], ['127', block127], ['93', block93], ['Newton', newton]] as const)('Hawker centre %s', (_, build) => {
  const site = make(build);

  it('stays within what a landmark may cost', () => {
    expect(site.mesh.triangles).toBeLessThan(23_500);
    expect(site.details.triangles).toBeLessThan(30_000);
  });

  it('only asks for models that the app has', () => {
    for (const name of site.copies.keys()) expect(MODELS).toContain(name);
  });

  it('has stalls, tables, cooks and customers', () => {
    expect(site.open!.length).toBeGreaterThan(12);
    expect(site.seats!.length / 4).toBeGreaterThan(80);
    const sellers = site.standing!.filter((_v, i) => i % 5 === 4);
    expect(sellers).toContain(1);
    expect(sellers).toContain(0);
  });

  it('turns every sitter towards a table', () => {
    const tables = [...site.copies].filter(([name]) => TABLES.some((t) => name.startsWith(`hawker-${t}-`))).flatMap(([, at]) => Array.from({ length: at.length / 5 }, (_v, i) => [at[i * 5]!, at[i * 5 + 2]!] as const));
    const seats = site.seats!;
    for (let i = 0; i < seats.length; i += 4) {
      const [x, z, yaw] = [seats[i]!, seats[i + 2]!, seats[i + 3]!];
      // One step ahead of the sitter, who looks along local -z, is nearer the middle of a table.
      const [ax, az] = [x - Math.sin(yaw) * 0.5, z - Math.cos(yaw) * 0.5];
      const near = tables.map(([tx, tz]) => [Math.hypot(tx - x, tz - z), Math.hypot(tx - ax, tz - az)] as const).sort((a, b) => a[0] - b[0])[0]!;
      // Benches outside stand on their own.
      if (near[0] < 2) expect(near[1]).toBeLessThan(near[0] - 0.3);
    }
  });

  it('keeps tables clear of each other', () => {
    const circles = site.blockers.circles.filter(([, , r]) => Math.abs(r - STOOL.out - 0.04) < 0.001);
    expect(circles.length + site.blockers.rings.length).toBeGreaterThan(15);
    for (let i = 0; i < circles.length; i++) for (let j = 0; j < i; j++) {
      const [a, b] = [circles[i]!, circles[j]!];
      expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeGreaterThan(a[2] + b[2]);
    }
  });
});

describe('Newton Food Centre', () => {
  const site = make(newton);

  it('leaves room for the bike from the car park, from the avenue and from Newton Circus to the court', () => {
    const hit = (x: number, z: number): boolean => site.blockers.circles.some(([cx, cz, r]) => Math.hypot(cx - x, cz - z) < r + 0.35)
      || site.blockers.rings.some(({ points }) => points.some((p, i) => {
        const q = points[(i + 1) % points.length]!;
        const [dx, dz] = [q[0] - p[0], q[1] - p[1]];
        const t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (z - p[1]) * dz) / (dx * dx + dz * dz)));
        return Math.hypot(p[0] + dx * t - x, p[1] + dz * t - z) < 0.35;
      }));
    // The middle of the way through the court, from its open end to the avenue.
    for (let x = 1; x < 50; x += 0.5) expect(hit(x, 69.3 - (x - 25) * 0.075), `x ${x}`).toBe(false);
  });

  it('paves the court with stones that do not overlap', () => {
    const ring: Ring = [[0, 0], [0, 10], [12, 10], [12, 0]];
    const stones = flagstones(ring, 0.85, 0.045);
    const paved = stones.reduce((sum, stone) => sum + area(stone), 0);
    expect(paved).toBeGreaterThan(area(ring) * 0.8);
    expect(paved).toBeLessThan(area(ring));
  });
});
