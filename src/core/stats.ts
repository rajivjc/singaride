import type { WebGLRenderer } from 'three';
import type { Rider } from './module.ts';
import { svy21ToWgs84, tileId, worldToSvy21, worldToTile } from '../world/grid.ts';
import type { Streamer } from '../world/streamer.ts';

/** The ?stats panel. Returns a function to call after every frame. */
export function createStats(parent: HTMLElement, renderer: WebGLRenderer, streamer: Streamer, rider: Rider) {
  const panel = document.createElement('pre');
  panel.className = 'stats';
  parent.append(panel);
  let frames = 0;
  let worst = 0;
  let since = performance.now();
  let last = since;

  return (): void => {
    const now = performance.now();
    frames++;
    worst = Math.max(worst, now - last);
    last = now;
    if (now - since < 500) return;

    const { x, z } = rider.position;
    const { e, n } = worldToSvy21(x, z);
    const { lat, lon } = svy21ToWgs84(e, n);
    const { tx, ty } = worldToTile(x, z);
    const { ready, pending, failed } = streamer.counts;
    panel.textContent = [
      `${Math.round((frames * 1000) / (now - since))} fps, worst frame ${Math.round(worst)} ms`,
      `${renderer.info.render.calls} draws, ${Math.round(renderer.info.render.triangles / 1000)}k triangles`,
      `${ready} tiles, ${pending} pending, ${failed} failed`,
      `tile ${tileId(tx, ty)}  ${lat.toFixed(5)},${lon.toFixed(5)}`,
    ].join('\n');
    frames = 0;
    worst = 0;
    since = now;
  };
}
