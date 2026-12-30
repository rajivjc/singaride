import { type PerspectiveCamera, Vector3 } from 'three';
import { steadyView } from '../../core/steady.ts';
import { street, type Beast } from './beast.ts';
import type { SwingInput, SwingPhysics } from './physics.ts';

/** Where the camera goes, from the place on its back: metres ahead, to the right and above the street. Then what it looks at. */
const FROM = { ahead: 18.5, aside: 7.2, up: 3.4 };
const TO = { ahead: 4.5, aside: 1.6, up: 2.3 };
/** On a phone held upright there is less room at the sides. */
const TALL = { ahead: 21, aside: 6.4, up: 5.6 };
/** While it walks towards the camera, before the start: further away, as the cart is still up on its back, and lower, so that it looks as large as it is. */
const COMES = { ahead: 24, aside: 5.6, up: 2.1 };
/** Low, as the words of the mission are in the middle of the screen. */
const COMES_TO = { ahead: 3, aside: 0, up: 1.8 };
/** The same on a phone held upright. */
const COMES_TALL = { ahead: 29, aside: 5, up: 2.4 };
const COMES_TO_TALL = { ahead: 3, aside: 0, up: 0 };
/** Where the otter stands for the picture if it isn't on its back: beside its head, on the camera's side. From the other side it runs round the snout. */
const STANDS = { ahead: 9.5, aside: 4.2 };
const ROUND = { ahead: 14, aside: -1 };
/** Beside the camera, just out of its picture. Whoever is still far behind on the other side, where the lizard hides them, comes in from here. */
const ENTERS = { ahead: 19.5, aside: 8, behind: 7 };
/** Seconds on the way there, and back. */
const GOES = 1.7;
const RETURNS = 0.7;

/** The camera shows the lizard from the front: who the thief is before the start, and with its cart and whoever saved it at the end. */
export class Portrait {
  private share = 0;
  private readonly from = new Vector3();
  private readonly to = new Vector3();
  private readonly ahead = new Vector3();
  private readonly middle = new Vector3();
  private readonly spot = new Vector3();

  rest(): void {
    this.share = 0;
  }

  /** The picture is of the lizard, so nothing that points elsewhere belongs in it. */
  get on(): boolean {
    return this.share > 0;
  }

  /** The otter runs to its place beside the lizard by itself, and turns to the camera. `moved` is called when it is suddenly somewhere else. */
  pose(dt: number, beast: Beast, physics: SwingPhysics, moved: () => void): SwingInput {
    const { position: p } = physics;
    const { s } = beast.look;
    const heading = street(s, 0, this.spot);
    const [x, z] = [p.x - this.spot.x, p.z - this.spot.z];
    const aside = x * Math.cos(heading) + z * Math.sin(heading);
    const ahead = x * Math.sin(heading) - z * Math.cos(heading);
    if (this.share >= 1 && aside <= 1 && ahead < ENTERS.behind) {
      street(s + ENTERS.ahead, ENTERS.aside, this.spot);
      p.x = this.spot.x;
      p.z = this.spot.z;
      physics.velocity.set(0, 0, 0);
      moved();
      return { x: 0, z: 0, hold: false };
    }
    // On the left it first goes along its side, and then round the snout.
    if (aside > 1 || ahead > ROUND.ahead - 1) street(s + STANDS.ahead, STANDS.aside, this.spot);
    else street(s + ROUND.ahead, ahead < STANDS.ahead ? Math.min(aside, -3) : ROUND.aside, this.spot);
    const [dx, dz] = [this.spot.x - p.x, this.spot.z - p.z];
    const far = Math.hypot(dx, dz);
    if (far > 0.7) return { x: dx / far, z: dz / far, hold: false };
    const turn = Math.atan2(this.from.x - p.x, p.z - this.from.z) - physics.heading;
    physics.heading += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-8 * dt));
    return { x: 0, z: 0, hold: false };
  }

  /** Right in front of it, without a way there. The next `update` goes back at once. */
  introduce(beast: Beast, camera: PerspectiveCamera): void {
    const tall = camera.aspect < 0.8;
    this.aim(beast, tall ? COMES_TALL : COMES, tall ? COMES_TO_TALL : COMES_TO);
    camera.position.copy(this.from);
    camera.lookAt(this.to);
  }

  /** `beast` is whom to look at, or null for the way back to the otter. The camera is where it would be without this. */
  update(dt: number, beast: Beast | null, camera: PerspectiveCamera): void {
    if (beast) {
      this.aim(beast, camera.aspect < 0.8 ? TALL : FROM, TO);
      street(beast.look.s, 0, this.middle);
    }
    const change = beast ? dt / GOES : -dt / RETURNS;
    this.share = steadyView.on ? Number(beast !== null) : Math.min(1, Math.max(0, this.share + change));
    const { share, ahead, middle, from } = this;
    if (share === 0) return;
    const t = share * share * (3 - 2 * share);
    const { position } = camera;
    // What it looks at now, as far away as what it will look at.
    camera.getWorldDirection(ahead).multiplyScalar(12).add(position).lerp(this.to, Math.min(1, t * 1.6));
    // Round it on its right, close by until it is past its head, as there are trees along the road.
    const [x, z] = [position.x - middle.x, position.z - middle.z];
    const [toX, toZ] = [from.x - middle.x, from.z - middle.z];
    const starts = Math.atan2(z, x);
    let turn = Math.atan2(toZ, toX) - starts;
    if (turn > 0) turn -= 2 * Math.PI;
    const angle = starts + turn * t;
    const far = Math.hypot(x, z) + (Math.hypot(toX, toZ) - Math.hypot(x, z)) * t * t;
    position.set(middle.x + Math.cos(angle) * far, position.y + (from.y - position.y) * t, middle.z + Math.sin(angle) * far);
    camera.lookAt(ahead);
  }

  private aim(beast: Beast, from: typeof FROM, to: typeof TO): void {
    street(beast.look.s + from.ahead, from.aside, this.from);
    this.from.y += from.up;
    street(beast.look.s + to.ahead, to.aside, this.to);
    this.to.y += to.up;
  }
}
