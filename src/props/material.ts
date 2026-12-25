import { MeshDepthMaterial, MeshStandardMaterial, RGBADepthPacking, type Texture } from 'three';

/**
 * The one material for street objects, vehicles and people. Colour, gloss and
 * light come from the model itself (see shape.ts), and each copy adds its own
 * colour and a `state` number: the cycle of its moving parts, 0 to 1, plus 2
 * while its flag is on. The flag lights brake lamps and stops legs.
 */
const PARS = /* glsl */ `
  attribute vec4 surf;
  attribute vec4 joint;
  attribute vec4 knee;
  float jointAngle(vec4 j, float state) {
    float turn = fract(state);
    if (j.z > 9.0) return -turn * 6.2831853;
    return state >= 2.0 ? 0.0 : j.z * sin((turn + j.w) * 6.2831853);
  }
  vec3 turnAbout(vec3 v, vec2 at, float angle) {
    float c = cos(angle);
    float s = sin(angle);
    v.yz -= at;
    return vec3(v.x, c * v.y - s * v.z + at.x, s * v.y + c * v.z + at.y);
  }
  vec3 pose(vec3 v, float state, float solid) {
    // Knees and elbows only bend one way.
    if (knee.z != 0.0) {
      float bend = jointAngle(knee, state);
      v = turnAbout(v, knee.xy * solid, knee.z > 0.0 ? max(bend, 0.0) : min(bend, 0.0));
    }
    if (joint.z != 0.0) v = turnAbout(v, joint.xy * solid, jointAngle(joint, state));
    return v;
  }
  float copyState() {
    return getBatchingColor(getIndirectIndex(gl_DrawID)).a;
  }
`;

const withPose = (shader: { vertexShader: string }): void => {
  shader.vertexShader = shader.vertexShader
    .replace('#include <batching_pars_vertex>', `#include <batching_pars_vertex>\n${PARS}`)
    .replace('#include <begin_vertex>', 'vec3 transformed = pose(position, copyState(), 1.0);');
};

export function createPropMaterial(map: Texture): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ name: 'props', map, vertexColors: true, alphaTest: 0.5 });
  material.onBeforeCompile = (shader) => {
    withPose(shader);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSurf;')
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = pose(normal, copyState(), 0.0);')
      .replace('#include <color_vertex>', /* glsl */ `
        vec4 copyColour = getBatchingColor(getIndirectIndex(gl_DrawID));
        vColor = vec4(color * mix(vec3(1.0), copyColour.rgb, surf.x), 1.0);
        // Below zero means a lamp that waits for the flag.
        float glow = surf.w >= 0.0 ? surf.w : (copyColour.a >= 2.0 ? -surf.w : 0.0);
        #ifdef FOG_EXP2
          glow = max(glow, min(glow * 7.0, 1.7));
        #endif
        vSurf = vec3(surf.yz, glow);`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSurf;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vSurf.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurf.y;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vSurf.z;');
  };
  return material;
}

/** So that shadows walk too. */
export function createPropShadowMaterial(): MeshDepthMaterial {
  const material = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  material.onBeforeCompile = withPose;
  return material;
}
