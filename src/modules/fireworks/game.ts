import { Vector3 } from 'three';
import type { AppContext } from '../../core/module.ts';
import { steadyView } from '../../core/steady.ts';
import { hub } from '../play/hub.ts';
import { createDialog } from '../screens/dialog.ts';
import { element } from '../screens/element.ts';
import { outing, type Outing } from '../swing/outing.ts';
import type { Goal } from '../swing/goals.ts';
import type { SwingPhysics } from '../swing/physics.ts';
import { keepLit } from './keep.ts';
import { RoofLights } from './lights.ts';
import { ROOFS, standsOn, Way, type Roof } from './roofs.ts';
import { BARGE, Show } from './show.ts';
import { FireworksSound } from './sound.ts';
import { Sparks } from './sparks.ts';
import { START } from './start.ts';
import './style.css';

const NAME = 'Light up the bay';
/** From this many roofs on it gets darker, so that it is night when the first shell goes up. */
const NIGHTFALL = 4;
/** Seconds from the last roof to the first shell, to look up. */
const HUSH = 1.6;
const NEWS = 5;
/** Sparks that burn at once, and the share of them in each burst, on slow devices and on fast ones. */
const SPARKS = { low: 2400, medium: 4200, high: 7000 };
const SHARES = { low: 0.55, medium: 1, high: 1.6 };
const BAY: Goal = { name: 'the bay', x: BARGE.x, y: 200, z: BARGE.z, own: true };

export interface Fireworks {
  /** From the first roof, wherever one is and whoever one is. */
  begin(): void;
}

/** A greeting around New Year. */
function wish(now = new Date()): string {
  const [month, day] = [now.getMonth(), now.getDate()];
  return (month === 11 && day === 31) || (month === 0 && day <= 2) ? 'Happy New Year, Singapore!' : 'Shiok! The whole bay is shining.';
}

export function createFireworks(app: AppContext): Fireworks {
  const sound = new FireworksSound(app.sound);
  let round: Round | null = null;

  class Round implements Outing {
    private readonly lights = new RoofLights();
    private readonly sparks = new Sparks(app.quality.pick(SPARKS));
    private show: Show | null = null;
    private next: Roof | null = ROOFS[0]!;
    private hush = 0;
    /** The otter is where it begins. Until then nothing counts. */
    private here = false;
    private readonly way = new Way();

    constructor() {
      // Both are ready long before the first of them is needed.
      app.scene.add(this.lights.group, this.sparks.mesh);
      this.way.update(0, ROOFS[0]!, new Vector3(START.x, 0, START.z));
    }

    get goal(): Goal | null {
      return this.next ? this.way.goal : BAY;
    }
    get leads(): boolean {
      return this.next !== null;
    }
    get lit(): number {
      return ROOFS.filter((roof) => this.lights.has(roof)).length;
    }
    get far(): string | null {
      return this.next ? this.way.words : null;
    }
    get job(): string {
      if (this.next) return `Land on ${this.next.name}`;
      return this.show ? 'Leap off and fly through them!' : 'Look at the bay';
    }
    get found(): string {
      if (!this.show) return `${this.lit} of ${ROOFS.length} roofs lit`;
      return this.show.met ? `Flew through ${this.show.met}` : 'The bay is yours';
    }

    arrived(): void {
      if (this.here) return;
      this.here = true;
      outing.say('Light six roofs round the bay. Then look up.', NEWS);
    }

    happening(): void {}

    update(dt: number, otter: Readonly<SwingPhysics>): void {
      const { position: p, velocity, mode } = otter;
      if (!this.here || dt <= 0) return;
      for (const roof of ROOFS) if (!this.lights.has(roof) && standsOn(roof, otter)) this.light(roof, p.x, p.z);
      const { next } = this;
      if (next) this.way.update(dt, next, p);
      this.lights.update(dt, next && this.way.goal, app.camera.position);
      if (next) return;
      if (this.hush > 0) {
        if ((this.hush -= dt) > 0) return;
        this.show = new Show(this.sparks, app.quality.pick(SHARES), steadyView.on || app.sound.gentle, Math.min(1, Math.max(0.4, app.camera.aspect / 1.4)), {
          opened: (at, wide) => sound.boom(at, wide, app.camera.position),
          through: () => sound.through(),
        });
      }
      const { show } = this;
      if (!show) return;
      show.update(dt, { position: p, velocity, flies: mode === 'air' || mode === 'rope' });
      if (show.over) this.finish(show.met);
    }

    private light(roof: Roof, x: number, z: number): void {
      this.lights.light(roof, x, z);
      const { lit } = this;
      sound.roof(lit - 1);
      if (lit >= NIGHTFALL && app.time.now === 'dusk') void app.time.set('night');
      // The way round goes on from there, and comes back for any that was left out.
      const from = ROOFS.indexOf(roof);
      this.next = [...ROOFS.slice(from + 1), ...ROOFS.slice(0, from)].find((other) => !this.lights.has(other)) ?? null;
      if (this.next) return outing.say(`${lit} of ${ROOFS.length}! Next: ${this.next.name}.`);
      this.hush = HUSH;
      keepLit();
      outing.say(wish(), NEWS);
    }

    private finish(met: number): void {
      this.show = null;
      this.hush = Infinity;
      // After this picture has been drawn.
      setTimeout(() => {
        if (round === this) over(met);
      });
    }

    /** The same sky once more, without the roofs. */
    encore(): void {
      this.hush = HUSH;
    }

    stop(): void {
      if (round !== this) return;
      round = null;
      outing.end();
      this.lights.dispose();
      this.sparks.dispose();
      hub.end('fireworks');
    }
  }

  const body = element('div', 'play-body fireworks-over');
  let window_: ReturnType<typeof createDialog> | null = null;
  let still: (() => void) | null = null;
  /** What the window is closed for. Just closing it ends the game, and the roofs go on shining until then. */
  let then: (() => void) | null = null;
  const over = (met: number): void => {
    if (!window_) {
      window_ = createDialog(app, 'play-dialog', NAME, body);
      window_.dialog.addEventListener('close', () => {
        still?.();
        still = null;
        const go = then ?? (() => round?.stop());
        then = null;
        go();
      });
    }
    const { dialog } = window_;
    const button = (look: string, textContent: string, go: () => void): HTMLButtonElement =>
      element('button', look, { type: 'button', textContent, onclick: () => {
        then = go;
        dialog.close();
      } });
    const more = button('screens-go', 'More fireworks', () => round?.encore());
    body.replaceChildren(
      element('p', 'fireworks-big', { textContent: met ? `You flew through ${met} ${met === 1 ? 'firework' : 'fireworks'}` : 'What a view!' }),
      element('p', '', { textContent: met ? 'And the whole bay looked up.' : 'Next time leap off the roof, and fly right through them.' }),
      more,
      button('screens-quiet', 'Light the roofs again', () => begin()),
      button('screens-quiet', 'Other games', () => {
        round?.stop();
        hub.open();
      }),
    );
    still = app.holdStill();
    window_.open();
    more.focus({ preventScroll: true });
  };

  const begin = (): void => {
    // Whoever isn't the otter yet becomes it first.
    if (!outing.go) return hub.asOtter?.({ then: begin });
    round?.stop();
    round = new Round();
    hub.begin({ id: 'fireworks', title: NAME, needs: 'otter', stop: () => round?.stop() });
    outing.go(round, START);
    // The lamps come on, and there is still light to see the roofs by.
    if (app.time.now === 'morning') void app.time.set('dusk');
  };
  return { begin };
}
