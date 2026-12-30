import { DoubleSide, MeshStandardMaterial } from 'three';
import { SUN_DIRECTION } from '../../look/sky.ts';
import { WATER } from './course.ts';
import { kindId } from './paint.ts';

const is = (kind: Parameters<typeof kindId>[0]): string => `kind == ${kindId(kind)}`;
const float = (n: number): string => n.toFixed(4);

const DECLARE = `
varying vec2 vMade;
varying vec3 vPlace;
varying vec3 vFacing;
// The same two before a boat is moved and turned, so that its patterns stay on it.
varying vec3 vSpot;
varying vec3 vSlope;
varying vec3 vTint;
`;

const NOISE = `
uniform float riverTime;
float grainHash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float grainNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = p - i;
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(grainHash(i), grainHash(i + vec2(1.0, 0.0)), f.x),
    mix(grainHash(i + vec2(0.0, 1.0)), grainHash(i + 1.0), f.x), f.y);
}
// 1 on a line of half-width w at whole numbers of x, fading out when too fine to see.
float seam(float x, float w) {
  float d = abs(fract(x - 0.5) - 0.5);
  float a = max(fwidth(x), 1e-4);
  return (1.0 - smoothstep(w, w + a, d)) * min(1.0, w * 3.0 / a);
}
`;

const PAINT = `
  int kind = int(vMade.x + 0.5);
  float size = max(vMade.y, 0.05);
  vec3 facing = normalize(vFacing);
  vec3 slope = normalize(vSlope);
  vec3 tint = pow(vTint, vec3(2.2));
  float roughHere = 0.55;
  float metalHere = 0.0;
  // Metres along and up a wall, or across a floor.
  bool level = abs(slope.y) > 0.8;
  vec2 side = normalize(vec2(-slope.z, slope.x) + vec2(1e-5, 0.0));
  vec2 at = level ? vSpot.xz : vec2(dot(vSpot.xz, side), vSpot.y);
  // Each pattern is worked out only where it is large enough to see.
  float away = length(vPlace - cameraPosition);
  float middling = 1.0 - smoothstep(60.0, 110.0, away);
  float fine = 1.0 - smoothstep(6.0, 30.0, away);
  float blotch = grainNoise(at * 0.7) * 0.6 + 0.4 * (middling > 0.0 ? mix(0.5, grainNoise(at * 2.9), middling) : 0.5);
  float grain = fine > 0.0 ? mix(0.5, grainNoise(at * 90.0), fine) : 0.5;

  if (${is('paint')}) {
    tint *= 0.93 + 0.12 * blotch;
    if (!level) tint *= 0.94 + 0.1 * grainNoise(at * vec2(5.0, 0.6));
    roughHere = 0.48;
  } else if (${is('granite')}) {
    float row = floor(at.y / size);
    vec2 block = vec2(at.x / (size * 2.2) + 0.5 * mod(row, 2.0), at.y / size);
    float tone = grainHash(floor(block) + 3.0);
    float joint = max(seam(block.x, 0.012), seam(block.y, 0.024));
    tint *= 0.8 + 0.26 * tone + 0.16 * (blotch - 0.5);
    tint *= 0.78 + 0.44 * grain;
    tint *= 1.0 - 0.5 * joint;
    // Weed and slime where the water has been.
    float wet = level ? 0.0 : 1.0 - smoothstep(0.1, 0.75, vPlace.y - ${float(WATER)} + 0.5 * blotch - 0.15);
    tint = mix(tint, vec3(0.026, 0.036, 0.02), wet * 0.85);
    float streak = level ? 0.0 : grainNoise(vec2(at.x * 3.0, at.y * 0.25));
    tint *= 1.0 - 0.28 * smoothstep(0.55, 0.9, streak);
    roughHere = mix(0.9, 0.4, wet);
  } else if (${is('timber')}) {
    vec2 plank = vec2(at.x * 0.35, at.y / size);
    tint *= 0.78 + 0.4 * grainHash(vec2(floor(plank.y), 4.0));
    // The grain fades out where it is finer than the picture, or it would shimmer.
    float veins = 1.0 - smoothstep(0.35, 1.0, fwidth(at.y * 60.0));
    tint *= 0.82 + 0.36 * mix(0.5, grainNoise(at * vec2(3.0, 60.0)), veins);
    tint *= 1.0 - 0.6 * seam(plank.y, 0.05);
    roughHere = 0.72;
  } else if (${is('tiles')}) {
    // Rolls run down the slope. Rows lap over each other.
    float across = dot(vSpot.xz, side) / 0.21;
    float down = vSpot.y / max(1.0 - slope.y, 0.12) / size;
    float roll = abs(fract(across) - 0.5) * 2.0;
    float seen = 1.0 - smoothstep(0.25, 0.8, fwidth(across));
    tint *= 0.8 + 0.35 * grainHash(vec2(floor(across), floor(down)));
    tint *= mix(0.82, 0.5 + 0.62 * roll, seen);
    tint *= 1.0 - 0.35 * seam(down, 0.09);
    roughHere = 0.85;
  } else if (${is('fabric')}) {
    tint *= 0.95 + 0.08 * blotch;
    roughHere = 0.9;
  } else if (${is('metal')}) {
    metalHere = 0.75;
    roughHere = 0.34 + 0.15 * blotch;
  } else if (${is('plaster')}) {
    tint *= 0.86 + 0.2 * blotch;
    float streak = level ? 0.5 : grainNoise(vec2(at.x * 4.0, at.y * 0.35));
    tint *= 0.86 + 0.22 * streak;
    tint *= 0.94 + 0.12 * grain;
    float wet = level ? 0.0 : 1.0 - smoothstep(0.1, 0.6, vPlace.y - ${float(WATER)} + 0.4 * blotch - 0.1);
    tint = mix(tint, vec3(0.03, 0.04, 0.025), wet * 0.8);
    roughHere = 0.88;
  } else if (${is('glass')}) {
    roughHere = 0.06;
    metalHere = 0.25;
  } else if (${is('rubber')}) {
    roughHere = 0.95;
  }
  diffuseColor.rgb = tint;
`;

const LIGHT = `
  if (${is('fabric')}) {
    // Sun on the far side of the cloth shows through it.
    float behind = max(0.0, -dot(facing * (gl_FrontFacing ? 1.0 : -1.0), sunward));
    reflectedLight.directDiffuse += diffuseColor.rgb * behind * directionalLights[0].color * 0.07;
    reflectedLight.indirectDiffuse += diffuseColor.rgb * 0.08;
  } else if (${is('glow')}) {
    totalEmissiveRadiance += diffuseColor.rgb * 1.3;
    if (EVENING) totalEmissiveRadiance += diffuseColor.rgb * 1.7;
  }
`;

/**
 * One material for everything along the river, so that a tile is a single draw.
 * `color` is the paint, in sRGB. `uv` says what it is made of: the kind from
 * paint.ts, then the size of its blocks or planks in metres.
 */
export function createRiverMaterial(): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ name: 'river', side: DoubleSide });
  // Backs cast the shadows, as with any solid, so thin bars don't shade themselves.
  material.shadowSide = DoubleSide;
  const sun = SUN_DIRECTION;
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec3 color;${DECLARE}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vMade = uv;
        vTint = color;
        {
          vec4 there = vec4(transformed, 1.0);
          vec3 out_ = objectNormal;
          #ifdef USE_INSTANCING
            there = instanceMatrix * there;
            out_ = mat3(instanceMatrix) * out_;
          #endif
          vSpot = (modelMatrix * there).xyz;
          vSlope = mat3(modelMatrix) * out_;
          #ifdef USE_BATCHING
            there = batchingMatrix * there;
            out_ = mat3(batchingMatrix) * out_;
          #endif
          vPlace = (modelMatrix * there).xyz;
          vFacing = mat3(modelMatrix) * out_;
        }`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>${DECLARE}${NOISE}
        const vec3 sunward = vec3(${float(sun.x)}, ${float(sun.y)}, ${float(sun.z)});`)
      .replace('uniform float riverTime;', '')
      .replace('#include <map_fragment>', PAINT)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughHere;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalHere;')
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>${LIGHT}`);
  };
  material.customProgramCacheKey = () => 'river';
  return material;
}
