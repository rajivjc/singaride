import {
  Color, MeshDepthMaterial, MeshStandardMaterial, RGBADepthPacking, ShaderMaterial, Vector3,
} from 'three';
import { BICYCLE, FIGURE, HEAD_DROP, PAINT, PATTERNS, PIECES } from './pieces.ts';
import { paintPrints } from './prints.ts';

const f = (v: number): string => v.toFixed(4);
const COVERS = (['cap', 'sunHat', 'helmet'] as const).reduce((bits, p) => bits | (1 << PIECES[p]), 0);
/** Heights on the face are given as in body.ts, where heads stand this much higher. */
const onFace = (y: number): string => f(y - HEAD_DROP);
const { knee, hip, shoulder, shoulderSide, elbow, neck } = FIGURE;

/**
 * Poses the model on the graphics card, so the processor only says where each
 * person is and how far through a stride. Joint angles are worked out once per
 * vertex from the person's `pose` (see pieces.ts). Positive bends forward.
 */
const PARS = /* glsl */ `
  // Position under the person, and which way they face.
  attribute vec4 place;
  // Height, girth, head size, and how far through a stride, in radians.
  attribute vec4 build;
  // Length of stride 0 to 1, lean of the back, turn and tilt of the head.
  attribute vec4 bearing;
  // Pieces shown, pose, skin, top.
  attribute uvec4 look;
  // Bottom, hair, shoes, accent.
  attribute uvec4 paint;
  attribute vec4 part;
  attribute vec3 tone;

  void pitch(inout vec3 p, inout vec3 n, vec2 at, float angle) {
    float c = cos(angle);
    float s = sin(angle);
    vec2 q = p.yz - at;
    p.yz = vec2(c * q.x - s * q.y, s * q.x + c * q.y) + at;
    n.yz = vec2(c * n.y - s * n.z, s * n.y + c * n.z);
  }
  void turn(inout vec3 p, inout vec3 n, vec2 at, float angle) {
    float c = cos(angle);
    float s = sin(angle);
    vec2 q = p.xz - at;
    p.xz = vec2(c * q.x + s * q.y, -s * q.x + c * q.y) + at;
    n.xz = vec2(c * n.x + s * n.z, -s * n.x + c * n.z);
  }
  void roll(inout vec3 p, inout vec3 n, vec2 at, float angle) {
    float c = cos(angle);
    float s = sin(angle);
    vec2 q = p.xy - at;
    p.xy = vec2(c * q.x - s * q.y, s * q.x + c * q.y) + at;
    n.xy = vec2(c * n.x - s * n.y, s * n.x + c * n.y);
  }

  // Hip and knee of one leg. side is -1 for left and 1 for right.
  vec2 legAngles(uint legs, float side, float phase, float stride, float own) {
    if (legs == 2u) return vec2(1.5 - side * 0.04, -1.5 + side * 0.1);
    if (legs == 3u) {
      // The foot follows the pedal.
      float a = phase + (side > 0.0 ? 0.0 : 3.14159265);
      float dy = ${f(BICYCLE.crankY + 0.085 - BICYCLE.hip)} + sin(a) * ${f(BICYCLE.crank)};
      float dz = ${f(BICYCLE.crankZ + 0.06)} - cos(a) * ${f(BICYCLE.crank)};
      float reach = min(length(vec2(dy, dz)), 0.812);
      const float THIGH = ${f(hip - knee)};
      const float SHIN = ${f(knee - 0.08)};
      float atHip = acos(clamp((THIGH * THIGH + reach * reach - SHIN * SHIN) / (2.0 * THIGH * reach), -1.0, 1.0));
      float atKnee = acos(clamp((THIGH * THIGH + SHIN * SHIN - reach * reach) / (2.0 * THIGH * SHIN), -1.0, 1.0));
      return vec2(atan(-dz, -dy) + atHip, atKnee - 3.14159265);
    }
    if (legs == 4u) return vec2(0.1 + 0.15 * sin(phase * 3.0 + (side > 0.0 ? 0.0 : 3.14159265)), -0.14 - 0.12 * sin(phase * 3.0 + 1.0));
    float a = phase + (side > 0.0 ? 0.0 : 3.14159265);
    float lift = max(0.0, cos(a + 0.45));
    if (legs == 1u) return vec2(0.16 + 0.66 * sin(a), -0.3 - 1.45 * lift * lift);
    // Someone standing rests on one leg, with the other knee loose.
    float rests = side * (own - 0.5) > 0.0 ? 1.0 : 0.0;
    vec2 stand = rests * vec2(0.1 + 0.12 * fract(own * 5.7), -0.2 - 0.2 * fract(own * 5.7));
    return mix(stand, vec2(0.44 * sin(a), -0.95 * lift * lift - 0.05), stride);
  }

  // Shoulder forward, shoulder outward, elbow, and forearm turned across the body.
  vec4 armAngles(uint kind, float side, float phase, float stride, float own) {
    float a = phase + (side > 0.0 ? 3.14159265 : 0.0);
    if (kind == 1u) return vec4(-0.1 + 0.6 * sin(a), 0.1, 1.65, 0.35);
    if (kind == 2u) return vec4(0.3, 0.06, 1.6, 0.55);
    if (kind == 3u) return vec4(0.18, 0.06, 1.72, 0.1);
    if (kind == 4u) return vec4(1.0, 0.1, 1.05, 0.45);
    if (kind == 5u) return vec4(1.3, 0.12, 0.2, 0.0);
    if (kind == 6u) return vec4(0.62 + 0.1 * sin(phase + side), 0.12, 1.15 + 0.25 * sin(phase * 0.7 + side), 0.45);
    if (kind == 7u) return vec4(0.35, 0.95 + 0.05 * sin(phase * 5.0), 2.3 + 0.2 * sin(phase * 5.0), -0.5);
    if (kind == 8u) return vec4(0.35, 0.16, 2.1, 0.75);
    if (kind == 9u) return vec4(0.32 + 0.14 * sin(phase * 1.3 + side), 0.14, 1.25 + 0.35 * sin(phase * 1.7 + side * 1.4), 0.3);
    if (kind == 10u) return vec4(-0.3, 0.17, 0.62, 0.35);
    if (kind == 11u) return vec4(-0.35, 0.72, 1.45, 1.25);
    if (kind == 12u) return vec4(0.16, 0.02, 0.72, 0.85);
    if (kind == 13u) return vec4(0.32 + 0.07 * side, 0.1, 1.72, 1.3);
    if (kind == 15u) {
      // From the table up to the mouth and back, with a rest between.
      float bite = smoothstep(0.35, 0.9, sin(phase + side));
      return mix(vec4(0.62, 0.1, 1.15, 0.45), vec4(0.76, 0.2, 2.02, 0.62), bite);
    }
    if (kind == 14u) {
      // Overhead, down through the water, and back over it with a bent elbow.
      float over = max(0.0, sin(a));
      return vec4(-a, 0.12 + 0.3 * over, 0.15 + 1.1 * over, 0.0);
    }
    // Everyone swings their arms in their own way, one a little more than the other.
    float swing = 0.24 + 0.2 * fract(own * 3.1 + side * 0.19);
    return vec4(0.02 + swing * sin(a) * stride, 0.015, 0.2 + 0.12 * fract(own * 9.1) + (0.12 + 0.2 * sin(a)) * stride, 0.3);
  }

  void posePerson(inout vec3 p, inout vec3 n) {
    uint legs = look.y & 15u;
    float phase = build.w;
    float stride = bearing.x;
    int joint = int(part.x + 0.5);
    float side = part.y;
    // A number of their own from 0 to 1.
    float own = fract(build.x * 91.7 + build.y * 53.3);

    if (joint >= 3) {
      // The bicycle stays level and only its wheels turn.
      if (joint == 4) pitch(p, n, vec2(${f(BICYCLE.wheel)}, ${f(BICYCLE.frontZ)}), -phase * 2.8);
      if (joint == 5) pitch(p, n, vec2(${f(BICYCLE.wheel)}, ${f(BICYCLE.rearZ)}), -phase * 2.8);
      if (joint == 6) pitch(p, n, vec2(${f(BICYCLE.crankY)}, ${f(BICYCLE.crankZ)}), -phase);
    } else {
      vec2 hipAt = vec2(${f(hip)}, 0.0);
      float girth = build.y;
      if (joint == 1) {
        // Hats press the hair flat.
        if (int(part.z + 0.5) == ${PAINT.hair} && (look.x & ${COVERS}u) != 0u) {
          vec3 crown = vec3(0.0, 1.558, 0.004);
          p = crown + (p - crown) * mix(1.0, 0.85, smoothstep(1.597, 1.63, p.y));
        }
        // No two faces are alike: wider or narrower, with a longer or a squarer jaw.
        float low = 1.0 - smoothstep(${onFace(1.52)}, ${onFace(1.6)}, p.y);
        p.x *= 1.0 + 0.07 * (own - 0.5) + 0.2 * (fract(own * 7.3) - 0.5) * low;
        p.y -= 0.012 * (fract(own * 13.7) - 0.4) * low;
        // Heads keep their own size.
        p = vec3(0.0, ${f(neck)}, 0.0) + (p - vec3(0.0, ${f(neck)}, 0.0)) * build.z;
        float free = smoothstep(${f(neck)}, ${f(neck + 0.05)}, position.y);
        pitch(p, n, vec2(${f(neck + 0.05)}, 0.01), bearing.w * free);
        turn(p, n, vec2(0.0), bearing.z * free);
      } else if (joint == 2) {
        vec4 arm = armAngles(side > 0.0 ? (look.y >> 8u) & 15u : (look.y >> 4u) & 15u, side, phase, stride, own);
        float bend = 1.0 - smoothstep(${f(elbow - 0.045)}, ${f(elbow + 0.045)}, p.y);
        pitch(p, n, vec2(${f(elbow)}, 0.0), arm.z * bend);
        // Turning the upper arm swings the forearm across the body.
        turn(p, n, vec2(side * 0.21, 0.0), side * arm.w * bend);
        // The top of the sleeve stays on the shoulder and the rest swings below it.
        float free = 1.0 - smoothstep(${f(shoulder - 0.075)}, ${f(shoulder + 0.035)}, position.y);
        pitch(p, n, vec2(${f(shoulder)}, 0.0), arm.x * free);
        roll(p, n, vec2(side * ${f(shoulderSide)}, ${f(shoulder)}), side * arm.y * free);
        p.x += side * (girth - 1.0) * 0.17;
      } else {
        // A swimming top is tight, with no loose hem.
        if (legs == 4u && int(part.z + 0.5) == ${PAINT.top}) p.xz *= 1.0 - 0.2 * (1.0 - smoothstep(0.92, 1.12, p.y));
        float slim = mix(1.0, girth, smoothstep(0.35, 0.8, p.y) * (1.0 - smoothstep(1.36, 1.46, p.y)));
        p.x *= mix(slim, 1.0, 0.25);
        p.z *= slim;
        vec2 right = legAngles(legs, 1.0, phase, stride, own);
        vec2 left = legAngles(legs, -1.0, phase, stride, own);
        vec2 leg = mix(left, right, side * 0.5 + 0.5);
        // Skirts and hems hang between the legs, and don't follow a lifted heel.
        // The legs inside a long skirt go with it, or they would come through.
        bool inside = (look.x & ${1 << PIECES.longSkirt}u) != 0u;
        if ((abs(side) < 0.99 || inside) && legs < 2u) leg = vec2(leg.x * 0.85, leg.y * 0.25);
        float bend = 1.0 - smoothstep(${f(knee - 0.06)}, ${f(knee + 0.06)}, p.y);
        float lift = 1.0 - smoothstep(${f(hip - 0.1)}, ${f(hip + 0.05)}, p.y);
        // Feet stay flatter than shins.
        float foot = 1.0 - smoothstep(0.05, 0.11, p.y);
        if (legs == 4u) pitch(p, n, vec2(0.08, 0.02), -1.1 * foot);
        pitch(p, n, vec2(0.08, 0.02), -(leg.x + leg.y) * (legs == 1u ? 0.35 : 0.6) * foot * (legs == 2u || legs == 4u ? 0.0 : 1.0));
        pitch(p, n, vec2(${f(knee)}, 0.0), leg.y * bend);
        pitch(p, n, hipAt, leg.x * lift);
      }
      // Everything above the hips leans together.
      float upper = joint == 0 ? smoothstep(${f(hip - 0.04)}, ${f(hip + 0.14)}, position.y) : 1.0;
      float sway = legs < 2u ? 0.045 * sin(phase) * stride * smoothstep(1.0, 1.35, position.y) : 0.0;
      turn(p, n, vec2(0.0), joint == 1 ? 0.0 : sway);
      pitch(p, n, hipAt, -bearing.y * upper);
      // Hips tip towards the resting leg, and the back straightens above them.
      if (legs == 0u) roll(p, n, vec2(0.0, 1.05), (own < 0.5 ? 1.0 : -1.0) * 0.035 * (1.0 - stride) * smoothstep(0.95, 1.2, position.y));

      if (legs == 0u) {
        float swing = 0.44 * sin(phase) * stride;
        p.y -= 0.82 * (1.0 - cos(swing));
        p.x += 0.016 * cos(phase) * stride;
      } else if (legs == 1u) {
        p.y += 0.05 * abs(cos(phase)) - 0.055;
      } else if (legs == 3u) {
        p.y += ${f(BICYCLE.hip - hip)};
      } else if (legs == 4u) {
        // Face down in the water, rolling a little with each stroke.
        turn(p, n, vec2(0.0), 0.3 * sin(phase) * (joint == 1 ? 0.3 : 1.0));
        pitch(p, n, hipAt, -1.46);
      }
    }
    p *= build.x;
    float c = cos(place.w);
    float s = sin(place.w);
    p = vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z) + place.xyz;
    n = vec3(c * n.x + s * n.z, n.y, -s * n.x + c * n.z);
  }
  vec3 unpackPaint(uint v) {
    vec3 c = vec3(float((v >> 16u) & 255u), float((v >> 8u) & 255u), float(v & 255u)) / 255.0;
    return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c));
  }
`;

const HIDE = /* glsl */ `
  if (((look.x >> uint(part.w + 0.5)) & 1u) == 0u) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  vec3 posed = position;
  vec3 posedNormal = normal;
  posePerson(posed, posedNormal);
`;

const withPose = (shader: { vertexShader: string }): void => {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>\n${PARS}`)
    .replace('void main() {', `void main() {\n${HIDE}`)
    .replace('#include <begin_vertex>', 'vec3 transformed = posed;');
};

const slotNames = `
  const uint SLOT_SKIN = ${PAINT.skin}u;
  const uint SLOT_TOP = ${PAINT.top}u;
  const uint SLOT_BOTTOM = ${PAINT.bottom}u;
  const uint SLOT_HAIR = ${PAINT.hair}u;`;
/** Height of each garment's hem on the standing model, and of its cuffs. */
const HEMS: readonly [keyof typeof PIECES, number, number][] = [
  ['tee', 0.87, 1.17], ['shirt', -1, 0.9], ['blouse', 0.875, 1.2], ['singlet', 0.875, -1], ['tunic', 0.545, 0.91],
  ['trousers', 0.055, -1], ['shorts', 0.45, -1], ['skirt', 0.455, -1], ['longSkirt', 0.085, -1], ['cropped', 0.27, -1],
];

/** Cloth, skin and hair seen from near by. Everything is worked out on the standing model, so it moves with the person. */
const SURFACE = /* glsl */ `
  varying vec3 vPaint;
  varying vec3 vAccent;
  varying vec3 vRest;
  varying float vShine;
  flat varying uvec4 vWhat;
  flat varying float vOwn;
  // 1 on a face that is painted here, 2 if it is shaved.
  flat varying float vFace;
  uniform sampler2D prints;
  ${slotNames}

  float bell(float v, float middle, float width) {
    float t = (v - middle) / width;
    return exp(-t * t);
  }
  float ridge(float v) {
    float s = 0.5 + 0.5 * sin(v);
    return s * s;
  }

  // Locks of uneven width that wander as they fall, from -1 to 1.
  float strands(vec3 p) {
    float a = atan(p.x, p.z - 0.01) + 0.06 * sin(p.y * 70.0) + 0.35 * p.y;
    return (0.6 * sin(a * 23.0) * sin(a * 13.0 + 1.0) + 0.5 * sin(a * 71.0 + p.y * 30.0) + 0.5 * sin(a * 127.0) * sin(a * 41.0 - p.y * 25.0)) * 0.55;
  }

  // Metres that the surface stands out from the model.
  float relief(vec3 p) {
    if (vWhat.x == SLOT_HAIR) return 0.0007 * strands(p);
    float round = atan(p.x, p.z);
    float wander = sin(p.x * 31.0 + p.y * 11.0 + vOwn) + sin(p.z * 37.0 - p.y * 17.0 + vOwn * 2.0);
    if (vWhat.z == 2u) {
      // Sleeves bunch at the elbow and pull at the armpit.
      float elbow = bell(p.y, 1.125, 0.07) * ridge(p.y * 125.0 + wander * 1.6 + p.z * 40.0);
      float armpit = bell(p.y, 1.31, 0.055) * ridge(p.y * 90.0 + p.x * 70.0 * sign(p.x) + wander);
      return 0.0042 * elbow + 0.0026 * armpit;
    }
    if (vWhat.x == SLOT_TOP) {
      float patchy = smoothstep(-0.5, 0.9, sin(round * 3.0 + p.y * 23.0 + vOwn) + 0.6 * sin(round * 7.0 - p.y * 31.0 + vOwn * 3.0));
      float waist = bell(p.y, 0.965, 0.075) * patchy * ridge(p.y * 74.0 + wander * 1.9 + sin(round * 3.0) * 2.6);
      float side = smoothstep(0.08, 0.16, abs(p.x)) * bell(p.y, 1.2, 0.13) * ridge(p.y * 62.0 - abs(p.x) * 55.0 + wander);
      float drape = ridge(round * 6.0 + p.y * 9.0 + wander * 0.5) * (1.0 - smoothstep(0.9, 1.25, p.y));
      return 0.0052 * waist + 0.0042 * side + 0.0034 * drape;
    }
    bool skirt = vWhat.y == ${PIECES.skirt}u || vWhat.y == ${PIECES.longSkirt}u;
    if (skirt) return 0.008 * ridge(round * 8.0 + wander * 0.35) * (1.0 - smoothstep(0.55, 0.97, p.y));
    float kneeFold = bell(p.y, 0.47, 0.075) * ridge(p.y * 100.0 + wander * 1.8);
    float crotch = bell(p.y, 0.84, 0.07) * ridge(p.y * 72.0 + abs(p.x) * 65.0 + wander);
    float ankle = vWhat.y == ${PIECES.trousers}u ? bell(p.y, 0.1, 0.055) * ridge(p.y * 120.0 + wander * 1.5) : 0.0;
    return 0.0028 * kneeFold + 0.0042 * crotch + 0.0048 * ankle;
  }

  float seam(float v, float at) {
    return 1.0 - smoothstep(0.0012, 0.0032, abs(v - at));
  }

  // How shiny this spot is, when it is not like the rest of its surface.
  float gloss = 0.0;

  // Eyes, brows and lips. x is across the face and y is up it, in metres.
  vec3 makeFace(vec3 colour, vec3 p) {
    float x = abs(p.x);
    float px = max(fwidth(p.y), 0.0004);
    float fine = sin(p.x * 1900.0 + p.y * 900.0) * 0.5 + 0.5;

    // Shade gathers beside the nose, under the brows and below the lower lip.
    float shade = 0.2 * bell(x, 0.021, 0.008) * bell(p.y, ${onFace(1.606)}, 0.010);
    shade += 0.17 * bell(x, 0.0315, 0.017) * bell(p.y, ${onFace(1.6125)}, 0.0045);
    shade += 0.10 * bell(x, 0.030, 0.014) * bell(p.y, ${onFace(1.5905)}, 0.0045);
    shade += 0.16 * bell(x, 0.0, 0.013) * bell(p.y, ${onFace(1.5275)}, 0.004);
    shade += 0.14 * bell(x, 0.0215, 0.0035) * bell(p.y, ${onFace(1.553)}, 0.009);
    shade += 0.55 * bell(x, 0.0072, 0.0034) * bell(p.y, ${onFace(1.5572)}, 0.0024);
    colour *= 1.0 - shade * vec3(0.85, 1.0, 1.05);

    // Hair colour comes in vAccent here.
    float along = clamp((x - 0.0125) / 0.036, 0.0, 1.0);
    float arch = ${onFace(1.6205)} + 0.0062 * sin(along * 2.3) - 0.0022 * along + (vOwn - 3.14) * 0.0005;
    float thick = mix(0.0036, 0.0011, along * along) * (0.8 + 0.07 * vOwn);
    float brow = (1.0 - smoothstep(thick * 0.45, thick + max(px, 0.0012), abs(p.y - arch))) * smoothstep(0.0095, 0.0155, x) * (1.0 - smoothstep(0.044, 0.05, x));
    colour = mix(colour, mix(vAccent, colour, 0.22), brow * (0.62 + 0.25 * fine));

    if (vFace > 1.5) {
      // A shaved beard.
      float jaw = (1.0 - smoothstep(${onFace(1.535)}, ${onFace(1.566)}, p.y + (x - 0.03) * -0.55)) * smoothstep(${onFace(1.455)}, ${onFace(1.49)}, p.y);
      colour *= 1.0 - jaw * vec3(0.17, 0.13, 0.1) * step(p.z, 0.0);
    }

    // Lips: a bow above and a fuller curve below.
    float m = x / 0.0225;
    if (m < 1.3 && p.z < -0.05) {
      float line = ${onFace(1.5402)} + 0.0012 * m * m;
      float top = line + 0.0062 * (1.0 - m * m) * (1.0 - 0.2 * bell(x, 0.0, 0.003));
      float low = line - 0.0078 * sqrt(max(0.0, 1.0 - m * m));
      float soft = px + 0.0011;
      float lips = smoothstep(low - soft, low + soft, p.y) * (1.0 - smoothstep(top - soft, top + soft, p.y)) * (1.0 - smoothstep(0.85, 1.05, m));
      colour *= mix(vec3(1.0), vec3(0.88, 0.66, 0.66), lips);
      gloss = max(gloss, lips * 0.45);
      colour *= 1.0 - 0.5 * (1.0 - smoothstep(0.0003, 0.0013 + px, abs(p.y - line))) * (1.0 - smoothstep(0.9, 1.15, m));
    }

    // Eyes: an almond, darker under the upper lid.
    vec2 e = vec2((x - 0.0315) / 0.0142, p.y - ${onFace(1.6018)} - (x - 0.0315) * 0.07);
    float open = 1.0 - e.x * e.x;
    if (abs(e.x) < 1.3 && p.z < -0.05) {
      float lid = 0.0046 * open;
      float under = -0.0037 * open;
      float soft = px * 0.7 + 0.0002;
      float eye = smoothstep(under - soft, under + soft, e.y) * (1.0 - smoothstep(lid - soft, lid + soft, e.y)) * step(0.0, open);
      vec2 at = vec2(p.x - sign(p.x) * 0.0312, e.y - 0.0004);
      float iris = 1.0 - smoothstep(0.0049 - soft, 0.0049 + soft, length(at));
      float pupil = 1.0 - smoothstep(0.0021 - soft, 0.0021 + soft, length(at));
      vec3 ball = mix(vec3(0.62, 0.56, 0.52), mix(vec3(0.075, 0.038, 0.02), vec3(0.008), pupil), iris);
      ball *= mix(0.5, 1.0, smoothstep(lid, lid - 0.0036, e.y)) * mix(1.0, 0.75, abs(e.x));
      colour = mix(colour, ball, eye);
      gloss = max(gloss, eye);
      float lash = (1.0 - smoothstep(0.0003, 0.0011 + px * 0.6, abs(e.y - lid - 0.0004))) * (1.0 - smoothstep(0.95, 1.12, abs(e.x)));
      colour *= 1.0 - 0.78 * lash;
      float crease = (1.0 - smoothstep(0.0002, 0.0013 + px * 0.6, abs(e.y - lid * 0.9 - 0.0036))) * (1.0 - smoothstep(0.75, 1.1, abs(e.x)));
      colour *= 1.0 - 0.24 * crease;
    }
    return colour;
  }

  vec3 dye(float closeUp) {
    vec3 colour = vPaint;
    vec3 p = vRest;
    if (vWhat.x == SLOT_SKIN) {
      if (vWhat.z == 1u) {
        // Blood shows in the cheeks, nose and ears, and eyes sit in a little shade.
        float cheek = bell(abs(p.x), 0.043, 0.02) * bell(p.y, 1.545, 0.02) * step(p.z, -0.03);
        float nose = bell(p.x, 0.0, 0.014) * bell(p.y, 1.54, 0.014) * step(p.z, -0.07);
        float ear = smoothstep(0.076, 0.083, abs(p.x));
        colour *= mix(vec3(1.0), vec3(1.03, 0.84, 0.8), clamp(cheek * 0.75 + nose * 0.55 + ear * 0.6, 0.0, 1.0));
        if (vFace > 0.5) colour = makeFace(colour, p);
        else colour *= 1.0 - 0.16 * bell(abs(p.x), 0.031, 0.017) * bell(p.y, 1.579, 0.012) * step(p.z, -0.05);
        // Under the jaw.
        colour *= mix(0.84, 1.0, smoothstep(1.445, 1.478, p.y));
      } else if (vWhat.z == 2u) {
        // Hands see more sun, and knuckles and fingertips are redder.
        colour *= mix(vec3(0.92, 0.83, 0.79), vec3(1.0), smoothstep(0.84, 0.99, p.y));
      }
      float mottle = sin(p.x * 83.0 + p.y * 47.0) * sin(p.y * 71.0 - p.z * 59.0);
      return colour * (1.0 + vec3(0.02, -0.012, -0.018) * mottle);
    }
    if (vWhat.x == SLOT_HAIR) {
      return colour * (1.0 + 0.24 * strands(p) * closeUp);
    }
    uint print = vWhat.w;
    if (print == ${PATTERNS.apron}u) {
      // An apron: a bib with straps, wider below the waist.
      float x = abs(p.x);
      float wide = p.y > 1.02 ? 0.105 : 0.155;
      bool bib = p.y > 0.6 && p.y < 1.27 && x < wide;
      bool strap = p.y >= 1.27 && abs(x - 0.085) < 0.012;
      bool belt = abs(p.y - 1.0) < 0.012;
      if (vWhat.z != 2u && ((p.z < 0.0 && (bib || strap)) || belt)) colour = vAccent * (belt ? 0.8 : 1.0);
    } else if (print >= 4u) {
      vec2 at = vec2(-p.x, 1.4 - p.y - 0.155) / 0.25;
      if (vWhat.z == 0u && p.z < 0.0 && abs(at.x) < 0.5 && abs(at.y) < 0.5) {
        uint n = print - 4u;
        vec2 cell = vec2(float(n % 4u), float(n / 4u));
        float ink = texture2D(prints, vec2((cell.x + 0.5 + at.x) / 4.0, 1.0 - (cell.y + 0.5 + at.y) / 2.0)).r;
        colour = mix(colour, vAccent, ink * 0.92);
      }
    } else if (print != 0u) {
      // Prints blur into one colour before they are too small to draw.
      float blur = clamp(length(fwidth(vRest)) * 45.0, 0.0, 1.0);
      float ink = 0.35;
      vec2 at = vec2(atan(p.x, p.z) * 0.16, p.y);
      if (print == 1u) ink = smoothstep(0.35, 0.65, abs(fract(at.y * 17.0) * 2.0 - 1.0));
      else if (print == 2u) {
        // Flowers in offset rows, with a dot between.
        vec2 cell = at * vec2(13.0, 13.0);
        cell.x += mod(floor(cell.y), 2.0) * 0.5;
        vec2 q = fract(cell) - 0.5;
        float petals = 0.27 + 0.1 * cos(atan(q.y, q.x) * 5.0);
        ink = 1.0 - smoothstep(petals - 0.05, petals + 0.05, length(q));
        ink *= smoothstep(0.05, 0.1, length(q));
      } else ink = 0.5 * step(0.5, fract(at.x * 18.0)) + 0.5 * step(0.5, fract(at.y * 18.0));
      colour = mix(colour, vAccent, mix(ink, 0.35, blur) * 0.8);
    }
    // The border of a tunic.
    if (closeUp > 0.0 && vWhat.y == ${PIECES.tunic}u && vWhat.z == 0u && p.y < 0.576) colour = mix(colour, vAccent, closeUp);
    if (closeUp > 0.0 && (vWhat.x == SLOT_TOP || vWhat.x == SLOT_BOTTOM)) {
      float hem = -1.0;
      ${HEMS.map(([piece, hem, cuff]) => `if (vWhat.y == ${PIECES[piece]}u) hem = vWhat.z == 2u ? ${f(cuff)} : ${f(hem)};`).join('\n      ')}
      float stitch = max(seam(p.y, hem + 0.022), seam(p.y, hem + 0.001) * 0.8);
      if (vWhat.y == ${PIECES.shirt}u && vWhat.z == 0u && p.z < 0.0) stitch = max(stitch, seam(p.x, 0.017));
      if (vWhat.x == SLOT_BOTTOM && vWhat.y == ${PIECES.trousers}u) stitch = max(stitch, seam(abs(p.x) + p.y * 0.35, 0.445) * step(0.84, p.y));
      // Cloth is a touch darker in its folds.
      colour *= 1.0 - closeUp * (0.3 * max(stitch, 0.0) + 0.12 - 22.0 * min(relief(p), 0.0055));
    }
    return colour;
  }
`;

export function createPeopleMaterial(): MeshStandardMaterial {
  const prints = { value: paintPrints() };
  const material = new MeshStandardMaterial({ name: 'people', roughness: 0.82 });
  material.onBeforeCompile = (shader) => {
    withPose(shader);
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', `
        varying vec3 vPaint;
        varying vec3 vAccent;
        varying vec3 vRest;
        varying float vShine;
        // Paint, piece, joint and print.
        flat varying uvec4 vWhat;
        // A number of their own, so that no two shirts crease alike.
        flat varying float vOwn;
        flat varying float vFace;
        void main() {`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = posedNormal;')
      .replace('#include <color_vertex>', /* glsl */ `
        int slot = int(part.z + 0.5);
        vec3 own = slot == 0 ? unpackPaint(look.z) : slot == 1 ? unpackPaint(look.w) : slot == 2 ? unpackPaint(paint.x)
          : slot == 3 ? unpackPaint(paint.y) : slot == 4 ? unpackPaint(paint.z) : slot == 5 ? unpackPaint(paint.w) : vec3(1.0);
        vPaint = own * tone;
        vFace = slot == 0 && int(part.x + 0.5) == 1 && part.y > 0.5 ? ((look.x & ${(1 << PIECES.shortHair) | (1 << PIECES.turban)}u) != 0u ? 2.0 : 1.0) : 0.0;
        vAccent = unpackPaint(vFace > 0.5 ? paint.y : paint.w);
        vShine = slot == 3 ? 0.5 : slot == 0 ? 0.62 : slot == 6 ? 0.45 : 0.9;
        vRest = position;
        vOwn = fract(build.x * 91.7 + build.y * 53.3) * 6.2831853;
        vWhat = uvec4(uint(slot), uint(part.w + 0.5), uint(part.x + 0.5), slot == 1 || (slot == 2 && ((look.y >> 12u) & 15u) == ${PATTERNS.apron}u) ? (look.y >> 12u) & 15u : 0u);
        #include <color_vertex>`);
    shader.uniforms.prints = prints;
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `${SURFACE}\nvoid main() {`)
      .replace('#include <color_fragment>', 'float closeUp = (1.0 - smoothstep(0.006, 0.018, length(fwidth(vRest)))) * (1.0 - smoothstep(8.0, 10.0, length(vViewPosition)));\ndiffuseColor.rgb = dye(closeUp);')
      .replace('#include <normal_fragment_maps>', /* glsl */ `
        if (closeUp > 0.0 && (vWhat.x == SLOT_TOP || vWhat.x == SLOT_BOTTOM || vWhat.x == SLOT_HAIR)) {
          // Folds tilt the light without needing any more corners.
          vec3 at = -vViewPosition;
          vec3 ax = dFdx(at);
          vec3 ay = dFdy(at);
          float h = relief(vRest);
          vec2 rise = vec2(relief(vRest + dFdx(vRest)) - h, relief(vRest + dFdy(vRest)) - h) * closeUp;
          vec3 r1 = cross(ay, normal);
          vec3 r2 = cross(normal, ax);
          float area = dot(ax, r1);
          normal = normalize(abs(area) * normal - sign(area) * (rise.x * r1 + rise.y * r2));
        }`)
      .replace('#include <lights_physical_fragment>', /* glsl */ `#include <lights_physical_fragment>
        // Cloth has no shine of its own, only a pale edge where its fibres catch the light.
        if (vWhat.x == SLOT_TOP || vWhat.x == SLOT_BOTTOM) {
          material.specularColor *= 0.25;
          material.specularColorBlended *= 0.25;
          material.specularF90 = 0.25;
          float edge = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
          material.diffuseColor *= 0.88 + 0.4 * edge * edge * edge;
        }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(vShine, 0.22, gloss);');
  };
  return material;
}

/** So that shadows walk too. */
export function createPeopleShadowMaterial(): MeshDepthMaterial {
  const material = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  material.onBeforeCompile = withPose;
  return material;
}

/** A soft patch under everyone, and a long one away from the sun for those too far off to cast a real shadow. */
export function createPatchMaterial(sun: Vector3): ShaderMaterial {
  const flat = new Vector3(-sun.x, 0, -sun.z);
  const length = flat.length() / Math.max(0.15, sun.y);
  flat.normalize();
  return new ShaderMaterial({
    name: 'people-patches',
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    uniforms: { away: { value: flat }, reach: { value: length }, shade: { value: new Color(0.035, 0.045, 0.07) } },
    vertexShader: /* glsl */ `
      uniform vec3 away;
      uniform float reach;
      // Position, then height. A negative height is a seated person or a cyclist: a wider patch.
      attribute vec4 spot;
      // Strength of the long shadow, and of the patch underfoot.
      attribute vec2 depth;
      varying vec2 vAt;
      varying vec3 vShape;
      void main() {
        float tall = abs(spot.w);
        float far = tall * reach;
        // Metres along the shadow and across it.
        vAt = vec2(mix(-0.55, max(0.6, far * step(0.01, depth.x) + 0.2), position.x + 0.5), position.y * 1.3);
        vShape = vec3(depth, far);
        vec3 across = vec3(-away.z, 0.0, away.x);
        gl_Position = projectionMatrix * viewMatrix * vec4(spot.xyz + away * vAt.x + across * vAt.y + vec3(0.0, 0.015, 0.0), 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 shade;
      varying vec2 vAt;
      varying vec3 vShape;
      void main() {
        float under = 1.0 - smoothstep(0.05, 0.5, length(vAt * vec2(1.0, 1.1)));
        float t = clamp(vAt.x / vShape.z, 0.0, 1.0);
        // Legs, then shoulders, then a head.
        float wide = mix(0.13, 0.27, smoothstep(0.05, 0.75, t)) * (1.0 - 0.62 * smoothstep(0.8, 0.88, t));
        float soft = 0.05 + 0.1 * t;
        float shadow = (1.0 - smoothstep(wide - soft, wide + soft, abs(vAt.y))) * smoothstep(-0.1, 0.1, vAt.x) * (1.0 - smoothstep(0.93, 1.02, t));
        float a = max(under * vShape.y, shadow * vShape.x);
        if (a < 0.004) discard;
        gl_FragColor = vec4(shade, a);
        #include <colorspace_fragment>
      }`,
  });
}
