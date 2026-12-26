import {
  CustomToneMapping, Fog, FogExp2, Mesh, PlaneGeometry, Scene, type Material, type Object3D, type PerspectiveCamera, type WebGLRenderer,
} from 'three';
import { installChunks } from '../look/chunks.ts';
import { EVENING_EXPOSURE, MOON_COLOUR, MOON_STRENGTH, facts, setDarkness, type TimeOfDay } from '../look/evening.ts';
import { createEyes } from '../look/eyes.ts';
import { groundMaterials } from '../look/ground.ts';
import { lamps } from '../look/lamps.ts';
import { createLight } from '../look/light.ts';
import { groundNoise, waveNoise } from '../look/noise.ts';
import { createOpenness } from '../look/openness.ts';
import { createRehearse, type Rehearse } from '../look/rehearse.ts';
import { SUN_COLOUR, SUN_STRENGTH, createSky } from '../look/sky.ts';
import { createSkyCopies, type SkyCopies } from '../look/skycopy.ts';
import { createWarmUp } from '../look/warm.ts';
import { createWater, type Water } from '../look/water.ts';
import { tooThin } from '../world/detail.ts';
import type { Rehearsal } from './arrivals.ts';
import type { AppEvents, Quality, Registry, Rider, World } from './module.ts';

/** How far the camera sees. Haze hides everything before this. */
export const VIEW_DISTANCE = 1600;

/** In full sun. look/eyes.ts raises it in the shade. */
const EXPOSURE = 0.95;
/** Seconds from dusk to night. */
const NIGHTFALL = 5;

export interface Environment {
  /** Keeps the sky, sea and shadows centred on the rider, then draws what the water mirrors. */
  update(rider: Readonly<Rider>, world: World, camera: PerspectiveCamera, dt: number): void;
  /** Has the browser start on the shaders for whichever of these the water mirrors. */
  prepareMirror(objects: Object3D[], camera: PerspectiveCamera, only?: Object3D): void;
  /** Call when these are about to be drawn for the first time. */
  introduce(objects: Object3D[]): void;
  /** The haze for a time of day. Shaders depend on which kind the scene has: see look/evening.ts. */
  haze(time: TimeOfDay): Fog | FogExp2;
  /**
   * Has the browser start on the shaders for a time of day that nothing in the scene uses yet, and
   * load its clouds. Resolves once they are here, or won't come soon.
   */
  prepare(time: TimeOfDay, camera: PerspectiveCamera): Promise<void>;
  /**
   * What to draw once, out of sight, before a time of day begins: `mesh`, or with none the
   * things that aren't in the scene yet. Do one of them a frame, before the frame is drawn.
   */
  rehearsals(time: TimeOfDay, camera: PerspectiveCamera, mesh?: Mesh): Rehearsal[];
  /** Changes the light at once, or slowly from dusk to night and back. */
  setTime(time: TimeOfDay): void;
}

/** Sets up everything about the picture that isn't a thing in the city. */
export function createEnvironment(
  renderer: WebGLRenderer, scene: Scene, materials: Registry<Material>, events: AppEvents, time: TimeOfDay, quality?: Quality,
): Environment {
  installChunks(VIEW_DISTANCE);
  // Defined in look/chunks.ts.
  renderer.toneMapping = CustomToneMapping;
  // Turns the haze on. Its colour and distance are worked out in look/chunks.ts.
  const hazes = { day: new Fog(0xffffff, 0, VIEW_DISTANCE), evening: new FogExp2(0xffffff) };
  const haze = (at: TimeOfDay): Fog | FogExp2 => (at === 'morning' ? hazes.day : hazes.evening);
  scene.fog = haze(time);

  for (const [name, material] of groundMaterials(groundNoise())) materials.register(name, material);
  const water: Water = createWater(waveNoise());
  materials.register('water', water.material);

  const warmUp = createWarmUp();

  const light = createLight(scene, renderer);
  const openness = createOpenness(renderer, scene);
  for (const type of ['tile-loaded', 'tile-unloaded'] as const) {
    events.on(type, (tile) => {
      light.sceneChanged(tile);
      openness.sceneChanged(tile.layer);
    });
  }

  // Shiny materials reflect a small, blurred copy of the sky. There is one for each time of day.
  const copies = new Map<TimeOfDay, ReturnType<SkyCopies['make']>>();
  /** What is left to do for the next copy, one step a frame. */
  let copying: (() => void)[] = [];
  const reflectSky = (): void => {
    const copy = copies.get(time) ?? skyCopies.make();
    copies.set(time, copy);
    scene.environment = copy.texture;
  };
  const sky = createSky(VIEW_DISTANCE * 0.5, time !== 'morning', (evening) => {
    const old: ReturnType<SkyCopies['make']>[] = [];
    for (const [at, copy] of copies) {
      if ((at !== 'morning') !== evening) continue;
      old.push(copy);
      copies.delete(at);
    }
    if ((time !== 'morning') !== evening) {
      for (const copy of old) copy.dispose();
      return;
    }
    copying = [];
    // On the way from dusk to night, a new copy is made at the end.
    if (dark.shown !== dark.wanted) return;
    reflectSky();
    for (const copy of old) copy.dispose();
  });
  const skyCopies = createSkyCopies(renderer, sky.mesh, VIEW_DISTANCE);
  // Now without clouds, and again with them. Shaders depend on there being a reflection at all.
  if (time === 'morning') reflectSky();

  /** 0 at dusk, 1 at night. `shown` follows `wanted`. */
  const dark = { shown: 0, wanted: 0 };
  const showEvening = (): void => {
    const { shown } = dark;
    setDarkness(shown);
    light.shine(MOON_COLOUR, MOON_STRENGTH.dusk + (MOON_STRENGTH.night - MOON_STRENGTH.dusk) * shown);
  };
  const setTime = (next: TimeOfDay): void => {
    const was = scene.fog;
    copying = [];
    scene.fog = haze(next);
    if (next === 'morning') {
      sky.setEvening(false);
      light.shine(SUN_COLOUR, SUN_STRENGTH);
    } else {
      dark.wanted = next === 'night' ? 1 : 0;
      if (was === hazes.evening && time !== 'morning') {
        time = next;
        return;
      }
      dark.shown = dark.wanted;
      sky.setEvening(true);
      showEvening();
    }
    time = next;
    reflectSky();
  };
  if (time !== 'morning') {
    const first = time;
    time = 'morning';
    setTime(first);
  }

  // Under everything, so the edge of the built area looks like open sea.
  const sea = new Mesh(new PlaneGeometry(VIEW_DISTANCE * 4, VIEW_DISTANCE * 4).rotateX(-Math.PI / 2), water.material);
  sea.name = 'sea';
  sea.position.y = -8;
  // After the ground, which hides most of it.
  sea.renderOrder = 2;
  scene.add(sky.mesh, sea);

  const eyes = createEyes();
  let rehearsal: Rehearse | null = null;
  const onePixel = new Uint8Array(4);
  /** Reading a pixel waits for the graphics card. */
  const settle = (): void => {
    const gl = renderer.getContext();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, onePixel);
  };

  if (quality) {
    const suit = (): void => {
      light.resize(quality.pick({ low: 1024, medium: 1536, high: 2048 }));
      water.streaks = quality.pick({ low: false, medium: false, high: true });
      water.scale = quality.pick({ low: 0.25, medium: 0.4, high: 0.5 });
      tooThin.picture = quality.pick({ low: 0.9, medium: 0.5, high: 0.5 });
    };
    quality.onChange(suit);
    suit();
  }

  return {
    haze,
    setTime,
    prepare(next, camera) {
      const evening = next !== 'morning';
      if (evening) lamps.prepare(renderer);
      const { fog } = scene;
      scene.fog = haze(next);
      try {
        return sky.prepare(renderer, camera, evening, scene);
      } finally {
        scene.fog = fog;
      }
    },
    rehearsals(next, camera, mesh) {
      const rehearse = (rehearsal ??= createRehearse(renderer, scene, camera));
      const { mesh: dome } = sky;
      if (mesh) {
        let root: Object3D = mesh;
        while (root.parent && root.parent !== scene) root = root.parent;
        // Some things only cast shadows or are only mirrored.
        const seen = mesh.layers.test(camera.layers) ? [null] : [];
        const mirrored = water.mirrors(root) ? [water.sample] : [];
        return [...seen, ...mirrored].map((to) => ({
          draw: () => {
            // Its tile may have gone since.
            if (!root.parent) return;
            rehearse(mesh, haze(next), to);
            settle();
          },
        }));
      }
      /** With the sky, and for the evening the darkness, that this time of day will have. */
      const inItsSky = (draw: () => void, at = next) => () => {
        const { material } = dome;
        const { x } = facts;
        sky.setEvening(next !== 'morning');
        if (time === 'morning' && next !== 'morning') setDarkness(at === 'night' ? 1 : 0);
        try {
          draw();
        } finally {
          dome.material = material;
          if (time === 'morning' && next !== 'morning') facts.x = x;
        }
      };
      const copyOf = (at: TimeOfDay): (() => void)[] =>
        copies.has(at) ? [] : skyCopies.steps((copy) => copies.set(at, copy)).map((step) => inItsSky(step, at));
      const all = [
        inItsSky(() => rehearse(dome, haze(next), null)),
        inItsSky(() => rehearse(dome, haze(next), water.sample)),
        ...(next === 'morning' ? [copyOf('morning')] : [copyOf('dusk'), copyOf('night'), () => lamps.rehearse(renderer)]).flat(),
      ];
      return all.map((act) => ({
        draw: () => {
          act();
          settle();
        },
      }));
    },
    prepareMirror: (objects, camera, only) => water.prepare(renderer, scene, objects, camera, only),
    introduce(objects) {
      objects.forEach(warmUp.added);
      // Their shadows have to be drawn too.
      light.sceneChanged();
    },
    update(rider, world, camera, dt) {
      const { position } = rider;
      sky.mesh.position.set(position.x, 0, position.z);
      // Whole ripple patterns, so the waves don't slide along with the rider.
      sea.position.x = Math.round(position.x / 256) * 256;
      sea.position.z = Math.round(position.z / 256) * 256;
      light.follow(position, dt);
      if (time === 'morning') {
        openness.follow(position, dt, light.busy);
        renderer.toneMappingExposure = EXPOSURE * eyes(rider, world, dt);
      } else {
        if (dark.shown !== dark.wanted) {
          const step = dt / NIGHTFALL;
          dark.shown += Math.max(-step, Math.min(step, dark.wanted - dark.shown));
          showEvening();
          if (dark.shown === dark.wanted) {
            const at = time;
            const show = (): void => {
              if (time === at) reflectSky();
            };
            copying = copies.has(at) ? [show] : [...skyCopies.steps((copy) => copies.set(at, copy)), show];
          } else copying = [];
        }
        copying.shift()?.();
        facts.y = (facts.y + dt) % 3600;
        renderer.toneMappingExposure = EVENING_EXPOSURE.dusk + (EVENING_EXPOSURE.night - EVENING_EXPOSURE.dusk) * dark.shown;
        lamps.paint(renderer, position.x, position.z);
      }
      // Materials need preparing for the reflection separately.
      water.reflect(renderer, scene, camera, dt, warmUp.update());
    },
  };
}
