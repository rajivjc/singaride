import type { Rider } from '../../core/module.ts';
import { TILE_SIZE } from '../../world/grid.ts';
import { Pictures, type MapIndex } from './chart.ts';
import { element, icon } from './element.ts';
import { marks } from './marks.ts';
import { PLACES } from './places.ts';

/** Metres from the rider to the top of the map. */
const AHEAD = 170;
/** Where the rider stands, down the map. Lower than the middle, to see what is coming. */
const STANDS = 0.66;
const PIN = '#7a4a21';
const YOU = '#d7263d';
const DIAMOND = '#ffc72c';

/** A small map that turns with the rider. Click it for the big one. */
export class Minimap {
  readonly button: HTMLButtonElement;
  private readonly canvas = element('canvas', 'screens-minimap-canvas');
  private readonly north = element('span', 'screens-north', { textContent: 'N' });
  private readonly pictures: Pictures;
  private readonly water: string;
  private side = 0;
  private drawn = { x: NaN, z: NaN, heading: NaN, marks: -1 };

  constructor(index: MapIndex, onOpen: () => void) {
    this.pictures = new Pictures(index);
    this.pictures.onArrive = () => this.redraw();
    this.water = index.water;
    this.button = element(
      'button', 'screens-minimap', { type: 'button', title: 'Open the map (M)', onclick: onOpen }, this.canvas, this.north, element('span', 'screens-minimap-more', {}, icon('map')),
    );
    this.button.setAttribute('aria-label', 'Open the map');
    new ResizeObserver(([entry]) => {
      this.side = entry!.contentRect.width;
      this.canvas.width = this.canvas.height = Math.round(this.side * Math.min(devicePixelRatio, 2));
      this.redraw();
    }).observe(this.button);
  }

  private redraw(): void {
    this.drawn.x = NaN;
  }

  update({ position: { x, z }, heading }: Readonly<Rider>): void {
    const { drawn, side } = this;
    if (side === 0) return;
    const still = Math.hypot(x - drawn.x, z - drawn.z) < 0.15 && Math.abs(heading - drawn.heading) < 0.004 && marks.version === drawn.marks;
    if (still) return;
    this.drawn = { x, z, heading, marks: marks.version };

    const c = this.canvas.getContext('2d', { alpha: false })!;
    const pixels = this.canvas.width;
    const scale = (pixels * STANDS) / AHEAD;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = this.water;
    c.fillRect(0, 0, pixels, pixels);
    c.translate(pixels / 2, pixels * STANDS);
    c.rotate(-heading);
    c.scale(scale, scale);
    // A little larger than a tile, so that no hairlines show between them.
    const size = TILE_SIZE + 0.4;
    this.pictures.forEachNear(x, z, AHEAD * 1.25, (image, left, top) => c.drawImage(image, left - x, top - z, size, size));

    const dot = pixels / side / scale;
    for (const mark of marks.list) {
      if (mark.kind !== 'diamond' || Math.hypot(mark.x - x, mark.z - z) > AHEAD * 1.25) continue;
      const [mx, mz, r] = [mark.x - x, mark.z - z, 7 * dot];
      c.beginPath();
      c.moveTo(mx, mz - r);
      c.lineTo(mx + r, mz);
      c.lineTo(mx, mz + r);
      c.lineTo(mx - r, mz);
      c.closePath();
      c.fillStyle = DIAMOND;
      c.fill();
      c.lineWidth = 2 * dot;
      c.strokeStyle = '#1d2b26';
      c.stroke();
    }
    for (const place of PLACES) {
      c.beginPath();
      c.arc(place.x - x, place.z - z, 5 * dot, 0, Math.PI * 2);
      c.fillStyle = PIN;
      c.fill();
      c.lineWidth = 2 * dot;
      c.strokeStyle = '#fff';
      c.stroke();
    }

    c.setTransform(1, 0, 0, 1, pixels / 2, pixels * STANDS);
    const unit = pixels / side;
    if (marks.goal) {
      const [gx, gz] = [(marks.goal.x - x) * scale, (marks.goal.z - z) * scale];
      const [across, down] = [gx * Math.cos(heading) + gz * Math.sin(heading), gz * Math.cos(heading) - gx * Math.sin(heading)];
      const rim = 11 * unit;
      const fits = Math.min(1, (pixels / 2 - rim) / Math.abs(across), (down < 0 ? pixels * STANDS - rim : pixels * (1 - STANDS) - rim) / Math.abs(down));
      c.beginPath();
      c.arc(across * fits, down * fits, 6.5 * unit, 0, Math.PI * 2);
      c.fillStyle = DIAMOND;
      c.fill();
      c.lineWidth = 2.5 * unit;
      c.strokeStyle = '#1d2b26';
      c.stroke();
    }
    c.beginPath();
    c.moveTo(0, -11 * unit);
    c.lineTo(8 * unit, 9 * unit);
    c.lineTo(0, 4.5 * unit);
    c.lineTo(-8 * unit, 9 * unit);
    c.closePath();
    c.lineJoin = 'round';
    c.lineWidth = 4 * unit;
    c.strokeStyle = '#fff';
    c.stroke();
    c.fillStyle = YOU;
    c.fill();

    // The N slides around the edge.
    const dx = -Math.sin(heading);
    const dy = -Math.cos(heading);
    const toEdge = (side / 2 - 13) / Math.max(Math.abs(dx), Math.abs(dy));
    this.north.style.transform = `translate(${(dx * toEdge).toFixed(1)}px, ${(dy * toEdge).toFixed(1)}px)`;
  }
}
