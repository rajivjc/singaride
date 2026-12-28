import { MeshLambertMaterial, type Texture } from 'three';
import type { AppModule } from '../../core/module.ts';
import { groundNoise } from '../../look/noise.ts';

/** How bright a lamp makes a white wall close to it. Eyes used to the dark need less of it. */
const LAMP = [1.25, 1.0, 0.68] as const;
const STRENGTH = { morning: 1, dusk: 0.8, night: 0.6 } as const;
const strength = { value: 1 };

/** Old whitewash and worn concrete. `uv` holds the light of the lamps and the share of the day that gets in, from tools/tunnels. */
function create(name: string, noise: Texture): MeshLambertMaterial {
  const material = new MeshLambertMaterial({ name, vertexColors: true });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.groundNoise = { value: noise };
    shader.uniforms.lampStrength = strength;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vLight;\nvarying vec3 vSpot;\nvarying vec3 vFaces;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLight = uv;\nvSpot = position;\nvFaces = abs(normal);');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D groundNoise;\nuniform float lampStrength;\nvarying vec2 vLight;\nvarying vec3 vSpot;\nvarying vec3 vFaces;')
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
        vec2 at = vFaces.y > 0.7 ? vSpot.xz : vec2(vSpot.x - vSpot.z, vSpot.y);
        float stain = texture2D(groundNoise, at * vec2(0.31, 0.13)).r;
        float grain = texture2D(groundNoise, at * 1.7).g;
        diffuseColor.rgb *= (0.62 + 0.62 * stain) * (0.8 + 0.4 * grain);`)
      .replace('#include <lights_fragment_end>', /* glsl */ `#include <lights_fragment_end>
        reflectedLight.directDiffuse *= vLight.y;
        reflectedLight.indirectDiffuse *= vLight.y;
        totalEmissiveRadiance += diffuseColor.rgb * vLight.x * lampStrength * vec3(${LAMP.map((v) => v.toFixed(2)).join(', ')});`);
  };
  return material;
}

/** Passages under a hill that one can ride through. Tiles come from tools/tunnels. */
export default {
  id: 'tunnels',
  layers: [{ name: 'tunnels', radius: 160 }],
  init(app) {
    const noise = groundNoise();
    for (const name of ['tunnel', 'tunnel-floor']) app.materials.register(name, create(name, noise));
    const adjust = (): void => { strength.value = STRENGTH[app.time.now]; };
    adjust();
    app.events.on('time', adjust);
  },
} satisfies AppModule;
