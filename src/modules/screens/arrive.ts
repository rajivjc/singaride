import { downloads } from '../../core/download.ts';
import { loading } from '../../core/loading.ts';
import type { AppContext } from '../../core/module.ts';
import type { Look } from '../../world/look.ts';
import type { TiledWorld } from '../../world/world.ts';

/** Seconds for people and cars to take their places, once the closest streets are there. */
const SETTLE = 1.5;
/** Seconds to draw what came last, out of sight. */
const DRAWN = 0.4;
/** Metres from which nobody misses road paint, lamp posts and parked cars for a moment. */
const LOST = { markings: 250, street: 250, traffic: 250 };

/**
 * The first arrival at a spot, behind a cover. What one sees from there is loaded first, and
 * `done` is called when it is there, or `longest` seconds after there is ground. What is out of
 * sight, and the sounds, come after that.
 */
export function arriveAt(app: AppContext, looks: Look[], longest: number, done: () => void): void {
  const { streamer } = app.world as TiledWorld;
  const release = app.holdControls();
  const goOn = downloads.holdLast();
  streamer.lookFirst(looks, LOST);
  let since = 0;
  app.events.on('spawn', () => (since ||= performance.now()));
  let ready = 0;
  const timer = setInterval(() => {
    if (!since) return;
    const now = performance.now();
    const { ready: there, all } = streamer.firstView;
    if (loading.has('picture')) loading.reach('tiles', there / Math.max(1, all));
    if (!ready && streamer.firstViewReady && !loading.held) ready = now;
    if ((!ready || now - ready < DRAWN * 1000 || now - since < SETTLE * 1000) && now - since < longest * 1000) return;
    clearInterval(timer);
    streamer.lookFirst([]);
    goOn();
    release();
    done();
  }, 100);
}
