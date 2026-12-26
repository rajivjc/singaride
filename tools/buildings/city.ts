/** Reads the map around a tile: building outlines, streets and the ground. */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { TILE_SIZE, tileId, tileOrigin, worldToTile } from '../../src/world/grid.ts';
import { SURFACES, surfaceId } from '../../src/world/surfaces.ts';
import { unpackTile, type Tile } from '../../src/world/tilefile.ts';
import { facing } from './faces.ts';
import { asHomes } from './estates.ts';
import { PAVILIONS, pavilionStyle, pick, type Look } from './look.ts';
import { area, centroid, contains, orient, setBack, signedArea, tidy, toRing, type P, type Ring } from './shape.ts';

export const ROOT = join(import.meta.dirname, '../..');

/** As written by tools/map. Heights are above the ground. */
export interface Feature {
  id: string;
  name?: string;
  class?: string;
  base: number;
  height: number;
  heightSource: 'measured' | 'floors' | 'guess';
  floors?: number;
  roofShape?: string;
  roofHeight?: number;
  wallColour?: string;
  roofColour?: string;
  polygons: number[][][];
  parts?: Feature[];
}

/** One solid piece of a building, in world metres. */
export interface Block {
  feature: Feature;
  /** The building this is a part of, or the feature itself. */
  owner: Feature;
  tile: string;
  ring: Ring;
  holes: Ring[];
  area: number;
  /** Heights above sea level. */
  ground: number;
  bottom: number;
  top: number;
  order: number;
  look: Look;
}

export interface Street {
  id: string;
  kind: string;
  class: string;
  name?: string;
  width: number;
  level: number;
  /** World x, y, z. */
  points: [number, number, number][];
}

const readJson = async <T>(path: string): Promise<T | null> => {
  try {
    return JSON.parse(await readFile(path, 'utf8')) as T;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw error;
  }
};

/** Settings that can be corrected by hand in corrections.json. */
export type Correction = Partial<Pick<Feature, 'base' | 'height' | 'floors' | 'wallColour' | 'roofColour' | 'class' | 'roofShape' | 'polygons'>> & {
  /** Leave it out: it is not there, or a landmark model replaces it. */
  hide?: boolean;
  /** Draw in the walls and corners that stand on a road, behind the kerb. For an outline that lies a few metres off. */
  offRoad?: boolean;
  /** Use the outline, not the parts. */
  ignoreParts?: boolean;
  /** Also draw the outline, up to this many metres: for a podium that the map's parts leave out. */
  podium?: number;
  /**
   * A tower on a wider base, within one outline. Its walls start `from` metres up and stand `back`
   * metres inside the outline: one number for all sides, or one for each side by the names that
   * `faces` takes in surveys. Sides without a number go straight up.
   */
  tower?: { from: number; back: number | Record<string, number> };
  look?: Partial<Look>;
  why?: string;
};

/** A height that somebody worked out for a building the map only guesses at, from data/heights. */
export interface KnownHeight {
  /** Metres from the ground to the main roof. */
  height?: number;
  floors?: number;
  source: string;
  confidence: 'high' | 'medium' | 'low';
}

const OPEN = new Set(['land', 'grass', 'plaza'].map(surfaceId));

export class City {
  private corrections: Record<string, Correction>;
  private decide: (feature: Feature, owner: Feature, size: number, correction?: Correction) => Look;
  private tiles = new Map<string, Block[]>();
  private streets = new Map<string, Street[]>();
  private grounds = new Map<string, Tile | null>();
  private features = new Map<string, Feature[]>();
  private mapped = new Map<string, Ring[]>();

  constructor(corrections: Record<string, Correction>, decide: City['decide']) {
    this.corrections = corrections;
    this.decide = decide;
  }

  correction(feature: Feature): Correction | undefined {
    return this.corrections[feature.id.slice(0, 8)];
  }

  /** Loads a tile and the ones around it. Everything else then works without waiting. */
  async open(tx: number, ty: number): Promise<void> {
    const around: [number, number][] = [];
    for (let x = tx - 1; x <= tx + 1; x++) for (let y = ty - 1; y <= ty + 1; y++) around.push([x, y]);
    // The ground first, because buildings stand on it.
    for (const [x, y] of around) await this.loadGround(x, y);
    for (const [x, y] of around) await this.loadBuildings(x, y);
  }

  private async loadGround(tx: number, ty: number): Promise<void> {
    const id = tileId(tx, ty);
    if (this.grounds.has(id)) return;
    let tile: Tile | null = null;
    try {
      tile = await unpackTile(new Uint8Array(await readFile(join(ROOT, 'public/tiles/ground', `${id}.tile`))).buffer);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
    this.grounds.set(id, tile);
    const origin = tileOrigin(tx, ty);
    const lines = (tile?.data?.lines ?? []) as (Omit<Street, 'points'> & { points: number[] })[];
    this.streets.set(id, lines.map((line) => {
      const points: Street['points'] = [];
      for (let i = 0; i < line.points.length; i += 3) {
        points.push([line.points[i]! + origin.x, line.points[i + 1]!, line.points[i + 2]! + origin.z]);
      }
      return { ...line, points };
    }));
  }

  private async loadBuildings(tx: number, ty: number): Promise<void> {
    const id = tileId(tx, ty);
    if (this.tiles.has(id)) return;
    const blocks: Block[] = [];
    this.tiles.set(id, blocks);
    const origin = tileOrigin(tx, ty);
    const features = (await readJson<Feature[]>(join(ROOT, 'data/map/buildings', `${id}.json`))) ?? [];
    const heights = (await readJson<Record<string, KnownHeight>>(join(ROOT, 'data/heights', `${id}.json`))) ?? {};
    // Sides named after a street and rows by a kerb need the streets all round, whichever tile was opened first.
    if (features.length) {
      for (let x = tx - 1; x <= tx + 1; x++) for (let y = ty - 1; y <= ty + 1; y++) await this.loadGround(x, y);
    }
    const add = (raw: Feature, owner: Feature, own: Correction = {}): void => {
      const said = this.correction(raw) ?? (raw === owner ? undefined : this.correction(owner));
      const correction = said && { ...said, ...own };
      if (correction?.hide) return;
      const feature = raw === owner || this.correction(raw) ? { ...raw, ...correction } : { ...raw, class: raw.class ?? owner.class };
      // Storeys that somebody counted say more than a height that was worked out.
      const counted = correction?.floors && raw.heightSource !== 'measured' ? { floors: correction.floors, source: 'counted', confidence: 'high' as const } : undefined;
      const known = raw === owner && correction?.height === undefined ? counted ?? heights[raw.id.slice(0, 8)] : undefined;
      const usual = known && usualHeight(known);
      // tools/hdb draws the tall blocks, and what the map has there is the low part round their foot.
      const tall = known?.source === 'hdb' && usual! > feature.height ? undefined : usual;
      if (tall !== undefined) {
        // Only what lies above the building's foot is drawn.
        feature.height = Math.max(tall, feature.base + 2.5);
        if (known!.floors && !correction?.floors) feature.floors = known!.floors;
      }
      if (feature.heightSource === 'guess' && correction?.height === undefined && (tall === undefined || known!.confidence === 'low')) {
        const size = feature.polygons.reduce((sum, p) => sum + area(toRing(p[0]!)), 0);
        feature.height = Math.min(feature.height, feature.base + likelyMost(size), feature.name ? 120 : 45);
      }
      for (const polygon of feature.polygons) {
        const [ring, ...holes] = polygon.map((flat, i) =>
          orient(tidy(toRing(flat).map(([x, z]): P => [x + origin.x, z + origin.z])), i > 0));
        if (!ring || ring.length < 3 || area(ring) < 3) continue;
        const ground = Math.min(...ring.map(([x, z]) => this.groundAt(x, z)));
        const tower = correction?.tower;
        const put = (piece: Feature, outline: Ring, look: Look): void => void blocks.push({
          feature: piece, owner, tile: id, ring: outline, holes: holes.filter((h) => h.length > 2 && area(h) > 2), area: area(outline), ground,
          bottom: ground + piece.base, top: ground + piece.height, order: tx * 1e7 + ty * 1e4 + blocks.length, look,
        });
        const look = this.decide(feature, owner, area(ring), correction);
        if (!tower) {
          put(feature, ring, look);
          continue;
        }
        const upper = this.towerOn(ring, tower.back);
        if (!upper || feature.height < tower.from + 3) throw new Error(`${raw.id.slice(0, 8)}: its \`tower\` ${upper ? `starts at ${tower.from} m, but the building is ${feature.height} m high` : 'stands so far back that nothing is left of it'}`);
        put({ ...feature, height: tower.from }, ring, { ...look, roof: 'flat' });
        put({ ...feature, base: tower.from }, upper, look);
      }
    };
    this.features.set(id, features);
    for (const feature of features) {
      const useParts = feature.parts?.length && !this.correction(feature)?.ignoreParts;
      if (useParts) {
        const podium = this.correction(feature)?.podium;
        if (podium) add(feature, feature, { height: podium, base: 0 });
        for (const part of feature.parts!) add(part, feature);
      } else add(feature, feature);
    }
    // A height above the street that somebody looked up is kept.
    settle(blocks.filter((b) => this.correction(b.feature)?.base === undefined), blocks);
    const looked = (block: Block): boolean => { const said = this.correction(block.feature); return said?.look !== undefined || said?.height !== undefined; };
    standAlone(blocks, looked);
    asHomes(tx, ty, blocks, this, looked);
    for (const block of blocks) this.giveWay(block, blocks);
    const off = blocks.filter((block) => (this.correction(block.feature) ?? this.correction(block.owner))?.offRoad);
    if (off.length || blocks.some((block) => block.look.kind === 'shophouse')) {
      const rings: Ring[] = [];
      for (let x = tx - 1; x <= tx + 1; x++) for (let y = ty - 1; y <= ty + 1; y++) rings.push(...(await this.outlines(x, y)));
      for (const block of off) block.ring = cornersIn(behindKerb(block.ring, (x, z) => this.isRoad(x, z), rings), (x, z) => this.isRoad(x, z));
      const houses = blocks.filter((block) => block.look.kind === 'shophouse');
      // A newer house in such a row moves with it.
      const rows = [...houses, ...blocks.filter((block) => (block.look.kind === 'block' || block.look.kind === 'house') && block.area < 420 && block.feature.id === block.owner.id &&
        houses.some((house) => block.ring.filter((p) => house.ring.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.4)).length > 1))];
      for (const block of rows) block.ring = behindKerb(block.ring, (x, z) => this.isRoad(x, z), rings);
    }
    for (const block of blocks) {
      const { feature, owner, look } = block;
      if (look.kind === 'house' && look.wall === 'punched' && feature.id === owner.id && block.area >= 30 && feature.base === 0 && feature.height <= 6.5 && !this.correction(feature)?.look) asPavilion(block);
    }
  }

  /** The outlines of a tile's buildings as the map has them, in world metres. */
  private async outlines(tx: number, ty: number): Promise<Ring[]> {
    const id = tileId(tx, ty);
    let rings = this.mapped.get(id);
    if (!rings) {
      const origin = tileOrigin(tx, ty);
      const features = (await readJson<Feature[]>(join(ROOT, 'data/map/buildings', `${id}.json`))) ?? [];
      rings = features.flatMap((f) => f.polygons.map((p) => toRing(p[0]!).map(([x, z]): P => [x + origin.x, z + origin.z])));
      this.mapped.set(id, rings);
    }
    return rings;
  }

  /**
   * Draws in the corners that the map puts on a lane, by about a metre at most, so that
   * a bike has room beside them. A street that goes into the building opens it instead.
   */
  private giveWay(block: Block, others: Block[]): void {
    const goesIn = (ring: Ring, s: Street): boolean => s.points.some(([x, , z], i) => {
      const next = s.points[i + 1];
      return contains(ring, x, z) || (next !== undefined && ring.some((a, k) => cross(a, ring[(k + 1) % ring.length]!, [x, z], [next[0], next[2]])));
    });
    const [cx, cz] = centroid(block.ring);
    // Houses in a row keep the wall they share. A canopy beside one has no wall.
    // Everything here happens within a few metres of the outline, so what lies further off is left out first.
    const reach = around(block.ring.map(([x, z]) => [x, 0, z]), BESIDE);
    let close: Block[] | undefined;
    const shared = (corner: P): boolean => (close ??= others.filter((o) => meet(reach, around(o.ring.map(([x, z]) => [x, 0, z]), 0)))).some((o) => o !== block && o.owner !== block.owner && o.look.kind !== 'canopy' && block.look.kind !== 'canopy' && o.ring.some((a, i) => toLine(corner, a, o.ring[(i + 1) % o.ring.length]!) < 0.4));
    const before = block.ring;
    const near = this.streetsNear(cx, cz, 160);
    for (const street of near) {
      if (street.level !== 0 || street.kind === 'steps' || street.width >= 7 || !meet(reach, extent(street))) continue;
      const room = Math.min(street.width / 2, street.width / 4 + 0.65);
      const moved = block.ring.map((corner, i): P => {
        const on = nearestOn(street, ...corner);
        if (on.distance >= room || [street.points[0]!, street.points.at(-1)!].some(([x, , z]) => Math.hypot(x - on.x, z - on.z) < 0.05)) return corner;
        // Away from the lane, on the side where most of the building is.
        let [x, z] = [corner[0] - on.x, corner[1] - on.z];
        if (on.distance < 0.05) [x, z] = [cx - on.x, cz - on.z];
        else if (x * (cx - on.x) + z * (cz - on.z) < 0) [x, z] = [-x, -z];
        const by = room / Math.hypot(x, z);
        const to: P = [on.x + x * by, on.z + z * by];
        const far = Math.hypot(to[0] - before[i]![0], to[1] - before[i]![1]);
        if (shared(corner)) return corner;
        const part = Math.min(1, MOST / far);
        return [before[i]![0] + (to[0] - before[i]![0]) * part, before[i]![1] + (to[1] - before[i]![1]) * part];
      });
      // A lane that ends just short of a long wall has no corner near it, so that wall steps back.
      for (const end of [street.points[0]!, street.points.at(-1)!]) {
        const [x, , z] = end;
        // One lane that ends at a wall goes to a door. Where two meet, people ride past.
        const bend = near.some((s) => s !== street && s.level === 0 && [s.points[0]!, s.points.at(-1)!].some((p) => Math.hypot(p[0] - x, p[2] - z) < 0.05));
        const i = moved.findIndex((a, k) => {
          const gap = toLine([x, z], a, moved[(k + 1) % moved.length]!);
          return gap > (bend ? -1 : 0.5) && gap < room;
        });
        if (i < 0) continue;
        const k = (i + 1) % moved.length;
        const [a, b] = [moved[i]!, moved[k]!];
        if ([a, b].some((p) => shared(p) || Math.hypot(p[0] - x, p[1] - z) < 3)) continue;
        const by = (room - toLine([x, z], a, b)) / Math.hypot(b[0] - a[0], b[1] - a[1]);
        const [ix, iz] = [(b[1] - a[1]) * by, (a[0] - b[0]) * by];
        moved[i] = [a[0] + ix, a[1] + iz];
        moved[k] = [b[0] + ix, b[1] + iz];
      }
      if (moved.every((p, i) => p === block.ring[i]) || goesIn(moved, street)) continue;
      const left = signedArea(moved) / signedArea(before);
      if (left > 0.85 && left < 1.001) block.ring = moved;
    }
  }

  /** The outline of a tower that stands back from the walls of its base. */
  private towerOn(ring: Ring, back: number | Record<string, number>): Ring | null {
    return setBack(ring, ring.map((a, i) => {
      if (typeof back === 'number') return back;
      const b = ring[(i + 1) % ring.length]!;
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const wall = { a, b, nx: -(b[1] - a[1]) / long, nz: (b[0] - a[0]) / long };
      return Object.entries(back).find(([face]) => facing(wall, this, face))?.[1] ?? 0;
    }));
  }

  /** The outline of a building in tile metres, for landmarks modelled by hand. */
  outline(tile: string, id: string, part?: number): Ring {
    const feature = this.features.get(tile)?.find((f) => f.id.startsWith(id));
    const shape = part === undefined ? feature : feature?.parts?.[part];
    if (!shape) throw new Error(`No building ${id} in tile ${tile}`);
    return orient(tidy(toRing(shape.polygons[0]![0]!)));
  }

  blocks(tx: number, ty: number): Block[] {
    return this.tiles.get(tileId(tx, ty)) ?? [];
  }

  private near<T>(x: number, z: number, reach: number, from: Map<string, T[]>): T[] {
    const out: T[] = [];
    const a = worldToTile(x - reach, z - reach);
    const b = worldToTile(x + reach, z + reach);
    for (let tx = a.tx; tx <= b.tx; tx++) for (let ty = b.ty; ty <= a.ty; ty++) out.push(...(from.get(tileId(tx, ty)) ?? []));
    return out;
  }

  /** Everything solid over a point. Buildings may overhang their own tile. */
  over(x: number, z: number, except?: Block): Block[] {
    const out: Block[] = [];
    const [a, c] = [worldToTile(x - 128, z - 128), worldToTile(x + 128, z + 128)];
    for (let tx = a.tx; tx <= c.tx; tx++) {
      for (let ty = c.ty; ty <= a.ty; ty++) {
        const blocks = this.tiles.get(tileId(tx, ty));
        if (!blocks?.length) continue;
        const [whole, boxes] = boxesOf(blocks);
        if (x < whole[0] || x > whole[2] || z < whole[1] || z > whole[3]) continue;
        for (let i = 0, k = 0; i < blocks.length; i++, k += 4) {
          if (x < boxes[k]! || x > boxes[k + 2]! || z < boxes[k + 1]! || z > boxes[k + 3]!) continue;
          const b = blocks[i]!;
          if (b !== except && contains(b.ring, x, z) && !b.holes.some((h) => contains(h, x, z))) out.push(b);
        }
      }
    }
    return out;
  }

  /** Buildings with a corner within reach of a point. */
  blocksNear(x: number, z: number, reach: number): Block[] {
    return this.near(x, z, reach, this.tiles).filter((b) => b.ring.some((p) => Math.hypot(p[0] - x, p[1] - z) < reach));
  }

  streetsNear(x: number, z: number, reach: number): Street[] {
    return this.near(x, z, reach, this.streets);
  }

  /** Whether the map has water at a point in world metres. */
  isWater(x: number, z: number): boolean {
    return this.surfaceAt(x, z) === WATER;
  }

  isRoad(x: number, z: number): boolean {
    return this.surfaceAt(x, z) === ROAD;
  }

  /** Ground that the map gives to no road, path or water. */
  isOpenGround(x: number, z: number): boolean {
    return OPEN.has(this.surfaceAt(x, z) ?? -1);
  }

  private surfaceAt(x: number, z: number): number | undefined {
    const { tx, ty } = worldToTile(x, z);
    const o = tileOrigin(tx, ty);
    const cell = Math.min(255, Math.floor(z - o.z)) * TILE_SIZE + Math.min(255, Math.floor(x - o.x));
    return this.grounds.get(tileId(tx, ty))?.ground?.surface[cell];
  }

  /** The height people walk on: the ground, with the pavement on top where there is one. */
  pavingAt(x: number, z: number): number {
    const { tx, ty } = worldToTile(x, z);
    const o = tileOrigin(tx, ty);
    const cell = Math.min(255, Math.floor(z - o.z)) * TILE_SIZE + Math.min(255, Math.floor(x - o.x));
    const surface = this.grounds.get(tileId(tx, ty))?.ground?.surface[cell];
    return this.groundAt(x, z) + (SURFACES.find((s) => s.id === surface)?.rise ?? 0);
  }

  groundAt(x: number, z: number): number {
    const { tx, ty } = worldToTile(x, z);
    const tile = this.grounds.get(tileId(tx, ty));
    if (!tile?.ground) return 3;
    const o = tileOrigin(tx, ty);
    const i = Math.min(64, Math.round((x - o.x) / 4));
    const j = Math.min(64, Math.round((z - o.z) / 4));
    const height = tile.ground.height[j * 65 + i]!;
    const cell = Math.min(255, Math.floor(z - o.z)) * TILE_SIZE + Math.min(255, Math.floor(x - o.x));
    // A building at the water's edge stands on the land, not on the water.
    return tile.ground.surface[cell] === WATER ? Math.max(height, 3) : height;
  }
}

/**
 * Seen from space, the floors of a building of up to 12 or so are counted better than its
 * metres are measured, so those get the usual height for their floors.
 */
const usualHeight = ({ height, floors, source }: KnownHeight): number | undefined =>
  floors && (height === undefined || (source === 'satellite' && floors <= 12)) ? floors * 3.4 + 1 : height;

/** Guessed heights copy the neighbours, so a kiosk beside a tower comes out as a tower. */
const likelyMost = (size: number): number => (size < 34 ? 4 : size < 160 ? 12 : size < 350 ? 16 : size < 800 ? 40 : Infinity);

/**
 * The map often gives a tower that starts at the height of its podium without
 * mapping the podium under it. Those would hang in the air, so bring them down to
 * whatever is below. Thin raised pieces are left alone: they are link bridges.
 */
function settle(unsure: Block[], blocks: Block[]): void {
  for (const block of unsure) {
    if (block.bottom < block.ground + 2 || block.look.kind === 'canopy') continue;
    if (block.feature.id === block.owner.id && block.top - block.bottom < 10) continue;
    const [x, z] = centroid(block.ring);
    const below = blocks.filter((b) => b !== block && b.bottom < block.bottom && b.look.kind !== 'canopy' && contains(b.ring, x, z));
    const support = Math.max(block.ground, ...below.map((b) => b.top));
    // Sky gardens leave real gaps of a few storeys part-way up.
    if (block.bottom - support > (support > block.ground ? 16 : 0)) block.bottom = support;
  }
}

/** Gives a small single-storey building one of the designs in pavilions.ts. */
function asPavilion(block: Block): void {
  const { style, seed } = pavilionStyle(...centroid(block.ring));
  const { wall, roof, colours, roofs } = PAVILIONS[style];
  block.look = { ...block.look, kind: 'pavilion', wall, street: null, roof, colour: pick(colours, seed >>> 2), roofColour: pick(roofs, seed >>> 7) };
}

/** An outline with this many corners is a curve. */
const ROUND = 20;

/**
 * Shophouses come in rows. A small outline on its own with a guessed height is a kiosk, a shelter or
 * a pavilion, unless somebody `looked` at it, as with the surveyed house at the end of a row. A round
 * one is never a shophouse, even beside a row.
 */
function standAlone(blocks: Block[], looked: (block: Block) => boolean): void {
  const rows = blocks.filter((b) => b.look.kind === 'shophouse');
  for (const block of rows) {
    if (block.ring.length >= ROUND && !looked(block)) block.look = { ...block.look, kind: 'house', wall: 'punched', street: null, roof: 'flat' };
    if (block.feature.heightSource !== 'guess' || block.area > 420 || looked(block)) continue;
    const joined = rows.some((other) => other !== block && block.ring.some(([x, z]) =>
      nearestOn({ points: [...other.ring, other.ring[0]!].map(([a, b]) => [a, 0, b]) }, x, z).distance < 1.5));
    if (joined) continue;
    block.top = Math.min(block.top, block.bottom + (block.area < 60 ? 3.4 : 5));
    if (block.area < 60) {
      block.look = { ...block.look, kind: 'house', wall: 'plain', street: null, roof: 'hip', colour: '#d3cbb8' };
      continue;
    }
    asPavilion(block);
  }
}

const WATER = surfaceId('water');
const ROAD = surfaceId('road');
const boxes = new WeakMap<Block, [number, number, number, number]>();
function bounds(b: Block): [number, number, number, number] {
  let box = boxes.get(b);
  if (!box) {
    const xs = b.ring.map((p) => p[0]);
    const zs = b.ring.map((p) => p[1]);
    box = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
    boxes.set(b, box);
  }
  return box;
}
const ringBoxes = new WeakMap<Ring, Box>();
function ringBox(ring: Ring): Box {
  let box = ringBoxes.get(ring);
  if (!box) ringBoxes.set(ring, box = around(ring.map(([x, z]) => [x, 0, z]), 0));
  return box;
}

const tileBoxes = new WeakMap<Block[], [Box, Float64Array]>();
/** The box round all of a tile's buildings, and that round each of them. */
function boxesOf(blocks: Block[]): [Box, Float64Array] {
  let known = tileBoxes.get(blocks);
  if (!known || known[1].length !== blocks.length * 4) {
    const each = blocks.map(bounds);
    known = [[Math.min(...each.map((b) => b[0])), Math.min(...each.map((b) => b[1])), Math.max(...each.map((b) => b[2])), Math.max(...each.map((b) => b[3]))], Float64Array.from(each.flat())];
    tileBoxes.set(blocks, known);
  }
  return known;
}

/** Metres round a building in which streets and neighbours matter to its corners. It moves them by far less. */
const BESIDE = 12;
type Box = [number, number, number, number];
function around(points: readonly (readonly [number, number, number])[], by: number): Box {
  const box: Box = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, , z] of points) {
    if (x - by < box[0]) box[0] = x - by;
    if (z - by < box[1]) box[1] = z - by;
    if (x + by > box[2]) box[2] = x + by;
    if (z + by > box[3]) box[3] = z + by;
  }
  return box;
}
const meet = (a: Box, b: Box): boolean => a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3];
const extents = new WeakMap<Street, Box>();
export function extent(street: Street): Box {
  let box = extents.get(street);
  if (!box) extents.set(street, box = around(street.points, 0));
  return box;
}

/** The most a row of shophouses may move back from the road, and what it keeps clear of the kerb, in metres. */
const BACK = 6;
const CLEAR = 0.3;

/**
 * Outlines and kerbs come from different maps, which can be a few metres apart, so that the
 * pillars of a row stand on the road. Such a front moves back behind the kerb. Its corners slide
 * along the walls between the houses, so that neighbours still meet.
 */
export function behindKerb(ring: Ring, isRoad: (x: number, z: number) => boolean, buildings: Ring[]): Ring {
  const n = ring.length;
  // Only points up to two metres from this outline are looked up in the others.
  const own = around(ring.map(([x, z]) => [x, 0, z]), 3);
  const close = buildings.filter((other) => meet(own, ringBox(other)));
  /** How far past (x, z) the road reaches in a direction, averaged along the kerb because the map of it is in steps of 1 m. */
  const reach = (x: number, z: number, ux: number, uz: number): number => {
    let sum = 0;
    for (let t = -6; t <= 6; t++) {
      let s = -5;
      while (s < 0 && !isRoad(x + ux * s - uz * t, z + uz * s + ux * t)) s += 0.25;
      while (s < BACK && isRoad(x + ux * s - uz * t, z + uz * s + ux * t)) s += 0.25;
      sum += s;
    }
    return Math.min(BACK, Math.max(0, sum / 13 + CLEAR));
  };
  const sides = ring.map((a, i) => {
    const b = ring[(i + 1) % n]!;
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const [ux, uz] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
    const [mx, mz] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    // Inwards is to the right of the way the outline runs.
    const [ix, iz] = [uz, -ux];
    const free = long > 2.5 && [0.5, 2].every((d) => !close.some((other) => contains(other, mx - ix * d, mz - iz * d)));
    return { long, ux, uz, ix, iz, back: free && isRoad(mx - ix * 1.5, mz - iz * 1.5) ? reach(mx, mz, ix, iz) : 0 };
  });
  const slide = (): Ring => ring.map(([x, z], i): P => {
    const before = sides[(i + n - 1) % n]!;
    const after = sides[i]!;
    let [mx, mz] = [0, 0];
    // Back from the side after this corner, along the side before it, and the other way round.
    if (after.back) {
      const by = before.back ? after.back : reach(x, z, -before.ux, -before.uz);
      const part = Math.min(by, before.long * 0.6);
      [mx, mz] = [mx - before.ux * part, mz - before.uz * part];
    }
    if (before.back) {
      const by = after.back ? before.back : reach(x, z, after.ux, after.uz);
      const part = Math.min(by, after.long * 0.6);
      [mx, mz] = [mx + after.ux * part, mz + after.uz * part];
    }
    return [x + mx, z + mz];
  });
  // An end house may have a lane down its side as well. Where moving both walls would leave too little of it, only the front moves.
  for (;;) {
    const long = Math.max(...sides.map((s) => (s.back > CLEAR ? s.long : 0)));
    if (!long) return ring;
    const moved = slide();
    const left = signedArea(moved) / signedArea(ring);
    if (left > 0.6 && left < 1.001) return moved;
    sides.find((s) => s.back > CLEAR && s.long === long)!.back = 0;
  }
}

/** Moves each corner that still stands on the road inwards, halfway between its two walls, until it is behind the kerb. */
export function cornersIn(ring: Ring, isRoad: (x: number, z: number) => boolean): Ring {
  const n = ring.length;
  const moved = ring.map(([x, z], i): P => {
    if (!isRoad(x, z)) return [x, z];
    const [a, b] = [ring[(i + n - 1) % n]!, ring[(i + 1) % n]!];
    const [la, lb] = [Math.hypot(x - a[0], z - a[1]) || 1, Math.hypot(b[0] - x, b[1] - z) || 1];
    // Inwards is to the right of the way the outline runs, and this is the mean of both walls.
    const [ix, iz] = [(z - a[1]) / la + (b[1] - z) / lb, -((x - a[0]) / la + (b[0] - x) / lb)];
    const long = Math.hypot(ix, iz);
    if (long < 0.2) return [x, z];
    for (let s = 0.25; s <= BACK + 2; s += 0.25) if (!isRoad(x + (ix / long) * s, z + (iz / long) * s)) return [x + (ix / long) * (s + CLEAR), z + (iz / long) * (s + CLEAR)];
    return [x, z];
  });
  const left = signedArea(moved) / signedArea(ring);
  return left > 0.8 && left < 1.001 ? moved : ring;
}

/** How far a corner of a building may draw back from a lane, in metres. */
const MOST = 1.3;

const toLine = (p: P, a: P, b: P): number => {
  const [x, z] = [b[0] - a[0], b[1] - a[1]];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * z) / (x * x + z * z || 1)));
  return Math.hypot(p[0] - a[0] - x * t, p[1] - a[1] - z * t);
};

/** Whether the lines from a to b and from c to d cross. */
const cross = (a: P, b: P, c: P, d: P): boolean => {
  const side = (p: P, q: P, r: P): number => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
};

export function nearestOn(street: Pick<Street, 'points'>, x: number, z: number): { x: number; y: number; z: number; distance: number } {
  let [bestX, bestY, bestZ, least] = [0, 0, 0, Infinity];
  const { points } = street;
  for (let i = 0; i + 1 < points.length; i++) {
    const a = points[i]!;
    const b = points[i + 1]!;
    const [dx, dz] = [b[0] - a[0], b[2] - a[2]];
    const l = dx ** 2 + dz ** 2 || 1;
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[2]) * dz) / l));
    const px = a[0] + dx * t;
    const pz = a[2] + dz * t;
    // The distance is at least this, and most pieces are further away than the best one.
    if (Math.abs(px - x) > least || Math.abs(pz - z) > least) continue;
    const distance = Math.hypot(px - x, pz - z);
    if (distance < least) [bestX, bestY, bestZ, least] = [px, a[1] + (b[1] - a[1]) * t, pz, distance];
  }
  return { x: bestX, y: bestY, z: bestZ, distance: least };
}
