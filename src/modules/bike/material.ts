import {
  BackSide, Mesh, MeshStandardMaterial, PMREMGenerator, Scene, ShaderMaterial, SphereGeometry,
  type Texture, Vector3, type WebGLRenderer,
} from 'three';
import { PATTERNS, type Pattern } from './patterns.ts';
import { restPose } from './rig.ts';

const is = (pattern: Pattern) => `vPattern > ${(PATTERNS.indexOf(pattern) - 0.5).toFixed(1)} && vPattern < ${(PATTERNS.indexOf(pattern) + 0.5).toFixed(1)}`;

/** The right forearm as it was sculpted, for what runs along it. The left is its mirror image. */
const FOREARM = (() => {
  const { elbow, wrist } = restPose(1);
  const along = wrist.clone().sub(elbow);
  const length = along.length();
  along.divideScalar(length);
  const top = new Vector3(0, 1, 0).addScaledVector(along, -along.y).normalize();
  return { elbow, along, length, top, side: new Vector3().crossVectors(along, top) };
})();
const vec3 = ({ x, y, z }: Vector3) => `vec3(${[x, y, z].map((v) => v.toFixed(5)).join(', ')})`;

const VERTEX_DECLARE = `
attribute vec4 tint;
attribute vec4 finish;
varying vec4 vTint;
varying vec2 vFinish;
flat varying float vPattern;
varying vec3 vRest;
varying vec3 vRestNormal;`;
const VERTEX_SET = `
vTint = tint;
vFinish = finish.xy;
vPattern = finish.z * 255.0;
vRest = position;
vRestNormal = normal;`;

const FRAGMENT_DECLARE = `
uniform float brakeGlow;
varying vec4 vTint;
varying vec2 vFinish;
flat varying float vPattern;
varying vec3 vRest;
varying vec3 vRestNormal;

float bikeHash(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.x + p.y) * p.z);
}
float bikeNoise(vec3 p) {
  // Turned, so that its grid never lines up with a limb or a tube.
  p = mat3(0.36, 0.48, -0.8, -0.8, 0.6, 0.0, 0.48, 0.64, 0.6) * p;
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(bikeHash(i), bikeHash(i + vec3(1, 0, 0)), f.x), mix(bikeHash(i + vec3(0, 1, 0)), bikeHash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(bikeHash(i + vec3(0, 0, 1)), bikeHash(i + vec3(1, 0, 1)), f.x), mix(bikeHash(i + vec3(0, 1, 1)), bikeHash(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}
/** The two axes that lie flattest on the surface, so weaves don't stretch. */
vec2 bikeFlat(vec3 at) {
  vec3 n = abs(vRestNormal);
  if (n.y > n.x && n.y > n.z) return at.xz;
  return n.x > n.z ? at.zy : at.xy;
}
/** Along the forearm from the elbow, and round it from the top, in metres. The last is 0 anywhere else on the rider. */
vec3 bikeForearm(vec3 at) {
  vec3 p = vec3(abs(at.x), at.yz) - ${vec3(FOREARM.elbow)};
  float along = dot(p, ${vec3(FOREARM.along)});
  vec2 across = vec2(dot(p, ${vec3(FOREARM.side)}), dot(p, ${vec3(FOREARM.top)}));
  float inside = step(length(across), 0.075) * smoothstep(-0.06, 0.0, along) * step(along, ${(FOREARM.length + 0.02).toFixed(3)});
  return vec3(along, atan(across.x, across.y) * 0.034, inside);
}
/** Veins under the skin: two that wander down towards the wrist. 0 to 1. */
float bikeVeins(vec3 arm) {
  float wave = 0.006 * sin(arm.x * 31.0) + 0.0025 * sin(arm.x * 83.0 + 1.3);
  float first = abs(arm.y - 0.014 - wave);
  float second = abs(arm.y + 0.012 - wave * 0.8 + 0.05 * (arm.x - 0.16));
  float near = min(first, second);
  return arm.z * smoothstep(0.0042, 0.0, near) * smoothstep(0.02, 0.08, arm.x) * smoothstep(0.23, 0.17, arm.x);
}
/** Height of the weave or grain at a point, in metres. */
float bikeRelief(vec3 at) {
  if (${is('crochet')}) {
    // Chains of cotton loops, each row offset from the last, with holes between.
    vec2 p = bikeFlat(at) / vec2(0.0046, 0.0040);
    p.x += 0.5 * mod(floor(p.y), 2.0);
    vec2 c = fract(p) - 0.5;
    float bend = c.x * c.x * 1.6;
    float ring = abs(length(vec2(c.x, (c.y - bend + 0.18) * 1.15)) - 0.34);
    float twist = 0.5 + 0.5 * sin((c.x + c.y * 1.7) * 38.0);
    return 0.0010 * smoothstep(0.2, 0.02, ring) * (0.86 + 0.14 * twist);
  }
  if (${is('leather')}) return 0.00028 * bikeNoise(at * 800.0) + 0.00012 * bikeNoise(at * 2100.0);
  if (${is('skin')}) return 0.00012 * bikeNoise(at * 1300.0) + 0.0002 * bikeNoise(at * 260.0);
  if (${is('cloth')}) {
    vec2 p = bikeFlat(at) * 3927.0;
    return 0.00010 * (sin(p.x) + sin(p.y));
  }
  if (${is('rubber')}) return 0.00014 * bikeNoise(at * 1700.0);
  if (${is('brushed')}) return 0.00002 * bikeNoise(at * vec3(250.0, 6000.0, 6000.0));
  return 0.0;
}
/** Fades each texture out before it gets fine enough to shimmer. */
float bikeDetail(float footprint) {
  if (${is('crochet')}) return smoothstep(0.0026, 0.0009, footprint);
  if (${is('skin')} || ${is('leather')}) return smoothstep(0.0016, 0.0005, footprint);
  return smoothstep(0.0010, 0.0003, footprint);
}`;

const GLOW = `
if (${is('headlamp')}) totalEmissiveRadiance += vec3(1.0, 0.86, 0.62) * 0.9;
#ifdef FOG_EXP2
if (${is('headlamp')}) totalEmissiveRadiance += vec3(1.0, 0.86, 0.62) * 1.6;
if (${is('tail-lamp')}) totalEmissiveRadiance += vec3(0.6, 0.02, 0.01);
#endif
if (${is('tail-lamp')}) totalEmissiveRadiance += vec3(1.0, 0.03, 0.02) * brakeGlow;`;

const COLOUR = `
diffuseColor.rgb *= pow(vTint.rgb, vec3(2.2));
vec3 bikeDx = dFdx(vRest);
vec3 bikeDy = dFdy(vRest);
float bikeFine = bikeDetail(max(length(bikeDx), length(bikeDy)));
float bikeHeight = bikeRelief(vRest);
if (${is('crochet')}) diffuseColor.rgb *= mix(vec3(0.82, 0.79, 0.75), mix(vec3(0.42, 0.31, 0.23), vec3(1.08), smoothstep(0.0, 0.0007, bikeHeight)), bikeFine);
float bikeVein = 0.0;
if (${is('skin')}) {
  vec3 arm = bikeForearm(vRest);
  // Blood shows through unevenly, in patches of a few centimetres and in smaller ones.
  float flush = 0.65 * bikeNoise(vRest * 38.0) + 0.35 * bikeNoise(vRest * 130.0);
  diffuseColor.rgb *= mix(vec3(0.92, 0.96, 0.97), vec3(1.06, 0.93, 0.89), flush);
  float freckle = smoothstep(0.8, 0.95, bikeNoise(vRest * 520.0));
  diffuseColor.rgb *= 1.0 - freckle * vec3(0.09, 0.12, 0.14);
  // Fine dark hairs that lie along the arm, thinner towards the wrist and none underneath.
  vec2 hair = vec2(arm.x * 120.0 + arm.y * 200.0, arm.y * 1400.0);
  float hairs = smoothstep(0.5, 0.95, bikeNoise(vec3(hair, 3.0))) * smoothstep(0.075, 0.03, abs(arm.y)) * smoothstep(0.25, 0.12, arm.x);
  diffuseColor.rgb *= 1.0 - 0.13 * arm.z * hairs * smoothstep(0.0022, 0.0009, max(length(bikeDx), length(bikeDy)));
  bikeVein = bikeVeins(arm);
  diffuseColor.rgb *= 1.0 - bikeVein * vec3(0.09, 0.045, 0.02);
}
#ifdef FOG_EXP2
// In the dark, skin under yellow lamps looks far less orange to the eye than the light really makes it.
if (${is('skin')}) diffuseColor.rgb = mix(diffuseColor.rgb, dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)) * vec3(1.06, 0.99, 0.95), 0.42);
#endif
if (${is('leather')}) diffuseColor.rgb *= 0.86 + 0.24 * bikeNoise(vRest * 70.0);
if (${is('cloth')}) diffuseColor.rgb *= 0.95 + 0.1 * bikeNoise(vRest * 60.0);`;

const NORMAL = `
if (bikeFine > 0.0 || bikeVein > 0.0) {
  vec3 dx = dFdx(vViewPosition);
  vec3 dy = dFdy(vViewPosition);
  // vViewPosition points at the viewer, so both are reversed and the signs cancel.
  vec3 r1 = cross(dy, normal);
  vec3 r2 = cross(normal, dx);
  float det = dot(dx, r1);
  float hx = (bikeRelief(vRest + bikeDx) - bikeHeight) * bikeFine;
  float hy = (bikeRelief(vRest + bikeDy) - bikeHeight) * bikeFine;
  if (bikeVein > 0.0) {
    hx += 0.0006 * (bikeVeins(bikeForearm(vRest + bikeDx)) - bikeVein);
    hy += 0.0006 * (bikeVeins(bikeForearm(vRest + bikeDy)) - bikeVein);
  }
  vec3 slope = sign(det) * (hx * r1 + hy * r2);
  normal = normalize(abs(det) * normal + slope);
}
if (${is('skin')}) {
  // The finest hairs catch the light at the edges, and thin skin glows red there rather than going dark.
  float edge = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.25 + vec3(0.05, 0.035, 0.03), edge * 0.6);
}`;

/** One material for the whole bike and rider: colour and finish come from the model. */
export function createBikeMaterial(brakeGlow: { value: number }): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ roughness: 1, metalness: 1 });
  material.name = 'bike';
  material.onBeforeCompile = (shader) => {
    shader.uniforms.brakeGlow = brakeGlow;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', () => `#include <common>${VERTEX_DECLARE}`)
      .replace('#include <begin_vertex>', () => `#include <begin_vertex>${VERTEX_SET}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', () => `#include <common>${FRAGMENT_DECLARE}`)
      .replace('#include <color_fragment>', () => COLOUR)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * vFinish.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalness * vFinish.y;')
      .replace('#include <normal_fragment_maps>', () => NORMAL)
      .replace('#include <emissivemap_fragment>', () => GLOW)
      .replace('#include <aomap_fragment>', `
        reflectedLight.indirectDiffuse *= vTint.a;
        reflectedLight.indirectSpecular *= vTint.a * vTint.a;
        // Sunlight can't reach the deepest folds either, whatever the shadow map says.
        reflectedLight.directDiffuse *= smoothstep(0.0, 0.45, vTint.a);
        reflectedLight.directSpecular *= smoothstep(0.0, 0.45, vTint.a);`);
  };
  return material;
}

/**
 * For the shape that only casts the shadow. In the picture itself every corner
 * lands on one point off screen, so it never covers a pixel. Merely hiding its
 * colour would fill the whole view, because the rider's camera is inside it.
 */
export const shadowOnly = (): ShaderMaterial => new ShaderMaterial({
  name: 'bike-shadow',
  vertexShader: 'void main() { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }',
  fragmentShader: 'void main() { discard; }',
  depthWrite: false,
});

/** A plain sky for metal and paint to reflect until the scene has one of its own. */
export function createFallbackSky(renderer: WebGLRenderer): Texture {
  const scene = new Scene();
  const sky = new Mesh(
    new SphereGeometry(10, 24, 16),
    new ShaderMaterial({
      side: BackSide,
      vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 d;
        void main() {
          float up = normalize(d).y;
          vec3 above = mix(vec3(0.85, 0.92, 0.95), vec3(0.2, 0.42, 0.75), smoothstep(0.0, 0.8, up));
          gl_FragColor = vec4(mix(vec3(0.12, 0.12, 0.11), above, smoothstep(-0.03, 0.03, up)) * 0.8, 1.0);
        }`,
    }),
  );
  scene.add(sky);
  const generator = new PMREMGenerator(renderer);
  const { texture } = generator.fromScene(scene, 0, 0.1, 20);
  generator.dispose();
  sky.geometry.dispose();
  sky.material.dispose();
  return texture;
}
