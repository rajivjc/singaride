import { OVERVIEW_URL, overviewBounds, Pictures, type MapIndex } from './chart.ts';
import { steadyView } from '../../core/steady.ts';
import { TILE_SIZE } from '../../world/grid.ts';
import { element } from './element.ts';
import type { StreetLabel } from './finder.ts';

/** Pixels to the metre. Zoomed in, a lane is a finger wide. */
const CLOSEST = 3;
/** How much one press of + or - does. */
const STEP = 1.7;
/** Pixels a finger or a mouse may slip and still count as a press. */
const SLIP = { mouse: 5, touch: 12 };
/** The overview has too few pixels from here on, so the pictures of single tiles are drawn over it. */
const TILES_FROM = 0.6;
/** Metres between two labels with the same street name. */
const APART = 320;

/** Something on the map that keeps its size. */
interface Pinned {
  node: HTMLElement;
  x: number;
  z: number;
}

/** Part of the window, in CSS pixels. */
export interface Box {
  l: number;
  t: number;
  r: number;
  b: number;
}

export const overlap = (a: Box, b: Box): boolean => a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;
const clamp = (v: number, low: number, high: number): number => Math.min(high, Math.max(low, v));

/** A map to drag and zoom with a mouse, a trackpad, fingers or keys. */
export class MapView {
  readonly element: HTMLElement;
  /** Set to show street names. */
  labels: readonly StreetLabel[] = [];
  /** Called with a point in world metres. */
  onPress: (x: number, z: number) => void = () => {};
  /** MRT stations, shown with their names. */
  stations: readonly { name: string; x: number; z: number }[] = [];
  /** Called when the map has moved or changed size. Returns the parts of the window to keep free of names. */
  onDraw: () => Box[] = () => [];

  private readonly canvas = element('canvas', 'screens-map-canvas');
  private readonly overview = new Image();
  private readonly pictures: Pictures;
  private readonly bounds;
  private readonly index: MapIndex;
  private readonly pinned: Pinned[] = [];
  private readonly fingers = new Map<number, { x: number; y: number }>();
  private width = 0;
  private height = 0;
  private x = 0;
  private z = 0;
  private scale = 0;
  private waiting = 0;
  private slipped = true;
  private start = { x: 0, y: 0 };
  private going = 0;

  constructor(index: MapIndex) {
    this.index = index;
    this.bounds = overviewBounds(index);
    this.pictures = new Pictures(index);
    this.pictures.onArrive = () => this.redraw();
    this.overview.onload = () => this.redraw();
    this.overview.onerror = () => this.overview.removeAttribute('src');
    this.element = element('div', 'screens-map', { tabIndex: 0 }, this.canvas);
    this.element.setAttribute('role', 'application');
    this.element.setAttribute('aria-label', 'Map. Arrow keys move it, plus and minus zoom, Enter picks the middle.');
    new ResizeObserver(([entry]) => {
      this.width = entry!.contentRect.width;
      this.height = entry!.contentRect.height;
      const ratio = Math.min(devicePixelRatio, 2);
      this.canvas.width = Math.round(this.width * ratio);
      this.canvas.height = Math.round(this.height * ratio);
      this.settle();
      this.draw();
    }).observe(this.element);
    this.listen();
  }

  /** Keeps an element at a point on the map. Its own middle is put there. */
  pin(node: HTMLElement, x: number, z: number): void {
    const known = this.pinned.find((p) => p.node === node);
    if (known) Object.assign(known, { x, z });
    else {
      this.pinned.push({ node, x, z });
      this.element.append(node);
    }
    this.redraw();
  }

  unpin(node: HTMLElement): void {
    const i = this.pinned.findIndex((p) => p.node === node);
    if (i >= 0) this.pinned.splice(i, 1);
    node.remove();
  }

  /** Where a point is in the window, in CSS pixels. */
  toWindow(x: number, z: number): { left: number; top: number } {
    return { left: this.width / 2 + (x - this.x) * this.scale, top: this.height / 2 + (z - this.z) * this.scale };
  }

  /** Starts fetching the pictures, and shows this point with about `across` metres around it. */
  open(x: number, z: number, across: number): void {
    this.overview.src ||= OVERVIEW_URL;
    this.element.offsetWidth;
    this.width = this.element.clientWidth;
    this.height = this.element.clientHeight;
    cancelAnimationFrame(this.going);
    Object.assign(this, { x, z, scale: Math.max(this.width, this.height) / across });
    this.settle();
    this.redraw();
  }

  /** Lets go of the pictures. */
  close(): void {
    this.pictures.clear();
    this.fingers.clear();
  }

  /** Glides to a point. `rise` is how many pixels above the middle to put it. */
  goTo(x: number, z: number, scale = this.scale, rise = 0): void {
    cancelAnimationFrame(this.going);
    const from = { x: this.x, z: this.z, scale: this.scale };
    const to = { x, z: z + rise / scale, scale };
    const began = performance.now();
    const time = steadyView.on ? 1 : 350;
    const step = (): void => {
      const t = clamp((performance.now() - began) / time, 0, 1);
      const s = 1 - (1 - t) ** 3;
      this.x = from.x + (to.x - from.x) * s;
      this.z = from.z + (to.z - from.z) * s;
      this.scale = from.scale * (to.scale / from.scale) ** s;
      this.settle();
      this.draw();
      if (t < 1) this.going = requestAnimationFrame(step);
    };
    step();
  }

  zoom(closer: boolean): void {
    this.goTo(this.x, this.z, clamp(this.scale * (closer ? STEP : 1 / STEP), this.least(), CLOSEST));
  }

  /** The scale now, or closer if streets can't be told apart yet. */
  get readable(): number {
    return Math.max(this.scale, 0.8);
  }

  /** What the picture shows at a point. Water if it doesn't arrive. */
  async colourAt(x: number, z: number): Promise<'water' | 'building' | 'open' | 'unbuilt'> {
    if (!this.pictures.has(x, z)) return 'unbuilt';
    const c = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true })!;
    c.fillStyle = this.index.water;
    c.fillRect(0, 0, 1, 1);
    const picture = await this.pictures.at(x, z);
    if (picture) c.drawImage(picture.image, picture.u * picture.image.naturalWidth, picture.v * picture.image.naturalHeight, 1, 1, 0, 0, 1, 1);
    const read = (): Uint8ClampedArray => c.getImageData(0, 0, 1, 1).data;
    const here = read();
    const like = (colour: string): boolean => {
      c.fillStyle = colour;
      c.fillRect(0, 0, 1, 1);
      const other = read();
      return Math.abs(here[0]! - other[0]!) + Math.abs(here[1]! - other[1]!) + Math.abs(here[2]! - other[2]!) < 24;
    };
    return like(this.index.water) ? 'water' : like(this.index.building) ? 'building' : 'open';
  }

  redraw(): void {
    this.waiting ||= requestAnimationFrame(() => this.draw());
  }

  /** The whole map fills the window at least one way. */
  private least(): number {
    return Math.min(this.width / this.bounds.width, this.height / this.bounds.height);
  }

  /** Keeps the map in the window. */
  private settle(): void {
    if (this.width === 0 || this.scale === 0) return;
    const { x, z, width, height } = this.bounds;
    this.scale = clamp(this.scale, this.least(), CLOSEST);
    const keep = (v: number, from: number, size: number, window: number): number => {
      const half = window / 2 / this.scale;
      return size <= half * 2 ? from + size / 2 : clamp(v, from + half, from + size - half);
    };
    this.x = keep(this.x, x, width, this.width);
    this.z = keep(this.z, z, height, this.height);
  }

  private draw(): void {
    cancelAnimationFrame(this.waiting);
    this.waiting = 0;
    if (this.width === 0 || this.scale === 0) return;
    const c = this.canvas.getContext('2d', { alpha: false })!;
    const ratio = this.canvas.width / this.width;
    const { scale, bounds } = this;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = this.index.water;
    c.fillRect(0, 0, this.canvas.width, this.canvas.height);
    c.setTransform(ratio * scale, 0, 0, ratio * scale, (this.width / 2 - this.x * scale) * ratio, (this.height / 2 - this.z * scale) * ratio);
    if (this.overview.complete && this.overview.naturalWidth) c.drawImage(this.overview, bounds.x, bounds.z, bounds.width, bounds.height);
    if (scale * ratio > TILES_FROM) {
      const size = TILE_SIZE + 0.6 / scale;
      this.pictures.forEachIn(
        this.x - this.width / 2 / scale, this.z - this.height / 2 / scale, this.x + this.width / 2 / scale, this.z + this.height / 2 / scale,
        (image, x, z) => c.drawImage(image, x, z, size, size),
      );
    }
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    const taken = this.onDraw();
    this.drawStations(c, taken);
    this.drawLabels(c, taken);
    for (const { node, x, z } of this.pinned) {
      const { left, top } = this.toWindow(x, z);
      node.style.transform = `translate(${left.toFixed(1)}px, ${top.toFixed(1)}px)`;
    }
  }

  private drawStations(c: CanvasRenderingContext2D, taken: Box[]): void {
    if (this.scale < 0.42) return;
    c.font = '700 13px Overpass, system-ui, sans-serif';
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    c.strokeStyle = '#fffdf6';
    c.fillStyle = '#1f5f8b';
    for (const { name, x, z } of this.stations) {
      const { left, top } = this.toWindow(x, z);
      if (left < -150 || top < -10 || left > this.width || top > this.height + 10) continue;
      const box = { l: left - 7, t: top - 9, r: left + 12 + c.measureText(name).width, b: top + 9 };
      const fits = !taken.some((o) => overlap(box, o));
      if (!fits) box.r = left + 7;
      taken.push(box);
      c.beginPath();
      c.roundRect(left - 6, top - 6, 12, 12, 3);
      c.lineWidth = 3;
      c.stroke();
      c.fill();
      if (!fits) continue;
      c.lineWidth = 3.5;
      c.strokeText(name, left + 10, top + 1);
      c.fillText(name, left + 10, top + 1);
    }
  }

  private drawLabels(c: CanvasRenderingContext2D, taken: Box[]): void {
    const { scale } = this;
    if (scale < 0.5) return;
    const size = clamp(9 + scale * 3, 11, 14);
    c.font = `600 ${size}px Overpass, system-ui, sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    c.lineWidth = 3.5;
    c.strokeStyle = '#fffdf6';
    const shown: StreetLabel[] = [];
    for (const label of this.labels) {
      const long = label.length * scale;
      // Sorted by length, so none of the rest is long enough either.
      if (long < 30) break;
      const { left, top } = this.toWindow(label.x, label.z);
      if (left < 0 || top < 0 || left > this.width || top > this.height) continue;
      const wide = c.measureText(label.name).width;
      if (wide > long * 1.1) continue;
      const [w, h] = [(Math.abs(Math.cos(label.angle)) * wide + Math.abs(Math.sin(label.angle)) * size) / 2, (Math.abs(Math.sin(label.angle)) * wide + Math.abs(Math.cos(label.angle)) * size) / 2];
      const box = { l: left - w, t: top - h, r: left + w, b: top + h };
      if (taken.some((o) => overlap(box, o))) continue;
      if (shown.some((s) => s.name === label.name && Math.hypot(s.x - label.x, s.z - label.z) < APART / Math.max(1, scale))) continue;
      taken.push(box);
      shown.push(label);
      c.save();
      c.translate(left, top);
      c.rotate(label.angle);
      c.strokeText(label.name, 0, 1);
      c.fillStyle = label.road ? '#4d4638' : '#8a5a2b';
      c.fillText(label.name, 0, 1);
      c.restore();
    }
  }

  private listen(): void {
    const node = this.element;
    const local = (e: MouseEvent): { x: number; y: number } => {
      const box = node.getBoundingClientRect();
      return { x: e.clientX - box.left, y: e.clientY - box.top };
    };
    const zoomAt = (x: number, y: number, by: number): void => {
      const next = clamp(this.scale * by, this.least(), CLOSEST);
      const hold = 1 / this.scale - 1 / next;
      this.x += (x - this.width / 2) * hold;
      this.z += (y - this.height / 2) * hold;
      this.scale = next;
      this.settle();
      this.redraw();
    };
    const spread = (): number => {
      const [a, b] = [...this.fingers.values()];
      return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
    };

    node.addEventListener('pointerdown', (e) => {
      node.classList.remove('screens-by-keys');
      // Buttons on the map work by themselves.
      if (e.button !== 0 || (e.target as Element).closest('button')) return;
      cancelAnimationFrame(this.going);
      this.fingers.set(e.pointerId, local(e));
      this.slipped = this.fingers.size > 1;
      this.start = local(e);
      node.setPointerCapture(e.pointerId);
    });
    node.addEventListener('pointermove', (e) => {
      const last = this.fingers.get(e.pointerId);
      if (!last) return;
      const now = local(e);
      if (!this.slipped) {
        if (Math.hypot(now.x - this.start.x, now.y - this.start.y) < (e.pointerType === 'mouse' ? SLIP.mouse : SLIP.touch)) return;
        this.slipped = true;
        node.classList.add('screens-dragged');
      }
      const before = spread();
      this.fingers.set(e.pointerId, now);
      const share = 1 / this.fingers.size;
      this.x -= ((now.x - last.x) * share) / this.scale;
      this.z -= ((now.y - last.y) * share) / this.scale;
      if (before > 0) {
        const all = [...this.fingers.values()];
        zoomAt((all[0]!.x + all[1]!.x) / 2, (all[0]!.y + all[1]!.y) / 2, spread() / before);
      }
      this.settle();
      this.redraw();
    });
    const lift = (e: PointerEvent): void => {
      if (!this.fingers.delete(e.pointerId)) return;
      if (this.fingers.size === 0) node.classList.remove('screens-dragged');
      if (this.slipped || e.type !== 'pointerup') return;
      const { x, y } = this.start;
      this.onPress(this.x + (x - this.width / 2) / this.scale, this.z + (y - this.height / 2) / this.scale);
    };
    node.addEventListener('pointerup', lift);
    node.addEventListener('pointercancel', lift);
    node.addEventListener('wheel', (e) => {
      e.preventDefault();
      cancelAnimationFrame(this.going);
      const { x, y } = local(e);
      // Some mice count in lines. A pinch on a trackpad comes as a wheel with Ctrl, in small steps.
      const by = clamp(e.deltaY * (e.deltaMode === 1 ? 30 : 1), -120, 120);
      zoomAt(x, y, Math.exp(-by * (e.ctrlKey ? 0.012 : 0.0028)));
    }, { passive: false });
    node.addEventListener('keydown', (e) => {
      if (e.target !== node || e.ctrlKey || e.metaKey || e.altKey) return;
      const move = 90 / this.scale;
      const moves: Record<string, () => void> = {
        ArrowLeft: () => void (this.x -= move), ArrowRight: () => void (this.x += move),
        ArrowUp: () => void (this.z -= move), ArrowDown: () => void (this.z += move),
        '+': () => this.zoom(true), '=': () => this.zoom(true), '-': () => this.zoom(false),
        Enter: () => this.onPress(this.x, this.z),
      };
      const act = moves[e.key];
      node.classList.add('screens-by-keys');
      if (!act) return;
      e.preventDefault();
      cancelAnimationFrame(this.going);
      act();
      this.settle();
      this.redraw();
    });
  }
}
