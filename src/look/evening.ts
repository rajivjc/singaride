import { Color, ShaderLib, SphericalHarmonics3, Texture, Vector3, Vector4 } from 'three';

/**
 * Dusk and night.
 *
 * Day and evening share their shaders: a second set takes more memory than some phones have
 * left. So put anything for the evening in `if (EVENING) { ... }`, in the `main` of a vertex or
 * a fragment shader with haze. It is the same for a whole picture, so the other side costs
 * next to nothing. A shader without haze never sees an evening.
 *
 * Such code can read these, in any shader with the usual `#include`s:
 * - `eveningFacts.x`: 0 at dusk to 1 at night. `eveningFacts.y`: seconds, for slow changes.
 * - `lampLight(at, normal)`, in a fragment shader: light from every lamp around, for a point in the world. Lit
 *   materials already have it.
 *
 * A full moon stands exactly where the sun does in the morning, so shadows and clouds
 * need nothing new. A full moon does rise in the east as the sun sets.
 */
export type TimeOfDay = 'morning' | 'dusk' | 'night';
export const isTime = (name: unknown): name is TimeOfDay => (TIMES as readonly unknown[]).includes(name);
export const TIMES: readonly TimeOfDay[] = ['morning', 'dusk', 'night'];

type Rgb = readonly [number, number, number];

/** Where the sun has gone down: a little north of west in June. */
const SUNSET_AZIMUTH = (293.4 * Math.PI) / 180;
const SUNSET = { x: Math.sin(SUNSET_AZIMUTH), z: -Math.cos(SUNSET_AZIMUTH) };

const DUSK = {
  zenith: [0.026, 0.055, 0.17], east: [0.125, 0.115, 0.215], pink: [0.23, 0.07, 0.085], ember: [0.85, 0.32, 0.05], band: [0.75, 0.3, 0.02],
} as const satisfies Record<string, Rgb>;
/** The city lights the haze from below, so the sky is never black here but a dull purple, and orange low down. */
const NIGHT = { zenith: [0.0105, 0.0105, 0.021], horizon: [0.037, 0.0285, 0.036], glow: [0.07, 0.034, 0.013] } as const satisfies Record<string, Rgb>;

export const MOON_COLOUR = new Color(0.62, 0.74, 1);
export const MOON_STRENGTH = { dusk: 0.1, night: 0.24 };
export const EVENING_EXPOSURE = { dusk: 1.08, night: 1.3 };
/** What lit streets throw back up at walls and the undersides of things. */
const GROUND = { dusk: [0.075, 0.06, 0.055], night: [0.062, 0.048, 0.036] } as const satisfies Record<string, Rgb>;

const vec3 = (v: Rgb): string => `vec3(${v.map((n) => n.toFixed(5)).join(', ')})`;

/** `EVENING` for every shader. One that is only for one of the two can define it as `true` or `false` beforehand. */
export const EVENING_GLSL = /* glsl */ `
  #ifndef EVENING_GLSL
  #define EVENING_GLSL
  uniform vec4 eveningFacts;
  #ifndef EVENING
    #ifdef USE_FOG
      #define EVENING ( eveningFacts.z > 0.5 )
    #else
      #define EVENING false
    #endif
  #endif
  #endif
`;

/** Same use as the morning's `daySky` in sky.ts. `duskSky` and `nightSky` below are the same sums. */
export const EVENING_SKY_GLSL = /* glsl */ `
  vec3 eveningSky(vec3 dir) {
    float up = max(dir.y, 0.0);
    float west = 0.5 + 0.5 * dot(dir.xz, vec2(${SUNSET.x.toFixed(5)}, ${SUNSET.z.toFixed(5)})) / max(length(dir.xz), 0.001);
    west *= west;
    float low = exp(-up * 3.6);
    float lowest = low * low * low;
    vec3 dusk = mix(${vec3(DUSK.zenith)}, ${vec3(DUSK.east)}, low);
    dusk += ${vec3(DUSK.pink)} * west * low * sqrt(low) + ${vec3(DUSK.ember)} * west * west * lowest
      + ${vec3(DUSK.band)} * west * lowest * lowest * lowest;
    vec3 night = mix(${vec3(NIGHT.zenith)}, ${vec3(NIGHT.horizon)}, low) + ${vec3(NIGHT.glow)} * lowest * low;
    return mix(dusk, night, eveningFacts.x);
  }
`;

function duskSky(dir: Vector3): Rgb {
  const up = Math.max(dir.y, 0);
  const west = (0.5 + (0.5 * (dir.x * SUNSET.x + dir.z * SUNSET.z)) / Math.max(Math.hypot(dir.x, dir.z), 0.001)) ** 2;
  const low = Math.exp(-up * 3.6);
  const at = (i: 0 | 1 | 2): number =>
    DUSK.zenith[i] + (DUSK.east[i] - DUSK.zenith[i]) * low + DUSK.pink[i] * west * low ** 1.5 + DUSK.ember[i] * west * west * low ** 3 + DUSK.band[i] * west * low ** 9;
  return [at(0), at(1), at(2)];
}

function nightSky(dir: Vector3): Rgb {
  const low = Math.exp(-Math.max(dir.y, 0) * 3.6);
  const at = (i: 0 | 1 | 2): number => NIGHT.zenith[i] + (NIGHT.horizon[i] - NIGHT.zenith[i]) * low + NIGHT.glow[i] * low ** 4;
  return [at(0), at(1), at(2)];
}

/** Light on a surface from a whole sky and off the ground below it. */
export function lightFrom(sky: (dir: Vector3) => Rgb, ground: Rgb): SphericalHarmonics3 {
  const sh = new SphericalHarmonics3();
  const basis = new Array<number>(9).fill(0);
  const dir = new Vector3();
  const count = 4096;
  const weight = (4 * Math.PI) / count;
  for (let i = 0; i < count; i++) {
    const y = 1 - (2 * i + 1) / count;
    const angle = i * Math.PI * (3 - Math.sqrt(5));
    const flat = Math.sqrt(1 - y * y);
    dir.set(Math.cos(angle) * flat, y, Math.sin(angle) * flat);
    const colour = y > 0 ? sky(dir) : ground;
    SphericalHarmonics3.getBasisAt(dir, basis);
    sh.coefficients.forEach((c, k) => {
      c.x += colour[0] * basis[k]! * weight;
      c.y += colour[1] * basis[k]! * weight;
      c.z += colour[2] * basis[k]! * weight;
    });
  }
  return sh;
}

/**
 * three.js gives every material its own copy of the standard uniforms. These answer a
 * request for a copy with themselves, so setting one here sets it everywhere.
 */
class SharedVector3 extends Vector3 {
  override clone(): this {
    return this;
  }
}
export class SharedVector4 extends Vector4 {
  override clone(): this {
    return this;
  }
}

export const facts = new SharedVector4(0, 0, 0, 0);
/** Middle x and z, then half the width in metres, of the picture of lamps close by and the one of the whole city. */
export const lampAreas = { near: new SharedVector4(0, 0, 1, 0), far: new SharedVector4(0, 0, 1, 0) };
const skyLight = Array.from({ length: 9 }, () => new SharedVector3());

/** Adds the evening's uniforms to every built-in material that can be in haze. */
export function installEvening(near: Texture, far: Texture): void {
  for (const texture of [near, far]) texture.clone = () => texture as never;
  for (const { uniforms } of Object.values(ShaderLib)) {
    if (!('fogColor' in uniforms)) continue;
    Object.assign(uniforms, {
      eveningFacts: { value: facts },
      eveningSkyLight: { value: skyLight },
      lampsNear: { value: near },
      lampsFar: { value: far },
      lampsNearArea: { value: lampAreas.near },
      lampsFarArea: { value: lampAreas.far },
    });
  }
}

let parts: { dusk: SphericalHarmonics3; night: SphericalHarmonics3 } | null = null;

/** Whether shaders do what is in `if (EVENING)`. */
export const setEvening = (on: boolean): void => {
  facts.z = on ? 1 : 0;
};

/** 0 is dusk and 1 is night. */
export function setDarkness(darkness: number): void {
  parts ??= { dusk: lightFrom(duskSky, GROUND.dusk), night: lightFrom(nightSky, GROUND.night) };
  facts.x = darkness;
  // Eyes get used to the dark, and a real city fills it with light from all sides.
  for (const [i, v] of skyLight.entries()) v.lerpVectors(parts.dusk.coefficients[i]!, parts.night.coefficients[i]!, darkness).multiplyScalar(1.25 + 0.25 * darkness);
}

export const EVENING_LIGHT_GLSL = /* glsl */ `
  uniform vec3 eveningSkyLight[9];
  uniform sampler2D lampsNear;
  uniform sampler2D lampsFar;
  uniform vec4 lampsNearArea;
  uniform vec4 lampsFarArea;
  vec3 eveningLight(vec3 n) {
    return max(vec3(0.0),
      eveningSkyLight[0] * 0.886227
      + 2.0 * 0.511664 * (eveningSkyLight[1] * n.y + eveningSkyLight[2] * n.z + eveningSkyLight[3] * n.x)
      + 2.0 * 0.429043 * (eveningSkyLight[4] * n.x * n.y + eveningSkyLight[5] * n.y * n.z + eveningSkyLight[7] * n.x * n.z)
      + eveningSkyLight[6] * (0.743125 * n.z * n.z - 0.247708)
      + eveningSkyLight[8] * 0.429043 * (n.x * n.x - n.y * n.y));
  }
  /**
   * lamps.ts draws all lamps into a picture seen from above: their light, and in alpha that
   * light times the height it reaches up to. A wall is lit by what stands in front of it, so it looks a few metres out.
   */
  vec3 lampLight(vec3 at, vec3 normal) {
    // Not for the ground, where the grain of the paving would scatter the light.
    vec2 spot = at.xz + normal.xz * 3.0 * (1.0 - smoothstep(0.5, 0.9, abs(normal.y)));
    vec2 off = (spot - lampsNearArea.xy) / lampsNearArea.z;
    float inside = 1.0 - smoothstep(0.8, 0.98, max(abs(off.x), abs(off.y)));
    vec4 light = vec4(0.0);
    if (inside > 0.0) light = textureLod(lampsNear, off * 0.5 + 0.5, 0.0) * inside;
    if (inside < 1.0) light += textureLod(lampsFar, (spot - lampsFarArea.xy) / lampsFarArea.z * 0.5 + 0.5, 0.0) * (1.0 - inside);
    float top = light.a / max(light.r + light.g + light.b, 0.0001);
    return light.rgb * (1.0 - smoothstep(top - 2.0, top + 2.0, at.y)) * (0.62 + 0.38 * normal.y);
  }
`;
