import { MeshLambertMaterial, type Texture } from 'three';
import { PITCH, POOL_LIST, TRACK } from './layout.ts';
import { KINDS, type Kind } from './format.ts';

const is = (kind: Kind): string => `kind == ${KINDS.indexOf(kind)}`;
const f = (n: number): string => n.toFixed(4);

/** Lines painted on the ground: 1 on them, fading as they get thinner than a pixel. */
const LINES = `
  float paintLine(float d, float width) {
    float pixel = max(fwidth(d), 0.0005);
    return (1.0 - smoothstep(width * 0.5, width * 0.5 + pixel, abs(d))) * min(1.0, width / pixel);
  }
  float paintBox(vec2 at, vec2 size, float width) {
    vec2 d = abs(at) - size;
    float edge = max(d.x, d.y);
    return paintLine(edge, width);
  }
  float bar(vec2 p, vec2 at, vec2 size) {
    vec2 d = abs(p - at) - size;
    float pixel = max(fwidth(p.x) + fwidth(p.y), 0.001);
    return 1.0 - smoothstep(0.0, pixel, max(d.x, d.y));
  }
  // Blocky painted numbers from 1 to 8, about 0.5 m wide and 1 m tall.
  float digit(int n, vec2 p) {
    if (max(abs(p.x), abs(p.y) - 0.3) > 0.4) return 0.0;
    if (n == 1) return bar(p, vec2(0.0), vec2(0.06, 0.5));
    float ink = 0.0;
    if (n != 4) ink = max(ink, bar(p, vec2(0.0, 0.45), vec2(0.25, 0.05)));
    if (n != 7) ink = max(ink, bar(p, vec2(0.0), vec2(0.25, 0.05)));
    if (n != 4 && n != 7) ink = max(ink, bar(p, vec2(0.0, -0.45), vec2(0.25, 0.05)));
    if (n != 2 && n != 3 && n != 7) ink = max(ink, bar(p, vec2(-0.2, 0.25), vec2(0.05, 0.25)));
    if (n != 5 && n != 6) ink = max(ink, bar(p, vec2(0.2, 0.25), vec2(0.05, 0.25)));
    if (n == 2 || n == 6 || n == 8) ink = max(ink, bar(p, vec2(-0.2, -0.25), vec2(0.05, 0.25)));
    if (n != 2) ink = max(ink, bar(p, vec2(0.2, -0.25), vec2(0.05, 0.25)));
    return ink;
  }`;

/** Length of lane 1, measured where the grid of `uv` is: along its inner edge. */
const LAP = 2 * TRACK.long + 2 * Math.PI * TRACK.inner;

const PAINT = `
  int kind = int(vInk.r * 100.0 + 0.5);
  float view = length(vViewPosition);
  float soft = texture2D(groundNoise, vAt / 4.0 + 0.13).r;
  float broad = texture2D(groundNoise, vAt / 32.0 + 0.57).r;
  float grain = texture2D(groundNoise, vAt * 2.0).g;
  vec3 white = vec3(0.62, 0.62, 0.59) * (0.86 + 0.2 * soft);
  vec3 c = vec3(0.4);
  float alpha = 1.0;
  if (${is('track')} || ${is('apron')}) {
    // Rubber granules in a dark blue-green, faded and scuffed most in the inner lanes.
    c = vec3(0.034, 0.112, 0.098);
    c *= 0.84 + 0.2 * soft + 0.16 * broad;
    c *= mix(1.0, 0.62 + 0.76 * grain, 1.0 - smoothstep(6.0, 26.0, view));
    if (${is('track')}) {
      float lane = vMark.x / ${f(TRACK.lane)};
      float n = floor(lane);
      float inside = (lane - n - 0.5) * ${f(TRACK.lane)};
      float used = exp(-inside * inside * 9.0) * (0.35 - 0.035 * n);
      c = mix(c, vec3(0.075, 0.115, 0.105), clamp(used, 0.0, 1.0) * (0.6 + 0.6 * broad));
      float line = 0.0;
      line = max(line, paintLine(vMark.x - floor(lane + 0.5) * ${f(TRACK.lane)}, 0.05));
      // The finish, then the staggered starts: each lane is longer than the one inside it.
      line = max(line, max(paintLine(vMark.y - 0.03, 0.05), paintLine(vMark.y - ${f(LAP)} + 0.02, 0.05)));
      float radius = ${f(TRACK.inner)} + n * ${f(TRACK.lane)} + 0.2;
      line = max(line, paintLine(vMark.y - 6.28318 * n * ${f(TRACK.lane)} * ${f(TRACK.inner)} / radius - 1.0, 0.05) * step(0.5, n));
      line = max(line, paintLine(vMark.y - ${f(LAP - TRACK.long)} , 0.05));
      line = max(line, paintLine(vMark.y - ${f(Math.PI * TRACK.inner)}, 0.05) * 0.85);
      // Lane numbers just before the finish, read by whoever runs towards it, and at the start of the straight.
      vec2 mark = vec2(inside, vMark.y - ${f(LAP - 1.6)});
      line = max(line, digit(int(n) + 1, mark));
      line = max(line, digit(int(n) + 1, vec2(inside, vMark.y - ${f(LAP - TRACK.long + 1.6)})));
      c = mix(c, white, line * (0.72 + 0.24 * soft));
    }
  } else if (${is('pitch')}) {
    // Closer cut and better fed than the verge, and mown in stripes.
    float stripe = sin(vMark.x * 3.14159 / 5.5);
    float way = smoothstep(-0.25, 0.25, stripe);
    c = mix(vec3(0.078, 0.150, 0.036), vec3(0.112, 0.194, 0.050), way);
    c *= 0.62 + 0.42 * soft + 0.30 * broad;
    c *= mix(1.0, 0.55 + 0.9 * grain, 1.0 - smoothstep(5.0, 30.0, view));
    // Worn where feet are most: before the goals and in the middle.
    vec2 goal = vec2(${f(PITCH.long / 2 - 4)} - abs(vMark.x), vMark.y);
    float worn = exp(-dot(goal * vec2(0.2, 0.17), goal * vec2(0.2, 0.17))) + 0.5 * exp(-dot(vMark, vMark) * 0.012);
    c = mix(c, vec3(0.20, 0.155, 0.085), clamp(worn * (0.2 + 0.9 * soft), 0.0, 0.75));
    vec2 half_ = vec2(${f(PITCH.long / 2)}, ${f(PITCH.wide / 2)});
    vec2 a = vec2(abs(vMark.x), vMark.y);
    float line = paintBox(vMark, half_, 0.12);
    float within = step(abs(vMark.x), half_.x) * step(abs(vMark.y), half_.y);
    line = max(line, paintLine(vMark.x, 0.12) * within);
    line = max(line, paintLine(length(vMark) - 9.15, 0.12));
    line = max(line, 1.0 - smoothstep(0.11, 0.16, length(vMark)));
    line = max(line, paintBox(a - vec2(half_.x, 0.0), vec2(16.5, 20.16), 0.12) * within);
    line = max(line, paintBox(a - vec2(half_.x, 0.0), vec2(5.5, 9.16), 0.12) * within);
    line = max(line, 1.0 - smoothstep(0.11, 0.16, length(a - vec2(half_.x - 11.0, 0.0))));
    line = max(line, paintLine(length(a - vec2(half_.x - 11.0, 0.0)) - 9.15, 0.12) * step(a.x, half_.x - 16.5));
    c = mix(c, vec3(0.58, 0.60, 0.54), line * (0.45 + 0.45 * soft));
    // It fades into the verge.
    vec2 over = abs(vMark) - half_;
    alpha = 0.92 * (1.0 - smoothstep(0.6, 3.0, max(over.x, over.y) + (soft - 0.5) * 1.5));
  } else if (${is('runway')}) {
    c = vec3(0.225, 0.082, 0.050) * (0.72 + 0.3 * soft + 0.2 * broad) * (0.7 + 0.6 * grain);
    c = mix(c, white, max(paintLine(abs(vMark.y) - 0.58, 0.05), bar(vMark, vec2(${f(43 / 2)}, 0.0), vec2(0.1, 0.61))) * 0.85);
  } else if (${is('sand')}) {
    c = vec3(0.50, 0.40, 0.245) * (0.62 + 0.5 * texture2D(groundNoise, vAt / 1.6).r) * (0.8 + 0.4 * grain);
  } else if (${is('court')}) {
    c = vec3(0.060, 0.155, 0.225) * (0.82 + 0.22 * soft + 0.14 * broad) * (0.85 + 0.3 * grain);
    float line = max(paintBox(vMark, vec2(8.4, 3.6), 0.05), paintLine(vMark.x, 0.05) * step(abs(vMark.y), 3.6));
    c = mix(c, white, line * 0.9);
  } else {
    // Small tiles around the pools and down their walls.
    vec2 cell;
    cell = ${is('coping')} ? vMark / 0.2 : vMark / 0.1;
    float pixel = max(fwidth(cell.x), fwidth(cell.y));
    vec2 d = 0.5 - abs(fract(cell) - 0.5);
    float joint = (1.0 - smoothstep(0.03, 0.05 + pixel, min(d.x, d.y))) * min(1.0, 0.1 / max(pixel, 0.001));
    float tint = fract(sin(dot(floor(cell), vec2(12.9898, 78.233))) * 43758.5453);
    c = ${is('coping')} ? vec3(0.50, 0.485, 0.44) : vec3(0.075, 0.27, 0.42);
    c *= 0.86 + 0.2 * soft + 0.14 * (tint - 0.5) * (1.0 - smoothstep(0.3, 1.0, pixel));
    c *= 1.0 - 0.4 * joint;
  }
  diffuseColor = vec4(c, alpha);
`;

const VARYINGS = `
  varying vec2 vAt;
  varying vec2 vMark;
  varying vec3 vInk;`;

/** The running track, the pitch, the run-up and the tiles around the pools. They lie on the ground. */
export function createGround(noise: Texture): MeshLambertMaterial {
  const material = new MeshLambertMaterial({
    name: 'sports-ground', transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -12,
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms['groundNoise'] = { value: noise };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nattribute vec3 color;${VARYINGS}`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position.xz;\nvMark = uv;\nvInk = color;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>${VARYINGS}\nuniform sampler2D groundNoise;${LINES}`)
      .replace('#include <map_fragment>', PAINT);
  };
  material.customProgramCacheKey = () => 'sports-ground';
  return material;
}

/** All pools lie the same way. World x and z of their long side, and of the way to the right of that. */
const [E, N] = POOL_LIST[0]!.along;

/**
 * Pool water without any geometry below it: the shader follows each line of sight under
 * the surface to the floor or the wall it meets, and tints it by the water in between.
 * `uv` is metres from the pool's middle. The colour holds half its length, half its width, and lanes plus depth / 10.
 */
export function createPool(noise: Texture): { material: MeshLambertMaterial; time: { value: number } } {
  const time = { value: 0 };
  const material = new MeshLambertMaterial({ name: 'sports-pool' });
  material.onBeforeCompile = (shader) => {
    shader.uniforms['groundNoise'] = { value: noise };
    shader.uniforms['poolTime'] = time;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nattribute vec3 color;${VARYINGS}\nvarying vec3 vPlace;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vAt = position.xz; vMark = uv; vInk = color;
        vPlace = (modelMatrix * vec4(position, 1.0)).xyz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>${VARYINGS}
        varying vec3 vPlace;
        uniform sampler2D groundNoise;
        uniform float poolTime;
        vec3 poolMirror;
        float poolShine;
        ${LINES}
        // Short waves that cross each other. The slope of the surface, along and across the pool.
        vec2 ripple(vec2 p) {
          float t = poolTime;
          vec2 s = vec2(0.0);
          s += vec2(0.8, 0.6) * cos(dot(p, vec2(0.8, 0.6)) * 2.1 + t * 1.7) * 0.020;
          s += vec2(-0.5, 0.86) * cos(dot(p, vec2(-0.5, 0.86)) * 3.4 + t * 2.2 + 1.3) * 0.022;
          s += vec2(0.2, -0.98) * cos(dot(p, vec2(0.2, -0.98)) * 5.3 - t * 2.9 + 4.0) * 0.018;
          s += vec2(-0.95, -0.3) * cos(dot(p, vec2(-0.95, -0.3)) * 7.9 + t * 3.4 + 2.1) * 0.016;
          vec2 drift = texture2D(groundNoise, p / 9.0 + t * vec2(0.011, 0.007)).rg - 0.5;
          return s * (0.6 + 1.2 * abs(drift.x) * 2.0) + drift * 0.05;
        }
        // The net of light that waves throw on the floor: thin bright creases between two moving cloths of cells.
        float cells(vec2 p) {
          vec2 whole = floor(p);
          vec2 part = p - whole;
          float first = 8.0;
          float second = 8.0;
          for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
            vec2 o = vec2(float(x), float(y));
            vec2 h = fract(sin(vec2(dot(whole + o, vec2(127.1, 311.7)), dot(whole + o, vec2(269.5, 183.3)))) * 43758.5453);
            vec2 d = o + 0.5 + 0.42 * sin(poolTime * 1.1 + 6.28318 * h) - part;
            float far = dot(d, d);
            if (far < first) { second = first; first = far; } else second = min(second, far);
          }
          return sqrt(second) - sqrt(first);
        }
        float caustic(vec2 p) {
          vec2 bend = texture2D(groundNoise, p / 7.0 + poolTime * 0.012).rg - 0.5;
          return exp(-9.0 * cells(p * 1.25 + bend * 1.4)) + 0.55 * exp(-8.0 * cells(p * 2.1 - bend + 3.7));
        }`)
      .replace('#include <map_fragment>', `
        {
          vec2 size = vInk.rg;
          float lanes = floor(vInk.b + 0.01);
          float deep = (vInk.b - lanes) * 10.0;
          vec3 look = normalize(vPlace - cameraPosition);
          float away = length(vPlace - cameraPosition);
          // Into the pool's own axes: along, down, across.
          vec2 alongWay = vec2(${f(E)}, ${f(-N)});
          vec2 rightWay = vec2(${f(N)}, ${f(E)});
          vec3 dir = vec3(dot(look.xz, alongWay), look.y, dot(look.xz, rightWay));
          float calmer = 1.0 / (1.0 + away * 0.018);
          vec2 slope = ripple(vMark) * mix(0.35, 1.0, calmer);
          vec3 up = normalize(vec3(-slope.x, 1.0, -slope.y));
          vec3 down = refract(dir, up, 1.0 / 1.333);
          // Which it meets first: the floor, an end or a side.
          float toFloor = deep / max(-down.y, 0.05);
          vec2 room = ((step(0.0, down.xz) * 2.0 - 1.0) * size - vMark) / (down.xz + (step(0.0, down.xz) * 2.0 - 1.0) * 1e-4);
          float toWall = min(room.x, room.y);
          float reach = min(toFloor, toWall);
          vec3 hit = vec3(vMark.x, 0.0, vMark.y) + down * reach;
          bool onFloor = toFloor <= toWall;
          vec3 tile = vec3(0.44, 0.67, 0.72);
          vec2 on = onFloor ? hit.xz : (room.x < room.y ? hit.zy : hit.xy);
          float pixel = away * 0.0016 / max(0.12, -look.y);
          vec2 cell = 0.5 - abs(fract(on / 0.2) - 0.5);
          tile *= 1.0 - 0.07 * (1.0 - smoothstep(0.02, 0.06 + pixel * 4.0, min(cell.x, cell.y))) * (1.0 - smoothstep(0.04, 0.2, pixel));
          vec3 navy = vec3(0.012, 0.045, 0.14);
          if (lanes > 0.5) {
            float wide = 2.0 * size.y / lanes;
            float mid = (fract(on.y / wide + 0.5 * mod(lanes, 2.0) ) - 0.5) * wide;
            if (onFloor) {
              float mark = (1.0 - smoothstep(0.125, 0.14 + pixel, abs(mid))) * (1.0 - smoothstep(size.x - 2.05, size.x - 2.0, abs(on.x)));
              float tee = (1.0 - smoothstep(0.5, 0.52 + pixel, abs(mid))) * (1.0 - smoothstep(0.125, 0.14 + pixel, abs(abs(on.x) - size.x + 2.1)));
              tile = mix(tile, navy, max(mark, tee));
            }
          }
          float light = 1.0;
          if (away < 70.0) {
            light += (caustic(on) - 0.2) * 0.6 * (1.0 - smoothstep(25.0, 70.0, away));
          }
          // Water takes out red first. Light comes down through it too.
          float through = reach + (onFloor ? deep : -hit.y);
          vec3 kept = exp(-through * vec3(0.27, 0.046, 0.026));
          vec3 c = tile * light * kept + vec3(0.004, 0.055, 0.075) * (1.0 - kept.r);
          // Ropes of coloured floats between the lanes.
          if (lanes > 0.5) {
            float wide = 2.0 * size.y / lanes;
            float at = vMark.y / wide + 0.5 * mod(lanes, 2.0);
            float near = abs(at - floor(at + 0.5)) * wide;
            float inner = step(abs(vMark.y), size.y - wide * 0.5);
            float rope = (1.0 - smoothstep(0.065, 0.075 + pixel, near + abs(slope.x) * 0.4)) * inner * min(1.0, 0.13 / pixel);
            float beads = fract(vMark.x / 0.11);
            vec3 float_ = abs(vMark.x) > size.x - 5.0 ? vec3(0.5, 0.035, 0.03) : (mod(floor(vMark.x / 2.5), 2.0) < 0.5 ? vec3(0.55, 0.55, 0.52) : vec3(0.03, 0.10, 0.42));
            float_ *= mix(0.55 + 0.45 * smoothstep(0.0, 0.25, beads) , 0.88, smoothstep(0.02, 0.09, pixel));
            c = mix(c, float_, rope);
          }
          diffuseColor.rgb = c;
          float facing = max(dot(-dir, up), 0.02);
          poolShine = min(0.02 + 0.98 * pow(1.0 - facing, 5.0), 0.7);
          vec3 back = reflect(dir, up);
          back.y = abs(back.y);
          poolMirror = vec3(alongWay.x * back.x + rightWay.x * back.z, back.y, alongWay.y * back.x + rightWay.y * back.z);
        }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        #ifdef FOG_EXP2
          // Lamps in the walls below the water.
          totalEmissiveRadiance += diffuseColor.rgb * vec3(0.5, 0.95, 1.0) * mix(0.25, 0.42, eveningFacts.x);
        #endif`)
      .replace('#include <opaque_fragment>', `
        outgoingLight = mix(outgoingLight, clearSky(normalize(poolMirror)), poolShine);
        #ifndef FOG_EXP2
          outgoingLight += vec3(1.0, 0.93, 0.8) * pow(max(dot(normalize(poolMirror), SUN_DIRECTION), 0.0), 900.0) * 9.0;
        #endif
        #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => 'sports-pool';
  return { material, time };
}
