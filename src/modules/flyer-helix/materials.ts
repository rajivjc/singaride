import { BackSide, CanvasTexture, DoubleSide, MeshStandardMaterial, SRGBColorSpace, type Material, type WebGLProgramParametersWithUniforms } from 'three';

/** Half the height of a pixel, one metre from the camera. */
const pixel = { value: 0.001 };

/** Keep up with the window and the camera, so thin bars are never lost between pixels. */
export function setPixel(fov: number, height: number): void {
  pixel.value = Math.tan((fov * Math.PI) / 360) / height;
}

/**
 * Cables and rods are a few centimetres thick and seen from up to a kilometre
 * away, where they would break up into dots. Each corner knows how thick its bar
 * is, and one thinner than about a pixel is widened to that.
 */
function widenThinBars(shader: WebGLProgramParametersWithUniforms): void {
  shader.uniforms.halfPixel = pixel;
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float thin;\nuniform float halfPixel;')
    .replace('#include <project_vertex>', `
      if (thin > 0.0) {
        vec4 seenAt = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          seenAt = instanceMatrix * seenAt;
        #endif
        transformed += objectNormal * max(0.0, halfPixel * -(modelViewMatrix * seenAt).z - thin);
      }
      #include <project_vertex>`);
}

/** Adds to a fragment shader that knows where on the model it is, in metres. */
type Surface = 'plain' | 'mesh' | 'stone';
const SURFACES: Record<Surface, string> = {
  plain: '',
  // Steel mesh is the least see-through thing drawn as glass. It gets round holes,
  // which blend into an even grey where they are too small to see.
  mesh: `
    if (vColor.a > 0.85) {
      vec2 at = (abs(vFacing.y) > 0.6 ? vPlace.xz : vPlace.zy) / 0.07;
      float soft = max(fwidth(at.x), fwidth(at.y));
      float hole = 1.0 - smoothstep(0.36 - soft, 0.36 + soft, length(fract(at) - 0.5));
      diffuseColor.a = mix(0.95 * (1.0 - hole), 0.57, smoothstep(0.3, 0.7, soft));
    }`,
  // Granite: dark and light grains up close, and paler where most people walk.
  stone: `
    vec2 at = vPlace.xz;
    float soft = max(fwidth(at.x), fwidth(at.y));
    float grain = speck(floor(at / 0.011)) - 0.5;
    diffuseColor.rgb *= 1.0 + grain * 0.24 * (1.0 - smoothstep(0.005, 0.02, soft));
    diffuseColor.rgb *= 0.86 + 0.18 * patches(at * 0.7) + 0.1 * patches(at * 3.1);`,
};
const HELPERS = `
  varying vec3 vPlace;
  varying vec3 vFacing;
  float speck(vec2 p) { return fract(sin(dot(mod(p, 1024.0), vec2(12.9898, 78.233))) * 43758.5453); }
  float patches(vec2 p) {
    vec2 i = floor(p);
    vec2 f = smoothstep(0.0, 1.0, p - i);
    return mix(mix(speck(i), speck(i + vec2(1, 0)), f.x), mix(speck(i + vec2(0, 1)), speck(i + 1.0), f.x), f.y);
  }`;

function make(name: string, options: ConstructorParameters<typeof MeshStandardMaterial>[0], surface: Surface = 'plain'): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ name, vertexColors: true, ...options });
  material.onBeforeCompile = (shader) => {
    widenThinBars(shader);
    if (surface === 'plain') return;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPlace;\nvarying vec3 vFacing;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPlace = position;\nvFacing = normal;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${HELPERS}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n{${SURFACES[surface]}\n}`);
  };
  material.customProgramCacheKey = () => `flyer-helix ${surface}`;
  return material;
}

export type Finish = 'steel' | 'wire' | 'paint' | 'stone' | 'glazing' | 'glass';

export function createMaterials(): Record<Finish, Material> {
  /** Brushed stainless steel. */
  const steel = make('flyer-helix steel', { metalness: 0.8, roughness: 0.3 });
  return {
    steel,
    /** Steel too thin to cast a shadow, which would break up into dots. */
    wire: steel,
    /** Painted steel, stone and concrete. */
    paint: make('flyer-helix paint', { roughness: 0.72, side: DoubleSide, shadowSide: BackSide }),
    /** The bridge's deck. */
    stone: make('flyer-helix stone', { roughness: 0.8, side: DoubleSide, shadowSide: BackSide }, 'stone'),
    /** Windows that nobody sees through. */
    glazing: make('flyer-helix glazing', { metalness: 0.35, roughness: 0.08, side: DoubleSide, shadowSide: BackSide }),
    /** Glass and mesh to look through. */
    glass: make('flyer-helix glass', { roughness: 0.1, transparent: true, depthWrite: false, side: DoubleSide, forceSinglePass: true }, 'mesh'),
  };
}

/** Canvas pictures laid flat on a surface. */
export function decal(width: number, height: number, draw: (c: CanvasRenderingContext2D) => void): MeshStandardMaterial {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d')!);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return new MeshStandardMaterial({
    name: 'flyer-helix decal', map, roughness: 0.8, transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
}
