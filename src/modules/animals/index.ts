import { downloads } from '../../core/download.ts';
import { Vector3, type Object3D } from 'three';
import type { AppModule } from '../../core/module.ts';
import { SUN_DIRECTION } from '../../look/sky.ts';
import { unpackModel } from '../bike/modelfile.ts';
import modelUrl from './animals.model?url';
import { AnimalView, type Sight } from './draw.ts';
import { Life } from './life.ts';
import { Perch } from './perch.ts';
import type { Kind } from './rigs.ts';
import type { Scene, SoundKind } from './scene.ts';
import { Splashes } from './splashes.ts';

export interface AnimalSound { kind: SoundKind; x: number; y: number; z: number }
/** Nobody may be listening, so only the newest are kept. */
const KEPT = 30;
/** Beyond this many metres a bird or a cat is a few pixels. */
const SEEN = 120;

let sounds: AnimalSound[] = [];
let life: Life | null = null;
let perch: Perch | null = null;
let view: AnimalView | null = null;
let splashes: Splashes | null = null;
let scene: Scene | null = null;
let steering: Object3D | null = null;
let lastBell = 0;
const facing = new Vector3();
const shown: Sight[] = [];

/** Mynahs, pigeons, egrets, otters and cats. They live in the same places on every ride. */
export default {
  id: 'animals',
  // After the bike, which one of them sits on, and the camera.
  order: 250,
  async init(app) {
    const { events, world, quality } = app;
    const all = new Life(quality);
    const mynah = new Perch(0.37);
    [life, perch] = [all, mynah];
    const water = new Splashes();
    splashes = water;
    scene = {
      world, now: 0,
      rider: { x: 0, y: 0, z: 0, speed: 0, fx: 0, fz: -1, still: 0, rang: false },
      say(kind, x, y, z) {
        sounds.push({ kind, x, y, z });
        if (sounds.length > KEPT) sounds.shift();
      },
      splash: (x, z, size) => water.add(x, z, size),
    };
    events.on('tile-loaded', (tile) => all.addTile(tile));
    events.on('tile-unloaded', ({ layer, tx, ty }) => all.removeTile(layer, tx, ty));
    events.on('spawn', () => {
      all.clear();
      mynah.clear();
    });
    // The city comes first. They are fetched once the ride has begun.
    const stop = events.on('spawn', () => {
      stop();
      void downloads.file(modelUrl, { priority: 'low' }).then(async (file) => {
        const made = new AnimalView(await unpackModel(new Uint8Array(file)), SUN_DIRECTION);
        made.group.add(water.points);
        app.scene.add(made.group);
        view = made;
      }).catch((e: unknown) => console.warn('The animals could not be loaded:', e));
    });
  },
  update(dt, app) {
    if (!life || !perch || !view || !scene || !splashes) return;
    const { rider: r } = scene;
    const { position, heading, speed, bell } = app.rider;
    [r.x, r.y, r.z] = [position.x, position.y, position.z];
    r.speed = Math.abs(speed);
    [r.fx, r.fz] = [Math.sin(heading), -Math.cos(heading)];
    r.still = r.speed < 0.15 && !app.controlsHeld ? r.still + dt : 0;
    r.rang = bell !== lastBell;
    lastBell = bell;
    scene.now += dt;

    life.update(dt, scene);
    // One visitor at a time.
    steering ??= app.scene.getObjectByName('steering') ?? null;
    perch.update(dt, scene, steering, life.visited);
    splashes.update(dt, app.renderer.domElement.height);

    const { camera } = app;
    camera.getWorldDirection(facing);
    const { x, z } = camera.position;
    shown.length = 0;
    life.list(shown);
    if (perch.here) shown.push(perch.bird);
    let kept = 0;
    for (const s of shown) {
      const [dx, dz] = [s.x - x, s.z - z];
      s.away = Math.hypot(dx, dz);
      // Behind the camera, only those whose shadow could fall into view are drawn.
      if (s.away < SEEN && dx * facing.x + dz * facing.z > -2.5) shown[kept++] = s;
    }
    shown.length = kept;
    shown.sort((a, b) => a.away - b.away);
    view.show(shown, splashes.rings);
  },
} satisfies AppModule;


/** What has been heard since the last call: calls, wings and splashes, with where they came from. */
export function animalSounds(): AnimalSound[] {
  const heard = sounds;
  sounds = [];
  return heard;
}

/** Everyone who is out near the rider, for sounds and for tests. */
export function animals(): { kind: Kind; x: number; y: number; z: number }[] {
  const list: Sight[] = [];
  life?.list(list);
  if (perch?.here) list.push(perch.bird);
  return list.map(({ kind, x, y, z }) => ({ kind, x, y, z }));
}
