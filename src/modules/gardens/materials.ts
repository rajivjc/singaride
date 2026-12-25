import { Color, DoubleSide, FrontSide, MeshLambertMaterial, MeshStandardMaterial, Vector4, type Material } from 'three';
import { SUPERTREES } from './layout.ts';

/** World x and z of the middle of the grove, for the shader. */
const GROVE = `${SUPERTREES[0]!.x.toFixed(1)}, ${SUPERTREES[0]!.z.toFixed(1)}`;

/** Shared by everything here that depends on the picture's size or the time. */
export const shared = {
  /** Height of the picture in pixels. */
  screen: { value: 720 },
  time: { value: 0 },
};

const NOISE = `
  float gardenHash(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }
  float gardenNoise(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(gardenHash(i), gardenHash(i + vec3(1, 0, 0)), f.x), mix(gardenHash(i + vec3(0, 1, 0)), gardenHash(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(gardenHash(i + vec3(0, 0, 1)), gardenHash(i + vec3(1, 0, 1)), f.x), mix(gardenHash(i + vec3(0, 1, 1)), gardenHash(i + vec3(1, 1, 1)), f.x), f.y),
      f.z);
  }`;

/**
 * Steel, concrete, paving and the green skin of trunks, all in one material so that
 * a whole Supertree is one draw. See PAINT in shape.ts for what `kind.y` means.
 */
export function createFrameMaterial(): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ name: 'garden-frame', vertexColors: true, roughness: 0.62 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.screenHeight = shared.screen;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec2 kind;
        uniform float screenHeight;
        varying float vPaintKind;
        varying vec3 vGarden;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vPaintKind = kind.y;
        if (kind.x > 0.0) {
          // A rod thinner than a pixel would break up into dots, so far ones are drawn a little thicker.
          float away = length((modelViewMatrix * vec4(position, 1.0)).xyz);
          float pixel = 2.0 * away / (projectionMatrix[1][1] * screenHeight);
          transformed += objectNormal * (clamp(pixel * 0.55, kind.x, kind.x * 2.6) - kind.x);
        }
        vGarden = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying float vPaintKind;
        varying vec3 vGarden;
        ${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        int paintKind = int(vPaintKind + 0.5);
        float gardenAway = length(vGarden - cameraPosition);
        if (paintKind == 1) {
          // Leaves at three sizes. The smallest fades out before it could shimmer.
          float fine = gardenAway < 60.0 ? mix(gardenNoise(vGarden * 9.0), 0.5, smoothstep(12.0, 60.0, gardenAway)) : 0.5;
          float leaves = gardenAway < 260.0 ? mix(gardenNoise(vGarden * 3.1), 0.5, smoothstep(60.0, 260.0, gardenAway)) : 0.5;
          float clumps = gardenNoise(vGarden * 0.9);
          diffuseColor.rgb *= 0.35 + 0.5 * fine + 0.55 * leaves + 0.35 * clumps;
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.35, 1.12, 0.6), smoothstep(0.55, 0.85, gardenNoise(vGarden * 0.45 + 7.0)) * 0.6);
        } else if (paintKind == 3) {
          // Slabs 1.2 m by 0.6 m, laid like bricks.
          vec2 slab = vGarden.xz / vec2(1.2, 0.6);
          slab.x += 0.5 * floor(mod(slab.y, 2.0));
          vec2 edge = abs(fract(slab) - 0.5);
          vec2 soft = fwidth(slab) + 0.012;
          float joint = max(smoothstep(0.5 - soft.x, 0.5, edge.x), smoothstep(0.5 - soft.y, 0.5, edge.y));
          diffuseColor.rgb *= (0.9 + 0.2 * gardenHash(vec3(floor(slab), 3.0))) * (1.0 - 0.35 * joint * (1.0 - smoothstep(20.0, 70.0, gardenAway)));
        } else if (paintKind == 5) {
          // Small square setts for the round plazas, in two shades.
          vec2 sett = vGarden.xz / 0.3;
          float close = 1.0 - smoothstep(12.0, 45.0, gardenAway);
          vec2 gap = smoothstep(vec2(0.5) - fwidth(sett) - 0.03, vec2(0.5), abs(fract(sett) - 0.5));
          diffuseColor.rgb *= mix(1.0, (0.88 + 0.24 * gardenHash(vec3(floor(sett), 5.0))) * (1.0 - 0.3 * max(gap.x, gap.y)), close);
          diffuseColor.rgb *= 0.93 + 0.12 * gardenNoise(vGarden * 0.6);
        } else if (paintKind == 0) {
          diffuseColor.rgb *= 0.93 + 0.14 * gardenNoise(vGarden * 0.7);
        }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        if (vPaintKind > 0.5 && vPaintKind < 1.5) roughnessFactor = 0.95;
        if (vPaintKind > 1.5 && vPaintKind < 2.5) roughnessFactor = 0.42;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (vPaintKind > 3.5 && vPaintKind < 4.5) totalEmissiveRadiance += diffuseColor.rgb * 0.8;
        #ifdef FOG_EXP2
          if (vPaintKind > 3.5 && vPaintKind < 4.5) totalEmissiveRadiance += diffuseColor.rgb * 2.2;
          // The Supertrees are lit from their feet and from within the canopy, in colours that drift from tree to tree.
          float grove = 1.0 - smoothstep(420.0, 470.0, distance(vGarden.xz, vec2(${GROVE})));
          if (grove > 0.0 && vPaintKind < 2.5 && vPaintKind > 0.5) {
            float drift = eveningFacts.y * 0.09 + dot(vGarden.xz, vec2(0.021, 0.013)) + vGarden.y * 0.035;
            vec3 beam = mix(vec3(0.42, 0.06, 0.95), vec3(0.04, 0.42, 0.95), 0.5 + 0.5 * sin(drift));
            beam = mix(beam, vec3(1.0, 0.12, 0.42), 0.55 * smoothstep(0.3, 1.0, sin(drift * 0.61 + 2.0)));
            float climb = vGarden.y - 3.0;
            float trunk = vPaintKind < 1.5 ? 0.2 + 0.95 * exp(-climb / 9.0) : 0.0;
            float branches = vPaintKind > 1.5 ? 0.75 * smoothstep(14.0, 30.0, climb) : 0.0;
            totalEmissiveRadiance += grove * beam * (trunk * (0.25 + 3.0 * diffuseColor.g) + branches);
          }
        #endif`);
  };
  material.customProgramCacheKey = () => 'garden-frame';
  return material;
}

/** A way in through the glass: middle x and z, half width along the wall, height. */
export type Opening = [number, number, number, number];

/**
 * Greenhouse glass. The glazing bars are drawn by the shader, because thousands of
 * thin bars as models would cost far more. `uv` counts panes. `solid` is for far away,
 * where the glass is too dark to see through and nothing behind it needs drawing.
 */
export function createGlassMaterial(tint: string, openings: Opening[], ground: number, solid = false): MeshStandardMaterial {
  const material = new MeshStandardMaterial({
    name: 'garden-glass', color: new Color(tint), roughness: 0.06, metalness: 0, transparent: !solid, opacity: 1, side: solid ? FrontSide : DoubleSide, depthWrite: solid,
    envMapIntensity: 1.25,
  });
  const holes = { value: openings.map((o) => new Vector4(...o)) };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.holes = holes;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        varying vec2 vPane;
        varying vec3 vGarden;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vPane = uv;
        vGarden = (modelMatrix * vec4(position, 1.0)).xyz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec2 vPane;
        varying vec3 vGarden;
        uniform vec4 holes[${openings.length}];
        float paneBar;
        ${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        for (int i = 0; i < ${openings.length}; i++) {
          if (vGarden.y < ${ground.toFixed(2)} + holes[i].w && distance(vGarden.xz, holes[i].xy) < holes[i].z) discard;
        }
        {
          vec2 wide = fwidth(vPane);
          vec2 off = 0.5 - abs(fract(vPane) - 0.5);
          // Bars are about 8 cm wide. Where they get thinner than a pixel they fade to their average.
          vec2 bar = 1.0 - smoothstep(vec2(0.017), vec2(0.017) + wide * 1.2, off);
          bar *= min(vec2(1.0), 0.045 / max(wide, vec2(0.0001)));
          paneBar = max(bar.x, bar.y);
          float pane = gardenHash(vec3(floor(vPane), 5.0));
          diffuseColor.rgb = mix(diffuseColor.rgb * (0.85 + 0.3 * pane), mix(vec3(0.2, 0.23, 0.23), diffuseColor.rgb * 1.5, smoothstep(25.0, 140.0, distance(vGarden, cameraPosition))), paneBar);
          // The side facing the street looks darker and hides more than the far side or the view from within.
          float outer = gl_FrontFacing ? 1.0 : 0.0;
          // From within, daylight makes the same glass look pale.
          diffuseColor.rgb = mix(vec3(0.5, 0.58, 0.56), diffuseColor.rgb, max(outer, paneBar));
          // Close by, the planting shows through. From across the bay the glass is a dark blue-green.
          float hidden = mix(0.42, 0.9, smoothstep(15.0, 150.0, distance(vGarden, cameraPosition)));
          diffuseColor.a = mix(mix(0.13, hidden, outer) + 0.08 * pane, 0.92, paneBar);
        }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.6, paneBar);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        #ifdef FOG_EXP2
          // Lamps among the plants inside.
          totalEmissiveRadiance += vec3(0.34, 0.27, 0.12) * (1.0 - paneBar) * (0.35 + 0.65 * gardenNoise(vGarden * 0.09)) * exp(-max(vGarden.y - 3.0, 0.0) / 16.0)
            // Close by, the lit plants themselves show through. Only from far off does the glass have to glow for them.
            * smoothstep(40.0, 180.0, distance(vGarden, cameraPosition));
          diffuseColor.rgb *= mix(0.12, 1.0, paneBar);
          diffuseColor.a = min(diffuseColor.a, mix(mix(0.2, 0.75, smoothstep(40.0, 180.0, distance(vGarden, cameraPosition))), 0.92, paneBar));
        #endif`)
      .replace('#include <opaque_fragment>', `
        {
          // Glass hides what is behind it as much as it reflects.
          float shine = max(max(reflectedLight.indirectSpecular.r, reflectedLight.indirectSpecular.g), max(reflectedLight.directSpecular.r, reflectedLight.directSpecular.g));
          float grazing = pow(1.0 - clamp(abs(dot(normalize(vViewPosition), normal)), 0.0, 1.0), 3.0);
          diffuseColor.a = clamp(max(diffuseColor.a, 0.16 + 0.75 * grazing) + shine * 0.6, 0.0, 1.0);
          // The mirrored sky must not fade with the glass.
          outgoingLight += (reflectedLight.indirectSpecular + reflectedLight.directSpecular) * (1.0 / max(diffuseColor.a, 0.2) - 1.0) * 0.8;
        }
        #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => `garden-glass-${openings.length}-${solid}`;
  return material;
}

/** Falling water. `uv.y` runs down the fall in metres and `uv.x` across it from 0 to 1. */
export function createFallMaterial(): Material {
  const material = new MeshLambertMaterial({ name: 'garden-fall', color: '#d3dbdb', transparent: true, side: DoubleSide, depthWrite: false });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.fallTime = shared.time;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vFall;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFall = uv;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec2 vFall;
        uniform float fallTime;
        ${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          // Water speeds up as it falls, so streaks stretch.
          float drop = sqrt(max(vFall.y, 0.0) + 0.4) * 2.2;
          float streaks = gardenNoise(vec3(vFall.x * 34.0, drop - fallTime * 3.6, 1.0)) * 0.6 + gardenNoise(vec3(vFall.x * 80.0, drop * 2.0 - fallTime * 6.0, 9.0)) * 0.4;
          float sides = smoothstep(0.0, 0.16, vFall.x) * smoothstep(1.0, 0.84, vFall.x);
          float thin = mix(1.0, 0.72, clamp(vFall.y / 30.0, 0.0, 1.0));
          diffuseColor.a = clamp(sides * (0.25 + streaks * 1.1) * thin, 0.0, 0.95);
        }`);
  };
  material.customProgramCacheKey = () => 'garden-fall';
  return material;
}


/** Soft puffs that drift and fade. `puff` holds the size of each and where it is in its cycle. */
export function createMistMaterial(): Material {
  const material = new MeshLambertMaterial({ name: 'garden-mist', color: '#cfd8d8', transparent: true, depthWrite: false });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.mistTime = shared.time;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec2 puff;
        uniform float mistTime;
        varying vec2 vPuff;
        varying float vLife;`)
      .replace('#include <project_vertex>', `
        vPuff = uv;
        vLife = fract(mistTime * 0.11 + puff.y);
        vec4 mvPosition = modelViewMatrix * vec4(transformed + vec3(sin(puff.y * 9.0) * 0.8, 1.6, cos(puff.y * 7.0) * 0.8) * vLife, 1.0);
        mvPosition.xy += (uv - 0.5) * 2.0 * puff.x * (0.7 + 0.7 * vLife);
        gl_Position = projectionMatrix * mvPosition;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec2 vPuff;
        varying float vLife;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float mistEdge = 1.0 - smoothstep(0.0, 1.0, length(vPuff - 0.5) * 2.0);
        diffuseColor.a = 0.24 * mistEdge * mistEdge * sin(vLife * 3.14159);`);
  };
  material.customProgramCacheKey = () => 'garden-mist';
  return material;
}
