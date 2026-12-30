import {
  AdditiveBlending, BufferGeometry, Color, DynamicDrawUsage, Float32BufferAttribute, Points, ShaderMaterial, Vector2, type BufferAttribute,
} from 'three';
import { SKY_GLSL } from './sky.ts';
import { facts } from './evening.ts';

/** The glow around a lamp. */
export interface Halo {
  x: number;
  y: number;
  z: number;
  /** Metres across, at half brightness about a tenth of that. */
  size: number;
  colour: Color;
  /** For lamps that shine one way: the direction, in radians clockwise from north. */
  heading?: number;
}

/** The largest halo, as a part of the height of what is being drawn. */
export const LARGEST_HALO = 0.16;
/** While a large picture is drawn in pieces, the height of all of it in pixels. */
export const wholePicture: { height: number | null } = { height: null };

const screen = { value: 720 };
/** The largest halo in pixels. */
const largest = { value: 115 };
/** The same for the part of the picture that is being drawn. */
const view = { value: 720 };
const buffer = new Vector2();

function createMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    name: 'halos', transparent: true, depthWrite: false, blending: AdditiveBlending,
    defines: { EVENING: 'true' },
    uniforms: { screenHeight: screen, largest, viewHeight: view, eveningFacts: { value: facts } },
    vertexShader: /* glsl */ `
      uniform float screenHeight;
      uniform float largest;
      uniform float viewHeight;
      attribute vec3 light;
      attribute vec3 shape;
      varying vec3 vLight;
      varying float vCore;
      void main() {
        vec4 seen = viewMatrix * modelMatrix * vec4(position, 1.0);
        float away = max(-seen.z, 0.1);
        // Pulled forward, so that the lamp's own housing doesn't cut it in half.
        seen.xyz *= 1.0 - min(0.35 / away, 0.5);
        gl_Position = projectionMatrix * seen;
        float pixels = shape.x * projectionMatrix[1][1] * 0.5 * viewHeight / away;
        // Never smaller than a dot that stays steady, only dimmer. Never so large that it blinds.
        float least = screenHeight / 240.0;
        gl_PointSize = clamp(pixels, least, largest);
        float dim = min(1.0, pow(pixels / least, 1.2));
        vec2 out2 = normalize(cameraPosition.xz - (modelMatrix * vec4(position, 1.0)).xz + 1e-4);
        float facing = dot(shape.yz, shape.yz) > 0.0 ? smoothstep(-0.05, 0.75, dot(out2, shape.yz)) : 1.0;
        vLight = light * dim * facing * exp(-away / 2600.0);
        vCore = smoothstep(3.0, 14.0, pixels);
        if (dim * facing < 0.004) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vLight;
      varying float vCore;
      ${SKY_GLSL}
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        if (d > 1.0) discard;
        float edge = 1.0 - d;
        // A small dot is all lamp. A large one is a bright middle in a wide, faint glow.
        // The glow has to die away long before its edge, or it reads as a disc.
        float wide = edge * edge * edge * edge * 0.15 + 0.9 * exp(-d * d * 60.0);
        gl_FragColor = vec4(vLight * mix(edge * 1.15, wide, vCore), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}
let material: ShaderMaterial | null = null;

/** Many glows in one draw. List them with `begin`, `add` and `end`, each frame if they move. */
export class Halos {
  readonly points: Points<BufferGeometry, ShaderMaterial>;
  private readonly most: number;
  private count = 0;
  private readonly lists: BufferAttribute[];

  /** Water mirrors halos whose name starts with `halos`. */
  constructor(name: string, most: number) {
    this.most = most;
    const geometry = new BufferGeometry();
    this.lists = ['position', 'light', 'shape'].map((key) => {
      const list = new Float32BufferAttribute(new Float32Array(most * 3), 3).setUsage(DynamicDrawUsage);
      geometry.setAttribute(key, list);
      return list;
    });
    this.points = new Points(geometry, (material ??= createMaterial()));
    this.points.name = `halos ${name}`;
    this.points.frustumCulled = false;
    this.points.visible = false;
    // After the sky, or the sky would be painted over them.
    this.points.renderOrder = 11;
    this.points.onBeforeRender = (renderer) => {
      const target = renderer.getRenderTarget();
      const height = target?.height ?? renderer.getDrawingBufferSize(buffer).y;
      screen.value = (target ? null : wholePicture.height) ?? height;
      largest.value = height * LARGEST_HALO;
      view.value = target?.viewport.w ?? height;
    };
  }

  begin(): void {
    this.count = 0;
  }

  add({ x, y, z, size, colour, heading }: Halo): void {
    if (this.count >= this.most) return;
    const i = this.count++;
    this.lists[0]!.setXYZ(i, x, y, z);
    this.lists[1]!.setXYZ(i, colour.r, colour.g, colour.b);
    this.lists[2]!.setXYZ(i, size, heading === undefined ? 0 : Math.sin(heading), heading === undefined ? 0 : -Math.cos(heading));
  }

  end(): void {
    this.points.geometry.setDrawRange(0, this.count);
    for (const list of this.lists) {
      list.clearUpdateRanges();
      list.addUpdateRange(0, this.count * 3);
      list.needsUpdate = true;
    }
  }
}
