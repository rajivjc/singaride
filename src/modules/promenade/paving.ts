import { MeshLambertMaterial } from 'three';

/**
 * Patterns of the paving. The tile builder in tools/promenade and the app both
 * read this list, so add new ones at the end.
 */
export const PATTERNS = ['boards', 'setts', 'slabs'] as const;
export type Pattern = (typeof PATTERNS)[number];
/** `uv` is metres along the shore, then metres from it plus this much for each pattern. */
export const PATTERN_STEP = 64;

const PAINT = `
  int pattern = int(floor(vPave.y / ${PATTERN_STEP.toFixed(1)}));
  vec2 at = vec2(vPave.x, mod(vPave.y, ${PATTERN_STEP.toFixed(1)}));
  vec3 tint = pow(vPaint, vec3(2.2));
  float away = length(vViewPosition);
  float near = 1.0 - smoothstep(12.0, 55.0, away);
  float blotch = paveNoise(at * 0.35) * 0.6 + paveNoise(at * 1.7 + 9.0) * 0.4;
  float grain = mix(0.5, paveNoise(at * 70.0), 1.0 - smoothstep(4.0, 16.0, away));
  if (pattern == 0) {
    // Boards laid across the walk, each about 2.4 m long, with screws at the joists.
    float across = at.x / 0.145;
    float id = floor(across);
    float along = at.y / 2.4 + 0.5 * mod(id, 2.0);
    float tone = paveHash(vec2(id, floor(along)));
    tint *= 1.0 + (tone - 0.5) * 0.34 * near;
    // Sun bleaches some boards grey.
    float bleached = dot(tint, vec3(0.33));
    tint = mix(tint, vec3(bleached) * vec3(1.06, 1.0, 0.92), 0.3 + 0.35 * blotch);
    float fibre = paveNoise(vec2(at.x * 90.0, at.y * 2.5) + tone * 40.0);
    tint *= 0.86 + 0.28 * mix(0.5, fibre, near);
    tint *= 1.0 - 0.72 * max(paveSeam(across, 0.045), 0.7 * paveSeam(along, 0.0025));
    vec2 joist = vec2((fract(across) - 0.5) * 0.145, (fract(at.y / 0.6) - 0.5) * 0.6);
    float screw = 1.0 - smoothstep(0.004, 0.007, length(vec2(abs(joist.x) - 0.038, joist.y)));
    tint *= 1.0 - 0.6 * screw * (1.0 - smoothstep(3.0, 9.0, away));
  } else if (pattern == 1) {
    // Small dark granite setts, split by hand.
    vec2 cell = at / vec2(0.2, 0.1);
    cell.x += 0.5 * mod(floor(cell.y), 2.0);
    tint *= 1.0 + (paveHash(floor(cell)) - 0.5) * 0.36 * near;
    tint *= 1.0 - 0.45 * max(paveSeam(cell.x, 0.022), paveSeam(cell.y, 0.044));
    tint *= 0.82 + 0.36 * grain;
  } else {
    // Long granite slabs laid along the water, in courses of two widths.
    float row = floor(at.y / 0.9);
    float inner = fract(at.y / 0.9) * 0.9;
    float half_ = step(0.6, inner);
    vec2 cell = vec2(at.x / mix(1.2, 0.9, half_) + 0.37 * row, half_);
    tint *= 1.0 + (paveHash(vec2(floor(cell.x), row * 2.0 + half_)) - 0.5) * 0.24 * near;
    float joint = max(paveSeam(cell.x, 0.004), max(paveSeam(at.y / 0.9, 0.005), paveSeam((at.y - 0.6) / 0.9, 0.005)));
    tint *= 1.0 - 0.5 * joint;
    tint *= 0.86 + 0.28 * grain;
  }
  tint *= 0.86 + 0.24 * blotch;
  diffuseColor.rgb = tint;
`;

const HELPERS = `
varying vec2 vPave;
varying vec3 vPaint;
float paveHash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float paveNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = p - i;
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(paveHash(i), paveHash(i + vec2(1.0, 0.0)), f.x), mix(paveHash(i + vec2(0.0, 1.0)), paveHash(i + 1.0), f.x), f.y);
}
// 1 on a line of half-width w at whole numbers of x, fading out when too fine to see.
float paveSeam(float x, float w) {
  float d = abs(fract(x - 0.5) - 0.5);
  float a = max(fwidth(x), 1e-4);
  return (1.0 - smoothstep(w, w + a, d)) * min(1.0, w * 3.0 / a);
}
`;

/** Boards, setts and slabs that follow the curve of the shore, laid just over the ground tiles. */
export function createPaving(): MeshLambertMaterial {
  const material = new MeshLambertMaterial({ name: 'promenade-paving', polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec3 color;
        varying vec2 vPave;
        varying vec3 vPaint;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vPave = uv;
        vPaint = color;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>${HELPERS}`)
      .replace('#include <map_fragment>', PAINT);
  };
  material.customProgramCacheKey = () => 'promenade-paving';
  return material;
}
