import { Bird, PECK } from './bird.ts';
import type { Sight } from './draw.ts';
import type { Home } from './homes.ts';
import { angleTo, clamp, yawTo } from './pose.ts';
import { Dice, tooClose, type Scene } from './scene.ts';
import { clearance, clearFlight, footing, onWater, openGround, SOFT, WATER, type Ground, type Shore, type Spot, type Underfoot } from './spots.ts';

/** The animals of one home. */
export interface Household {
  readonly members: readonly Sight[];
  update(dt: number, scene: Scene): void;
}

const TAU = Math.PI * 2;
const TRAITS = {
  // Room each needs, and how far off a bike may come: standing calmly, and more for each metre per second.
  pigeon: { spread: 2.1, near: 1.7, perSpeed: 0.38, bell: 13, pecks: 0.62, up: 5.5, sites: [13, 24] },
  mynah: { spread: 1.1, near: 2, perSpeed: 0.42, bell: 9, pecks: 0.35, up: 3.2, sites: [9, 17] },
} as const;

/** Pigeons in a flock or mynahs in twos and threes. They feed, and scatter when a bike rides at them. */
export class Flock implements Household {
  readonly members: Bird[] = [];
  private readonly kind: 'pigeon' | 'mynah';
  private readonly dice: Dice;
  /** Places they know. The first is home. */
  private readonly sites: Spot[];
  private at: Spot;
  /** Birds about to go, and when. */
  private readonly leaving = new Map<Bird, { when: number; path: Spot[] }>();
  private squabble = 0;
  private quarrel: { a: Bird; b: Bird; until: number; next: number } | null = null;

  constructor(home: Home, at: Spot, world: Ground) {
    this.kind = home.kind as 'pigeon' | 'mynah';
    this.dice = new Dice(home.seed);
    this.at = at;
    this.sites = [at];
    const { dice, kind } = this;
    const { spread, sites } = TRAITS[kind];
    const turn = dice.roll() * TAU;
    for (let i = 0; i < 4; i++) {
      const a = turn + (i / 4) * TAU;
      const r = dice.between(sites[0], sites[1]);
      const site = openGround(world, at.x + Math.cos(a) * r, at.z + Math.sin(a) * r, 4, dice.roll(), kind === 'pigeon' ? 1.6 : 1, SOFT);
      if (site && Math.abs(site.y - at.y) < 1.5) this.sites.push(site);
    }
    for (let i = 0; i < home.count; i++) {
      const spot = this.place(world, at, spread);
      const roll = dice.roll();
      this.members.push(new Bird(kind, spot, dice.roll() * TAU, dice, kind === 'mynah' ? 0 : roll < 0.62 ? 0 : roll < 0.8 ? 1 : roll < 0.9 ? 2 : 3));
    }
    this.squabble = dice.between(5, 25);
  }

  /** Somewhere free near the middle, on the ground and not inside anything. */
  private place(world: Ground, middle: Spot, spread: number): Spot {
    const { dice } = this;
    for (let i = 0; i < 8; i++) {
      const [a, r] = [dice.roll() * TAU, Math.sqrt(dice.roll()) * spread];
      const [x, z] = [middle.x + Math.cos(a) * r, middle.z + Math.sin(a) * r];
      const y = footing(world, x, z, middle.y + 0.3);
      if (y === null || Math.abs(y - middle.y) > 0.5 || clearance(world, x, y, z, 0.2) < 0.2) continue;
      if (this.members.some((b) => Math.hypot(b.x - x, b.z - z) < 0.28)) continue;
      return { x, y, z };
    }
    return middle;
  }

  update(dt: number, scene: Scene): void {
    const { rider, world, now } = scene;
    const { dice, kind, members } = this;
    const { near, perSpeed, bell, pecks, spread } = TRAITS[kind];
    const limit = tooClose(rider, near, perSpeed);

    let alarm = false;
    for (const b of members) {
      if (!b.onGround || this.leaving.has(b)) continue;
      const d = Math.hypot(b.x - rider.x, b.z - rider.z);
      if ((d < limit && rider.speed > (kind === 'pigeon' ? 1.6 : 2.2)) || (rider.rang && d < bell)) alarm = true;
    }
    if (alarm) this.scatter(scene);

    for (const [b, { when, path }] of this.leaving) {
      if (now < when) continue;
      this.leaving.delete(b);
      b.fly(path);
    }

    for (const b of members) {
      const d = Math.hypot(b.x - rider.x, b.z - rider.z);
      b.watch = d < 9 ? { x: rider.x, y: rider.y + 1, z: rider.z } : null;
      if (b.onGround && !this.leaving.has(b) && this.quarrel?.a !== b && this.quarrel?.b !== b) {
        if (d < limit * 0.9 && rider.speed > 0.2) {
          // A slow bike is only worth walking away from.
          const [ux, uz] = [(b.x - rider.x) / (d || 1), (b.z - rider.z) / (d || 1)];
          const side = Math.sign(ux * rider.fz - uz * rider.fx) || 1;
          b.walk(b.x + ux * 0.8 + rider.fz * side * 0.5, b.z + uz * 0.8 - rider.fx * side * 0.5, 0.75);
        } else if (!b.busy && dice.chance(dt * 1.5)) {
          if (dice.chance(pecks)) {
            b.do(PECK[kind], 0.13, 26);
          } else if (dice.chance(0.55)) {
            const to = this.place(world, this.at, spread);
            const [dx, dz] = [to.x - b.x, to.z - b.z];
            const l = Math.hypot(dx, dz) || 1;
            const go = Math.min(l, dice.between(0.3, 1.3));
            b.walk(b.x + (dx / l) * go, b.z + (dz / l) * go, dice.between(0.28, 0.5));
          } else if (dice.chance(0.12)) b.do({ fluff: 1 }, 0.9, 8);
        }
      }
      b.update(dt, scene);
    }
    if (kind === 'mynah') this.quarrels(dt, scene);
  }

  /** Two mynahs face up to each other, bob and shout. */
  private quarrels(dt: number, { now, rider, say }: Scene): void {
    const { dice, members } = this;
    const q = this.quarrel;
    if (q) {
      if (now > q.until || !q.a.onGround || !q.b.onGround || this.leaving.size) {
        this.quarrel = null;
        this.squabble = dice.between(18, 50);
        return;
      }
      for (const [me, you] of [[q.a, q.b], [q.b, q.a]] as const) {
        me.goal = null;
        me.m.yaw += clamp(angleTo(me.m.yaw, yawTo(you.x - me.x, you.z - me.z)), -dt * 7, dt * 7);
      }
      if (now > q.next) {
        q.next = now + dice.between(0.35, 0.8);
        const me = dice.chance(0.5) ? q.a : q.b;
        const lunge = dice.chance(0.35);
        me.do(lunge ? { jaw: 1, tilt: -0.25, thrust: 0.02, open: 0.45, fluff: 0.6 } : { jaw: 1, tilt: 0.18, nod: -0.3, fluff: 1 }, lunge ? 0.28 : 0.4);
        if (dice.chance(0.7)) say('myna-call', me.x, me.m.y + 0.15, me.z);
      }
      return;
    }
    this.squabble -= dt;
    if (this.squabble > 0 || members.length < 2 || this.leaving.size) return;
    const [a, b] = [members[0]!, members[1]!];
    const apart = Math.hypot(a.x - b.x, a.z - b.z);
    // Only for an audience.
    if (!a.onGround || !b.onGround || Math.hypot(a.x - rider.x, a.z - rider.z) > 30) {
      this.squabble = 4;
      return;
    }
    if (apart > 0.36) {
      if (!a.goal) a.walk(b.x + ((a.x - b.x) / apart) * 0.32, b.z + ((a.z - b.z) / apart) * 0.32, 0.7);
      b.goal = null;
      this.squabble = 0;
      return;
    }
    this.quarrel = { a, b, until: now + dice.between(2.5, 5), next: now };
  }

  private scatter(scene: Scene): void {
    const { rider, world, now } = scene;
    const { dice, members, kind } = this;
    const up = members.filter((b) => b.onGround && !this.leaving.has(b));
    const from = this.at;
    // The place that is furthest from the bike, and from where it is heading.
    const score = (s: Spot): number => {
      const [dx, dz] = [s.x - rider.x, s.z - rider.z];
      const d = Math.hypot(dx, dz) || 1;
      return Math.min(d, 22) - ((dx * rider.fx + dz * rider.fz) / d) * 5 * Math.min(1, rider.speed) - (s === from ? 30 : 0);
    };
    const to = [...this.sites].sort((a, b) => score(b) - score(a))[0]!;
    this.at = to;
    const lane = this.lane(world, from, to, rider);
    for (const b of up) {
      const d = Math.hypot(b.x - rider.x, b.z - rider.z);
      const end = this.place(world, to, TRAITS[kind].spread);
      const [jx, jy, jz] = [dice.between(-1.4, 1.4), dice.between(-0.7, 0.9), dice.between(-1.4, 1.4)];
      const middle = lane.map((p) => ({ x: p.x + jx, y: Math.max(from.y + 1.2, p.y + jy), z: p.z + jz }));
      const last = middle.at(-1)!;
      const l = Math.hypot(last.x - end.x, last.z - end.z) || 1;
      const [ix, iz] = [(last.x - end.x) / l, (last.z - end.z) / l];
      const [ox, oz] = [(b.x - rider.x) / (d || 1), (b.z - rider.z) / (d || 1)];
      this.leaving.set(b, {
        when: now + clamp(d * 0.03, 0, 0.3) + dice.roll() * 0.24,
        path: [
          { x: b.x + ox * 1.1, y: b.m.y + 1, z: b.z + oz * 1.1 }, ...middle,
          { x: end.x + ix * 3, y: end.y + 1.3, z: end.z + iz * 3 }, { x: end.x + ix * 0.6, y: end.y + 0.22, z: end.z + iz * 0.6 }, end,
        ],
      });
    }
    if (up.length) scene.say(up.length > 3 ? 'wings-flock' : 'wings-small', from.x, from.y + 0.5, from.z);
  }

  /** The way round through the air, clear of the buildings if there is one. */
  private lane(world: Ground, from: Spot, to: Spot, rider: Scene['rider']): Spot[] {
    const { dice, kind } = this;
    const high = from.y + TRAITS[kind].up;
    const away = Math.atan2(from.z - rider.z, from.x - rider.x);
    const reach = kind === 'pigeon' ? 9 : 5;
    for (const bend of [0, 0.7, -0.7, 1.4, -1.4]) {
      const a = away + bend + dice.between(-0.2, 0.2);
      const one = { x: from.x + Math.cos(a) * reach, y: high, z: from.z + Math.sin(a) * reach };
      const side = dice.chance(0.5) ? 1 : -1;
      const two = {
        x: (one.x + to.x) / 2 - Math.sin(a) * side * reach * 0.8, y: high + (kind === 'pigeon' ? 1.2 : -0.6), z: (one.z + to.z) / 2 + Math.cos(a) * side * reach * 0.8,
      };
      if (clearFlight(world, { ...from, y: from.y + 1 }, one) && clearFlight(world, one, two) && clearFlight(world, two, { ...to, y: to.y + 1.3 })) return [one, two];
    }
    return [{ x: from.x * 0.6 + to.x * 0.4, y: from.y + 2.6, z: from.z * 0.6 + to.z * 0.4 }];
  }
}

/** A little egret, which stands, stalks and strikes, and flies off low over the water. */
export class Fisher implements Household {
  readonly members: Bird[] = [];
  private readonly dice: Dice;
  private readonly home: Shore;
  private readonly wades: boolean;
  private next = 0;

  constructor(home: Home, at: Shore) {
    this.dice = new Dice(home.seed);
    this.wades = home.wades === true;
    this.home = this.wades ? { ...at, x: at.x + at.dx * (at.edge + 7), y: WATER - 0.09, z: at.z + at.dz * (at.edge + 7) } : at;
    this.members.push(new Bird('egret', this.home, yawTo(at.dx, at.dz) + this.dice.between(-1, 1), this.dice));
  }

  update(dt: number, scene: Scene): void {
    const { rider, world, now } = scene;
    const { dice, home } = this;
    const b = this.members[0]!;
    const d = Math.hypot(b.x - rider.x, b.z - rider.z);
    b.watch = d < 16 ? rider : null;
    if (b.onGround) {
      if (d < tooClose(rider, 3.4, 0.55) || (rider.rang && d < 20)) {
        b.fly(this.round(world, rider));
        scene.say('egret-croak', b.x, b.m.y + 0.5, b.z);
      } else if (!b.busy && now > this.next) {
        const roll = dice.roll();
        this.next = now + dice.between(2, 7);
        if (roll < 0.35) {
          b.do(PECK.egret, 0.2, 30);
          if (this.wades) scene.splash(b.x - Math.sin(b.m.yaw) * 0.3, b.z - Math.cos(b.m.yaw) * 0.3, 0.16);
        } else if (roll < 0.8) {
          const along = dice.between(-1.6, 1.6);
          b.walk(home.x - home.dz * along, home.z + home.dx * along, dice.between(0.16, 0.3));
          this.next += 3;
        } else if (roll < 0.9) b.do({ fluff: 1, tilt: 0.1 }, 1.3, 5);
      }
    }
    b.update(dt, this.wades ? { world: SHALLOWS } : scene);
  }

  /** Out over the water and back, or on round again while someone is standing there. */
  private round(world: Ground, rider: Scene['rider']): Spot[] {
    const { home, dice } = this;
    const { dx, dz } = home;
    const side = (home.x - rider.x) * -dz + (home.z - rider.z) * dx > 0 ? 1 : -1;
    let far = 58;
    // Turns back before the other bank.
    while (far > 14 && !(onWater(world, home.x + dx * far, home.z + dz * far) && onWater(world, home.x + dx * far * 0.6 - dz * side * far * 0.4, home.z + dz * far * 0.6 + dx * side * far * 0.4))) far -= 8;
    const p = (out: number, along: number, y: number): Spot => ({ x: home.x + dx * out - dz * side * along, y, z: home.z + dz * out + dx * side * along });
    const low = WATER + dice.between(1.3, 2.4);
    const loop = [p(4, 2, home.y + 1.5), p(far * 0.35, far * 0.22, Math.max(low, home.y + 0.8)), p(far * 0.75, far * 0.42, low + 0.6), p(far, far * 0.1, low + 1.4), p(far * 0.8, -far * 0.3, low + 1.2), p(far * 0.4, -far * 0.25, Math.max(low, home.y + 0.9))];
    return [...loop, ...loop.slice(1), p(5, -1.5, home.y + 1.2), p(1.4, -0.3, home.y + 0.4), { x: home.x, y: home.y, z: home.z }];
  }
}
/** Level ground just under the water, for wading. */
const SHALLOWS: Underfoot = {
  groundAt: () => ({ height: WATER - 0.09, surface: { name: 'land' } as never, nx: 0, ny: 1, nz: 0, deck: false }),
};
