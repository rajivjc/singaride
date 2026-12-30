import { Color, MeshStandardMaterial, Vector2 } from 'three';
import { ACCENT, ACCENTS, COLOUR_STEP, FACADES, ON_TOP, facadeId, type FacadeName } from './facades.ts';
import type { Pictures } from './art.ts';
import { STREET } from './street.ts';

/** How far the glass sits behind the wall, in metres. Patterns that are not listed get DEPTH. */
const DEPTH = 0.16;
const DEPTHS: Partial<Record<FacadeName, number>> = {
  curtain: 0.07, fins: 0.3, ribbon: 0.28, grid: 0.4, punched: 0.24, condo: 0.45, hdb: 0.35,
  shutters: 0.16, arches: 0.18, deco: 0.16, shopfront: 0.22, lobby: 0.3, mall: 0.25, carpark: 0.5,
  colonial: 0.35, arcade: 0.4, police: 0.22, church: 0.35, greenhouse: 0.06, slots: 0.4, strata: 0.4,
  sunshade: 0.35, terrace: 0.35, climbers: 0.35, honeycomb: 0.4, signs: 0,
  'back-shutters': 0.2, 'back-casements': 0.2, breeze: 0.25, blades: 0.45, hanging: 0.3, mosaic: 0.25, posters: 0, 'more-posters': 0, dishes: 0,
};

/**
 * What windows do after dark: the share of rooms with a light on, how warm the light
 * is from 0 to 1, how bright, and how many windows a room has.
 */
type Evening = readonly [share: number, warmth: number, bright: number, wide: number];
const OFFICE: Evening = [0.3, 0.76, 0.42, 2];
const HOME: Evening = [0.4, 0.8, 0.44, 1];
const STREET_LEVEL: Evening = [0.94, 0.86, 0.23, 3];
const GRAND: Evening = [0.62, 0.9, 0.36, 1];
const EVENINGS: Partial<Record<FacadeName, Evening>> = {
  condo: HOME, hdb: HOME, 'hdb-windows': HOME, 'hdb-modern': HOME, 'hdb-corridor': [0.85, 0.4, 0.3, 1], punched: HOME, terrace: HOME, breeze: HOME, mosaic: HOME, 'back-shutters': HOME, 'back-casements': HOME,
  shutters: [0.4, 0.95, 0.36, 1], arches: [0.4, 0.95, 0.36, 1], deco: [0.4, 0.95, 0.36, 1],
  shopfront: STREET_LEVEL, lobby: STREET_LEVEL, mall: STREET_LEVEL, foyer: STREET_LEVEL, 'lift-lobby': [1, 0.3, 0.4, 1],
  carpark: [0.9, 0.3, 0.12, 2], colonial: GRAND, arcade: GRAND, police: GRAND, church: [1, 0.8, 0.22, 1],
  greenhouse: [1, 0.7, 0.13, 1], sheer: [0.3, 0.74, 0.42, 2],
};

/** How much nearer a surface on top of another is drawn, in steps of a 24-bit depth buffer. */
const ON_TOP_STEPS = 6;

const SOLID = new Set<FacadeName>(['plain', 'tiles', 'roof', 'brick', 'planting', 'metal', 'columns', 'signs', 'posters', 'more-posters', 'void-floor', 'mural', 'notices', 'dishes', 'plaster']);

const VERTEX_DECLARE = `
attribute vec3 color;
varying vec2 vFacadeUv;
varying vec3 vPaint;
varying vec3 vKind;
varying vec3 vWorld;
varying vec3 vFromEye;
varying vec3 vWorldNormal;
`;

const VERTEX = `
  vec3 whole = floor(color / ${COLOUR_STEP.toFixed(1)} + 0.01);
  vPaint = clamp(color - whole * ${COLOUR_STEP.toFixed(1)}, 0.0, 1.0);
  float onTop = floor(whole.z / ${ON_TOP.toFixed(1)});
  vKind = vec3(whole.xy, whole.z - onTop * ${ON_TOP.toFixed(1)});
  // A few steps of the depth buffer nearer, so that far-off windows don't sink into their wall.
  gl_Position.z -= onTop * ${(ON_TOP_STEPS * 2 ** -23).toExponential(4)} * gl_Position.w;
  vFacadeUv = uv;
  vWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
  // Kept apart from vWorld, whose numbers are too large to tell neighbouring pixels apart up close.
  vFromEye = vWorld - cameraPosition;
  vWorldNormal = mat3(modelMatrix) * normal;
`;

const FRAGMENT_DECLARE = `
uniform highp sampler2DArray facades;
uniform sampler2D plaster;
#ifdef PACKED_FACADES
uniform highp sampler2DArray farFacades;
// The first picture has only the two largest sizes there. The rest is in the other, from a quarter of the size down.
vec4 facadeAt(vec2 at, float kind, vec2 alongX, vec2 alongY) {
  float x = dot(alongX, alongX);
  float y = dot(alongY, alongY);
  // The size the graphics card would take.
  float size = 0.5 * log2(max(min(x, y), max(x, y) / (PACKED_FACADES * PACKED_FACADES)) * 262144.0);
  float far = clamp(size - 1.0, 0.0, 1.0);
  vec4 art = far < 1.0 ? textureGrad(facades, vec3(at, kind), alongX, alongY) : vec4(0.0);
  return far > 0.0 ? mix(art, textureGrad(farFacades, vec3(at, kind), alongX, alongY), far) : art;
}
#else
  #define facadeAt(at, kind, alongX, alongY) textureGrad(facades, vec3(at, kind), alongX, alongY)
#endif
uniform vec4 facadeCells[${FACADES.length}];
uniform vec3 accents[${ACCENTS.length}];
uniform vec3 trimColour;
uniform vec4 evenings[${FACADES.length}];
// Windows in a metre, across and up.
uniform vec2 perMetre[${FACADES.length}];
// The room side and the bay side of Marina Bay Sands: see tools/buildings/landmarks/marina-bay-sands.ts.
const float HOTEL_SEED = 77.0;
const float CALM_SEED = 127.0;
uniform vec3 hazeColour;
uniform vec3 zenithColour;
varying vec2 vFacadeUv;
varying vec3 vPaint;
varying vec3 vKind;
varying vec3 vWorld;
varying vec3 vFromEye;
varying vec3 vWorldNormal;
// Worked out with the paint, used again when the light is added up.
float glassAmount;
float glassTint;
vec3 glassLean;
vec3 glassMirror;
vec3 skylineColour;
float skylineAmount;
// 0 where the wall around a window keeps the sun off it.
float sunOnGlass;
// Painted walls up close: the way their small bumps lean, and how rough they are.
vec3 wallLean;
float wallRough;
${STREET}

float hash(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

vec3 roomLight;
/**
 * Lit rooms, seen in blocks of 2 to the power of the level windows. From far off a single window is
 * smaller than a pixel and would flicker, so there the blocks grow, and even out as they do.
 */
vec3 litRooms(vec2 cell, float seed, vec4 evening, float level) {
  float size = exp2(level);
  float row = floor(cell.y / size);
  float shift = floor(hash(vec3(row, seed, 31.0)) * 5.0);
  vec3 room = vec3(floor((cell.x + shift) / max(evening.w, size)), row, seed + level * 13.0);
  float even = min(0.05 + level * 0.25, 0.7);
  // Whole floors work late, and others have gone home.
  float busy = hash(vec3(row, seed + 3.0, 47.0 + level));
  float share = evening.x > 0.9 ? 1.0 : min(evening.x * (0.4 + 1.6 * busy * busy), 1.0);
  float warmth = evening.y;
  if (evening.x < 0.9) {
    // Towers differ: some are nearly empty by now, some have warmer lamps than others.
    share *= 0.35 + 0.9 * hash(vec3(seed, 3.0, 19.0));
    warmth += (hash(vec3(seed, 5.0, 29.0)) - 0.5) * 0.7;
    // In offices, cleaners and late meetings light whole floors, or a long stretch of one.
    if (evening.w == 2.0) {
      float part = hash(vec3(floor((cell.x + shift * 9.0) / max(26.0, size)), row, seed + 83.0));
      float whole = step(0.88, part);
      // As many floors are empty and dark.
      share = mix(share * 0.75 * step(0.3, part), 0.93, whole);
      warmth -= 0.2 * whole;
    }
  }
  float on = step(hash(room + 17.0), share);
  float tone = clamp(warmth + (hash(room + 29.0) - 0.5) * 0.6 * (1.0 - 0.6 * even), 0.0, 1.0);
  vec3 lamp = mix(vec3(0.9, 0.95, 1.0), vec3(1.0, 0.56, 0.22), tone);
  // One room in twelve has its blinds up and every lamp on.
  float dim = hash(room + 41.0);
  float strong = 0.22 + 1.25 * dim * dim + 1.0 * step(0.93, hash(room + 53.0));
  if (evening.x > 0.9) strong = 0.85 + 0.3 * dim;
  return lamp * evening.z * mix(mix(0.05, 1.0, on), share, even) * mix(strong, 0.75, even);
}

/**
 * What stands behind a lit window, as a share of the room's light. 'at' is the place in the window from 0
 * to 1 upwards and in windows across, and 'way' is how far the line of sight goes in those for each metre inwards.
 */
float insideRoom(vec2 at, vec2 way, vec3 room) {
  float deep = 4.0 + 3.0 * hash(room + 3.0);
  float top = way.y > 0.0 ? (1.0 - fract(at.y)) / way.y : 1e3;
  float bottom = way.y < 0.0 ? -fract(at.y) / way.y : 1e3;
  float hit = min(deep, min(top, bottom));
  vec2 there = vec2(at.x + way.x * hit, fract(at.y) + way.y * hit);
  float seen;
  if (hit == deep) {
    // Shelves and pictures on the back wall, brighter near the ceiling lights.
    float thing = hash(vec3(floor(there.x * 3.0), floor(there.y * 5.0), room.z + 5.0));
    seen = (0.42 + 0.4 * there.y) * (0.86 + 0.2 * thing);
  } else if (hit == top) {
    // Rows of light panels.
    vec2 panel = abs(fract(vec2(there.x * 0.8, hit * 0.55)) - 0.5);
    seen = 0.45 + 1.5 * (1.0 - smoothstep(0.06, 0.2, panel.x)) * (1.0 - smoothstep(0.14, 0.32, panel.y));
  } else seen = 0.26;
  // Desks, plants and chairs stand between.
  float away = 1.0 + 1.4 * hash(room + 7.0);
  if (away < hit) {
    vec2 mid = vec2(at.x + way.x * away, fract(at.y) + way.y * away);
    // Desks and counters of different lengths, with a screen, a plant or a chair back on some.
    float desk = floor(mid.x * 0.9);
    float small = floor(mid.x * 5.0);
    float tall = 0.15 * step(0.25, hash(vec3(desk, room.yz)));
    float extra = 0.02 + 0.08 * hash(vec3(small, room.y + 4.0, room.z));
    tall += extra * step(0.6, hash(vec3(small, room.y + 9.0, room.z))) * step(abs(fract(mid.x * 5.0) - 0.5), 0.36);
    seen *= mix(0.6, 1.0, smoothstep(tall - 0.05, tall + 0.05, mid.y));
  }
  return seen;
}

// The rough skyline that glass sees near the horizon, whatever the sky is.
void findSkyline(vec3 d) {
  float bearing = atan(d.z, d.x) * 9.0;
  float block = hash(vec3(floor(bearing), 7.0, 3.0));
  float roofline = 0.05 + 0.32 * block * block;
  skylineAmount = 0.75 * (1.0 - smoothstep(roofline - 0.02, roofline + 0.02, d.y));
  skylineColour = mix(vec3(0.20, 0.23, 0.25), vec3(0.42, 0.42, 0.40), hash(vec3(floor(bearing), 1.0, 9.0)));
}
`;

const FRAGMENT = `
  int kind = int(vKind.x + 0.5);
  float seed = floor(vKind.y + 0.5);
  vec4 cellInfo = facadeCells[kind];
#ifdef PACKED_FACADES
  vec4 art = facadeAt(vFacadeUv, float(kind), dFdx(vFacadeUv), dFdy(vFacadeUv));
#else
  vec4 art = texture(facades, vec3(vFacadeUv, float(kind)));
#endif

  // Up close, windows are set back into the wall. Glass seen at an angle shows the
  // side of its opening, and the opening casts a shadow on it.
  vec2 perCell = fwidth(vFacadeUv) * cellInfo.xy;
  float detail = 1.0 - smoothstep(0.3, 1.0, max(perCell.x, perCell.y));
  float reveal = 0.0;
  sunOnGlass = 1.0;
  if (cellInfo.w > 0.0 && detail > 0.0 && art.a > 0.02) {
    vec2 ux = dFdx(vFacadeUv);
    vec2 uy = dFdy(vFacadeUv);
    vec3 px = dFdx(vFromEye);
    vec3 py = dFdy(vFromEye);
    float area = ux.x * uy.y - uy.x * ux.y;
    if (abs(area) > 1e-12) {
      // Which way, and how far, the pattern runs over the wall in metres.
      vec3 across = (px * uy.y - py * ux.y) / area;
      vec3 up = (py * ux.x - px * uy.x) / area;
      across /= dot(across, across);
      up /= dot(up, up);
      vec3 face = normalize(vWorldNormal);
      vec3 inwards = normalize(vFromEye);
      vec3 slide = inwards * (cellInfo.w * detail / max(0.12, -dot(inwards, face)));
      vec2 behind = vFacadeUv + vec2(dot(slide, across), dot(slide, up));
      vec4 pane = facadeAt(behind, float(kind), ux, uy);
      float opening = art.a * detail;
      reveal = opening * (1.0 - pane.a);
      art.rgb = mix(art.rgb, pane.rgb, opening * pane.a);
#if NUM_DIR_LIGHTS > 0
      vec3 sun = (vec4(directionalLights[0].direction, 0.0) * viewMatrix).xyz;
      vec3 towards = sun * (cellInfo.w * detail / max(0.12, dot(sun, face)));
      float open = facadeAt(behind + vec2(dot(towards, across), dot(towards, up)), float(kind), ux, uy).a;
      sunOnGlass = mix(1.0, smoothstep(0.25, 0.75, open), opening);
#endif
    }
  }
  vec3 paint = pow(vPaint, vec3(2.2));
  vec3 second = accents[int(vKind.z + 0.5)];
  float light = art.r * ${(255 / 200).toFixed(3)};

  vec2 cell = vFacadeUv * cellInfo.xy;
  // Most of a wall is not glass, and skips everything that only shows in glass.
  glassAmount = art.g * (1.0 - reveal);
  float chance = 0.5;
  float chance2 = 0.5;

  // The old police station's shutters run through the rainbow.
  if (kind == ${facadeId('police')}) {
    float hue = fract((vFacadeUv.x + vFacadeUv.y * 1.7) * 0.045 + 0.02);
    second = 0.08 + 0.62 * pow(clamp(abs(fract(hue + vec3(0.0, 0.667, 0.333)) * 6.0 - 3.0) - 1.0, 0.0, 1.0), vec3(1.4));
  }

  float tinted = cellInfo.z;
  vec3 wall = mix(paint, mix(paint, trimColour, 0.5), tinted);
  vec3 solid = mix(wall, trimColour, smoothstep(0.1, 0.45, art.b));
  solid = mix(solid, second, smoothstep(0.6, 0.95, art.b)) * light;

  float close = 1.0 - smoothstep(0.06, 0.3, max(perCell.x, perCell.y));
  vec3 room = vec3(0.0);
  if (glassAmount > 0.0) {
    // Every window differs a little. Up close only, or it would shimmer.
    chance = hash(vec3(floor(cell), seed + 11.0));
    chance2 = hash(vec3(floor(cell) + 57.0, seed + 5.0));
    room = mix(vec3(0.075, 0.09, 0.095), paint * 0.42, tinted) * light;
    // Blinds come down for a whole room, so a few windows in a row share one, part of
    // the way or all of it. From a distance they would be speckle, so they fade out first.
    if (close > 0.0) {
      float offset = floor(hash(vec3(floor(cell.y), seed, 31.0)) * 5.0);
      vec3 office = vec3(floor((floor(cell.x) + offset) / (2.0 + mod(seed + floor(cell.y), 4.0))), floor(cell.y), seed);
      float drop = hash(office + vec3(0.0, 0.0, 3.0));
      float blind = step(mix(0.52, 0.7, tinted), hash(office)) * smoothstep(-0.01, 0.01, fract(cell.y) - 0.75 * drop);
      // Seed 127 is for glass that looks the same all over.
      float lived = close * (1.0 - 0.85 * step(126.5, seed));
      room = mix(room, vec3(0.42, 0.40, 0.35) * light, blind * lived * mix(0.62, 0.14, tinted));
      // A few rooms have their lamps on.
      room = mix(room, vec3(0.62, 0.47, 0.27) * light, step(0.94, hash(office + 71.0)) * lived * mix(0.3, 0.06, tinted));
    }
    room *= 1.0 + (chance2 - 0.5) * 0.3 * detail;
  }

  // Grime low down and a slow drift in tone, so that large walls are not flat.
  float drift = sin(vWorld.x * 0.11 + seed) * sin(vWorld.y * 0.07 + seed * 1.7) * sin(vWorld.z * 0.13);
  solid *= 1.0 + drift * 0.035;
  // Plaster, rain streaks, and dirt along the foot of the wall.
  wallLean = vec3(0.0);
  wallRough = 0.88;
  float upright = 1.0 - smoothstep(0.2, 0.6, abs(vWorldNormal.y));
  if (glassAmount < 1.0 && upright > 0.0) {
    // Along x or z, not along the wall: on a round column that would race past hundreds of metres.
    bool alongZ = abs(vWorldNormal.x) > abs(vWorldNormal.z) * 1.003;
    float along = alongZ ? vWorld.z : vWorld.x;
    // Taken from the smooth numbers, so there is no line where a wall turns from one to the other.
    vec2 spotX = vec2(alongZ ? dFdx(vFromEye.z) : dFdx(vFromEye.x), dFdx(vFromEye.y));
    vec2 spotY = vec2(alongZ ? dFdy(vFromEye.z) : dFdy(vFromEye.x), dFdy(vFromEye.y));
    vec2 spot = vec2(along, vWorld.y) + seed * vec2(1.37, 0.0);
    // The same picture at two sizes: 3.6 m for the plaster itself, 23 m for what the years did to it.
    vec4 fine = textureGrad(plaster, spot / 3.6, spotX / 3.6, spotY / 3.6);
    vec4 wide = textureGrad(plaster, spot.yx / 23.0, spotX.yx / 23.0, spotY.yx / 23.0);
    vec2 thin = vec2(1.0 / 2.6, 1.0 / 31.0);
    float run = textureGrad(plaster, spot * thin, spotX * thin, spotY * thin).b;
    // Metal, stone and shiny cladding stay cleaner than paint.
    float plastered = upright * (1.0 - tinted) * (kind == ${facadeId('metal')} || kind == ${facadeId('gold')} || kind == ${facadeId('alloy')} ? 0.25 : 1.0);
    float worn = smoothstep(0.42, 0.72, wide.b);
    solid *= 1.0 + plastered * ((fine.b - 0.5) * 0.13 + (wide.b - 0.5) * 0.16);
    // Dark runs of rain and mould, mostly where the wall is worn anyway.
    float stained = smoothstep(0.52, 0.86, run) * (0.25 + 0.75 * worn);
    solid = mix(solid, solid * vec3(0.66, 0.65, 0.58), plastered * stained * 0.6);
    // Paint that has chalked in the sun, and hairline cracks.
    solid = mix(solid, mix(solid, vec3(dot(solid, vec3(0.3, 0.59, 0.11))) * 1.08, 0.22), plastered * smoothstep(0.55, 0.85, 1.0 - wide.b) * fine.b);
    // 'plain' is also doors, boards and screens, which don't crack.
    if (kind != ${facadeId('plain')}) solid *= 1.0 - plastered * fine.a * worn * 0.38;
    vec2 lean = (fine.rg - ${(128 / 255).toFixed(4)}) * plastered * detail;
    wallLean = -(alongZ ? vec3(0.0, lean.y, lean.x) : vec3(lean.x, lean.y, 0.0)) * 0.42;
    wallRough = 0.9 - 0.12 * plastered * fine.b;
    // Dust and rain splashed up from the pavement, higher in some places than in others.
    if (detail > 0.0) {
      float uneven = 0.5 + 0.2 * sin(along * 1.9 + seed) + 0.18 * sin(along * 4.7 + seed * 2.3) + 0.12 * sin(along * 13.1);
      float splash = 1.0 - smoothstep(0.1, 0.45 + 0.65 * uneven, vWorld.y - 3.0);
      splash = max(splash * (0.7 + 0.3 * uneven), 0.35 * (1.0 - smoothstep(0.0, 1.1, vWorld.y - 3.0)));
      solid *= mix(vec3(1.0), vec3(0.50, 0.44, 0.36), splash * upright * detail);
    }
  }

  solid = mix(solid, mix(wall, trimColour, 0.25) * 0.62, reveal);
  diffuseColor.rgb = mix(solid, room, glassAmount);

  roomLight = vec3(0.0);
  if (EVENING) {
  vec3 alongX = dFdx(vWorld);
  vec3 alongY = dFdy(vWorld);
  vec2 cellAcross = vec2(dFdx(cell.x), dFdy(cell.x));
  if (glassAmount > 0.0) {
    vec4 evening = evenings[kind];
    // Marina Bay Sands: nearly every room of a hotel glows a little, behind its curtains.
    if (kind == ${facadeId('curtain')} && (seed == HOTEL_SEED || seed == CALM_SEED)) evening = vec4(0.72, 1.0, 0.36, 1.0);
    float level = max(0.0, log2(max(max(perCell.x, perCell.y), 0.0001) * 1.1));
    float whole = floor(level);
    roomLight = litRooms(cell, seed, evening, whole);
    // Close by, where most of the picture is, every window is its own block and there is nothing to blend.
    if (level > whole) roomLight = mix(roomLight, litRooms(cell, seed, evening, whole + 1.0), smoothstep(0.0, 1.0, level - whole));
    if (close > 0.0 && abs(vWorldNormal.y) < 0.5) {
      // The pattern's own size, because what neighbouring pixels say is too rough for the depth of a room.
      vec3 face = normalize(vWorldNormal);
      vec3 across = normalize(vec3(face.z, 0.0, -face.x));
      across *= dot(alongX, across) * cellAcross.x + dot(alongY, across) * cellAcross.y < 0.0 ? -1.0 : 1.0;
      vec3 look = normalize(vWorld - cameraPosition);
      look /= max(0.15, -dot(look, face));
      vec2 way = vec2(dot(look, across), look.y) * perMetre[kind];
      float inside = insideRoom(cell, way, vec3(floor(cell.x / evening.w), floor(cell.y), seed));
      roomLight *= mix(1.0, inside * 1.5, close);
    }
    // Big glass roofs have no rooms behind them, only the glow of the lamps below.
    if (kind == ${facadeId('greenhouse')} && seed == CALM_SEED) {
      roomLight = mix(roomLight, vec3(1.0, 0.70, 0.40) * 0.06, smoothstep(0.25, 0.5, abs(normalize(vWorldNormal).y)));
    }
    roomLight *= glassAmount * (0.4 + 0.6 * light);
  }
  // Poster cases are lit from behind.
  if (kind == ${facadeId('posters')} || kind == ${facadeId('more-posters')} || kind == ${facadeId('dishes')}) roomLight = diffuseColor.rgb * 0.6;
  if (vKind.z > ${ACCENT.lamp - 0.5}) {
    // The colour of a pane is what it shows by day, so its room has a light of its own.
    if (vKind.z > ${ACCENT.window - 0.5}) roomLight += vec3(0.2, 0.125, 0.06) * light;
    else roomLight += paint * light * (vKind.z > ${ACCENT.floodlit - 0.5} ? 0.36 : 2.4);
  }
  }

  glassTint = tinted;
  glassLean = vec3(0.0);
  glassMirror = vec3(0.0);
  skylineColour = vec3(0.0);
  skylineAmount = 0.0;
  if (glassAmount > 0.0) {
    vec3 outward = normalize(vWorldNormal);
    glassLean = (vec3(chance, chance2, hash(vec3(floor(cell), seed + 23.0))) - 0.5) * 0.035 * detail * glassAmount;
    vec3 look = normalize(vFromEye);
    vec3 bounced = reflect(look, normalize(outward + glassLean));
    findSkyline(bounced);
#if defined( USE_ENVMAP ) && NUM_DIR_LIGHTS > 0
    // Upright windows also see the other side of the street. Old panes are never quite flat.
    if (!EVENING && abs(outward.y) < 0.3) {
      vec3 sunAt = (vec4(directionalLights[0].direction, 0.0) * viewMatrix).xyz;
      vec3 way = bounced + vec3(0.0, 0.012 * sin(vWorld.y * 5.3 + chance * 20.0) * detail * (1.0 - tinted), 0.0);
      float eye = length(vFromEye);
      vec4 street = streetSeen(vWorld, way, outward, sunAt, eye, length(fwidth(vFromEye)) / max(eye, 0.1));
      skylineColour = mix(skylineColour, street.rgb, street.a);
      skylineAmount = max(skylineAmount, street.a);
    }
#endif
#ifndef USE_ENVMAP
    // Without a sky image to reflect, make one up from the haze and the blue above.
    float edge = pow(1.0 - clamp(-dot(look, outward), 0.0, 1.0), 4.0);
    vec3 sky = mix(hazeColour, zenithColour, smoothstep(0.02, 0.7, bounced.y));
    glassMirror = mix(sky, skylineColour, skylineAmount) * mix(vec3(1.0), 0.45 + paint * 1.1, tinted);
    glassMirror *= mix(mix(0.16, 0.42, tinted), 0.95, edge);
#endif
  }
`;

const ROUGHNESS = `
  roughnessFactor = kind == ${facadeId('gold')} ? 0.3 : mix(wallRough, 0.07, glassAmount);
`;
// Coated tower glass mirrors far more than a plain window does.
const METALNESS = `
  metalnessFactor = kind == ${facadeId('gold')} ? 0.85 : glassAmount * glassTint * 0.55;
`;
const NORMAL = `
  normal = normalize(normal + (viewMatrix * vec4(glassLean + wallLean * (1.0 - glassAmount), 0.0)).xyz);
`;
const LIGHT = `
  totalEmissiveRadiance += roomLight;
  reflectedLight.directDiffuse *= sunOnGlass;
  reflectedLight.directSpecular *= sunOnGlass;
#ifdef USE_ENVMAP
  vec3 mirrored = reflectedLight.indirectSpecular;
  if (!EVENING) mirrored *= mix(1.0, paneGain(dot(normal, normalize(vViewPosition))), glassAmount * (1.0 - glassTint));
  float bright = dot(mirrored, vec3(0.3, 0.59, 0.11));
  reflectedLight.indirectSpecular = mix(mirrored, skylineColour * bright, skylineAmount * glassAmount);
#else
  reflectedLight.indirectSpecular += glassMirror * glassAmount;
  // Light bounced off the street, so shaded walls keep their colour.
  reflectedLight.indirectDiffuse += diffuseColor.rgb * (1.0 - glassAmount) * 0.13;
#endif
`;

/**
 * One material for every building, so that a tile is a single draw. It paints the
 * patterns from art.ts in the colours stored with each corner, and adds glass.
 *
 * Two tile fields mean something special here:
 * - `uv` counts repeats of the pattern, not metres.
 * - `color` holds the paint (sRGB) and, as whole steps of two on top, the pattern
 *   in red, a random number for the building in green, and the second colour in
 *   blue. See facades.ts.
 */
export function createFacadeMaterial(pictures: Pictures, haze: Color): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ name: 'facade' });
  const uniforms = {
    ...pictures,
    facadeCells: {
      value: FACADES.flatMap((f) => [f.cells[0], f.cells[1], 'tinted' in f && f.tinted ? 1 : 0, DEPTHS[f.name] ?? (SOLID.has(f.name) ? 0 : DEPTH)]),
    },
    accents: { value: ACCENTS.map((a) => new Color(a)) },
    perMetre: { value: FACADES.map((f) => new Vector2(f.cells[0] / f.width, f.cells[1] / f.height)) },
    evenings: { value: FACADES.flatMap((f) => [...(EVENINGS[f.name] ?? OFFICE)]) },
    trimColour: { value: new Color(ACCENTS[0]) },
    hazeColour: { value: haze },
    zenithColour: { value: new Color('#5f9fcb') },
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>${VERTEX_DECLARE}`)
      .replace('#include <project_vertex>', `#include <project_vertex>${VERTEX}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>${FRAGMENT_DECLARE}`)
      .replace('#include <map_fragment>', FRAGMENT)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>${ROUGHNESS}`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>${METALNESS}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>${NORMAL}`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>${LIGHT}`);
  };
  return material;
}
