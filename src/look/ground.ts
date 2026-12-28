import { Color, MeshLambertMaterial, type Material, type Texture } from 'three';
import { GROUND, JOINED, type GroundName } from '../world/joinground.ts';

/**
 * Surface detail for the ground, worked out from position, so tiles need no
 * texture coordinates. Patterns repeat over lengths that divide 256 m, which
 * is why they carry on across tile edges.
 */

interface Look {
  /** Average colour, as it would look in a photo on a cloudy day. */
  colour: string;
  /**
   * GLSL that changes `vec3 c`, the colour. It can read `at` (metres across the tile),
   * `soft` and `broad` (blotches about 2 m and 20 m across), `area` (about 6 m) and `spot` (under
   * 1 m) for wear and stains, `grain`, and `view` (metres from
   * the camera), and set `sheen` (0 to 1) and `rough` (how much the grain tilts the light).
   */
  paint: string;
}

/**
 * Colour of the turf at a point, before the fine grain. The blades use it too.
 * Cow grass: tufted, never one green, with worn yellow patches.
 */
export const GRASS_COLOUR_GLSL = `
  vec3 grassColour(vec2 at) {
    float soft = texture2D(groundNoise, at / 16.0).r;
    float broad = texture2D(groundNoise, at / 128.0 + 0.21).r;
    float tuft = texture2D(groundNoise, at / 4.0 + 0.37).r;
    vec3 c = mix(vec3(0.135, 0.18, 0.062), vec3(0.23, 0.21, 0.09), smoothstep(0.45, 0.85, broad) * 0.55);
    c = mix(c, vec3(0.075, 0.115, 0.038), smoothstep(0.35, 0.8, soft) * 0.45);
    // Lusher where water collects, straw-coloured where it is walked on.
    float area = texture2D(groundNoise, at.yx / 32.0 + 0.63).r;
    c *= mix(vec3(0.74, 0.9, 0.82), vec3(1.18, 1.06, 0.98), smoothstep(0.2, 0.8, area));
    float worn = smoothstep(0.66, 0.86, area * 0.55 + soft * 0.3 + tuft * 0.2);
    c = mix(c, vec3(0.27, 0.215, 0.125), worn * 0.5);
    return c * (0.62 + 0.76 * tuft);
  }`;

/** Laid bricks, whatever their colour. */
const HERRINGBONE = `
    // Clay bricks of 25 by 12.5 cm in a herringbone, each two squares long.
    vec2 square = at * 8.0;
    vec2 cell = floor(square);
    vec2 part = square - cell;
    float turn = mod(cell.x - cell.y, 4.0);
    vec2 id = turn < 1.5 ? vec2(cell.x - turn, cell.y) : vec2(cell.x, cell.y + turn - 3.0);
    vec2 on = turn < 1.5 ? vec2(part.x + turn, part.y) : vec2(part.y + 3.0 - turn, part.x);
    float near = 1.0 - smoothstep(10.0, 40.0, view);
    float tint = fract(sin(dot(mod(id, 512.0), vec2(12.9898, 78.233))) * 43758.5453);
    // Some were fired darker, and some have gone grey.
    c *= 1.0 + (tint - 0.5) * 0.34 * near;
    c = mix(c, vec3(dot(c, vec3(0.33))) * vec3(1.12, 1.0, 0.92), step(0.86, tint) * 0.4 * near);
    float edge = min(min(on.x, 2.0 - on.x), min(on.y, 1.0 - on.y));
    float soften = max(fwidth(square.x) + fwidth(square.y), 0.01);
    float joint = (1.0 - smoothstep(0.03, 0.05 + soften, edge)) * min(1.0, 0.09 / soften);
    // Sand in the joints, green where it stays damp.
    c = mix(c, mix(vec3(0.075, 0.06, 0.048), vec3(0.05, 0.062, 0.03), smoothstep(0.45, 0.75, area)), 0.7 * joint);
    c *= 0.82 + 0.2 * soft + 0.16 * broad;
    c = mix(c, c * vec3(0.76, 0.8, 0.8), smoothstep(0.5, 0.78, area));
    c *= 1.0 - 0.2 * smoothstep(0.70, 0.86, spot);
    c *= 0.84 + 0.32 * grain;
    sheen = 0.4;
    rough = 0.14;`;

const LOOKS: Record<GroundName, Look> = {
  road: {
    colour: '#6d6b66',
    paint: `
      // Cracks, oil, wheel tracks and resurfaced strips follow the lanes, so the markings layer has them.
      c *= 0.84 + 0.18 * soft + 0.16 * broad;
      c *= 1.04 - 0.1 * smoothstep(0.35, 0.75, area);
      // Stones in the asphalt, about 1 cm across.
      float stones = texture2D(groundNoise, at * 2.0).g;
      c *= 0.7 + 0.6 * mix(grain, stones, 0.6);
      sheen = 0.4;
      rough = 0.14;`,
  },
  footpath: {
    colour: '#aaa59a',
    paint: `
      c *= 0.84 + 0.18 * soft + 0.16 * broad;
      c *= 0.9 + 0.2 * grain;
      c = mix(c, c * vec3(0.72, 0.74, 0.68), smoothstep(0.6, 0.9, soft * 0.6 + broad * 0.5) * 0.5);
      // Algae in damp stretches, grime, and spills.
      c = mix(c, c * vec3(0.78, 0.80, 0.70), smoothstep(0.52, 0.8, area));
      c *= 1.0 - 0.22 * smoothstep(0.70, 0.86, spot);
      sheen = 0.25;
      rough = 0.25;`,
  },
  cyclepath: {
    colour: '#93594a',
    paint: `
      c *= 0.84 + 0.2 * soft + 0.14 * broad;
      c *= 1.04 - 0.2 * smoothstep(0.5, 0.8, area);
      c *= 1.0 - 0.16 * smoothstep(0.72, 0.88, spot);
      c *= 0.8 + 0.4 * grain;
      sheen = 0.35;
      rough = 0.14;`,
  },
  plaza: {
    colour: '#b3a999',
    paint: `
      // Granite slabs, 1 m by 0.5 m, every other row shifted.
      vec2 slab = vec2(at.x, at.y * 2.0);
      slab.x += 0.5 * mod(floor(slab.y), 2.0);
      vec2 id = floor(slab);
      vec2 inside = abs(fract(slab) - 0.5) * vec2(1.0, 0.5);
      float near = 1.0 - smoothstep(14.0, 60.0, view);
      float tint = fract(sin(dot(mod(id, 512.0), vec2(12.9898, 78.233))) * 43758.5453);
      c *= 1.0 + (tint - 0.5) * 0.2 * near;
      float edge = min(0.5 - inside.x, 0.25 - inside.y);
      float soften = max(fwidth(at.x) + fwidth(at.y), 0.002);
      float joint = (1.0 - smoothstep(0.004, 0.008 + soften, edge)) * min(1.0, 0.012 / soften);
      c *= 1.0 - 0.45 * joint;
      c *= 0.88 + 0.16 * soft + 0.10 * broad;
      c = mix(c, c * vec3(0.82, 0.82, 0.77), smoothstep(0.5, 0.78, area));
      c *= 1.0 - 0.16 * smoothstep(0.72, 0.88, spot);
      c *= 0.9 + 0.2 * grain;
      sheen = 0.45;
      rough = 0.12;`,
  },
  // Looks only: riding treats both as a plaza.
  brick: { colour: '#98685a', paint: HERRINGBONE },
  greybrick: { colour: '#97928a', paint: HERRINGBONE },
  boardwalk: {
    colour: '#8d745c',
    paint: `
      float across = at.x * 8.0;
      float id = mod(floor(across), 2048.0);
      float near = 1.0 - smoothstep(10.0, 45.0, view);
      float tint = fract(sin(id * 12.9898) * 43758.5453);
      c *= 1.0 + (tint - 0.5) * 0.3 * near;
      float soften = max(fwidth(across), 0.01);
      float gap = 1.0 - smoothstep(0.04, 0.05 + soften, 0.5 - abs(fract(across) - 0.5));
      c *= 1.0 - 0.7 * gap * min(1.0, 0.15 / soften);
      float fibre = texture2D(groundNoise, at * vec2(2.0, 0.125)).g;
      c *= 0.86 + 0.28 * fibre;
      sheen = 0.3;
      rough = 0.1;`,
  },
  grass: {
    // Set in GRASS_COLOUR_GLSL.
    colour: '#ffffff',
    paint: `
      c = grassColour(at);
      c *= 0.55 + 0.9 * grain;
      // Leaf tips catch the low sun when seen edge on.
      sheen = 0.12;
      rough = 0.4;`,
  },
  land: {
    colour: '#7d7a5e',
    paint: `
      c = mix(c, vec3(0.115, 0.145, 0.05), smoothstep(0.3, 0.6, soft * 0.5 + broad * 0.5) * 0.75);
      c *= mix(vec3(0.8, 0.92, 0.84), vec3(1.16, 1.05, 0.96), smoothstep(0.25, 0.75, area));
      c *= 0.8 + 0.4 * soft;
      c *= 0.72 + 0.56 * grain;
      rough = 0.4;`,
  },
  sand: {
    colour: '#cdb88c',
    paint: `
      c *= 0.88 + 0.24 * soft;
      c *= 0.84 + 0.32 * grain;
      rough = 0.8;`,
  },
};

const PLAIN: Record<string, string> = { building: '#c9c4b8' };

const VARYINGS = `
  varying vec2 vAt;
  varying vec3 vPlace;
`;

/** All of them in one, for tiles whose surfaces are drawn together. The corners say which is which. */
function joined(): Look {
  const colours = GROUND.map((name) => `vec3(${new Color(LOOKS[name].colour).toArray().map((v) => v.toFixed(6)).join(', ')})`);
  // Surfaces with the same pattern share it.
  const patterns = [...new Set(GROUND.map((name) => LOOKS[name].paint))];
  const paint = patterns.map((pattern, i) => {
    const kinds = GROUND.flatMap((name, k) => (LOOKS[name].paint === pattern ? [k] : []));
    const colour = kinds.slice(1).reduce((c, k) => `kind == ${k} ? ${colours[k]} : ${c}`, colours[kinds[0]!]!);
    return `${i ? 'else ' : ''}if (${kinds.map((k) => `kind == ${k}`).join(' || ')}) {
    c = ${colour};
    ${pattern}
  }`;
  }).join('\n');
  return { colour: '#ffffff', paint: `int kind = int(vKind + 0.5);\n${paint}` };
}

function detailed(name: string, { colour, paint }: Look, noise: { value: Texture }): Material {
  const material = new MeshLambertMaterial({ name, color: colour });
  const kinds = name === JOINED;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.groundNoise = noise;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>${VARYINGS}${kinds ? 'attribute float kind; flat varying float vKind;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vAt = position.xz;
        ${kinds ? 'vKind = kind;' : ''}
        vPlace = (modelMatrix * vec4(position, 1.0)).xyz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>${VARYINGS}
        uniform sampler2D groundNoise;
        ${kinds ? 'flat varying float vKind;' : ''}
        ${kinds || name === 'grass' ? GRASS_COLOUR_GLSL : ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        float sheen = 0.0;
        {
          vec2 at = vAt;
          float view = length(vViewPosition);
          float soft = texture2D(groundNoise, at / 16.0).r;
          float broad = texture2D(groundNoise, at / 128.0 + 0.21).r;
          float area = texture2D(groundNoise, at.yx / 32.0 + 0.63).r;
          float spot = texture2D(groundNoise, at / 4.0 + 0.13).r;
          vec4 fine = texture2D(groundNoise, at);
          float grain = mix(fine.g, texture2D(groundNoise, at / 4.0).g, 0.4);
          float rough = 0.0;
          vec3 c = diffuseColor.rgb;
          ${paint}
          diffuseColor.rgb = c;
          vec2 tilt = (fine.ba - 0.5) * rough * 2.0;
          normal = normalize(normal - (viewMatrix * vec4(tilt.x, 0.0, tilt.y, 0.0)).xyz);
        }`)
      // Worn ground shines a little towards a low sun.
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        {
          vec3 halfway = normalize(geometryViewDir + directLight.direction);
          float glance = pow(1.0 - saturate(dot(geometryViewDir, halfway)), 5.0);
          float shine = pow(saturate(dot(geometryNormal, halfway)), 22.0) * (0.04 + 0.96 * glance);
          reflectedLight.directDiffuse += directLight.color * shine * sheen * saturate(dot(geometryNormal, directLight.direction) * 4.0);
        }`);
  };
  // Without this, three.js would share one shader between all of these.
  material.customProgramCacheKey = () => `ground-${name}`;
  return material;
}

/** Concrete, for kerbs, quays and tunnel linings: rain streaks and blotches. */
function wall(noise: { value: Texture }): Material {
  const material = new MeshLambertMaterial({ name: 'wall', color: '#aba69b' });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.groundNoise = noise;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>${VARYINGS}varying float vDown;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vDown = -normal.y;
        vAt = position.xz;
        vPlace = (modelMatrix * vec4(position, 1.0)).xyz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>${VARYINGS}
        varying float vDown;
        uniform sampler2D groundNoise;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          // Rain runs down a side, but not along an underside.
          bool below = vDown > 0.5;
          vec2 face = below ? vAt : vec2(vAt.x + vAt.y, vPlace.y);
          float blotch = texture2D(groundNoise, face / 8.0).r;
          float streak = texture2D(groundNoise, below ? face / 32.0 : face * vec2(0.5, 0.03125)).r;
          float grain = texture2D(groundNoise, face).g;
          diffuseColor.rgb *= (0.78 + 0.3 * blotch) * (0.78 + 0.36 * streak) * (0.88 + 0.24 * grain);
          #ifndef FOG_EXP2
            // By day the light off the ground is yellow, as over grass. A bridge has mostly grey road below it.
            diffuseColor.rgb *= mix(vec3(1.0), vec3(1.6, 1.83, 2.9), smoothstep(0.5, 0.9, vDown));
          #endif
        }`);
  };
  material.customProgramCacheKey = () => 'ground-wall';
  return material;
}

export function groundMaterials(texture: Texture): Map<string, Material> {
  const noise = { value: texture };
  const out = new Map<string, Material>();
  for (const [name, look] of Object.entries(LOOKS)) out.set(name, detailed(name, look, noise));
  out.set(JOINED, detailed(JOINED, joined(), noise));
  for (const [name, color] of Object.entries(PLAIN)) out.set(name, new MeshLambertMaterial({ name, color }));
  out.set('wall', wall(noise));
  return out;
}
