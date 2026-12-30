import type { AppContext } from '../../core/module.ts';
import { settle } from '../../core/taps.ts';
import { boxFov, boxIn } from '../photo/shapes.ts';
import { CameraRig } from '../photo/rig.ts';
import { element } from '../screens/element.ts';
import { ASPECT, type View } from './code.ts';
import { canBeFound } from './start.ts';

/** How much closer for each step of a mouse wheel. */
const WHEEL = 0.0015;

/** The world stands still, and one looks round for a corner that a friend has to find. */
export class Framer {
  readonly element: HTMLElement;
  private readonly app: AppContext;
  private readonly rig: CameraRig;
  private readonly box = element('div', 'spot-box');
  private readonly note = element('p', 'spot-note');
  private readonly send = element('button', 'screens-go', { type: 'button', textContent: 'Send this corner' });
  private readonly back = element('button', 'screens-quiet', { type: 'button', textContent: 'Cancel' });
  private release: (() => void) | null = null;

  /** `give` sends the link and says how that went. */
  constructor(app: AppContext, give: (view: View) => Promise<string>) {
    this.app = app;
    this.rig = new CameraRig(app.world);
    const catcher = element('div', 'spot-catcher');
    this.listen(catcher);
    this.note.setAttribute('role', 'status');
    this.element = element(
      'section', 'spot-framer', { hidden: true },
      catcher, element('div', 'spot-window', {}, this.box),
      element('div', 'spot-words', {}, element('h2', '', { textContent: 'Hide a corner for a friend' }), this.note),
      element('div', 'spot-buttons', {}, this.send, this.back),
    );
    this.element.setAttribute('aria-label', 'Hide a corner for a friend');
    this.back.onclick = () => this.close();
    this.send.onclick = () => {
      const view = this.view();
      if (!canBeFound(app.world, view.x, view.z)) {
        this.note.textContent = 'Nobody on a bike could get here. Move a little closer to a street or a path first.';
        return;
      }
      void give(view).then((words) => {
        if (!words) return;
        this.note.textContent = words;
        this.back.textContent = 'Done';
      });
    };
    app.hud.append(this.element);
    addEventListener('resize', () => this.fit());
    addEventListener('keydown', (e) => {
      if (!this.release) return;
      // Nothing else of the ride may answer meanwhile.
      if (e.key !== 'Tab' && e.key !== 'Enter' && e.key !== ' ') e.stopImmediatePropagation();
      if (e.key === 'Escape') this.close();
    }, { capture: true });
  }

  get open(): boolean {
    return this.release !== null;
  }

  show(): void {
    if (this.release) return;
    const { app } = this;
    const holds = [app.holdStill(), app.holdControls()];
    // Nobody in front of the camera: neither the rider nor the otter is in the friend's picture.
    const hidden = [app.scene.getObjectByName('bike'), window.swing?.otter.group].filter((o) => o?.visible);
    for (const o of hidden) o!.visible = false;
    this.rig.pickUp(app.camera, app.rider);
    document.body.classList.add('photo-open');
    this.note.textContent = 'Drag to look round. Pinch or scroll to zoom. The fewer clues, the harder it is.';
    this.back.textContent = 'Cancel';
    this.element.hidden = false;
    this.fit();
    settle(this.element);
    this.release = () => {
      for (const o of hidden) o!.visible = true;
      for (const hold of holds) hold();
    };
  }

  close(): void {
    if (!this.release) return;
    this.release();
    this.release = null;
    this.element.hidden = true;
    document.body.classList.remove('photo-open');
    settle(this.app.hud);
  }

  update(): void {
    if (this.release) this.rig.apply(this.app.camera);
  }

  view(): View {
    const { x, y, z } = this.rig.position;
    const { heading, pitch } = this.rig;
    return { x, y, z, heading, pitch, fov: boxFov(this.rig.fov, { width: innerWidth, height: innerHeight }, this.size()) };
  }

  private size(): { width: number; height: number } {
    return boxIn({ width: innerWidth, height: innerHeight }, ASPECT);
  }

  private fit(): void {
    const { width, height } = this.size();
    Object.assign(this.box.style, { width: `${width}px`, height: `${height}px` });
  }

  private listen(catcher: HTMLElement): void {
    const fingers = new Map<number, { x: number; y: number }>();
    const spread = (): number => {
      const [a, b] = [...fingers.values()];
      return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
    };
    catcher.addEventListener('pointerdown', (e) => {
      if (fingers.size === 2) return;
      catcher.setPointerCapture(e.pointerId);
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    });
    catcher.addEventListener('pointermove', (e) => {
      const finger = fingers.get(e.pointerId);
      if (!finger) return;
      const before = spread();
      const [dx, dy] = [e.clientX - finger.x, e.clientY - finger.y];
      Object.assign(finger, { x: e.clientX, y: e.clientY });
      if (fingers.size === 1) this.rig.look(-dx, -dy);
      else if (before > 0) this.rig.zoom(spread() / before);
    });
    for (const type of ['pointerup', 'pointercancel'] as const) catcher.addEventListener(type, (e) => fingers.delete(e.pointerId));
    catcher.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.rig.zoom(Math.exp(-Math.max(-120, Math.min(120, e.deltaY)) * WHEEL));
    }, { passive: false });
  }
}
