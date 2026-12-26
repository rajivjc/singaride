import { element, icon } from './element.ts';

/** Degrees that a phone leans to one side when it is held sideways, and how much it may nod meanwhile. */
const ON_ITS_SIDE = 55;
const NOD = 35;
/** Milliseconds. By then the page has turned as well, if it is going to. */
const PATIENCE = 1500;

/** Whether a phone with an upright page is being held sideways. `beta` and `gamma` are those of a deviceorientation event. */
export function heldSideways(beta: number | null, gamma: number | null): boolean {
  return beta !== null && gamma !== null && Math.abs(gamma) > ON_ITS_SIDE && Math.abs(beta) < NOD;
}

type Lockable = ScreenOrientation & { lock?(to: 'landscape'): Promise<void> };

/**
 * The whole screen for the ride, sideways, also on a phone that is set to stay upright. Null where
 * the browser can't, as on iPhones. There the page turns with the phone.
 */
export function createTurnButton(): HTMLButtonElement | null {
  const root = document.documentElement;
  if (!document.fullscreenEnabled || !root.requestFullscreen) return null;
  const button = element('button', 'screens-round', { type: 'button', onclick: async () => {
    button.blur();
    try {
      if (document.fullscreenElement) return await document.exitFullscreen();
      await root.requestFullscreen({ navigationUI: 'hide' });
      // A tablet may keep its own way up. The whole screen is worth it all the same.
      await (screen.orientation as Lockable | undefined)?.lock?.('landscape').catch(() => {});
    } catch (error) {
      console.warn('The ride could not fill the screen:', error);
    }
  } });
  const show = (): void => {
    const full = document.fullscreenElement !== null;
    button.replaceChildren(icon(full ? 'shrink' : 'grow'));
    button.title = full ? 'Leave full screen' : 'Full screen, sideways';
    button.setAttribute('aria-label', button.title);
  };
  document.addEventListener('fullscreenchange', show);
  show();
  return button;
}

/** Calls `tell` once, when someone turns the phone and the page stays upright. iPhones don't say how they are held. */
export function whenPageStaysUpright(tell: () => void): void {
  let since = 0;
  const look = ({ beta, gamma }: DeviceOrientationEvent): void => {
    if (!heldSideways(beta, gamma) || innerWidth > innerHeight) {
      since = 0;
      return;
    }
    since ||= performance.now();
    if (performance.now() - since < PATIENCE) return;
    removeEventListener('deviceorientation', look);
    tell();
  };
  addEventListener('deviceorientation', look);
}
