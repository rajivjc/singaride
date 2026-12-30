import { BufferAttribute, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, Vector2, Vector3, type PerspectiveCamera } from 'three';
import { MOVING } from '../../look/cast.ts';

const LINES = 46;
const SPARKS = 26;
/** Seconds that a burst takes. */
const BURST = 0.65;

const middle = new Vector3();

/**
 * What a boost looks like: a burst of gold round whoever has just got it, and lines that rush past at the
 * edges of the picture for as long as it lasts. All of it is flat on the picture and in one draw, which
 * is left out altogether without a boost. The middle stays free.
 */
export class Rush {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private readonly uniforms = {
    time: { value: 0 }, level: { value: 0 }, burst: { value: 1 }, wide: { value: 1 }, heart: { value: new Vector2() }, size: { value: 0.1 },
  };

  constructor() {
    const geometry = new InstancedBufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0]), 3));
    geometry.setIndex([0, 1, 2, 2, 1, 3]);
    // What it is (0 a line, 1 a spark, 2 the ring), which way it goes, and two numbers by chance.
    const parts = Array.from({ length: LINES + SPARKS + 1 }, (_, i) => {
      const chance = (k: number): number => Math.abs(Math.sin((i + 1) * k) * 43758.5453) % 1;
      const [kind, of, many] = i < LINES ? [0, i, LINES] : [1, i - LINES, SPARKS];
      return i === LINES + SPARKS ? [2, 0, 0, 0] : [kind, ((of + chance(12.9)) / many) * 2 * Math.PI, chance(78.2), chance(37.7)];
    });
    geometry.setAttribute('part', new InstancedBufferAttribute(new Float32Array(parts.flat()), 4));
    geometry.instanceCount = parts.length;
    this.mesh = new Mesh(geometry, new ShaderMaterial({
      name: 'boost-rush', transparent: true, depthTest: false, depthWrite: false, side: DoubleSide, uniforms: this.uniforms,
      vertexShader: /* glsl */ `
        uniform float time;
        uniform float level;
        uniform float burst;
        uniform float wide;
        uniform vec2 heart;
        uniform float size;
        attribute vec4 part;
        varying vec4 vColour;
        varying vec3 vAt;
        void main() {
          vec2 way = vec2(cos(part.y), sin(part.y));
          vAt = vec3(position.xy, part.x);
          vColour = vec4(0.0);
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          if (part.x < 0.5) {
            if (level <= 0.0) return;
            // From inside the edge outwards, longer the further out, as on an ellipse that fits the picture.
            float t = fract(time * (1.5 + part.z) + part.w);
            float from = 0.66 + 0.12 * part.z + 0.75 * t * t;
            float to = from + 0.1 + 0.34 * t;
            // Thickness in the same measure on both axes.
            vec2 flat_ = normalize(vec2(way.x * wide, way.y));
            vec2 off = vec2(-flat_.y / wide, flat_.x) * position.x * (0.004 + 0.0055 * part.w) * (0.4 + position.y);
            vColour = vec4(mix(vec3(1.0), vec3(1.0, 0.86, 0.5), part.w), level * 0.85 * smoothstep(0.0, 0.25, t) * position.y);
            gl_Position = vec4(way * mix(from, to, position.y) + off, 0.0, 1.0);
          } else if (burst < 1.0) {
            float out_ = 1.0 - pow(1.0 - burst, 3.0);
            float fades = (1.0 - burst) * (1.0 - burst);
            if (part.x < 1.5) {
              // Metres round the heart of it, as seen on the picture.
              float far = size * (0.7 + (1.6 + 1.8 * part.z) * out_);
              float long_ = size * (0.25 + 0.9 * (1.0 - burst)) * (0.5 + part.w);
              vec2 at = way * (far + long_ * position.y) + vec2(-way.y, way.x) * position.x * size * 0.055 * (1.0 - 0.7 * burst);
              vColour = vec4(mix(vec3(1.0, 0.72, 0.1), vec3(1.0, 0.95, 0.7), part.w), min(1.0, fades * 1.6));
              gl_Position = vec4(heart + at / vec2(wide, 1.0), 0.0, 1.0);
            } else {
              vec2 at = vec2(position.x, position.y * 2.0 - 1.0) * size * (0.9 + 2.3 * out_);
              vColour = vec4(1.0, 0.77, 0.18, fades);
              gl_Position = vec4(heart + at / vec2(wide, 1.0), 0.0, 1.0);
            }
          }
        }`,
      fragmentShader: /* glsl */ `
        varying vec4 vColour;
        varying vec3 vAt;
        void main() {
          float much = vColour.a;
          if (vAt.z > 1.5) {
            float r = length(vec2(vAt.x, vAt.y * 2.0 - 1.0));
            much *= smoothstep(0.78, 0.9, r) * (1.0 - smoothstep(0.92, 1.0, r));
          } else much *= 1.0 - vAt.x * vAt.x;
          gl_FragColor = vec4(vColour.rgb, much);
        }`,
    }));
    this.mesh.name = 'boost-rush';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1000;
    this.mesh.layers.set(MOVING);
    this.mesh.visible = false;
  }

  /** Somebody has just got one. */
  burst(): void {
    this.uniforms.burst.value = 0;
  }

  /** `level` is how strong the boost is, from 0 to 1, and `at` the middle of whoever has it. With `calm` there are no lines and nothing flies about. */
  update(dt: number, level: number, at: Readonly<{ x: number; y: number; z: number }>, high: number, camera: PerspectiveCamera, calm: boolean): void {
    const { uniforms: u, mesh } = this;
    u.time.value = (u.time.value + dt) % 1000;
    u.level.value = calm ? 0 : level;
    u.burst.value = calm ? 1 : Math.min(1, u.burst.value + dt / BURST);
    mesh.visible = u.level.value > 0 || u.burst.value < 1;
    if (!mesh.visible) return;
    u.wide.value = camera.aspect;
    middle.set(at.x, at.y + high, at.z);
    const away = Math.max(2, middle.distanceTo(camera.position));
    middle.project(camera);
    // From the saddle it is all round the eye.
    const seen = middle.z < 1 && Math.abs(middle.x) < 1 && Math.abs(middle.y) < 1;
    u.heart.value.set(seen ? middle.x : 0, seen ? middle.y : -0.25);
    u.size.value = seen ? Math.min(0.3, 1.5 / (away * Math.tan((camera.fov * Math.PI) / 360))) : 0.25;
  }

  hide(): void {
    this.uniforms.burst.value = 1;
    this.mesh.visible = false;
  }
}
