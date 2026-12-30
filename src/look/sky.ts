import { freePicture } from './free.ts';
import { littleMemory } from '../core/device.ts';
import {
  BackSide, ClampToEdgeWrapping, Color, HalfFloatType, LinearFilter, LinearSRGBColorSpace, Mesh, NoColorSpace, RedFormat, RepeatWrapping, Scene, ShaderMaterial, SphereGeometry,
  Texture, TextureLoader, Vector3, WebGLRenderTarget, type Camera, type WebGLRenderer,
} from 'three';
import { EVENING_GLSL, EVENING_SKY_GLSL, MOON_COLOUR, facts } from './evening.ts';

/**
 * Where the sun is over Singapore at 9 am on 21 June.
 * tools/sky/clouds.py lights the clouds from the same place.
 */
const SUN_AZIMUTH = (64.3 * Math.PI) / 180;
const SUN_ELEVATION = (26.4 * Math.PI) / 180;
/** Unit vector pointing at the sun, in world axes. */
export const SUN_DIRECTION = new Vector3(
  Math.sin(SUN_AZIMUTH) * Math.cos(SUN_ELEVATION),
  Math.sin(SUN_ELEVATION),
  -Math.cos(SUN_AZIMUTH) * Math.cos(SUN_ELEVATION),
);
export const SUN_COLOUR = new Color(1, 0.83, 0.62);
export const SUN_STRENGTH = 5.4;

/** Must match CURVE in tools/sky/clouds.py. */
const CLOUD_CURVE = 1.7;

type Rgb = readonly [number, number, number];
const ZENITH: Rgb = [0.035, 0.15, 0.5];
const HORIZON: Rgb = [0.37, 0.58, 0.82];
const GLOW: Rgb = [1, 0.88, 0.7];

const vec3 = (v: Rgb | Vector3): string =>
  `vec3(${(v instanceof Vector3 ? v.toArray() : v).map((n) => n.toFixed(5)).join(', ')})`;

/** Clear sky in a direction, in linear light. `clearSky` below is the same sum as `daySky` on the CPU. */
export const SKY_GLSL = /* glsl */ `
  #ifndef SKY_GLSL
  #define SKY_GLSL
  const vec3 SUN_DIRECTION = ${vec3(SUN_DIRECTION)};
  ${EVENING_GLSL}
  ${EVENING_SKY_GLSL}
  vec3 daySky(vec3 dir) {
    float up = max(dir.y, 0.0);
    float toSun = max(dot(dir, SUN_DIRECTION), 0.0);
    float low = exp(-up * 4.2);
    float halo = toSun * toSun;
    vec3 colour = mix(${vec3(ZENITH)}, ${vec3(HORIZON)}, low);
    return colour + ${vec3(GLOW)} * halo * (0.06 + 0.12 * low + 0.3 * pow(toSun, 14.0));
  }
  vec3 clearSky(vec3 dir) { return EVENING ? eveningSky(dir) : daySky(dir); }
  #endif
`;

export function clearSky(dir: Vector3): Rgb {
  const up = Math.max(dir.y, 0);
  const toSun = Math.max(dir.dot(SUN_DIRECTION), 0);
  const low = Math.exp(-up * 4.2);
  const glow = toSun * toSun * (0.06 + 0.12 * low + 0.3 * toSun ** 14);
  const at = (i: 0 | 1 | 2): number => ZENITH[i] + (HORIZON[i] - ZENITH[i]) * low + GLOW[i] * glow;
  return [at(0), at(1), at(2)];
}

function halved(picture: HTMLImageElement): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = picture.width / 2;
  canvas.height = picture.height / 2;
  const c = canvas.getContext('2d')!;
  c.imageSmoothingQuality = 'high';
  c.drawImage(picture, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/** The morning's clouds leave more blue between them. Both are made by tools/sky/clouds.py. */
const CLOUDS = { morning: 'look/clouds-morning.webp', evening: 'look/clouds.webp' };

function loadClouds(evening: boolean, onLoad: () => void, onError: () => void): Texture {
  const texture = new TextureLoader().load(evening ? CLOUDS.evening : CLOUDS.morning, () => {
    if (littleMemory()) texture.source.data = halved(texture.image) as unknown as HTMLImageElement;
    freePicture(texture);
    onLoad();
  }, undefined, () => {
    console.warn('The clouds could not be loaded. The sky will be clear.');
    onError();
  });
  texture.colorSpace = NoColorSpace;
  // The picture is grey, so one number a pixel is enough.
  texture.format = RedFormat;
  texture.wrapS = RepeatWrapping;
  texture.wrapT = ClampToEdgeWrapping;
  // It is always magnified, and mipmaps would draw a seam at due north.
  texture.generateMipmaps = false;
  texture.minFilter = LinearFilter;
  return texture;
}

/** Moon, stars and clouds lit from below by the city. Goes before the day's sum in the same shader. */
const EVENING_CLOUDS = /* glsl */ `
          float up = max(dir.y, 0.0);
          float dark = eveningFacts.x;
          vec3 open = colour;
          vec2 at = vec2(atan(dir.x, -dir.z) / PI2, pow(asin(up) / PI_HALF, ${(1 / CLOUD_CURVE).toFixed(5)}));
          float solid = panel(at, 2.0) * cloudsReady * smoothstep(0.005, 0.07, up);
          float lit = pow2(panel(at, 0.0));
          float shade = pow2(panel(at, 1.0));
          // Three times its real size, as it feels when it stands low over the bay.
          float toMoon = dot(dir, SUN_DIRECTION);
          // Rounding can take it past 1 or -1, and one bad pixel would spread through every reflection.
          float away = acos(clamp(toMoon, -1.0, 1.0));
          float disc = 1.0 - smoothstep(0.0125, 0.0137, away);
          vec2 face = vec2(dot(dir, normalize(cross(SUN_DIRECTION, vec3(0.0, 1.0, 0.0)))), dir.y - SUN_DIRECTION.y) / 0.0137;
          float seas = 0.5 + 0.25 * sin(face.x * 3.1 + 1.0 + 2.0 * sin(face.y * 2.3)) + 0.25 * sin(face.y * 4.1 - face.x * 1.7);
          vec3 moon = moonColour * (disc * mix(0.55, 1.7, dark) * mix(0.62, 1.0, seas) + mix(0.05, 0.09, dark) * exp(-away * 26.0) + 0.028 * exp(-away * 5.0));
          // The city's own light drowns all but the brightest stars.
          vec3 grid = dir * 170.0;
          vec3 cell = floor(grid);
          float pick = rand(cell.xy + cell.z * 7.13);
          vec3 off = fract(grid) - 0.5;
          float star = step(0.9965, pick) * (1.0 - smoothstep(0.04, 0.26, length(off))) * smoothstep(0.12, 0.5, up) * dark;
          colour += moon + vec3(0.8, 0.88, 1.0) * star * (0.1 + 0.5 * fract(pick * 9173.0));
          // The last light catches the undersides in the west. Later the streets do, everywhere.
          float west = max(dot(normalize(dir.xz + 1e-5), vec2(${Math.sin(5.1208).toFixed(4)}, ${(-Math.cos(5.1208)).toFixed(4)})), 0.0);
          float edge = 4.0 * solid * (1.0 - solid);
          vec3 fire = vec3(0.85, 0.27, 0.14) * west * west * exp(-up * 8.0) * (0.25 + 0.75 * max(edge, 1.0 - shade));
          vec3 below = mix(vec3(0.085, 0.078, 0.145) + vec3(0.12, 0.03, 0.045) * west * exp(-up * 2.0) + fire, open * (1.0 + 0.75 * solid * solid) + vec3(0.011, 0.007, 0.005) * solid, dark);
          vec3 cloud = below * mix(0.3 + shade * 1.1, 0.45 + shade * 0.9, dark) + moonColour * lit * mix(0.02, 0.03, dark) * (1.0 + 3.0 * exp(-away * 4.0));
          cloud = mix(colour, cloud, 0.3 + 0.7 * smoothstep(0.0, 0.2, up));
          colour = mix(colour, cloud, solid * 0.94);`;

export interface Sky {
  mesh: Mesh<SphereGeometry, ShaderMaterial>;
  /**
   * Has the browser start on the shaders of the evening's sky or the morning's, for a scene with that
   * time's haze. Resolves once its clouds are here, or won't come soon.
   */
  prepare(renderer: WebGLRenderer, camera: Camera, evening: boolean, scene: Scene): Promise<void>;
  /** Draws the evening's sky rather than the morning's. */
  setEvening(evening: boolean): void;
}

/** Seconds a change of time waits for its clouds on a bad connection. They can still come later. */
const CLOUD_WAIT = 6;

interface Painted {
  material: ShaderMaterial;
  clouds: Promise<void>;
}

/** The dome. `onChange` is called once the clouds of the evening or the morning have arrived, or failed to. */
export function createSky(radius: number, evening: boolean, onChange: (evening: boolean) => void): Sky {
  const create = (evening: boolean): Painted => {
    const ready = { value: 0 };
    let settle!: () => void;
    const arrived = new Promise<void>((resolve) => (settle = resolve));
    const settled = (): void => {
      onChange(evening);
      settle();
    };
    const clouds = loadClouds(evening, () => {
      ready.value = 1;
      settled();
    }, settled);
    const material = new ShaderMaterial({
      // They have too little in common to share a shader, and there is only one sky.
      defines: { EVENING: `${evening}` },
      name: 'sky',
      side: BackSide,
      depthWrite: false,
      uniforms: {
        clouds: { value: clouds },
        cloudsReady: ready,
        cloudSize: { value: 256 },
        eveningFacts: { value: facts },
        moonColour: { value: MOON_COLOUR },
        sunColour: { value: SUN_COLOUR.clone().multiplyScalar(SUN_STRENGTH / Math.PI) },
      },
      vertexShader: /* glsl */ `
        varying vec3 vDirection;
        void main() {
          vDirection = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          // As far away as anything can be, so only pixels nothing else covers are shaded.
          gl_Position.z = gl_Position.w * 0.999999;
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D clouds;
        uniform float cloudsReady;
        uniform vec3 sunColour;
        uniform vec3 moonColour;
        varying vec3 vDirection;
        #include <common>
        #include <dithering_pars_fragment>
        ${SKY_GLSL}
        float panel(vec2 at, float index) {
          // Stay half a texel inside, so panels don't bleed into each other.
          float v = clamp(at.y, 0.004, 0.996);
          // The picture is stretched to about twice its size on screen. Plain blending
          // would show its pixels as squares, so blend 4 by 4 of them in a smooth curve.
          vec2 size = vec2(textureSize(clouds, 0));
          vec2 pixel = vec2(at.x, (2.0 - index + v) / 3.0) * size - 0.5;
          vec2 f = fract(pixel);
          vec2 f2 = f * f;
          vec2 f3 = f2 * f;
          vec2 far = f3 / 6.0;
          vec2 middle = (1.0 + 3.0 * (f + f2 - f3)) / 6.0;
          vec2 upper = far + middle;
          vec2 a = (floor(pixel) - 0.5 + ((4.0 - 6.0 * f2 + 3.0 * f3) / 6.0) / (1.0 - upper)) / size;
          vec2 b = (floor(pixel) + 1.5 + far / upper) / size;
          return mix(
            mix(textureLod(clouds, a, 0.0).r, textureLod(clouds, vec2(b.x, a.y), 0.0).r, upper.x),
            mix(textureLod(clouds, vec2(a.x, b.y), 0.0).r, textureLod(clouds, b, 0.0).r, upper.x),
            upper.y);
        }
        void main() {
          vec3 dir = normalize(vDirection);
          vec3 colour = clearSky(dir);
          if (EVENING) {
          ${EVENING_CLOUDS}
          } else {
          float toSun = dot(dir, SUN_DIRECTION);
          float disc = smoothstep(0.99985, 0.99997, toSun) * 40.0 + pow(max(toSun, 0.0), 900.0) * 1.6;
          float up = max(dir.y, 0.0);
          vec2 at = vec2(atan(dir.x, -dir.z) / PI2, pow(asin(up) / PI_HALF, ${(1 / CLOUD_CURVE).toFixed(5)}));
          float solid = panel(at, 2.0) * cloudsReady;
          // The two light panels are stored as square roots.
          float lit = pow2(panel(at, 0.0));
          float shade = pow2(panel(at, 1.0));
          vec3 cloud = sunColour * lit * 1.45 + vec3(0.72, 0.8, 0.9) * shade;
          // Far clouds sink into the haze.
          float clear = smoothstep(0.0, 0.2, up);
          cloud = mix(colour, cloud, 0.25 + 0.75 * clear);
          solid *= smoothstep(0.005, 0.07, up);
          colour = mix(colour + sunColour * disc, cloud, solid);
          }
          gl_FragColor = vec4(colour, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <dithering_fragment>
        }`,
    });
    material.dithering = true;
    return { material, clouds: arrived };
  };
  let day: Painted | null = null;
  let night: Painted | null = null;
  // Each has a picture of its own to load, so neither is made before it is needed.
  const painted = (evening: boolean): Painted => (evening ? (night ??= create(true)) : (day ??= create(false)));
  const sky = new Mesh(new SphereGeometry(radius, 32, 16), painted(evening).material);
  sky.name = 'sky';
  sky.frustumCulled = false;
  // After everything solid, so hidden sky costs nothing.
  sky.renderOrder = 10;
  return {
    mesh: sky,
    prepare(renderer, camera, evening, scene) {
      const { material, clouds } = painted(evening);
      const other = new Mesh(sky.geometry, material);
      // three.js tells shaders apart by the scene's haze, even for a sky that has none.
      renderer.compile(other, camera, scene);
      // What water mirrors and what shiny things reflect are kept in another format, so they
      // have shaders of their own. The second is drawn in an empty scene.
      const target = new WebGLRenderTarget(1, 1, { type: HalfFloatType, colorSpace: LinearSRGBColorSpace });
      renderer.setRenderTarget(target);
      renderer.compile(other, camera, scene);
      renderer.compile(other, camera);
      renderer.setRenderTarget(null);
      target.dispose();
      return Promise.race([clouds, new Promise<void>((resolve) => setTimeout(resolve, CLOUD_WAIT * 1000))]);
    },
    setEvening(evening) {
      sky.material = painted(evening).material;
    },
  };
}
