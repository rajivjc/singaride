import {
  DataTexture, DoubleSide, FloatType, InstancedBufferAttribute, InstancedBufferGeometry, BufferAttribute, Mesh,
  MeshLambertMaterial, RGFormat, Vector2,
} from 'three';
import type { AppContext, AppModule } from '../../core/module.ts';
import { GRASS_COLOUR_GLSL } from '../../look/ground.ts';
import { groundNoise } from '../../look/noise.ts';
import { tileOrigin } from '../../world/grid.ts';

/** Side of the square of blades that moves along with the rider, in metres. A power of two. */
const FIELD = 32;
const TUFTS = 34000;
/** The field sits a little ahead of the rider, where the camera looks. */
const AHEAD = 7;
const HEIGHT = 0.115;

/** Four bent blades, each a single triangle. */
function tuft(): InstancedBufferGeometry {
  const position: number[] = [];
  for (let i = 0; i < 4; i++) {
    const angle = i * 1.9 + 0.4;
    const [s, c] = [Math.sin(angle), Math.cos(angle)];
    const reach = 0.05 + 0.02 * (i % 2);
    const foot = 0.012 * i;
    const wide = 0.011;
    const tall = 1 - 0.13 * i;
    position.push(c * foot - s * wide, 0, s * foot + c * wide);
    position.push(c * foot + s * wide, 0, s * foot - c * wide);
    position.push(c * (foot + reach), tall, s * (foot + reach));
  }
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(position.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));

  // Spread evenly without a visible pattern (the R2 low-discrepancy sequence).
  const place = new Float32Array(TUFTS * 4);
  for (let i = 0; i < TUFTS; i++) {
    place[i * 4] = ((0.5 + i * 0.7548776662466927) % 1) * FIELD;
    place[i * 4 + 1] = ((0.5 + i * 0.5698402909980532) % 1) * FIELD;
    place[i * 4 + 2] = ((i * 0.618034) % 1) * Math.PI * 2;
    place[i * 4 + 3] = 0.55 + 0.75 * ((i * 0.7320508) % 1);
  }
  geometry.setAttribute('place', new InstancedBufferAttribute(place, 4));
  geometry.instanceCount = TUFTS;
  return geometry;
}

function createGrass(app: AppContext) {
  // Ground height and "is it grass" for each metre around the rider. The texture
  // wraps, so moving a metre only means filling in one new row or column.
  const cells = new Float32Array(FIELD * FIELD * 2);
  const map = new DataTexture(cells, FIELD, FIELD, RGFormat, FloatType);
  const known = new Int32Array(FIELD * FIELD * 2).fill(0x7fffffff);

  const uniforms = {
    groundNoise: { value: groundNoise() },
    groundMap: { value: map },
    middle: { value: new Vector2() },
    time: { value: 0 },
  };
  const material = new MeshLambertMaterial({ name: 'grass-blades', side: DoubleSide });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 place;
        uniform sampler2D groundNoise;
        uniform sampler2D groundMap;
        uniform vec2 middle;
        uniform float time;
        varying vec3 vBlade;
        ${GRASS_COLOUR_GLSL}
        vec2 cell(ivec2 at) { return texelFetch(groundMap, at & ${FIELD - 1}, 0).rg; }
        // Blended by hand, because some phones can't filter float textures.
        vec2 groundUnder(vec2 at) {
          vec2 p = at - 0.5;
          ivec2 i = ivec2(floor(p));
          vec2 f = fract(p);
          return mix(mix(cell(i), cell(i + ivec2(1, 0)), f.x), mix(cell(i + ivec2(0, 1)), cell(i + ivec2(1, 1)), f.x), f.y);
        }`)
      .replace('#include <begin_vertex>', `
        // Each tuft stays put in the world until the field has moved past it.
        vec2 root = place.xy + floor((middle - place.xy) / ${FIELD}.0 + 0.5) * ${FIELD}.0;
        vec2 ground = groundUnder(root);
        float fade = 1.0 - smoothstep(0.62, 0.98, length(root - middle) / ${(FIELD / 2).toFixed(1)});
        float size = place.w * fade * smoothstep(0.7, 1.0, ground.g);
        float s = sin(place.z);
        float c = cos(place.z);
        vec3 blade = position;
        vec2 out2 = mat2(c, s, -s, c) * blade.xz;
        float tip = blade.y;
        float gust = sin(time * 1.7 + root.x * 0.35 + root.y * 0.22) + 0.5 * sin(time * 3.9 + root.x * 1.3);
        out2 += tip * gust * vec2(0.008, 0.005);
        vec3 transformed = vec3(root.x + out2.x * size, ground.r + tip * ${HEIGHT} * size - 0.004, root.y + out2.y * size);
        vBlade = grassColour(root) * mix(0.62, 1.55, tip) * (0.85 + 0.3 * fract(place.z * 7.0));
        #ifdef USE_ALPHAHASH
          vPosition = vec3(position);
        #endif`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vBlade;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = vBlade;')
      // Both sides of a blade are lit like the turf below it.
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;');
  };
  const mesh = new Mesh(tuft(), material);
  mesh.name = 'grass';
  mesh.frustumCulled = false;
  // The first so many tufts are spread as evenly as all of them.
  const thin = (): void => {
    mesh.geometry.instanceCount = TUFTS * app.quality.pick({ low: 0.3, medium: 0.6, high: 1 });
  };
  app.quality.onChange(thin);
  thin();
  mesh.receiveShadow = true;
  app.scene.add(mesh);

  const forget = (): void => {
    known.fill(0x7fffffff);
  };
  app.events.on('spawn', forget);
  // Round floors that lie on the grass, such as playgrounds: x, z and radius in world metres.
  const bare = new Map<string, number[]>();
  app.events.on('tile-loaded', (tile) => {
    if (tile.layer === 'ground') forget();
    const spots = (tile.data as { bare?: number[] } | undefined)?.bare;
    if (!spots?.length) return;
    const o = tileOrigin(tile.tx, tile.ty);
    bare.set(`${tile.tx}_${tile.ty}`, spots.map((v, i) => v + (i % 3 === 0 ? o.x : i % 3 === 1 ? o.z : 0)));
    forget();
  });
  const covered = (x: number, z: number): boolean => {
    for (const spots of bare.values()) for (let i = 0; i < spots.length; i += 3) if ((spots[i]! - x) ** 2 + (spots[i + 1]! - z) ** 2 < spots[i + 2]! ** 2) return true;
    return false;
  };

  return (dt: number): void => {
    const { position, heading } = app.rider;
    const mx = position.x + Math.sin(heading) * AHEAD;
    const mz = position.z - Math.cos(heading) * AHEAD;
    uniforms.middle.value.set(mx, mz);
    uniforms.time.value = (uniforms.time.value + dt) % 10000;

    const x0 = Math.floor(mx) - FIELD / 2;
    const z0 = Math.floor(mz) - FIELD / 2;
    let grassy = false;
    let changed = false;
    for (let z = z0; z < z0 + FIELD; z++) {
      const row = (((z % FIELD) + FIELD) % FIELD) * FIELD;
      for (let x = x0; x < x0 + FIELD; x++) {
        const i = (row + (((x % FIELD) + FIELD) % FIELD)) * 2;
        if (known[i] !== x || known[i + 1] !== z) {
          known[i] = x;
          known[i + 1] = z;
          // Texel centres are at half metres.
          const hit = app.world.groundAt(x + 0.5, z + 0.5, position.y + 2);
          cells[i] = hit?.height ?? position.y;
          cells[i + 1] = hit && !hit.deck && hit.surface.name === 'grass' && !covered(x + 0.5, z + 0.5) ? 1 : 0;
          changed = true;
        }
        if (cells[i + 1]) grassy = true;
      }
    }
    if (changed) map.needsUpdate = true;
    mesh.visible = grassy;
  };
}

let update: ((dt: number) => void) | null = null;

/** Short blades of grass close to the rider. Further away the ground texture is enough. */
export default {
  id: 'grass',
  order: 300,
  init(app) {
    update = createGrass(app);
  },
  update(dt) {
    update?.(dt);
  },
} satisfies AppModule;
