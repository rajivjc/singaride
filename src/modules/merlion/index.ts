import {
  AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, CircleGeometry, Group, Mesh, MeshLambertMaterial, NormalBlending,
  Points, PointsMaterial, Sphere, Vector3, type Material, type WebGLProgramParametersWithUniforms,
} from 'three';
import type { AppModule } from '../../core/module.ts';
import { parseTileId, tileOrigin } from '../../world/grid.ts';
import { MERLION } from './place.ts';
import { createCarvedMaterial } from './surface.ts';

/** Metres per second as the water leaves the mouth, forwards and up. */
const LAUNCH = { out: 7.1, up: 0.7 };
const GRAVITY = 9.81;
/** Seconds from the mouth down to the bay. */
const [MOUTH_OUT, MOUTH_UP] = MERLION.mouth;
const DROP = MERLION.y - MERLION.water + MOUTH_UP;
const FALL = (LAUNCH.up + Math.sqrt(LAUNCH.up ** 2 + 2 * GRAVITY * DROP)) / GRAVITY;
const LANDING = MOUTH_OUT + LAUNCH.out * FALL;
/** Too small to notice from further off. */
const SEEN_FROM = 700;

const time = { value: 0 };

const NOISE = `
  uniform float time;
  float jetHash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
  float jetNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(jetHash(i), jetHash(i + vec2(1, 0)), f.x), mix(jetHash(i + vec2(0, 1)), jetHash(i + vec2(1, 1)), f.x), f.y);
  }
`;
/** Where water that left the mouth `t` seconds ago is now: x forwards, y up. */
const PATH = `
  vec3 jetPath(float t) {
    return vec3(${MOUTH_OUT.toFixed(2)} + ${LAUNCH.out.toFixed(2)} * t, ${MOUTH_UP.toFixed(2)} + ${LAUNCH.up.toFixed(2)} * t - ${(GRAVITY / 2).toFixed(3)} * t * t, 0.0);
  }
`;

type Edit = (shader: WebGLProgramParametersWithUniforms) => void;
/** Moves with the clock, and keeps the app's light and haze. */
function moving<T extends Material>(material: T, name: string, edit: Edit): T {
  material.name = name;
  // Without this, three.js takes every one of these for the same shader.
  material.customProgramCacheKey = () => `merlion-${name}`;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.time = time;
    edit(shader);
  };
  return material;
}

/** A tube round the path. Its shape is worked out on the graphics card. */
function streamGeometry(rings: number, sides: number): BufferGeometry {
  const place = new Float32Array((rings + 1) * (sides + 1) * 3);
  const normal = new Float32Array(place.length);
  const index: number[] = [];
  let k = 0;
  for (let i = 0; i <= rings; i++) {
    for (let j = 0; j <= sides; j++, k += 3) {
      const a = (j / sides) * Math.PI * 2;
      // Seconds since the mouth, then the direction around the stream.
      place.set([(i / rings) * FALL, Math.cos(a), Math.sin(a)], k);
      normal.set([0, Math.cos(a), Math.sin(a)], k);
      if (i < rings && j < sides) {
        const c = i * (sides + 1) + j;
        index.push(c, c + sides + 2, c + 1, c, c + sides + 1, c + sides + 2);
      }
    }
  }
  const shape = new BufferGeometry();
  shape.setAttribute('position', new BufferAttribute(place, 3));
  shape.setAttribute('normal', new BufferAttribute(normal, 3));
  shape.setIndex(index);
  shape.boundingSphere = new Sphere(new Vector3(LANDING / 2, 1.6, 0), 9);
  return shape;
}

/** `core` is the solid water inside; without it, the torn sheet of spray around it. */
function stream(core: boolean): Mesh {
  const material = moving(new MeshLambertMaterial({ color: core ? '#eef4f4' : '#ffffff', transparent: true, depthWrite: false }), core ? 'jet' : 'spray', (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${NOISE}\n${PATH}\nvarying vec2 vJet;`)
      .replace('#include <begin_vertex>', `
        float age = position.x;
        float turn = atan(position.z, position.y);
        float worn = age / ${FALL.toFixed(3)};
        // Lumps keep the moment they left the mouth, so they fall with the water.
        float born = age - time;
        float lump = jetNoise(vec2(born * 9.0, turn * 1.3 + 7.0)) - 0.5;
        float wide = ${core ? 'mix(0.17, 0.32, worn) + lump * (0.07 + 0.22 * worn)' : 'mix(0.2, 0.64, worn) + lump * (0.1 + 0.55 * worn)'};
        vec2 speed = normalize(vec2(${LAUNCH.out.toFixed(2)}, ${LAUNCH.up.toFixed(2)} - ${GRAVITY} * age));
        vec3 transformed = jetPath(age) + vec3(-speed.y * position.y, speed.x * position.y, position.z) * wide;
        transformed.z += (jetNoise(vec2(born * 2.0, 3.0)) - 0.5) * 0.3 * worn;
        vJet = vec2(age, turn);`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${NOISE}\nvarying vec2 vJet;`)
      .replace('#include <map_fragment>', `
        float worn = vJet.x / ${FALL.toFixed(3)};
        float born = vJet.x - time;
        float strand = jetNoise(vec2(born * 7.0, abs(vJet.y) * 5.0)) * 0.6 + jetNoise(vec2(born * 26.0, abs(vJet.y) * 11.0)) * 0.4;
        diffuseColor.rgb *= 0.92 + 0.45 * strand;
        diffuseColor.a = ${core
          ? 'mix(1.0, 0.82, worn) * smoothstep(worn * 0.62 - 0.4, worn * 0.62 - 0.05, strand)'
          : '0.7 * smoothstep(0.34 + 0.12 * worn, 0.75, strand) * smoothstep(0.0, 0.1, worn)'};`);
  });
  const mesh = new Mesh(streamGeometry(48, 12), material);
  mesh.renderOrder = core ? 1 : 2;
  return mesh;
}

function softDot(): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 32;
  const c = canvas.getContext('2d')!;
  const fade = c.createRadialGradient(16, 16, 0, 16, 16, 16);
  fade.addColorStop(0, 'rgba(255,255,255,1)');
  fade.addColorStop(0.5, 'rgba(255,255,255,0.55)');
  fade.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = fade;
  c.fillRect(0, 0, 32, 32);
  return new CanvasTexture(canvas);
}

/** Every drop loops through its own short life; only the clock changes. */
function drops(count: number, size: number, opacity: number, dot: CanvasTexture, name: string, path: string, blend: Material['blending'] = NormalBlending): Points {
  const seeds = new Float32Array(count * 3);
  // Evenly spread but irregular, and the same on every visit.
  for (let i = 0; i < count; i++) seeds.set([(i * 0.754877) % 1, (i * 0.56984) % 1, (i * 0.819173) % 1], i * 3);
  const shape = new BufferGeometry();
  shape.setAttribute('position', new BufferAttribute(seeds, 3));
  shape.boundingSphere = new Sphere(new Vector3(LANDING / 2 + 2, 1.6, 0), 11);
  const material = moving(new PointsMaterial({ color: '#f4f8f8', size, map: dot, transparent: true, opacity, depthWrite: false, blending: blend }), name, (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nuniform float time;\n${PATH}\nvarying float vLife;`)
      .replace('#include <begin_vertex>', `vec3 seed = position;\nvec3 transformed;\n${path}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vLife;')
      .replace('#include <map_particle_fragment>', `#include <map_particle_fragment>
diffuseColor.a *= vLife;
#ifdef FOG_EXP2
  // Points take no light, so give them that of the floodlit statue.
  diffuseColor.rgb *= 0.34;
#endif`);
  });
  const points = new Points(shape, material);
  points.renderOrder = 3;
  return points;
}

const WATER = (MERLION.water + 0.05 - MERLION.y).toFixed(2);
const SPRAY = `
  float t = fract(seed.x + time / ${FALL.toFixed(3)}) * ${FALL.toFixed(3)};
  transformed = jetPath(t) + (seed.yzx - 0.5) * vec3(1.0, 1.1, 1.3) * (0.2 + 0.95 * t);
  transformed.y -= 0.25 * t * seed.y;
  vLife = smoothstep(0.1, 0.6, t) * (0.4 + 0.6 * seed.z);`;
const SPLASH = `
  float span = 0.55 + 0.5 * seed.y;
  float t = fract(seed.x * 7.0 + time / span) * span;
  float turn = seed.z * 6.2832 + floor(seed.x * 7.0 + time / span) * 2.4;
  float push = 0.5 + 1.9 * fract(seed.x * 13.0);
  transformed = vec3(${LANDING.toFixed(2)} + cos(turn) * (0.25 + push * t), ${WATER} + (4.905 * span) * t - 4.905 * t * t, sin(turn) * (0.25 + push * t));
  vLife = 1.0 - t / span;`;
const MIST = `
  float t = fract(seed.x + time * 0.22);
  float turn = seed.y * 6.2832;
  transformed = vec3(${LANDING.toFixed(2)} + cos(turn) * (0.4 + 2.2 * t) + t * 1.2, ${WATER} + 0.2 + 1.6 * t * seed.z, sin(turn) * (0.4 + 2.2 * t));
  vLife = sin(t * 3.1416);`;

/** White water spreading in rings from where the jet lands. */
function foam(): Mesh {
  const shape = new CircleGeometry(5.5, 40);
  shape.rotateX(-Math.PI / 2);
  const material = moving(new MeshLambertMaterial({ color: '#dbe4e2', transparent: true, depthWrite: false }), 'foam', (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vFoam;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFoam = position.xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${NOISE}\nvarying vec2 vFoam;`)
      .replace('#include <map_fragment>', `
        float away = length(vFoam);
        float turn = atan(vFoam.y, vFoam.x);
        float torn = jetNoise(vFoam * 2.6 - normalize(vFoam + 0.001) * time * 1.9) * 0.6 + jetNoise(vFoam * 7.0 - normalize(vFoam + 0.001) * time * 3.0 + 9.0) * 0.4;
        float ring = 0.5 + 0.5 * sin(away * 5.0 - time * 7.0 + jetNoise(vec2(turn * 2.0, time)) * 2.0);
        float middle = 1.0 - smoothstep(0.3, 1.7, away);
        float edge = 1.0 - smoothstep(1.2, 5.3, away);
        diffuseColor.a = clamp(middle * (0.55 + torn * 0.6) + edge * smoothstep(0.52, 0.85, torn * 0.75 + ring * 0.25) * 0.6, 0.0, 0.92);`);
  });
  const mesh = new Mesh(shape, material);
  mesh.position.set(LANDING, MERLION.water + 0.04 - MERLION.y, 0);
  return mesh;
}

const jet = new Group();

/** The water that pours from the Merlion's mouth, and the statue's surface. Its shape is in the building tiles. */
export default {
  id: 'merlion',
  order: 300,
  init({ scene, materials }) {
    materials.register('carved', createCarvedMaterial());
    const { tx, ty } = parseTileId(MERLION.tile);
    const origin = tileOrigin(tx, ty);
    jet.name = 'merlion-jet';
    jet.position.set(origin.x + MERLION.x, MERLION.y, origin.z + MERLION.z);
    jet.rotation.y = -MERLION.turn;
    const dot = softDot();
    jet.add(
      stream(true), stream(false), foam(),
      drops(700, 0.075, 0.75, dot, 'drops', SPRAY),
      drops(420, 0.09, 0.8, dot, 'splash', SPLASH),
      drops(26, 1.9, 0.09, dot, 'mist', MIST, AdditiveBlending),
    );
    scene.add(jet);
    jet.updateMatrixWorld(true);
  },
  update(dt, { rider }) {
    jet.visible = Math.hypot(rider.position.x - jet.position.x, rider.position.z - jet.position.z) < SEEN_FROM;
    // Starts again after an hour, before the numbers get too coarse for the shader.
    time.value = (time.value + dt) % 3600;
  },
} satisfies AppModule;
