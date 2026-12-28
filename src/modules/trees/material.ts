import { DoubleSide, MathUtils, MeshLambertMaterial, NoToneMapping, ShaderChunk, Vector3, type Material, type ToneMapping } from 'three';
import { RESORT } from './catalogue.ts';
import { ALPHA_TEST, createLeafTexture } from './leaves.ts';

export interface PlantMaterial {
  material: MeshLambertMaterial;
  /** Seconds, for the wind. */
  time: { value: number };
  /** Unit vector pointing at the sun. */
  sun: { value: Vector3 };
  /** Where the rider is, as x and z, and how near simpler models start compared with usual. */
  rider: { value: Vector3 };
  /** Gives it its picture. It must not be drawn before that. */
  fill: ReturnType<typeof createLeafTexture>['fill'];
}

/**
 * Leaves are drawn over each other many times, and each time every shadow map would be
 * looked up at up to 9 places for a soft edge. Among leaves nobody sees that edge, so one
 * lookup, which the graphics card already blends from four shadow pixels, is enough.
 */
const QUICK_SHADOW = `
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
  float quickShadow( sampler2DShadow map, vec2 size, vec3 at ) {
    return texture( map, at );
  }
#endif`;

/** Metres around the camera that are kept free of leaves. */
const leafless = { value: 0 };
const materials = new Set<MeshLambertMaterial>();

/** The same material as it will be after `clearLeaves`, to get its shader ready before that. */
export function leaflessCopy(material: Material): Material {
  return Object.assign(Object.create(material) as Material, { uuid: MathUtils.generateUUID(), defines: { ...material.defines, LEAFLESS: '' } });
}

/**
 * Keeps so many metres around the camera free of leaves, for whoever flies through the crowns. With 0,
 * the shader has no trace of it: leaves cover a good part of the screen many times over, so even a small
 * test for each dot would cost every ride.
 */
export function clearLeaves(metres: number): void {
  leafless.value = metres;
  for (const material of materials) {
    const { LEAFLESS, ...others } = material.defines ?? {};
    if ((LEAFLESS !== undefined) === metres > 0) continue;
    material.defines = metres > 0 ? { ...others, LEAFLESS: '' } : others;
    material.needsUpdate = true;
  }
}

/** A model turns into the next one over this share of its range, and is done before the two change over. */
const TURNING = 0.35;

/** Leaves were painted for plain output. Film-like tone mapping brightens them and adds colour, so take some out. */
const TONED = { light: 0.72, colour: 0.72 };
const PLAIN = { light: 1, colour: 1 };

/** The one material all plants share. */
export function createPlantMaterial(toneMapping: ToneMapping): PlantMaterial {
  const time = { value: 0 };
  const sun = { value: new Vector3(0, 1, 0) };
  const rider = { value: new Vector3(0, 0, 1) };
  const { light, colour } = toneMapping === NoToneMapping ? PLAIN : TONED;
  const leaves = createLeafTexture();
  const material = new MeshLambertMaterial({
    name: 'plants', map: leaves.texture, vertexColors: true, side: DoubleSide, alphaTest: ALPHA_TEST,
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.plantTime = time;
    shader.uniforms.towardsSun = sun;
    shader.uniforms.plantRider = rider;
    shader.uniforms.leafless = leafless;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        uniform float plantTime;
        uniform vec3 towardsSun;
        uniform vec3 plantRider;
        attribute float crownSize;
        // How far this corner is from its place in the next model, and how many metres away that one takes over.
        attribute vec4 later;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 root = instanceMatrix[3].xyz;
          float range = later.w * plantRider.z;
          float turned = range > 0.0 ? 1.0 - clamp((range - ${(RESORT + 1).toFixed(1)} - distance(root.xz, plantRider.xy)) / (range * ${TURNING}), 0.0, 1.0) : 0.0;
          transformed += later.xyz * turned;
          vec3 still = transformed;
          float bendy = min(still.y * 0.006, 0.09) * smoothstep(0.3, 2.5, length(still.xz) + still.y * 0.1);
          transformed.x += bendy * sin(plantTime * 1.1 + root.x * 0.21 + still.z * 0.6);
          transformed.z += bendy * sin(plantTime * 1.4 + root.z * 0.17 + still.x * 0.5);
        #endif`)
      // Shade inside a crown is painted on. Moving the lookup towards the sun, past the
      // plant's own leaves, leaves only the shadows of buildings and other plants.
      .replace('#include <shadowmap_vertex>', `#ifdef USE_SHADOWMAP
          worldPosition.xyz += towardsSun * crownSize * 1.3;
        #endif
        #include <shadowmap_vertex>`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        #ifdef LEAFLESS
          uniform float leafless;
        #endif`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        #ifdef LEAFLESS
          if (length(vViewPosition) < leafless) discard;
        #endif`)
      .replace('#include <shadowmap_pars_fragment>', `#include <shadowmap_pars_fragment>\n${QUICK_SHADOW}`)
      .replace('#include <lights_fragment_begin>', () => ShaderChunk.lights_fragment_begin.replace(/\b(soft|crisp)Shadow\(/g, 'quickShadow('))
      // Cards are lit by the shape of the crown, so their back must not flip the normal.
      .replace('#include <normal_fragment_begin>', ShaderChunk.normal_fragment_begin.replace(/normal \*= faceDirection;/g, ''))
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722))), diffuseColor.rgb, ${colour.toFixed(3)}) * ${light.toFixed(3)};`);
  };
  materials.add(material);
  return { material, time, sun, rider, fill: leaves.fill };
}
