import type { Rider } from '../../core/module.ts';
import { tileId, tileOrigin } from '../../world/grid.ts';
import type { Tile } from '../../world/tilefile.ts';
import type { Person } from './crowd.ts';
import { poseBits, withPiece, type Role } from './looks.ts';
import type { Piece } from './pieces.ts';
import { pick, randomFrom, seedOf, type Random } from './random.ts';

/**
 * A place for sport, as a tile layer lists it in `data.sport`. Points are x, y, z, local to the tile,
 * and may lie outside it. `count` is the most people at once.
 * - run, walk: a closed ring in the direction of travel, for one lane.
 * - swim: the two ends of one lane, at the water's surface.
 * - football: the corners of the pitch. The first two are one goal line.
 */
export interface SportRow { kind: 'run' | 'walk' | 'swim' | 'football'; count: number; points: number[] }

/** Players come out when the place is this near, and go once it is this far. Metres. */
const APPEAR = 170;
const GO = 210;
const TAU = Math.PI * 2;
const SWIMSUITS = [0x1c2430, 0x20386b, 0x5a1f33, 0x14545a, 0x2b2b30];
const CAPS = [0xf2f2ee, 0xe0483a, 0x2a63c4, 0xf0c419, 0x1fa3a0, 0x232529];
const TEAMS = [0xe0482f, 0x2a63c4] as const;
/** Metres either side of the middle of a swimming lane. Swimmers keep left. */
const KEEP_LEFT = 0.55;
/** Seconds to turn round at the wall. */
const TURN = 1.5;
/** A hip's height in the standing model: a swimmer lies along it. */
const HIP = 0.9;

type Make = (role: Role, random: Random, x: number, y: number, z: number, yaw: number) => Person;

/** What someone doing sport is up to. */
export interface Play {
  site: Site;
  /** Metres round the ring, or along the lane and back. */
  at: number;
  /** Football: which team, and their own place on the pitch from their goal, both from 0 to 1. */
  team: 0 | 1;
  across: number;
  up: number;
}

export interface Ball { x: number; y: number; z: number; vx: number; vy: number; vz: number }

interface Site {
  kind: SportRow['kind'];
  count: number;
  /** World x, y, z of each corner. */
  points: number[];
  /** Metres from the first corner to each, and all the way round. */
  along: number[];
  length: number;
  seed: number;
  people: Person[];
  ball: Ball | null;
  /** Who has the ball, for how much longer, and who kicked it last. */
  holder: Person | null;
  hold: number;
  kicker: Person | null;
  since: number;
  /** Whoever passed to the holder, and doesn't get it straight back. */
  passer: Person | null;
  /** Which team had the ball last. */
  attacks: 0 | 1;
}

const yawTo = (dx: number, dz: number): number => Math.atan2(-dx, -dz);
const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** Runners on a track, swimmers in their lanes and a game of football. */
export class Sports {
  private readonly sites = new Map<string, Site[]>();
  private readonly make: Make;
  private readonly random = randomFrom(400);

  constructor(make: Make) {
    this.make = make;
  }

  addTile(tile: Tile): void {
    const rows = (tile.data as { sport?: SportRow[] } | undefined)?.sport;
    if (!rows?.length) return;
    const o = tileOrigin(tile.tx, tile.ty);
    this.sites.set(`${tile.layer}/${tileId(tile.tx, tile.ty)}`, rows.map(({ kind, count, points: p }) => {
      const points = p.map((v, i) => v + (i % 3 === 0 ? o.x : i % 3 === 2 ? o.z : 0));
      const along = [0];
      const n = points.length / 3;
      // Twice between two points is there and back.
      for (let i = 1; i <= n; i++) {
        const [a, b] = [(i - 1) * 3, (i % n) * 3];
        along.push(along[i - 1]! + Math.hypot(points[b]! - points[a]!, points[b + 2]! - points[a + 2]!));
      }
      return {
        kind, count, points, along, length: along[n]!, seed: seedOf(`${kind}/${points[0]!.toFixed(1)},${points[2]!.toFixed(1)}`),
        people: [], ball: null, holder: null, hold: 0, kicker: null, since: 0, passer: null, attacks: 0 as const,
      };
    }));
  }

  removeTile(layer: string, tx: number, ty: number): void {
    const key = `${layer}/${tileId(tx, ty)}`;
    for (const site of this.sites.get(key) ?? []) this.sendHome(site);
    this.sites.delete(key);
  }

  clear(): void {
    for (const sites of this.sites.values()) for (const site of sites) this.sendHome(site);
  }

  /** The ball of each game being played. */
  *balls(): Generator<Ball> {
    for (const sites of this.sites.values()) for (const { ball } of sites) if (ball) yield ball;
  }

  /** Whoever comes out now that the rider is here. */
  plan(rx: number, rz: number, share: number): Person[] {
    const out: Person[] = [];
    for (const sites of this.sites.values()) {
      for (const site of sites) {
        const d = away(site, rx, rz);
        if (site.people.length && d > GO) this.sendHome(site);
        else if (!site.people.length && d < APPEAR) out.push(...this.comeOut(site, share));
      }
    }
    return out;
  }

  private sendHome(site: Site): void {
    for (const p of site.people) p.gone = true;
    Object.assign(site, { people: [], ball: null, holder: null, kicker: null, passer: null });
  }

  private comeOut(site: Site, share: number): Person[] {
    const random = randomFrom(site.seed);
    const { kind, points: q } = site;
    const count = Math.max(1, Math.round(site.count * share));
    const first = random();
    for (let i = 0; i < count; i++) {
      const role: Role = kind === 'walk' ? (random() < 0.6 ? 'elder' : 'resident') : 'jogger';
      const p = this.make(role, random, q[0]!, q[1]!, q[2]!, 0);
      const play: Play = { site, at: ((first + (i + random() * 0.6) / count) % 1) * site.length, team: i % 2 === 0 ? 0 : 1, across: 0.5, up: 0.05 };
      p.sport = play;
      const { look } = p;
      for (const piece of ['tote', 'shopping', 'backpack', 'phone', 'umbrella', 'lanyard'] as Piece[]) look.mask = withPiece(look.mask, piece, false);
      if (kind === 'swim') this.suitUp(p, random);
      else if (kind === 'football') this.lineUp(p, i, count);
      else {
        [look.left, look.right] = kind === 'run' ? ['jog', 'jog'] : ['swing', 'swing'];
        if (kind === 'walk') look.pace = Math.max(1.1, look.pace * 1.25);
        const s = onRing(site, play.at);
        Object.assign(p, { x: s.x, y: s.y, z: s.z, groundY: s.y, yaw: yawTo(s.dx, s.dz) });
      }
      p.pose = poseBits(look.legs, look.left, look.right, look.pattern);
      site.people.push(p);
    }
    if (kind === 'football') {
      const [x, y, z] = spotOn(site, 0.5, 0.5);
      site.ball = { x, y: y + 0.11, z, vx: 0, vy: 0, vz: 0 };
    }
    return site.people;
  }

  /** A swimsuit with short sleeves, bare feet and a swimming cap, which is close-cut hair in a bright colour. */
  private suitUp(p: Person, random: Random): void {
    const { look } = p;
    for (const piece of ['shirt', 'blouse', 'singlet', 'tunic', 'trousers', 'skirt', 'longSkirt', 'cropped', 'shorts', 'bob', 'longHair', 'ponytail', 'curls', 'headscarf', 'turban', 'cap', 'glasses', 'drape'] as Piece[]) {
      look.mask = withPiece(look.mask, piece, false);
    }
    look.mask = withPiece(withPiece(withPiece(look.mask, 'tee'), 'leggings'), 'shortHair');
    look.top = look.bottom = pick(random, SWIMSUITS);
    look.hair = pick(random, CAPS);
    look.shoes = look.skin;
    Object.assign(look, { legs: 'swim', left: 'crawl', right: 'crawl', pattern: 'plain', pace: 0.8 + random() * 0.5, girth: Math.min(look.girth, 1) });
    p.lean = 0;
    p.stride = 1;
  }

  /** One goalkeeper each, and the others spread over the pitch. */
  private lineUp(p: Person, i: number, count: number): void {
    const play = p.sport!;
    const n = Math.floor(i / 2);
    const others = Math.max(1, Math.ceil(count / 2) - 1);
    if (n > 0) {
      play.up = 0.16 + 0.42 * ((n - 0.5) / others) ** 0.9;
      play.across = 0.5 + (n % 2 ? -1 : 1) * (0.12 + 0.2 * ((n * 0.618) % 1));
    }
    const [x, y, z] = spotOn(play.site, play.across, play.team === 0 ? play.up : 1 - play.up);
    const { look } = p;
    look.mask = withPiece(look.mask, 'cap', false);
    look.top = TEAMS[play.team];
    look.pattern = 'plain';
    look.pace = 4.2 + (look.pace - 2.5) * 0.8;
    Object.assign(p, { x, y, z, groundY: y, yaw: play.team === 0 ? 0 : Math.PI });
  }

  // --- Each frame -------------------------------------------------------------

  update(dt: number, rider: Readonly<Rider>): void {
    for (const sites of this.sites.values()) {
      for (const site of sites) {
        if (site.kind === 'swim') for (const p of site.people) this.swim(p, dt);
        else if (site.ball) this.roll(site, site.ball, dt, rider);
      }
    }
  }

  /** How fast someone on the track or the pitch wants to go, and where to. */
  steer(p: Person, dt: number): [number, number] {
    // The place may have just been unloaded.
    if (p.gone) return [0, 0];
    const play = p.sport!;
    const { site } = play;
    if (site.kind === 'football') return this.chase(p, dt);
    const s = onRing(site, play.at + 1.4);
    const [ex, ez] = [s.x - p.x, s.z - p.z];
    const e = Math.hypot(ex, ez) || 1;
    // Someone who stepped aside gets back to the lane before going on along it.
    if (e < 3) play.at = (play.at + p.look.pace * dt) % site.length;
    return [(ex / e) * p.look.pace, (ez / e) * p.look.pace];
  }

  private swim(p: Person, dt: number): void {
    const play = p.sport!;
    const { points: q } = play.site;
    const long = play.site.length / 2;
    // The turn takes some of the way along the lane, so that nobody has to stop.
    play.at = (play.at + p.look.pace * dt) % (long * 2);
    const back = play.at >= long;
    const s = back ? play.at - long : play.at;
    const t = clamp((long - s) / (p.look.pace * TURN), 0, 1);
    const [ax, ay, az] = [q[0]!, q[1]!, q[2]!];
    const [dx, dz] = [(q[3]! - ax) / long, (q[5]! - az) / long];
    const way = back ? -1 : 1;
    const u = back ? long - s : s;
    // Left of where they are heading, over to the other side as they turn.
    const side = KEEP_LEFT * (t < 1 ? Math.cos((1 - t) * Math.PI) : 1);
    p.x = ax + dx * u + dz * way * side;
    p.z = az + dz * u - dx * way * side;
    p.yaw = yawTo(dx * way, dz * way) + (1 - t) * Math.PI;
    p.groundY = ay;
    p.y = ay - (HIP + 0.1) * p.look.scale - 0.45 * Math.sin((1 - t) * Math.PI);
    p.speed = p.look.pace;
    p.phase = (p.phase + (p.speed * dt * TAU) / 1.9) % (TAU * 10);
    // A breath to one side every third stroke.
    const breath = Math.max(0, Math.sin((p.phase * 2) / 3));
    p.headTurn = 1.1 * breath ** 4;
    p.headTilt = 0.25;
  }

  // --- Football -----------------------------------------------------------------

  private roll(site: Site, ball: Ball, dt: number, rider: Readonly<Rider>): void {
    site.since += dt;
    const ground = site.points[1]! + 0.11;
    const { holder } = site;
    if (holder && holder.alarm <= 0) {
      // At their feet, a touch ahead with every other step.
      const ahead = 0.5 + 0.22 * Math.sin(holder.phase);
      const [tx, tz] = [holder.x - Math.sin(holder.yaw) * ahead, holder.z - Math.cos(holder.yaw) * ahead];
      const k = Math.min(1, dt * 14);
      [ball.vx, ball.vz] = [((tx - ball.x) * k) / Math.max(dt, 1e-4), ((tz - ball.z) * k) / Math.max(dt, 1e-4)];
      ball.x += (tx - ball.x) * k;
      ball.z += (tz - ball.z) * k;
      ball.y = ground;
      ball.vy = 0;
      site.hold -= dt;
      // An opponent beside them may take it.
      const rival = site.since > 0.7 && site.people.find((p) => p.sport!.team !== holder.sport!.team && p.alarm <= 0 && Math.hypot(p.x - ball.x, p.z - ball.z) < 0.95);
      if (rival && this.random() < dt * 0.9) this.take(site, rival);
      else if (site.hold < 0) this.kick(site, ball, holder);
    } else {
      site.holder = null;
      ball.x += ball.vx * dt;
      ball.z += ball.vz * dt;
      ball.y += ball.vy * dt;
      ball.vy -= 9.8 * dt;
      if (ball.y < ground) [ball.y, ball.vy] = [ground, ball.vy < -1 ? -ball.vy * 0.55 : 0];
      const slow = Math.exp(-dt * (ball.y > ground + 0.05 ? 0.1 : 0.55));
      ball.vx *= slow;
      ball.vz *= slow;
      for (const p of site.people) {
        if ((p === site.kicker && site.since < 0.8) || p.alarm > 0 || ball.y > ground + 1) continue;
        if (Math.hypot(p.x - ball.x, p.z - ball.z) > 0.75) continue;
        this.take(site, p);
        break;
      }
    }
    // The bike pushes it away.
    const [bx, bz] = [ball.x - rider.position.x, ball.z - rider.position.z];
    const d = Math.hypot(bx, bz);
    if (d < 0.7 && ball.y < ground + 0.6) {
      const v = Math.abs(rider.speed) * 1.2 + 0.8;
      Object.assign(ball, { vx: (bx / (d || 1)) * v, vz: (bz / (d || 1)) * v });
      site.holder = null;
      site.kicker = null;
    }
    // It never leaves the pitch: someone always gets a foot to it on the line.
    const [across, up] = within(site, ball.x, ball.z);
    if (across < 0 || across > 1 || up < 0 || up > 1) {
      [ball.x, , ball.z] = spotOn(site, clamp(across, 0.005, 0.995), clamp(up, 0.005, 0.995));
      ball.vx = ball.vz = 0;
    }
  }

  private take(site: Site, p: Person): void {
    const { team } = p.sport!;
    site.passer = site.kicker && site.kicker.sport!.team === team ? site.kicker : null;
    Object.assign(site, { holder: p, attacks: team, since: 0, hold: 0.8 + this.random() * 2.2 });
  }

  private kick(site: Site, ball: Ball, by: Person): void {
    const { team } = by.sport!;
    const [, up] = within(site, by.x, by.z);
    const forward = team === 0 ? up : 1 - up;
    let target: [number, number] | null = null;
    if (forward > 0.72) {
      const [x, , z] = spotOn(site, 0.5 + (this.random() - 0.5) * 0.1, team === 0 ? 1 : 0);
      target = [x, z];
    } else {
      const mates = site.people.filter((p) => p.sport!.team === team && p !== by && p.sport!.up > 0.1);
      const score = (p: Person): number => {
        const [, u] = within(site, p.x, p.z);
        return ((team === 0 ? u : 1 - u) - forward) * 40 - Math.abs(Math.hypot(p.x - by.x, p.z - by.z) - 14) + this.random() * 14 - (p === site.passer ? 25 : 0);
      };
      const to = mates.map((p) => ({ p, s: score(p) })).sort((a, b) => b.s - a.s)[0]?.p;
      if (to) target = [to.x - Math.sin(to.yaw) * to.speed * 0.7, to.z - Math.cos(to.yaw) * to.speed * 0.7];
    }
    if (!target) return;
    const [dx, dz] = [target[0] - ball.x, target[1] - ball.z];
    const d = Math.hypot(dx, dz) || 1;
    const v = clamp(d * 0.75 + 3, 5, 17);
    Object.assign(ball, { vx: (dx / d) * v, vz: (dz / d) * v, vy: d > 18 ? 4 : 0.6 });
    Object.assign(site, { holder: null, kicker: by, since: 0 });
  }

  private chase(p: Person, dt: number): [number, number] {
    const { site, team, up, across } = p.sport!;
    const ball = site.ball!;
    const [bAcross, bUp] = within(site, ball.x, ball.z);
    let target: readonly number[];
    let eager = 0.55;
    if (site.holder === p) {
      target = spotOn(site, 0.5 + (across - 0.5) * 0.6, team === 0 ? 1 : 0);
      eager = 0.75;
    } else if (up < 0.1) {
      // Goalkeepers stay between the ball and their goal.
      const gap = Math.abs(bUp - (team === 0 ? 0 : 1));
      target = gap < 0.12 && !site.holder ? [ball.x, 0, ball.z] : spotOn(site, 0.5 + (bAcross - 0.5) * 0.12, team === 0 ? 0.04 : 0.96);
    } else if (this.nearest(site, team) === p) {
      target = [ball.x + ball.vx * 0.4, 0, ball.z + ball.vz * 0.4];
      eager = 1;
    } else {
      // The team moves up and down the pitch with the ball.
      const push = (bUp - 0.5) * 0.55 + (site.attacks === 0 ? 0.09 : -0.09);
      target = spotOn(site, clamp(across + (bAcross - 0.5) * 0.35, 0.05, 0.95), clamp((team === 0 ? up : 1 - up) + push, 0.06, 0.94));
    }
    const [ex, ez] = [target[0]! - p.x, target[2]! - p.z];
    const e = Math.hypot(ex, ez);
    // Runs that build up and die away, rather than starting at full speed.
    const want = e < 0.4 ? 0 : Math.min(p.look.pace * eager, e * 0.9);
    const v = p.speed + clamp(want - p.speed, -7 * dt, 3.5 * dt) * 1.5;
    const go = want === 0 ? 0 : Math.max(0.5, v);
    if (go === 0) p.yaw += clamp(turnTo(p.yaw, yawTo(ball.x - p.x, ball.z - p.z)), -4 * dt, 4 * dt);
    return e > 0 ? [(ex / e) * go, (ez / e) * go] : [0, 0];
  }

  private nearest(site: Site, team: 0 | 1): Person | null {
    const ball = site.ball!;
    // A teammate of whoever has the ball leaves it to them.
    if (site.holder?.sport!.team === team) return null;
    let best: Person | null = null;
    let least = Infinity;
    for (const p of site.people) {
      if (p.sport!.team !== team || p.sport!.up < 0.1 || (p === site.kicker && site.since < 1)) continue;
      const d = Math.hypot(p.x - ball.x, p.z - ball.z);
      if (d < least) [best, least] = [p, d];
    }
    return best;
  }
}

const turnTo = (from: number, to: number): number => ((((to - from) % TAU) + TAU * 1.5) % TAU) - Math.PI;

function away({ points: p }: Site, x: number, z: number): number {
  let least = Infinity;
  for (let i = 0; i < p.length; i += 3) least = Math.min(least, Math.hypot(p[i]! - x, p[i + 2]! - z));
  return least;
}

function onRing({ points: p, along, length }: Site, at: number): { x: number; y: number; z: number; dx: number; dz: number } {
  const s = ((at % length) + length) % length;
  let i = 1;
  while (i < along.length - 1 && along[i]! < s) i++;
  const [a, b] = [(i - 1) * 3, (i * 3) % p.length];
  const step = along[i]! - along[i - 1]! || 1;
  const t = (s - along[i - 1]!) / step;
  const at3 = (k: number): number => p[a + k]! + (p[b + k]! - p[a + k]!) * t;
  return { x: at3(0), y: at3(1), z: at3(2), dx: (p[b]! - p[a]!) / step, dz: (p[b + 2]! - p[a + 2]!) / step };
}

/** A place on a pitch: from 0 to 1 along the goal line, and from 0 to 1 towards the other goal. */
function spotOn({ points: p }: Site, across: number, up: number): [number, number, number] {
  return [
    p[0]! + (p[3]! - p[0]!) * across + (p[9]! - p[0]!) * up,
    p[1]!,
    p[2]! + (p[5]! - p[2]!) * across + (p[11]! - p[2]!) * up,
  ];
}

/** The other way round: where on the pitch a point is. */
function within({ points: p }: Site, x: number, z: number): [number, number] {
  const part = (i: number): number => {
    const [ex, ez] = [p[i]! - p[0]!, p[i + 2]! - p[2]!];
    return ((x - p[0]!) * ex + (z - p[2]!) * ez) / (ex * ex + ez * ez || 1);
  };
  return [part(3), part(9)];
}
