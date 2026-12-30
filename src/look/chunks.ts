import { ShaderChunk } from 'three';
import { EVENING_GLSL, EVENING_LIGHT_GLSL, installEvening } from './evening.ts';
import { OPENNESS_GLSL, installOpenness } from './openness.ts';
import { pictures } from './lamps.ts';
import { skyLight } from './light.ts';
import { SKY_GLSL } from './sky.ts';

/**
 * Changes to three.js's shared shader code, so every material gets the same air
 * and shadows without having to ask for them. Any material with `fog` on and the
 * usual `#include`s works, including ones with their own `onBeforeCompile`.
 */

/** Metres over which about two thirds of the light is lost to haze. */
const HAZE_LENGTH = 6500;

/** Sky light on a surface, from nine numbers per colour (order 2 spherical harmonics). */
function skyLightGlsl(): string {
  const c = skyLight().coefficients.map((v) => `vec3(${v.toArray().map((n) => n.toFixed(5)).join(', ')})`);
  return `vec3 dayLight(vec3 n) {
    return max(vec3(0.0),
      ${c[0]} * 0.886227
      + 2.0 * 0.511664 * (${c[1]} * n.y + ${c[2]} * n.z + ${c[3]} * n.x)
      + 2.0 * 0.429043 * (${c[4]} * n.x * n.y + ${c[5]} * n.y * n.z + ${c[7]} * n.x * n.z)
      + ${c[6]} * (0.743125 * n.z * n.z - 0.247708)
      + ${c[8]} * 0.429043 * (n.x * n.x - n.y * n.y));
  }`;
}

/**
 * Shadow edges blurred the same way at every pixel. three.js turns its few
 * samples by a random angle instead, which leaves speckles on thin shadows.
 * Each `texture` here blends four shadow pixels, placed so the weights add up to
 * a smooth slope: 5 pixels wide close to the rider, 3 further away.
 */
const SHADOW_GLSL = `
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
  float softShadow( sampler2DShadow map, vec2 size, vec3 at ) {
    vec2 pixel = at.xy * size;
    vec2 corner = floor( pixel + 0.5 );
    vec2 f = pixel + 0.5 - corner;
    corner -= 0.5;
    vec2 wa = 4.0 - 3.0 * f;
    vec2 wc = 1.0 + 3.0 * f;
    vec2 a = ( corner + ( 3.0 - 2.0 * f ) / wa - 2.0 ) / size;
    vec2 b = ( corner + ( 3.0 + f ) / 7.0 ) / size;
    vec2 c = ( corner + f / wc + 2.0 ) / size;
    // The corners and the middle first. If they agree, no edge runs through here and the rest would too.
    float aa = texture( map, vec3( a.x, a.y, at.z ) );
    float ca = texture( map, vec3( c.x, a.y, at.z ) );
    float bb = texture( map, vec3( b.x, b.y, at.z ) );
    float ac = texture( map, vec3( a.x, c.y, at.z ) );
    float cc = texture( map, vec3( c.x, c.y, at.z ) );
    float agree = aa + ca + bb + ac + cc;
    if ( agree < 0.001 ) return 0.0;
    if ( agree > 4.999 ) return 1.0;
    return ( wa.y * ( wa.x * aa + 7.0 * texture( map, vec3( b.x, a.y, at.z ) ) + wc.x * ca )
      + 7.0 * ( wa.x * texture( map, vec3( a.x, b.y, at.z ) ) + 7.0 * bb + wc.x * texture( map, vec3( c.x, b.y, at.z ) ) )
      + wc.y * ( wa.x * ac + 7.0 * texture( map, vec3( b.x, c.y, at.z ) ) + wc.x * cc ) ) / 144.0;
  }
  float crispShadow( sampler2DShadow map, vec2 size, vec3 at ) {
    vec2 pixel = at.xy * size;
    vec2 corner = floor( pixel + 0.5 );
    vec2 f = pixel + 0.5 - corner;
    corner -= 0.5;
    vec2 wa = 3.0 - 2.0 * f;
    vec2 wb = 1.0 + 2.0 * f;
    vec2 a = ( corner + ( 2.0 - f ) / wa - 1.0 ) / size;
    vec2 b = ( corner + f / wb + 1.0 ) / size;
    return ( wa.y * ( wa.x * texture( map, vec3( a.x, a.y, at.z ) ) + wb.x * texture( map, vec3( b.x, a.y, at.z ) ) )
      + wb.y * ( wa.x * texture( map, vec3( a.x, b.y, at.z ) ) + wb.x * texture( map, vec3( b.x, b.y, at.z ) ) ) ) / 16.0;
  }
#endif`;

let installed = false;

function swap(chunk: keyof typeof ShaderChunk, from: string, to: string): void {
  if (!ShaderChunk[chunk].includes(from)) throw new Error(`three.js has changed its "${chunk}" shader`);
  ShaderChunk[chunk] = ShaderChunk[chunk].replace(from, () => to);
}

/** Call before the first material is compiled. */
export function installChunks(viewDistance: number): void {
  if (installed) return;
  installed = true;
  installEvening(pictures.near.texture, pictures.far.texture);
  installOpenness();

  // Haze takes the colour of the sky behind, so distant towers melt into it
  // and the edge of the loaded map can't be seen.
  ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vToSurface;\n#endif';
  ShaderChunk.fog_vertex = `#ifdef USE_FOG
    vToSurface = (vec4(mvPosition.xyz, 0.0) * viewMatrix).xyz;
  #endif`;
  ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG
    varying vec3 vToSurface;
    ${SKY_GLSL}
    vec3 addHaze(vec3 colour) {
      float away = length(vToSurface);
      vec3 dir = vToSurface / away;
      // Thicker near the ground than up among the towers.
      float height = max(cameraPosition.y + vToSurface.y * 0.5, 0.0);
      float haze = 1.0 - exp(-away / ${HAZE_LENGTH.toFixed(1)} * exp(-height / 450.0));
      float edge = smoothstep(${(viewDistance * 0.72).toFixed(1)}, ${(viewDistance * 0.94).toFixed(1)}, away);
      return mix(colour, clearSky(dir), max(haze, edge));
    }
  #endif`;
  ShaderChunk.fog_fragment = '';
  ShaderChunk.tonemapping_fragment = `
    #ifdef USE_FOG
      gl_FragColor.rgb = addHaze(gl_FragColor.rgb);
    #endif
    ${ShaderChunk.tonemapping_fragment}`;

  // Film-like contrast, with a little colour put back that it takes out.
  swap(
    'tonemapping_pars_fragment',
    'vec3 CustomToneMapping( vec3 color ) { return color; }',
    `vec3 CustomToneMapping( vec3 color ) {
      color = ACESFilmicToneMapping( color );
      vec3 grey = vec3( dot( color, vec3( 0.2126, 0.7152, 0.0722 ) ) );
      if ( EVENING ) return saturate( mix( grey, color, 1.14 ) );
      // Richer leaves, tiles and plaster. Paint and cloth never look as strong in a photo as
      // pure colours do on a screen, so they get little of it.
      float most = max( color.r, max( color.g, color.b ) );
      float strong = ( most - min( color.r, min( color.g, color.b ) ) ) / max( most, 0.001 );
      return saturate( mix( grey, color, 1.26 - 0.3 * strong * strong ) );
    }`,
  );

  // The second comes before everything else in a fragment shader, but not in every kind of picture.
  for (const chunk of ['common', 'tonemapping_pars_fragment'] as const) ShaderChunk[chunk] = `${EVENING_GLSL}\n${ShaderChunk[chunk]}`;

  ShaderChunk.shadowmap_pars_fragment += `\n${SHADOW_GLSL}\n`;

  // The directional lights are one sun with a shadow map for each distance.
  // Light it once. Still things are in the sharpest of the later maps that covers the
  // point. The first has only moving things, so its shade comes on top.
  const begin = ShaderChunk.lights_fragment_begin;
  const start = begin.indexOf('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )');
  const end = begin.indexOf('#if ( NUM_RECT_AREA_LIGHTS > 0 )');
  if (start < 0 || end < start) throw new Error('three.js has changed its "lights_fragment_begin" shader');
  ShaderChunk.lights_fragment_begin = `${begin.slice(0, start)}
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
  getDirectionalLightInfo( directionalLights[ 0 ], directLight );
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
    if ( receiveShadow && dot( geometryNormal, directLight.direction ) > 0.0 ) {
      float sunlight = 1.0;
      float left = 1.0;
      #pragma unroll_loop_start
      for ( int i = 1; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
        if ( left > 0.0 ) {
          vec3 inMap = abs( vDirectionalShadowCoord[ i ].xyz * 2.0 - 1.0 );
          float covers = 1.0 - smoothstep( 0.86, 0.98, max( inMap.x, inMap.y ) );
          if ( covers > 0.0 ) {
            vec3 at = vDirectionalShadowCoord[ i ].xyz + vec3( 0.0, 0.0, directionalLightShadows[ i ].shadowBias );
            #if UNROLLED_LOOP_INDEX < 2
              float lit = softShadow( directionalShadowMap[ i ], directionalLightShadows[ i ].shadowMapSize, at );
            #else
              float lit = crispShadow( directionalShadowMap[ i ], directionalLightShadows[ i ].shadowMapSize, at );
            #endif
            sunlight -= left * covers * ( 1.0 - lit );
            left *= 1.0 - covers;
          }
        }
      }
      #pragma unroll_loop_end
      // In the shade of a building, what moves can't make it any darker.
      if ( sunlight > 0.0 ) {
        vec3 inMap = abs( vDirectionalShadowCoord[ 0 ].xyz * 2.0 - 1.0 );
        float covers = 1.0 - smoothstep( 0.86, 0.98, max( inMap.x, inMap.y ) );
        if ( covers > 0.0 ) {
          vec3 at = vDirectionalShadowCoord[ 0 ].xyz + vec3( 0.0, 0.0, directionalLightShadows[ 0 ].shadowBias );
          float lit = softShadow( directionalShadowMap[ 0 ], directionalLightShadows[ 0 ].shadowMapSize, at );
          sunlight = min( sunlight, 1.0 - covers * ( 1.0 - lit ) );
        }
      }
      directLight.color *= sunlight;
    }
  #endif
  RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif

${begin.slice(end)}`;

  // Sky light depends on which way a surface faces, so shaded walls aren't flat.
  ShaderChunk.lights_pars_begin += `
${EVENING_LIGHT_GLSL}
${skyLightGlsl()}
${OPENNESS_GLSL}
  vec3 skyLight(vec3 n) { return EVENING ? eveningLight(n) : dayLight(n); }\n`;
  swap(
    'lights_fragment_begin',
    'vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );',
    `vec3 facingWay = transformNormalByInverseViewMatrix( geometryNormal, viewMatrix );
    vec3 irradiance = getAmbientLightIrradiance( ambientLightColor ) + skyLight( facingWay );
    float openHere = 1.0;
    #ifdef USE_FOG
      if ( EVENING ) irradiance += lampLight( cameraPosition + vToSurface, facingWay );
      else {
        openHere = openness( cameraPosition + vToSurface, facingWay );
        irradiance *= openHere;
      }
    #endif`,
  );

  // skyLight() already lights every surface. The environment
  // map is only for reflections, or shiny materials would be lit twice.
  swap('lights_fragment_maps', 'irradiance += getIBLIrradiance( geometryNormal );', '');
  // What can't see the sky doesn't mirror it either.
  swap('lights_fragment_maps', 'radiance += iblRadiance;', `#if defined( USE_FOG ) && defined( RE_IndirectDiffuse )
    iblRadiance *= openHere;
  #endif
  radiance += iblRadiance;`);
}
