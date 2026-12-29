import { Group, Mesh, type Object3D } from 'three';
import { loading } from '../../core/loading.ts';

/** One thing drawn at different levels of detail. `upTo` is in metres from its edge. */
export interface Place {
  x: number;
  z: number;
  /** Distance is measured from this far out. */
  radius?: number;
  levels: { upTo: number; make(): Object3D }[];
  /** Show it in the mirror of the lakes. */
  mirrored?: boolean;
}

interface Slot {
  place: Place;
  made: (Object3D | undefined)[];
  shown: number;
}

/** Levels change this many metres late on the way out, so that they don't flicker at the edge. */
const SLACK = 6;

/**
 * Makes things when the rider first comes near enough, at most one a frame, and
 * then shows the level that suits the distance.
 */
export class Detail {
  /** The lakes mirror whatever is named like a building. See src/look/water.ts. */
  readonly mirrored = new Group();
  readonly plain = new Group();
  private slots: Slot[] = [];
  /** Whoever waits for the view waits until everything here is made and can be drawn. */
  private release: (() => void) | null = null;

  constructor() {
    this.mirrored.name = 'buildings/gardens';
    this.plain.name = 'gardens';
  }

  add(...places: Place[]): void {
    for (const place of places) this.slots.push({ place, made: [], shown: -1 });
  }

  /** True when something new was made. */
  update(x: number, z: number): boolean {
    let nearest: { slot: Slot; level: number; far: number } | null = null;
    for (const slot of this.slots) {
      const { place, made, shown } = slot;
      const far = Math.max(0, Math.hypot(place.x - x, place.z - z) - (place.radius ?? 0));
      const level = place.levels.findIndex(({ upTo }, i) => far < upTo + (i === shown ? SLACK : 0));
      if (level === shown) continue;
      if (level >= 0 && !made[level]) {
        if (!nearest || far < nearest.far) nearest = { slot, level, far };
        continue;
      }
      this.show(slot, level);
    }
    if (!nearest) {
      if (this.release && !this.unprepared()) {
        this.release();
        this.release = null;
      }
      return false;
    }
    this.release ??= loading.hold();
    const { slot, level } = nearest;
    const object = slot.place.levels[level]!.make();
    object.traverse((o) => {
      o.matrixAutoUpdate = false;
    });
    slot.made[level] = object;
    (slot.place.mirrored ? this.mirrored : this.plain).add(object);
    object.updateMatrixWorld(true);
    this.show(slot, level);
    return true;
  }

  /** Whether anything is still out of the picture while its shaders are prepared. See src/core/arrivals.ts. */
  private unprepared(): boolean {
    let some = false;
    for (const group of [this.mirrored, this.plain]) {
      group.traverseVisible((o) => {
        if (o instanceof Mesh && o.layers.mask === 0) some = true;
      });
    }
    return some;
  }

  private show(slot: Slot, level: number): void {
    slot.made.forEach((o, i) => {
      if (o) o.visible = i === level;
    });
    slot.shown = level;
  }
}
