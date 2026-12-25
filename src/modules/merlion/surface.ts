import { MeshStandardMaterial } from 'three';

/**
 * What carved shapes are made of, told apart by `uv.x`, so that they are all one draw:
 * - 0: smooth cement, slightly rough and streaked by rain.
 * - `MOSAIC`: clad in broken white plates.
 * - from `TILES`: glazed tiles, in metres along the row and rows upwards.
 * - from `SHELL`: a scale with ribs that fan out. The angle from its middle, and 0 to 1 out to the rim.
 *
 * `color` is the paint in sRGB.
 */
export const MOSAIC = -100;
export const TILES = 60;
export const SHELL = 140;

const DECLARE = `
varying vec2 vSkin;
varying vec3 vSpot;
varying vec3 vPaint;
float carvedRough;
/** How much the surface rises over one pixel, across and down the screen, in metres. */
vec2 carvedRise;

float carvedHash(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}
float carvedNoise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(carvedHash(i), carvedHash(i + vec3(1, 0, 0)), f.x), mix(carvedHash(i + vec3(0, 1, 0)), carvedHash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(carvedHash(i + vec3(0, 0, 1)), carvedHash(i + vec3(1, 0, 1)), f.x), mix(carvedHash(i + vec3(0, 1, 1)), carvedHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
/** The same noise in w, and in xyz how fast it changes in each direction. */
vec4 carvedNoiseSlope(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  vec3 u = f * f * (3.0 - 2.0 * f), du = 6.0 * f * (1.0 - f);
  float a = carvedHash(i), b = carvedHash(i + vec3(1, 0, 0)), c = carvedHash(i + vec3(0, 1, 0)), d = carvedHash(i + vec3(1, 1, 0));
  float e = carvedHash(i + vec3(0, 0, 1)), g = carvedHash(i + vec3(1, 0, 1)), h = carvedHash(i + vec3(0, 1, 1)), k = carvedHash(i + vec3(1, 1, 1));
  vec4 x0 = mix(vec4(a, c, e, h), vec4(b, d, g, k), u.x);
  vec2 y0 = mix(x0.xz, x0.yw, u.y);
  vec4 dx = vec4(b - a, d - c, g - e, k - h);
  vec2 dxy = mix(dx.xz, dx.yw, u.y), dy = x0.yw - x0.xz;
  return vec4(du * vec3(mix(dxy.x, dxy.y, u.z), mix(dy.x, dy.y, u.z), y0.y - y0.x), mix(y0.x, y0.y, u.z));
}
/** How steep smoothstep(0, wide, x) is. */
float carvedSteep(float wide, float x) {
  float t = clamp(x / wide, 0.0, 1.0);
  return 6.0 * t * (1.0 - t) / wide;
}
/** Broken plates: how far it is to the joint, a number for the plate, and the way straight from the joint. */
float carvedPlates(vec3 p, out float plate, out vec3 away) {
  vec3 i = floor(p), f = fract(p);
  float first = 9.0, second = 9.0;
  vec3 r1 = vec3(1.0), r2 = vec3(1.0);
  plate = 0.0;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
    vec3 g = vec3(x, y, z);
    float h = carvedHash(i + g);
    vec3 r = g + 0.15 + 0.7 * vec3(h, fract(h * 57.3), fract(h * 113.7)) - f;
    float d = dot(r, r);
    if (d < first) { second = first; r2 = r1; first = d; r1 = r; plate = h; } else if (d < second) { second = d; r2 = r; }
  }
  first = max(sqrt(first), 1e-4);
  second = max(sqrt(second), 1e-4);
  away = r1 / first - r2 / second;
  return second - first;
}
`;

const PAINT = `
  vec3 carvedColour = pow(vPaint, vec3(2.2));
  // How many metres a pixel covers. Fine grain fades out before it can flicker.
  float carvedPixel = length(fwidth(vSpot));
  // The relief is tipped by formula, from these. Taking dFdx of a height instead gives one answer for each
  // block of 2 x 2 pixels, which draws every groove as a staircase.
  vec3 spotX = dFdx(vSpot), spotY = dFdy(vSpot);
  vec2 skinX = dFdx(vSkin), skinY = dFdy(vSkin);
  // How far one pixel reaches along the surface's own two directions.
  vec2 skinPixel = sqrt(skinX * skinX + skinY * skinY);
  carvedRough = 0.86;
  carvedRise = vec2(0.0);
  if (vSkin.x > ${(TILES - 5).toFixed(1)} && vSkin.x < ${(SHELL - 10).toFixed(1)}) {
    float row = floor(vSkin.y + 0.001);
    vec2 at = vec2(vSkin.x / 0.2 + 0.5 * mod(row, 2.0) + 0.3 * carvedHash(vec3(row, 3.0, 9.0)), fract(vSkin.y + 0.001));
    vec2 tile = vec2(floor(at.x), row);
    // Metres to the nearest joint, along the row and upwards, and how many a pixel covers each way.
    vec2 size = vec2(0.2, 0.14), in1 = vec2(fract(at.x), at.y);
    vec2 edge = min(in1, 1.0 - in1) * size;
    vec2 wide = vec2(skinPixel.x, skinPixel.y * size.y);
    float near = 1.0 - smoothstep(0.015, 0.06, carvedPixel);
    // A joint thinner than a pixel or two is drawn wider and fainter, so that it stays a clean line.
    vec2 blur = max(vec2(0.004), 1.5 * wide);
    vec2 joint = (1.0 - smoothstep(vec2(0.003), 0.003 + blur, edge)) * sqrt(0.005 / (0.003 + 0.5 * blur));
    float glaze = (1.0 - joint.x) * (1.0 - joint.y);
    float tone = carvedHash(vec3(tile, 5.0)) - 0.5;
    carvedColour *= 1.0 + near * (0.34 * tone + 0.12 * (carvedNoise(vSpot * 23.0) - 0.5));
    carvedColour.rg *= 1.0 + near * 0.16 * (carvedHash(vec3(tile, 8.0)) - 0.5);
    carvedColour = mix(carvedColour, vec3(0.19, 0.18, 0.155), near * (1.0 - glaze) * 0.85);
    carvedRough = mix(0.32, mix(0.8, 0.2 + 0.12 * tone, glaze), near);
    // Each tile is rounded off towards its joints, and lies a little crooked.
    vec2 lip = clamp(4.0 * wide, vec2(0.018), 0.45 * size);
    vec2 up = smoothstep(vec2(0.0), lip, edge);
    // Duller there, or a lamp's glint on so narrow a bend breaks up into dots.
    carvedRough = mix(carvedRough, 0.6, near * (1.0 - up.x * up.y));
    vec2 slope = 0.004 * vec2(carvedSteep(lip.x, edge.x) * up.y, carvedSteep(lip.y, edge.y) * up.x) * sign(0.5 - in1);
    slope.y += 0.0114 * tone * up.x * up.y;
    slope *= near * vec2(1.0, size.y);
    carvedRise = vec2(dot(slope, skinX), dot(slope, skinY));
  } else if (vSkin.x < ${(MOSAIC / 2).toFixed(1)}) {
    float near = 1.0 - smoothstep(0.012, 0.035, carvedPixel);
    if (near > 0.0) {
      float plate;
      vec3 away;
      float edge = carvedPlates(vSpot * 19.0, plate, away);
      float glaze = smoothstep(0.05, 0.05 + max(0.06, carvedPixel * 19.0), edge);
      carvedColour *= 1.0 + near * 0.16 * (plate - 0.5);
      carvedColour = mix(carvedColour, vec3(0.46, 0.45, 0.41), near * (1.0 - glaze) * 0.55);
      carvedRough = mix(0.5, mix(0.85, 0.3, glaze), near);
      away *= near * 0.0304 * carvedSteep(max(0.2, 38.0 * carvedPixel), edge - 0.02);
      carvedRise = vec2(dot(away, spotX), dot(away, spotY));
    } else carvedRough = 0.5;
  } else {
    float shell = step(${(SHELL - 10).toFixed(1)}, vSkin.x);
    float fine = 1.0 - smoothstep(0.004, 0.012, carvedPixel);
    float broad = 1.0 - smoothstep(0.03, 0.12, carvedPixel);
    if (shell > 0.0) {
      // Ribs widen towards the rim, with a groove between them that is never narrower than a pixel or two.
      float turn = (vSkin.x - ${SHELL.toFixed(1)}) * 8.7, across = skinPixel.x * 8.7;
      float rib = sin(turn), soft = max(0.12, 1.5 * across);
      float round1 = sqrt(rib * rib + soft * soft);
      float out1 = smoothstep(0.12, 0.7, vSkin.y);
      float clear = 1.0 - smoothstep(0.015, 0.06, carvedPixel);
      vec2 slope = clear * 0.02 * vec2(out1 * 4.35 * rib * cos(turn) / (round1 * sqrt(round1)), carvedSteep(0.58, vSkin.y - 0.12) * sqrt(round1));
      carvedRise += vec2(dot(slope, skinX), dot(slope, skinY));
      carvedColour *= 1.0 - clear * 0.3 * out1 * (1.0 - smoothstep(0.0, max(0.45, 2.0 * across), abs(rib)));
    }
    // Patches in the cement, and rain that ran down for years.
    float patchy = carvedNoise(vSpot * vec3(1.7, 1.1, 1.7));
    // Only where it is steep: on top, water spreads.
    vec3 lie = normalize(cross(spotX, spotY));
    float run = smoothstep(0.6, 0.95, 1.0 - lie.y * lie.y) * carvedNoise(vec3(vSpot.x * 9.0, vSpot.y * 0.55, vSpot.z * 9.0)) * carvedNoise(vSpot * vec3(2.6, 0.4, 2.6) + 7.0);
    carvedColour *= 1.0 - broad * (0.1 * (1.0 - patchy) + 0.2 * smoothstep(0.15, 0.7, run) * vec3(0.9, 0.95, 1.1));
    if (fine > 0.0) {
      vec4 grain = carvedNoiseSlope(vSpot * 95.0), pit = carvedNoiseSlope(vSpot * 53.0 + 3.0);
      float pits = smoothstep(0.82, 0.95, pit.w);
      vec3 slope = fine * (0.0011 * 95.0 * grain.xyz - 0.0016 * 53.0 * carvedSteep(0.13, pit.w - 0.82) * pit.xyz);
      carvedRise += vec2(dot(slope, spotX), dot(slope, spotY));
      carvedColour *= 1.0 + fine * (0.07 * (grain.w - 0.5) - 0.1 * pits);
    }
  }
  diffuseColor.rgb = carvedColour;
`;

/** Tips the surface by how much it rises from one pixel to the next. */
const NORMAL = `
  {
    vec3 across = dFdx(vViewPosition), down = dFdy(vViewPosition);
    vec3 r1 = cross(down, normal), r2 = cross(normal, across);
    float area = dot(across, r1);
    vec3 slope = sign(area) * (carvedRise.x * r1 + carvedRise.y * r2);
    if (abs(area) > 1e-12) normal = normalize(abs(area) * normal + slope);
  }
`;

/** The Merlion, its cub and the tiled wave under them. Shapes come from tools/buildings/landmarks/merlion.ts. */
export function createCarvedMaterial(): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ name: 'carved' });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 color;\nvarying vec2 vSkin;\nvarying vec3 vSpot;\nvarying vec3 vPaint;')
      // Metres within the tile: small enough for exact grain.
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSkin = uv;\nvSpot = position;\nvPaint = color;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${DECLARE}`)
      .replace('#include <map_fragment>', PAINT)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = carvedRough;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>${NORMAL}`);
  };
  return material;
}
