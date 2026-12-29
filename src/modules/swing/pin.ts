import { Vector3, type PerspectiveCamera } from 'three';
import { element } from '../screens/element.ts';

/** Pixels that stay clear of it: the card and the map above, the thumbs below. */
const CLEAR = { top: 118, side: 52, bottom: 0.4 };
/** The same on a screen that is held sideways. */
const FLAT = { height: 480, top: 84, bottom: 0.45 };
/** Pixels that the large button for the missions takes below the card. */
const BUTTON = 48;
/** Half its height with its tip and a little air, in pixels. */
const HALF = 24;
/** From this far round, in radians, the other side is just as near. Then it stays on its side. */
const BEHIND = 2.6;

const metres = (away: number): string => (away < 1000 ? `${Math.round(away / 10) * 10} m` : `${(away / 1000).toFixed(1)} km`);

/**
 * How far it is, written in the city itself, right above the place. When the place is out of view,
 * it waits at the edge on that side and points there.
 */
export class Pin {
  readonly element: HTMLElement;
  private readonly far = element('span', '');
  private readonly tip = element('i', '');
  private readonly on = new Vector3();
  private side = 1;
  /** How far it has moved out of the friend's way: 0 not at all, 1 all the way. */
  private moved = 0;

  constructor() {
    this.element = element('p', 'swing-pin', { hidden: true }, this.tip, this.far);
    this.element.setAttribute('aria-hidden', 'true');
  }

  hide(): void {
    this.element.hidden = true;
  }

  /** `turn` is how far round from the way ahead it is, clockwise. `large` is whether the button for the missions is there, `other` the friend's otter on the screen, `say` what it says instead of the metres. */
  update(camera: PerspectiveCamera, place: Readonly<Vector3>, away: number, turn: number, large: boolean, other: { x: number; top: number; bottom: number } | null, say: string | null = null): void {
    const [w, h] = [innerWidth, innerHeight];
    const flat = h < FLAT.height;
    const [top, bottom] = [(flat ? FLAT.top : CLEAR.top) + (large ? BUTTON : 0), h * (1 - (flat ? FLAT.bottom : CLEAR.bottom))];
    camera.updateMatrixWorld();
    const { on } = this;
    on.copy(place).applyMatrix4(camera.matrixWorldInverse);
    const ahead = on.z < -camera.near;
    on.applyMatrix4(camera.projectionMatrix);
    let x = (on.x * 0.5 + 0.5) * w;
    let y = (0.5 - on.y * 0.5) * h;
    let points = Math.PI;
    if (!ahead || x < CLEAR.side || x > w - CLEAR.side) {
      const round = Math.atan2(Math.sin(turn), Math.cos(turn));
      if (Math.abs(round) < BEHIND) this.side = Math.sign(round) || 1;
      x = this.side > 0 ? w - CLEAR.side : CLEAR.side;
      y = top + (bottom - top) * 0.5;
      points = this.side * Math.PI * 0.5;
    } else if (y < top) {
      // Its tip goes up only if that is really where it is.
      if (y < top - 40) points = 0;
      y = top;
    } else y = Math.min(y, bottom);
    // The friend is often on the way to the same place. Both have to be seen, so it goes above them, or else below.
    let clear = y;
    if (other && points !== 0 && Math.abs(other.x - x) < 80 && y > other.top - HALF && y < other.bottom + HALF) {
      clear = other.top - HALF >= top ? other.top - HALF : other.bottom + HALF;
    }
    this.moved = clear === y ? 0 : this.moved + (1 - this.moved) * 0.3;
    y += (clear - y) * this.moved;
    const words = say ?? metres(away);
    if (words !== this.far.textContent) this.far.textContent = words;
    this.element.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
    this.tip.style.transform = `rotate(${points.toFixed(2)}rad)`;
    this.element.classList.toggle('swing-aside', Math.abs(points) === Math.PI * 0.5);
    // The otter is there, or what it is about to fly into.
    this.element.classList.toggle('swing-faint', Math.abs(x - w / 2) < 70 && y > h * 0.42 && y < h * 0.75);
    this.element.hidden = false;
  }
}
