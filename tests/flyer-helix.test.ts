import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { railRuns } from '../src/modules/flyer-helix/helix.ts';
import { AREAS, PIECES, areaCentre, build, buildArea, type Area, type Name } from '../src/modules/flyer-helix/pieces.ts';
import {
  BRIDGE_LENGTH, BRIDGE_TOP, DECK_HALF, LAND, LINK, PIT_LENGTH, PODS, TRACK, deckHeight, mix, pit, station,
} from '../src/modules/flyer-helix/places.ts';
import { BlockerIndex } from '../src/world/blockers.ts';
import { GroundIndex } from '../src/world/ground.ts';
import { unpackTile } from '../src/world/tilefile.ts';

const folder = new URL('../public/tiles/flyer-helix/', import.meta.url);
const ground = new GroundIndex();
const blockers = new BlockerIndex();
for (const id of (JSON.parse(readFileSync(new URL('index.json', folder), 'utf8')) as { tiles: string[] }).tiles) {
  const tile = await unpackTile(new Uint8Array(readFileSync(new URL(`${id}.tile`, folder))).buffer);
  ground.add(tile);
  blockers.add(tile);
}

/** Whether a railing or wall lies within `reach` of a point at this height. */
function blocked(x: number, z: number, y: number, reach: number): boolean {
  return blockers.near(x, z, reach).some((b) => {
    if (b.kind !== 'wall' || b.bottom > y + 1 || b.top < y + 0.3) return false;
    const [dx, dz] = [b.bx - b.ax, b.bz - b.az];
    const t = Math.max(0, Math.min(1, ((x - b.ax) * dx + (z - b.az) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(b.ax + dx * t - x, b.az + dz * t - z) < reach;
  });
}

/** Distance from a point to the nearest side of an outline, or 0 inside it. */
function toRing(points: Float32Array, x: number, z: number): number {
  let best = Infinity;
  let inside = false;
  for (let i = 0, j = points.length - 2; i < points.length; j = i, i += 2) {
    const [ax, az, bx, bz] = [points[j]!, points[j + 1]!, points[i]!, points[i + 1]!];
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
    const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)));
    best = Math.min(best, Math.hypot(ax + (bx - ax) * t - x, az + (bz - az) * t - z));
  }
  return inside ? 0 : best;
}

describe('the Helix deck', () => {
  it('starts and ends on the ground and never climbs steeply', () => {
    expect(deckHeight(0)).toBeCloseTo(LAND + 0.12);
    expect(deckHeight(BRIDGE_LENGTH)).toBeCloseTo(LAND + 0.12);
    expect(deckHeight(BRIDGE_LENGTH / 2)).toBeCloseTo(BRIDGE_TOP);
    for (let s = 0; s < BRIDGE_LENGTH - 1; s++) expect(Math.abs(deckHeight(s + 1) - deckHeight(s))).toBeLessThan(0.092);
  });

  it('can be ridden end to end with nothing in the way', () => {
    for (let s = 0.5; s < BRIDGE_LENGTH - 0.5; s += 0.5) {
      const p = station(s);
      for (const west of [-2, 0, 2]) {
        const hit = ground.groundAt(p.x + p.wx * west, p.z + p.wz * west, p.y);
        expect(hit?.height, `deck at ${s} m`).toBeCloseTo(p.y, 1);
      }
      expect(blocked(p.x, p.z, p.y, 2), `clear at ${s} m`).toBe(false);
    }
  });

  it('has a railing along both sides, open only at the pods and the link', () => {
    for (const side of [1, -1] as const) {
      for (const [from, to] of railRuns(side)) {
        for (let s = from + 0.2; s < to; s += 1) {
          const p = station(s);
          const at = side * (DECK_HALF - 0.05);
          expect(blocked(p.x + p.wx * at, p.z + p.wz * at, p.y, 0.15), `side ${side} at ${s} m`).toBe(true);
        }
      }
    }
  });

  it('lets a bike into every pod and onto the link', () => {
    for (const pod of PODS) {
      const p = station(pod.s);
      for (let out = 0; out <= pod.out; out += 0.4) {
        const [x, z] = [p.x + pod.wx * out, p.z + pod.wz * out];
        expect(ground.groundAt(x, z, p.y)?.height).toBeCloseTo(p.y, 0);
        expect(blocked(x, z, p.y, 1.2)).toBe(false);
      }
    }
    const p = station(LINK.s);
    for (let t = 0; t <= 1; t += 0.05) {
      const [x, z] = [p.x + (LINK.end[0] - p.x) * t, p.z + (LINK.end[1] - p.z) * t];
      expect(Math.abs(ground.groundAt(x, z, p.y)!.height - mix(p.y, BRIDGE_TOP, t))).toBeLessThan(0.06);
      expect(blocked(x, z, p.y, 1.2)).toBe(false);
    }
  });

  it('is level and open where two paths cross its south end', () => {
    for (const [a, b] of [[[1032, 69.5], [1080, 85.1]], [[1039.5, 89.7], [1054.9, 94.6]]] as const) {
      for (let t = 0; t <= 1; t += 0.02) {
        const [x, z] = [mix(a[0], b[0], t), mix(a[1], b[1], t)];
        const deck = ground.groundAt(x, z, LAND + 5);
        if (deck) expect(deck.height).toBeCloseTo(LAND + 0.12);
        expect(blocked(x, z, LAND, 1.2), `clear at ${x}, ${z}`).toBe(false);
      }
    }
  });
});

describe('the pit straight', () => {
  it('leaves the road past its north end open', () => {
    for (let t = 0; t <= 1; t += 0.02) {
      const [x, z] = [mix(1462.5, 1490, t), mix(-641, -645.9, t)];
      for (const b of blockers.near(x, z, 2)) if (b.kind === 'ring') expect(toRing(b.points, x, z)).toBeGreaterThan(2);
    }
  });

  it('is paved and clear from end to end', () => {
    for (let a = -25; a < PIT_LENGTH + 20; a += 2) {
      const [x, z] = pit(a, (TRACK.inner + TRACK.outer) / 2);
      expect(ground.groundAt(x, z, LAND)?.surface.name).toBe('road');
      for (const b of blockers.near(x, z, 2)) if (b.kind === 'ring') expect(toRing(b.points, x, z)).toBeGreaterThan(2);
    }
  });
});

describe('the models', () => {
  const names: Name[] = [...PIECES.keys(), 'rim', 'spokes', 'capsule'];

  it('have no broken corners', () => {
    for (const name of names) {
      for (const close of [true, false]) {
        for (const { position, normal, index } of Object.values(build(name, close))) {
          expect(position.every(Number.isFinite)).toBe(true);
          expect(index.length % 3).toBe(0);
          for (let i = 0; i < normal.length; i += 21) {
            expect(Math.hypot(normal[i]!, normal[i + 1]!, normal[i + 2]!), `${name} ${close}`).toBeGreaterThan(110);
          }
        }
      }
    }
  });

  it('are the same when joined for the view from far away', () => {
    for (const area of Object.keys(AREAS) as Area[]) {
      for (const [finish, joined] of Object.entries(buildArea(area))) {
        AREAS[area].forEach((name, i) => {
          const alone = build(name, false)[finish as 'steel'];
          const from = joined.ends[i - 1] ?? 0;
          expect(joined.ends[i]! - from, `${name} ${finish}`).toBe(alone?.index.length ?? 0);
          if (!alone) return;
          const corner = (s: { position: Float32Array; index: ArrayLike<number> }, at: number, centre: number[]): number[] =>
            [0, 1, 2].map((k) => s.position[s.index[at]! * 3 + k]! + centre[k]!);
          for (const at of [0, alone.index.length - 1]) {
            corner(joined, from + at, areaCentre(area)).forEach((v, k) => expect(v).toBeCloseTo(corner(alone, at, PIECES[name]!.centre)[k]!, 2));
          }
        });
      }
    }
  });

  it('stay cheap from far away', () => {
    const triangles = (name: Name): number => Object.values(build(name, false)).reduce((sum, s) => sum + s.index.length / 3, 0);
    const total = names.reduce((sum: number, name) => sum + triangles(name) * (name === 'rim' || name === 'capsule' ? 28 : 1), 0);
    expect(total).toBeLessThan(60_000);
  });
});
