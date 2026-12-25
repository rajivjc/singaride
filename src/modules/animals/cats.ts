import type { Household } from './flocks.ts';
import { CAT_HOLDS } from './fourlegs.ts';
import type { Home } from './homes.ts';
import { yawTo } from './pose.ts';
import { Dice, tooClose, type Scene } from './scene.ts';
import { besideWall, clearWalk, type Ground, type Spot } from './spots.ts';
import { Walker } from './walker.ts';

const PAVED = new Set(['footpath', 'plaza', 'boardwalk']);
const TAU = Math.PI * 2;
type Mood = 'rest' | 'rise' | 'stroll' | 'flee' | 'come' | 'meet' | 'home';

/** One community cat. Some keep their distance, and some come over when you stop. */
class Cat {
  readonly body: Walker;
  private readonly dice: Dice;
  /** Places it likes, all beside a wall. */
  private readonly spots: Spot[];
  /** How ready it is to make friends, 0 to 1. */
  private readonly trust: number;
  private mood: Mood = 'rest';
  private until = 0;
  private after: (() => void) | null = null;
  private purr = 0;
  private blink = 0;
  private meow = 0;
  private washes = 0;
  /** When it last came to say hello. */
  private met = -60;

  constructor(spots: Spot[], first: number, dice: Dice, coat: number) {
    this.dice = dice;
    this.spots = spots;
    this.trust = dice.roll();
    const hold = dice.pick([CAT_HOLDS.sit, CAT_HOLDS.loaf, CAT_HOLDS.sprawl, CAT_HOLDS.sit]);
    this.body = new Walker('cat', spots[first]!, dice.roll() * TAU, dice.between(0.92, 1.08), hold, dice, coat);
    this.until = dice.between(6, 40);
  }

  update(dt: number, scene: Scene): void {
    const { body, dice } = this;
    const { rider, now } = scene;
    const { m } = body;
    const d = Math.hypot(body.x - rider.x, body.z - rider.z);
    const eyes = { x: rider.x, y: rider.y + 1.5, z: rider.z };

    // A bike that comes at it, fast or with the bell, is something to get away from.
    if (this.mood !== 'flee' && (d < tooClose(rider, 1.8, 0.7) && rider.speed > 1.4 || (rider.rang && d < 7) || (d < 0.7 && rider.speed > 0.3))) this.flee(scene);
    const asleep = body.hold === CAT_HOLDS.sprawl || body.hold === CAT_HOLDS.loaf;
    body.watch = d < (asleep ? 6 : 13) ? eyes : null;

    // It curls the tip of its tail while it sits, and swings the tail when it is not amused.
    const wag = this.mood === 'come' || this.mood === 'meet' ? 0.13 : rider.speed > 1.5 && d < 7 ? 0.3 : 0.08;
    m.wag += (wag - m.wag) * dt * 2;
    m.wagSpeed = this.mood === 'meet' ? 1.6 : 1.1;
    m.wash += ((this.washes > now && !body.moving && body.hold === CAT_HOLDS.sit ? 1 : 0) - m.wash) * Math.min(1, dt * 5);
    if (m.wash > 0.3) body.watch = null;

    switch (this.mood) {
      case 'rest':
        if (now - this.met > 45 && this.trust > 0.3 && rider.still > 1.6 && d < 9 && d > 0.9 && this.come(scene)) break;
        if ((this.until -= dt) < 0) this.change(scene);
        else if (d < 5 && body.watch && dice.chance(dt * 0.12)) body.doze = 0.7;
        break;
      case 'rise':
        if ((this.until -= dt) < 0) {
          const go = this.after;
          this.after = null;
          this.mood = 'stroll';
          go?.();
        }
        break;
      case 'stroll':
      case 'flee':
      case 'home':
        if (body.moving) break;
        body.face = dice.chance(0.5) ? body.yaw + dice.between(-1.5, 1.5) : null;
        this.settle(this.mood === 'flee' ? CAT_HOLDS.sit : null);
        break;
      case 'come':
        if (rider.speed > 0.5) this.leave(scene);
        else if (!body.moving) {
          this.mood = 'meet';
          this.met = now;
          this.until = dice.between(1.2, 2.2);
          body.face = yawTo(rider.x - body.x, rider.z - body.z);
          this.meow = now + 0.5;
          this.purr = now + 2.6;
          this.blink = now + 4;
        }
        break;
      case 'meet':
        if (rider.speed > 0.5 || d > 8) {
          this.leave(scene);
          break;
        }
        if (now > this.meow) {
          this.meow = now + dice.between(9, 18);
          body.call = 0.45;
          scene.say('cat-meow', body.x, m.y + 0.3, body.z);
        }
        if (now > this.purr) {
          this.purr = now + 3;
          scene.say('cat-purr', body.x, m.y + 0.2, body.z);
        }
        // A slow blink is how a cat says it trusts you.
        if (now > this.blink) {
          this.blink = now + dice.between(5, 10);
          body.doze = 1.1;
        }
        if ((this.until -= dt) < 0) {
          const sits = body.hold === CAT_HOLDS.sit;
          body.quick = 3.5;
          if (sits && dice.chance(0.45)) {
            body.hold = CAT_HOLDS.sprawl;
            this.until = dice.between(8, 14);
          } else if (sits && dice.chance(0.5)) {
            this.washes = now + dice.between(3, 6);
            this.until = 7;
          } else {
            body.hold = CAT_HOLDS.sit;
            this.until = dice.between(7, 15);
          }
        }
        break;
    }
    if (body.moving && body.speed > 0.05 && this.mood !== 'come') body.hold = CAT_HOLDS.walk;
    body.visiting = this.mood === 'come' || this.mood === 'meet';
    body.update(dt, scene);
  }

  /** Picks something new to do after a rest. */
  private change(scene: Scene): void {
    const { dice, body } = this;
    const roll = dice.roll();
    // It doesn't stay out in the open after a fright.
    if (this.astray) return this.rise(() => this.leave(scene));
    if (body.hold === CAT_HOLDS.sit && roll < 0.35) {
      this.washes = scene.now + dice.between(4, 9);
      this.until = dice.between(12, 25);
    } else if (roll < 0.6) this.settle(null);
    else {
      this.rise(() => {
        const to = dice.pick(this.spots);
        if (Math.hypot(to.x - body.x, to.z - body.z) > 0.8 && clearWalk(scene.world, { x: body.x, y: body.m.y, z: body.z }, to, PAVED)) body.walk(dice.between(0.45, 0.7), to);
      });
    }
  }
  private get astray(): boolean {
    return this.spots.every((s) => Math.hypot(s.x - this.body.x, s.z - this.body.z) > 0.8);
  }
  /** Gets up, usually with a stretch, and then does something. */
  private rise(then: () => void): void {
    const lay = this.body.hold !== CAT_HOLDS.stand && this.body.hold !== CAT_HOLDS.walk;
    const stretches = lay && this.dice.chance(0.6);
    this.body.quick = 4.5;
    this.body.hold = stretches ? CAT_HOLDS.stretch : CAT_HOLDS.stand;
    this.mood = 'rise';
    this.until = stretches ? 1.7 : lay ? 0.7 : 0.05;
    this.after = then;
  }
  private settle(hold: Walker['hold'] | null): void {
    const { body, dice } = this;
    body.quick = 3;
    body.hold = hold ?? dice.pick([CAT_HOLDS.sit, CAT_HOLDS.sit, CAT_HOLDS.loaf, CAT_HOLDS.sprawl]);
    this.mood = 'rest';
    this.until = this.astray ? dice.between(3, 7) : dice.between(14, 45);
  }
  private leave(scene: Scene): void {
    const { body, dice } = this;
    const from = { x: body.x, y: body.m.y, z: body.z };
    const near = [...this.spots].sort((a, b) => Math.hypot(a.x - from.x, a.z - from.z) - Math.hypot(b.x - from.x, b.z - from.z));
    const to = near.find((s) => clearWalk(scene.world, from, s, PAVED));
    this.mood = 'home';
    body.quick = 6;
    if (to) body.walk(dice.between(0.6, 0.9), to);
  }

  private flee(scene: Scene): void {
    const { body } = this;
    const { rider } = scene;
    const from = { x: body.x, y: body.m.y, z: body.z };
    const ahead = (s: Spot): number => {
      const [dx, dz] = [s.x - rider.x, s.z - rider.z];
      const along = dx * rider.fx + dz * rider.fz;
      return Math.abs(dx * -rider.fz + dz * rider.fx) + (along < 0 ? 4 : 0) - Math.hypot(s.x - from.x, s.z - from.z) * 0.15;
    };
    const places: Spot[] = [...this.spots];
    for (let i = 0; i < 8; i++) places.push({ x: from.x + Math.cos((i / 8) * TAU) * 2.6, y: from.y, z: from.z + Math.sin((i / 8) * TAU) * 2.6 });
    const to = places.filter((s) => Math.hypot(s.x - from.x, s.z - from.z) > 1).sort((a, b) => ahead(b) - ahead(a)).find((s) => clearWalk(scene.world, from, s, PAVED));
    this.mood = 'flee';
    this.met = scene.now;
    if (!to) return;
    body.quick = 16;
    body.hold = CAT_HOLDS.walk;
    body.walk(rider.speed > 1 || rider.rang ? 3 : 1.4, to);
  }

  /** Trots over to a rider who has stopped, tail in the air. */
  private come(scene: Scene): boolean {
    const { body, dice } = this;
    const { rider, world } = scene;
    const from = { x: body.x, y: body.m.y, z: body.z };
    const [rx, rz] = [-rider.fz, rider.fx];
    const side = (from.x - rider.x) * rx + (from.z - rider.z) * rz > 0 ? 1 : -1;
    // In front and a little to one side, where the handlebar doesn't hide it.
    for (const s of [side, -side]) {
      const [along, out] = [dice.between(2.5, 3), dice.between(0.35, 0.8)];
      const to = { x: rider.x + rider.fx * along + rx * s * out, y: rider.y, z: rider.z + rider.fz * along + rz * s * out };
      const wide = { x: rider.x + rider.fx * (along + 0.9) + rx * s * 1.2, y: rider.y, z: rider.z + rider.fz * (along + 0.9) + rz * s * 1.2 };
      const direct = s === side && clearWalk(world, from, to, PAVED);
      if (!direct && !(clearWalk(world, from, wide, PAVED) && clearWalk(world, wide, to, PAVED))) continue;
      this.rise(() => {
        this.mood = 'come';
        body.quick = 4;
        body.hold = CAT_HOLDS.greet;
        body.walk(0.85, ...(direct ? [to] : [wide, to]));
      });
      return true;
    }
    // The rider is out on the road, so it comes as far as the kerb.
    const far = Math.hypot(rider.x - from.x, rider.z - from.z);
    const toward = (d: number): Spot => ({ x: from.x + ((rider.x - from.x) / far) * d, y: from.y, z: from.z + ((rider.z - from.z) / far) * d });
    let go = 0;
    while (go < far - 1.4 && clearWalk(world, toward(go), toward(go + 0.4), PAVED)) go += 0.4;
    if (go < 1.2) return false;
    this.rise(() => {
      this.mood = 'come';
      body.quick = 4;
      body.hold = CAT_HOLDS.greet;
      body.walk(0.85, toward(go - 0.3));
    });
    return true;
  }
}

/** The cats of one corner. */
export class Cats implements Household {
  readonly members: Walker[] = [];
  private readonly cats: Cat[] = [];

  constructor(home: Home, at: Spot, world: Ground) {
    const dice = new Dice(home.seed);
    const spots = [at];
    for (let i = 0; i < 6; i++) {
      const a = dice.roll() * TAU;
      const r = dice.between(2, 6.5);
      const s = besideWall(world, at.x + Math.cos(a) * r, at.z + Math.sin(a) * r, 1.6, dice.roll());
      if (s && Math.abs(s.y - at.y) < 0.4 && spots.every((o) => Math.hypot(o.x - s.x, o.z - s.z) > 1.1) && clearWalk(world, at, s, PAVED)) spots.push(s);
    }
    const coat = Math.floor(dice.roll() * 8);
    for (let i = 0; i < Math.min(home.count, spots.length); i++) this.cats.push(new Cat(spots, i, dice, (coat + i * 3) % 8));
    for (const c of this.cats) this.members.push(c.body);
  }

  update(dt: number, scene: Scene): void {
    for (const c of this.cats) c.update(dt, scene);
  }
}
