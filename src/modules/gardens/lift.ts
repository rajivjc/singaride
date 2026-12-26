import type { AppContext } from '../../core/module.ts';
import { GROUND, LIFT, PAVING, SKYWAY, SKYWAY_ENDS, landing } from './layout.ts';

/** Seconds for the ride, half of it with the picture faded out. */
const RIDE = 2.4;

export interface Stop {
  /** Rolling this near to the doors calls the lift. */
  x: number;
  z: number;
  y: number;
  /** Where the bike comes out at the other end, facing away from the doors. */
  to: { x: number; y: number; z: number; heading: number };
}

function stops(): Stop[] {
  return SKYWAY_ENDS.flatMap((tree) => {
    const [ux, uz] = tree.lift!;
    const [door] = landing(tree);
    const foot = GROUND + PAVING;
    const low = { x: tree.x + ux * (LIFT.back + 1.4), z: tree.z + uz * (LIFT.back + 1.4) };
    const high = { x: door[0] + ux * 1, z: door[1] + uz * 1 };
    const out = Math.atan2(ux, -uz);
    // Upstairs the rider comes out on the ring, already turned along it.
    const ring = { x: tree.x + ux * SKYWAY.ring, z: tree.z + uz * SKYWAY.ring };
    return [
      { ...low, y: foot, to: { ...ring, y: SKYWAY.y, heading: out + Math.PI / 2 } },
      { ...high, y: SKYWAY.y, to: { x: tree.x + ux * 9.5, y: foot, z: tree.z + uz * 9.5, heading: out } },
    ];
  });
}

/** Rides the lift when the bike rolls up to its doors. */
export class Lift {
  private readonly stops: Stop[];
  private readonly shade = document.createElement('div');
  private ride: { stop: Stop; time: number; moved: boolean; release: () => void } | null = null;
  /** The bike has to leave the doors before they open again. */
  private armed = true;

  constructor(app: AppContext, at: Stop[] = stops()) {
    this.stops = at;
    this.shade.className = 'gardens-lift';
    this.shade.setAttribute('aria-hidden', 'true');
    app.hud.append(this.shade);
  }

  update(dt: number, app: AppContext): void {
    const { x, y, z } = app.rider.position;
    if (!this.ride) {
      const stop = this.stops.find((s) => Math.hypot(s.x - x, s.z - z) < 1.15 && Math.abs(s.y - y) < 1);
      if (!stop) this.armed = true;
      else if (this.armed) {
        this.armed = false;
        this.ride = { stop, time: 0, moved: false, release: app.holdControls() };
      }
      return;
    }
    const { ride } = this;
    ride.time += dt;
    if (!ride.moved && ride.time > RIDE / 2) {
      ride.moved = true;
      const { to } = ride.stop;
      app.requestSpawn(to.x, to.z, to.heading, to.y);
    }
    const t = Math.min(1, ride.time / RIDE);
    this.shade.style.opacity = String(Math.min(1, Math.sin(t * Math.PI) * 1.8));
    if (t < 1) return;
    ride.release();
    this.shade.style.opacity = '0';
    this.ride = null;
  }
}
