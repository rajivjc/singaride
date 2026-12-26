import { DirectionalLight, Object3D, SphericalHarmonics3, Vector3, type Color, type Scene, type WebGLRenderer } from 'three';
import { NO_FAR_SHADOW } from '../world/build.ts';
import { TILE_SIZE, tileOrigin } from '../world/grid.ts';
import { CAST_LAYERS, MOVING, type ShadowMap } from './cast.ts';
import { createRedraw } from './redraw.ts';
import { SUN_COLOUR, SUN_DIRECTION, SUN_STRENGTH, clearSky } from './sky.ts';

/**
 * One shadow map for each distance. `reach` is half its width in metres and
 * `step` how far the rider goes before it moves. `lift` is how many shadow pixels a
 * surface is raised before looking up its shade.
 *
 * `near` is drawn every frame, so it holds only things that move, on top of the
 * others. Its `lift` is small, so fingers still shade the handlebar. The others
 * hold only still things and are drawn again when they move or a tile arrives.
 * `layers` are the three.js layers each draws. See cast.ts for how to get into one.
 */
export const SHADOWS = [
  { name: 'near', reach: 10, size: 2048, step: 0, lift: 2, layers: [MOVING, CAST_LAYERS.near] },
  { name: 'close', reach: 18, size: 2048, step: 4, lift: 2, layers: [0, NO_FAR_SHADOW, CAST_LAYERS.close] },
  { name: 'middle', reach: 72, size: 2048, step: 12, lift: 1.6, layers: [0, NO_FAR_SHADOW, CAST_LAYERS.middle] },
  { name: 'far', reach: 380, size: 2048, step: 40, lift: 1.6, layers: [0, CAST_LAYERS.far] },
] as const;
/** Sky light compared with the sky as drawn. Lower gives deeper shade. */
const STRENGTH = 1;
/** Far enough towards the sun for the tallest tower to be inside the map. */
const SUN_DISTANCE = 900;
/** Seconds between redraws while tiles are arriving. */
const TILE_WAIT = 0.25;
/** Tile layers with only small things in them, whose shadows are short. */
const SMALL = /^(building-details|shopfronts|shop-goods|fronts|murals|street|props|river-details)\b/;
/** How far the longest shadows fall: from the tallest tower, and from a lamp post or a canopy. */
const FALL = { tower: 280 / Math.tan(Math.asin(SUN_DIRECTION.y)), small: 15 / Math.tan(Math.asin(SUN_DIRECTION.y)) };

/**
 * Light from the whole sky and off the ground, worked out from the sky's own
 * colours. chunks.ts writes it into the shaders, because it never changes.
 */
export function skyLight(): SphericalHarmonics3 {
  const sh = new SphericalHarmonics3();
  const basis = new Array<number>(9).fill(0);
  const dir = new Vector3();
  const count = 4096;
  const weight = ((4 * Math.PI) / count) * STRENGTH;
  // Sunlit ground, mostly grass and paving.
  const ground = [0.34, 0.3, 0.2];
  for (let i = 0; i < count; i++) {
    const y = 1 - (2 * i + 1) / count;
    const angle = i * Math.PI * (3 - Math.sqrt(5));
    const flat = Math.sqrt(1 - y * y);
    dir.set(Math.cos(angle) * flat, y, Math.sin(angle) * flat);
    const colour = y > 0 ? clearSky(dir) : ground;
    // Bright cloud, counted as more of the sky than it covers, or shade would turn blue.
    const white = y > 0 ? 0.6 : 0;
    SphericalHarmonics3.getBasisAt(dir, basis);
    sh.coefficients.forEach((c, k) => {
      const b = basis[k]! * weight;
      c.x += (colour[0]! * (1 - white) + 0.7 * white) * b;
      c.y += (colour[1]! * (1 - white) + 0.68 * white) * b;
      c.z += (colour[2]! * (1 - white) + 0.66 * white) * b;
    });
  }
  return sh;
}

/** Metres from a point to the shadow a tile can cast, 0 if it is inside. */
function toShadow(tx: number, ty: number, fall: number, x: number, z: number): number {
  const o = tileOrigin(tx, ty);
  const flat = Math.hypot(SUN_DIRECTION.x, SUN_DIRECTION.z);
  const along = { x: -SUN_DIRECTION.x / flat, z: -SUN_DIRECTION.z / flat };
  const dx = x - (o.x + TILE_SIZE / 2);
  const dz = z - (o.z + TILE_SIZE / 2);
  const t = Math.min(Math.max(dx * along.x + dz * along.z, 0), fall);
  // The circle round the tile, swept along the ground away from the sun.
  return Math.max(0, Math.hypot(dx - t * along.x, dz - t * along.z) - TILE_SIZE * Math.SQRT1_2);
}

/** Which maps a tile's shadows can fall in, with the rider at x, z. */
export function mapsReached({ layer, tx, ty }: TilePlace, x: number, z: number): ShadowMap[] {
  const small = SMALL.test(layer);
  const away = toShadow(tx, ty, small ? FALL.small : FALL.tower, x, z);
  // Maps are square, and the rider can go a step before they follow.
  return SHADOWS.filter((s) => s.name !== 'near' && !(small && s.name === 'far') && away < s.reach * Math.SQRT2 + s.step)
    .map((s) => s.name);
}

export interface TilePlace {
  layer: string;
  tx: number;
  ty: number;
}

/**
 * Metres from the rider within which something this tall can cast a shadow into a
 * map. The sun is low, so this is much more than the map's reach.
 */
export function castsFrom(map: ShadowMap, height: number): number {
  const { reach, step } = SHADOWS.find((s) => s.name === map)!;
  const { x, y, z } = SUN_DIRECTION;
  return (reach + step + height * Math.hypot(x, z)) / y;
}

export interface Light {
  /** Call every frame, before drawing. */
  follow(rider: Readonly<Vector3>, dt: number): void;
  /** Something that doesn't move has appeared or gone: a tile, or anything at all if none is given. */
  sceneChanged(tile?: TilePlace): void;
  /** Changes the sun for the moon, or back. The moon stands in the same place. */
  shine(colour: Color, strength: number): void;
  /** A shadow map is being drawn, so there is less time for other work. */
  readonly busy: boolean;
  /** Pixels along each side of every shadow map. */
  resize(size: number): void;
}

export function createLight(scene: Scene, renderer: Pick<WebGLRenderer, 'shadowMap' | 'clear'>): Light {
  // Axes of the shadow maps, so they can move by whole pixels and edges don't crawl.
  const right = new Vector3().crossVectors(new Vector3(0, 1, 0), SUN_DIRECTION).normalize();
  const up = new Vector3().crossVectors(SUN_DIRECTION, right);

  const maps = SHADOWS.map(({ name, reach, size, step, lift, layers }, i) => {
    const sun = new DirectionalLight(SUN_COLOUR, SUN_STRENGTH);
    sun.name = `sun-${i}`;
    sun.castShadow = true;
    const { shadow } = sun;
    const texel = (2 * reach) / size;
    shadow.mapSize.set(size, size);
    shadow.normalBias = texel * lift;
    shadow.bias = -0.00004;
    shadow.autoUpdate = step === 0;
    Object.assign(shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: SUN_DISTANCE * 1.7 });
    shadow.camera.updateProjectionMatrix();
    shadow.camera.layers.disableAll();
    for (const layer of layers) shadow.camera.layers.enable(layer);
    // three.js finds the light's direction from its target, so each needs its own.
    sun.target = new Object3D();
    scene.add(sun, sun.target);
    return { name, sun, reach, step, lift, texel, at: new Vector3(Infinity, 0, 0), changed: false, stale: true };
  });

  const rider = new Vector3(Infinity, 0, 0);
  let tileThisFrame = false;
  let sinceTiles = 0;
  const centre = new Vector3();
  const from = new Vector3();

  const redraw = createRedraw(renderer, scene);

  /** Puts `centre` where a map should be, in whole pixels of it. */
  const place = (texel: number): Vector3 => {
    const a = Math.round(rider.dot(right) / texel) * texel;
    const b = Math.round(rider.dot(up) / texel) * texel;
    const c = rider.dot(SUN_DIRECTION);
    return centre.set(0, 0, 0).addScaledVector(right, a).addScaledVector(up, b).addScaledVector(SUN_DIRECTION, c);
  };

  return {
    get busy() {
      return redraw.doing !== null;
    },
    follow(position, dt) {
      rider.copy(position);
      sinceTiles += dt;
      // Building a tile is already work enough for one frame.
      const busy = tileThisFrame;
      tileThisFrame = false;
      if (!busy && sinceTiles > TILE_WAIT && maps.some((m) => m.changed)) {
        sinceTiles = 0;
        for (const map of maps) {
          map.stale ||= map.changed;
          map.changed = false;
        }
      }
      for (const map of maps) {
        const { sun, step } = map;
        const moved = map.at.distanceTo(rider);
        // The rider has just arrived, or has jumped to another place.
        const atOnce = step > 0 && moved > step * 4;
        if (step > 0 && !atOnce && (redraw.doing || busy || (moved < step && !map.stale))) continue;
        map.at.copy(rider);
        map.stale = false;
        const target = place(map.texel);
        from.copy(target).addScaledVector(SUN_DIRECTION, SUN_DISTANCE);
        if (atOnce) for (const other of maps) other.stale ||= other.sun === redraw.doing;
        if (step > 0) redraw.start(sun, from, target, atOnce);
        // three.js gets the direction of the light from these, too.
        sun.target.position.copy(target);
        sun.position.copy(from);
        sun.updateMatrixWorld();
        sun.target.updateMatrixWorld();
      }
    },
    resize(size) {
      if (maps[0]!.sun.shadow.mapSize.x === size) return;
      redraw.forget();
      for (const map of maps) {
        const { shadow } = map.sun;
        map.texel = (2 * map.reach) / size;
        shadow.normalBias = map.texel * map.lift;
        shadow.mapSize.set(size, size);
        shadow.map?.dispose();
        shadow.map = null;
        // As if the rider had jumped, so that all of them are drawn in the next frame.
        map.at.set(Infinity, 0, 0);
      }
    },
    sceneChanged(tile) {
      const reached = tile && mapsReached(tile, rider.x, rider.z);
      for (const map of maps) if (!reached || reached.includes(map.name)) map.changed = true;
      tileThisFrame = true;
    },
    shine(colour, strength) {
      for (const { sun } of maps) {
        sun.color.copy(colour);
        sun.intensity = strength;
      }
    },
  };
}
