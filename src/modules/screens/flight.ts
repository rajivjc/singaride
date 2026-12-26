import { CatmullRomCurve3, type PerspectiveCamera, Quaternion, Vector3, Matrix4 } from 'three';

/** Seconds to go once round the bay. */
const LAP = 84;
/** Seconds from pressing the button to holding the handlebar: at least this, and longer from far away. */
const LANDING = 4;
/** Seconds to get going after hanging still. */
const TAKE_OFF = 7;
/** Share of its usual pace at which it drifts while it hangs still. */
const DRIFT = 0.05;
const METRES_PER_SECOND = 220;
/** The last part of the landing is straight down, so nobody sees the rider from behind. */
const DROP = 46;
/** Clears the towers and trees on the way. */
const HOP = 55;
/** Degrees. A longer lens than the ride's makes the towers stand taller. */
const FOV = 44;
/** On a tall phone the view widens until at least this much fits across. */
const MIN_ACROSS = 42;

/** Radians to look aside, for a square window. Wider ones have more room to use. */
const BESIDE = 0.105;
/** Radians to look down in a tall window, where the words fill the lower half. */
const ABOVE = 0.2;

/** Where the camera is and what it looks at, in world metres. It passes them evenly. */
const SHOTS: { from: [number, number, number]; to: [number, number, number] }[] = [
  { from: [470, 8, 50], to: [1080, 90, 390] }, // over the water by the Merlion, towards Marina Bay Sands
  { from: [590, 16, 150], to: [1085, 95, 385] },
  { from: [730, 40, 160], to: [1040, 80, 290] },
  { from: [840, 74, 10], to: [860, 50, 340] },
  { from: [850, 100, -120], to: [430, 85, 420] }, // the skyline of Raffles Place
  { from: [710, 118, -210], to: [230, 80, 400] },
  { from: [510, 108, -200], to: [220, 45, 260] }, // above the domes of the Esplanade
  { from: [390, 66, -120], to: [520, 30, 250] },
  { from: [400, 26, -30], to: [900, 66, 350] },
];

/**
 * Tiles and shadows load around the rider, so the rider's place is taken by this for a while.
 * It is near enough to the start that the streets there stay loaded for the landing, and near
 * enough to the bay to show both shores.
 */
export const LOAD_AROUND = { x: 520, z: -30 };

const smooth = (t: number): number => t * t * t * (t * (t * 6 - 15) + 10);
const degrees = (radians: number): number => (radians * 180) / Math.PI;

/** The lens for the shape of the window. */
export function flightFov(aspect: number): number {
  const needed = degrees(2 * Math.atan(Math.tan((MIN_ACROSS * Math.PI) / 360) / aspect));
  return Math.min(74, Math.max(FOV, needed));
}

/** Circles Marina Bay until told to land, then comes down to wherever the ride's own camera is. */
export class Flight {
  private readonly from = new CatmullRomCurve3(SHOTS.map((s) => new Vector3(...s.from)), true, 'centripetal');
  private readonly to = new CatmullRomCurve3(SHOTS.map((s) => new Vector3(...s.to)), true, 'centripetal');
  private time = 0;
  /** 0 while it hangs almost still, 1 once under way. */
  private going = 0;
  /** Set to false to get going. Whatever makes a frame slow doesn't show in a picture that hardly moves. */
  waiting = false;
  private landing: { t: number; seconds: number | null; position: Vector3; turn: Quaternion; fov: number } | null = null;
  private readonly target = new Vector3();
  private readonly matrix = new Matrix4();
  private readonly a = new Vector3();
  private readonly b = new Vector3();
  private readonly turn = new Quaternion();

  get isLanding(): boolean {
    return this.landing !== null;
  }

  /** How far the landing has come, from 0 to 1. */
  get landed(): number {
    return this.landing ? smooth(Math.min(1, this.landing.t)) : 0;
  }

  land(camera: PerspectiveCamera): void {
    this.landing ??= {
      t: 0, seconds: null, position: camera.position.clone(), turn: camera.quaternion.clone(), fov: camera.fov,
    };
  }

  /** Seconds the landing still takes if it goes on as in the first `seconds` on the clock. Slow devices need far longer than planned. */
  landsIn(seconds: number): number {
    const t = this.landing?.t ?? 0;
    return t > 0 ? (seconds * (1 - t)) / t : Infinity;
  }

  /** Goes straight to the handlebar. */
  finish(): void {
    if (this.landing) this.landing.t = 1;
  }

  /** Call after the ride's camera has moved. Returns false once the flight is over. */
  update(dt: number, camera: PerspectiveCamera): boolean {
    if (this.landing) return this.comeDown(dt, camera, this.landing);
    const u = (this.time / LAP) % 1;
    if (!this.waiting) this.going = Math.min(1, this.going + dt / TAKE_OFF);
    this.time += dt * (DRIFT + (1 - DRIFT) * smooth(this.going));
    this.from.getPoint(u, camera.position);
    this.to.getPoint(u, this.target);
    camera.quaternion.setFromRotationMatrix(this.matrix.lookAt(camera.position, this.target, camera.up));
    this.setFov(camera, flightFov(camera.aspect));
    // The start screen's words are at the bottom left, so show the city beside or above them.
    if (camera.aspect > 1) camera.rotateY(BESIDE * camera.aspect);
    else camera.rotateX(-ABOVE);
    return true;
  }

  private comeDown(dt: number, camera: PerspectiveCamera, start: NonNullable<Flight['landing']>): boolean {
    start.seconds ??= LANDING + start.position.distanceTo(camera.position) / METRES_PER_SECOND;
    start.t += dt / start.seconds;
    if (start.t >= 1) return false;
    const t = smooth(start.t);
    const s = 1 - t;
    // A curve that climbs from where it was, and arrives from straight above.
    const end = camera.position;
    this.a.copy(start.position).lerp(end, 0.2).setY(Math.max(start.position.y, end.y) + HOP);
    this.b.copy(end).setY(end.y + DROP);
    end.multiplyScalar(t ** 3)
      .addScaledVector(start.position, s ** 3)
      .addScaledVector(this.a, 3 * s * s * t)
      .addScaledVector(this.b, 3 * s * t * t);
    this.turn.copy(camera.quaternion);
    camera.quaternion.slerpQuaternions(start.turn, this.turn, smooth(Math.min(1, start.t * 1.25)));
    this.setFov(camera, start.fov + (camera.fov - start.fov) * t);
    return true;
  }

  private setFov(camera: PerspectiveCamera, fov: number): void {
    if (Math.abs(camera.fov - fov) < 0.001) return;
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
}
