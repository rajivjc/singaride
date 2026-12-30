import { createApp, type App } from './core/app.ts';
import { downloads } from './core/download.ts';
import { packs } from './world/files.ts';
import { littleMemory } from './core/device.ts';
import { loading, percent } from './core/loading.ts';
import { workshop } from './workshop/index.ts';
import { watchKeyFaces } from './core/keys.ts';
import type { AppModule } from './core/module.ts';
import { settle } from './core/taps.ts';

declare global {
  interface Window {
    /** For the console, tests and the robot cyclist. */
    app?: App;
  }
}

const byId = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

/** Pixels at the sides of the screen where phones look for a swipe to the page before. */
const EDGE = 32;

const notice = byId('notice');
const boot = byId('boot');
const stopWatching = loading.watch((share) => {
  if (share > 0) byId('boot-words').textContent = `Loading ${percent(share)}`;
});
function uncover(): void {
  stopWatching();
  boot.remove();
}
let stopped = false;
const notify = (message: string | null): void => {
  // What stopped the ride matters more than what follows from it.
  if (stopped) return;
  // Whether the ride can be seen now or not at all, the loading is over.
  uncover();
  notice.hidden = message === null;
  if (message !== null && notice.textContent !== message) notice.textContent = message;
};

/** Takes the place of everything else, with a button to try again if that could help. */
function stop(message: string, again: (() => void) | null): void {
  if (stopped) return;
  document.body.classList.add('stopped');
  notify(message);
  stopped = true;
  if (!again) return;
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = 'Start again';
  button.addEventListener('click', again);
  notice.append(button);
}

const hasWebGL2 = (): boolean => document.createElement('canvas').getContext('webgl2') !== null;
/** Whether the graphics card reads the pictures that workshop/astc.ts packs. */
function canUnpack(): boolean {
  const gl = document.createElement('canvas').getContext('webgl2');
  const can = !!gl?.getExtension('WEBGL_compressed_texture_astc');
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  return can;
}

function fillCredits(app: App, modules: AppModule[]): void {
  const list = byId('credits').querySelector('ul')!;
  const seen = new Set<string>();
  for (const { text, url, licence } of [
    ...app.world.streamer.indexes.flatMap((i) => i.attribution),
    ...modules.flatMap((m) => m.credits ?? []),
  ]) {
    if (seen.has(text)) continue;
    seen.add(text);
    const item = document.createElement('li');
    const name = document.createElement(url ? 'a' : 'span');
    name.textContent = text;
    // In a tab of its own, so that the ride goes on.
    if (url && name instanceof HTMLAnchorElement) Object.assign(name, { href: url, target: '_blank', rel: 'noopener' });
    item.append(name, licence ? ` (${licence})` : '');
    list.append(item);
  }
}

const modules = Object.values(
  import.meta.glob<AppModule>('./modules/*/index.ts', { eager: true, import: 'default' }),
);

workshop.begin(littleMemory() && canUnpack());
// The start screen, or the cover of a link to a spot.
if (byId('hud').childElementCount) uncover();

const offline = byId('offline');
downloads.onTrouble = (trouble) => {
  offline.hidden = !trouble;
};
addEventListener('online', () => downloads.hurry());
// Safari zooms the page when two fingers steer and look at the same time.
addEventListener('gesturestart', (e) => e.preventDefault());
// A thumb that steers from the very edge would go back to the last page on an iPhone.
byId('view').addEventListener('touchstart', (e) => {
  const x = e.changedTouches[0]!.clientX;
  if (e.cancelable && (x < EDGE || x > innerWidth - EDGE)) e.preventDefault();
}, { passive: false });
watchKeyFaces();

const reload = (): void => location.reload();
packs.onOutdated = () => stop('There is a new version of this ride. Load it to go on from where you are.', reload);
try {
  const app = await createApp(modules, {
    canvas: byId('view'), hud: byId('hud'), notify,
    onLost: (startAgain) => startAgain
      ? stop('The picture was lost. Going back to where you were…', null)
      : stop('This device keeps running out of memory for the picture. Closing other tabs and apps may help.', reload),
  });
  window.app = app;
  fillCredits(app, modules);
  const credits = byId<HTMLDialogElement>('credits');
  byId('credits-open').addEventListener('click', () => {
    credits.addEventListener('close', app.holdControls(), { once: true });
    credits.showModal();
    settle(credits);
  });
} catch (error) {
  console.error(error);
  if (hasWebGL2()) stop('Something went wrong, and the ride could not start.', reload);
  else stop('This ride is drawn in 3D with WebGL 2, and it is not available here. Try a newer browser, or turn on graphics acceleration in the settings of this one.', null);
}
