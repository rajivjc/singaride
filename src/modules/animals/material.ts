import { Color, type DataTexture, DoubleSide, MeshDepthMaterial, MeshStandardMaterial, RGBADepthPacking, ShaderMaterial, Vector3 } from 'three';
import { CAT_EYE, TEXTURES, type P3, type Texture } from './rigs.ts';

const vec = (p: P3): string => `vec3(${p.map((v) => v.toFixed(5)).join(', ')})`;
const is = (t: Texture): string => `(vWhat.y == ${TEXTURES.indexOf(t)})`;

/** The coats a street cat can have. */
export const COATS = ['ginger', 'tabby', 'black', 'tuxedo', 'calico', 'grey and white', 'tortoiseshell', 'ginger and white'] as const;

/** Bones come from a table with a row for each animal, so one draw can hold a crowd in different poses. */
const BONES = /* glsl */ `
  uniform highp sampler2D bones;
  attribute vec4 skinIndex;
  attribute vec4 skinWeight;
  // Row in the table, coat, a number of its own, and how wet or dark it is.
  attribute vec4 who;
  mat3x4 boneAt(float i) {
    int x = int(i + 0.5) * 3;
    int y = int(who.x + 0.5);
    return mat3x4(texelFetch(bones, ivec2(x, y), 0), texelFetch(bones, ivec2(x + 1, y), 0), texelFetch(bones, ivec2(x + 2, y), 0));
  }
  mat3x4 skinAt() {
    mat3x4 m = boneAt(skinIndex.x) * skinWeight.x;
    if (skinWeight.y > 0.0) m += boneAt(skinIndex.y) * skinWeight.y;
    if (skinWeight.z > 0.0) m += boneAt(skinIndex.z) * skinWeight.z;
    if (skinWeight.w > 0.0) m += boneAt(skinIndex.w) * skinWeight.w;
    return m;
  }`;
const withBones = (shader: { vertexShader: string }): void => {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>\n${BONES}`)
    .replace('void main() {', 'void main() {\nmat3x4 skinned = skinAt();')
    .replace('#include <begin_vertex>', 'vec3 transformed = vec4(position, 1.0) * skinned;');
};

const SURFACE = /* glsl */ `
  varying vec4 vTint;
  varying vec3 vRest;
  varying vec3 vRestNormal;
  varying float vRough;
  // Kind of animal, texture, coat.
  flat varying ivec3 vWhat;
  flat varying vec2 vOwn;
  varying float vDyed;

  float hash(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.x + p.y) * p.z);
  }
  float noise(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }

  bool isCat() { return vWhat.x == 4; }
  /** Which way hairs lie: back along the body, and down the legs. Returns the point in hair widths, long axis last. */
  vec3 along(vec3 p) {
    float knee = isCat() ? 0.15 : 0.1;
    float leg = 1.0 - smoothstep(knee - 0.03, knee + 0.03, p.y);
    if (isCat() ? p.z > 0.19 : p.z > 0.27) leg = 0.0;
    vec3 body = vec3(p.x * 0.94 + p.y * 0.34, p.y * 0.94 - p.x * 0.34, p.z + p.y * 0.35);
    vec3 down = vec3(p.x, p.z, p.y);
    return mix(body, down, step(0.5, leg));
  }
  float strands(vec3 p) {
    vec3 q = along(p);
    float fine = isCat() ? 1500.0 : 1000.0;
    float n = noise(q * vec3(fine, fine, fine * 0.075));
    float clumps = noise(q * vec3(fine, fine, fine * 0.12) * 0.23 + 7.0);
    return n * 0.55 + clumps * 0.45;
  }

  // Rows of small feathers, each lying over the next. xy is the place within one, and z its own number.
  vec3 shingle(vec3 p, out float edge) {
    float size = vWhat.x == 0 ? 0.0048 : vWhat.x == 1 ? 0.0075 : 0.0145;
    vec3 n = abs(vRestNormal);
    float back = dot(p, vec3(0.0, -0.52, 0.854));
    float side = n.x > 0.6 ? dot(p, vec3(0.0, 0.854, 0.52)) : p.x;
    // Smaller on the head.
    vec2 q = vec2(side, back) / size;
    q += 0.35 * vec2(noise(p * 260.0), noise(p * 260.0 + 9.0));
    q.x += 0.5 * mod(floor(q.y), 2.0);
    vec2 cell = floor(q);
    vec2 f = fract(q) - vec2(0.5, 0.0);
    // Round tips.
    edge = f.y + 2.2 * f.x * f.x * 0.5;
    if (edge > 0.98) { cell.y += 1.0; edge -= 0.98; }
    return vec3(f, hash(vec3(cell, 3.0)));
  }

  // Metres that the surface stands out from the model.
  float relief(vec3 p) {
    if (${is('fur')}) return (isCat() ? 0.00035 : 0.0005) * strands(p);
    if (${is('down')} || ${is('sheen')}) {
      float edge;
      vec3 f = shingle(p, edge);
      float size = vWhat.x == 0 ? 0.00013 : vWhat.x == 1 ? 0.00018 : 0.0003;
      return size * (edge + 0.22 * sin((f.x * 9.0 + f.y * 4.0 * sign(f.x)) * 6.0));
    }
    if (${is('blade')}) return 0.00006 * sin(dot(p, vec3(0.7, 0.9, 1.3)) * 5200.0);
    return 0.0;
  }
  float finest() {
    return ${is('fur')} ? 0.0016 : ${is('blade')} ? 0.0009 : vWhat.x == 2 ? 0.0045 : 0.0022;
  }

  float bands(float v, float sharp) { return smoothstep(-sharp, sharp, sin(v)); }
  /** Cats' colours, worked out on the standing cat. The left and right sides are never quite the same. */
  vec3 coat(vec3 p) {
    int id = vWhat.z;
    float own = vOwn.x * 40.0;
    float ax = abs(p.x);
    vec3 w = p + 0.012 * (vec3(noise(p * 38.0 + own), noise(p * 38.0 + own + 5.0), noise(p * 38.0 + own + 11.0)) - 0.5);
    float head = 1.0 - smoothstep(-0.215, -0.2, p.z - (p.y - 0.28) * 0.5);
    float legs = 1.0 - smoothstep(0.12, 0.16, p.y);
    float tail = smoothstep(0.17, 0.19, p.z) * step(0.18, p.y);
    float belly = smoothstep(0.185, 0.15, p.y) * (1.0 - legs * smoothstep(0.02, 0.035, ax) * 0.8);
    // Mackerel stripes on the sides, rings on legs and tail, and the M on the forehead.
    float sides = bands(w.z * 175.0 + w.y * 46.0 + 1.5 * sin(w.y * 60.0 + own), 0.55) * smoothstep(0.15, 0.19, p.y);
    float spine = 1.0 - smoothstep(0.006, 0.016, ax + 0.004 * sin(p.z * 90.0));
    float rings = bands(w.y * 235.0, 0.5) * 0.85;
    float tailRings = bands(w.z * 165.0, 0.5);
    float brow = bands(ax * 620.0 + 0.8, 0.6) * smoothstep(0.312, 0.324, p.y) * (1.0 - smoothstep(-0.225, -0.2, p.z));
    float cheek = bands(w.y * 420.0 - w.z * 160.0, 0.5) * smoothstep(0.024, 0.033, ax) * (1.0 - smoothstep(0.302, 0.31, p.y));
    float stripes = mix(max(sides, spine * smoothstep(0.23, 0.24, p.y)), rings, legs);
    stripes = mix(stripes, tailRings, tail);
    stripes = mix(stripes, max(brow, cheek), head);
    float muzzle = head * smoothstep(-0.262, -0.274, p.z) * smoothstep(0.302, 0.294, p.y);
    float chin = head * smoothstep(0.284, 0.276, p.y);
    float blaze = head * smoothstep(-0.245, -0.262, p.z) * (1.0 - smoothstep(0.004, 0.01, ax - max(0.0, 0.312 - p.y) * 0.5));
    float bib = smoothstep(-0.1, -0.14, p.z) * smoothstep(0.262, 0.235, p.y) * (1.0 - smoothstep(0.026, 0.04, ax + 0.015 * noise(p * 60.0 + own))) * (1.0 - head);
    float socks = 1.0 - smoothstep(0.035, 0.05, p.y + 0.03 * noise(vec3(sign(p.x), step(0.0, p.z), own) * 7.0));
    float patches = noise(p * vec3(17.0, 15.0, 13.0) + own) + 0.35 * noise(p * 47.0 + own);

    vec3 WHITE = vec3(0.60, 0.575, 0.52);
    vec3 GINGER = mix(vec3(0.47, 0.225, 0.075), vec3(0.235, 0.085, 0.022), stripes * 0.85);
    vec3 TABBY = mix(vec3(0.225, 0.17, 0.112), vec3(0.028, 0.021, 0.016), stripes * 0.92);
    vec3 BLACK = vec3(0.0145, 0.0125, 0.011) * (1.0 + 0.5 * noise(p * 22.0));
    vec3 GREY = mix(vec3(0.15, 0.15, 0.152), vec3(0.055, 0.055, 0.058), stripes * 0.55);
    float white = 0.0;
    vec3 c;
    if (id == 0) { c = mix(GINGER, vec3(0.55, 0.36, 0.2), max(belly, max(muzzle, chin)) * 0.75); }
    else if (id == 1) { c = mix(TABBY, vec3(0.36, 0.3, 0.215), max(belly * 0.8, max(muzzle, chin) * 0.9)); }
    else if (id == 2) c = BLACK;
    else if (id == 3) { c = BLACK; white = max(max(bib, socks), max(max(muzzle, chin), belly * 0.9)); }
    else if (id == 4) { c = mix(GINGER, BLACK, smoothstep(0.62, 0.66, noise(p * 19.0 + own + 20.0) + 0.1)); white = max(smoothstep(0.7, 0.64, patches), max(max(belly, legs), max(muzzle, blaze))); }
    else if (id == 5) { c = GREY; white = max(max(bib, legs * 0.95), max(max(muzzle, blaze), belly)); }
    else if (id == 6) c = mix(BLACK, GINGER * 0.8, smoothstep(0.52, 0.66, patches + 0.25 * noise(p * 130.0) - 0.12));
    else { c = GINGER; white = max(max(bib, socks), max(max(muzzle, blaze), belly)); }
    return mix(c, WHITE, smoothstep(0.35, 0.65, white + 0.12 * (noise(p * 210.0) - 0.5)));
  }
`;

const COLOUR = /* glsl */ `
  diffuseColor.rgb = pow(vTint.rgb, vec3(2.2));
  vec3 restDx = dFdx(vRest);
  vec3 restDy = dFdy(vRest);
  float closeUp = 1.0 - smoothstep(finest() * 0.3, finest(), max(length(restDx), length(restDy)));
  if (isCat() && vDyed > 0.5) diffuseColor.rgb = coat(vRest);
  if (isCat() && vRest.y > 0.28 && vRest.z < -0.24) {
    vec3 at = vec3(abs(vRest.x), vRest.yz) - ${vec(CAT_EYE.at)};
    vec3 gaze = normalize(${vec(CAT_EYE.gaze)});
    vec3 across = normalize(cross(gaze, vec3(0.0, 1.0, 0.0)));
    vec2 q = vec2(dot(at, across), dot(at, cross(across, gaze))) / ${CAT_EYE.radius.toFixed(5)};
    float r = length(q);
    if (${is('eye')}) {
      // Bright daylight leaves only a slit.
      float soft = fwidth(r) + 0.02;
      float slit = length(q / vec2(0.17, 0.74)) - 1.0;
      vec3 iris = mix(vec3(0.42, 0.36, 0.075), vec3(0.17, 0.24, 0.045), smoothstep(0.2, 0.85, r));
      iris *= 0.72 + 0.5 * noise(vec3(atan(q.y, q.x) * 16.0, r * 2.0, vOwn.x * 9.0));
      if (vOwn.x > 0.55) iris = iris.rgb * vec3(1.35, 0.85, 0.6);
      iris *= 1.0 - 0.8 * smoothstep(0.78, 0.92, r);
      diffuseColor.rgb = mix(vec3(0.003), iris, smoothstep(0.0, soft * 4.0, slit));
    } else {
      // Dark rims round the eyes, and a paler ring outside them.
      float lid = length((q - vec2(0.13, 0.02) - vec2(0.0, q.x * 0.22)) / vec2(1.03, 0.76));
      diffuseColor.rgb = mix(diffuseColor.rgb * 1.25 + 0.012, diffuseColor.rgb, smoothstep(1.25, 1.75, lid));
      diffuseColor.rgb = mix(vec3(0.012, 0.009, 0.008), diffuseColor.rgb, smoothstep(1.05, 1.2, lid));
    }
  }
  if (${is('fur')}) {
    float s = strands(vRest);
    diffuseColor.rgb *= mix(1.0, 0.62 + 0.76 * s, closeUp);
    // Wet fur is darker.
    if (!isCat()) diffuseColor.rgb *= mix(1.0, 0.5, vOwn.y);
  }
  if (${is('down')} || ${is('sheen')} || ${is('blade')}) {
    if (vWhat.x == 1) {
      // Pigeons run from pale to nearly black, and some have white patches.
      vec3 dye = vWhat.z == 1 ? vec3(0.42, 0.42, 0.44) : vWhat.z == 2 ? vec3(1.0, 0.72, 0.56) : vec3(1.0);
      diffuseColor.rgb *= dye;
      if (vWhat.z == 3 && noise(vRest * 24.0 + vOwn.x * 30.0) > 0.52) diffuseColor.rgb = vec3(0.6, 0.58, 0.54);
    }
    if (!${is('blade')}) {
      float edge;
      vec3 f = shingle(vRest, edge);
      float line = smoothstep(0.0, 0.2, edge) * (1.0 - 0.6 * smoothstep(0.86, 0.97, edge));
      float strength = vWhat.x == 2 ? 0.08 : 0.17;
      diffuseColor.rgb *= mix(1.0, (1.0 - strength + strength * line) * (0.93 + 0.14 * f.z), closeUp);
    }
  }`;

const NORMAL = /* glsl */ `
  if (closeUp > 0.0) {
    vec3 dx = dFdx(vViewPosition);
    vec3 dy = dFdy(vViewPosition);
    vec3 r1 = cross(dy, normal);
    vec3 r2 = cross(normal, dx);
    float det = dot(dx, r1);
    float h = relief(vRest);
    vec2 rise = vec2(relief(vRest + restDx) - h, relief(vRest + restDy) - h) * closeUp;
    // Steep steps between feathers would flash.
    rise = clamp(rise, vec2(-0.0006), vec2(0.0006));
    normal = normalize(abs(det) * normal + sign(det) * (rise.x * r1 + rise.y * r2));
  }
  float facing = saturate(dot(normal, normalize(vViewPosition)));
  if (${is('fur')} || ${is('down')}) {
    // Loose hairs and barbs catch the light round the edges.
    float rim = pow(1.0 - facing, 3.0);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.5 + 0.025, rim * 0.7);
  }
  if (${is('sheen')}) {
    // Green or purple, depending on where you look from.
    float t = facing + 0.35 * sin(vRest.y * 60.0) + 0.12 * noise(vRest * 300.0);
    vec3 shine = mix(vec3(0.1, 0.05, 0.125), vec3(0.04, 0.115, 0.085), smoothstep(0.5, 1.0, t));
    diffuseColor.rgb = mix(diffuseColor.rgb, shine, 0.62 * smoothstep(0.212, 0.2, vRest.y) * smoothstep(0.138, 0.165, vRest.y));
  }`;

export function createAnimalMaterial(bones: DataTexture): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ name: 'animals', roughness: 1 });
  material.onBeforeCompile = (shader) => {
    withBones(shader);
    shader.uniforms.bones = { value: bones };
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', /* glsl */ `
        attribute vec4 tint;
        attribute vec4 finish;
        uniform int kind;
        varying vec4 vTint;
        varying vec3 vRest;
        varying vec3 vRestNormal;
        varying float vRough;
        flat varying ivec3 vWhat;
        flat varying vec2 vOwn;
        varying float vDyed;
        void main() {`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize(vec4(normal, 0.0) * skinned);')
      .replace('#include <color_vertex>', /* glsl */ `
        #include <color_vertex>
        vTint = tint;
        vRest = position;
        vRestNormal = normal;
        vRough = finish.x;
        vDyed = finish.y;
        // The kind of animal is the whole part of its number, and its own number the rest.
        vWhat = ivec3(int(who.z), int(finish.z * 255.0 + 0.5), int(who.y + 0.5));
        vOwn = vec2(fract(who.z), who.w);`)
      .replace('uniform int kind;', '');
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `${SURFACE}\nvoid main() {`)
      .replace('#include <color_fragment>', COLOUR)
      .replace('#include <normal_fragment_maps>', NORMAL)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = ${is('fur')} && !isCat() ? mix(vRough + 0.15, 0.36, vOwn.y) : vRough;`)
      .replace('#include <aomap_fragment>', /* glsl */ `
        reflectedLight.indirectDiffuse *= vTint.a;
        reflectedLight.indirectSpecular *= vTint.a * vTint.a;
        reflectedLight.directDiffuse *= smoothstep(0.0, 0.4, vTint.a);`);
  };
  return material;
}

export function createAnimalShadowMaterial(bones: DataTexture): MeshDepthMaterial {
  const material = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  material.onBeforeCompile = (shader) => {
    withBones(shader);
    shader.uniforms.bones = { value: bones };
  };
  return material;
}

/** A soft patch of shade under each animal, and rings on the water round a swimming one. */
export function createShadeMaterial(sun: Vector3): ShaderMaterial {
  const away = new Vector3(-sun.x, 0, -sun.z).divideScalar(Math.max(0.2, sun.y));
  return new ShaderMaterial({
    name: 'animal-shade',
    side: DoubleSide,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    uniforms: { away: { value: away }, shade: { value: new Color(0.035, 0.045, 0.07) }, foam: { value: new Color(0.62, 0.7, 0.72) } },
    vertexShader: /* glsl */ `
      uniform vec3 away;
      // Where, and which way it faces. Then half its length and width, how dark, and seconds of swimming.
      // Less than nothing means rings on the water, that many seconds old.
      attribute vec4 spot;
      attribute vec4 shape;
      varying vec2 vAt;
      varying vec3 vShape;
      void main() {
        float s = sin(spot.w);
        float c = cos(spot.w);
        bool swims = shape.w > 0.0;
        vec2 p = position.xy * 2.0;
        vAt = p;
        vShape = shape.zwx;
        vec2 q = swims ? vec2(p.x * 1.0, p.y * 1.7 + 1.35) : p * shape.yx * 1.25;
        vec3 at = spot.xyz + vec3(q.x * c + q.y * s, 0.012, -q.x * s + q.y * c);
        // Under the body, a little away from the sun.
        if (shape.w == 0.0) at += away * shape.y * 0.8;
        gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 shade;
      uniform vec3 foam;
      varying vec2 vAt;
      varying vec3 vShape;
      void main() {
        if (vShape.y > 0.0) {
          // A wake that opens behind the head and fades.
          float back = (vAt.y + 1.0) * 0.5;
          float open = 0.1 + 0.8 * back;
          float line = abs(abs(vAt.x) - open * 0.85);
          float ripple = 0.5 + 0.5 * sin((back * 26.0 - abs(vAt.x) * 9.0) - vShape.y * 9.0);
          float a = (1.0 - smoothstep(0.02, 0.09 + 0.1 * back, line)) * (0.35 + 0.65 * ripple);
          a += 0.3 * ripple * (1.0 - smoothstep(open * 0.5, open * 0.85, abs(vAt.x)));
          a *= (1.0 - back) * (1.0 - back) * smoothstep(0.0, 0.08, back) * vShape.x;
          if (a < 0.004) discard;
          gl_FragColor = vec4(foam, a);
        } else if (vShape.y < 0.0) {
          float age = -vShape.y;
          float r = length(vAt);
          float front = 1.0 - exp(-age * 1.6);
          float a = smoothstep(front - 0.35, front, r) * (1.0 - smoothstep(front, front + 0.04, r)) * (0.55 + 0.45 * sin(r * 34.0 - age * 9.0));
          a = max(a, 0.9 * (1.0 - smoothstep(0.0, 0.3, r)) * exp(-age * 3.0));
          a *= exp(-age * 1.3) * vShape.x * (1.0 - smoothstep(0.92, 1.0, r));
          if (a < 0.004) discard;
          gl_FragColor = vec4(foam, a);
        } else {
          float a = (1.0 - smoothstep(0.15, 1.0, length(vAt))) * vShape.x;
          if (a < 0.004) discard;
          gl_FragColor = vec4(shade, a);
        }
        #include <colorspace_fragment>
      }`,
  });
}
