import { MeshLambertMaterial, type Material, type Texture } from 'three';

/**
 * Road paint, wear and kerbs. Patterns come from position, or from metres stored
 * in `uv`, so nothing here needs a texture file. What the colours mean is set in
 * tools/markings: paint.ts, wear.ts and kerbs.ts.
 */

const VARYINGS = `
  varying vec2 vAt;
  varying vec2 vMark;
  varying vec3 vInk;
`;

interface Options {
  /** GLSL that sets `c`, `alpha` and `sheen`. */
  paint: string;
  /** Lies on the road and lets it show through, rather than covering it. */
  film: boolean;
  /** How far to pull it in front of the road, for the depth test only. */
  layer: number;
}

function onRoad(name: string, noise: { value: Texture }, { paint, film, layer }: Options): Material {
  const material = new MeshLambertMaterial({
    name, color: '#ffffff', transparent: film, depthWrite: !film,
    polygonOffset: true, polygonOffsetFactor: -layer, polygonOffsetUnits: -layer * 4,
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.groundNoise = noise;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec3 color;
        ${VARYINGS}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vAt = position.xz;
        vMark = uv;
        vInk = color;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>${VARYINGS}
        uniform sampler2D groundNoise;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        float sheen = 0.4;
        {
          float view = length(vViewPosition);
          float soft = texture2D(groundNoise, vAt / 4.0 + 0.13).r;
          float broad = texture2D(groundNoise, vAt / 32.0 + 0.57).r;
          float grain = texture2D(groundNoise, vAt).g;
          float stones = texture2D(groundNoise, vAt * 2.0).g;
          vec3 c = vec3(1.0);
          float alpha = 1.0;
          ${paint}
          diffuseColor = vec4(c, alpha);
        }`)
      // The same shine as the road around it. See src/look/ground.ts.
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        {
          vec3 halfway = normalize(geometryViewDir + directLight.direction);
          float glance = pow(1.0 - saturate(dot(geometryViewDir, halfway)), 5.0);
          float shine = pow(saturate(dot(geometryNormal, halfway)), 22.0) * (0.04 + 0.96 * glance);
          reflectedLight.directDiffuse += directLight.color * shine * sheen * saturate(dot(geometryNormal, directLight.direction) * 4.0);
        }`);
  };
  material.customProgramCacheKey = () => `markings-${name}`;
  return material;
}

/** `vMark` holds how worn the paint is by age and by wheels. `vInk` is its colour. */
const PAINT = `
  float age = vMark.x;
  float wheels = vMark.y;
  float worn = clamp(age * 0.62 + wheels * 0.34, 0.0, 0.92);
  // Paint goes first from the tops of the stones, in patches that share a history.
  float hold = stones * 0.34 + grain * 0.30 + soft * 0.36;
  float line = mix(0.16, 0.6, worn);
  float chipped = smoothstep(line - 0.05, line + 0.07, hold);
  // Too far to see single chips: show how much paint is left instead.
  alpha = mix(chipped, 1.0 - worn * 0.5, smoothstep(9.0, 34.0, view));
  c = vInk * (0.80 + 0.22 * soft + 0.10 * grain);
  // Rubber and dust in the wheel tracks.
  c *= 1.0 - 0.34 * wheels * (0.6 + 0.8 * broad) - 0.16 * age * broad;
  sheen = 0.5;`;

/** `vInk` holds the kind (with a cover's luck in the decimals), then half the width and half the length as shares of 5 and 10 m. */
const WEAR = `
  float kind = floor(vInk.r * 10.0 + 0.5);
  vec2 size = vInk.gb * vec2(5.0, 10.0);
  // Long strips are stored at a quarter of the scale, and look like any other patch.
  if (kind > 5.5) { size.y *= 4.0; kind = 1.0; }
  float pixel = max(fwidth(vMark.x) + fwidth(vMark.y), 0.001);
  if (kind < 0.5) {
    // Straight along the lane. Only the strength varies, slowly, or tracks read as shadows of branches.
    float side = sign(vMark.x) * 0.17;
    // They come and go, on each side by itself. Whole lanes of them make a wide road look striped.
    float lane = sin(vAt.x / 23.0 + vAt.y / 19.0);
    float press = smoothstep(0.32, 0.62, texture2D(groundNoise, vec2(vMark.y / 47.0, lane * 0.2 + side)).r);
    float wheel = exp(-pow((abs(vMark.x) - 0.8) / 0.15, 2.0)) * press * (0.7 + 0.6 * grain);
    float oil = exp(-pow(vMark.x / 0.22, 2.0)) * (0.4 + 0.6 * texture2D(groundNoise, vec2(vMark.y / 37.0, 0.71)).r) * (0.6 + 0.8 * grain);
    c = vec3(0.022, 0.021, 0.020);
    alpha = vInk.g * (wheel * 0.15 + oil * 0.07) * (1.0 - 0.85 * smoothstep(8.0, 32.0, view));
    sheen = 0.45;
  } else if (kind < 1.5) {
    vec2 inside = size - abs(vMark);
    float edge = min(inside.x, inside.y) + (soft - 0.5) * 0.05;
    // Newer asphalt is darker. Which patches are new follows from their size.
    float fresh = fract(size.x * 37.0 + size.y * 13.0);
    c = mix(vec3(0.115, 0.112, 0.105), vec3(0.049, 0.049, 0.050), fresh) * (0.55 + 0.9 * mix(grain, stones, 0.6));
    alpha = 0.86 * smoothstep(0.0, 0.02 + pixel, edge);
    // The tar seal was poured by hand: uneven in width, and worn away in places.
    float seal = 1.0 - smoothstep(0.012 + 0.04 * soft, 0.03 + 0.05 * soft + pixel, abs(edge - 0.035));
    float left = smoothstep(0.42, 0.62, texture2D(groundNoise, vAt / 2.3 + size * 0.37).r * 0.7 + grain * 0.3);
    c = mix(c, vec3(0.014), seal * left * (0.35 + 0.6 * broad));
  } else if (kind < 2.5) {
    c = vec3(0.010);
    alpha = 0.85 * (1.0 - smoothstep(0.35, 1.0, abs(vMark.x) / 0.03 + (grain - 0.5) * 1.3 + (soft - 0.5) * 0.8));
    sheen = 0.9;
  } else if (kind < 4.5) {
    // Metal covers. Each one has had its own luck: some are rubbed bright, some rusty, some full of grit.
    float luck = clamp(fract(vInk.r * 10.0) / 0.4, 0.0, 1.0);
    bool isRound = kind < 3.5;
    float r = length(vMark);
    vec2 inside = size - abs(vMark);
    // How far in from the outer edge of the iron frame, in metres.
    float rim = isRound ? 0.345 - r : min(inside.x, inside.y) - 0.07;
    float bed = isRound ? 0.075 : 0.065;
    float raised;
    float seam = abs(rim - 0.034);
    if (isRound) {
      // Rings of short blocks, each ring set off from the next, around a plain middle.
      float ring = r / 0.044;
      float n = floor(ring);
      float blocks = max(6.0, floor(n * 4.5));
      float turn = fract((atan(vMark.y, vMark.x) / 6.2832 + 0.5) * blocks + n * 0.5);
      vec2 cell = vec2(min(turn, 1.0 - turn) * 6.2832 * r / blocks, min(fract(ring), 1.0 - fract(ring)) * 0.044);
      raised = n < 1.5 ? 1.0 : smoothstep(0.004, 0.009 + pixel, min(cell.x, cell.y));
      // Two holes for the lifting keys.
      vec2 key = abs(vec2(abs(vMark.x) - 0.215, vMark.y)) - vec2(0.022, 0.009);
      seam = min(seam, max(0.0, max(key.x, key.y)));
    } else {
      // Tread plate: short bars, every other one turned across.
      vec2 grid = vMark / 0.062;
      vec2 cell = abs(fract(grid) - 0.5) * 0.062;
      if (mod(floor(grid.x) + floor(grid.y), 2.0) > 0.5) cell = cell.yx;
      raised = (1.0 - smoothstep(0.022, 0.026 + pixel, cell.x)) * (1.0 - smoothstep(0.008, 0.013 + pixel, cell.y));
      // Square ones are two triangles, wide ones two leaves side by side.
      seam = min(seam, size.x > size.y * 1.2 ? abs(vMark.x) : abs(vMark.x - vMark.y) * 0.707);
    }
    float near = 1.0 - smoothstep(0.006, 0.022, pixel);
    float lid = smoothstep(0.034, 0.036 + pixel, rim);
    float iron = smoothstep(0.0, 0.004 + pixel, rim);
    float gap = (1.0 - smoothstep(0.003, 0.007 + pixel, seam)) * iron * min(1.0, 0.012 / pixel);
    raised = mix(0.45, raised, near) * lid + (1.0 - lid);
    // Grit and tyre dust fill the hollows, and wheels keep the tops bright.
    vec3 metal = mix(vec3(0.185, 0.182, 0.176), vec3(0.190, 0.150, 0.118), smoothstep(0.5, 1.0, luck) * (0.4 + 0.8 * soft));
    vec3 grit = vec3(0.078, 0.074, 0.067) * (0.6 + 0.8 * grain);
    vec3 top = metal * (0.82 + 0.3 * soft + 0.16 * (grain - 0.5) + 0.22 * fract(luck * 7.0));
    float full = smoothstep(0.62, 0.78, soft * 0.7 + grain * 0.3 + 0.10 * luck);
    vec3 worked = mix(mix(grit, top, raised), grit, 0.6 * full * lid);
    // The bed it was set in: mortar or fresh asphalt, cut by hand and darkened by tar against the frame.
    vec3 filled = mix(vec3(0.125, 0.121, 0.112), vec3(0.066, 0.066, 0.065), step(0.4, fract(luck * 5.0))) * (0.55 + 0.9 * mix(grain, stones, 0.6));
    filled *= 1.0 - 0.45 * (1.0 - smoothstep(0.0, 0.022, -rim));
    c = mix(filled, worked, iron);
    c = mix(c, vec3(0.012), gap * 0.9);
    alpha = mix(0.8 * smoothstep(-bed, -bed + 0.02 + pixel, rim + (soft - 0.5) * 0.04), 1.0, iron);
    sheen = mix(0.35, 0.7 + 0.9 * raised * (1.0 - full), iron);
    // Worn iron picks up the sky at a low angle.
    float low = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 4.0);
    c += vec3(0.055, 0.060, 0.066) * low * iron * raised * (1.0 - gap);
    // Real edges that catch the light: the lid sits a little below the road.
    float high = (raised * 0.0035 - gap * 0.006 - iron * 0.004) * near;
    vec3 dx = dFdx(vViewPosition);
    vec3 dy = dFdy(vViewPosition);
    vec3 r1 = cross(dy, normal);
    vec3 r2 = cross(normal, dx);
    float det = dot(dx, r1);
    // vViewPosition points back at the eye, so the slope's sign is turned round.
    normal = normalize(abs(det) * normal + sign(det) * (dFdx(high) * r1 + dFdy(high) * r2));
  } else {
    vec2 inside = size - abs(vMark);
    float edge = min(inside.x, inside.y);
    // Bars across the channel, with the dark drain between them.
    float bars = smoothstep(0.22, 0.22 + 22.0 * pixel, abs(fract(vMark.y * 22.0) - 0.5));
    float open = (1.0 - mix(bars, 0.5, smoothstep(0.015, 0.05, pixel))) * smoothstep(0.03, 0.032 + pixel, edge);
    c = mix(vec3(0.20, 0.19, 0.175) * (0.7 + 0.6 * grain), vec3(0.008), open);
    alpha = 1.0;
    sheen = 0.8 * (1.0 - open);
  }`;

/**
 * `vMark` is metres across from the kerb face, then along. `vInk.r` tells the
 * channel from the kerb stone, `vInk.g` whether the stone is painted,
 * and `vInk.b` whether the paint is yellow instead of white.
 */
const KERB = `
  float pixel = max(fwidth(vMark.y), 0.0005);
  vec3 bare = vec3(0.36, 0.345, 0.315);
  if (vInk.r < 0.25) {
    // Laid in lengths, with grit and leaf stain gathering towards the kerb.
    float joint = 1.0 - smoothstep(0.004, 0.009 + pixel, abs(fract(vMark.y / 2.0) - 0.5) * 2.0);
    joint *= min(1.0, 0.008 / pixel);
    float dirt = smoothstep(-0.30, 0.0, vMark.x + (soft - 0.5) * 0.2);
    c = bare * 0.80 * (0.72 + 0.4 * soft) * (0.8 + 0.4 * grain);
    c *= 1.0 - 0.42 * dirt * (0.5 + broad) - 0.5 * joint;
    // Asphalt laps unevenly over its outer edge.
    float lap = smoothstep(-0.295, -0.27, vMark.x + (soft - 0.5) * 0.05);
    c = mix(vec3(0.10, 0.098, 0.09) * (0.6 + 0.8 * grain), c, lap);
  } else {
    // By distance along and across the stone, because the face is upright and has no spread in plan.
    vec2 on = vec2(vMark.y, vMark.x);
    soft = texture2D(groundNoise, on / 4.0 + 0.31).r;
    grain = texture2D(groundNoise, on).g;
    float joint = 1.0 - smoothstep(0.004, 0.008 + pixel, 0.5 - abs(fract(vMark.y) - 0.5));
    joint *= min(1.0, 0.008 / pixel);
    c = bare * (0.78 + 0.34 * soft) * (0.85 + 0.3 * grain);
    if (vInk.g > 0.5) {
      // The black share of what this pixel covers, so far blocks melt into grey and don't flicker.
      vec2 ends = vMark.y * 0.5 + vec2(0.25, -0.25) * pixel;
      vec2 sums = floor(ends) + max(fract(ends) * 2.0 - 1.0, 0.0);
      float black = clamp((sums.x - sums.y) * 2.0 / pixel, 0.0, 1.0);
      vec3 pale = mix(vec3(0.62, 0.61, 0.57), vec3(0.72, 0.42, 0.012), vInk.b);
      vec3 coat = mix(pale, vec3(0.017), black) * (0.8 + 0.3 * soft);
      // Each block has had its own luck: some are fresh, some rubbed down to the stone.
      float luck = fract(sin(floor(vMark.y) * 12.9898) * 43758.5453);
      luck = mix(luck, 0.5, smoothstep(0.4, 1.2, pixel));
      // It chips along the edge of the stone and in a few larger flakes, never as a fine speckle.
      float corner = 1.0 - smoothstep(0.0, 0.035, abs(vMark.x));
      float worn = 0.20 + 0.10 * luck * luck + 0.10 * corner * luck;
      float left = smoothstep(worn, worn + 0.08, soft * 0.6 + broad * 0.25 + grain * 0.15);
      c = mix(c, coat, mix(0.45 + 0.55 * left, 1.0 - 0.12 * luck, smoothstep(0.004, 0.02, pixel)));
      // Grey dust on the older blocks.
      c = mix(c, bare * 0.5, 0.14 * luck * (0.4 + soft));
      // Rubber dragged along the face and over its edge.
      float drag = texture2D(groundNoise, vec2(vMark.y / 6.0, vMark.x * 0.9 + luck)).r;
      float scuff = smoothstep(0.52, 0.72, drag) * smoothstep(0.06, 0.0, vMark.x) * step(0.35, luck);
      c = mix(c, vec3(0.045, 0.043, 0.041), scuff * 0.7);
    }
    // Tyres and rain leave the foot of the face dark.
    c *= 1.0 - 0.45 * smoothstep(0.03, 0.12, -vMark.x + (soft - 0.5) * 0.06);
    c *= 1.0 - 0.6 * joint;
  }
  sheen = 0.25;`;

export function markingMaterials(texture: Texture): Material[] {
  const noise = { value: texture };
  return [
    onRoad('road-kerb', noise, { paint: KERB, film: false, layer: 1 }),
    onRoad('road-wear', noise, { paint: WEAR, film: true, layer: 2 }),
    onRoad('road-paint', noise, { paint: PAINT, film: true, layer: 3 }),
  ];
}
