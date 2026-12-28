import type { FaceRow, KindName, StandRow, SignalKind, SignalRow, StopRow, TextRow } from '../../src/modules/street/catalogue.ts';
import { PICTURES } from '../../src/modules/street/pictures.ts';
import { within, type City, type Found, type Near, type Piece } from './city.ts';
import { ORIGIN_E, ORIGIN_N, svy21ToTile, svy21ToWorld, tileId, wgs84ToSvy21 } from '../../src/world/grid.ts';
import courts from './courts.json' with { type: 'json' };
import { Faces } from './mesh.ts';

const RAD = Math.PI / 180;
const MAIN = new Set(['motorway', 'trunk', 'primary', 'secondary']);
const TURN = Math.PI * 2;
/** Room for a bike beside the line it follows, in metres. */
const LANE = 0.65;
/** Covered walkways on LTA's map that a landmark draws itself, by a point near their middle in SVY21. */
const DRAWN_ELSEWHERE: [number, number, string][] = [
  [26522, 27619, 'Along the top of the wall at HarbourFront station: tools/buildings/landmarks/harbourfront-station.ts'],
  [26677, 27602, 'Behind the coach stand at Marang Road: tools/buildings/landmarks/marang-road.ts'],
];
/** Bollards on LTA's map that photos show are gone, as a point and a reach in metres. */
const GONE_BOLLARDS: [number, number, number, string][] = [
  [26513.4, 27615.2, 6.5, 'In the walking line east of the bus stop at HarbourFront station'],
];
/**
 * LTA's lamps stand along roads only. Cycling paths with these names get park lamps on
 * the side of the sea, as in photos of East Coast Park. The spacing in metres is a guess.
 */
const LIT_PATHS = new Map([['East Coast Park', 28]]);

/** Everything on one tile, in world metres. build.ts makes it local. */
export interface Placed {
  objects: { kind: KindName; x: number; y: number; z: number; yaw: number }[];
  signals: SignalRow[];
  faces: FaceRow[];
  texts: TextRow[];
  stands: StandRow[];
  stops: StopRow[];
  walls: number[];
  circles: number[];
  metal: Faces;
  railing: Faces;
  greenRailing: Faces;
}

/** Same position every time, from 0 to 1. */
export const dice = (x: number, z: number, salt = 0): number => {
  const h = Math.sin(x * 127.1 + z * 311.7 + salt * 74.7) * 43758.5453;
  return h - Math.floor(h);
};
const angleBetween = (a: number, b: number): number => Math.abs(((((a - b) % TURN) + TURN * 1.5) % TURN) - Math.PI);
/** Two directions of the same street count as one. */
const axisBetween = (a: number, b: number): number => {
  const d = angleBetween(a, b);
  return Math.min(d, Math.PI - d);
};
const isRoad = (p: Piece): boolean => p.line.kind === 'road';
const isStreet = (p: Piece): boolean => isRoad(p) && p.line.class !== 'service' && p.line.class !== 'unknown';
/** LTA writes station names in capitals. */
const titled = (s: string): string => s.toLowerCase().replace(/(^|[\s(/-])\p{L}/gu, (c) => c.toUpperCase());

export type Report = Map<string, number>;

export class Placer {
  private readonly city: City;
  readonly report: Report = new Map();
  /** Signal heads grouped into junctions: when each starts, and the heading of its first street. */
  private junctions: { x: number; z: number; start: number; heading: number; size: number }[] = [];

  constructor(city: City) {
    this.city = city;
    this.findJunctions();
  }

  private count(what: string): void {
    this.report.set(what, (this.report.get(what) ?? 0) + 1);
  }

  /** LTA's signal types. Bearings give the way a light faces, except overhead, where they give the way the arm points. */
  private static signal(type: string, bearing: number): { kind: SignalKind; yaw: number; travel: number } | null {
    const b = bearing * RAD;
    if (type === 'G' || type === 'G+' || type === 'A') return { kind: 'car', yaw: Math.PI - b, travel: b + Math.PI };
    if (type === 'H') return { kind: 'overhead', yaw: -b, travel: b - Math.PI / 2 };
    if (type === 'P' || type === 'PC') return { kind: 'walk', yaw: Math.PI - b, travel: b };
    return null;
  }

  private findJunctions(): void {
    const heads: { x: number; z: number; travel: number; car: boolean; group: number }[] = [];
    for (const id of this.city.ids) {
      const o = this.city.origin(id);
      for (const [x, z, bearing, type] of this.city.found(id).signals ?? []) {
        const s = Placer.signal(type, bearing);
        if (s) heads.push({ x: x + o.x, z: z + o.z, travel: s.travel, car: s.kind !== 'walk', group: heads.length });
      }
    }
    const root = (i: number): number => (heads[i]!.group === i ? i : (heads[i]!.group = root(heads[i]!.group)));
    heads.sort((a, b) => a.x - b.x || a.z - b.z).forEach((h, i) => (h.group = i));
    for (let i = 0; i < heads.length; i++) {
      for (let j = i + 1; j < heads.length && heads[j]!.x - heads[i]!.x < 26; j++) {
        if (Math.abs(heads[j]!.z - heads[i]!.z) < 26) heads[root(j)]!.group = root(i);
      }
    }
    const groups = new Map<number, typeof heads>();
    heads.forEach((h, i) => groups.set(root(i), [...(groups.get(root(i)) ?? []), h]));
    for (const g of groups.values()) {
      const x = g.reduce((s, h) => s + h.x, 0) / g.length;
      const z = g.reduce((s, h) => s + h.z, 0) / g.length;
      // At a crossing with no side road there is only one direction of cars.
      const first = g.find((h) => h.car) ?? g[0]!;
      const size = Math.max(...g.map((h) => Math.hypot(h.x - x, h.z - z)));
      this.junctions.push({ x, z, start: Math.round(dice(Math.round(x), Math.round(z)) * 100) / 100, heading: first.travel, size });
    }
  }

  private junctionAt(x: number, z: number): (typeof this.junctions)[number] {
    let best = this.junctions[0]!;
    let distance = Infinity;
    for (const j of this.junctions) {
      const d = Math.hypot(j.x - x, j.z - z) - j.size;
      if (d < distance) [best, distance] = [j, d];
    }
    return best;
  }

  /** In the middle of a path, or where bikes keep left on a road. The map's roads can be wider than the kerbs. */
  private onTheWay(x: number, z: number, up: number, wide = 0): boolean {
    return this.city.near(x, z, 6, (p) => p.line.level >= 0 && (up > 0 || p.line.level === 0))
      .some((r) => r.distance < (isRoad(r.piece) ? Math.max(1.4, r.piece.line.width / 4 + LANE) : 0.8) + wide);
  }

  /** For fences, which may stand closer to a path than posts do. */
  private inLane(x: number, z: number): boolean {
    return this.city.near(x, z, 6, (p) => p.line.level === 0).some((r) => r.distance < (isRoad(r.piece) ? r.piece.line.width / 4 + LANE : 0.9));
  }

  /**
   * LTA's fences have no height, so a bridge's own railing looks like one on the
   * ground below its edge. It runs the same way as the bridge. One that stands
   * further out may line a path beside the bridge, and stays.
   */
  private onBridge([x, z]: Point, heading: number, ground: number): boolean {
    return this.city.near(x, z, 14, (p) => p.line.level > 0 && axisBetween(p.heading, heading) < 0.35)
      .some((r) => [0, 0.75, 1.5, 2.2].some((d) => {
        const t = Math.min(1, d / (r.distance || 1));
        const deck = this.city.at(x + (r.x - x) * t, z + (r.z - z) * t, 1);
        return !!deck?.deck && deck.height - ground > 2.5;
      }));
  }

  /** Whether a post of this height would go through a bridge or ramp above it. */
  private underDeck(x: number, y: number, z: number, height: number): boolean {
    return [[0, 0], [0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]].some(([dx, dz]) => {
      const above = (this.city.at(x + dx!, z + dz!, 1)?.height ?? y) - y;
      return above > 0.15 && above < height + 0.3;
    });
  }

  /**
   * Where an object can stand, or null. The map's road widths can be a little
   * off, so one that lands on a road moves to the nearest kerb within reach. `wide` is
   * how much further out than a pole its sides reach.
   */
  private stand(x: number, z: number, up: number, reach = 3, height = 3, wide = 0): Spot | null {
    const ok = (px: number, pz: number): number | null => {
      const g = this.city.at(px, pz, up);
      return g && g.surface.name !== 'road' && g.surface.name !== 'water' && !this.city.inBuilding(px, pz) && !this.onTheWay(px, pz, up, wide)
        && (up || !this.underDeck(px, g.height, pz, height)) ? g.height : null;
    };
    const y = ok(x, z);
    if (y !== null) return { x, y, z };
    for (let r = 0.4; r <= reach; r += 0.4) {
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TURN;
        const [px, pz] = [x + Math.sin(a) * r, z - Math.cos(a) * r];
        const py = ok(px, pz);
        if (py !== null) return { x: px, y: py, z: pz };
      }
    }
    return null;
  }

  place(id: string): Placed {
    const o = this.city.origin(id);
    const found = this.city.found(id);
    const out: Placed = {
      objects: [], signals: [], faces: [], texts: [], stands: [], stops: [], walls: [], circles: [],
      metal: new Faces(), railing: new Faces(), greenRailing: new Faces(),
    };
    const world = <T extends [number, number, ...unknown[]]>(list: T[] | undefined): T[] =>
      (list ?? []).map(([x, z, ...rest]) => [x + o.x, z + o.z, ...rest] as unknown as T);
    const put = (kind: KindName, x: number, y: number, z: number, yaw: number): void => {
      out.objects.push({ kind, x, y, z, yaw });
      this.count(kind);
    };

    const lamps = this.lamps(world(found.lamps), put);
    this.pathLamps(id, lamps, put);
    this.signals(world(found.signals), out, put);
    this.signs(world(found.signs), lamps, out, put);
    this.stops(world(found.stops), out, put);
    this.taxis(world(found.taxis), out, put);
    this.small(found, world, id, out, put);
    this.courts(id, put);
    this.gantries(found, o, out);
    this.walkways(found, o, out);
    this.fences(found, o, out);
    return out;
  }

  private lamps(list: NonNullable<Found['lamps']>, put: Put): Spot[] {
    const spots: Spot[] = [];
    for (const [x0, z0, up] of list) {
      const s = this.stand(x0, z0, up, 1.6, 10) ?? this.onIsland(x0, z0, up);
      // The map draws a few roads right through a lamp.
      const inRoad = s && this.city.near(s.x, s.z, 0.8, (p) => isRoad(p) && p.line.level === up).length > 0;
      if (!s || inRoad || spots.some((p) => Math.hypot(p.x - s.x, p.z - s.z) < 1)) {
        this.count('lamps left out');
        continue;
      }
      spots.push(s);
      const roads = this.city.near(s.x, s.z, 16, (p) => isRoad(p) && p.line.level >= 0);
      const road = roads[0];
      if (!road || (!isStreet(road.piece) && road.distance > 7)) {
        put('lamp-park', s.x, s.y, s.z, 0);
        continue;
      }
      const towards = Math.atan2(road.x - s.x, s.z - road.z);
      const other = roads.find((r) => angleBetween(Math.atan2(r.x - s.x, s.z - r.z), towards) > 2.4 && isStreet(r.piece));
      const kind = !MAIN.has(road.piece.line.class) ? 'lamp-street' : other ? 'lamp-main-double' : 'lamp-main';
      put(kind, s.x, s.y, s.z, -towards);
    }
    return spots;
  }

  /** Lamps along the cycling paths of a park, where no lamp from LTA stands near. */
  private pathLamps(id: string, lamps: Spot[], put: Put): void {
    const all = [...lamps];
    for (const path of this.city.cyclePaths(id)) {
      const gap = LIT_PATHS.get(path[0]?.line.name ?? '');
      if (!gap) continue;
      const long = path.reduce((sum, p) => sum + p.length, 0);
      const count = Math.round(long / gap);
      let [i, before] = [0, 0];
      for (let k = 0; k < count; k++) {
        const along = ((k + 0.5) * long) / count;
        while (i < path.length - 1 && along > before + path[i]!.length) before += path[i++]!.length;
        const p = path[i]!;
        const [ux, uz] = [(p.bx - p.ax) / p.length, (p.bz - p.az) / p.length];
        // South, where the sea is.
        const side = (ux < 0 ? -1 : 1) * (p.line.width / 2 + 0.9);
        const [x, z] = [p.ax + ux * (along - before) - uz * side, p.az + uz * (along - before) + ux * side];
        const s = p.line.level === 0 ? this.stand(x, z, 0, 1.6, 4.2) : null;
        if (!s || all.some((l) => Math.hypot(l.x - s.x, l.z - s.z) < gap * 0.6)) continue;
        all.push(s);
        put('lamp-park', s.x, s.y, s.z, 0);
        this.count('lamps along paths');
      }
    }
  }

  /** Lamps on narrow islands, which the ground map may not show. */
  private onIsland(x: number, z: number, up: number): Spot | null {
    const g = this.city.at(x, z, up);
    if (g?.surface.name !== 'road') return null;
    const roads = this.city.near(x, z, 16, isRoad).filter((r) => r.piece.line.oneway);
    const a = roads[0];
    // In the gap between two one-way roads, clear of the lanes of both.
    if (!a || !roads.some((r) => angleBetween(Math.atan2(r.x - x, z - r.z), Math.atan2(a.x - x, z - a.z)) > 2.2)) return null;
    return a.distance > a.piece.line.width / 2 - 0.6 && !this.onTheWay(x, z, up)
      && (up || !this.underDeck(x, g.height, z, 10)) ? { x, y: g.height, z } : null;
  }

  private signals(list: NonNullable<Found['signals']>, out: Placed, put: Put): void {
    const poles: (Spot & { mast: boolean })[] = [];
    // Masts first, so that small heads at the same spot hang on the mast.
    const known = list.flatMap(([x, z, bearing, type]) => {
      const s = Placer.signal(type, bearing);
      if (!s) this.count('signal types left out');
      return s ? [{ x, z, ...s }] : [];
    }).sort((a, b) => Number(b.kind === 'overhead') - Number(a.kind === 'overhead'));
    for (const h of known) {
      let at = poles.find((p) => Math.hypot(p.x - h.x, p.z - h.z) < 1.2);
      if (!at) {
        const s = this.stand(h.x, h.z, 0, 4, h.kind === 'overhead' ? 6 : 3.6) ?? this.onIsland(h.x, h.z, 0);
        if (!s) {
          this.count('signals left out');
          continue;
        }
        at = { ...s, mast: h.kind === 'overhead' };
        poles.push(at);
        put(at.mast ? 'signal-mast' : 'signal-pole', at.x, at.y, at.z, h.yaw);
      }
      const j = this.junctionAt(h.x, h.z);
      const street = axisBetween(h.travel, j.heading) < Math.PI / 4 ? 0 : 1;
      const [fx, fz] = [Math.sin(h.yaw), Math.cos(h.yaw)];
      if (h.kind === 'overhead') {
        // The head hangs from the end of the arm, facing the cars coming.
        const face = Math.PI - (h.travel + Math.PI);
        out.signals.push([at.x - fx * 5, at.y + 5.55, at.z - fz * 5, face, h.kind, j.start, street]);
      } else {
        const y = h.kind === 'car' ? 2.95 : 2.35;
        const gap = at.mast ? 0.13 : 0.07;
        out.signals.push([at.x + fx * gap, at.y + y, at.z + fz * gap, h.yaw, h.kind, j.start, street]);
      }
      this.count(`signal: ${h.kind}`);
    }
  }

  private nameOf(list: Near[]): string | undefined {
    return list.find((r) => r.piece.line.name)?.piece.line.name;
  }

  private signs(list: NonNullable<Found['signs']>, lamps: Spot[], out: Placed, put: Put): void {
    type Sign = NonNullable<Found['signs']>[number];
    const groups: { x: number; z: number; signs: Sign[] }[] = [];
    for (const s of list) {
      // On walls, gantries and bridges the height is not known.
      if (!['P', 'Q', 'L', 'S'].includes(s[4])) continue;
      const g = groups.find((g) => Math.hypot(g.x - s[0], g.z - s[1]) < 0.35);
      if (g) g.signs.push(s);
      else groups.push({ x: s[0], z: s[1], signs: [s] });
    }
    for (const g of groups) {
      const known = g.signs.filter((s) => STREET_NAMES[s[3]] || s[3] in PICTURES || ROAD_NAMES.has(s[3]));
      if (!known.length) {
        this.count('sign types left out');
        continue;
      }
      const [, , , , mount, up] = known[0]!;
      const lamp = mount === 'L' ? lamps.find((l) => Math.hypot(l.x - g.x, l.z - g.z) < 1.2) : undefined;
      const s = lamp ?? this.stand(g.x, g.z, up, 3);
      if (!s) {
        this.count('signs left out');
        continue;
      }
      const before = out.faces.length + out.texts.length;
      const gap = lamp ? 0.13 : 0.05;
      // Street names on top, then signs, then the small plates below them.
      const order = (t: number): number => (STREET_NAMES[t] ? 0 : t >= 4000 && t < 5000 ? 2 : 1);
      const tops = new Map<number, number>();
      const seen = new Set<string>();
      for (const [, , bearing, type] of known.sort((a, b) => order(a[3]) - order(b[3]) || a[3] - b[3])) {
        const side = Math.round(bearing / 45) % 8;
        if (seen.has(`${type},${side}`)) continue;
        seen.add(`${type},${side}`);
        // LTA gives the driver's heading, so the face looks the other way.
        const yaw = -bearing * RAD;
        const top = tops.get(side) ?? (tops.size && [...tops.values()].some((v) => v < 2.7) && STREET_NAMES[type] ? 2.75 : 3);
        const style = STREET_NAMES[type];
        if (style || ROAD_NAMES.has(type)) {
          const along = (bearing + 90) * RAD;
          const roads = this.city.near(s.x, s.z, 40, (p) => isRoad(p) && !!p.line.name);
          // A street name plate runs along the street it names.
          const name = style
            ? this.nameOf(roads.filter((r) => axisBetween(r.piece.heading, along) < 0.5)) ?? this.nameOf(roads)
            : this.ahead(s.x, s.z, bearing * RAD);
          if (!name) continue;
          // One plate for each street at a corner is enough. Both sides can be read.
          if (style && out.texts.some((t) => t[5] === name && t[4] === style && Math.hypot(t[0] - s.x, t[2] - s.z) < 9)) continue;
          const height = style ? 0.24 : 0.42;
          out.texts.push([s.x + Math.sin(yaw) * gap, s.y + top - height / 2, s.z + Math.cos(yaw) * gap, yaw, style ?? 'road', name]);
          tops.set(side, top - height - 0.05);
          this.count(style ? 'street name signs' : 'direction signs');
          continue;
        }
        const { height } = PICTURES[type]!;
        if (top - height < 0.9) continue;
        out.faces.push([s.x + Math.sin(yaw) * gap, s.y + top - height / 2, s.z + Math.cos(yaw) * gap, yaw, `${type}`]);
        tops.set(side, top - height - 0.04);
        this.count('sign faces');
      }
      if (!lamp && out.faces.length + out.texts.length > before) put('sign-pole', s.x, s.y, s.z, 0);
    }
  }

  /** The next street a driver reaches, with an arrow to it. */
  private ahead(x: number, z: number, heading: number): string | undefined {
    const own = this.nameOf(this.city.near(x, z, 25, (p) => isStreet(p) && !!p.line.name && axisBetween(p.heading, heading) < 0.4));
    for (let d = 20; d <= 180; d += 10) {
      const [px, pz] = [x + Math.sin(heading) * d, z - Math.cos(heading) * d];
      for (const r of this.city.near(px, pz, 14, (p) => isStreet(p) && !!p.line.name)) {
        if (r.piece.line.name === own) continue;
        const turn = Math.sin(r.piece.heading - heading);
        const arrow = Math.abs(turn) < 0.5 ? '↑' : !r.piece.line.oneway ? '↑' : turn > 0 ? '→' : '←';
        return `${arrow} ${r.piece.line.name}`;
      }
    }
    return own && `↑ ${own}`;
  }

  /** The nearest lane that drives on the left here, with the way to the kerb from it. */
  private kerb(x: number, z: number): { heading: number; near: Near } | null {
    const near = this.city.near(x, z, 14, (p) => isStreet(p) && p.line.level === 0 && p.line.kind === 'road')[0];
    if (!near) return null;
    // Traffic keeps left, so on a two-way road the side decides the direction.
    const heading = near.piece.line.oneway || !near.right ? near.piece.heading : near.piece.heading + Math.PI;
    return { heading, near };
  }

  private stops(list: NonNullable<Found['stops']>, out: Placed, put: Put): void {
    for (const [x, z, code, name] of list) {
      const s = this.stand(x, z, 0, 3);
      const k = this.kerb(x, z);
      if (!s || !k) {
        this.count('bus stops left out');
        continue;
      }
      const away = Math.atan2(s.x - k.near.x, k.near.z - s.z);
      // Along the road, but the kerb may be on either side of a one-way street.
      const [ax, az] = [Math.sin(k.heading), -Math.cos(k.heading)];
      const side = Math.sin(away - k.heading) > 0 ? 1 : -1;
      const [nx, nz] = [Math.cos(k.heading) * side, Math.sin(k.heading) * side];
      // The model's front (-z) looks at the road.
      const yaw = Math.atan2(nx, nz);
      put('bus-pole', s.x, s.y, s.z, yaw);
      out.texts.push([s.x, s.y + 2.02, s.z, yaw + Math.PI / 2, 'stop', `${code} ${name}`]);
      out.stops.push([s.x, s.y, s.z, k.heading, code]);
      for (const [back, along] of SHELTER_SPOTS) {
        const [cx, cz] = [s.x + nx * back + ax * along, s.z + nz * back + az * along];
        const corners = [-4.6, -2.3, 0, 2.3, 4.6].flatMap((a) => [-0.95, 0.95].map((b) => [cx + ax * a + nx * b, cz + az * a + nz * b] as const));
        const heights = corners.map(([px, pz]) => {
          const g = this.city.at(px, pz);
          const free = g && g.surface.name !== 'road' && g.surface.rideable && !this.city.inBuilding(px, pz) && !this.city.hasDeck(px, pz);
          return free ? g.height : NaN;
        });
        const [low, high] = [Math.min(...heights), Math.max(...heights)];
        if (!(high - low < 0.25)) continue;
        // No footpath may run into the seats or the boards.
        const spot = (a: number, b: number): Point => [cx + ax * a + nx * b, cz + az * a + nz * b];
        const [sides, middle] = [[-4, 4].map((a) => [spot(a, -0.9), spot(a, 0.7)] as const), [spot(-4.4, 0.4), spot(4.4, 0.4)] as const];
        if (this.city.near(cx, cz, 6).some((r) => [...sides, middle].some(([p, q]) => crosses(r.piece, p, q)))) continue;
        put(dice(cx, cz) < 0.4 ? 'bus-shelter-green' : 'bus-shelter', cx, low, cz, yaw);
        // Posts, the seats and the poster stop the bike. The front stays open.
        const wall = (a0: number, b0: number, a1: number, b1: number, top: number): void =>
          void out.walls.push(cx + ax * a0 + nx * b0, cz + az * a0 + nz * b0, cx + ax * a1 + nx * b1, cz + az * a1 + nz * b1, low - 0.3, low + top);
        for (const a of [-4.2, -1.4, 1.4, 4.2]) out.circles.push(cx + ax * a + nx * 0.55, cz + az * a + nz * 0.55, 0.11, low - 0.3, low + 2.7);
        // The model's right (+x) in the world, along the road.
        const right = Math.cos(yaw) * ax - Math.sin(yaw) * az;
        for (const a of [-3.7, -0.95]) wall(a * right, 0.25, (a + 1.9) * right, 0.25, 0.85);
        wall(-4.1 * right, 0.6, 1.3 * right, 0.6, 2.25);
        wall(1.75 * right, 0.46, 3.05 * right, 0.46, 1.98);
        wall(3.55 * right, -0.8, 3.55 * right, 0.45, 2.3);
        // The stop's name along the front edge of the roof and on its end.
        out.texts.push([cx - nx * 1.47, low + 2.88, cz - nz * 1.47, yaw + Math.PI, 'roof', `${name}   ${code}`]);
        const [ex, ez] = [Math.cos(yaw) * 4.7, -Math.sin(yaw) * 4.7];
        out.texts.push([cx + ex, low + 2.88, cz + ez, yaw + Math.PI / 2, 'roof', `${name}   ${code}`]);
        put('bin', cx - ax * 5.4 * right + nx * 0.3, low, cz - az * 5.4 * right + nz * 0.3, 0);
        break;
      }
    }
  }

  private taxis(list: NonNullable<Found['taxis']>, out: Placed, put: Put): void {
    for (const [x, z, type, lots] of list) {
      const s = this.stand(x, z, 0, 3);
      const k = this.kerb(x, z);
      if (!s || !k || type === 'TPD') continue;
      put('taxi-pole', s.x, s.y, s.z, 0);
      out.faces.push([s.x, s.y + 2.6, s.z, -k.heading, 'taxi']);
      out.stands.push([s.x, s.y, s.z, k.heading, Math.max(1, lots)]);
    }
  }

  private small(found: Found, world: <T extends [number, number, ...unknown[]]>(l: T[] | undefined) => T[], id: string, out: Placed, put: Put): void {
    for (const [x, z] of world(found.bollards)) {
      if (GONE_BOLLARDS.some(([e, north, reach]) => Math.hypot(x + ORIGIN_E - e, ORIGIN_N - z - north) < reach)) continue;
      const s = this.stand(x, z, 0, 2, 1);
      if (s && !out.objects.some((b) => b.kind.startsWith('bollard') && Math.hypot(b.x - s.x, b.z - s.z) < 0.8)) put(out.stops.some((b) => Math.hypot(b[0] - s.x, b[2] - s.z) < 14) ? 'bollard-stop' : 'bollard', s.x, s.y, s.z, 0);
    }
    for (const [x, z] of world(found.boxes)) {
      const s = this.stand(x, z, 0, 2);
      const k = s && this.kerb(s.x, s.z);
      if (s) put('control-box', s.x, s.y, s.z, k ? -k.heading + Math.PI / 2 : 0);
    }
    for (const [x, z, bearing] of world(found.mirrors)) {
      const s = this.stand(x, z, 0, 2);
      if (s) put('mirror', s.x, s.y, s.z, Math.PI - bearing * RAD);
    }
    for (const [x, z, station, exit] of world(found.exits)) {
      if (this.city.isDrawn(station, exit.replace('Exit ', ''))) continue;
      const s = this.stand(x, z, 0, 6);
      if (!s) continue;
      const path = this.city.near(s.x, s.z, 25, (p) => !isRoad(p))[0];
      const yaw = path ? -path.piece.heading : 0;
      put('exit-totem', s.x, s.y, s.z, yaw);
      const name = `${titled(station.replace(/ (MRT|LRT) STATION$/, ''))}|${exit.replace('Exit ', '')}`;
      out.texts.push([s.x, s.y + 3.025, s.z, yaw, 'exit', name]);
    }
    const kinds: Record<string, KindName> = { bench: 'bench', waste_basket: 'bin', fire_hydrant: 'hydrant', bicycle_parking: 'bike-rack' };
    for (const { class: c, points } of this.city.extras(id)) {
      const kind = kinds[c];
      if (!kind) continue;
      const o = this.city.origin(id);
      const s = this.stand(points[0] + o.x, points[1] + o.z, 0, 2, 3, 0.15);
      if (!s || (kind === 'bin' && out.objects.some((b) => b.kind === 'bin' && Math.hypot(b.x - s.x, b.z - s.z) < 2))) continue;
      const path = this.city.near(s.x, s.z, 12)[0];
      put(kind, s.x, s.y, s.z, path ? Math.atan2(s.x - path.x, s.z - path.z) : 0);
    }
  }

  /** Seats, lamps and bins put by hand in courts that no map furnishes. */
  private courts(id: string, put: Put): void {
    for (const { kind, at, facing } of courts.flatMap((c) => c.objects)) {
      const { e, n } = wgs84ToSvy21(at[0]!, at[1]!);
      const { tx, ty } = svy21ToTile(e, n);
      if (tileId(tx, ty) !== id) continue;
      const { x, z } = svy21ToWorld(e, n);
      const s = this.stand(x, z, 0, 0);
      if (s) put(kind as KindName, s.x, s.y, s.z, -facing * RAD);
      else console.warn(`No room for the ${kind} at ${at.join(', ')}`);
    }
  }

  /** Gantries over the road: ERP ones with sensors, and ones with direction signs. */
  private gantries(found: Found, o: { x: number; z: number }, out: Placed): void {
    for (const [p, type, , up] of found.gantries ?? []) {
      const [ax, az, bx, bz] = [p[0]! + o.x, p[1]! + o.z, p[p.length - 2]! + o.x, p[p.length - 1]! + o.z];
      const span = Math.hypot(bx - ax, bz - az);
      const [mx, mz] = [(ax + bx) / 2, (az + bz) / 2];
      const road = this.city.near(mx, mz, 14, (r) => isRoad(r) && axisBetween(r.heading, Math.atan2(bx - ax, az - bz)) > 0.9)[0];
      const ends = [this.city.at(ax, az, up), this.city.at(bx, bz, up)];
      const mid = this.city.at(mx, mz, up);
      // The short ones are at car park entrances, mostly indoors.
      if (span < 6.5 || !road || !mid || !ends[0] || !ends[1] || (!up && this.city.hasDeck(mx, mz)) || Math.abs(ends[0].height - ends[1].height) > 1
        || this.onTheWay(ax, az, up) || this.onTheWay(bx, bz, up)) {
        this.count('gantries left out');
        continue;
      }
      const base = Math.min(ends[0].height, ends[1].height, mid.height);
      const [ux, uz] = [(bx - ax) / span, (bz - az) / span];
      const top = 6.3;
      const m = out.metal;
      for (const [x, z] of [[ax - ux * 0.3, az - uz * 0.3], [bx + ux * 0.3, bz + uz * 0.3]] as const) {
        m.paint('#7d8a91').beam(x - uz * 0.17, z + ux * 0.17, x + uz * 0.17, z - ux * 0.17, 0.17, base - 0.3, base - 0.3, top + 0.8);
        out.circles.push(x, z, 0.28, base - 0.3, base + top);
      }
      // Two bars with uprights between them, front and back.
      for (const side of [-0.55, 0.55]) {
        const [sx, sz] = [-uz * side, ux * side];
        for (const y of [top - 0.1, top + 0.55]) m.paint('#7d8a91').beam(ax + sx, az + sz, bx + sx, bz + sz, 0.06, base + y, base + y, 0.12);
        for (let d = 0.4; d < span; d += 1.5) m.beam(ax + sx + ux * d, az + sz + uz * d, ax + sx + ux * (d + 0.07), az + sz + uz * (d + 0.07), 0.035, base + top, base + top, 0.58);
      }
      for (let d = 0; d <= span; d += Math.max(1.5, span / 6)) m.beam(ax + uz * 0.55 + ux * d, az - ux * 0.55 + uz * d, ax - uz * 0.55 + ux * d, az + ux * 0.55 + uz * d, 0.04, base + top + 0.55, base + top + 0.55, 0.1);
      const towards = road.piece.heading;
      const [fx, fz] = [Math.sin(towards), -Math.cos(towards)];
      const yaw = -towards;
      if (type === 'E') {
        for (let d = 1.4; d < span - 0.8; d += 1.75) {
          const [x, z] = [ax + ux * d - fx * 0.6, az + uz * d - fz * 0.6];
          m.paint('#c9ccc8').beam(x, z, x + fx * 0.5, z + fz * 0.5, 0.14, base + top - 0.42, base + top - 0.42, 0.3);
          m.paint('#22262a').beam(x - fx * 0.02, z - fz * 0.02, x, z, 0.09, base + top - 0.37, base + top - 0.37, 0.2);
        }
        out.faces.push([mx - fx * 0.75, base + top + 0.95, mz - fz * 0.75, yaw, 'erp']);
        this.count('ERP gantries');
      } else {
        const name = this.ahead(mx, mz, towards);
        if (name) out.texts.push([mx - fx * 0.72, base + top + 0.3, mz - fz * 0.72, yaw, 'gantry', name]);
        this.count('sign gantries');
      }
    }
  }

  /** Covered walkways: a thin roof on posts, following LTA's outline. */
  private walkways(found: Found, o: { x: number; z: number }, out: Placed): void {
    for (const [flat] of found.walkways ?? []) {
      const ring = flat.map((v, i) => v + (i % 2 ? o.z : o.x));
      const n = ring.length / 2;
      const [cx, cz] = [0, 1].map((k) => ring.filter((_, i) => i % 2 === k).reduce((s, v) => s + v, 0) / n) as [number, number];
      if (DRAWN_ELSEWHERE.some(([e, north]) => Math.hypot(cx + ORIGIN_E - e, ORIGIN_N - cz - north) < 6)) {
        this.count('walkways left out');
        continue;
      }
      const grounds = Array.from({ length: n }, (_, i) => this.city.at(ring[i * 2]!, ring[i * 2 + 1]!));
      if (grounds.some((g) => !g) || this.city.hasDeck(cx, cz, 3.2)) {
        this.count('walkways left out');
        continue;
      }
      const inside = grounds.filter((_, i) => this.city.inBuilding(ring[i * 2]!, ring[i * 2 + 1]!)).length;
      if (inside > n * 0.6 || this.city.inBuilding(cx, cz)) {
        this.count('walkways left out');
        continue;
      }
      const floor = Math.max(...grounds.map((g) => g!.height));
      // Higher where it crosses a road, for lorries.
      const overRoad = Array.from({ length: n }, (_, i) => i).some((i) => {
        const j = (i + 1) % n;
        const steps = Math.ceil(Math.hypot(ring[j * 2]! - ring[i * 2]!, ring[j * 2 + 1]! - ring[i * 2 + 1]!) / 2);
        return Array.from({ length: steps }, (_, s) => s / steps).some((t) =>
          this.city.at(ring[i * 2]! + (ring[j * 2]! - ring[i * 2]!) * t, ring[i * 2 + 1]! + (ring[j * 2 + 1]! - ring[i * 2 + 1]!) * t)?.surface.name === 'road');
      });
      // LTA maps some five-foot ways too, up to the kerb. Those have the house above them for a roof.
      if (overRoad && this.besideHouses(ring) > 0.7) {
        this.count('walkways left out');
        continue;
      }
      const roof = floor + (overRoad ? 4.6 : 2.75);
      out.metal.slab(ring, roof, roof + 0.1, '#6f7775', '#a9aba5', '#c9c8c0');
      out.metal.slab(grow(ring, 0.12), roof + 0.1, roof + 0.2, '#a4aaa7', '#b7b9b3', '#8d9492');
      this.count('walkways');
      const posts: [number, number][] = [];
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const [ax, az, bx, bz] = [ring[i * 2]!, ring[i * 2 + 1]!, ring[j * 2]!, ring[j * 2 + 1]!];
        const length = Math.hypot(bx - ax, bz - az);
        if (length < 3.5) continue;
        const gaps = Math.max(1, Math.round(length / 4.5));
        for (let k = 0; k <= gaps; k++) {
          const t = Math.min(Math.max((k / gaps) * length, 0.35), length - 0.35) / length;
          const [px, pz] = [ax + (bx - ax) * t, az + (bz - az) * t];
          // A little in from the edge, towards whichever side is under the roof.
          const l = 0.22 / length;
          const spots = [[px - (bz - az) * l, pz + (bx - ax) * l], [px + (bz - az) * l, pz - (bx - ax) * l]] as const;
          const [x, z] = spots.find(([x, z]) => within(ring, x, z)) ?? spots[0];
          const g = this.city.at(x, z);
          if (!g || g.surface.name === 'road' || !g.surface.rideable || this.city.inBuilding(x, z)) continue;
          // Keep the way through clear.
          if (this.onTheWay(x, z, 0) || posts.some(([u, v]) => Math.hypot(u - x, v - z) < 1.6)) continue;
          posts.push([x, z]);
          out.metal.paint('#8a9190').beam(x - 0.06, z, x + 0.06, z, 0.06, g.height - 0.05, g.height - 0.05, roof - g.height + 0.06, false);
          out.metal.beam(x - 0.13, z, x + 0.13, z, 0.13, g.height, g.height, 0.03, false);
          // A beam under the roof from each post towards the middle.
          const side = Math.sign((x - (ax + (bx - ax) * t)) * -(bz - az) + (z - (az + (bz - az) * t)) * (bx - ax)) || 1;
          let reach = 0;
          const [ix, iz] = [(-(bz - az) / length) * side, ((bx - ax) / length) * side];
          while (reach < 3 && within(ring, x + ix * (reach + 0.3), z + iz * (reach + 0.3))) reach += 0.2;
          if (reach > 0.4) out.metal.paint('#9aa09d').beam(x, z, x + ix * reach, z + iz * reach, 0.045, roof - 0.14, roof - 0.14, 0.14, false);
          out.circles.push(x, z, 0.09, g.height - 0.3, roof);
        }
      }
    }
  }

  /** How much of an outline runs within 3 m of a building's walls, from 0 to 1. */
  private besideHouses(ring: number[]): number {
    let [near, all] = [0, 0];
    for (let i = 0; i < ring.length; i += 2) {
      const [ax, az, bx, bz] = [ring[i]!, ring[i + 1]!, ring[(i + 2) % ring.length]!, ring[(i + 3) % ring.length]!];
      const steps = Math.ceil(Math.hypot(bx - ax, bz - az));
      for (let k = 0; k < steps; k++) {
        const [x, z] = [ax + ((bx - ax) * k) / steps, az + ((bz - az) * k) / steps];
        all++;
        if (this.city.nearHouse(x, z, 3)) near++;
      }
    }
    return near / (all || 1);
  }

  private fences(found: Found, o: { x: number; z: number }, out: Placed): void {
    for (const [list, railing] of [[found.railings, true], [found.guardrails, false]] as const) {
      for (const [flat] of list ?? []) {
        let run = 0;
        // A short bit left over between two gaps looks like a mistake.
        let pieces: { length: number; draw: () => void }[] = [];
        const finish = (broken: boolean): void => {
          if (!broken || pieces.reduce((sum, p) => sum + p.length, 0) > 4) for (const p of pieces) p.draw();
          pieces = [];
        };
        let broken = false;
        for (let i = 2; i < flat.length; i += 2) {
          const [ax, az, bx, bz] = [flat[i - 2]! + o.x, flat[i - 1]! + o.z, flat[i]! + o.x, flat[i + 1]! + o.z];
          const length = Math.hypot(bx - ax, bz - az);
          // Short lengths, so that one bad spot only loses a metre or two.
          const steps = Math.max(1, Math.round(length / 2));
          const at = (k: number): [number, number] => [ax + ((bx - ax) * k) / steps, az + ((bz - az) * k) / steps];
          const part = length / steps;
          const heights = Array.from({ length: steps + 1 }, (_, k) => {
            const g = this.city.at(...at(k));
            return g?.surface.rideable ? g.height : NaN;
          });
          const open = Array.from({ length: steps }, (_, k) => {
            const [p, q, m] = [at(k), at(k + 1), at(k + 0.5)];
            // Bridges have railings already, and no path may be fenced off.
            const road = this.city.at(...m)?.surface.name === 'road' ? this.city.near(m[0], m[1], 14, isRoad)[0]?.piece : undefined;
            // Fences on a road follow its middle or its edge. One that runs across belongs to a footbridge the map lacks.
            const across = road && axisBetween(Math.atan2(road.bx - road.ax, road.az - road.bz), Math.atan2(bx - ax, az - bz)) > 0.45;
            const kept = !NO_FENCES.some(([west, north, east, south]) => m[0] > west && m[0] < east && m[1] > north && m[1] < south);
            const free = kept && !across && !this.onBridge(m, Math.atan2(bx - ax, az - bz), heights[k]!) && Math.abs(heights[k]! - heights[k + 1]!) <= 0.6 && !this.city.hasDeck(...m, 2.5) && !this.city.inBuilding(...m)
              && this.city.near(m[0], m[1], part / 2 + 0.9, (r) => crosses(r, p, q)).length === 0
              && ![p, m, q].some(([x, z]) => this.inLane(x, z));
            this.count(!free ? 'fence pieces left out' : railing ? 'railing pieces' : 'guard rail pieces');
            return free;
          });
          for (let k = 0; k < steps; k++) {
            if (!open[k]) {
              broken = true;
              finish(true);
              continue;
            }
            // One long piece for as far as the ground runs straight.
            let end = k + 1;
            const slope = heights[end]! - heights[k]!;
            while (end < steps && open[end] && Math.abs(heights[end + 1]! - heights[end]! - slope) < 0.01) end++;
            const [from, to, start] = [k, end, run];
            pieces.push({ length: part * (end - k), draw: () => this.fence(out, railing, at(from), at(to), heights[from]!, heights[to]!, start, to - from) });
            run += part * (end - k);
            k = end - 1;
          }
        }
        finish(broken);
      }
    }
  }

  private fence(out: Placed, railing: boolean, p: Point, q: Point, ya: number, yb: number, run: number, parts: number): void {
    const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const post = (k: number, half: number, height: number): void => {
      const [x, z] = [p[0] + ((q[0] - p[0]) * k) / parts, p[1] + ((q[1] - p[1]) * k) / parts];
      out.metal.beam(x - half, z, x + half, z, half, ya + ((yb - ya) * k) / parts - 0.05, ya + ((yb - ya) * k) / parts - 0.05, height, false, false);
    };
    if (railing) {
      const u = run % 128;
      const [e, n] = [(p[0] + q[0]) / 2 + ORIGIN_E, ORIGIN_N - (p[1] + q[1]) / 2];
      const green = GREEN_RAILINGS.find(({ box: [west, south, east, north] }) => e > west && e < east && n > south && n < north);
      const bars = green ? out.greenRailing : out.railing;
      const quad = (s: Point, e: Point, sy: number, ey: number, u0: number, u1: number): void =>
        void bars.quad([s[0], sy + 0.12, s[1]], [e[0], ey + 0.12, e[1]], [e[0], ey + 0.98, e[1]], [s[0], sy + 0.98, s[1]], u0, 0, u1, 0.86);
      quad(p, q, ya, yb, u, u + length);
      quad(q, p, yb, ya, u + length, u);
      out.metal.paint(green ? '#2f7a55' : '#7f8a86').beam(p[0], p[1], q[0], q[1], 0.028, ya + 0.97, yb + 0.97, 0.06, false);
      if (green) out.metal.paint(green.post);
      for (let k = 0; k < parts; k++) post(k, 0.03, 1.02);
    } else {
      // The pressed steel band, with its two ridges, on both sides.
      const [ox, oz] = [-(q[1] - p[1]) / length, (q[0] - p[0]) / length];
      out.metal.paint('#8f9392');
      for (let i = 1; i < RAIL_PROFILE.length; i++) {
        const [[d0, y0], [d1, y1]] = [RAIL_PROFILE[i - 1]!, RAIL_PROFILE[i]!];
        for (const [side, s, sy, e, ey] of [[1, p, ya, q, yb], [-1, q, yb, p, ya]] as const) {
          const at = (c: Point, y: number, d: number) => [c[0] + ox * d * side, y, c[1] + oz * d * side] as const;
          out.metal.quad(at(s, sy + y0, d0), at(e, ey + y0, d0), at(e, ey + y1, d1), at(s, sy + y1, d1));
        }
      }
      out.metal.paint('#7b7f7e');
      for (let k = 0; k < parts; k += 2) post(k, 0.05, 0.75);
    }
    out.walls.push(...p, ...q, Math.min(ya, yb) - 0.3, Math.max(ya, yb) + (railing ? 1.03 : 0.76));
  }
}

type Point = [number, number];
/** West, north, east and south edges, in world metres, where fences would close a walk that this map doesn't show. */
const NO_FENCES = [
  // The waterside walk north of the Helix, under the Bayfront and Benjamin Sheares bridges.
  [1094, -175, 1226, -150],
] as const;
/** West, south, east and north edges, as eastings and northings, where photos show the railings painted green, and the colour of their posts. */
const GREEN_RAILINGS = [
  // Kampong Bahru Road by the yellow flats.
  { box: [27590, 28600, 27980, 28775], post: '#2b2f2f' },
  // Sentosa, HarbourFront and Telok Blangah.
  { box: [24832, 24832, 27700, 28680], post: '#2a6a4d' },
] as const;
type Put = (kind: KindName, x: number, y: number, z: number, yaw: number) => void;
type Spot = { x: number; y: number; z: number };

/** Out from the middle of a guard rail, and up from the ground. */
const RAIL_PROFILE = [[0.03, 0.45], [0.09, 0.53], [0.035, 0.605], [0.09, 0.68], [0.03, 0.76], [0, 0.76]] as const;
/** LTA sign types that carry a street's own name. */
const STREET_NAMES: Record<number, 'street' | 'heritage'> = { 6001: 'street', 6002: 'street', 6003: 'heritage', 6004: 'heritage' };
/** Direction signs, shown with the next street's name. */
const ROAD_NAMES = new Set([3035, 3110, 3179]);
/** How far back from the kerb and along it to try a bus shelter, in metres. */
const SHELTER_SPOTS = [1.7, 2.3, 3, 1.4].flatMap((back) => [-5.5, 5.5, -8, 8, 0].map((along) => [back, along] as const));

/** True when a path runs through the gap from p to q, or within a bike's width of its ends. */
function crosses(r: Piece, p: [number, number], q: [number, number]): boolean {
  const { ax, az, bx, bz } = r;
  const side = (x: number, z: number, x0: number, z0: number, x1: number, z1: number): number => (x1 - x0) * (z - z0) - (z1 - z0) * (x - x0);
  const [ux, uz] = [q[0] - p[0], q[1] - p[1]];
  const l = 0.9 / (Math.hypot(ux, uz) || 1);
  const [px, pz, qx, qz] = [p[0] - ux * l, p[1] - uz * l, q[0] + ux * l, q[1] + uz * l];
  return side(ax, az, px, pz, qx, qz) * side(bx, bz, px, pz, qx, qz) < 0 && side(px, pz, ax, az, bx, bz) * side(qx, qz, ax, az, bx, bz) < 0;
}

/** The same outline, a little wider all round. */
function grow(ring: readonly number[], by: number): number[] {
  const n = ring.length / 2;
  let area = 0;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    area += ring[i * 2]! * ring[j * 2 + 1]! - ring[j * 2]! * ring[i * 2 + 1]!;
  }
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const [x, z] = [ring[i * 2]!, ring[i * 2 + 1]!];
    const normal = (j: number, k: number): [number, number] => {
      const [dx, dz] = [ring[k * 2]! - ring[j * 2]!, ring[k * 2 + 1]! - ring[j * 2 + 1]!];
      const l = (Math.hypot(dx, dz) || 1) * Math.sign(area);
      return [dz / l, -dx / l];
    };
    const [a, b] = [normal((i + n - 1) % n, i), normal(i, (i + 1) % n)];
    const [mx, mz] = [a[0] + b[0], a[1] + b[1]];
    // Sharp corners would shoot out, so they are cut short.
    const scale = by / Math.max((mx * mx + mz * mz) / 2, 0.5);
    out.push(x + mx * scale, z + mz * scale);
  }
  return out;
}
