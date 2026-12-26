import { Color, DoubleSide, FrontSide, MeshStandardMaterial, Vector4, type Material, type MeshLambertMaterial } from 'three';
import { createFallMaterial, createFrameMaterial } from '../gardens/materials.ts';
import { PAINT } from '../gardens/shape.ts';
import { ARCH, ARCHES, DOOR, DOORS, GROUND, LINK, LINKS, MIDDLE, OCULUS, TRACK, place } from './layout.ts';

/** Cuts the ways in, and the two holes the train goes through. */
const CUTS = (() => {
  const [ax, az] = place(0, 1);
  const across = `dot(vJewel.xz - vec2(${MIDDLE.map((v) => v.toFixed(2)).join(', ')}), vec2(${(ax - MIDDLE[0]).toFixed(5)}, ${(az - MIDDLE[1]).toFixed(5)}))`;
  return `
    for (int i = 0; i < ${DOORS.length}; i++) {
      if (vJewel.y < ${(GROUND + DOOR.height).toFixed(2)} && distance(vJewel.xz, doors[i].xy) < doors[i].z) discard;
    }
    if (abs(${across} - (${TRACK.across.toFixed(2)})) < ${(TRACK.half + 0.5).toFixed(2)} && abs(vJewel.y - ${(GROUND + TRACK.top + 1.6).toFixed(2)}) < 2.9) discard;
    ${LINKS.map(({ gate: [x, z] }) => `if (abs(vJewel.y - ${(LINK.y + 1.2).toFixed(2)}) < 2.4 && distance(vJewel.xz, vec2(${x.toFixed(2)}, ${z.toFixed(2)})) < ${(LINK.half + 0.35).toFixed(2)}) discard;`).join('\n    ')}`;
})();

/**
 * The roof: a net of white steel with a pane in every triangle. The steel is drawn by the
 * shader, because fourteen thousand bars as models would cost far more. `solid` is for far
 * away, where nothing behind the glass needs drawing.
 */
export function createRoofMaterial(solid = false): MeshStandardMaterial {
  const material = new MeshStandardMaterial({
    name: 'jewel-glass', color: new Color('#5d7f86'), roughness: 0.07, metalness: 0, transparent: !solid, side: solid ? FrontSide : DoubleSide, depthWrite: solid, envMapIntensity: 1.2,
  });
  const doors = { value: DOORS.map((d) => new Vector4(d.x, d.z, DOOR.half + 0.4, 0)) };
  // Panes far away are drawn twice as large.
  const bar = solid ? 0.024 : 0.034;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.doors = doors;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 corner;\nvarying vec3 vCorner;\nvarying float vPale;\nvarying vec3 vJewel;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCorner = corner.xyz;\nvPale = corner.w;\nvJewel = (modelMatrix * vec4(position, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vCorner;
        varying float vPale;
        varying vec3 vJewel;
        uniform vec4 doors[${DOORS.length}];
        float steel;`)
      .replace('void main() {', `#ifdef FOG_EXP2\n${SHOW}\n#endif\nvoid main() {`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        ${CUTS}
        // The roof is open where the arches are.
        if (vPale < 0.97) {
          ${ARCHES.map((d) => `{ vec2 way = vJewel.xz - vec2(${d.x.toFixed(2)}, ${d.z.toFixed(2)}); float side = dot(way, vec2(${(-d.square[1]).toFixed(5)}, ${d.square[0].toFixed(5)})); if (dot(way, vec2(${d.square[0].toFixed(5)}, ${d.square[1].toFixed(5)})) > -24.0 && length(vec2(side / ${ARCH.half.toFixed(1)}, (vJewel.y - ${GROUND.toFixed(1)}) / ${ARCH.height.toFixed(1)})) < 1.0) discard; }`).join('\n          ')}
        }
        float pale = vPale < 0.97 ? step(0.5, vPale) : 0.0;
        // three.js draws both sides of clear glass one after the other, and turns the inner one round to do it.
        #ifdef FLIP_SIDED
          float outer = 0.0;
        #else
          float outer = gl_FrontFacing ? 1.0 : 0.0;
        #endif
        float jewelAway = distance(vJewel, cameraPosition);
        {
          vec3 wide = fwidth(vCorner);
          // Bars are about 17 cm wide. Where they get thinner than a pixel they fade to their average.
          vec3 bars = 1.0 - smoothstep(vec3(${bar}), vec3(${bar}) + wide * 1.2, vCorner);
          bars *= min(vec3(1.0), ${(bar * 2.4).toFixed(3)} / max(wide, vec3(0.0001)));
          steel = max(bars.x, max(bars.y, bars.z));
          float pane = fract(sin(dot(floor(normalize(vNormal) * 40.0), vec3(12.99, 78.23, 37.72))) * 43758.5);
          // From within, daylight makes the glass pale.
          vec3 clear = mix(vec3(0.86, 0.92, 0.94), diffuseColor.rgb * (0.9 + 0.2 * pane), outer);
          // The steel is white. Against the bright sky its shaded underside looks grey.
          diffuseColor.rgb = mix(clear, mix(vec3(0.42, 0.5, 0.6), mix(vec3(0.74), vec3(0.12, 0.127, 0.13), pale), outer), steel);
          float hidden = ${solid ? '1.0' : 'mix(0.3, 0.82, smoothstep(20.0, 210.0, jewelAway))'};
          if (vPale > 0.97) hidden *= 0.75;
          diffuseColor.a = mix(mix(0.2, hidden, outer), 0.97, steel);
          // Printed panes: pale and dull from outside, milky from within.
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.25, 0.265, 0.275) * (0.75 + 0.6 * fract(vPale * 37.0)), pale * (1.0 - steel) * mix(0.3, 1.0, outer));
          diffuseColor.a = mix(diffuseColor.a, max(diffuseColor.a, mix(0.38, 0.9, outer)), pale);
          // Dark ribs lean round the outside, about 10 m apart, and end where the roof levels out.
          vec2 round = vJewel.xz - vec2(${MIDDLE.map((v) => v.toFixed(2)).join(', ')});
          float up = vJewel.y - ${GROUND.toFixed(1)};
          float turns = fract(atan(round.y, round.x) * ${(46 / (2 * Math.PI)).toFixed(4)} - up * 0.055) - 0.5;
          float off = abs(turns) * length(round) * ${((2 * Math.PI) / 46).toFixed(4)};
          float thin = max(length(fwidth(vJewel)), 0.01);
          float rib = (1.0 - smoothstep(0.2, 0.2 + thin, off)) * min(1.0, 0.45 / thin) * outer * step(vPale, 0.97) * (1.0 - smoothstep(24.0, 31.0, up));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.075, 0.08, 0.085), rib);
          diffuseColor.a = mix(diffuseColor.a, 1.0, rib);
        }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.55, max(steel, pale * 0.8));')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        #ifndef FOG_EXP2
          // Within, light from the sky on all sides keeps the steel cool and pale.
          totalEmissiveRadiance += vec3(0.02, 0.04, 0.06) * steel * (1.0 - outer);
        #else
          // The whole building glows from within in the evening.
          totalEmissiveRadiance += vec3(0.5, 0.4, 0.24) * (1.0 - steel) * outer * exp(-max(vJewel.y - ${GROUND.toFixed(1)}, 0.0) / 26.0) * ${solid ? '1.0' : 'smoothstep(40.0, 210.0, jewelAway)'};
          // The funnel over the water takes on the colours of the show.
          totalEmissiveRadiance += jewelShow(0.0) * steel * (1.0 - outer) * 0.7 * exp(-max(distance(vJewel.xz, vec2(${OCULUS.at.map((v) => v.toFixed(1)).join(', ')})) - 6.0, 0.0) / 24.0);
          diffuseColor.rgb *= mix(0.15, 1.0, steel);
          diffuseColor.a = min(diffuseColor.a, mix(${solid ? '1.0' : 'mix(0.16, 0.8, smoothstep(40.0, 210.0, jewelAway))'}, 0.97, steel));
        #endif`)
      .replace('#include <opaque_fragment>', `
        {
          float shine = max(max(reflectedLight.indirectSpecular.r, reflectedLight.indirectSpecular.g), max(reflectedLight.directSpecular.r, reflectedLight.directSpecular.g));
          float grazing = pow(1.0 - clamp(abs(dot(normalize(vViewPosition), normal)), 0.0, 1.0), 3.0) * outer;
          diffuseColor.a = clamp(max(diffuseColor.a, 0.75 * grazing) + shine * 0.5 * outer, 0.0, 1.0);
          // The mirrored sky must not fade with the glass.
          outgoingLight += (reflectedLight.indirectSpecular + reflectedLight.directSpecular) * (1.0 / max(diffuseColor.a, 0.2) - 1.0) * 0.8 * outer;
        }
        #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => `jewel-glass-${solid}`;
  return material;
}

/** The material of the Gardens, and with it stone walls laid in rough courses. */
export function createStoneMaterial(): MeshStandardMaterial {
  const material = createFrameMaterial();
  material.name = 'jewel-frame';
  const before = material.onBeforeCompile.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    before(shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace('if (paintKind == 1) {', `if (paintKind == ${PAINT.stonework}) {
          // Slabs of uneven length in courses 24 cm high, some standing forward of the rest.
          float course = floor(vGarden.y / 0.24);
          float run = (vGarden.x + vGarden.z * 0.7) / (0.7 + 0.5 * gardenHash(vec3(course, 1.0, 2.0))) + 7.3 * gardenHash(vec3(course, 4.0, 8.0));
          vec2 slab = vec2(run, vGarden.y / 0.24);
          vec2 edge = abs(fract(slab) - 0.5);
          vec2 soft = fwidth(slab) + vec2(0.02, 0.06);
          float joint = max(smoothstep(0.5 - soft.x, 0.5, edge.x), smoothstep(0.5 - soft.y, 0.5, edge.y));
          float seen = 1.0 - smoothstep(18.0, 60.0, gardenAway);
          diffuseColor.rgb *= mix(1.0, (0.72 + 0.56 * gardenHash(vec3(floor(slab), 3.0))) * (1.0 - 0.6 * joint), seen);
          diffuseColor.rgb *= 0.85 + 0.3 * gardenNoise(vGarden * 1.7);
        } else if (paintKind == 1) {`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif (vPaintKind > 2.5 && vPaintKind < 3.5) roughnessFactor = 0.8;')
      // The pale floors throw light back up at the ceilings.
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        reflectedLight.indirectDiffuse *= 1.0 + 1.1 * max(0.0, -inverseTransformDirection(normal, viewMatrix).y);`);
  };
  material.customProgramCacheKey = () => 'jewel-frame';
  return material;
}

/** Colours that the water is lit in after dark, one flowing slowly into the next. */
const SHOW = `
  vec3 jewelShow(float y) {
    float t = eveningFacts.y * 0.05 + y * 0.012;
    vec3 a = vec3(0.1, 0.95, 0.5), b = vec3(0.2, 0.45, 1.0), c = vec3(0.75, 0.25, 1.0), d = vec3(1.0, 0.78, 0.5);
    float s = fract(t * 0.25) * 4.0;
    float f = smoothstep(0.35, 1.0, fract(s));
    return s < 1.0 ? mix(a, b, f) : s < 2.0 ? mix(b, c, f) : s < 3.0 ? mix(c, d, f) : mix(d, a, f);
  }`;

/** The waterfall: white water in fine threads, thick enough to hide what is behind it. */
export function createVortexMaterial(): Material {
  const material = createFallMaterial() as MeshLambertMaterial;
  material.name = 'jewel-fall';
  material.color.set('#f6fafb');
  const before = material.onBeforeCompile.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    before(shader, renderer);
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `float jewelWater = 1.0;\n#ifdef FOG_EXP2\n${SHOW}\n#endif\nvoid main() {`)
      .replace('#include <alphatest_fragment>', `#include <alphatest_fragment>
        {
          // Threads of drops, about 15 cm apart, that lengthen and blur as they fall.
          float drop = sqrt(vFall.y + 0.4) * 5.0;
          float close = 1.0 - smoothstep(0.15, 0.6, fwidth(vFall.x * 220.0));
          float thread = mix(0.5, gardenNoise(vec3(vFall.x * 220.0, drop - fallTime * 9.0, 4.0)), close);
          float sheet = gardenNoise(vec3(vFall.x * 30.0, drop * 0.7 - fallTime * 5.0, 6.0));
          jewelWater = 0.45 + 0.5 * thread + 0.35 * sheet;
          diffuseColor.rgb *= 0.55 + 0.45 * jewelWater;
          diffuseColor.a = clamp(diffuseColor.a * 0.45 + 0.1 + 0.75 * thread * thread + 0.25 * sheet, 0.0, 0.9);
        }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        // Daylight comes through the water from all sides.
        totalEmissiveRadiance += vec3(0.07, 0.077, 0.08) * jewelWater;
        #ifdef FOG_EXP2
          totalEmissiveRadiance += jewelShow(vFall.y) * jewelWater * (0.16 + 0.3 * exp(-vFall.y / 6.0));
        #endif`);
  };
  material.customProgramCacheKey = () => 'jewel-fall';
  return material;
}

/** Glass balustrades along the galleries. */
export const createRailMaterial = (): MeshStandardMaterial =>
  new MeshStandardMaterial({ name: 'jewel-rail-glass', color: '#9fb6b4', roughness: 0.1, transparent: true, opacity: 0.22, depthWrite: false, side: DoubleSide });
