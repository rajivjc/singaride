/**
 * Buildings that nobody has looked at yet: which kind from types.ts each one gets, and the
 * garden wall in front of those where people live. Surveys always win over this.
 */
import { nearestOn, type Block, type City } from './city.ts';
import { edgesOf, type Edge, type Site } from './generic.ts';
import { hash, pick } from './look.ts';
import type { Paint } from './mesh.ts';
import { centroid, type P } from './shape.ts';
import { looksOn } from './faces.ts';
import { fence } from './survey-walls.ts';
import type { Building } from './survey-format.ts';
import { typical } from './types.ts';

/** Patterns that say something about the building, which a guess would lose. */
const TELLING = new Set(['carpark', 'mall', 'police', 'colonial', 'arcade', 'hdb']);
const MAIN = new Set(['trunk', 'primary', 'secondary', 'tertiary']);

/** A usual front for an ordinary building, or null when the usual builder knows better. */
export function unseen(block: Block, city: City): (Partial<Building> & { garden: boolean }) | null {
  const { feature, owner, look } = block;
  if ((look.kind !== 'block' && look.kind !== 'tower') || look.roof !== 'flat' || TELLING.has(look.wall) || block.bottom > block.ground + 0.5) return null;
  if (city.correction(feature)?.look || city.correction(owner)?.look) return null;
  const [x, z] = centroid(block.ring);
  const reach = Math.sqrt(block.area) / 2 + 18;
  const passing = city.streetsNear(x, z, reach + 20).filter((s) => s.kind === 'road' && s.level === 0 && s.name && nearestOn(s, x, z).distance < reach + s.width / 2);
  const shophouses = city.blocksNear(x, z, reach + 25).filter((b) => b.look.kind === 'shophouse').length;
  const busy = passing.some((s) => MAIN.has(s.class)) || shophouses > 3;
  const street = edgesOf(block.ring, block, city).some((e) => e.length > 6 && looksOn(e, city, (s) => s.class !== 'service'));
  const walled = block.ring.some((a, i) => {
    const b = block.ring[(i + 1) % block.ring.length]!;
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.ceil(length / 4);
    // Just inside this wall, where people would walk.
    return Array.from({ length: n }, (_, k) => (k + 0.5) / n).some((t) =>
      city.over(a[0] + (b[0] - a[0]) * t + ((b[1] - a[1]) / length) * 1.3, a[1] + (b[1] - a[1]) * t - ((b[0] - a[0]) / length) * 1.3, block).length);
  });
  const front = typical({
    street, walled,
    around: hash(`around${Math.round(x / 90)},${Math.round(z / 90)}`), busy, hash: hash(owner.id), size: block.area,
    height: block.top - block.ground, tallest: Math.max(0, ...(owner.parts ?? []).map((p) => p.height)),
    use: feature.class ?? owner.class ?? '', name: `${owner.name ?? ''} ${feature.name ?? ''}`,
  });
  return front && { ...front, garden: front.garden && street };
}

/** Kept free between a garden wall and the kerb, or a mapped path. */
const [PAVEMENT, BESIDE_PATH] = [2, 0.5];
/** A garden shallower than this is left out, and one deeper than this ends before the road does. */
const [SHALLOW, DEEP] = [1, 13];
const STEP = 1.5;
const GATE = 5;
const LAWN: Paint = { facade: 'plain', colour: '#6f8450' };

/** A stretch of garden: each point is on the plot line, `along` metres from the start of the wall behind it. */
type Run = { along: number; at: P }[];

const between = (a: P, b: P, t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/** Where the plot in front of a wall could end: beside the pavement, following the road. */
function plots(edge: Edge, block: Block, city: City): Run[] {
  const { a, b, length, nx, nz } = edge;
  const [mx, mz] = between(a, b, 0.5);
  const lanes = city.streetsNear(mx, mz, length / 2 + DEEP + 4).filter((s) => s.level === 0 && nearestOn(s, mx, mz).distance < length / 2 + DEEP + 4);
  const steps = Math.max(2, Math.round(length / STEP));
  const reach = Array.from({ length: steps + 1 }, (_, i): number => {
    const [x, z] = between(a, b, i / steps);
    for (let d = 0.5; d < DEEP + 8; d += 0.5) {
      const p: P = [x + nx * d, z + nz * d];
      if (city.over(...p, block).length) return 0;
      const near = lanes.reduce((least, s) => Math.min(least, nearestOn(s, ...p).distance - s.width / 2 - (s.kind === 'road' ? PAVEMENT : BESIDE_PATH)), Infinity);
      // Nobody walls in ground that belongs to the house across.
      if (near < 0 || !city.isOpenGround(...p)) return Math.min(DEEP, near < 0 ? d - 0.5 : d - (city.isRoad(...p) ? PAVEMENT : BESIDE_PATH));
    }
    return 0;
  });
  const clear = reach.map((d, i) => Math.min(d, reach[i - 1] ?? d, reach[i + 1] ?? d));
  const runs: Run[] = [];
  let run: Run = [];
  const close = (): void => { if (run.length > 1 && run.at(-1)!.along - run[0]!.along > 4) runs.push(run); run = []; };
  clear.forEach((d, i) => {
    if (d < SHALLOW) return close();
    const [x, z] = between(a, b, i / steps);
    run.push({ along: (length * i) / steps, at: [x + nx * d, z + nz * d] });
  });
  close();
  return runs.map(straighten);
}

/** Leaves out points that are nearly on the line between the ones that stay. */
function straighten(run: Run): Run {
  const [p, q] = [run[0]!.at, run.at(-1)!.at];
  const long = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
  let [most, far] = [0.45, 0];
  run.forEach(({ at: [x, z] }, i) => {
    const off = Math.abs((x - p[0]) * (q[1] - p[1]) - (z - p[1]) * (q[0] - p[0])) / long;
    if (off > most) [most, far] = [off, i];
  });
  return far ? [...straighten(run.slice(0, far + 1)), ...straighten(run.slice(far)).slice(1)] : [run[0]!, run.at(-1)!];
}

/** Grass, a garden wall and a gate, wherever there is room between the flats and the pavement. */
export function garden(block: Block, site: Site, wall: string): void {
  const { city, mesh, dx, dz } = site;
  const edges = edgesOf(block.ring, block, city);
  const own = hash(block.owner.id);
  const kind = pick(['wall and hedge', 'wall and railing', 'wall and hedge', 'wall'] as const, own >>> 5);
  const high = kind === 'wall and railing' ? 1.9 : 1.6;
  const gardens = edges.map((e) => (e.length > 5 && e.hidden < block.ground + 2 && looksOn(e, city, () => true) ? plots(e, block, city) : []));
  const starts = (i: number): P | null => { const p = gardens[i]?.[0]?.[0]; return p && p.along < 0.1 ? p.at : null; };
  const ends = (i: number): P | null => { const p = gardens[i]?.at(-1)?.at(-1); return p && p.along > edges[i]!.length - 0.1 ? p.at : null; };
  const lawn = (p: P, q: P, inner: P, outer: P): void => {
    const at = ([x, z]: P): [number, number, number] => [x + dx, city.pavingAt(x, z) + 0.05, z + dz];
    mesh.panel(at(p), at(q), at(inner), at(outer), LAWN);
  };
  // One gate, in the longest straight piece.
  const pieces = gardens.flatMap((runs) => runs.flatMap((run) => run.slice(1).map((q, i) => ({ q, long: Math.hypot(q.at[0] - run[i]!.at[0], q.at[1] - run[i]!.at[1]) }))));
  const widest = pieces.reduce<{ q: Run[number]; long: number } | null>((best, p) => (p.long > (best?.long ?? GATE + 3) ? p : best), null);

  for (const [i, e] of edges.entries()) {
    const next = (i + 1) % edges.length;
    const foot = (along: number): P => between(e.a, e.b, along / e.length);
    for (const run of gardens[i]!) {
      run.slice(1).forEach((q, k) => {
        const p = run[k]!;
        const long = Math.hypot(q.at[0] - p.at[0], q.at[1] - p.at[1]);
        const gate = q === widest?.q ? { at: (long - GATE) * (own & 1 ? 0.7 : 0.3), wide: GATE } : null;
        fence(site, { kind, high, colour: wall, ...(gate && { gates: [gate] }) }, [p.at, q.at]);
        const spans: [number, number][] = gate ? [[0, gate.at / long], [(gate.at + GATE) / long, 1]] : [[0, 1]];
        for (const [s, t] of spans) {
          const parts = Math.max(1, Math.ceil(((t - s) * long) / 10));
          for (let m = 0; m < parts; m++) {
            const [u, v] = [s + ((t - s) * m) / parts, s + ((t - s) * (m + 1)) / parts];
            lawn(between(p.at, q.at, u), between(p.at, q.at, v), foot(p.along + (q.along - p.along) * v), foot(p.along + (q.along - p.along) * u));
          }
        }
      });
    }
    // Round the corner to the next garden, or back to the building.
    const [here, there] = [ends(i), starts(next)];
    if (here && there) {
      if (Math.hypot(there[0] - here[0], there[1] - here[1]) < DEEP * 1.6) {
        fence(site, { kind, high, colour: wall }, [here, there]);
        lawn(here, there, e.b, e.b);
      }
    } else if (here) fence(site, { kind: 'wall', high: high * 0.95, colour: wall }, [here, e.b]);
    else if (there) fence(site, { kind: 'wall', high: high * 0.95, colour: wall }, [e.b, there]);
  }
}
