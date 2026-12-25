import type { AppContext, AppModule } from '../../core/module.ts';
import { settle } from '../../core/taps.ts';
import { keyOf } from '../../core/keys.ts';
import { loading } from '../../core/loading.ts';
import { resume } from '../../core/resume.ts';
import type { TiledWorld } from '../../world/world.ts';
import { svy21ToWorld, wgs84ToSvy21 } from '../../world/grid.ts';
import { element, icon } from '../screens/element.ts';
import { placeNear } from '../screens/places.ts';
import { TravelCover } from '../screens/travel.ts';
import { fovFor, linkTo, shotIn, type Shot } from './link.ts';
import { Overlay, type OverlayActions } from './overlay.ts';
import { CameraRig, type Push } from './rig.ts';
import { copy, download, fileName, finish, savesByHolding, smallerAfterEnd } from './save.ts';
import { SHAPES, boxFov, boxIn, pictureSize } from './shapes.ts';
import { placeOnSign } from './sign.ts';
import './style.css';

/** Pixels along the long side of a saved picture. Phones end a page that takes much memory at once. */
const LONGEST = { desk: 3840, touch: 2048 };
/** Milliseconds in which a second tap on the camera button doesn't close photo mode again. */
const SECOND_TAP = 600;
const MOVES: Record<string, Partial<Push>> = {
  KeyW: { forward: 1 }, ArrowUp: { forward: 1 },
  KeyS: { forward: -1 }, ArrowDown: { forward: -1 },
  KeyA: { right: -1 }, ArrowLeft: { right: -1 },
  KeyD: { right: 1 }, ArrowRight: { right: 1 },
  KeyE: { up: 1 }, KeyQ: { up: -1 },
};
const FAST = ['ShiftLeft', 'ShiftRight'];
/** Before a shared view opens: this much of the city has to be there, or this many seconds have to go by. */
const ENOUGH = 0.97;
const LONGEST_WAIT = 20;
/** Seconds for people and cars to take their places. */
const SETTLE = 1.5;

const query = new URLSearchParams(location.search);

/** Someone opened a link to a spot. Up at once, so that they see where it leads while the city loads. */
function showCover(): TravelCover | null {
  // After a page was ended, the ride goes on from where it was, not from the link.
  if (resume.from || !query.has('at') || ['paused', 'demo', 'intro', 'stats'].some((name) => query.has(name))) return null;
  const [lat, lon] = query.get('at')!.split(',').map(Number);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  const { e, n } = wgs84ToSvy21(lat!, lon!);
  const { x, z } = svy21ToWorld(e, n);
  const cover = new TravelCover();
  cover.element.classList.add('screens-at-once');
  cover.show(placeNear(x, z, 120)?.name ?? 'Singapore', () => loading.share, {
    label: 'Start by the bay instead',
    take: () => location.assign(location.pathname),
  });
  document.querySelector('#hud')?.append(cover.element);
  return cover;
}
const cover = showCover();

/** A line of text that goes away by itself. */
function createToast(hud: HTMLElement): (text: string, forHowLong?: number) => void {
  const toast = element('p', 'photo-toast');
  toast.setAttribute('role', 'status');
  hud.append(toast);
  let timer = 0;
  return (text, forHowLong = 3200) => {
    toast.textContent = text;
    toast.classList.add('photo-shown');
    clearTimeout(timer);
    timer = window.setTimeout(() => toast.classList.remove('photo-shown'), forHowLong);
  };
}

/** For browsers that don't let a page copy: the link itself, to copy by hand. */
function createLinkBox(hud: HTMLElement, touch: boolean): (link: string) => void {
  const box = element('div', 'photo-link', { hidden: true });
  box.setAttribute('role', 'status');
  hud.append(box);
  return (link) => {
    const field = element('input', '', { type: 'text', readOnly: true, value: link, onfocus: () => field.select() });
    field.setAttribute('aria-label', 'The link');
    const close = element('button', 'screens-quiet', { type: 'button', textContent: 'Close', onclick: () => (box.hidden = true) });
    const words = touch ? 'This browser doesn’t let the page copy. Touch and hold the link to copy it.' : 'This browser doesn’t let the page copy. Copy the link from here.';
    box.replaceChildren(element('p', '', { textContent: words }), field, close);
    box.hidden = false;
  };
}

function createPhotoMode(app: AppContext): () => void {
  const touch = matchMedia('(pointer: coarse)').matches;
  const rig = new CameraRig(app.world);
  const toast = createToast(app.hud);
  const showLink = createLinkBox(app.hud, touch);
  const keys = new Set<string>();
  const push: Push = { right: 0, up: 0, forward: 0, fast: false };
  let shape = SHAPES[0]!;
  let signed = true;
  let taking = false;
  let last = 0;
  let picture: string | null = null;
  let openedAt = 0;
  const size = smallerAfterEnd(resume.from !== null, touch ? LONGEST.touch : LONGEST.desk);
  /** Gives the world and the controls back. Null when riding. */
  let release: (() => void) | null = null;

  const place = () => (signed ? placeOnSign() : null);
  const bike = () => app.scene.getObjectByName('bike');
  const box = () => boxIn({ width: innerWidth, height: innerHeight }, shape.aspect);
  const pictureFov = (): number => boxFov(rig.fov, { width: innerWidth, height: innerHeight }, box());

  const copyLink = async (): Promise<void> => {
    const { position: { x, y, z }, heading } = app.rider;
    const { width, height } = box();
    const shot = release ? rig.shot(pictureFov(), width / height) : undefined;
    const link = linkTo(location.href, { x, y, z, heading, time: app.time.now }, shot);
    const done = await copy(link);
    if (shot) overlay.showCopied(done);
    if (done) toast(shot ? 'Link copied. It opens this view.' : 'Link copied. It opens the ride right here.');
    else showLink(link);
  };

  const actions: OverlayActions = {
    shoot: () => void shoot(),
    leave: () => {
      if (performance.now() - openedAt > SECOND_TAP) close();
    },
    link: () => void copyLink(),
    shape() {
      shape = SHAPES[(SHAPES.indexOf(shape) + 1) % SHAPES.length]!;
      overlay.showShape(shape, box());
    },
    sign() {
      signed = !signed;
      overlay.showSign(placeOnSign(), signed);
    },
    bike() {
      const group = bike();
      if (group) overlay.showBike((group.visible = !group.visible));
    },
    // The screens module listens for this key.
    time: () => void dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyT' })),
    look(dx, dy) {
      rig.look(dx, dy);
      overlay.moving();
    },
    zoom: (times) => rig.zoom(times),
  };
  const overlay = new Overlay(actions, touch);
  app.hud.append(overlay.element);
  app.events.on('time', ({ now }) => overlay.showTime(now));
  addEventListener('resize', () => {
    if (release) overlay.showShape(shape, box());
  });

  const forget = (): void => {
    if (picture) URL.revokeObjectURL(picture);
    picture = null;
  };

  function open(leaveLabel = 'Back to the ride'): void {
    // Something else has the controls: a window, the opening flight or a jump.
    if (release || app.controlsHeld) return;
    const releases = [app.holdStill(), app.holdControls()];
    release = () => releases.forEach((r) => r());
    rig.pickUp(app.camera, app.rider);
    keys.clear();
    last = openedAt = performance.now();
    document.body.classList.add('photo-open');
    overlay.showShape(shape, box());
    overlay.showSign(placeOnSign(), signed);
    overlay.showBike(bike()?.visible ?? false);
    overlay.showTime(app.time.now);
    overlay.open(leaveLabel);
  }

  function close(): void {
    if (!release || taking) return;
    const group = bike();
    if (group) group.visible = true;
    release();
    release = null;
    overlay.close();
    forget();
    document.body.classList.remove('photo-open');
    settle(app.hud);
  }

  async function shoot(): Promise<void> {
    if (taking || !release) return;
    taking = true;
    overlay.busy(true);
    overlay.moving();
    try {
      // The flash comes up first, because drawing a large picture holds up the page for a moment.
      await new Promise((done) => setTimeout(done, 60));
      size.trying();
      const drawn = app.takePicture({ ...pictureSize(box(), size.longest), fov: pictureFov() });
      const { width, height } = drawn;
      const name = fileName(placeOnSign()?.name ?? null, app.time.now);
      const blob = await finish(drawn, place());
      size.done();
      forget();
      const url = picture = URL.createObjectURL(blob);
      if (!touch) {
        download(url, name);
        overlay.showTaken({ url, note: `Saved to your downloads, ${width} × ${height}.`, save: null });
        return;
      }
      // On a phone, the only way into the photo album is the phone's own menu, and that needs a tap.
      const file = new File([blob], name, { type: blob.type });
      const byHand = (): void => {
        // An iPhone may open the picture in place of the ride, so there it is saved with a finger.
        if (savesByHolding()) overlay.enlarge();
        else download(url, name);
      };
      const menu = navigator.canShare?.({ files: [file] });
      overlay.showTaken({
        url,
        note: menu ? 'Keep it in your photos, or send it to someone.' : savesByHolding() ? 'Tap to see it large and keep it.' : 'If saving does nothing, tap the picture, then touch and hold it.',
        save: !menu ? byHand : () => {
          // Closing the menu without choosing counts as an error.
          navigator.share({ files: [file] }).catch((error: unknown) => {
            if (!(error instanceof DOMException && error.name === 'AbortError')) byHand();
          });
        },
      });
    } catch (error) {
      console.error(error);
      // The page is about to load again: see core/resume.ts. The note about this picture is for then.
      if (app.renderer.getContext().isContextLost()) return;
      size.done();
      toast(touch ? 'That didn’t work, but your ride is safe. Closing other apps may help.' : 'That didn’t work. Try a smaller window or fewer open tabs.');
    } finally {
      taking = false;
      overlay.busy(false);
    }
  }

  const PRESSES: Record<string, () => void> = {
    Space: actions.shoot, Enter: actions.shoot, Escape: close, KeyP: close,
    KeyF: actions.shape, KeyG: actions.sign, KeyX: actions.bike, KeyL: actions.link,
  };

  // Ahead of everyone else's listeners, because in photo mode the same keys do other things.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const key = keyOf(e);
    if (!release) {
      if (e.repeat || document.querySelector('dialog[open]')) return;
      if (key === 'KeyP') open();
      else if (key === 'KeyL' && !app.controlsHeld) void copyLink();
      return;
    }
    if (key === 'KeyT' || key === 'Tab') return;
    e.stopImmediatePropagation();
    // A focused button deals with these by itself.
    if ((key === 'Space' || key === 'Enter') && e.target instanceof HTMLButtonElement) return;
    if (MOVES[key] || FAST.includes(key)) {
      keys.add(key);
      overlay.moving();
    }
    if (MOVES[key] || PRESSES[key]) e.preventDefault();
    if (!e.repeat) PRESSES[key]?.();
  }, { capture: true });
  addEventListener('keyup', (e) => keys.delete(keyOf(e)), { capture: true });
  addEventListener('blur', () => keys.clear());

  const button = element('button', 'screens-round photo-button', { type: 'button', title: 'Take a photo (P)', onclick: () => {
    button.blur();
    open();
  } }, icon('camera'));
  button.setAttribute('aria-label', 'Take a photo');
  app.slot('top-right').append(button);
  // The screens module may make its row of buttons later than this. On a phone that row is full.
  const joinRow = (): void => {
    if (!touch) document.querySelector('.screens-buttons')?.prepend(button);
  };
  app.events.on('spawn', joinRow);

  const shot = shotIn(app.params);
  if (cover) openLink(app, cover, () => {
    if (shot) openShot(shot);
  });

  function openShot(shot: Shot): void {
    open('Ride from here');
    if (!release) return;
    rig.goTo(shot, fovFor(shot, innerWidth / innerHeight), app.rider);
  }

  return () => {
    // Once the cover is gone, or nobody would see the words.
    if (size.wasEnded && loading.has('picture') && !document.querySelector('.screens-travel:not([hidden], .screens-leaving)')) {
      size.wasEnded = false;
      toast('That picture was too much for this device. You are back where you were, and the next one will be smaller.', 9000);
    }
    if (!release) return;
    const now = performance.now();
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const { push: thumb } = overlay;
    Object.assign(push, { right: thumb.right, up: thumb.up, forward: thumb.forward, fast: thumb.fast || FAST.some((k) => keys.has(k)) });
    for (const code of keys) {
      const move = MOVES[code];
      for (const way of ['right', 'up', 'forward'] as const) push[way] += move?.[way] ?? 0;
    }
    rig.update(dt, push);
    rig.apply(app.camera);
  };
}

/** Keeps the cover up until the city around the rider is there and has come to life. */
function openLink(app: AppContext, over: TravelCover, arrived: () => void): void {
  const release = app.holdControls();
  let since = 0;
  app.events.on('spawn', () => (since ||= performance.now()));
  let ready = 0;
  const timer = setInterval(() => {
    if (!since) return;
    const now = performance.now();
    const { ready: there, pending } = (app.world as TiledWorld).streamer.counts;
    if (loading.has('picture')) loading.reach('tiles', there / (there + pending || 1) / ENOUGH);
    if (!ready && there / (there + pending || 1) >= ENOUGH) ready = now;
    if ((!ready || now - ready < SETTLE * 1000) && now - since < LONGEST_WAIT * 1000) return;
    clearInterval(timer);
    release();
    arrived();
    over.hide();
  }, 100);
}

let update: (() => void) | null = null;

export default {
  id: 'photo',
  // Straight after the bike has put the camera behind itself, and before anyone draws for the camera.
  order: 110,
  init(app) {
    update = createPhotoMode(app);
  },
  update() {
    update?.();
  },
} satisfies AppModule;
