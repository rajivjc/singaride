import { MeshStandardMaterial } from 'three';
import { KIND, MOSAIC_STEP } from './pen.ts';

/**
 * Everything at the playground in one material, told apart by the `kind` of each corner.
 * `uv` is in metres, except on the tiles of the pit's wall, where it counts tiles.
 * Patterns fade out before they get finer than a pixel, so that they don't flicker.
 */
const DECLARE = `
varying vec2 vSkin;
varying vec3 vSpot;
varying vec3 vPaint;
varying float vKind;
float dragonRough;
/** How much the surface rises over one pixel, across and down the screen, in metres. */
vec2 dragonRise;
float dragonHash(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}
/** Noise in w, and in xyz how fast it changes in each direction. */
vec4 dragonNoise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  vec3 u = f * f * (3.0 - 2.0 * f), du = 6.0 * f * (1.0 - f);
  float a = dragonHash(i), b = dragonHash(i + vec3(1, 0, 0)), c = dragonHash(i + vec3(0, 1, 0)), d = dragonHash(i + vec3(1, 1, 0));
  float e = dragonHash(i + vec3(0, 0, 1)), g = dragonHash(i + vec3(1, 0, 1)), h = dragonHash(i + vec3(0, 1, 1)), k = dragonHash(i + vec3(1, 1, 1));
  vec4 x0 = mix(vec4(a, c, e, h), vec4(b, d, g, k), u.x);
  vec2 y0 = mix(x0.xz, x0.yw, u.y);
  vec4 dx = vec4(b - a, d - c, g - e, k - h);
  vec2 dxy = mix(dx.xz, dx.yw, u.y), dy = x0.yw - x0.xz;
  return vec4(du * vec3(mix(dxy.x, dxy.y, u.z), mix(dy.x, dy.y, u.z), y0.y - y0.x), mix(y0.x, y0.y, u.z));
}
/** Square tiles: 1 on a tile and 0 in its joints. \`wide\` is a pixel and \`joint\` half a joint, both as shares of a tile. */
float dragonGlaze(vec2 at, vec2 wide, float joint) {
  vec2 edge = 0.5 - abs(fract(at) - 0.5);
  vec2 blur = max(vec2(0.03), wide);
  // A joint thinner than a pixel is drawn wider and fainter.
  vec2 line = (1.0 - smoothstep(vec2(joint) - 0.5 * blur, vec2(joint) + 0.5 * blur, edge)) * min(vec2(1.0), 2.0 * joint / wide);
  return (1.0 - line.x) * (1.0 - line.y);
}
`;

const PAINT = `
  vec3 dragonColour = pow(vPaint, vec3(2.2));
  float dragonPixel = length(fwidth(vSpot));
  vec3 spotX = dFdx(vSpot), spotY = dFdy(vSpot);
  vec2 skinX = dFdx(vSkin), skinY = dFdy(vSkin);
  vec2 skinPixel = sqrt(skinX * skinX + skinY * skinY);
  dragonRough = 0.9;
  dragonRise = vec2(0.0);
  int kind = int(vKind + 0.5);
  if (kind == ${KIND.mosaic}) {
    vec2 at = vSkin / ${MOSAIC_STEP}, wide = skinPixel / ${MOSAIC_STEP};
    float near = 1.0 - smoothstep(0.42, 0.95, max(wide.x, wide.y));
    vec2 tile = floor(at + 0.001);
    float tone = dragonHash(vec3(tile, 5.0)) - 0.5, hue = dragonHash(vec3(tile, 8.0)) - 0.5;
    float glaze = dragonGlaze(at, wide, 0.055);
    // Weather and hands have darkened some patches, and the odd tile was replaced.
    float worn = dragonNoise(vSpot * vec3(1.9, 1.3, 1.9)).w;
    dragonColour *= 0.84 + 0.3 * worn;
    // The tiles came in small sheets, which still show from where single tiles don't.
    dragonColour *= 1.0 + 0.2 * (dragonHash(vec3(floor(tile / vec2(5.0, 4.0)), 3.0)) - 0.5) * (1.0 - smoothstep(1.2, 2.6, max(wide.x, wide.y)));
    dragonColour *= 1.0 + near * (0.26 * tone - 0.22 * step(0.475, tone));
    dragonColour.g *= 1.0 + near * 0.22 * hue;
    // The grout has taken on the blue, but stands out from the orange.
    vec3 joint = mix(dragonColour * 1.3, vec3(0.60, 0.52, 0.40), vPaint.b > vPaint.r ? 0.22 : 0.62) * (0.7 + 0.4 * worn);
    dragonColour = mix(joint, dragonColour, mix(0.8, glaze, near));
    dragonRough = mix(0.55, mix(0.92, 0.24 + 0.14 * (hue + 0.5), glaze), near);
    // Laid by hand: each lies a little crooked.
    vec2 slope = near * glaze * 0.05 * vec2(tone, hue);
    dragonRise = vec2(dot(slope, skinX), dot(slope, skinY));
  } else if (kind == ${KIND.tile}) {
    vec2 tile = floor(vSkin + 0.001);
    vec2 wide = skinPixel;
    float near = 1.0 - smoothstep(0.35, 0.9, max(wide.x, wide.y));
    float tone = dragonHash(vec3(tile, 2.0)) - 0.5;
    float glaze = dragonGlaze(vSkin, wide, 0.017);
    float cloud = dragonNoise(vec3(vSkin * 2.3, 4.0)).w * 0.6 + dragonNoise(vec3(vSkin * 7.0, 9.0)).w * 0.4;
    float grime = dragonNoise(vSpot * vec3(1.1, 5.0, 1.1)).w;
    dragonColour *= (1.0 + near * 0.12 * tone) * (0.9 + 0.2 * cloud) * (0.84 + 0.22 * grime);
    // Splashed with mud near the grass.
    dragonColour *= mix(vec3(0.66, 0.62, 0.52), vec3(1.0), smoothstep(-0.02, 0.12, vSpot.y));
    dragonColour = mix(vec3(0.06, 0.06, 0.055), dragonColour, mix(0.95, glaze, near));
    dragonRough = mix(0.9, 0.3 + 0.2 * grime, glaze);
    vec2 slope = near * glaze * 0.003 * vec2(tone, fract(tone * 7.3) - 0.5);
    dragonRise = vec2(dot(slope, skinX), dot(slope, skinY));
  } else if (kind == ${KIND.sand}) {
    float fine = 1.0 - smoothstep(0.003, 0.012, dragonPixel), broad = 1.0 - smoothstep(0.05, 0.25, dragonPixel);
    vec4 steps = dragonNoise(vSpot * vec3(5.5, 0.0, 5.5) + 3.0), heaps = dragonNoise(vSpot * vec3(15.0, 0.0, 15.0));
    float damp = dragonNoise(vSpot * vec3(0.7, 0.0, 0.7) + 11.0).w;
    dragonColour *= 0.9 + 0.13 * damp + broad * 0.08 * (steps.w - 0.5);
    vec3 slope = broad * (0.045 * 5.5 * steps.xyz * 0.5 + 0.009 * 15.0 * heaps.xyz);
    if (fine > 0.0) {
      vec4 grain = dragonNoise(vSpot * 210.0);
      slope += fine * 0.0009 * 210.0 * grain.xyz;
      dragonColour *= 1.0 + fine * 0.2 * (grain.w - 0.5);
    }
    // Dead leaves and grit blow in.
    vec2 cell = floor(vSpot.xz * 3.1), in1 = fract(vSpot.xz * 3.1);
    float pick = dragonHash(vec3(cell, 21.0));
    if (pick > 0.86) {
      float turn = pick * 91.0;
      vec2 off = in1 - 0.3 - 0.4 * vec2(fract(pick * 57.0), fract(pick * 131.0));
      off = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * off;
      float leaf = 1.0 - smoothstep(0.7, 1.0, length(off / vec2(0.13, 0.055)));
      dragonColour = mix(dragonColour, vec3(0.10, 0.065, 0.035) * (0.6 + pick), leaf * 0.85 * broad);
    }
    dragonRise = vec2(dot(slope, spotX), dot(slope, spotY));
    dragonRough = 0.95;
  } else if (kind == ${KIND.paint}) {
    float chip = dragonNoise(vSpot * 23.0).w * 0.7 + dragonNoise(vSpot * 61.0).w * 0.3;
    float near = 1.0 - smoothstep(0.006, 0.03, dragonPixel);
    dragonColour *= 0.94 + 0.12 * chip;
    dragonColour = mix(dragonColour, vec3(0.30, 0.28, 0.24), near * 0.6 * smoothstep(0.76, 0.82, chip));
    dragonRough = 0.38 + 0.3 * chip;
  } else if (kind == ${KIND.wood}) {
    float grain = dragonNoise(vSpot * vec3(4.0, 70.0, 70.0)).w;
    dragonColour *= 0.78 + 0.44 * grain;
    dragonRough = 0.6;
  } else {
    // Washed cement: small stones, dark and light, that show where the skin has worn off.
    float chute = float(kind == ${KIND.chute});
    float fine = 1.0 - smoothstep(0.0012, 0.0048, dragonPixel), broad = 1.0 - smoothstep(0.05, 0.25, dragonPixel);
    vec3 lie = normalize(cross(spotX, spotY));
    float upright = 1.0 - lie.y * lie.y;
    float patchy = dragonNoise(vSpot * 2.1).w;
    float run = dragonNoise(vec3(vSpot.x * 8.0, vSpot.y * 0.7, vSpot.z * 8.0)).w * dragonNoise(vSpot * vec3(2.6, 0.6, 2.6) + 7.0).w;
    dragonColour *= 0.88 + 0.2 * patchy;
    // Rain leaves black algae on top and streaks down the sides. Where children slide it stays clean.
    float black = mix(0.7 * smoothstep(0.3, 0.7, patchy), 0.75 * smoothstep(0.16, 0.5, run), upright) * (1.0 - 0.85 * chute) * smoothstep(0.35, 1.6, vSpot.y);
    dragonColour *= 1.0 - broad * black * vec3(0.86, 0.9, 1.0);
    if (fine > 0.0) {
      vec4 stone = dragonNoise(vSpot * 420.0), more = dragonNoise(vSpot * 230.0 + 5.0);
      float show = fine * (0.55 + 0.45 * smoothstep(0.3, 0.7, patchy)) * (1.0 - 0.55 * chute);
      dragonColour *= 1.0 - show * (0.62 * smoothstep(0.66, 0.8, stone.w) + 0.4 * smoothstep(0.7, 0.82, more.w));
      dragonColour *= 1.0 + show * 0.25 * smoothstep(0.35, 0.2, stone.w);
      vec3 slope = show * 0.00025 * 420.0 * stone.xyz;
      dragonRise = vec2(dot(slope, spotX), dot(slope, spotY));
    }
    // Between the stones it is a little darker than its skin, and stays so far away.
    dragonColour *= 1.0 - 0.09 * (1.0 - fine);
    dragonRough = mix(0.88, 0.5, chute);
  }
  // What stands in the sand has some on its foot.
  if (kind == ${KIND.cement} || kind == ${KIND.mosaic}) dragonColour = mix(dragonColour, vec3(0.52, 0.48, 0.40), 0.4 * (1.0 - smoothstep(0.27, 0.36, vSpot.y + 0.05 * dragonNoise(vSpot * 9.0).w)));
  // The colours were read from photos under a grey sky. This makes them right in the app's sun too.
  diffuseColor.rgb = dragonColour * (kind == ${KIND.mosaic} ? (vPaint.r > vPaint.b ? vec3(0.64, 0.58, 0.52) : vec3(0.85)) : kind == ${KIND.paint} || kind == ${KIND.wood} ? vec3(0.85) : vec3(0.76));
`;

/** Tips the surface by how much it rises from one pixel to the next. */
const NORMAL = `
  {
    vec3 across = dFdx(vViewPosition), down = dFdy(vViewPosition);
    vec3 r1 = cross(down, normal), r2 = cross(normal, across);
    float area = dot(across, r1);
    vec3 slope = sign(area) * (dragonRise.x * r1 + dragonRise.y * r2);
    if (abs(area) > 1e-12) normal = normalize(abs(area) * normal + slope);
  }
`;

export function createDragonMaterial(): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ name: 'dragon' });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 color;\nattribute float kind;\nvarying vec2 vSkin;\nvarying vec3 vSpot;\nvarying vec3 vPaint;\nvarying float vKind;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSkin = uv;\nvSpot = position;\nvPaint = color;\nvKind = kind;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${DECLARE}`)
      .replace('#include <map_fragment>', PAINT)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = dragonRough;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>${NORMAL}`);
  };
  return material;
}
