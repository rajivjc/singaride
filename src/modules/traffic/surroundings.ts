import { DataTexture, LinearFilter, RGBAFormat, RepeatWrapping } from 'three';
import type { World } from '../../core/module.ts';
import { inShade } from '../../look/eyes.ts';
import { SUN_DIRECTION } from '../../look/sky.ts';

/**
 * What stands around the rider, for paint and glass to reflect. The scene's own reflection is
 * a picture of the sky alone, so this keeps the outline of the buildings in every direction, and
 * the shader works out walls, road and lit windows from it. It costs one row of pixels and no draws.
 */

/** Directions around the rider. The first looks north and they go clockwise. */
export const WAYS = 128;
/** Buildings further than this are left to the low skyline that is everywhere. */
export const REACH = 110;
/** Look again after this many metres, or this many seconds, because buildings arrive late. */
const STEP = 2.5;
const WAIT = 1.5;
/** Seconds to get most of the way to what was seen last. */
const SETTLE = 0.35;
/** Lower things, vehicles among them, are left out. */
const LOWEST = 5;
const EYE = 1.1;
/** Trees and towers a long way off: how high they reach, how pale they are and whether the sun is on them. */
const FAR_OFF = [0.045, 0.16, 0.25, 1] as const;
const TURN = Math.PI * 2;

const paleness = (x: number, z: number): number => {
  const n = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return n - Math.floor(n);
};

/**
 * For each direction: how high the buildings reach (1 is straight up), how pale the wall is,
 * how squarely the sun shines on it, and how far off it stands (1 is `REACH`).
 */
export function lookAround(world: Pick<World, 'blockersNear'>, x: number, y: number, z: number, out: Float32Array): void {
  for (let i = 0; i < out.length; i++) out[i] = FAR_OFF[i % 4]!;
  for (const b of world.blockersNear(x, z, REACH)) {
    if (b.kind !== 'ring' || b.top < y + LOWEST) continue;
    const { points } = b;
    const pale = 0.22 + 0.4 * paleness(points[0]!, points[1]!);
    for (let i = 0, j = points.length - 2; i < points.length; j = i, i += 2) {
      const [ax, az, bx, bz] = [points[j]! - x, points[j + 1]! - z, points[i]! - x, points[i + 1]! - z];
      const [ex, ez] = [bx - ax, bz - az];
      const cross = ax * ez - az * ex;
      const long = Math.hypot(ex, ez);
      if (long < 0.05) continue;
      /** The wall's distance, measured square to it. */
      const square = Math.abs(cross) / long;
      if (square < 0.5) continue;
      const from = Math.atan2(ax, -az);
      let sweep = Math.atan2(bx, -bz) - from;
      if (sweep > Math.PI) sweep -= TURN;
      if (sweep < -Math.PI) sweep += TURN;
      const start = (Math.min(from, from + sweep) / TURN) * WAYS;
      const end = start + (Math.abs(sweep) / TURN) * WAYS;
      // Towards the rider, whichever way round the outline goes.
      const [nx, nz] = cross > 0 ? [-ez / long, ex / long] : [ez / long, -ex / long];
      const facing = nx * -ax + nz * -az > 0 ? 1 : -1;
      const sun = Math.max(0, facing * (nx * SUN_DIRECTION.x + nz * SUN_DIRECTION.z));
      for (let k = Math.ceil(start - 0.5); k <= end - 0.5; k++) {
        const way = ((k + 0.5) / WAYS) * TURN;
        const away = square / Math.max(0.02, Math.abs(nx * Math.sin(way) - nz * Math.cos(way)));
        if (away > REACH) continue;
        const high = Math.atan((b.top - y - EYE) / away) / (Math.PI / 2);
        const at = (((k % WAYS) + WAYS) % WAYS) * 4;
        if (high <= out[at]!) continue;
        out[at] = high;
        out[at + 1] = pale;
        out[at + 2] = sun;
        out[at + 3] = away / REACH;
      }
    }
  }
}

export interface Surroundings {
  readonly uniforms: { around: { value: DataTexture }; roadSun: { value: number } };
  update(world: Pick<World, 'blockersNear'>, x: number, y: number, z: number, dt: number): void;
}

export function createSurroundings(): Surroundings {
  const seen = new Float32Array(WAYS * 4);
  const shown = new Float32Array(WAYS * 4);
  const pixels = new Uint8Array(WAYS * 4);
  for (let i = 0; i < seen.length; i++) pixels[i] = (seen[i] = shown[i] = FAR_OFF[i % 4]!) * 255;
  const texture = new DataTexture(pixels, WAYS, 1, RGBAFormat);
  texture.wrapS = RepeatWrapping;
  texture.magFilter = texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  const uniforms = { around: { value: texture }, roadSun: { value: 1 } };
  const last = { x: Infinity, z: Infinity, ago: 0 };
  let sun = 1;
  /** How long the picture still has to change. */
  let left = 0;
  return {
    uniforms,
    update(world, x, y, z, dt) {
      last.ago += dt;
      const moved = Math.hypot(x - last.x, z - last.z);
      if (moved > STEP || last.ago > WAIT) {
        lookAround(world, x, y, z, seen);
        sun = inShade(world, x, y + 1, z) ? 0 : 1;
        // After a jump to another place there is nothing to ease from.
        if (moved > 60) {
          shown.set(seen);
          uniforms.roadSun.value = sun;
        }
        Object.assign(last, { x, z, ago: 0 });
        left = SETTLE * 6;
      }
      if (left <= 0) return;
      left -= dt;
      const ease = 1 - Math.exp(-dt / SETTLE);
      for (let i = 0; i < shown.length; i++) {
        shown[i]! += (seen[i]! - shown[i]!) * ease;
        pixels[i] = shown[i]! * 255 + 0.5;
      }
      uniforms.roadSun.value += (sun - uniforms.roadSun.value) * ease;
      texture.needsUpdate = true;
    },
  };
}

/** Before `main`. */
export const SURROUNDINGS_PARS = /* glsl */ `
  uniform sampler2D around;
  uniform float roadSun;
  #if defined(USE_ENVMAP) && defined(USE_FOG)
  float chanceOf(vec2 at) { return fract(sin(dot(at, vec2(12.9898, 78.233))) * 43758.5453); }
  /** What a shiny surface at 'from' sees along 'way', given the sky there. */
  vec3 surroundings(vec3 from, vec3 way, vec3 sky, float rough) {
    float flatness = max(length(way.xz), 0.0001);
    vec3 outward = vec3(way.x, 0.0, way.z) / flatness;
    float turn = atan(way.x, -way.z) * 0.1591549;
    vec4 wall = texture2D(around, vec2(turn, 0.5));
    float climb = way.y / flatness;
    float up = atan(climb) * 0.6366198;
    float soft = 0.008 + rough * 0.16;
    float isWall = 1.0 - smoothstep(wall.r - soft, wall.r + soft, up);
    float isRoad = 1.0 - smoothstep(-soft, soft * 0.6, up);
    if (isWall <= 0.0) return sky;

    float away = wall.a * ${REACH.toFixed(1)};
    float high = from.y - ROAD_BELOW + climb * away;
    float upstairs = smoothstep(2.8, 4.2, high);
    // Rows of windows, until they get too small to see or too blurred.
    float storey = high / 3.5;
    float clear = (1.0 - smoothstep(0.25, 0.6, fwidth(storey))) * (1.0 - smoothstep(0.08, 0.16, rough));
    // Counted in the world, so that they stand still while the rider passes.
    vec2 hit = from.xz + outward.xz * away;
    vec2 pane = vec2((hit.x + hit.y) * 0.32, storey);
    clear *= 1.0 - smoothstep(0.25, 0.6, fwidth(pane.x));
    vec2 off = abs(fract(pane) - 0.5);
    float window = smoothstep(0.36, 0.24, off.x) * smoothstep(0.36, 0.24, off.y) * upstairs * clear;
    vec3 paint = mix(vec3(0.92, 0.98, 1.04), vec3(1.08, 0.98, 0.84), smoothstep(0.3, 0.5, wall.g)) * wall.g;
    vec3 stone = paint * mix(0.4, 1.0, upstairs) * (1.0 - 0.6 * window);
    // The road close beside a vehicle lies in its shade.
    float beside = 1.0 - 0.6 * smoothstep(0.25, 0.9, -way.y);
    vec3 walls;
    vec3 road;
    if (EVENING) {
      vec3 spot = isRoad > 0.5 ? from + way * min(ROAD_BELOW / max(-way.y, 0.02), 40.0) : vec3(from.x, from.y - ROAD_BELOW + high, from.z) + outward * away;
      vec3 lamps = lampLight(spot, isRoad > 0.5 ? vec3(0.0, 1.0, 0.0) : -outward);
      walls = stone * (skyLight(-outward) + 0.7 * lamps) * RECIPROCAL_PI;
      // Open shops with dark pillars and shutters between them.
      float shop = 0.25 + 0.75 * smoothstep(0.42, 0.2, abs(fract(pane.x * 0.5) - 0.5));
      float near = 1.0 - smoothstep(0.7, 1.0, wall.a);
      walls += vec3(1.0, 0.66, 0.34) * near * (window * step(0.72, chanceOf(floor(pane))) * 0.9 + (1.0 - upstairs) * shop * 0.3);
      road = 0.11 * (skyLight(vec3(0.0, 1.0, 0.0)) + lamps) * RECIPROCAL_PI;
    } else {
      vec3 sun = directionalLights[0].color;
      // In a shaded street only the upper floors are in the sun.
      float lit = wall.b * mix(smoothstep(9.0, 22.0, high), 1.0, roadSun);
      walls = stone * (skyLight(-outward) + sun * lit) * RECIPROCAL_PI;
      road = vec3(0.115, 0.112, 0.108) * (skyLight(vec3(0.0, 1.0, 0.0)) + sun * SUN_DIRECTION.y * roadSun) * RECIPROCAL_PI;
    }
    return mix(sky, mix(walls, road * beside, isRoad), isWall);
  }
  #endif
`.replaceAll('ROAD_BELOW', '0.8');

/** After three.js has looked up the reflected sky in `radiance`. */
export const SURROUNDINGS = /* glsl */ `
  #if defined(USE_ENVMAP) && defined(USE_FOG)
    vec3 mirrored = transformDirectionByInverseViewMatrix(reflect(-geometryViewDir, geometryNormal), viewMatrix);
    radiance = surroundings(cameraPosition + vToSurface, mirrored, radiance, material.roughness);
    // A picture has no glare, so what shines faintly in life would hardly show. Raise that, and lower
    // what is seen at a slant, so that the paint's own colour still shows through. Windows are two sheets of glass and mirror more.
    float pane = 1.0 - smoothstep(0.055, 0.06, vSurf.x);
    radiance *= mix(mix(0.55, 1.1, pane), mix(2.6, 3.2, pane), saturate(dot(geometryNormal, geometryViewDir)));
  #endif
`;
