import type { Blocker, GroundHit, World } from '../../src/core/module.ts';
import { SURFACES } from '../../src/world/surfaces.ts';

/**
 * A small made-up block with one of everything the bike has to cope with.
 * The tests ride the same ground as the page, so a fix in one holds in both.
 */
const LAND = 3;
const WATER = 1.5;
export const HALF_SIZE = 150;
export const CANAL = { near: -70, far: -90 };
const BRIDGE = { halfWidth: 7, start: -62, end: -98, rise: 2.4 };
export const FLYOVER = { z: -125, halfWidth: 5, flat: 35, end: 105, height: 6 };
const HILL = { x: 85, z: 75, height: 7, radius: 38 };
export const LEDGE = { minX: 20, maxX: 34, minZ: 14, maxZ: 26, height: 0.6 };

const surface = (name: string) => SURFACES.find((s) => s.name === name)!;
const between = (v: number, a: number, b: number) => v >= Math.min(a, b) && v <= Math.max(a, b);

export const blockers: Blocker[] = [];
export const buildings: { x: number; z: number; w: number; d: number; h: number }[] = [];

function building(x: number, z: number, w: number, d: number, h: number): void {
  buildings.push({ x, z, w, d, h });
  const points = new Float32Array([
    x - w / 2, z - d / 2, x + w / 2, z - d / 2, x + w / 2, z + d / 2, x - w / 2, z + d / 2,
  ]);
  blockers.push({ kind: 'ring', points, bottom: LAND, top: LAND + h });
}

export const posts: { x: number; z: number; radius: number; h: number }[] = [];

function post(x: number, z: number, radius: number, h: number): void {
  posts.push({ x, z, radius, h });
  blockers.push({ kind: 'circle', x, z, radius, bottom: LAND, top: LAND + h });
}

function wall(ax: number, az: number, bx: number, bz: number, bottom: number, top: number): void {
  blockers.push({ kind: 'wall', ax, az, bx, bz, bottom, top });
}

building(-26, -28, 30, 26, 18);
building(-26, 30, 30, 26, 32);
// Two shophouse blocks with a 1.8 m alley between them.
building(-60, 30, 30, 26, 10);
building(-58.2 - 33.6, 30, 30, 26, 10);
building(30, -34, 34, 24, 24);
building(72, -34, 34, 24, 14);
building(-70, -34, 34, 24, 40);
for (let i = 0; i < 8; i++) post(3 + (i % 2) * 0.6, 40 + i * 6, 0.05, 1);
for (let i = 0; i < 9; i++) {
  const x = -120 + i * 30 + (i === 4 ? 9 : 0);
  post(x, 12, 0.25, 7);
  post(x, -12, 0.25, 7);
}

function bridgeHeight(z: number): number {
  const t = (z - BRIDGE.start) / (BRIDGE.end - BRIDGE.start);
  return LAND + Math.sin(Math.PI * t) ** 2 * BRIDGE.rise;
}

for (let z = BRIDGE.start; z > BRIDGE.end; z -= 4) {
  const low = Math.min(bridgeHeight(z), bridgeHeight(z - 4));
  for (const x of [-BRIDGE.halfWidth, BRIDGE.halfWidth]) wall(x, z, x, z - 4, low - 0.5, low + 1.4);
}

export function deckHeight(x: number, z: number): number | null {
  if (Math.abs(x) <= BRIDGE.halfWidth && between(z, BRIDGE.start, BRIDGE.end)) return bridgeHeight(z);
  // No railings on the flyover, on purpose: map data will miss some too.
  if (Math.abs(z - FLYOVER.z) <= FLYOVER.halfWidth && Math.abs(x) <= FLYOVER.end) {
    const ramp = Math.min(1, (FLYOVER.end - Math.abs(x)) / (FLYOVER.end - FLYOVER.flat));
    return LAND + FLYOVER.height * ramp;
  }
  return null;
}

export function landAt(x: number, z: number): { height: number; name: string } {
  if (between(z, CANAL.near, CANAL.far)) return { height: WATER, name: 'water' };
  const hill = Math.hypot(x - HILL.x, z - HILL.z) / HILL.radius;
  const lift = hill < 1 ? ((1 + Math.cos(Math.PI * hill)) / 2) * HILL.height : 0;
  if (between(x, LEDGE.minX, LEDGE.maxX) && between(z, LEDGE.minZ, LEDGE.maxZ)) {
    return { height: LAND + LEDGE.height, name: 'plaza' };
  }
  const roadGap = Math.min(Math.abs(x) - 6, Math.abs(z) - 6);
  const name = roadGap <= 0 ? 'road' : roadGap <= 4 ? 'footpath' : 'grass';
  return { height: LAND + lift + surface(name).rise, name };
}

const bounds = blockers.map((blocker) => {
  const range = (values: number[], pad = 0) => [Math.min(...values) - pad, Math.max(...values) + pad];
  const even = (points: Float32Array, offset: number) => [...points].filter((_, i) => i % 2 === offset);
  const [xs, zs] = blocker.kind === 'ring'
    ? [range(even(blocker.points, 0)), range(even(blocker.points, 1))]
    : blocker.kind === 'wall'
      ? [range([blocker.ax, blocker.bx]), range([blocker.az, blocker.bz])]
      : [range([blocker.x], blocker.radius), range([blocker.z], blocker.radius)];
  return { blocker, minX: xs[0], maxX: xs[1], minZ: zs[0], maxZ: zs[1] };
});

export const world: World = {
  groundAt(x, z, y): GroundHit | null {
    if (Math.abs(x) > HALF_SIZE || Math.abs(z) > HALF_SIZE) return null;
    const land = landAt(x, z);
    const deck = deckHeight(x, z);
    const onDeck = deck !== null && deck <= y + 0.6 && deck >= land.height - 0.1;
    if (!onDeck && land.height > y + 0.6) return null;
    return {
      height: onDeck ? deck : land.height,
      surface: surface(onDeck ? 'road' : land.name),
      nx: 0, ny: 1, nz: 0,
      deck: onDeck,
    };
  },
  addBlockerSource: () => () => {},
  blockersNear(x, z, radius) {
    return bounds
      .filter((b) => b.minX <= x + radius && b.maxX >= x - radius && b.minZ <= z + radius && b.maxZ >= z - radius)
      .map((b) => b.blocker);
  },
  status: (x, z) => (Math.abs(x) > HALF_SIZE || Math.abs(z) > HALF_SIZE ? 'empty' : 'ready'),
};
