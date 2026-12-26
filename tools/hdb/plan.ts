/** Works out what to build on each HDB outline: the block, any podium under it, and what it replaces on the map. */
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { parseTileId, tileOrigin } from '../../src/world/grid.ts';
import { ROOT, type Feature } from '../buildings/city.ts';
import { hash } from '../buildings/look.ts';
import { area, boundingBox, centroid, contains, orient, rectangle, tidy, toRing, type P, type Ring } from '../buildings/shape.ts';
import { isOldFlat } from '../tiong-bahru/blocks.ts';
import type { GroundFloor } from './ground.ts';
import type { HdbBlock } from './types.ts';

/** Built by hand: Toa Payoh's town centre with HDB Hub, the mall and the bus interchange, and markets. */
const BY_HAND = new Set([
  ...['480', '490', '500', '520', '530'].map((n) => `${n}|LOR 6 TOA PAYOH`),
  // Hawker centres, which tools/hawker builds, and Tekka Centre.
  '665|BUFFALO RD',
  // Changi Village: flats, food centre and car park are in tools/buildings/landmarks/changi-village*.ts.
  ...['1', '2', '3', '4', '5', '6'].map((n) => `${n}|CHANGI VILLAGE RD`), '1A|TELOK PAKU RD',
  '75|LOR 5 TOA PAYOH', '210|LOR 8 TOA PAYOH', '74|LOR 4 TOA PAYOH', '22|LOR 7 TOA PAYOH', '127|LOR 1 TOA PAYOH', '93|LOR 4 TOA PAYOH',
]);
/** Toa Payoh's dragon playground, which has a model of its own. */
const DRAGON = '0a12af3e';
export const STOREY = 2.8;
/** Floor to floor at the ground, with a ceiling at 3.4 m and a beam above it. */
export const GROUND_STOREY = 3.9;
export const SHOP_STOREY = 4;

export type Kind = 'homes' | 'shops' | 'market' | 'carpark' | 'pavilion';

/** One thing to build. Rings are in world metres. */
export interface Plan {
  block: HdbBlock;
  tile: string;
  kind: Kind;
  ring: Ring;
  holes: Ring[];
  storeys: number;
  ground: GroundFloor;
  /** The podium it rises from. */
  on?: Plan;
  /** Storeys below its own first one. */
  below: number;
  seed: number;
}

export const contained = (ring: Ring, holes: Ring[], x: number, z: number): boolean => contains(ring, x, z) && !holes.some((h) => contains(h, x, z));

type Box4 = [number, number, number, number];
const boxOf = (ring: Ring): Box4 => {
  const box: Box4 = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, z] of ring) {
    box[0] = Math.min(box[0], x);
    box[1] = Math.min(box[1], z);
    box[2] = Math.max(box[2], x);
    box[3] = Math.max(box[3], z);
  }
  return box;
};

/** Points spread evenly inside a shape. */
export function spread(ring: Ring, holes: Ring[] = [], across = 14): P[] {
  const [x0, z0, x1, z1] = boxOf(ring);
  const out: P[] = [];
  for (let i = 0; i < across; i++) {
    for (let j = 0; j < across; j++) {
      const p: P = [x0 + ((i + 0.5) / across) * (x1 - x0), z0 + ((j + 0.5) / across) * (z1 - z0)];
      if (contained(ring, holes, ...p)) out.push(p);
    }
  }
  return out;
}

/** Finds the shapes near a point without looking through all of them. */
export class Near<T extends { ring: Ring }> {
  private cells = new Map<string, T[]>();
  constructor(items: T[]) {
    for (const item of items) {
      const [x0, z0, x1, z1] = boxOf(item.ring);
      for (let i = Math.floor(x0 / 64); i <= Math.floor(x1 / 64); i++) {
        for (let j = Math.floor(z0 / 64); j <= Math.floor(z1 / 64); j++) {
          const key = `${i},${j}`;
          const list = this.cells.get(key);
          if (list) list.push(item);
          else this.cells.set(key, [item]);
        }
      }
    }
  }
  at(x: number, z: number): T[] {
    return (this.cells.get(`${Math.floor(x / 64)},${Math.floor(z / 64)}`) ?? []).filter((t) => contains(t.ring, x, z));
  }
}

interface Shape {
  ring: Ring;
  height: number;
  feature: Feature;
  owner: Feature;
}

async function readTiles<T>(folder: string): Promise<{ tile: string; items: T[] }[]> {
  let files: string[] = [];
  try {
    files = (await readdir(folder)).filter((f) => f.endsWith('.json')).sort();
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
  return Promise.all(files.map(async (f) => ({ tile: f.slice(0, -5), items: JSON.parse(await readFile(join(folder, f), 'utf8')) as T[] })));
}

const ringsOf = (polygon: number[][], tile: string): Ring[] => {
  const { tx, ty } = parseTileId(tile);
  const o = tileOrigin(tx, ty);
  return polygon.map((flat, i) => orient(tidy(toRing(flat).map(([x, z]): P => [x + o.x, z + o.z])), i > 0)).filter((r) => r.length > 2);
};

const has = (b: HdbBlock, use: NonNullable<HdbBlock['uses']>[number]): boolean => b.uses?.includes(use) ?? false;

function kindOf(b: HdbBlock): Kind {
  if (b.units || has(b, 'residential')) return 'homes';
  if (has(b, 'precinct_pavilion')) return 'pavilion';
  if (has(b, 'multistorey_carpark') && !has(b, 'commercial')) return 'carpark';
  if (has(b, 'market_hawker') && !has(b, 'commercial')) return 'market';
  if (b.uses) return 'shops';
  return 'homes';
}

export interface Playground {
  id: string;
  tile: string;
  at: P;
  outline?: Ring;
}

export interface Plans {
  plans: Plan[];
  /** Mapped buildings that these replace, by the first eight characters of their id. */
  replaces: string[];
  playgrounds: Playground[];
}

export async function makePlans(folders: { blocks?: string; buildings?: string; playgrounds?: string } = {}): Promise<Plans> {
  const blocks = await readTiles<HdbBlock>(folders.blocks ?? join(ROOT, 'data/map/hdb'));
  const mapped = await readTiles<Feature>(folders.buildings ?? join(ROOT, 'data/map/buildings'));
  const play = await readTiles<{ id: string; at: P; outline?: number[] }>(folders.playgrounds ?? join(ROOT, 'data/map/playgrounds'));

  const plans: Plan[] = [];
  for (const { tile, items } of blocks) {
    for (const block of items) {
      if (BY_HAND.has(`${block.block}|${block.street}`) || isOldFlat(block)) continue;
      block.polygons.forEach((polygon, i) => {
        const [ring, ...holes] = ringsOf(polygon, tile);
        if (!ring || area(ring) < 8) return;
        const kind = kindOf(block);
        // Offices such as HDB Hub are not flats. The ordinary builder draws those.
        if (kind === 'shops' && (block.storeys ?? 0) > 8) return;
        plans.push({
          block, tile, kind, ring, holes: holes.filter((h) => area(h) > 6), storeys: Math.max(1, block.storeys ?? 12),
          ground: kind === 'homes' ? block.ground : 'shops', below: 0, seed: hash(`${block.id}/${i}`),
        });
      });
    }
  }

  const shapes: Shape[] = [];
  for (const { tile, items } of mapped) {
    for (const owner of items) {
      for (const feature of [owner, ...(owner.parts ?? [])]) {
        for (const polygon of feature.polygons) {
          const [ring] = ringsOf([polygon[0]!], tile);
          if (ring) shapes.push({ ring, height: feature.height, feature, owner });
        }
      }
    }
  }
  const shapesNear = new Near(shapes);

  // Some outlines take in a whole shopping podium, and the homes stand on a small part of it.
  let blocksNear = new Near(plans);
  for (const plan of [...plans]) {
    const { block, kind, ring } = plan;
    const homes = block.units ?? 0;
    const size = area(ring) - plan.holes.reduce((s, h) => s + area(h), 0);
    if (kind !== 'homes' || !homes || plan.storeys < 6 || (size * (plan.storeys - 1)) / homes < 260) continue;
    const seen = new Set<Shape>();
    for (const [x, z] of spread(ring, plan.holes, 24)) for (const s of shapesNear.at(x, z)) seen.add(s);
    const towers = [...seen].filter((s) => {
      const [x, z] = centroid(s.ring);
      return s.height > 22 && s.height > plan.storeys * 1.6 && area(s.ring) > 150 && area(s.ring) < size * 0.6 && contains(ring, x, z) &&
        !blocksNear.at(x, z).some((other) => other !== plan && other.kind === 'homes');
    }).map((s) => s.ring);
    // The map can hold a tower twice.
    const apart = towers.filter((t, i) => !towers.slice(0, i).some((u) => contains(u, ...centroid(t))));
    if (!apart.length) {
      // Not on the map, so stand a plain slab of the right size on the podium.
      const box = boundingBox(ring);
      const across = Math.min(6.5, box.across * 0.8);
      const long = Math.min(box.along * 0.95, (homes * 95) / (plan.storeys - 1) / 4 / across);
      apart.push(rectangle(box.cx, box.cz, box.ux, box.uz, long, across));
    }
    const podium: Plan = { ...plan, kind: 'shops', ground: block.ground === 'shops' ? 'shops' : 'open', storeys: Math.min(4, Math.max(2, Math.floor(plan.storeys / 8))) };
    plans.splice(plans.indexOf(plan), 1, podium,
      ...apart.map((t, i): Plan => ({ ...plan, ring: t, holes: [], on: podium, below: podium.storeys, ground: 'open', seed: hash(`${block.id}/tower${i}`) })));
  }

  // A tower inside the outline of a lower, larger building stands on its roof.
  blocksNear = new Near(plans);
  for (const plan of plans) {
    if (plan.on || plan.kind !== 'homes') continue;
    const points = spread(plan.ring, plan.holes);
    const inside = new Map<Plan, number>();
    for (const [x, z] of points) {
      for (const other of blocksNear.at(x, z)) {
        if (other === plan || other.on || other.kind === 'homes' || other.storeys >= plan.storeys || other.holes.some((h) => contains(h, x, z))) continue;
        inside.set(other, (inside.get(other) ?? 0) + 1);
      }
    }
    const [best] = [...inside].sort((a, b) => b[1] - a[1]);
    if (!best || best[1] < points.length * 0.5) continue;
    plan.on = best[0];
    plan.below = best[0].storeys;
    plan.ground = 'open';
  }

  // Two outlines of the same thing: keep the one that is a building in its own right.
  const replaces = new Set<string>();
  const byOwner = new Map<Feature, { inside: number; all: number }>();
  for (const s of shapes) {
    if (s.feature !== s.owner) continue;
    const count = byOwner.get(s.owner) ?? { inside: 0, all: 0 };
    for (const [x, z] of spread(s.ring, [], 16)) {
      count.all++;
      if (blocksNear.at(x, z).some((p) => !p.holes.some((h) => contains(h, x, z)))) count.inside++;
    }
    byOwner.set(s.owner, count);
  }
  for (const [owner, { inside, all }] of byOwner) if (inside > all * 0.45) replaces.add(owner.id.slice(0, 8));

  const playgrounds = play.flatMap(({ tile, items }) => {
    const { tx, ty } = parseTileId(tile);
    const o = tileOrigin(tx, ty);
    return items.map((p): Playground => ({
      id: p.id, tile, at: [p.at[0] + o.x, p.at[1] + o.z], ...(p.outline ? { outline: orient(toRing(p.outline).map(([x, z]): P => [x + o.x, z + o.z])) } : {}),
    }));
  }).filter((p) => !p.id.startsWith(DRAGON)).filter((p) => plans.some((b) => Math.hypot(b.ring[0]![0] - p.at[0], b.ring[0]![1] - p.at[1]) < 220));
  return { plans, replaces: [...replaces].sort(), playgrounds };
}
