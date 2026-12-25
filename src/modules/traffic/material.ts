import { MeshBasicMaterial, MeshDepthMaterial, MeshStandardMaterial, RGBADepthPacking, type Texture } from 'three';
import { BOARDS, PLATES, SHEET } from './pictures.ts';
import { SURROUNDINGS, SURROUNDINGS_PARS, type Surroundings } from './surroundings.ts';

/**
 * Each copy carries one whole number that says what it is doing. It has to stay
 * below 2^24 to survive as a 32-bit float.
 */
export interface Doing {
  /** Turns of the wheels, any number. */
  rolled: number;
  /** Front wheels, -1 left to 1 right. */
  steer: number;
  brake: boolean;
  left: boolean;
  right: boolean;
  /** A taxi for hire, or a parked vehicle's lights when false. */
  free: boolean;
  /** Lamps on. Off when parked. */
  awake: boolean;
  /** Picks the number plate and the destination, 0 to 63. */
  picture: number;
}

export function pack(d: Doing): number {
  const wheel = Math.floor((d.rolled - Math.floor(d.rolled)) * 256) & 255;
  const steer = Math.round((Math.max(-1, Math.min(1, d.steer)) + 1) * 7);
  return wheel + 256 * (+d.brake + 2 * +d.left + 4 * +d.right + 8 * +d.free + 16 * +d.awake) + 8192 * steer + 131072 * d.picture;
}

const PARS = /* glsl */ `
  attribute vec4 surf;
  attribute vec4 wheel;
  float copyDoing() { return getBatchingColor(getIndirectIndex(gl_DrawID)).a; }
  float bits(float v, float from, float size) { return mod(floor(v / from), size); }
  vec3 rollWheel(vec3 v, float doing, float solid) {
    if (wheel.z > 0.5) {
      float a = -bits(doing, 1.0, 256.0) * 0.0245437;
      vec2 at = wheel.xy * solid;
      vec2 d = v.yz - at;
      v.yz = at + vec2(cos(a) * d.x - sin(a) * d.y, sin(a) * d.x + cos(a) * d.y);
    }
    if (wheel.w != 0.0) {
      float s = -(bits(doing, 8192.0, 16.0) / 7.0 - 1.0) * 0.5;
      vec2 at = vec2(wheel.w, wheel.y) * solid;
      vec2 d = v.xz - at;
      v.xz = at + vec2(cos(s) * d.x + sin(s) * d.y, -sin(s) * d.x + cos(s) * d.y);
    }
    return v;
  }
`;

const move = (shader: { vertexShader: string }): void => {
  shader.vertexShader = shader.vertexShader
    .replace('#include <batching_pars_vertex>', `#include <batching_pars_vertex>\n${PARS}`)
    .replace('#include <begin_vertex>', 'vec3 transformed = rollWheel(position, copyDoing(), 1.0);');
};

export interface VehicleMaterial extends MeshStandardMaterial { blink: { value: number } }

/** Paint, glass, tyres, lamps and pictures of every vehicle, in one material. */
export function createVehicleMaterial(map: Texture, { uniforms }: Surroundings): VehicleMaterial {
  const blink = { value: 0 };
  const material = new MeshStandardMaterial({ name: 'vehicles', vertexColors: true });
  material.onBeforeCompile = (shader) => {
    shader.uniforms['blink'] = blink;
    shader.uniforms['pictures'] = { value: map };
    Object.assign(shader.uniforms, uniforms);
    move(shader);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vSurf;\nvarying vec3 vPicture;\nuniform float blink;')
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = rollWheel(normal, copyDoing(), 0.0);')
      .replace('#include <color_vertex>', /* glsl */ `
        vec4 copyColour = getBatchingColor(getIndirectIndex(gl_DrawID));
        float doing = copyColour.a;
        vec3 paint = color * mix(vec3(1.0), copyColour.rgb, surf.x);
        float awake = bits(doing, 4096.0, 2.0);
        float kind = floor(surf.w + 0.5);
        float glow = 0.0;
        if (kind == 1.0) glow = awake * 2.2;
        else if (kind == 2.0) glow = bits(doing, 256.0, 2.0) * 1.3;
        else if (kind == 6.0) glow = mix(0.15 * awake, 1.2, bits(doing, 256.0, 2.0));
        else if (kind == 3.0) glow = bits(doing, 512.0, 2.0) * blink * 2.8;
        else if (kind == 4.0) glow = bits(doing, 1024.0, 2.0) * blink * 2.8;
        else if (kind == 5.0) glow = bits(doing, 2048.0, 2.0) * awake * 1.5;
        #ifdef FOG_EXP2
          if (kind == 2.0) glow = max(glow, 0.45 * awake);
          if (kind == 6.0) glow = max(glow, 0.6 * awake);
        #endif
        vSurf = vec4(surf.yz, glow, 0.0);

        float picture = floor(uv.x / 2.0);
        vPicture = vec3(0.0);
        if (picture > 0.0) {
          vec2 at = vec2(uv.x - picture * 2.0, uv.y);
          float which = bits(doing, 131072.0, 64.0);
          vec4 cell;
          if (picture < 2.5) {
            cell = vec4(mod(which, ${PLATES.across}.0) * ${PLATES.w}.0, floor(which / ${PLATES.across}.0) * ${PLATES.h}.0 + ${PLATES.top}.0, ${PLATES.w}.0, ${PLATES.h}.0);
            // The back plate of a white pair is yellow.
            if (picture == 2.0 && mod(which, 4.0) == 3.0) paint *= vec3(0.92, 0.62, 0.03);
          } else if (picture < 4.5) {
            float route = mod(which, ${BOARDS.count}.0);
            cell = vec4(0.0, route * ${BOARDS.h}.0 + ${BOARDS.top}.0, ${BOARDS.w}.0, ${BOARDS.h}.0);
            if (picture == 4.0) cell.z = ${BOARDS.number}.0;
            vSurf.z = 1.6 * awake;
          } else {
            cell = vec4(${SHEET.sign.join('.0, ')}.0);
          }
          vPicture = vec3((cell.x + at.x * cell.z) / ${SHEET.w}.0, 1.0 - (cell.y + (1.0 - at.y) * cell.w) / ${SHEET.h}.0, 1.0);
        }
        vColor = vec4(paint, 1.0);`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vSurf;\nvarying vec3 vPicture;\nuniform sampler2D pictures;')
      .replace('#include <color_fragment>', '#include <color_fragment>\nif (vPicture.z > 0.5) diffuseColor.rgb *= texture2D(pictures, vPicture.xy).rgb;')
      .replace('void main() {', `${SURROUNDINGS_PARS}\nvoid main() {`)
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>\n${SURROUNDINGS}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vSurf.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurf.y;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vSurf.z;');
  };
  return Object.assign(material, { blink });
}

export function createVehicleShadowMaterial(): MeshDepthMaterial {
  const material = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  material.onBeforeCompile = move;
  return material;
}

/** The dark patch under a vehicle, where the sky's light doesn't reach. */
export function createPatchMaterial(map: Texture): MeshBasicMaterial {
  return new MeshBasicMaterial({
    name: 'vehicle-patch', color: '#000', alphaMap: map, transparent: true, depthWrite: false, opacity: 0.72,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
}
