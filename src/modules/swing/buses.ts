import type { Vector3 } from 'three';
import { drawGuests, takeAway, vehicles, type Guest } from '../traffic/index.ts';
import { KINDS } from '../traffic/catalogue.ts';
import { spot, type Bus } from './bus.ts';
import type { Deck } from './physics.ts';

/** Metres within which the roofs of buses count. */
const NEAR = 60;
/** Metres that the bus of a race keeps behind others, and seconds until whoever holds it up gives way. */
const GAP = 3;
const PATIENCE = 2.5;
/** Metres past the side of a bus that count as close, seconds until the same one counts again, and how fast one has to be. */
const CLOSE = 5.5;
const AGAIN = 12;
const FAST = 14;
const { length, width, height } = KINDS.decker;

/** The bus of a race, and what the otter can do with all the others: land on them, and fly close past them. */
export class Buses {
  /** Metres that the bus of the race has free ahead. */
  room = Infinity;
  decks: Deck[] = [];
  private held = 0;
  private readonly guest: Guest = {
    kind: 'decker', x: 0, y: 0, z: 0, heading: 0, pitch: 0, length, width, height, speed: 0, accel: 0, nod: 0, steer: 0, rolled: 0,
    // Red among all the green ones.
    signal: 0, free: false, picture: 5, r: 0.42, g: 0.012, b: 0.02, away: 0,
  };
  private readonly buzzed = new Map<unknown, number>();
  private readonly front = spot();
  private readonly back = spot();
  private racing = false;
  private time = 0;

  /** Where the bus of the race is, for its sign over the street. */
  get where(): Readonly<Guest> | null {
    return this.racing ? this.guest : null;
  }

  update(dt: number, bus: Bus | null, p: Readonly<Vector3>): void {
    this.time += dt;
    this.drive(dt, bus, p);
    const near: Deck[] = [];
    const list = bus ? [...vehicles(), this.guest] : vehicles();
    for (const v of list) {
      if ((v.kind !== 'bus' && v.kind !== 'decker') || Math.abs(v.x - p.x) > NEAR || Math.abs(v.z - p.z) > NEAR) continue;
      near.push({ of: v, ride: 'bus', x: v.x, z: v.z, top: v.y + v.height, heading: v.heading, length: v.length, width: v.width, speed: v.speed });
    }
    this.decks = near;
  }

  /** Whether the otter has just flown close past a bus on the move. */
  buzz({ x, y, z }: Readonly<Vector3>, speed: number): boolean {
    if (speed < FAST) return false;
    for (const deck of this.decks) {
      if (deck.speed < 1 || y > deck.top + CLOSE || this.time - (this.buzzed.get(deck.of) ?? -Infinity) < AGAIN) continue;
      const [dx, dz] = [x - deck.x, z - deck.z];
      const along = Math.abs(dx * Math.sin(deck.heading) - dz * Math.cos(deck.heading)) - deck.length / 2;
      const across = Math.abs(dx * Math.cos(deck.heading) + dz * Math.sin(deck.heading)) - deck.width / 2;
      if (Math.max(along, across) > CLOSE) continue;
      this.buzzed.set(deck.of, this.time);
      return true;
    }
    return false;
  }

  /** Metres to the side of the nearest bus, or 0 inside one. */
  gap({ x, y, z }: Readonly<Vector3>): number {
    let least = Infinity;
    for (const deck of this.decks) {
      const [dx, dz] = [x - deck.x, z - deck.z];
      const along = Math.abs(dx * Math.sin(deck.heading) - dz * Math.cos(deck.heading)) - deck.length / 2;
      const across = Math.abs(dx * Math.cos(deck.heading) + dz * Math.sin(deck.heading)) - deck.width / 2;
      least = Math.min(least, Math.hypot(Math.max(0, along), Math.max(0, across), Math.max(0, y - deck.top)));
    }
    return least;
  }

  rest(): void {
    this.buzzed.clear();
    this.decks = [];
    if (this.racing) drawGuests([]);
    this.racing = false;
  }

  private drive(dt: number, bus: Bus | null, p: Readonly<Vector3>): void {
    if (!bus) {
      this.room = Infinity;
      if (this.racing) drawGuests([]);
      this.racing = false;
      return;
    }
    const { guest, front, back } = this;
    // Between its two axles, so that it doesn't cut the corners.
    bus.place(bus.s + KINDS.decker.front, front);
    bus.place(bus.s - KINDS.decker.rear, back);
    const [dx, dy, dz] = [front.x - back.x, front.y - back.y, front.z - back.z];
    const heading = Math.hypot(dx, dz) > 0.5 ? Math.atan2(dx, -dz) : front.heading;
    const turn = Math.atan2(Math.sin(front.heading - heading), Math.cos(front.heading - heading));
    Object.assign(guest, {
      x: (front.x + back.x) / 2, y: (front.y + back.y) / 2, z: (front.z + back.z) / 2, heading, pitch: Math.atan2(dy, Math.hypot(dx, dz)),
      speed: bus.speed, accel: bus.accel, nod: bus.accel, steer: Math.max(-1, Math.min(1, turn * 1.6)), signal: bus.dwell > 0 ? -1 : 0,
    });
    guest.rolled += (bus.speed * dt) / 2;
    guest.away = Math.hypot(guest.x - p.x, guest.z - p.z);
    if (!this.racing) drawGuests([guest]);
    this.racing = true;
    this.keepBehind(dt);
  }

  private keepBehind(dt: number): void {
    const { guest } = this;
    const [sin, cos] = [Math.sin(guest.heading), Math.cos(guest.heading)];
    let first: { room: number; who: ReturnType<typeof vehicles>[number] } | null = null;
    for (const v of vehicles()) {
      const [dx, dz] = [v.x - guest.x, v.z - guest.z];
      const ahead = dx * sin - dz * cos;
      const aside = Math.abs(dx * cos + dz * sin);
      if (aside > (v.width + width) / 2 + 0.2 || Math.abs(v.y - guest.y) > 3) continue;
      const room = ahead - (v.length + length) / 2;
      // Already in the same place, as when the race begins.
      if (Math.abs(ahead) < (v.length + length) / 2) {
        takeAway(v);
        break;
      }
      if (ahead > 0 && room < 40 && (!first || room < first.room)) first = { room, who: v };
    }
    this.room = first ? Math.max(0, first.room - GAP) : Infinity;
    this.held = first && first.room < 9 && guest.speed < 3 ? this.held + dt : 0;
    if (!first || this.held < PATIENCE) return;
    this.held = 0;
    takeAway(first.who);
  }
}
