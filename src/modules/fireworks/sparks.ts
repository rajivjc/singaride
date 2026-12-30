import {
  AdditiveBlending, BufferAttribute, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, Vector2, type Color, type Vector3,
} from 'three';
import { wholePicture } from '../../look/halos.ts';
import { facts } from '../../look/evening.ts';
import { SKY_GLSL } from '../../look/sky.ts';

/** How sparks of one kind fly and look. */
export interface Kind {
  /** Seconds that they burn. */
  life: number;
  /** How quickly the air stops them, and how fast they sink, in metres a second for each second. */
  drag: number;
  sink: number;
  /** Seconds of their way that glow behind them. */
  tail: number;
  /** Metres across. */
  width: number;
  /** How much they glitter before they go out, from 0 to 1. */
  glitter: number;
}

/** Numbers for each spark. The graphics card works out the rest from the time. */
const PARTS = { from: 3, way: 3, tint: 3, fly: 4, look: 3 } as const;
type Part = keyof typeof PARTS;

/**
 * Every spark of the show in one draw. A spark is a streak from where it was a moment ago to where it is
 * now, and flies by itself once it is lit, so nothing has to be worked out for it in each frame.
 */
export class Sparks {
  /** Water mirrors what is called `halos`. */
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  time = 0;
  /** Seconds of the show at which the last spark is out. */
  out = 0;
  private readonly most: number;
  private next = 0;
  private lit = { from: Infinity, to: 0 };
  private readonly parts: Record<Part, InstancedBufferAttribute>;

  constructor(most: number) {
    this.most = most;
    const geometry = new InstancedBufferGeometry();
    // Across, and along from the tail to the head.
    geometry.setAttribute('position', new BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0]), 3));
    geometry.setIndex([0, 2, 1, 1, 2, 3]);
    this.parts = {} as Record<Part, InstancedBufferAttribute>;
    for (const [name, size] of Object.entries(PARTS) as [Part, number][]) {
      const list = new InstancedBufferAttribute(new Float32Array(most * size), size).setUsage(DynamicDrawUsage);
      this.parts[name] = list;
      geometry.setAttribute(name, list);
    }
    // Nothing has been lit: born long ago, and burnt out.
    for (let i = 0; i < most; i++) this.parts.fly.setXYZW(i, -1e4, 0.01, 1, 0);
    geometry.instanceCount = most;
    const uniforms = { time: { value: 0 }, viewHeight: { value: 720 }, eveningFacts: { value: facts } };
    const size = new Vector2();
    this.mesh = new Mesh(geometry, new ShaderMaterial({
      name: 'sparks', transparent: true, depthWrite: false, blending: AdditiveBlending,
      defines: { EVENING: 'true' }, uniforms,
      vertexShader: /* glsl */ `
        uniform float time;
        uniform float viewHeight;
        attribute vec3 from;
        attribute vec3 way;
        attribute vec3 tint;
        // Born, life, drag and sink.
        attribute vec4 fly;
        // Tail, width and glitter.
        attribute vec3 look;
        varying vec3 vLight;
        varying vec2 vAt;
        varying float vLong;
        vec3 spot(float t) {
          float slowed = (1.0 - exp(-fly.z * t)) / fly.z;
          return from + way * slowed - vec3(0.0, fly.w * (t - slowed) / fly.z, 0.0);
        }
        void main() {
          float t = time - fly.x;
          float age = t / fly.y;
          vLight = vec3(0.0);
          vAt = vec2(0.0);
          vLong = 0.0;
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          if (age <= 0.0 || age >= 1.0) return;
          vec4 head = viewMatrix * modelMatrix * vec4(spot(t), 1.0);
          vec4 tail = viewMatrix * modelMatrix * vec4(spot(max(0.0, t - look.x)), 1.0);
          // Whatever has passed the eye is left out, or a streak would lie across the whole picture.
          if (head.z > -2.0 || tail.z > -2.0) return;
          float away = -head.z;
          // Never thinner than a line that stays steady, only dimmer.
          float metre = projectionMatrix[1][1] * 0.5 * viewHeight / away;
          float least = viewHeight / 470.0;
          float pixels = look.y * metre;
          float half_ = max(pixels, least) / metre * 0.5;
          float dim = min(1.0, pixels / least);
          vec2 a = tail.xy / -tail.z;
          vec2 b = head.xy / -head.z;
          vec2 along = b - a;
          float far = length(along);
          along = far > 1e-6 ? along / far : vec2(0.0, 1.0);
          vec4 end = position.y > 0.5 ? head : tail;
          float wide = half_ * (-end.z / away);
          float side = position.y > 0.5 ? 1.0 : -1.0;
          end.xy += (vec2(-along.y, along.x) * position.x + along * side) * wide;
          vLong = far * away / half_;
          vAt = vec2(position.x, position.y > 0.5 ? vLong + 1.0 : -1.0);
          // Lit softly, never at once, and out little by little.
          float glow = smoothstep(0.0, 0.32, t) * (1.0 - age * age * age) * (1.0 - 0.45 * age);
          float beat = fract(sin(dot(way.xy, vec2(12.9898, 78.233))) * 43758.5453);
          glow *= 1.0 - look.z * smoothstep(0.35, 0.7, age) * (0.5 + 0.5 * sin(time * (9.0 + 9.0 * beat) + beat * 40.0));
          // Close to the eye they would cover the view.
          glow *= smoothstep(3.0, 22.0, away) * exp(-away / 3200.0);
          vLight = tint * glow * dim;
          gl_Position = projectionMatrix * end;
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vLight;
        varying vec2 vAt;
        varying float vLong;
        ${SKY_GLSL}
        void main() {
          float d = length(vec2(vAt.x, vAt.y - clamp(vAt.y, 0.0, vLong)));
          if (d >= 1.0) discard;
          float edge = 1.0 - d;
          float along = vLong > 0.5 ? clamp(vAt.y / vLong, 0.0, 1.0) : 1.0;
          float bright = edge * edge * (0.12 + 0.88 * along * along);
          // White-hot in the middle of the head.
          vec3 light = vLight * bright + dot(vLight, vec3(0.3)) * bright * edge * along * along * 0.55;
          gl_FragColor = vec4(light, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.name = 'halos sparks';
    this.mesh.frustumCulled = false;
    // After the sky, or it would be painted over them.
    this.mesh.renderOrder = 11;
    this.mesh.onBeforeRender = (renderer) => {
      const target = renderer.getRenderTarget();
      uniforms.time.value = this.time;
      uniforms.viewHeight.value = (target ? null : wholePicture.height) ?? target?.viewport.w ?? renderer.getDrawingBufferSize(size).y;
    };
  }

  /** `way` is how fast and where to it flies at first, in metres a second, and `late` the seconds until it is lit. */
  light(from: Readonly<Vector3>, way: Readonly<Vector3>, colour: Readonly<Color>, strength: number, kind: Kind, late = 0, life = kind.life): void {
    const i = this.next;
    this.next = (i + 1) % this.most;
    const { parts } = this;
    const born = this.time + late;
    parts.from.setXYZ(i, from.x, from.y, from.z);
    parts.way.setXYZ(i, way.x, way.y, way.z);
    parts.tint.setXYZ(i, colour.r * strength, colour.g * strength, colour.b * strength);
    parts.fly.setXYZW(i, born, life, kind.drag, kind.sink);
    parts.look.setXYZ(i, kind.tail, kind.width, kind.glitter);
    this.out = Math.max(this.out, born + life);
    this.lit.from = Math.min(this.lit.from, i);
    this.lit.to = Math.max(this.lit.to, i + 1);
  }

  /** After the last one of a frame. Only what is new goes to the graphics card, once something is drawn again. */
  send(): void {
    const { from, to } = this.lit;
    if (to === 0) return;
    this.lit = { from: Infinity, to: 0 };
    for (const list of Object.values(this.parts)) {
      list.addUpdateRange(from * list.itemSize, (to - from) * list.itemSize);
      list.needsUpdate = true;
    }
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
