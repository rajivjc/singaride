import type { Household } from './flocks.ts';
import { OTTER_HOLDS } from './fourlegs.ts';
import type { Home } from './homes.ts';
import { angleTo, clamp, smooth, yawTo } from './pose.ts';
import { Dice, share, tooClose, type Scene } from './scene.ts';
import { clearance, footing, onWater, WATER, type Ground, type Shore, type Spot } from './spots.ts';
import { Walker } from './walker.ts';

const TAU = Math.PI * 2;
/** How deep a swimming otter's feet are, so that only its head, back and tail show. */
const DRAUGHT = 0.2;
const GRAVITY = 9.8;

interface Otter {
  body: Walker;
  mood: 'ashore' | 'run' | 'leap' | 'swim';
  until: number;
  /** Leaves this long after the first one, in seconds. */
  wait: number;
  fall: number;
  vx: number;
  vz: number;
  /** Metres behind the leader along the way they swim, and to the side of it. */
  behind: number;
  beside: number;
  /** Seconds of diving left, and how long the dive was. */
  dive: number;
  whole: number;
  sinceSplash: number;
}

/** A family of smooth-coated otters: two parents and this year's pups. */
export class Otters implements Household {
  readonly members: Walker[] = [];
  private readonly otters: Otter[] = [];
  private readonly dice: Dice;
  private readonly shore: Shore;
  /** Round and round this way in the water. */
  private readonly lap: Spot[] = [];
  private readonly lapFar: number[] = [0];
  private swum = 0;
  private leaving = false;
  private squeak = 0;
  /** Seconds since anyone has been near enough to see them. */
  private alone = 0;

  constructor(home: Home, at: Shore, world: Ground) {
    this.dice = new Dice(home.seed);
    this.shore = at;
    const { dice } = this;
    for (let i = 0; i < home.count; i++) {
      // The two parents are half as long again as the pups.
      const scale = i < 2 ? dice.between(1, 1.08) : dice.between(0.66, 0.78);
      const spot = this.place(world, i);
      const body = new Walker('otter', spot, dice.roll() * TAU, scale, OTTER_HOLDS.lie, dice);
      body.wet = dice.between(0.1, 0.6);
      const o: Otter = {
        body, mood: 'ashore', until: 0, wait: 0, fall: 0, vx: 0, vz: 0, behind: i * 1.15 + dice.between(-0.2, 0.2), beside: dice.between(-0.45, 0.45), dive: 0, whole: 1, sinceSplash: 9,
      };
      this.otters.push(o);
      this.members.push(body);
      this.busy(o, world);
      o.until *= dice.roll();
    }
    this.plan(world);
  }

  /** Somewhere to lie, all of them close together, back from the edge. */
  private place(world: Ground, i: number): Spot {
    const { shore: s, dice } = this;
    for (let n = 0; n < 12; n++) {
      const [along, back] = [dice.between(-1.9, 1.9), dice.between(-0.1, 2)];
      const x = s.x - s.dx * back - s.dz * along;
      const z = s.z - s.dz * back + s.dx * along;
      const y = footing(world, x, z, s.y + 0.3);
      if (y === null || Math.abs(y - s.y) > 0.4 || clearance(world, x, y, z, 0.3) < 0.25) continue;
      if (this.otters.some((o, j) => j !== i && Math.hypot(o.body.x - x, o.body.z - z) < 0.62)) continue;
      return { x, y, z };
    }
    return { x: s.x - s.dz * (i - 2.5) * 0.5, y: s.y, z: s.z + s.dx * (i - 2.5) * 0.5 };
  }

  /** A long loop off the shore, inside the water. */
  private plan(world: Ground): void {
    const { shore: s, lap, lapFar } = this;
    for (const [wide, deep] of [[13, 5], [9, 4], [6, 3], [4, 2]] as const) {
      lap.length = 0;
      const out = s.edge + 2.4 + deep;
      for (let i = 0; i < 40; i++) {
        const a = (i / 40) * TAU;
        const [u, v] = [Math.sin(a) * wide, out - Math.cos(a) * deep + Math.sin(a * 3) * 0.5];
        lap.push({ x: s.x + s.dx * v - s.dz * u, y: WATER, z: s.z + s.dz * v + s.dx * u });
      }
      if (lap.every((p) => onWater(world, p.x, p.z))) break;
    }
    for (let i = 1; i <= lap.length; i++) {
      const [a, b] = [lap[i - 1]!, lap[i % lap.length]!];
      lapFar.push(lapFar[i - 1]! + Math.hypot(b.x - a.x, b.z - a.z));
    }
  }
  private onLap(far: number): Spot {
    const { lap, lapFar } = this;
    const whole = lapFar.at(-1)!;
    const d = ((far % whole) + whole) % whole;
    let i = Math.floor((d / whole) * lap.length);
    while (i > 0 && lapFar[i]! > d) i--;
    while (i < lap.length - 1 && lapFar[i + 1]! < d) i++;
    const [a, b] = [lap[i]!, lap[(i + 1) % lap.length]!];
    const t = (d - lapFar[i]!) / (lapFar[i + 1]! - lapFar[i]! || 1);
    return { x: a.x + (b.x - a.x) * t, y: WATER, z: a.z + (b.z - a.z) * t };
  }

  /** Something new to do on land. */
  private busy(o: Otter, world: Ground): void {
    const { dice } = this;
    const { body } = o;
    const roll = dice.roll();
    body.quick = 4;
    o.until = dice.between(5, 14);
    if (roll < 0.28) body.hold = OTTER_HOLDS.lie;
    else if (roll < 0.5) body.hold = OTTER_HOLDS.roll;
    else if (roll < 0.68) body.hold = OTTER_HOLDS.eat;
    else if (roll < 0.8) {
      body.hold = OTTER_HOLDS.tall;
      o.until = dice.between(3, 6);
    } else {
      body.hold = OTTER_HOLDS.walk;
      body.walk(dice.between(0.5, 0.8), this.place(world, this.otters.indexOf(o)));
    }
  }

  update(dt: number, scene: Scene): void {
    const { rider, world, now } = scene;
    const { dice, shore: s, otters } = this;
    const d = Math.min(...this.members.map((b) => Math.hypot(b.x - rider.x, b.z - rider.z)));
    const eyes = { x: rider.x, y: rider.y + 1.2, z: rider.z };
    this.alone = d > 55 ? this.alone + dt : 0;

    const ashore = otters.some((o) => o.mood === 'ashore');
    if (ashore && !this.leaving && ((d < tooClose(rider, 2.6, 0.62) && rider.speed > 1.2) || d < 1.1 || (rider.rang && d < 20))) {
      this.leaving = true;
      // The nearest to the water goes first and the others follow it in.
      const edge = (o: Otter): number => (o.body.x - s.x) * s.dx + (o.body.z - s.z) * s.dz;
      [...otters].sort((a, b) => edge(b) - edge(a)).forEach((o, i) => {
        o.wait = now + 0.12 + i * 0.27;
        o.behind = i * 1.15 + dice.between(-0.2, 0.2);
      });
      this.swum = 0;
      this.squeak = now;
    }
    // Once nobody can see them, they are back where they were.
    if (this.alone > 12 && otters.every((o) => o.mood === 'swim')) this.home(world);

    if (now > this.squeak && d < 30) {
      const o = dice.pick(otters);
      this.squeak = now + (this.leaving ? dice.between(0.5, 1.6) : dice.between(4, 12));
      if (o.dive <= 0) {
        o.body.call = 0.3;
        scene.say('otter-squeak', o.body.x, o.body.m.y + 0.2, o.body.z);
      }
    }
    if (otters.some((o) => o.mood === 'swim')) this.swum += dt * 1.15;

    for (const o of otters) {
      const { body } = o;
      const { m } = body;
      o.sinceSplash += dt;
      if (o.mood === 'ashore') {
        body.wet = Math.max(0, body.wet - dt * 0.006);
        const mine = Math.hypot(body.x - rider.x, body.z - rider.z);
        const lying = body.hold === OTTER_HOLDS.roll;
        body.watch = mine < 12 && !lying ? eyes : null;
        if (this.leaving && now > o.wait) {
          o.mood = 'run';
          const along = clamp((body.x - s.x) * -s.dz + (body.z - s.z) * s.dx, -1.6, 1.6) * 0.8;
          const lip = s.edge - 0.12;
          body.quick = 12;
          body.hold = OTTER_HOLDS.walk;
          body.walk(3.1, { x: s.x + s.dx * lip - s.dz * along, z: s.z + s.dz * lip + s.dx * along });
          body.watch = null;
        } else if (this.leaving) {
          body.quick = 9;
          body.hold = OTTER_HOLDS.stand;
        } else if (!body.moving && (o.until -= dt) < 0) this.busy(o, world);
        else if (!body.moving && body.hold === OTTER_HOLDS.walk) body.hold = OTTER_HOLDS.stand;
        // Someone stops to look, and one after another stands up to look back.
        if (!this.leaving && rider.still > 0.8 && mine < 11 && !body.moving && dice.chance(dt * 0.16)) {
          body.hold = OTTER_HOLDS.tall;
          body.face = yawTo(rider.x - body.x, rider.z - body.z);
          o.until = dice.between(3, 6);
        }
        if (lying) m.roll = Math.sin(m.time * 6.5) * 0.22 * smooth(0.6, 0, m.time % 5 - 3.6);
        else m.roll += -m.roll * share(dt, 6);
        body.update(dt, scene);
      } else if (o.mood === 'run') {
        body.update(dt, scene);
        const along = (body.x - s.x) * s.dx + (body.z - s.z) * s.dz;
        if (along > s.edge - 0.55 || !body.moving) {
          o.mood = 'leap';
          o.fall = 2.3;
          [o.vx, o.vz] = [s.dx * 2.5, s.dz * 2.5];
          body.path = [];
          body.hold = OTTER_HOLDS.swim;
          body.quick = 9;
        }
      } else if (o.mood === 'leap') {
        o.fall -= GRAVITY * dt;
        m.x += o.vx * dt;
        m.z += o.vz * dt;
        m.y += o.fall * dt;
        m.yaw += angleTo(m.yaw, yawTo(o.vx, o.vz)) * share(dt, 9);
        m.pitch += (clamp(Math.atan2(o.fall, 2.5), -1.1, 0.5) - m.pitch) * share(dt, 9);
        this.glide(body, dt);
        body.shade = 0.5 * smooth(1.2, 0, m.y - body.ground);
        if (m.y < WATER - DRAUGHT * body.m.scale) {
          o.mood = 'swim';
          scene.splash(m.x, m.z, body.m.scale);
          scene.say('splash', m.x, WATER, m.z);
          o.sinceSplash = 0;
          o.dive = o.whole = dice.between(1.4, 2.2);
        }
      } else this.swims(o, dt, scene, d);
    }
    if (this.leaving && otters.every((o) => o.mood === 'swim')) this.leaving = false;
  }

  /** The parts of a walker's update that matter off its feet. */
  private glide(body: Walker, dt: number): void {
    const { m } = body;
    m.gait = 0;
    body.speed = 0;
    // Stands still where it is, so that only its head, eyes and attitude change.
    const [x, y, z] = [m.x, m.y, m.z];
    body.update(dt, NOWHERE);
    [m.x, m.y, m.z] = [x, y, z];
  }

  private swims(o: Otter, dt: number, scene: Scene, near: number): void {
    const { dice } = this;
    const { body } = o;
    const { m } = body;
    body.wet = 1;
    body.hold = OTTER_HOLDS.swim;
    const far = this.swum - o.behind;
    const [to, on] = [this.onLap(far), this.onLap(far + 0.9)];
    const l = Math.hypot(on.x - to.x, on.z - to.z) || 1;
    const [ux, uz] = [(on.x - to.x) / l, (on.z - to.z) / l];
    const wave = Math.sin(m.time * 0.5 + body.own * 9) * 0.25 + o.beside;
    const [tx, tz] = [to.x - uz * wave - m.x, to.z + ux * wave - m.z];
    const off = Math.hypot(tx, tz) || 1;
    // Heads for its place in the line, no faster than an otter can swim.
    const pace = Math.min(2.4, 1.15 * smooth(-0.6, 0.4, off) + off * 0.7);
    const [gx, gz] = off > 0.8 ? [tx / off, tz / off] : [ux, uz];
    const turn = angleTo(m.yaw, yawTo(gx, gz));
    m.yaw += clamp(turn, -dt * 2.6, dt * 2.6);
    m.bend += (clamp(turn * 0.5, -0.45, 0.45) - m.bend) * share(dt, 5);
    const go = Math.max(0.3, Math.cos(turn)) * pace * dt;
    m.x += -Math.sin(m.yaw) * go;
    m.z += -Math.cos(m.yaw) * go;

    if (o.dive > 0) {
      o.dive -= dt;
      if (o.dive <= 0 && near < 40) scene.splash(m.x, m.z, 0.3 * body.m.scale);
    } else if (dice.chance(dt * 0.07)) {
      o.dive = o.whole = dice.between(2, 4);
      scene.splash(m.x - Math.sin(m.yaw) * 0.3, m.z - Math.cos(m.yaw) * 0.3, 0.28 * body.m.scale);
    }
    const down = o.dive > 0 ? smooth(0, 0.5, o.whole - o.dive + (o.sinceSplash < 1.5 ? 0.5 : 0)) * smooth(0, 0.6, o.dive) : 0;
    const under = WATER - DRAUGHT * body.m.scale - down * 0.6 + Math.sin(m.time * 2.1) * 0.012;
    const before = m.y;
    m.y += (under - m.y) * share(dt, 7);
    m.pitch += (clamp((m.y - before) / Math.max(dt, 0.001), -1, 1) * 0.7 - m.pitch) * share(dt, 6);
    m.roll += -m.roll * share(dt, 5);
    body.watch = null;
    // Paddles below, and the tail works from side to side.
    m.wag = 0.32;
    m.wagSpeed = 7;
    const y = m.y;
    this.glide(body, dt);
    m.y = y;
    body.ground = WATER;
    body.swim = m.time;
    body.shade = 0.85 * (1 - smooth(0.1, 0.5, down)) * Math.min(1, o.sinceSplash);
  }

  /** Back on land, for the next visitor. */
  private home(world: Ground): void {
    this.leaving = false;
    for (const o of this.otters) {
      const { body } = o;
      const at = this.place(world, this.otters.indexOf(o));
      Object.assign(body.m, { x: at.x, y: at.y, z: at.z, pitch: 0, roll: 0, wag: 0, wagSpeed: 1.2, bend: 0, yaw: this.dice.roll() * TAU });
      body.ground = at.y;
      body.swim = 0;
      body.shade = 0.5;
      body.path = [];
      body.speed = 0;
      body.wet = 0.8;
      o.mood = 'ashore';
      this.busy(o, world);
    }
  }
}
const NOWHERE = { world: { groundAt: () => null } };
