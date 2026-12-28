/** Works out where every tree and shrub of one tile goes. */
import { ARCHING, KINDS, overhang, type KindId } from '../../src/modules/trees/catalogue.ts';
import { hash, hashText } from '../../src/modules/trees/random.ts';
import { TILE_SIZE, tileId, tileOrigin } from '../../src/world/grid.ts';
import { HEIGHT_SAMPLES } from '../../src/world/ground.ts';
import { SURFACES, surfaceId } from '../../src/world/surfaces.ts';
import type { Tile } from '../../src/world/tilefile.ts';
import { AREAS, AREA_CHANGES, DEEP_IN_WOODS, FRONTS, STREETS, STREET_CHANGES, WATERFRONT, type AreaPlan, type Mix, type StreetPlan } from './plan.ts';
import type { Around, Obstacles } from './obstacles.ts';
import { MARGIN, SIZE, cellAt, distances, fillCircle, fillPolygon, fillWall } from './raster.ts';
import type { Requests } from './requests.ts';

export interface Area {
  kind: string;
  class?: string;
  name?: string;
  polygons: number[][][];
}
export interface MappedTree {
  id: string;
  class: 'tree' | 'tree_row';
  name?: string;
  points: number[];
}
export interface Line {
  kind: string;
  class: string;
  name?: string;
  id: string;
  width: number;
  level: number;
  points: number[];
}

/** Everything the planter reads about one tile. */
export interface Source {
  ground: Tile;
  buildings: { polygons: number[][][] }[];
  areas: Area[];
  trees: MappedTree[];
  /** What the other layers have put here. */
  around?: Around;
  /** Metres that a hill adds to the height of the ground. */
  hill?: (x: number, z: number) => number;
}
export type Sources = (tx: number, ty: number) => Source | undefined;

export interface Plant {
  kind: KindId;
  /** World metres, y above sea level. */
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  /** Plants asked for by place come first, then mapped trees, street trees and park trees. */
  rank: number;
  /** Leans over the road, which `yaw` then points at. */
  arching?: boolean;
  /** Stands in paving, so its trunk needs an opening with soil. */
  paved?: boolean;
  /** Has yellow-green leaves. */
  yellow?: boolean;
}

/** No trees along the water stand further from it than this. */
const FURTHEST = 32;
const ROAD = surfaceId('road');
const WATER = surfaceId('water');
const NONE = surfaceId('none');
const PLAZA = surfaceId('plaza');
const FOOTPATH = surfaceId('footpath');
const SAND = surfaceId('sand');
const SOFT = new Set([surfaceId('land'), surfaceId('grass'), SAND]);
const PATHS = new Set([surfaceId('footpath'), surfaceId('cyclepath'), surfaceId('boardwalk')]);

/** Mapped names, by the first word that matches. */
const NAMED: [RegExp, KindId][] = [
  [/royal palm/i, 'royalPalm'], [/travell?er/i, 'travellers'], [/palm|coconut/i, 'coconut'], [/rain tree|samanea/i, 'rain'],
  [/frangipani|plumeria/i, 'frangipani'], [/flame|penda|golden shower/i, 'yellowFlame'],
  [/trumpet|tabebuia/i, 'trumpet'], [/mahogany|khaya|teak/i, 'mahogany'], [/sea apple|star apple|belinjau|diospyros/i, 'seaApple'],
];

export function pick(mix: Mix, at: number): KindId {
  const entries = Object.entries(mix) as [KindId, number][];
  let left = at * entries.reduce((sum, [, n]) => sum + n, 0);
  for (const [kind, n] of entries) if ((left -= n) < 0) return kind;
  return entries.at(-1)![0];
}

/** Smooth noise from 0 to 1 that is continuous across tiles. */
function noise(x: number, z: number, size: number): number {
  const [gx, gz] = [Math.floor(x / size), Math.floor(z / size)];
  const smooth = (t: number): number => t * t * (3 - 2 * t);
  const [fx, fz] = [smooth(x / size - gx), smooth(z / size - gz)];
  const at = (i: number, j: number): number => hash(gx + i, gz + j, size);
  const top = at(0, 0) + (at(1, 0) - at(0, 0)) * fx;
  const bottom = at(0, 1) + (at(1, 1) - at(0, 1)) * fx;
  return top + (bottom - top) * fz;
}

/** Distances run between the middles of cells, so real edges can be this much nearer. */
const EDGE = 0.7;
/** Mapped trees may be drawn this small to fit beside a building. */
const SMALLEST = 0.45;

/** What is around each square metre of a tile and its margin. */
class Site {
  readonly surface = new Uint8Array(SIZE * SIZE).fill(NONE);
  private area = new Uint8Array(SIZE * SIZE);
  private plans: (AreaPlan | null)[] = [AREAS.other!];
  readonly road: Float32Array;
  readonly path: Float32Array;
  readonly water: Float32Array;
  readonly building: Float32Array;
  readonly bridge: Float32Array;
  readonly paved: Float32Array;
  /** The mapped middle of every way, since a plaza has no visible path across it. */
  readonly way: Float32Array;
  /** Signs, posts, seats, steps and whatever else stands on the ground. */
  readonly things: Float32Array;
  /** Places that were asked to be kept clear, of guessed trees and of all trees. */
  readonly clearing: Float32Array;
  readonly bare: Float32Array;
  /** How far it is to the outside of a wood. */
  readonly outside: Float32Array;
  /** Land that belongs to homes. */
  private homes = new Uint8Array(SIZE * SIZE);
  private ground: Tile;

  constructor(tx: number, ty: number, sources: Sources, requests: Requests) {
    const built = new Uint8Array(SIZE * SIZE);
    const under = new Uint8Array(SIZE * SIZE);
    const ways = new Uint8Array(SIZE * SIZE);
    const things = new Uint8Array(SIZE * SIZE);
    const clear = new Uint8Array(SIZE * SIZE);
    const bare = new Uint8Array(SIZE * SIZE);
    this.ground = sources(tx, ty)!.ground;
    for (let j = -1; j <= 1; j++) {
      for (let i = -1; i <= 1; i++) {
        const s = sources(tx + i, ty + j);
        if (!s) continue;
        const [dx, dz] = [i * TILE_SIZE, -j * TILE_SIZE];
        const from = s.ground.ground!.surface;
        for (let z = Math.max(-MARGIN, dz); z < Math.min(TILE_SIZE + MARGIN, dz + TILE_SIZE); z++) {
          for (let x = Math.max(-MARGIN, dx); x < Math.min(TILE_SIZE + MARGIN, dx + TILE_SIZE); x++) {
            this.surface[cellAt(x, z)] = from[(z - dz) * TILE_SIZE + x - dx]!;
          }
        }
        for (const b of s.buildings) for (const p of b.polygons) fillPolygon(built, p, 1, dx, dz);
        for (const line of (s.ground.data?.lines ?? []) as Line[]) {
          walk(line.points, 0.5, 0, (x, z) => {
            const cell = cellAt(x + dx, z + dz);
            if (cell >= 0) ways[cell] = 1;
          });
        }
        for (const d of s.ground.decks ?? []) {
          for (let t = 0; t < d.index.length; t += 3) {
            const corners = [0, 1, 2].flatMap((k) => {
              const at = d.index[t + k]! * 3;
              return [d.position[at]!, d.position[at + 2]!];
            });
            fillPolygon(under, [corners], 1, dx, dz);
          }
        }
        if (s.around) {
          stamp(built, s.around.tall, dx, dz);
          stamp(things, s.around.small, dx, dz);
          for (const corners of s.around.over) fillPolygon(under, [corners], 1, dx, dz);
        }
        // Later areas cover earlier ones, so a place that includes its lawns goes after them.
        const last = (a: Area): number => Number((a.name !== undefined && AREA_CHANGES[a.name]?.lawnsToo) || a.kind === 'open');
        for (const a of [...s.areas].sort((p, q) => last(p) - last(q))) {
          const change = a.name === undefined ? undefined : AREA_CHANGES[a.name];
          const base = AREAS[a.kind] ?? null;
          // A few trees on a traffic island can be a wood on the map, and bushes there would hide the road.
          const small = a.polygons.reduce((sum, [ring]) => sum + ringArea(ring!), 0) < THICKET;
          this.plans.push(change === null || !base ? null : { ...base, ...(small ? { undergrowth: undefined } : {}), ...change });
          for (const p of a.polygons) {
            fillPolygon(this.area, p, this.plans.length - 1, dx, dz);
            fillPolygon(this.homes, p, Number(a.class === 'residential'), dx, dz);
          }
        }
      }
    }
    const { x: ox, z: oz } = tileOrigin(tx, ty);
    for (const c of requests.clearings) {
      fillPolygon(clear, [c.ring], 1, -ox, -oz);
      if (c.mappedToo) fillPolygon(bare, [c.ring], 1, -ox, -oz);
    }
    if (this.plans.length > 255) throw new Error(`Too many green areas around ${tileId(tx, ty)}`);
    const s = this.surface;
    this.road = distances((c) => s[c] === ROAD);
    this.path = distances((c) => PATHS.has(s[c]!));
    this.paved = distances((c) => s[c] === PLAZA);
    this.water = distances((c) => s[c] === WATER);
    this.building = distances((c) => built[c] === 1);
    this.bridge = distances((c) => under[c] === 1);
    this.way = distances((c) => ways[c] === 1);
    this.things = distances((c) => things[c] === 1);
    this.clearing = distances((c) => clear[c] === 1);
    this.bare = distances((c) => bare[c] === 1);
    this.outside = distances((c) => (this.plan(c)?.cover ?? 0) < 1);
  }

  /** True on sand and up to 9 m from it. */
  nearSand(cell: number): boolean {
    const [cx, cz] = [cell % SIZE, Math.floor(cell / SIZE)];
    for (let z = -9; z <= 9; z += 3) {
      for (let x = -9; x <= 9; x += 3) {
        const [px, pz] = [cx + x, cz + z];
        if (px >= 0 && pz >= 0 && px < SIZE && pz < SIZE && this.surface[pz * SIZE + px] === SAND) return true;
      }
    }
    return false;
  }

  /** What the park here, or one that begins within 30 m, wants along the water. The beach itself belongs to no park. */
  palmsBy(cell: number): AreaPlan['palms'] {
    const [cx, cz] = [cell % SIZE, Math.floor(cell / SIZE)];
    for (const far of [0, 10, 20, 30]) {
      for (const [x, z] of far ? [[far, 0], [0, far], [-far, 0], [0, -far]] as const : [[0, 0]] as const) {
        const [px, pz] = [cx + x, cz + z];
        const found = px >= 0 && pz >= 0 && px < SIZE && pz < SIZE ? this.plan(pz * SIZE + px)?.palms : undefined;
        if (found) return found;
      }
    }
    return undefined;
  }

  plan(cell: number): AreaPlan | null {
    if (!this.area[cell] && this.surface[cell] === SAND) return AREAS.beach!;
    return this.plans[this.area[cell]!]!;
  }

  /** Height of the ground a trunk stands on. */
  height(x: number, z: number): number {
    const h = this.ground.ground!.height;
    const [cx, cz] = [Math.min(HEIGHT_SAMPLES - 2, Math.floor(x / 4)), Math.min(HEIGHT_SAMPLES - 2, Math.floor(z / 4))];
    const [fx, fz] = [x / 4 - cx, z / 4 - cz];
    const i = cz * HEIGHT_SAMPLES + cx;
    const north = h[i]! + (h[i + 1]! - h[i]!) * fx;
    const south = h[i + HEIGHT_SAMPLES]! + (h[i + HEIGHT_SAMPLES + 1]! - h[i + HEIGHT_SAMPLES]!) * fx;
    return north + (south - north) * fz + (SURFACES[this.surface[cellAt(x, z)]!]?.rise ?? 0);
  }

  /** How far into a wood this is, from its outside and from any way through it. */
  depth(cell: number): number {
    return Math.min(this.path[cell]!, this.paved[cell]!, this.way[cell]!, this.road[cell]!, this.outside[cell]!);
  }

  /** Whether a trunk can stand here without being in anyone's way. */
  canStand(cell: number, trunk: number, onPlaza = false): boolean {
    const s = this.surface[cell]!;
    return (SOFT.has(s) || (onPlaza && s === PLAZA)) && this.road[cell]! >= 1 + trunk && this.path[cell]! >= 1 + trunk && this.way[cell]! >= 2 + trunk &&
      this.water[cell]! >= 2 && this.building[cell]! >= 1.5 && this.bridge[cell]! >= 3 &&
      this.things[cell]! >= 2 + EDGE && this.clearing[cell]! >= 1;
  }

  /** Whether a footpath is wide enough for a tree at its edge, with the way along it still free. */
  hasPit(cell: number, way = 2.4): boolean {
    return this.surface[cell] === FOOTPATH && this.road[cell]! >= 1.4 && this.way[cell]! >= way &&
      this.water[cell]! >= 2 && this.building[cell]! >= 3 && this.bridge[cell]! >= 3 && this.things[cell]! >= 2 + EDGE && this.clearing[cell]! >= 1;
  }

  /** Whether a kerb bed fits, with a metre to ride past on the path behind it. */
  hasBedRoom(cell: number): boolean {
    const s = this.surface[cell]!;
    return (s === FOOTPATH || s === PLAZA || (SOFT.has(s) && this.path[cell]! >= 1 && this.path[cell]! <= 2)) && this.road[cell]! >= 1 && this.way[cell]! >= 1.7 && this.water[cell]! >= 2 &&
      this.building[cell]! >= 2.8 && this.bridge[cell]! >= 2 && this.things[cell]! >= 1 + EDGE && this.clearing[cell]! >= 2;
  }

  /** Whether something small fits right behind the kerb of a narrow pavement, with the way along it still free. */
  hasEdge(cell: number, way: number): boolean {
    const s = this.surface[cell]!;
    return (s === FOOTPATH || s === PLAZA || SOFT.has(s)) && this.road[cell]! >= 1 && this.way[cell]! >= way && this.water[cell]! >= 2 &&
      this.building[cell]! >= 2 && this.bridge[cell]! >= 2 && this.things[cell]! >= 1 && this.clearing[cell]! >= 1;
  }

  /** Whether this is the lawn of a home. */
  isGarden(cell: number): boolean {
    return this.homes[cell] === 1 && SOFT.has(this.surface[cell]!);
  }

  /** Whether a hedge or shrub fits on a lawn, clear of walls and of everything else that stands there. */
  hasGardenRoom(cell: number): boolean {
    return this.isGarden(cell) && this.path[cell]! >= 1 && this.road[cell]! >= 1.5 && this.building[cell]! >= 1 + EDGE && this.water[cell]! >= 2 &&
      this.bridge[cell]! >= 1.5 && this.things[cell]! >= 1 + EDGE && this.clearing[cell]! >= 1;
  }

  /** Whether the ground is paved, so that a tree needs a gap in it. */
  isPaved(x: number, z: number): boolean {
    const s = this.surface[cellAt(x, z)];
    return s === FOOTPATH || s === PLAZA;
  }

  /** Widest crown that fits between the buildings, bridges and clearings here. */
  room(cell: number, mapped = false): number {
    return Math.min(this.building[cell]!, this.bridge[cell]!, (mapped ? this.bare : this.clearing)[cell]!) - EDGE;
  }
}

function stamp(out: Uint8Array, { areas, walls, posts }: Obstacles, dx: number, dz: number): void {
  for (const ring of areas) fillPolygon(out, [ring], 1, dx, dz);
  for (let i = 0; i < walls.length; i += 4) fillWall(out, walls[i]! + dx, walls[i + 1]! + dz, walls[i + 2]! + dx, walls[i + 3]! + dz);
  for (let i = 0; i < posts.length; i += 3) fillCircle(out, posts[i]! + dx, posts[i + 1]! + dz, posts[i + 2]!);
}

/** A wood with fewer square metres than this in a tile has no undergrowth. */
const THICKET = 2500;

function ringArea(ring: number[]): number {
  let twice = 0;
  for (let i = 0; i < ring.length; i += 2) {
    const j = (i + 2) % ring.length;
    twice += ring[i]! * ring[j + 1]! - ring[j]! * ring[i + 1]!;
  }
  return Math.abs(twice) / 2;
}

/** Two metres of planting each, laid end to end. */
const BEDS = new Set<KindId>(['kerbBed', 'hedge', 'tallHedge', 'doubleHedge', 'deepBed']);

/** Gap kept between two trunks. Crowns of neighbours may meet, as they do over real roads. */
const gap = (a: Plant, b: Plant): number => {
  const [p, q] = [KINDS[a.kind], KINDS[b.kind]];
  if ([a.kind, b.kind].some((k) => BEDS.has(k))) return 1.9;
  if (!p.trunk || !q.trunk) return p.trunk || q.trunk ? 1.1 : 0.7;
  return Math.max(4, 0.59 * (p.crown * a.scale + q.crown * b.scale));
};

/** Metres, well over the largest gap between two plants. */
const WIDEST = 60;

/** How far along the kerb a street tree may move to miss a sign or a bus stop. */
const SHIFTS = [0, 2, -2, 4, -4];

/** Metres past the kerb to try a street tree, in this order, and whether that may be in a wide footpath. */
const PLACES: [past: number, paved: boolean][] = [[1.9, false], [1.4, true], [3, false], [4, false], [5, false], [6, false], [7, false], [8, false]];

/** Sizes of a tree on a narrow pavement. */
const SLIM = [0.55, 0.8] as const;

/** Leaves lower than this would be in a rider's face. */
const HEADROOM = 2.2;

/** Kinds that would fit, or null when even the smallest would not. `clear` is the distance to where people ride. */
function fitting(mix: Mix, room: number, clear: number): Mix | null {
  const entries = Object.entries(mix).filter(([k]) => {
    const { crown, scale, clearance } = KINDS[k as KindId];
    const reach = crown * scale[0];
    return reach <= room && (clearance * scale[0] >= HEADROOM || reach <= clear);
  });
  return entries.length ? (Object.fromEntries(entries) as Mix) : null;
}

const NO_REQUESTS: Requests = { clearings: [], placed: [] };
/** Rank of plants asked for at an exact spot. Nothing moves or drops these. */
const ASKED = -1;

/** Places something could be planted in one tile, before checking that they are far enough apart. */
export function suggest(tx: number, ty: number, sources: Sources, requests: Requests = NO_REQUESTS): Plant[] {
  const source = sources(tx, ty);
  if (!source) return [];
  const site = new Site(tx, ty, sources, requests);
  const origin = tileOrigin(tx, ty);
  const out: Plant[] = [];
  const inside = (x: number, z: number): boolean => x >= 0 && z >= 0 && x < TILE_SIZE && z < TILE_SIZE;

  const plant = (kind: KindId, x: number, z: number, room: number, rank: number, yaw?: number, tall = 1): void => {
    const [wx, wz] = [origin.x + x, origin.z + z];
    const { crown, scale } = KINDS[kind];
    const large = Math.min(scale[1] * tall, room / crown);
    const small = Math.min(scale[0] * tall, large);
    out.push({
      kind, x: wx, y: site.height(x, z), z: wz, rank, paved: KINDS[kind].trunk > 0 && site.isPaved(x, z),
      yaw: yaw ?? hash(wx * 8, wz * 8, 3) * Math.PI * 2, scale: small + (large - small) * hash(wx * 8, wz * 8, 4),
    });
  };
  /** Plants whichever of `mix` fits, and tells whether any did. `choice` from 0 to 1 decides between those that do. */
  const plantFrom = (mix: Mix, choice: number, x: number, z: number, room: number, rank: number, tall = 1): boolean => {
    const cell = cellAt(x, z);
    const fits = fitting(mix, room, Math.min(site.path[cell]!, site.road[cell]!, site.way[cell]!, site.things[cell]!));
    if (fits) plant(pick(fits, choice), x, z, room, rank, undefined, tall);
    return fits !== null;
  };

  /** Plants a tree that leans along `dx`, `dz` over the road, if its crown fits out there. */
  const plantArching = (kind: KindId, x: number, z: number, dx: number, dz: number): boolean => {
    const { wide, scale: [small, large] } = ARCHING[kind]!;
    const [wx, wz] = [origin.x + x, origin.z + z];
    const wish = small + (large - small) * hash(wx * 8, wz * 8, 4);
    for (const scale of [wish, small]) {
      const away = overhang(kind, scale);
      const over = cellAt(x + dx * away, z + dz * away);
      if (over < 0 || site.room(over) < KINDS[kind].crown * wide * scale) continue;
      out.push({ kind, arching: true, x: wx, y: site.height(x, z), z: wz, rank: 1, paved: site.isPaved(x, z), yaw: Math.atan2(-dz, dx), scale });
      return true;
    }
    return false;
  };

  // Their y is only the lift until the ground under them is known.
  const asked = requests.placed.map(({ lift, yaw, ...p }): Plant => ({ ...p, y: lift, yaw: yaw ?? hash(p.x * 8, p.z * 8, 3) * Math.PI * 2, rank: ASKED }));
  for (const p of asked) {
    const [x, z] = [p.x - origin.x, p.z - origin.z];
    // A raised bed has its own soil.
    if (inside(x, z)) out.push({ ...p, y: site.height(x, z) + p.y, paved: p.y === 0 && KINDS[p.kind].trunk > 0 && site.isPaved(x, z) });
  }

  mappedTrees(source.trees, (x, z, kind, id) => {
    if (!inside(x, z)) return;
    const cell = cellAt(x, z);
    if (site.surface[cell] === WATER || site.surface[cell] === ROAD || site.building[cell]! < 1.4 || site.bridge[cell]! < 2 || site.path[cell]! < 1 || site.way[cell]! < 2.5 || site.things[cell]! < 1.5) return;
    const room = site.room(cell, true);
    if (room < 0) return;
    if (kind && room >= KINDS[kind].crown * SMALLEST) plant(kind, x, z, room, 0);
    else plantFrom(site.plan(cell)?.trees ?? AREAS.park!.trees, hash(hashText(id)), x, z, room, 0);
  });

  for (const line of (source.ground.data?.lines ?? []) as Line[]) {
    const base = STREETS[line.class];
    const plan = { ...base, ...(line.name ? STREET_CHANGES[line.name] : undefined) };
    if (line.kind !== 'road' || line.level !== 0 || !base || line.width < (plan.minWidth ?? 5.8)) continue;
    alongStreet(plan, line);
    alongGardens(line);
  }

  function alongStreet(plan: StreetPlan, line: Line): void {
    const street = hashText(line.name ?? line.id);
    walk(line.points, plan.spacing, plan.spacing / 2, (x, z, nx, nz) => {
      for (const side of [-1, 1]) {
        const { tight } = plan;
        if (tight && SHIFTS.some((along) => {
          const spot = beyondKerb(x + nz * along, z - nx * along, nx * side, nz * side, line.width, 1.1);
          if (!spot || !inside(...spot)) return false;
          const cell = cellAt(...spot);
          // Not in the middle of the road, where these streets have a hedge only.
          const beyond = cellAt(spot[0] + nx * side * 4, spot[1] + nz * side * 4);
          if (beyond < 0 || site.road[beyond]! <= site.road[cell]!) return false;
          const room = Math.min(site.room(cell), KINDS[tight].crown * SLIM[1]);
          if (!site.hasEdge(cell, 1.4) || site.things[cell]! < 1 + EDGE || room < KINDS[tight].crown * SLIM[0]) return false;
          plant(tight, ...spot, room, 1);
          return true;
        })) continue;
        const plantAt = (past: number, along: number, paved: boolean): boolean => {
          const spot = beyondKerb(x + nz * along, z - nx * along, nx * side, nz * side, line.width, past);
          if (!spot || !inside(...spot)) return false;
          // The free strip runs from the kerb to the next road.
          const cell = cellAt(...spot);
          const beyond = cellAt(spot[0] + nx * side * 4, spot[1] + nz * side * 4);
          const narrow = beyond < 0 || site.road[beyond]! <= site.road[cell]!;
          // A canopy is worth a slightly narrower way past the trunk.
          if (!(paved ? site.hasPit(cell, plan.arching ? 1.9 : undefined) : site.canStand(cell, narrow ? 0.2 : 0.4, true))) return false;
          if (plan.arching?.some((kind) => plantArching(kind, ...spot, -nx * side, -nz * side))) return true;
          // Close to a front there may only be room for one of the smaller kinds.
          return [...(narrow ? [] : [plan.trees]), plan.narrow].some((mix) => plantFrom(mix, hash(street), ...spot, site.room(cell), 1));
        };
        // Beside the kerb if there is a verge, else in the footpath if it is wide, else behind it.
        PLACES.some(([past, paved]) => SHIFTS.some((along) => plantAt(past, along, paved)));
      }
    });
    walk(line.points, 2, 1, (x, z, nx, nz) => {
      for (const side of [-1, 1]) {
        // Against the road where the pavement is wide, else along the back of the footpath.
        const { edge, bedsTowards } = plan;
        // North is -z, so this compares two compass directions.
        if (bedsTowards !== undefined && Math.sin((bedsTowards * Math.PI) / 180) * nx * side - Math.cos((bedsTowards * Math.PI) / 180) * nz * side < 0) continue;
        const rows = !edge ? [1, 3.7, 4.5, 5.3] : edge === 'hedge' ? [0.9, 1.1, 1.3] : [1.2, 1.4, 1.6];
        for (const past of rows) {
          const spot = beyondKerb(x, z, nx * side, nz * side, line.width, past, edge !== undefined);
          if (!spot || !inside(...spot)) continue;
          if (noise(origin.x + spot[0], origin.z + spot[1], 20) > (plan.beds ?? 0)) break;
          if (!(edge ? site.hasEdge(cellAt(...spot), 0.9) : site.hasBedRoom(cellAt(...spot)))) continue;
          // The low side of a bed is towards the road.
          plant(edge ?? 'kerbBed', ...spot, Infinity, 4, Math.atan2(-nx * side, -nz * side));
          break;
        }
      }
    });
    walk(line.points, 1.1, 0.5, (x, z, nx, nz) => {
      for (const side of [-1, 1]) {
        // Runs of shrubs step back from the kerb to pass a sign or a lamp post.
        for (const past of [1.4, 2.3]) {
          const spot = beyondKerb(x, z, nx * side, nz * side, line.width, past);
          if (!spot || !inside(...spot)) continue;
          const [wx, wz] = [origin.x + spot[0], origin.z + spot[1]];
          // Long runs with gaps, rather than single bushes.
          if (noise(wx, wz, 24) > plan.shrubs) break;
          const cell = cellAt(...spot);
          if (!SOFT.has(site.surface[cell]!) || site.path[cell]! < 1.5 || site.building[cell]! < 1.5 || site.bridge[cell]! < 1.5 || site.water[cell]! < 2 || site.paved[cell]! < 2 || site.things[cell]! < 1 + EDGE) continue;
          const kind = noise(wx, wz, 90) > 0.62 ? 'bougainvillea' : 'shrub';
          // Every road counts here, since a traffic island has one on each side.
          const room = Math.min(site.road[cell]!, site.path[cell]!, site.clearing[cell]!) - EDGE;
          if (room < KINDS[kind].crown * KINDS[kind].scale[0]) continue;
          plant(kind, ...spot, room, 4);
          break;
        }
      }
    });
  }

  /** Hedges, shrubs and small trees along the front of the gardens beside a street. */
  function alongGardens(line: Line): void {
    const frontOf = (x: number, z: number, dx: number, dz: number, past: number): [number, number] | null => {
      for (let d = 1.5; d < 10; d += 0.5) {
        const spot = beyondKerb(x, z, dx, dz, line.width, d);
        const cell = spot ? cellAt(...spot) : -1;
        // Not across another road.
        if (cell < 0 || site.surface[cell] === ROAD) return null;
        if (site.isGarden(cell)) return [spot![0] + dx * past, spot![1] + dz * past];
      }
      return null;
    };
    const style = (x: number, z: number): 'hedge' | 'shrubs' | 'open' => {
      const at = hash(Math.floor((origin.x + x) / FRONTS.size), Math.floor((origin.z + z) / FRONTS.size), 31);
      return at < FRONTS.hedge ? 'hedge' : at < FRONTS.hedge + FRONTS.shrubs ? 'shrubs' : 'open';
    };
    walk(line.points, FRONTS.spacing, 3, (x, z, nx, nz) => {
      for (const side of [-1, 1]) {
        const spot = frontOf(x, z, nx * side, nz * side, 2.6);
        if (!spot || !inside(...spot) || !site.canStand(cellAt(...spot), 0.2)) continue;
        plantFrom(FRONTS.trees, hash((origin.x + spot[0]) * 8, (origin.z + spot[1]) * 8, 32), ...spot, site.room(cellAt(...spot)), 3);
      }
    });
    walk(line.points, 2, 1, (x, z, nx, nz) => {
      for (const side of [-1, 1]) {
        const spot = frontOf(x, z, nx * side, nz * side, 0.8);
        if (!spot || !inside(...spot) || style(...spot) !== 'hedge' || !site.hasGardenRoom(cellAt(...spot))) continue;
        plant('hedge', ...spot, Infinity, 4, Math.atan2(nx, nz));
      }
    });
    walk(line.points, 1.1, 0.5, (x, z, nx, nz) => {
      for (const side of [-1, 1]) {
        for (const past of [1, 2]) {
          const spot = frontOf(x, z, nx * side, nz * side, past);
          if (!spot || !inside(...spot) || style(...spot) !== 'shrubs' || !site.hasGardenRoom(cellAt(...spot))) continue;
          const kind = noise(origin.x + spot[0], origin.z + spot[1], 12) > 0.75 ? 'bougainvillea' : 'shrub';
          plant(kind, ...spot, Math.max(0.8, Math.min(site.building[cellAt(...spot)]!, site.path[cellAt(...spot)]!) - 0.4), 4);
        }
      }
    });
  }

  /** First spot along a direction that is `past` metres clear of the road. */
  function beyondKerb(x: number, z: number, dx: number, dz: number, width: number, past: number, exact = false): [number, number] | null {
    for (let d = Math.max(1, width / 2 - 2); d < width / 2 + 9; d += 0.5) {
      const cell = cellAt(x + dx * d, z + dz * d);
      if (cell < 0) return null;
      if (site.surface[cell] === ROAD) continue;
      if (exact) while (d > 1 && site.surface[cellAt(x + dx * (d - 0.1), z + dz * (d - 0.1))] !== ROAD) d -= 0.1;
      return [x + dx * (d + past), z + dz * (d + past)];
    }
    return null;
  }

  // Everything else goes on a grid with each point moved a little, which has no visible rows.
  const scatter = (step: number, salt: number, visit: (x: number, z: number, cell: number, wx: number, wz: number) => void): void => {
    for (let gz = Math.floor(origin.z / step); gz * step < origin.z + TILE_SIZE; gz++) {
      for (let gx = Math.floor(origin.x / step); gx * step < origin.x + TILE_SIZE; gx++) {
        const wx = (gx + hash(gx, gz, salt)) * step;
        const wz = (gz + hash(gx, gz, salt + 1)) * step;
        const [x, z] = [wx - origin.x, wz - origin.z];
        if (inside(x, z)) visit(x, z, cellAt(x, z), wx, wz);
      }
    }
  };

  scatter(1.5, 10, (x, z, cell, wx, wz) => {
    const d = site.water[cell]!;
    const own = d <= FURTHEST ? site.palmsBy(cell) : undefined;
    const palms = own ?? WATERFRONT;
    if (d < palms.from || d > palms.to || !site.canStand(cell, 0.3, true) || site.plan(cell) === null) return;
    // Canals and ponds are not a waterfront.
    if (!openWater(site, cell)) return;
    // A beach is recognised from the sand between here and the water.
    const mix = own?.trees ?? (site.nearSand(cell) ? WATERFRONT.beach : WATERFRONT.trees);
    plantFrom(mix, mix === WATERFRONT.beach ? noise(wx, wz, 45) : noise(wx, wz, 160), x, z, site.room(cell), 2);
  });

  const closest = Math.min(...Object.values({ ...AREAS, ...AREA_CHANGES }).map((p) => p?.spacing ?? Infinity));
  scatter(closest * 0.8, 20, (x, z, cell, wx, wz) => {
    const plan = site.plan(cell);
    if (!plan || !site.canStand(cell, 0.4)) return;
    // Thin the grid out to the area's own spacing, and leave glades open.
    if (hash(wx * 8, wz * 8, 22) > ((closest * 0.8) / plan.spacing) ** 2 * 1.6) return;
    // Nobody sees far into a wood, so it is thinner there.
    const left = (source.hill?.(x, z) ?? 0) > 2 ? DEEP_IN_WOODS.onHills : DEEP_IN_WOODS.share;
    if (plan.cover === 1 && site.depth(cell) > DEEP_IN_WOODS.from && hash(wx * 8, wz * 8, 24) > left) return;
    if (noise(wx, wz, 38) * 0.7 + noise(wx, wz, 15) * 0.3 > 0.25 + plan.cover * 0.55 && plan.cover < 1) return;
    plantFrom(plan.trees, hash(wx * 8, wz * 8, 23), x, z, site.room(cell), 3, plan.tall);
  });
  // Last, so that it fills what the trees leave.
  const thickest = Math.min(...Object.values({ ...AREAS, ...AREA_CHANGES }).map((p) => p?.undergrowth?.spacing ?? Infinity));
  if (Number.isFinite(thickest)) {
    scatter(thickest, 40, (x, z, cell, wx, wz) => {
      const under = site.plan(cell)?.undergrowth;
      if (!under || !site.canStand(cell, 0) || hash(wx * 8, wz * 8, 42) > (thickest / under.spacing) ** 2) return;
      if (site.depth(cell) > under.deep) return;
      // Leaves stay off the path.
      const room = Math.min(site.room(cell), site.path[cell]! - EDGE, site.way[cell]! - 1.5, site.road[cell]! - EDGE);
      plantFrom(under.plants, hash(wx * 8, wz * 8, 43), x, z, room, 4, under.tall);
    });
  }
  // No two crowns are as wide as this together, so what was asked for further away can't be in the way.
  const near = asked.filter((q) => q.x > origin.x - WIDEST && q.x < origin.x + TILE_SIZE + WIDEST && q.z > origin.z - WIDEST && q.z < origin.z + TILE_SIZE + WIDEST);
  return out.filter((p) => p.rank === ASKED || near.every((q) => Math.hypot(p.x - q.x, p.z - q.z) >= gap(p, q)));
}

/** True when there is a wide stretch of water nearby. */
function openWater(site: Site, cell: number): boolean {
  let wet = 0;
  const [cx, cz] = [cell % SIZE, Math.floor(cell / SIZE)];
  for (let z = -28; z <= 28; z += 4) {
    for (let x = -28; x <= 28; x += 4) {
      const [px, pz] = [cx + x, cz + z];
      if (px >= 0 && pz >= 0 && px < SIZE && pz < SIZE && site.surface[pz * SIZE + px] === WATER) wet++;
    }
  }
  return wet >= 55; // of 225
}

function mappedTrees(trees: MappedTree[], visit: (x: number, z: number, kind: KindId | undefined, id: string) => void): void {
  for (const t of trees) {
    const kind = NAMED.find(([name]) => name.test(t.name ?? ''))?.[1];
    if (t.class === 'tree') visit(t.points[0]!, t.points[1]!, kind, t.id);
    else {
      const flat = Array.from({ length: t.points.length / 2 }, (_, i) => [t.points[i * 2]!, 0, t.points[i * 2 + 1]!]).flat();
      walk(flat, 9, 1, (x, z) => visit(x, z, kind, t.id));
    }
  }
}

/** Calls back at even steps along a line of x, y, z points, with the unit normal on its right. */
function walk(points: number[], step: number, start: number, visit: (x: number, z: number, nx: number, nz: number) => void): void {
  let next = start;
  for (let i = 0; i + 5 < points.length; i += 3) {
    const [ax, az, bx, bz] = [points[i]!, points[i + 2]!, points[i + 3]!, points[i + 5]!];
    const length = Math.hypot(bx - ax, bz - az);
    if (length < 1e-6) continue;
    const [dx, dz] = [(bx - ax) / length, (bz - az) / length];
    for (; next < length; next += step) visit(ax + dx * next, az + dz * next, -dz, dx);
    next -= length;
  }
}

/**
 * Chooses which suggestions to keep so that none stand too close together.
 *
 * Tiles are settled in four rounds, like the colours of a map, and each looks
 * only at neighbours from earlier rounds. So a tile comes out the same whichever
 * area is built, as long as tiles up to LOOK_AHEAD away are known.
 */
export const LOOK_AHEAD = 3;

export class Planter {
  private suggested = new Map<string, Plant[]>();
  private settled = new Map<string, Plant[]>();
  private sources: Sources;
  private requests: Requests;

  constructor(sources: Sources, requests: Requests = NO_REQUESTS) {
    this.sources = sources;
    this.requests = requests;
  }

  plants(tx: number, ty: number): Plant[] {
    const id = tileId(tx, ty);
    const known = this.settled.get(id);
    if (known) return known;
    const round = (x: number, y: number): number => (x & 1) + 2 * (y & 1);
    const cells = new Map<string, Plant[]>();
    const CELL = 16;
    const keep = (p: Plant): void => {
      const key = `${Math.floor(p.x / CELL)},${Math.floor(p.z / CELL)}`;
      const list = cells.get(key);
      if (list) list.push(p);
      else cells.set(key, [p]);
    };
    for (let j = -1; j <= 1; j++) {
      for (let i = -1; i <= 1; i++) {
        if (round(tx + i, ty + j) < round(tx, ty)) this.plants(tx + i, ty + j).forEach(keep);
      }
    }
    const order = [...this.suggestions(tx, ty)].sort((a, b) => a.rank - b.rank || hash(a.x * 8, a.z * 8, 5) - hash(b.x * 8, b.z * 8, 5));
    const out: Plant[] = [];
    for (const p of order) {
      const [cx, cz] = [Math.floor(p.x / CELL), Math.floor(p.z / CELL)];
      let free = true;
      for (let j = p.rank === ASKED ? 2 : -1; j <= 1 && free; j++) {
        for (let i = -1; i <= 1 && free; i++) {
          free = !cells.get(`${cx + i},${cz + j}`)?.some((q) => Math.hypot(p.x - q.x, p.z - q.z) < gap(p, q));
        }
      }
      if (!free) continue;
      keep(p);
      out.push(p);
    }
    this.settled.set(id, out);
    return out;
  }

  private suggestions(tx: number, ty: number): Plant[] {
    const id = tileId(tx, ty);
    const known = this.suggested.get(id) ?? suggest(tx, ty, this.sources, this.requests);
    this.suggested.set(id, known);
    return known;
  }
}
