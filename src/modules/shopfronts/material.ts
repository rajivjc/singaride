import { Color, DataTexture, MeshStandardMaterial, SRGBColorSpace, Vector4, type Texture } from 'three';
import { BOARD_GREY, FINISH, FINISHES, INKS, KIND, PEOPLE, ROOMS, ROOM_SPAN, ROOM_VARIANTS, SHEET, STEP, backCell, furnitureCell, sideCell, wideCell, type Cell } from './atlas.ts';

/** A cell as offset and size in texture coordinates, with v upwards. */
const area = ([x, y, w, h]: Cell): Vector4 => new Vector4(x / SHEET, 1 - (y + h) / SHEET, w / SHEET, h / SHEET);
const n = ROOMS.length;
const linear = (hex: string): string => { const c = new Color(hex); return `vec3(${[c.r, c.g, c.b].map((v) => v.toFixed(4)).join(', ')})`; };
const grey = new Color().setRGB(BOARD_GREY, BOARD_GREY, BOARD_GREY, SRGBColorSpace).r;

const VERTEX_DECLARE = `
attribute vec3 color;
varying vec2 vPicture;
varying vec3 vPart;
flat varying vec3 vStep;
varying vec3 vSpot;
varying vec3 vOut;
`;
const VERTEX = `
  vStep = floor(color / ${STEP.toFixed(1)} + 0.001);
  vPart = color - vStep * ${STEP.toFixed(1)};
  vPicture = uv;
  vSpot = (modelMatrix * vec4(transformed, 1.0)).xyz;
  vOut = mat3(modelMatrix) * normal;
`;

const FRAGMENT_DECLARE = `
uniform sampler2D sheet;
uniform vec4 backs[${n}];
uniform vec4 sides[${n}];
uniform vec4 furniture[${n}];
uniform vec4 floors[${n}];
uniform vec4 ceilings[${n}];
uniform vec4 people;
const vec3 wallTints[${ROOM_VARIANTS}] = vec3[](vec3(1.0), vec3(0.80, 0.93, 0.98), vec3(1.0, 0.84, 0.62), vec3(0.82, 0.95, 0.78), vec3(1.0, 0.80, 0.74), vec3(0.90, 0.86, 0.80));
const vec3 inks[${Object.keys(INKS).length}] = vec3[](${Object.values(INKS).map(linear).join(', ')});
varying vec2 vPicture;
varying vec3 vPart;
flat varying vec3 vStep;
varying vec3 vSpot;
varying vec3 vOut;
vec3 shopGlow;
float shopRough;
float shopMetal;

/**
 * The grain is how many of the picture's own pixels one on the screen covers, across and
 * up. The level is worked out by hand, because corners inside a room would otherwise
 * show as seams. Where the picture is shown larger than it is, its pixels get crisp
 * edges instead of running into each other, so shelves and boxes stay sharp up close.
 */
vec4 lookUp(vec4 cell, vec2 at, vec2 grain) {
  // The stand-in, and the sheet on a phone, have fewer pixels than the sheet was painted with.
  float across = float(textureSize(sheet, 0).x);
  grain *= across / ${SHEET.toFixed(1)};
  vec2 p = (cell.xy + clamp(at, 0.004, 0.996) * cell.zw) * across;
  vec2 edge = floor(p + 0.5);
  p = edge + clamp((p - edge) / clamp(grain, 0.05, 1.0), -0.5, 0.5);
  return textureLod(sheet, p / across, max(0.0, 0.5 * log2(max(grain.x * grain.y, 0.001))));
}

/** What is seen through an opening, from where the line of sight enters it. */
vec3 seeInside(int room, int variant, vec3 size, vec2 enter, vec3 sight, vec2 pixel, float away) {
  // Some owners put yellow bulbs in, whatever the trade.
  bool warm = ceilings[room].w > 0.5 || variant == 2 || variant == 4;
  // Pixels of a picture 4 m wide and 3 m tall for each metre of the opening, and for one of the screen there.
  const vec2 fine = vec2(${(397 / 4).toFixed(1)}, ${(288 / 3).toFixed(1)});
  vec2 near = pixel * fine;
  float spread = length(pixel);
  vec3 way = sight + vec3(1e-5);
  vec3 to = (step(0.0, way) * size - vec3(enter, 0.0)) / way;
  float t = min(to.x, min(to.y, to.z));
  vec3 hit = vec3(enter, 0.0) + way * t;
  vec3 at = hit / size;
  vec3 c;
  // Lobbies are high and wide, so their walls repeat the picture instead of stretching it.
  bool lobby = room >= ${ROOMS.findIndex((r) => r.name === 'lobby')};
  if (lobby) {
    float times = max(1.0, floor(size.x / 4.0 + 0.5));
    at = vec3(t == to.z ? fract((variant % 2 == 1 ? 1.0 - at.x : at.x) * times) : at.x, min(hit.y / 3.0, 1.0), t == to.x ? fract(hit.z / 4.0) : at.z);
  }
  // A pixel covers more the further back the wall is.
  vec2 there = near * (1.0 + t / away);
  vec2 stretch = lobby ? vec2(1.0) : vec2(4.0, 3.0) / size.xy;
  if (t == to.z) c = lookUp(backs[room], at.xy, there * stretch).rgb * wallTints[variant];
  else if (t == to.x) c = lookUp(sides[room], vec2(way.x > 0.0 ? 1.0 - at.z : at.z, at.y), vec2(there.y * (lobby ? 1.0 : 4.0 / size.z) / max(abs(way.x), 0.1), there.y * stretch.y)).rgb * wallTints[variant] * 0.82;
  else if (way.y < 0.0) {
    c = floors[room].rgb;
    float checks = floors[room].w;
    if (checks > 0.0) {
      vec2 tile = hit.xz / checks;
      float odd = mod(floor(tile.x) + floor(tile.y), 2.0);
      float blur = smoothstep(0.3, 1.2, spread * 3.0 / checks);
      c *= mix(mix(0.62, 1.1, odd), 0.86, blur);
    }
  } else {
    c = ceilings[room].rgb * (warm ? vec3(0.78, 0.68, 0.52) : vec3(0.75));
    // Strip lamps or round ones, in rows going back.
    vec2 grid = vec2(hit.x / size.x * 2.0, hit.z / 1.9);
    vec2 cell = abs(fract(grid) - 0.5) * vec2(size.x / 2.0, 1.9);
    float lamp = ceilings[room].w > 0.5 ? step(length(cell), 0.16) : step(cell.x, 0.6) * step(cell.y, 0.07);
    c = mix(c, warm ? vec3(2.3, 1.75, 1.05) : vec3(2.1, 2.1, 2.0), lamp);
  }
  // Someone at the back of the shop, behind the furniture, where a flat figure isn't noticed.
  float far = size.z * 0.8;
  vec2 stand = enter + way.xy * far / way.z;
  float beside = stand.x - size.x * (variant % 2 == 1 ? 0.32 : 0.66);
  if (far / way.z < t && abs(beside) < 0.33 && stand.y > 0.0 && stand.y < 1.9) {
    float who = float((variant * 5 + room * 7) % ${PEOPLE});
    vec4 figure = lookUp(people, vec2((who * 0.66 + 0.35 + beside) / 4.0, stand.y / 3.0), near * (1.0 + far / way.z / away));
    c = mix(c, figure.rgb, smoothstep(0.35, 0.65, figure.a));
    hit.z = mix(hit.z, far, step(0.5, figure.a));
  }
  // Furniture, cut out like stage scenery. Pictures are 4 m wide and 3 m tall.
  for (int row = 1; row >= 0; row--) {
    // Only places to eat have a second row. It shows the picture's right-hand table.
    if (row == 1 && room > ${ROOMS.findIndex((r) => r.name === 'eatery')}) continue;
    float deep = size.z * (row == 1 ? 0.66 : 0.34);
    float u = deep / way.z;
    if (u >= t) continue;
    vec2 p = enter + way.xy * u;
    float across = (p.x - size.x * 0.5) / 4.0;
    across = row == 1 ? 0.6 + abs(across) : 0.5 + (variant % 2 == 1 ? -across : across);
    if (across < 0.0 || across > (row == 1 ? 0.93 : 1.0) || p.y > 3.0) continue;
    vec4 thing = lookUp(furniture[room], vec2(across, p.y / 3.0), near * (1.0 + u / away));
    c = mix(c, thing.rgb * (row == 1 ? 0.86 : 1.0), smoothstep(0.35, 0.65, thing.a));
    hit.z = mix(hit.z, deep, step(0.5, thing.a));
  }
  // Corners and the top of the walls get less light.
  vec2 gap = min(hit.xy, size.xy - hit.xy);
  float corner = (0.62 + 0.38 * smoothstep(0.0, 0.8, gap.x)) * (0.70 + 0.30 * smoothstep(0.0, 0.7, gap.y));
  if (t == to.z || t == to.x) c *= corner;
  // Daylight fades away from the door, and the lamps keep the back of the room alive.
  vec3 lamps = warm ? vec3(0.50, 0.36, 0.21) : vec3(0.36, 0.38, 0.36);
  lamps *= mix(1.15, 0.5, smoothstep(0.35, 1.0, hit.z / size.z));
#ifdef FOG_EXP2
  return c * lamps * 1.9;
#else
  return c * (lamps + vec3(0.52, 0.52, 0.50) * exp(-hit.z * 0.7));
#endif
}
`;

const FRAGMENT = `
  int shopKind = int(vStep.x + 0.5);
  shopGlow = vec3(0.0);
  shopRough = 0.85;
  shopMetal = 0.0;
  if (shopKind >= ${KIND.room}) {
    vec3 size = max(vPart * ${ROOM_SPAN.toFixed(1)}, vec3(0.1));
    vec3 outward = normalize(vOut);
    vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), outward));
    vec3 look = vSpot - cameraPosition;
    float away = length(look);
    look /= away;
    vec3 sight = vec3(dot(look, right), look.y, max(-dot(look, outward), 0.02));
    vec2 enter = clamp(vPicture, vec2(0.0), size.xy);
    vec2 pixel = max(fwidth(vPicture) * 0.8, vec2(0.0003));
    shopGlow = seeInside(int(vStep.y + 0.5), int(vStep.z + 0.5), size, enter, sight, pixel, away) * shopLight;
    diffuseColor.rgb = vec3(0.0);
    if (shopKind == ${KIND.glazedRoom}) {
      shopGlow *= 0.86;
      shopRough = 0.06;
    }
  } else {
    float letters = 0.0;
    vec3 paint = pow(clamp(vPart, 0.0, 1.0), vec3(2.2));
    int finish = int(vStep.y + 0.5);
    int ink = finish / ${FINISHES};
    finish -= ink * ${FINISHES};
    if (shopKind == ${KIND.art}) {
      vec3 seen = texture2D(sheet, vPicture).rgb;
      // On a sign, dark grey is the board and white the lettering.
      if (ink > 0) {
        letters = clamp((seen.g - ${(grey * 1.5).toFixed(3)}) * ${(1 / (0.92 - grey * 1.5)).toFixed(3)}, 0.0, 1.0);
        paint = mix(paint * min(seen.g * ${(1 / grey).toFixed(3)}, 1.5), inks[ink - 1], letters);
      } else paint *= seen;
    }
    diffuseColor.rgb = paint;
    if (finish == ${FINISH.gloss}) shopRough = 0.5;
    if (finish == ${FINISH.metal}) { shopRough = 0.42; shopMetal = 0.6; }
    shopGlow = paint * vStep.z * 0.1;
#ifdef FOG_EXP2
    // Some signs have lights inside their letters. A small warm lamp shines on the others.
    if (ink > 0) shopGlow = vStep.z > 0.5 ? paint * mix(0.25 * (vStep.z - 1.0), 1.1, letters) : paint * vec3(0.52, 0.40, 0.25);
    else shopGlow *= 3.0;
#endif
  }
`;

/**
 * One material for everything on the ground floor, so each tile is one draw.
 * atlas.ts explains how the tile's colours choose between paint, pictures and rooms.
 */
export function createShopMaterial(): { material: MeshStandardMaterial; show(texture: Texture): void } {
  // Plain until the picture has arrived.
  const blank = new DataTexture(new Uint8Array([150, 140, 125, 255]), 1, 1);
  blank.colorSpace = SRGBColorSpace;
  blank.needsUpdate = true;
  const sheet: { value: Texture } = { value: blank };
  const tone = (hex: string, w: number): Vector4 => {
    const c = new Color(hex);
    return new Vector4(c.r, c.g, c.b, w);
  };
  const uniforms = {
    sheet,
    shopLight: { value: 1 },
    backs: { value: ROOMS.map((_, i) => area(backCell(i))) },
    sides: { value: ROOMS.map((_, i) => area(sideCell(i))) },
    people: { value: area(wideCell('people')) },
    furniture: { value: ROOMS.map((_, i) => area(furnitureCell(i))) },
    floors: { value: ROOMS.map((r) => tone(r.floor, r.checks)) },
    ceilings: { value: ROOMS.map((r) => tone(r.ceiling, r.lamp === 'warm' ? 1 : 0)) },
  };
  const material = new MeshStandardMaterial({ name: 'shopfront', envMapIntensity: 1 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>${VERTEX_DECLARE}`)
      .replace('#include <project_vertex>', `#include <project_vertex>${VERTEX}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float shopLight;${FRAGMENT_DECLARE}`)
      .replace('#include <map_fragment>', FRAGMENT)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = shopRough;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n  metalnessFactor = shopMetal;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += shopGlow;');
  };
  material.customProgramCacheKey = () => 'shopfront';

  return {
    material,
    show(texture) {
      sheet.value.dispose();
      sheet.value = texture;
    },
  };
}
