import type { Blocker, GroundHit, Rider, World } from '../../core/module.ts';
import { inShade } from '../../look/eyes.ts';
import { tileId, tileOrigin, worldToTile } from '../../world/grid.ts';
import type { Tile } from '../../world/tilefile.ts';
import { walkLight, type SignalRow } from '../street/catalogue.ts';
import type { Figure } from './draw.ts';
import { dress, poseBits, withPiece, type Look, type Role } from './looks.ts';
import { PathNetwork, distanceTo, isOn, pointOn, type Junction, type Path, type Spot } from './paths.ts';
import { PIECES, type Arms, type Legs, type Piece } from './pieces.ts';
import { PHOTO_SPOTS, SQUARES, placeAt, type Mix, type Square } from './places.ts';
import { pick, randomFrom, seedOf, weigh, type Random } from './random.ts';
import { keepWithin, parted, roomOn } from './room.ts';
import { Sports, type Ball, type Play } from './sport.ts';

/** People appear when their path comes this near, and go once they are this far. Metres. */
const APPEAR = 150;
const GO = 185;
/** The most people at once. Busy places are thinned out evenly to fit. */
const MOST_WALKING = 290;
const MOST = 380;
/** A riverside terrace has hundreds of seats, and walkers need room in the count too. */
const MOST_SEATED = 170;
const SEATED_WITHIN = 95;
/** Seconds between looks at which paths are near. */
const PLAN_EVERY = 0.4;
const TAU = Math.PI * 2;
/** Metres within which people give way to each other and to posts. Their nudges are only cleared there. */
const NEAR = 45;
/** Room people like to have around the bike. */
const ELBOW_ROOM = 1.3;
const TOO_CLOSE = 0.85;

/** Somewhere to stand or sit. */
export interface Post {
  x: number;
  y: number;
  z: number;
  yaw: number;
  mix: Mix;
  legs: Legs;
  left?: Arms;
  right?: Arms;
  piece?: Piece;
  seed: number;
  person: Person | null;
  /** On a square, where others come out in the evening. */
  square?: true;
  /** Behind the counter of a stall, so without a bag. */
  sells?: true;
  /** A cook, in an apron and a cap. */
  apron?: boolean;
}

export interface Person extends Figure {
  role: Role;
  path: Path | null;
  post: Post | null;
  /** On a running track, in a pool or on a pitch. */
  sport: Play | null;
  /** 1 towards the end of the path, -1 towards its start. */
  way: 1 | -1;
  /** Metres along the path. */
  at: number;
  /** 0 beside the middle of the path and 1 at its edge. People keep left. */
  lane: number;
  speed: number;
  /** Someone they are walking with, and where beside them. */
  with: Person | null;
  beside: number;
  behind: number;
  /** Whom they chat with as they go, if anyone. */
  friend: Person | null;
  /** Length of their steps compared with most people's, so that friends don't march. */
  steps: number;
  waiting: boolean;
  /** Seconds left of standing about where the path ends, before going back. */
  rest: number;
  /** Seconds left of looking at the bike. */
  alarm: number;
  /** Which way they chose to step aside, kept until the bike has passed. */
  sideX: number;
  sideZ: number;
  /** A gentle push away from posts and other people. */
  nudgeX: number;
  nudgeZ: number;
  groundY: number;
  /** Spreads the slower checks over many frames. */
  turnToCheck: number;
  sun: number;
  gone: boolean;
  /** Where they last stood somewhere sound, and for how many seconds something has held them there. */
  soundX: number;
  soundZ: number;
  held: number;
  /** How often something has turned them back since they last got on. */
  baffled: number;
}

const lerpAngle = (from: number, to: number, t: number): number => {
  const d = ((((to - from) % TAU) + TAU * 1.5) % TAU) - Math.PI;
  return from + d * t;
};
const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
/** rotation.y for someone walking along (dx, dz), because the model faces -z. */
const yawTo = (dx: number, dz: number): number => Math.atan2(-dx, -dz);

function toSegment(x: number, z: number, ax: number, az: number, bx: number, bz: number): { x: number; z: number; d: number } {
  const [ex, ez] = [bx - ax, bz - az];
  const t = clamp(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1), 0, 1);
  const [px, pz] = [ax + ex * t, az + ez * t];
  return { x: px, z: pz, d: Math.hypot(x - px, z - pz) };
}

export class People {
  private rider: Readonly<Rider> | null = null;
  readonly list: Person[] = [];
  private readonly world: World;
  private readonly network = new PathNetwork();
  private posts = new Map<string, Post[]>();
  private placed: Post[] = [];
  private signals = new Map<string, SignalRow[]>();
  private photos = PHOTO_SPOTS.map((s) => ({ ...s, done: false }));
  private squares = SQUARES.map((square) => ({ square, done: false }));
  /** Paths near by that nobody has looked at yet. */
  private readonly unknown: Path[] = [];
  private readonly sports = new Sports((...who) => this.person(...who));
  private evening = false;
  private sincePlan = Infinity;
  /** How much of the crowd is out, from 0 to 1. */
  private share = 1;
  private frame = 0;
  private time = 0;
  private bell = 0;
  private alert = 0;
  private readonly random: Random = randomFrom(20261223);
  private readonly spot: Spot = { x: 0, y: 0, z: 0, dx: 0, dz: 0 };

  constructor(world: World) {
    this.world = world;
  }

  // --- What the map says -------------------------------------------------

  addTile(tile: Tile): void {
    if (tile.layer === 'ground') this.network.add(tile);
    this.sports.addTile(tile);
    if (tile.blockers || tile.decks) {
      this.network.recheck(tile.tx, tile.ty);
      // Something may have arrived where people were standing already.
      this.placed = this.placed.filter((post) => {
        const here = worldToTile(post.x, post.z);
        if (here.tx !== tile.tx || here.ty !== tile.ty || !this.blocked(post.x, post.z, post.y, 0.25)) return true;
        if (post.person) post.person.gone = true;
        return false;
      });
    }
    const key = `${tile.layer}/${tileId(tile.tx, tile.ty)}`;
    const o = tileOrigin(tile.tx, tile.ty);
    const posts: Post[] = [];
    const data = (tile.data ?? {}) as { seats?: number[]; standing?: number[]; signals?: SignalRow[]; stops?: [number, number, number, number, string][] };

    const sit = (x: number, seat: number, z: number, yaw: number, share: number, diner: boolean): void => {
      const seed = seedOf(`${x.toFixed(1)},${z.toFixed(1)}`);
      const random = randomFrom(seed);
      if (random() > share) return;
      const left = diner ? pick(random, ['table', 'table', 'talk', 'strap'] as const) : 'strap';
      const { mix: usual, eaters } = placeAt(x, z);
      const right = pick(random, diner && eaters ? ['eat', 'eat', 'eat', 'table', 'talk', 'phone'] as const : diner ? ['table', 'table', 'talk', 'phone'] as const : ['phone', 'table', 'talk'] as const);
      const mix = diner ? eaters ?? { evening: 60, tourist: 25, office: 15 } : usual;
      posts.push({ x, y: seat, z, yaw, mix, legs: 'sit', left, right, piece: right === 'phone' ? 'phone' : undefined, seed, person: null });
    };
    const s = data.seats ?? [];
    for (let i = 0; i + 3 < s.length; i += 4) sit(s[i]! + o.x, s[i + 1]!, s[i + 2]! + o.z, s[i + 3]!, 0.5, true);

    // At market stalls: x, y, z, yaw, and 1 for the seller, who stands inside what stops the bike.
    const at = data.standing ?? [];
    for (let i = 0; i + 4 < at.length; i += 5) {
      const [x, y, z] = [at[i]! + o.x, at[i + 1]!, at[i + 2]! + o.z];
      const seed = seedOf(`${x.toFixed(1)}/${z.toFixed(1)}`);
      const random = randomFrom(seed);
      const sells = at[i + 4] === 1;
      const { eaters } = placeAt(x, z);
      if (random() > (sells ? 0.8 : 0.35)) continue;
      posts.push({
        x, y, z, yaw: at[i + 3]! + (random() - 0.5) * (sells ? 0.8 : 0.4), mix: sells ? { resident: 55, elder: 45 } : eaters ?? { tourist: 66, resident: 22, elder: 12 }, legs: 'walk',
        left: random() < 0.25 ? 'strap' : 'swing', right: random() < (sells ? 0.35 : 0.45) ? 'talk' : 'swing', seed, person: null, ...(sells && { sells: true, left: 'swing', apron: !!eaters }),
      });
    }

    for (const { model, transform: t } of tile.instances ?? []) {
      if (model !== 'bus-shelter' && model !== 'bench') continue;
      for (let i = 0; i < t.length; i += 5) {
        const [x, y, z, yaw] = [t[i]! + o.x, t[i + 1]!, t[i + 2]! + o.z, t[i + 3]!];
        const put = (lx: number, lz: number): [number, number] => [x + lx * Math.cos(yaw) + lz * Math.sin(yaw), z - lx * Math.sin(yaw) + lz * Math.cos(yaw)];
        if (model === 'bench') {
          for (const lx of [-0.42, 0.42]) {
            const [px, pz] = put(lx, 0);
            sit(px, y + 0.46, pz, yaw, 0.3, false);
          }
          continue;
        }
        for (const lx of [-3.6, -2.9, -2.1, -0.9, -0.2, 0.6, 1.1]) {
          const [px, pz] = put(lx, 0.27);
          sit(px, y + 0.47, pz, yaw, 0.35, false);
        }
        for (const lx of [-3.2, -1.4, 1.9, 3]) {
          const random = randomFrom(seedOf(`${x},${lx},${z}`));
          if (random() > 0.45) continue;
          const [px, pz] = put(lx, -0.75 - random() * 0.3);
          const phone = random() < 0.55;
          posts.push({
            x: px, y, z: pz, yaw: yaw + (random() - 0.35) * 0.9, mix: placeAt(px, pz).mix, legs: 'walk', right: phone ? 'phone' : 'swing',
            piece: phone ? 'phone' : undefined, seed: seedOf(`${px}/${pz}`), person: null,
          });
        }
      }
    }
    if (posts.length) this.posts.set(key, posts);

    const walk = (data.signals ?? []).filter((r) => r[4] === 'walk').map((r): SignalRow => [r[0] + o.x, r[1], r[2] + o.z, r[3], r[4], r[5], r[6]]);
    if (walk.length) {
      this.signals.set(key, walk);
      for (const p of this.network.paths) if (p.kind === 'crossing') delete p.signal;
    }
  }

  removeTile(layer: string, tx: number, ty: number): void {
    if (layer === 'ground') this.network.remove(tx, ty);
    this.sports.removeTile(layer, tx, ty);
    const key = `${layer}/${tileId(tx, ty)}`;
    for (const post of this.posts.get(key) ?? []) if (post.person) post.person.gone = true;
    this.posts.delete(key);
    this.signals.delete(key);
  }

  /** The rider has jumped somewhere else. */
  clear(): void {
    this.sports.clear();
    for (const p of this.list) this.forget(p);
    this.list.length = 0;
    for (const p of this.network.paths) p.filled = false;
    this.sincePlan = Infinity;
  }

  /** Ground someone could stand on, or null. */
  private footing(x: number, z: number, y: number): GroundHit | null {
    const g = this.world.groundAt(x, z, y);
    return g && g.surface.rideable && Math.abs(g.height - y) < 1.2 ? g : null;
  }

  /** Whether something solid is within `room` metres. `still` leaves out thin posts, which people walk round. */
  private blocked(x: number, z: number, y: number, room: number, posts = true, near: readonly Blocker[] = this.world.blockersNear(x, z, room)): boolean {
    for (const b of near) {
      if (b.bottom > y + 1.6 || b.top < y + 0.25) continue;
      if (b.kind === 'circle') {
        if (posts && Math.hypot(b.x - x, b.z - z) < b.radius + room) return true;
      } else if (b.kind === 'wall') {
        if (toSegment(x, z, b.ax, b.az, b.bx, b.bz).d < room) return true;
      } else if (inRing(b.points, x, z, room)) return true;
    }
    return false;
  }

  /** Looks at the paths that have come near, some metres of them in each frame. */
  private lookAhead(metres: number): void {
    while (metres > 0 && this.unknown.length) {
      const path = this.unknown.pop()!;
      if (!path.clear) this.survey(path);
      metres -= path.length + 3;
    }
  }

  /** Finds out where on a path people can walk. False while the map there is still loading. */
  private survey(path: Path): boolean {
    path.clear ??= roomOn(path, this.world, (x, z, y, room, near) => this.blocked(x, z, y, room, false, near));
    return path.clear !== null;
  }

  // --- Who is out ----------------------------------------------------------

  private person(role: Role, random: Random, x: number, y: number, z: number, yaw: number): Person {
    const look = dress(role, random);
    return {
      look, role, pose: poseBits(look.legs, look.left, look.right, look.pattern), x, y, z, yaw, groundY: y,
      phase: random() * TAU, stride: 0, lean: look.stoop, headTurn: 0, headTilt: 0, sunlit: 1, sun: 1,
      path: null, post: null, sport: null, way: 1, at: 0, lane: 0.15 + random() * 0.75, speed: look.pace, with: null, beside: 0, behind: 0, friend: null, steps: 0.92 + random() * 0.16,
      waiting: false, alarm: 0, sideX: 0, sideZ: 0, nudgeX: 0, nudgeZ: 0, turnToCheck: Math.floor(random() * 60), gone: false, soundX: NaN, soundZ: NaN, held: 0, baffled: 0, rest: 0,
    };
  }

  /** Puts someone on a path, sometimes with company. */
  private walkOut(path: Path, random: Random): void {
    const { clear } = path;
    if (!clear || clear.to - clear.from < 1) return;
    let role: Role = path.kind === 'cyclepath' && random() < 0.4 ? (random() < 0.2 ? 'courier' : 'cyclist') : weigh(random, path.mix);
    if (role === 'jogger' && path.length < 12 && path.busy > 0.08) role = 'resident';
    const at = clear.from + random() * (clear.to - clear.from);
    let way: 1 | -1 = random() < 0.5 ? 1 : -1;
    // Few are on their way to where a path just stops.
    if ((way > 0 ? path.to : path.from).paths.length < 2 && random() < 0.8) way = way > 0 ? -1 : 1;
    const { x, y, z, dx, dz } = pointOn(path, at, this.spot);
    const lead = this.person(role, random, x, y, z, yawTo(dx * way, dz * way));
    Object.assign(lead, { path, at, way });
    const right = keepWithin(clear, path, at, lead.lane * path.half * way);
    lead.x += dz * right;
    lead.z -= dx * right;
    this.list.push(lead);

    if (lead.look.legs === 'cycle') return;
    const company = random();
    const chance = role === 'jogger' ? 0.15 : role === 'elder' ? 0.3 : 0.38;
    if (company > chance) return;
    const others: Role[] = company < chance * 0.25 && role !== 'office' && role !== 'jogger' ? [role, 'child'] : company < chance * 0.4 ? [role, role] : [role];
    others.forEach((r, i) => {
      const p = this.person(r, random, lead.x, y, lead.z, lead.yaw);
      p.with = p.friend = lead;
      lead.friend ??= p;
      // Out of step with the leader and with each other.
      p.phase = lead.phase + 1.9 + i * 1.7 + random() * 0.6;
      p.steps = lead.steps + (i % 2 ? 0.07 : -0.08);
      p.beside = i === 0 ? 0.68 : -0.62;
      p.behind = random() * 0.25;
      p.look.pace = lead.look.pace;
      const [px, pz] = [lead.x + Math.cos(lead.yaw) * p.beside, lead.z - Math.sin(lead.yaw) * p.beside];
      if (this.footing(px, pz, y + 0.3) && !parted(this.world.blockersNear(lead.x, lead.z, 1), y, lead.x, lead.z, px, pz)) [p.x, p.z] = [px, pz];
      this.list.push(p);
    });
  }

  private takePost(post: Post): void {
    // Whether anyone is here was decided with the same seed, so who it is needs another.
    const random = randomFrom(post.seed ^ 0x2f6e2b1);
    let p = this.person(weigh(random, post.mix), random, post.x, post.y, post.z, post.yaw);
    // High stools are at bars, with beer on the tables, so nobody in a headscarf is put there.
    const floor = this.world.groundAt(post.x, post.z, post.y)?.height ?? post.y;
    const bar = post.legs === 'sit' && post.y - floor > 0.6;
    for (let i = 0; bar && (p.look.mask >>> PIECES.headscarf) & 1 && i < 20; i++) {
      p = this.person(weigh(random, post.mix), random, post.x, post.y, post.z, post.yaw);
    }
    const { look } = p;
    if (look.legs !== 'walk') Object.assign(look, dress('resident', random));
    look.mask = withPiece(withPiece(withPiece(look.mask, 'umbrella', false), 'phone', false), 'shopping', post.legs !== 'sit' && !post.sells && look.left === 'swing' && random() < 0.1);
    if (post.legs === 'sit' || post.sells) look.mask = withPiece(withPiece(look.mask, 'backpack', false), 'tote', false);
    if (post.apron) this.cook(look, random);
    if (post.piece) look.mask = withPiece(look.mask, post.piece);
    [look.legs, look.left, look.right] = [post.legs, post.left ?? 'swing', post.right ?? 'swing'];
    if (post.legs === 'walk') this.stand(p, random);
    if (post.legs === 'sit') p.y = p.groundY = post.y + 0.045 - 0.9 * look.scale;
    p.lean = post.legs === 'sit' ? 0.04 + random() * 0.14 : look.stoop;
    p.pose = poseBits(look.legs, look.left, look.right, look.pattern);
    p.speed = 0;
    p.post = post;
    post.person = p;
    this.list.push(p);
  }

  private cook(look: Look, random: Random): void {
    look.accent = pick(random, [0x2b3a55, 0x7a2430, 0x2f5a45, 0x26272b, 0xe9e6dc]);
    look.pattern = 'apron';
    const bare = !(['headscarf', 'turban', 'sunHat', 'cap'] as Piece[]).some((piece) => (look.mask >>> PIECES[piece]) & 1);
    if (bare && random() < 0.6) look.mask = withPiece(look.mask, 'cap');
    for (const piece of ['drape', 'lanyard'] as Piece[]) look.mask = withPiece(look.mask, piece, false);
  }

  /** Hands that would only hang down find something to do. */
  private stand({ look }: Person, random: Random): void {
    const holds = ['tote', 'shopping', 'phone', 'umbrella'].some((piece) => (look.mask >>> PIECES[piece as Piece]) & 1);
    const way = random();
    if (look.left === 'swing' && look.right === 'swing' && !holds) {
      const both = way < 0.2 ? 'pocket' : way < 0.42 ? 'clasp' : way < 0.6 ? 'fold' : null;
      // Skirts and leggings have no pockets.
      const pockets = ['trousers', 'shorts'].some((piece) => (look.mask >>> PIECES[piece as Piece]) & 1);
      if (both && (both !== 'pocket' || pockets)) look.left = look.right = both;
      else if (way < 0.78) look.right = 'hip';
    } else if (look.left === 'swing' && !holds && way < 0.3) look.left = 'hip';
  }

  /** People taking pictures of each other in front of the sights. */
  private gatherAt(rx: number, rz: number): void {
    for (const spot of this.photos) {
      if (spot.done || Math.hypot(spot.x - rx, spot.z - rz) > APPEAR || this.world.status(spot.x, spot.z) !== 'ready') continue;
      spot.done = true;
      const random = randomFrom(seedOf(`${spot.x},${spot.z}`));
      let left: number = spot.groups;
      for (let tries = 0; tries < 160 && left > 0; tries++) {
        const a = random() * TAU;
        const r = spot.from + Math.sqrt(random()) * (spot.to - spot.from);
        const [x, z] = [spot.x + Math.cos(a) * r, spot.z + Math.sin(a) * r];
        const [ax, az] = [(x - spot.x) / r, (z - spot.z) / r];
        const [cx, cz] = [x + ax * 2.6, z + az * 2.6];
        const g = this.standing(x, z);
        const h = this.standing(cx, cz);
        if (g === null || h === null || this.placed.some((p) => Math.hypot(p.x - x, p.z - z) < 3)) continue;
        left--;
        const mix = { tourist: 1 };
        const post = (px: number, pz: number, y: number, yaw: number, more: Partial<Post>): void => {
          this.placed.push({ x: px, y, z: pz, yaw, mix, legs: 'walk', seed: Math.floor(random() * 4e9), person: null, ...more });
        };
        // The photographer faces the sight, and the others stand with their backs to it.
        post(cx, cz, h, yawTo(-ax, -az), { left: 'photo', right: 'photo', piece: 'phone' });
        const count = 1 + Math.floor(random() * 2.6);
        for (let i = 0; i < count; i++) {
          const o = (i - (count - 1) / 2) * 0.6;
          post(x - az * o, z + ax * o, g, yawTo(ax, az), { right: random() < 0.5 ? 'wave' : 'swing' });
        }
      }
      this.lookersOn(spot, random);
    }
  }

  /** Fills the squares near by for the time of day. */
  private fillSquares(rx: number, rz: number): void {
    for (const site of this.squares) {
      const { area } = site.square;
      if (site.done || !area.some(([x, z]) => Math.hypot(x - rx, z - rz) < APPEAR) || area.some(([x, z]) => this.world.status(x, z) !== 'ready')) continue;
      site.done = true;
      this.gatherOn(site.square);
      this.watchFrom(site.square);
    }
  }

  /** Puts a group on a square if there is room for all of them. */
  private group(people: Pick<Post, 'x' | 'z' | 'yaw' | 'left' | 'right' | 'piece'>[], mix: Mix, random: Random): boolean {
    const posts: Post[] = [];
    for (const p of people) {
      const y = this.standing(p.x, p.z);
      if (y === null || this.placed.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < 0.9)) return false;
      for (const path of this.network.paths) if (isOn(path, p.x, p.z, 0.3)) return false;
      posts.push({ ...p, y, mix, legs: 'walk', seed: Math.floor(random() * 4e9), person: null, square: true });
    }
    // Children are out with someone.
    posts[0]!.mix = { ...mix, child: 0 };
    this.placed.push(...posts);
    return true;
  }

  /** Friends talking, families taking pictures of each other, and people waiting or on the phone. */
  private gatherOn({ area, edge, groups, mix }: Square): void {
    const when = this.evening ? 'evening' : 'day';
    const random = randomFrom(seedOf(`${area[0]!.join()} ${when}`));
    const [xs, zs] = [area.map((p) => p[0]), area.map((p) => p[1])];
    const [x0, z0] = [Math.min(...xs), Math.min(...zs)];
    const [w, d] = [Math.max(...xs) - x0, Math.max(...zs) - z0];
    const ring = new Float32Array(area.flat());
    let left = groups[when];
    for (let tries = 0; tries < groups[when] * 40 && left > 0; tries++) {
      const [x, z] = [x0 + random() * w, z0 + random() * d];
      if (!inRing(ring, x, z, 0)) continue;
      const [vx, vz] = edge.reduce((a, b) => (Math.hypot(b[0] - x, b[1] - z) < Math.hypot(a[0] - x, a[1] - z) ? b : a));
      const turn = Math.atan2(vz - z, vx - x) + (random() - 0.5);
      const [ax, az] = [Math.cos(turn), Math.sin(turn)];
      const kind = random();
      const people: Parameters<People['group']>[0] = [];
      if (kind < 0.5) {
        const count = 2 + Math.floor(random() * 2.8);
        const r = 0.42 + count * 0.05;
        for (let i = 0; i < count; i++) {
          const a = turn + ((i + random() * 0.25) / count) * TAU;
          people.push({ x: x + Math.cos(a) * r, z: z + Math.sin(a) * r, yaw: yawTo(-Math.cos(a), -Math.sin(a)), left: random() < 0.3 ? 'talk' : 'swing', right: random() < 0.45 ? 'talk' : 'swing' });
        }
      } else if (kind < 0.72) {
        // The view is behind those in the picture.
        people.push({ x: x - ax * 2.6, z: z - az * 2.6, yaw: yawTo(ax, az), left: 'photo', right: 'photo', piece: 'phone' });
        const count = 1 + Math.floor(random() * 2.8);
        for (let i = 0; i < count; i++) {
          const o = (i - (count - 1) / 2) * 0.6;
          people.push({ x: x - az * o, z: z + ax * o, yaw: yawTo(-ax, -az), right: random() < 0.4 ? 'wave' : 'swing' });
        }
      } else {
        const count = 1 + Math.floor(random() * 1.8);
        for (let i = 0; i < count; i++) {
          const phone = random() < 0.4;
          people.push({ x: x - az * i * 0.65, z: z + ax * i * 0.65, yaw: yawTo(ax, az) + (random() - 0.5) * 0.6, right: phone ? 'phone' : 'swing', left: random() < 0.3 ? 'strap' : 'swing', piece: phone ? 'phone' : undefined });
        }
      }
      if (this.group(people, mix[when], random)) left--;
    }
  }

  /** People along the edge of a square, looking out over the water. In the evening they stand two and three deep. */
  private watchFrom({ edge, watching, mix }: Square): void {
    const when = this.evening ? 'evening' : 'day';
    const random = randomFrom(seedOf(`${edge[0]!.join()} ${when}`));
    let left = watching[when];
    for (let tries = 0; tries < watching[when] * 12 && left > 0; tries++) {
      const i = Math.floor(random() * (edge.length - 1));
      const [[ax, az], [bx, bz]] = [edge[i]!, edge[i + 1]!];
      const t = random();
      const l = Math.hypot(bx - ax, bz - az);
      const [dx, dz] = [(bx - ax) / l, (bz - az) / l];
      const [ox, oz] = [-dz, dx];
      // Out from the square until the railing, then back a step or a few.
      let [x, z] = [ax + (bx - ax) * t - ox * 4, az + (bz - az) * t - oz * 4];
      let steps = 0;
      while (steps < 40 && this.standing(x, z) !== null) [x, z, steps] = [x + ox * 0.2, z + oz * 0.2, steps + 1];
      if (steps === 0 || steps === 40) continue;
      const back = 0.25 + (this.evening ? Math.floor(random() * 3) * 1.05 : 0) + random() * 0.2;
      const count = 1 + Math.floor(random() * 2.9);
      const people: Parameters<People['group']>[0] = [];
      for (let k = 0; k < count; k++) {
        const o = (k - (count - 1) / 2) * 0.62;
        const doing = random();
        people.push({
          x: x - ox * back + dx * o, z: z - oz * back + dz * o, yaw: yawTo(ox, oz) + (random() - 0.5) * 0.5,
          ...(doing < 0.3 ? { left: 'photo', right: 'photo', piece: 'phone' } : doing < 0.45 ? { left: 'strap' } : doing < 0.65 ? { right: 'talk' } : {}),
        });
      }
      if (this.group(people, mix[when], random)) left--;
    }
  }

  /** Other people come out in the evening. Called while the picture is dark. */
  setEvening(evening: boolean): void {
    if (evening === this.evening) return;
    this.evening = evening;
    for (const post of this.placed) if (post.square && post.person) post.person.gone = true;
    this.placed = this.placed.filter((post) => !post.square);
    for (const site of this.squares) site.done = false;
    this.sincePlan = Infinity;
  }

  /** People alone or in twos and threes who stand and look at a famous sight. They leave the paths open. */
  private lookersOn(spot: { x: number; z: number; from: number; to: number; crowd: number; front: number }, random: Random): void {
    let left = spot.crowd;
    for (let tries = 0; tries < spot.crowd * 14 && left > 0; tries++) {
      // Half of them want to see its face.
      const before = random() < 0.5;
      const a = before ? spot.front + (random() - 0.5) * 2.8 : random() * TAU;
      const r = spot.from * 0.6 + random() ** (before ? 0.7 : 1.3) * (spot.to - spot.from * 0.6);
      const [ax, az] = [Math.cos(a), Math.sin(a)];
      const together = Math.min(left, 1 + Math.floor(random() * 2.7));
      for (let i = 0; i < together; i++) {
        const o = (i - (together - 1) / 2) * 0.62;
        const back = r + random() * 0.25;
        const [x, z] = [spot.x + ax * back - az * o, spot.z + az * back + ax * o];
        // Around a sight, people stand on the grass too.
        const g = this.standing(x, z, true);
        if (g === null || this.placed.some((p) => Math.hypot(p.x - x, p.z - z) < (i > 0 ? 0.5 : 0.95))) break;
        if ([...this.network.paths].some((p) => isOn(p, x, z, 0.35))) break;
        left--;
        const doing = random();
        this.placed.push({
          x, y: g, z, yaw: yawTo(-ax, -az) + (random() - 0.5) * 0.5, mix: { tourist: 78, resident: 12, evening: 6, elder: 4 }, legs: 'walk',
          seed: Math.floor(random() * 4e9), person: null,
          ...(doing < 0.42 ? { left: 'photo', right: 'photo', piece: 'phone' } : doing < 0.55 ? { right: 'phone', piece: 'phone' } : doing < 0.72 ? { left: 'strap' } : doing < 0.82 ? { right: 'talk' } : {}),
        });
      }
    }
  }

  /** Height of paving, or of a lawn if `grass`, with nothing on it. Null anywhere else. */
  private standing(x: number, z: number, grass = false): number | null {
    const g = this.world.groundAt(x, z, 3.5);
    const paved = g && (['footpath', 'plaza', 'boardwalk'].includes(g.surface.name) || (grass && g.surface.name === 'grass'));
    return paved && !this.blocked(x, z, g.height, 0.5) ? g.height : null;
  }

  /** Friends and colleagues who have stopped to talk at the side of a wide path. */
  private chatters(path: Path, random: Random): void {
    if (path.busy < 0.06 || path.half < 1 || path.length < 14 || path.kind === 'cyclepath' || path.kind === 'crossing' || path.kind === 'lane' || !path.clear) return;
    if (random() > Math.min(0.7, path.length * path.busy * 0.12)) return;
    const s = path.clear.from + (0.2 + random() * 0.6) * (path.clear.to - path.clear.from);
    const { x, y, z, dx, dz } = pointOn(path, s, this.spot);
    const side = (random() < 0.5 ? -1 : 1) * (path.half + 0.1);
    const [cx, cz] = [x + dz * side, z - dx * side];
    const g = this.footing(cx, cz, y + 0.2);
    if (!g || g.surface.name === 'road' || this.blocked(cx, cz, g.height, 0.8)) return;
    const count = 2 + Math.floor(random() * 2.3);
    const turn = random() * TAU;
    for (let i = 0; i < count; i++) {
      const a = turn + (i / count) * TAU;
      const [px, pz] = [cx + Math.cos(a) * 0.52, cz + Math.sin(a) * 0.52];
      this.placed.push({
        x: px, y: g.height, z: pz, yaw: yawTo(cx - px, cz - pz), mix: path.mix, legs: 'walk', seed: Math.floor(random() * 4e9), person: null,
        left: random() < 0.35 ? 'talk' : random() < 0.4 ? 'strap' : 'swing', right: random() < 0.5 ? 'talk' : 'swing',
      });
    }
  }

  /** Friends looking in at shop windows, and colleagues talking outside their office. */
  private outsideShops(path: Path, random: Random): void {
    if (path.shops === 0 || path.kind === 'crossing' || !path.clear) return;
    const every = 3;
    for (let s = path.clear.from + random() * every; s < path.clear.to; s += every) {
      for (const side of [-1, 1]) {
        if (random() > path.shops * every) continue;
        const { x, y, z, dx, dz } = pointOn(path, s, this.spot);
        const [ox, oz] = [dz * side, -dx * side];
        // Outwards until there is a wall, then back a step.
        let wall = 0.6;
        const reach = path.kind === 'plaza' ? 13 : 6;
        while (wall < reach && !this.blocked(x + ox * wall, z + oz * wall, y, 0.1, false)) wall += 0.2;
        const out = wall - 0.75;
        if (wall >= reach || out < 0.1) continue;
        // In a narrow lane, a circle of friends would stand in everyone's way.
        const talking = path.kind !== 'lane' && random() < (path.mix.office ?? 0) / 100 + 0.2;
        const count = talking ? 2 + Math.floor(random() * 1.6) : 1 + Math.floor(random() * 2.4);
        const [cx, cz] = [x + ox * (talking ? out - 0.35 : out), z + oz * (talking ? out - 0.35 : out)];
        const turn = random() * TAU;
        for (let i = 0; i < count; i++) {
          const a = turn + (i / count) * TAU;
          const along = (i - (count - 1) / 2) * 0.62;
          const [px, pz] = talking ? [cx + Math.cos(a) * 0.48, cz + Math.sin(a) * 0.48] : [cx + dx * along, cz + dz * along];
          const g = this.footing(px, pz, y + 0.2);
          if (!g || (g.surface.name === 'road' && path.kind !== 'lane') || this.blocked(px, pz, g.height, 0.3) || this.placed.some((o) => Math.hypot(o.x - px, o.z - pz) < 0.45)) continue;
          const doing = random();
          this.placed.push({
            x: px, y: g.height, z: pz, yaw: talking ? yawTo(cx - px, cz - pz) : yawTo(ox, oz) + (random() - 0.5) * 0.7, mix: path.mix, legs: 'walk', seed: Math.floor(random() * 4e9), person: null,
            ...(talking ? { left: doing < 0.4 ? 'talk' : 'swing', right: doing > 0.3 ? 'talk' : 'swing' } : doing < 0.15 ? { left: 'photo', right: 'photo', piece: 'phone' } : doing < 0.4 ? { left: 'strap' } : doing < 0.55 ? { right: 'phone', piece: 'phone' } : {}),
          });
        }
      }
    }
  }

  private plan(rx: number, rz: number): void {
    this.gatherAt(rx, rz);
    this.fillSquares(rx, rz);
    this.list.push(...this.sports.plan(rx, rz, this.share));
    const near: Path[] = [];
    let wanted = 0;
    this.unknown.length = 0;
    for (const p of this.network.paths) {
      const d = distanceTo(p, rx, rz);
      if (d > GO) p.filled = false;
      if (d > APPEAR) continue;
      if (!p.clear) {
        this.unknown.push(p);
        continue;
      }
      near.push(p);
      wanted += this.wanted(p);
    }
    const thin = Math.min(1, MOST_WALKING / Math.max(1, wanted)) * this.share;
    for (const p of near) {
      if (p.filled) continue;
      p.filled = true;
      const random = randomFrom(p.seed);
      const n = this.wanted(p) * thin;
      for (let i = Math.floor(n + random()); i > 0 && this.list.length < MOST; i--) this.walkOut(p, random);
      if (!this.placed.some((post) => post.seed === p.seed)) {
        const before = this.placed.length;
        this.chatters(p, random);
        this.outsideShops(p, random);
        if (this.placed.length > before) this.placed[before]!.seed = p.seed;
      }
    }
    // People wander off, so now and then someone new sets out in the distance.
    const walking = this.list.reduce((n, p) => n + (p.path && !p.with ? 1 : 0), 0);
    if (near.length && walking < wanted * thin * 0.9) {
      const path = pick(this.random, near);
      if (distanceTo(path, rx, rz) > 80 && this.random() < this.wanted(path)) this.walkOut(path, this.random);
    }
    const free: { post: Post; d: number }[] = [];
    let seated = 0;
    for (const posts of [this.placed, ...this.posts.values()]) {
      for (const post of posts) {
        const sits = post.legs === 'sit';
        const d = Math.hypot(post.x - rx, post.z - rz);
        // Far down a long terrace, seats empty again to make room for those near by.
        if (sits && post.person && d > SEATED_WITHIN + 15) post.person.gone = true;
        else if (sits && post.person) seated++;
        else if (!post.person && this.isOut(post) && d < (sits ? SEATED_WITHIN : 130)) free.push({ post, d });
      }
    }
    free.sort((a, b) => a.d - b.d);
    for (const { post } of free) {
      if (this.list.length >= MOST) break;
      if (post.legs === 'sit' && ++seated > MOST_SEATED) continue;
      this.takePost(post);
    }
  }

  /** Thins the crowd for slower computers. Those near the rider stay, so that nobody vanishes in plain view. */
  thin(share: number, rx: number, rz: number): void {
    if (share === this.share) return;
    this.share = share;
    for (const p of this.list) {
      if (!p.with && !p.sport && Math.hypot(p.x - rx, p.z - rz) > 45 && (p.post ? !this.isOut(p.post) : this.random() > share)) p.gone = true;
    }
    this.sincePlan = Infinity;
  }

  private isOut(post: Post): boolean {
    return (post.seed % 1000) / 1000 < this.share;
  }

  /** How many should be walking on a path. */
  private wanted(p: Path): number {
    if (!p.clear || p.clear.to <= p.clear.from) return 0;
    const wide = clamp(0.55 + p.half * 0.35, 0.6, 1.8);
    return (p.clear.to - p.clear.from) * p.busy * wide * (p.kind === 'crossing' ? 0.25 : p.kind === 'steps' ? 0.4 : 0.62);
  }

  private forget(p: Person): void {
    p.gone = true;
    if (p.post) p.post.person = null;
  }

  // --- What they do -----------------------------------------------------------

  /** Footballs in play. */
  balls(): Iterable<Ball> {
    return this.sports.balls();
  }

  /** `clock` is the time the traffic signals go by. */
  update(dt: number, rider: Readonly<Rider>, clock: number): void {
    const { x: rx, z: rz } = rider.position;
    this.rider = rider;
    this.frame++;
    this.time += dt;
    this.sincePlan += dt;
    if (this.sincePlan > PLAN_EVERY) {
      this.sincePlan = 0;
      this.plan(rx, rz);
    }
    // The bike counts its rings. Older bikes don't.
    const rings = rider.bell;
    if (rings !== this.bell) this.alert = 3;
    this.bell = rings;
    this.alert = Math.max(0, this.alert - dt);

    this.lookAhead(this.list.length ? 40 : 1500);
    const near = this.list.filter((p) => Math.hypot(p.x - rx, p.z - rz) < NEAR);
    this.keepApart(near);
    this.sports.update(dt, rider);
    for (const p of this.list) this.step(p, dt, rider, clock);

    let kept = 0;
    for (const p of this.list) {
      if (p.friend?.gone) p.friend = null;
      if (p.gone || p.with?.gone || (!p.sport && Math.hypot(p.x - rx, p.z - rz) > GO)) this.forget(p);
      else this.list[kept++] = p;
    }
    this.list.length = kept;
  }

  /** People give each other a little room. */
  private keepApart(near: readonly Person[]): void {
    for (const p of near) p.nudgeX = p.nudgeZ = 0;
    for (let i = 0; i < near.length; i++) {
      const a = near[i]!;
      for (let j = i + 1; j < near.length; j++) {
        const b = near[j]!;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const d2 = dx * dx + dz * dz;
        if (d2 > 0.8 || a.with === b || b.with === a || (a.with && a.with === b.with)) continue;
        const d = Math.sqrt(d2) || 0.01;
        const push = (0.9 - d) * 1.6;
        if (!a.post) [a.nudgeX, a.nudgeZ] = [a.nudgeX - (dx / d) * push, a.nudgeZ - (dz / d) * push];
        if (!b.post) [b.nudgeX, b.nudgeZ] = [b.nudgeX + (dx / d) * push, b.nudgeZ + (dz / d) * push];
      }
    }
  }

  private step(p: Person, dt: number, rider: Readonly<Rider>, clock: number): void {
    const away = Math.hypot(p.x - rider.position.x, p.z - rider.position.z);
    const mayCheck = (every: number): boolean => (this.frame + p.turnToCheck) % every === 0;
    if (mayCheck(60)) p.sun = inShade(this.world, p.x, p.groundY + 1, p.z) ? 0 : 1;
    p.sunlit += (p.sun - p.sunlit) * Math.min(1, dt * 2);

    const { look } = p;
    if (look.legs === 'swim') return;
    if (look.legs === 'sit') {
      p.phase = (p.phase + dt * 1.4) % (TAU * 10);
      this.lookAtBike(p, rider, away, dt, away < 9);
      return;
    }

    let vx = 0;
    let vz = 0;
    if (p.with) {
      const l = p.with;
      const { path } = l;
      const narrow = path !== null && (path.half < 1 || (path.clear !== null && keepWithin(path.clear, path, l.at, path.half) - keepWithin(path.clear, path, l.at, -path.half) < 1.8));
      const side = narrow ? p.beside * 0.3 : p.beside;
      const back = narrow ? 0.9 + Math.abs(p.beside) * (p.beside < 0 ? 1.2 : 0) : p.behind;
      let tx = l.x + Math.cos(l.yaw) * side + Math.sin(l.yaw) * back;
      let tz = l.z - Math.sin(l.yaw) * side + Math.cos(l.yaw) * back;
      // With a wall between them, round it along the path.
      if (p.held > 0.5 && path) ({ x: tx, z: tz } = this.besideMe(p, path, l.at));
      const [ex, ez] = [tx - p.x, tz - p.z];
      const e = Math.hypot(ex, ez);
      const v = Math.min(e * 1.6, look.pace * 1.5);
      if (l.speed > 0.1) [vx, vz] = [-Math.sin(l.yaw) * l.speed * 0.85, -Math.cos(l.yaw) * l.speed * 0.85];
      if (e > 0.08) [vx, vz] = [vx + (ex / e) * v, vz + (ez / e) * v];
      if (p.held > 12) this.goAlone(p, away);
    } else if (p.path) [vx, vz] = this.follow(p, dt, clock, away);
    else if (p.sport) [vx, vz] = this.sports.steer(p, dt);
    else if (p.post) {
      // Back to where they were standing.
      const [ex, ez] = [p.post.x - p.x, p.post.z - p.z];
      const e = Math.hypot(ex, ez);
      if (e > 0.12 && p.alarm < 0.5) [vx, vz] = [(ex / e) * Math.min(1, e * 2), (ez / e) * Math.min(1, e * 2)];
    }

    // Thin posts and walls that stick out: lean away from them.
    if (away < NEAR && !p.post && mayCheck(6)) this.roundPosts(p, vx, vz);
    vx += p.nudgeX;
    vz += p.nudgeZ;
    const [ax, az] = this.makeWay(p, rider, away, dt);
    const dodging = Math.hypot(ax, az) > 0.05;
    let nx = p.x + (vx + ax) * dt;
    let nz = p.z + (vz + az) * dt;
    if (dodging || (away < NEAR && (p.nudgeX !== 0 || p.nudgeZ !== 0))) {
      if (!this.footing(nx, nz, p.groundY + 0.2) || this.blocked(nx, nz, p.groundY, 0.2)) {
        // Something is in the way, so try the other side of the bike.
        [p.sideX, p.sideZ] = [-p.sideX, -p.sideZ];
        [nx, nz] = [p.x + vx * dt, p.z + vz * dt];
        if (this.blocked(nx, nz, p.groundY, 0.12) && !this.blocked(p.x, p.z, p.groundY, 0.12)) [nx, nz] = [p.x, p.z];
      }
    }
    // Those far away are looked at less often, until something is in their way.
    const close = away < 20 || p.held > 0;
    if (close || mayCheck(4)) [nx, nz] = this.keepSound(p, nx, nz, close ? dt : dt * 4);
    const [mx, mz] = [(nx - p.x) / Math.max(dt, 1e-4), (nz - p.z) / Math.max(dt, 1e-4)];
    p.x = nx;
    p.z = nz;
    const moving = Math.hypot(mx, mz);
    p.speed += (moving - p.speed) * Math.min(1, dt * 8);

    if (away < 25 || mayCheck(12)) {
      const g = this.world.groundAt(p.x, p.z, p.groundY + 0.2);
      if (g && Math.abs(g.height - p.groundY) < 3) p.groundY = g.height;
    }
    p.y += (p.groundY - p.y) * Math.min(1, dt * 14);

    // Someone stepping aside keeps facing the way they were going, more or less.
    const ahead = p.post && !dodging && p.speed < 0.3 ? p.post.yaw
      : p.with && p.speed < 0.4 ? p.with.yaw : moving > 0.15 ? yawTo(dodging ? vx * 1.5 + ax * 0.5 : mx, dodging ? vz * 1.5 + az * 0.5 : mz) : p.yaw;
    p.yaw = lerpAngle(p.yaw, ahead, Math.min(1, dt * (look.legs === 'cycle' ? 5 : 7)));

    this.stride(p, dt);
    this.lookAtBike(p, rider, away, dt, p.alarm > 0);
  }

  /** Nobody steps into water, off an edge or through a wall, whatever pushes them. */
  private keepSound(p: Person, x: number, z: number, dt: number): [number, number] {
    if (Number.isNaN(p.soundX)) [p.soundX, p.soundZ] = [p.x, p.z];
    const sound = (tx: number, tz: number): boolean => {
      const [sx, sz] = [p.soundX, p.soundZ];
      return this.footing(tx, tz, p.groundY + 0.3) !== null
        && !parted(this.world.blockersNear((sx + tx) / 2, (sz + tz) / 2, Math.hypot(tx - sx, tz - sz) / 2 + 0.05), p.groundY, sx, sz, tx, tz);
    };
    let [nx, nz] = [x, z];
    // It takes a few good steps to be past something.
    if (sound(nx, nz)) p.held = p.with ? Math.max(0, p.held - dt * 3) : 0;
    else {
      p.held += dt;
      [nx, nz] = [p.soundX, p.soundZ];
      // Those with company go towards them, where there is room. Others feel their way round whatever it is.
      const [ex, ez] = p.with ? [p.with.x - nx, p.with.z - nz] : [x - nx, z - nz];
      const e = Math.hypot(ex, ez) || 1;
      const step = Math.min(e, p.look.pace * dt);
      const hand = (p.turnToCheck % 2 ? 1 : -1) * (p.held % 5 < 2.5 ? 1 : -1);
      for (const turn of p.with ? [0] : p.path ? [0.9 * hand, 1.5 * hand] : []) {
        const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
        const [tx, tz] = [nx + ((ex * cos - ez * sin) / e) * step, nz + ((ex * sin + ez * cos) / e) * step];
        if (!sound(tx, tz)) continue;
        [nx, nz] = [tx, tz];
        break;
      }
      if (p.path && p.held > 5 && p.alarm <= 0) {
        p.held = 0;
        // From where they are, not from where they would have been by now.
        p.at = this.nearestOn(p.path, p.x, p.z);
        p.way = p.way > 0 ? -1 : 1;
        // Neither way leads on.
        if (++p.baffled > 1 && this.unseen(p)) p.gone = true;
      }
    }
    [p.soundX, p.soundZ] = [nx, nz];
    return [nx, nz];
  }

  private stride(p: Person, dt: number): void {
    const { look, speed } = p;
    if (look.legs === 'cycle') p.phase += (speed * dt * TAU) / 5.9;
    else if (look.legs === 'jog' && speed > 1.2) {
      p.phase += (speed * dt * TAU) / (2.5 * look.scale * p.steps);
      p.stride = 1;
    } else {
      const want = speed < 0.08 ? 0 : clamp(0.3 + (speed / 1.3) * 0.7, 0, 1.15);
      p.stride += (want - p.stride) * Math.min(1, dt * 7);
      const still = look.left === 'talk' || look.right === 'talk' || look.right === 'wave';
      p.phase += p.stride > 0.05 ? (speed * dt * TAU) / (1.36 * look.scale * p.steps * Math.max(0.3, p.stride)) : still ? dt * 1.6 : 0;
    }
    // Joggers stand like anyone else when they stop.
    if (look.legs === 'jog') p.pose = poseBits(speed > 1.2 ? 'jog' : 'walk', speed > 1.2 ? 'jog' : 'swing', speed > 1.2 ? 'jog' : 'swing', look.pattern);
    // Whole turns, so that everything in the shader that goes by tenths of a stride carries on smoothly.
    p.phase %= TAU * 10;
  }

  private lookAtBike(p: Person, rider: Readonly<Rider>, away: number, dt: number, look: boolean): void {
    let turn = 0;
    let tilt = p.look.right === 'phone' ? -0.42 : 0;
    if (look && away > 0.3) {
      const d = lerpAngle(0, yawTo(rider.position.x - p.x, rider.position.z - p.z) - p.yaw, 1);
      turn = clamp(d, -1.15, 1.15);
      tilt = 0.02;
    }
    else if (p.friend && !p.friend.gone && p.look.right !== 'phone' && p.look.legs !== 'jog') {
      // Talking: one of them looks over for a few seconds, then the other, and now and then both.
      const beat = Math.sin(this.time * 0.55 + p.turnToCheck);
      if (beat > -0.1) {
        const { friend } = p;
        turn = clamp(lerpAngle(0, yawTo(friend.x - p.x, friend.z - p.z) - p.yaw, 1), -0.95, 0.95) * Math.min(1, (beat + 0.1) * 5);
        tilt = clamp((friend.look.scale - p.look.scale) * 1.1, -0.35, 0.35);
      }
    }
    const ease = Math.min(1, dt * (look ? 6 : 3));
    p.headTurn += (turn - p.headTurn) * ease;
    p.headTilt += (tilt - p.headTilt) * ease;
  }

  /** How far along a path its nearest point is. */
  private nearestOn(path: Path, x: number, z: number): number {
    let [best, at] = [Infinity, 0];
    for (let s = 0; s <= path.length; s += 0.5) {
      const q = pointOn(path, s, this.spot);
      const d = Math.hypot(q.x - x, q.z - z);
      if (d < best) [best, at] = [d, s];
    }
    return at;
  }

  /** Where someone who has lost their company should head: onto the path, then along it to them. */
  private besideMe(p: Person, path: Path, to: number): { x: number; z: number } {
    const at = this.nearestOn(path, p.x, p.z);
    const s = at + clamp(to - at, -1, 1);
    const { x, z, dx, dz } = pointOn(path, s, this.spot);
    const right = path.clear ? keepWithin(path.clear, path, s, 0) : 0;
    return { x: x + dz * right, z: z - dx * right };
  }

  /** Someone who can't get to their company walks on without them. */
  private goAlone(p: Person, away: number): void {
    const lead = p.with!;
    if (away > 40 || this.unseen(p) || !lead.path) {
      p.gone = true;
      return;
    }
    if (lead.friend === p) lead.friend = null;
    Object.assign(p, { with: null, friend: null, path: lead.path, way: lead.way, at: this.nearestOn(lead.path, p.x, p.z), held: 0 });
  }

  /** Whether someone can leave without being missed: a long way off, or well behind the rider. */
  private unseen(p: Person): boolean {
    if (!this.rider) return true;
    const { position, heading } = this.rider;
    const [dx, dz] = [p.x - position.x, p.z - position.z];
    const ahead = dx * Math.sin(heading) - dz * Math.cos(heading);
    return Math.hypot(dx, dz) > 80 || ahead < -15;
  }

  /** Where a path just stops, people have arrived. In plain view they stay a while, then go back. */
  private arrive(p: Person): void {
    if (this.unseen(p)) p.gone = true;
    else if (p.look.legs === 'walk') p.rest = 4 + this.random() * 10;
    p.way = p.way > 0 ? -1 : 1;
  }

  /** Walks towards a point a little further on, which rounds off the corners. */
  private follow(p: Person, dt: number, clock: number, away: number): [number, number] {
    const path = p.path!;
    const rides = p.look.legs === 'cycle';
    const ahead = rides ? 2.4 : 0.9;
    let pace = p.look.pace * (path.kind === 'steps' ? 0.6 : 1);
    if (rides && path.kind !== 'cyclepath') pace = Math.min(pace, 3);
    if (path.kind === 'crossing' && !rides) pace = Math.max(pace, 1.35) * (path.signal && walkLight(path.signal.start, path.signal.street, clock) !== 'walk' ? 1.35 : 1);

    if (p.rest > 0) {
      p.rest -= dt;
      return [0, 0];
    }
    if (p.waiting) {
      if (!this.mayCross(path, p.way, clock)) return [0, 0];
      p.waiting = false;
    }
    const s = clamp(p.at + p.way * ahead, 0, path.length);
    const { x, z, dx, dz } = pointOn(path, s, this.spot);
    const wish = p.lane * path.half * (path.kind === 'crossing' ? 0.8 : 1) * p.way;
    const right = path.clear ? keepWithin(path.clear, path, s, wish) : wish;
    const [ex, ez] = [x + dz * right - p.x, z - dx * right - p.z];
    const e = Math.hypot(ex, ez);
    // Someone pushed off course gets back to the path before going on along it.
    if (e < ahead * 2.4) p.at += p.way * pace * dt;
    const clear = path.clear ?? { from: 0, to: path.length };
    if (p.way > 0 ? p.at >= path.length : p.at <= 0) this.turnInto(p, p.way > 0 ? path.to : path.from, clock);
    else if (p.way > 0 ? p.at > clear.to && clear.to < path.length : p.at < clear.from && clear.from > 0) {
      // The path runs into a building, so they have gone inside. Close by, they turn back instead.
      if (away > 40) p.gone = true;
      this.arrive(p);
      p.at = clamp(p.at, clear.from, Math.max(clear.from, clear.to));
    }
    return e > 0.05 ? [(ex / e) * pace, (ez / e) * pace] : [0, 0];
  }

  private turnInto(p: Person, at: Junction, clock: number): void {
    const old = p.path!;
    const { dx, dz } = pointOn(old, p.way > 0 ? old.length : 0, this.spot);
    const [hx, hz] = [dx * p.way, dz * p.way];
    const rides = p.look.legs === 'cycle';
    let total = 0;
    const options: { path: Path; way: 1 | -1; weight: number }[] = [];
    for (const path of at.paths) {
      if (path === old || !this.survey(path)) continue;
      const way = path.from === at ? 1 : -1;
      const { clear, length } = path;
      if (!clear || (way > 0 ? clear.from > 0.1 : clear.to < length - 0.1) || clear.to - clear.from < Math.min(3, length * 0.9)) continue;
      if (rides && path.kind === 'steps') continue;
      const d = pointOn(path, way > 0 ? 0 : length, this.spot);
      const straight = (d.dx * hx + d.dz * hz) * way;
      const end = way > 0 ? path.to : path.from;
      let weight = Math.exp(straight * 1.6) * (0.5 + path.half * 0.3);
      if (end.paths.length < 2) weight *= 0.08;
      if (straight < -0.7) weight *= 0.1;
      if (path.kind === 'crossing') weight *= 0.7;
      if (rides) weight *= path.kind === 'cyclepath' ? 8 : path.kind === 'crossing' ? 3 : 0.4;
      if (p.role === 'jogger' && path.kind === 'crossing') weight *= 0.3;
      options.push({ path, way, weight });
      total += weight;
    }
    let left = this.random() * total;
    const next = options.find((o) => (left -= o.weight) < 0) ?? options[0];
    if (!next) {
      this.arrive(p);
      p.at = clamp(p.at, 0, old.length);
      return;
    }
    p.path = next.path;
    p.baffled = 0;
    p.way = next.way;
    p.at = next.way > 0 ? 0 : next.path.length;
    p.waiting = next.path.kind === 'crossing' && old.kind !== 'crossing' && !this.mayCross(next.path, next.way, clock);
  }

  /** Crossings with a green man are obeyed. */
  private mayCross(path: Path, way: 1 | -1, clock: number): boolean {
    if (path.signal === undefined) {
      const [near, far] = way > 0 ? [path.from, path.to] : [path.to, path.from];
      const length = Math.hypot(far.x - near.x, far.z - near.z) || 1;
      let best = 9;
      let found: SignalRow | null = null;
      for (const rows of this.signals.values()) {
        for (const row of rows) {
          // The green man across the road, facing whoever is about to cross.
          for (const [from, to] of [[near, far], [far, near]] as const) {
            const d = Math.hypot(row[0] - to.x, row[2] - to.z);
            const facing = (-Math.sin(row[3]) * (from.x - to.x) - Math.cos(row[3]) * (from.z - to.z)) / length;
            if (d < best && facing > 0.6) [best, found] = [d, row];
          }
        }
      }
      path.signal = found && { start: found[5], street: found[6] };
    }
    return !path.signal || walkLight(path.signal.start, path.signal.street, clock) === 'walk';
  }

  private roundPosts(p: Person, vx: number, vz: number): void {
    const v = Math.hypot(vx, vz);
    if (v < 0.1) return;
    const [hx, hz] = [vx / v, vz / v];
    const reach = p.look.legs === 'cycle' ? 2 : 1;
    const [x, z] = [p.x + hx * reach * 0.8, p.z + hz * reach * 0.8];
    let push = 0;
    for (const b of this.world.blockersNear(x, z, reach)) {
      if (b.kind === 'ring' || b.bottom > p.y + 1.6 || b.top < p.y + 0.2) continue;
      const near = b.kind === 'circle' ? { x: b.x, z: b.z, d: Math.hypot(b.x - x, b.z - z) - b.radius } : toSegment(x, z, b.ax, b.az, b.bx, b.bz);
      if (near.d > reach * 0.75) continue;
      // Pass on whichever side needs the smaller step.
      const across = (near.x - p.x) * -hz + (near.z - p.z) * hx;
      push += (across > 0 ? -1 : 1) * (1 - near.d / reach);
    }
    if (push !== 0) {
      push = clamp(push, -1, 1) * 0.9;
      p.nudgeX += -hz * push;
      p.nudgeZ += hx * push;
    }
  }

  /** Steps out of the way of the bike, before it arrives if they can see or hear it. */
  private makeWay(p: Person, rider: Readonly<Rider>, away: number, dt: number): [number, number] {
    p.alarm = Math.max(0, p.alarm - dt);
    const heard = this.alert > 0;
    if (away > (heard ? 32 : 20)) {
      p.sideX = p.sideZ = 0;
      return [0, 0];
    }
    // The middle of the bike is a little ahead of where its back tyre touches.
    const [fx, fz] = [Math.sin(rider.heading), -Math.cos(rider.heading)];
    const dx = p.x - (rider.position.x + fx * 0.5);
    const dz = p.z - (rider.position.z + fz * 0.5);
    const d = Math.hypot(dx, dz) || 0.01;
    const v = Math.abs(rider.speed);
    const way = Math.sign(rider.speed);
    const alongPath = (dx * fx + dz * fz) * way;
    // When the bike will be level with them, up to a couple of seconds ahead.
    const t = v > 0.3 ? clamp(alongPath / v, 0, heard ? 4 : 2) : 0;
    const [mx, mz] = [dx - fx * way * v * t, dz - fz * way * v * t];
    const miss = Math.hypot(mx, mz);
    const room = ELBOW_ROOM + (heard ? 0.3 : 0) + v * 0.02;
    const coming = v > 0.3 && alongPath > -0.4 && alongPath < v * (heard ? 4 : 2) + 1.2;
    if ((!coming || miss > room) && d > TOO_CLOSE) {
      // Not in the way, but a bell near by makes anyone look round.
      if (heard && away < 12) p.alarm = Math.max(p.alarm, 0.4);
      if (d > 4) p.sideX = p.sideZ = 0;
      return [0, 0];
    }
    p.alarm = 1.1;
    if (p.sideX === 0 && p.sideZ === 0) {
      // Straight out from the bike's line, on the side they are already on.
      const across = dx * -fz + dz * fx;
      const side = Math.abs(across) > 0.12 ? Math.sign(across) : p.turnToCheck % 2 ? 1 : -1;
      [p.sideX, p.sideZ] = [-fz * side, fx * side];
      const y = p.groundY;
      if (!this.footing(p.x + p.sideX, p.z + p.sideZ, y + 0.2) || this.blocked(p.x + p.sideX, p.z + p.sideZ, y, 0.25)) [p.sideX, p.sideZ] = [-p.sideX, -p.sideZ];
    }
    if (d < TOO_CLOSE) {
      const push = 2 + (TOO_CLOSE - d) * 6 + v * 0.4;
      return [(dx / d) * push * 0.6 + p.sideX * push * 0.5, (dz / d) * push * 0.6 + p.sideZ * push * 0.5];
    }
    const quick = clamp((room - Math.min(miss, room) + 0.25) / Math.max(t - 0.15, 0.25), 0.6, 2.8);
    return [p.sideX * quick, p.sideZ * quick];
  }
}

/** Whether a point is inside a closed outline, or within `room` of its edge. */
function inRing(points: Float32Array, x: number, z: number, room: number): boolean {
  let inside = false;
  for (let i = 0, j = points.length - 2; i < points.length; j = i, i += 2) {
    const [ax, az, bx, bz] = [points[j]!, points[j + 1]!, points[i]!, points[i + 1]!];
    if (room > 0 && toSegment(x, z, ax, az, bx, bz).d < room) return true;
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
  }
  return inside;
}
