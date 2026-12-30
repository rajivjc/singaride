import {
  Box3, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Matrix4, MeshLambertMaterial, PerspectiveCamera, Plane,
  ShaderChunk, Vector2, Vector3, Vector4, WebGLRenderTarget, type Material, type Mesh, type Object3D, type Scene, type Texture, type WebGLRenderer,
} from 'three';
import { GROUND, JOINED } from '../world/joinground.ts';
import { regionOf } from './region.ts';
import { Visible } from './visible.ts';
import { createPace } from './pace.ts';
import { NO_FAR_SHADOW } from '../world/build.ts';

/** Height of the sea, the rivers and the Marina Reservoir in the ground tiles: WATER_Y in tools/map/config.py. */
const SEA_LEVEL = 0.8;
/** Quays and bridges further off than this are left out of reflections. */
const NEAR_GROUND = 260;
const TILE = 256;
/** Ripples show things from a little to the side of a spot, and from further above the water. Parts of the picture. */
const REACH = { side: 0.05, above: 0.16, below: 0.03 };
/** Pixels along the edge of the drawn part that aren't used, because blurring mixes in what lies outside. */
const EDGE = 10;

/** Meshes on this layer show in the water and nowhere else: simple stand-ins for detailed models. */
export const MIRROR_ONLY = 7;
/** Tall things show in the water wherever they are. */
const REFLECTED = /^(massing|buildings|river|promenade)\//;
/** Ground that faces up, and the low sides of kerbs. The mirrored eye looks from below, where the first don't show at all. */
const FLAT = new Set<string>([...GROUND, JOINED, 'kerb']);
const SKY = /^(sky$|sun-\d$|halos )/;

export interface Water {
  material: MeshLambertMaterial;
  /**
   * Draws the part of the mirrored view that shows in water, if any was in sight a moment ago.
   * `everything` draws it regardless, distant ground included.
   */
  reflect(renderer: WebGLRenderer, scene: Scene, camera: PerspectiveCamera, dt: number, everything: boolean): void;
  /** The size of the mirrored picture compared with the screen. Ripples hide it. */
  scale: number;
  /** Whether lamps draw long streaks across the water in the evening. */
  streaks: boolean;
  /** Has the browser start on the shaders for whichever of these are mirrored. */
  prepare(renderer: WebGLRenderer, scene: Scene, objects: Object3D[], camera: PerspectiveCamera, only?: Object3D): void;
  /** Whether the water mirrors this child of the scene, at least when it is close enough. */
  mirrors(o: Object3D): boolean;
  /** A tiny picture of the same kind as the mirrored one. */
  readonly sample: WebGLRenderTarget;
}

export function createWater(waves: Texture): Water {
  const target = new WebGLRenderTarget(16, 16, {
    type: HalfFloatType, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter,
  });
  target.texture.name = 'reflection';
  const sample = new WebGLRenderTarget(4, 4, { type: HalfFloatType });
  const mirror = new PerspectiveCamera();
  mirror.layers.enable(NO_FAR_SHADOW);
  mirror.layers.enable(MIRROR_ONLY);
  const uniforms = {
    reflection: { value: target.texture },
    toReflection: { value: new Matrix4() },
    waves: { value: waves },
    streaks: { value: true },
    time: { value: 0 },
    /** The part of the reflection that is drawn. */
    drawn: { value: new Vector4(0, 0, 1, 1) },
  };

  const material = new MeshLambertMaterial({ name: 'water', color: '#586a5b' });
  const visible = new Visible();
  material.onBeforeRender = (renderer, _scene, _camera, _geometry, object) => {
    // The open sea only shows beyond the loaded ground, where haze hides what it mirrors. A few
    // pixels of it at the end of a street would otherwise have the whole reflection drawn.
    if (object.name !== 'sea') visible.ask(renderer, object);
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vAt;\nvarying vec3 vPlace;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vAt = position.xz;
        vPlace = (modelMatrix * vec4(position, 1.0)).xyz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec2 vAt;
        varying vec3 vPlace;
        uniform sampler2D reflection;
        uniform sampler2D waves;
        uniform bool streaks;
        uniform mat4 toReflection;
        uniform float time;
        uniform vec4 drawn;
        vec2 slope(vec2 uv) { return texture2D(waves, uv).rg * 2.0 - 1.0; }`)
      // Light spreads sideways under the surface, so a tower barely darkens the water in its shadow.
      .replace('#include <lights_fragment_begin>', () =>
        ShaderChunk.lights_fragment_begin.replace('*= sunlight', '*= mix( 1.0, sunlight, 0.2 )'))
      .replace('#include <opaque_fragment>', `
        {
          vec3 toEye = cameraPosition - vPlace;
          float away = length(toEye);
          toEye /= away;
          // Three sizes of ripple. Their sizes divide 256 m, so tiles join up.
          vec2 small = slope(vAt / 8.0 + time * vec2(0.021, 0.034));
          vec2 middle = slope(vAt.yx / 32.0 + time * vec2(-0.011, 0.007));
          vec2 large = slope(vAt / 128.0 + time * vec2(0.003, 0.0016));
          // Gusts leave smooth lanes and ruffled ones.
          float gust = smoothstep(0.35, 0.75, texture2D(waves, vAt / 256.0 + time * 0.0007).b);
          vec2 tilt = (small * 0.55 + middle * 0.6 + large * 0.3) * mix(0.06, 0.15, gust);
          vec3 up = normalize(vec3(-tilt.x, 1.0, -tilt.y));

          float facing = max(dot(up, toEye), 0.02);
          float mirrored = 0.02 + 0.98 * pow(1.0 - facing, 5.0);
          // Waves hide each other's far sides, so real water never becomes a perfect mirror.
          mirrored = min(mirrored, 0.72);

          vec4 spot = toReflection * vec4(vPlace, 1.0);
          vec2 uv = spot.xy / spot.w;
          vec2 sway = (viewMatrix * vec4(tilt.x, 0.0, tilt.y, 0.0)).xz;
          // Reflections stretch towards the viewer much more than sideways.
          uv += vec2(sway.x * 0.22, abs(sway.y) * -0.3 + sway.y * 0.25);
          float blur = 0.6 + 1.6 * gust;
          float smear = mix(0.006, 0.02, gust);
          vec3 seen = textureLod(reflection, clamp(uv, drawn.xy, drawn.zw), blur).rgb * 0.4;
          seen += textureLod(reflection, clamp(uv - vec2(0.0, smear), drawn.xy, drawn.zw), blur + 0.5).rgb * 0.35;
          seen += textureLod(reflection, clamp(uv - vec2(0.0, smear * 2.4), drawn.xy, drawn.zw), blur + 1.0).rgb * 0.25;
          seen = min(seen, vec3(6.0));

          vec3 streak = vec3(0.0);
          if (EVENING) {
            // They need a low angle. Looking down at the water close by, one sees plain reflections.
            if (streaks && toEye.y < 0.24) {
              // Bright lights draw long streaks towards the viewer, because some ripple always tilts the
              // right way. So look ahead along the water, from here almost to the horizon.
              vec4 end = toReflection * vec4(vPlace - vec3(toEye.x, 0.0, toEye.z) * 20000.0, 1.0);
              vec2 horizon = end.xy / end.w + vec2(sway.x * 0.3, 0.0);
              // Only what is brighter than the sky behind it counts as a light.
              vec3 open = clearSky(normalize(vec3(-toEye.x, 0.1, -toEye.z))) * mix(1.6, 0.75, eveningFacts.x);
              float ripple = small.x * 0.05 + middle.x * 0.06;
              for (int i = 1; i <= 5; i++) {
                float k = float(i) * 0.165 + ripple;
                vec3 far = textureLod(reflection, clamp(mix(uv, horizon, k), drawn.xy, drawn.zw), blur + 0.8).rgb;
                streak += min(max(far - open, 0.0), 1.5) * (1.0 - 0.13 * float(i));
              }
              // Broken up by the ripples, more so further from the light.
              streak *= 0.7 * smoothstep(-0.5, 0.7, small.y + middle.y * 0.8);
              streak *= 1.0 - smoothstep(0.06, 0.24, toEye.y);
            }
            seen *= 1.0 + 0.7 * smoothstep(0.03, 0.2, max(seen.r, max(seen.g, seen.b)));
          }
          outgoingLight = mix(outgoingLight, seen, mirrored);
          // A look choice: more of the lights than such water would really show.
          if (EVENING) outgoingLight += streak * (0.6 + mirrored);
        }
        #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => 'water';

  const size = new Vector2();
  const eye = new Vector3();
  const ahead = new Vector3();
  const turn = new Matrix4();
  const part = new Matrix4();
  const surface = new Plane();
  const clip = new Vector4();
  const corner = new Vector4();
  const hidden: Object3D[] = [];
  const box = new Box3();
  let level = SEA_LEVEL;
  /** The view for which the mirrored picture was last drawn. */
  const pace = createPace();

  /** How high the nearest water in sight lies. There is one mirrored picture, and garden ponds are higher than the sea. */
  function levelOf(surfaces: readonly Object3D[] | 'all', eye: Vector3): number {
    if (surfaces === 'all') return level;
    let [nearest, found] = [Infinity, level];
    for (const { geometry, matrixWorld } of surfaces as readonly Mesh[]) {
      if (!geometry.boundingBox) geometry.computeBoundingBox();
      box.copy(geometry.boundingBox!).applyMatrix4(matrixWorld);
      const away = box.distanceToPoint(eye);
      if (away < nearest) [nearest, found] = [away, box.max.y];
    }
    return found;
  }

  function aim(camera: PerspectiveCamera): void {
    camera.updateMatrixWorld();
    eye.setFromMatrixPosition(camera.matrixWorld);
    turn.extractRotation(camera.matrixWorld);
    ahead.set(0, 0, -1).applyMatrix4(turn);
    mirror.position.set(eye.x, 2 * level - eye.y, eye.z);
    mirror.up.set(0, 1, 0).applyMatrix4(turn);
    mirror.up.y *= -1;
    mirror.lookAt(eye.x + ahead.x, 2 * level - eye.y - ahead.y, eye.z + ahead.z);
    mirror.far = camera.far;
    mirror.updateMatrixWorld();
    mirror.projectionMatrix.copy(camera.projectionMatrix);

    uniforms.toReflection.value
      .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(mirror.projectionMatrix)
      .multiply(mirror.matrixWorldInverse);

    // Tilt the near plane to lie on the water, so nothing below it is drawn.
    // Method: Eric Lengyel, "Oblique View Frustum Depth Projection and Clipping".
    surface.set(new Vector3(0, 1, 0), -level).applyMatrix4(mirror.matrixWorldInverse);
    clip.set(surface.normal.x, surface.normal.y, surface.normal.z, surface.constant);
    const p = mirror.projectionMatrix.elements;
    corner.set((Math.sign(clip.x) + p[8]!) / p[0]!, (Math.sign(clip.y) + p[9]!) / p[5]!, -1, (1 + p[10]!) / p[14]!);
    clip.multiplyScalar(2 / clip.dot(corner));
    p[2] = clip.x;
    p[6] = clip.y;
    p[10] = clip.z + 1;
    p[14] = clip.w;
    mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert();
  }

  /** Has only part of the mirrored picture drawn: where the water in sight will look things up. */
  function crop(surfaces: readonly Object3D[] | 'all'): boolean {
    const { width, height } = target;
    let [left, bottom, right, top] = [0, 0, width, height];
    if (surfaces !== 'all') {
      const region = regionOf(surfaces as readonly Mesh[], uniforms.toReflection.value, eye);
      if (!region) return false;
      left = Math.max(0, Math.floor((region.left - REACH.side) * width) - EDGE);
      right = Math.min(width, Math.ceil((region.right + REACH.side) * width) + EDGE);
      bottom = Math.max(0, Math.floor((region.bottom - REACH.above) * height) - EDGE);
      top = Math.min(height, Math.ceil((region.top + REACH.below) * height) + EDGE);
    }
    const [across, up] = [right - left, top - bottom];
    if (across <= 2 * EDGE || up <= 2 * EDGE) return false;
    target.viewport.set(left, bottom, across, up);
    // At the edge of the whole picture there is nothing else to mix in.
    uniforms.drawn.value.set(
      left ? (left + EDGE) / width : 0.002, bottom ? (bottom + EDGE) / height : 0.002,
      right < width ? (right - EDGE) / width : 0.998, top < height ? (top - EDGE) / height : 0.998,
    );
    // The same picture, with this part of it filling the view.
    mirror.projectionMatrix.premultiply(part.set(
      width / across, 0, 0, (width - left - right) / across,
      0, height / up, 0, (height - bottom - top) / up,
      0, 0, 1, 0,
      0, 0, 0, 1,
    ));
    mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert();
    return true;
  }

  function keep(o: Object3D, everything: boolean): boolean {
    if (SKY.test(o.name) || REFLECTED.test(o.name)) return true;
    if (!o.name.startsWith('ground/')) return false;
    if (everything) return true;
    const { x, z } = o.position;
    const dx = Math.max(x - eye.x, 0, eye.x - x - TILE);
    const dz = Math.max(z - eye.z, 0, eye.z - z - TILE);
    return Math.hypot(dx, dz) < NEAR_GROUND;
  }

  return {
    material,
    scale: 0.5,
    sample,
    mirrors: (o) => keep(o, true),
    get streaks() {
      return uniforms.streaks.value;
    },
    set streaks(drawn) {
      uniforms.streaks.value = drawn;
    },
    prepare(renderer, scene, objects, camera, only) {
      aim(camera);
      // Shaders differ between a picture for the screen and one kept for later.
      renderer.setRenderTarget(target);
      for (const o of objects) if (keep(o, true)) renderer.compile(only ?? o, camera, scene);
      renderer.setRenderTarget(null);
    },
    reflect(renderer, scene, camera, dt, everything) {
      uniforms.time.value = (uniforms.time.value + dt) % 10000;
      const seen = visible.update(renderer, camera.position);
      const inSight = everything ? 'all' : seen;
      if (inSight === 'none') return pace.forget();
      renderer.getDrawingBufferSize(size).multiplyScalar(this.scale).floor().max(new Vector2(1, 1));
      if (target.width !== size.x || target.height !== size.y) {
        target.setSize(size.x, size.y);
        pace.forget();
      }
      level = levelOf(inSight, camera.position);
      if (pace.rests(camera, inSight, level, dt)) return;
      aim(camera);
      if (!crop(inSight)) return pace.forget();
      for (const o of scene.children) {
        if (!o.visible) continue;
        if (!keep(o, everything)) hidden.push(o);
        else if (o.name.startsWith('ground/')) hidden.push(...o.children.filter((c) => c.visible && FLAT.has(((c as Mesh).material as Material).name)));
      }
      for (const o of hidden) o.visible = false;
      const { autoUpdate } = renderer.shadowMap;
      renderer.shadowMap.autoUpdate = false;
      material.visible = false;
      renderer.setRenderTarget(target);
      renderer.render(scene, mirror);
      renderer.setRenderTarget(null);
      material.visible = true;
      renderer.shadowMap.autoUpdate = autoUpdate;
      for (const o of hidden) o.visible = true;
      hidden.length = 0;
    },
  };
}
