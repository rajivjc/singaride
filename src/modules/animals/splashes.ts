import { BufferAttribute, BufferGeometry, Color, NormalBlending, Points, ShaderMaterial } from 'three';
import type { Ring } from './draw.ts';
import { WATER } from './spots.ts';

const DROPS = 640;
const LASTS = 1.6;

/** Drops thrown up where something hits the water, and the rings it leaves. */
export class Splashes {
  readonly points: Points<BufferGeometry, ShaderMaterial>;
  readonly rings: Ring[] = [];
  private readonly from = new BufferAttribute(new Float32Array(DROPS * 4), 4);
  private readonly push = new BufferAttribute(new Float32Array(DROPS * 4), 4);
  private next = 0;
  private now = 0;
  private last = -9;

  constructor() {
    const g = new BufferGeometry();
    // Seconds at birth last. The other has the size in centimetres last.
    g.setAttribute('position', new BufferAttribute(new Float32Array(DROPS * 3), 3));
    this.from.array.fill(-99);
    g.setAttribute('origin', this.from);
    g.setAttribute('push', this.push);
    const material = new ShaderMaterial({
      name: 'splash',
      transparent: true,
      depthWrite: false,
      blending: NormalBlending,
      uniforms: { now: { value: 0 }, tall: { value: 800 }, foam: { value: new Color(0.68, 0.75, 0.76) } },
      vertexShader: /* glsl */ `
        uniform float now;
        uniform float tall;
        attribute vec4 origin;
        attribute vec4 push;
        varying float vFade;
        void main() {
          float age = now - origin.w;
          vec3 at = origin.xyz + push.xyz * age - vec3(0.0, 4.9 * age * age, 0.0);
          vFade = (1.0 - smoothstep(0.5, 1.0, age / ${LASTS.toFixed(1)})) * step(0.0, age) * step(${(WATER - 0.02).toFixed(2)}, at.y);
          vec4 eye = viewMatrix * vec4(at, 1.0);
          gl_Position = vFade > 0.0 ? projectionMatrix * eye : vec4(2.0, 2.0, 2.0, 1.0);
          gl_PointSize = max(1.0, push.w * 0.01 * projectionMatrix[1][1] * tall * 0.5 / max(0.1, -eye.z));
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 foam;
        varying float vFade;
        void main() {
          float r = length(gl_PointCoord - 0.5) * 2.0;
          float a = (1.0 - smoothstep(0.55, 1.0, r)) * 0.8 * vFade;
          if (a < 0.01) discard;
          gl_FragColor = vec4(foam * (1.15 - 0.35 * gl_PointCoord.y), a);
          #include <colorspace_fragment>
        }`,
    });
    this.points = new Points(g, material);
    this.points.name = 'splash';
    this.points.frustumCulled = false;
    this.points.visible = false;
  }

  add(x: number, z: number, size: number): void {
    this.last = this.now;
    this.rings.push({ x, y: WATER, z, age: 0, size: 0.5 + size * 1.5 });
    if (this.rings.length > 20) this.rings.shift();
    const drops = Math.min(130, Math.round(8 + size * 110));
    for (let i = 0; i < drops; i++) {
      const k = this.next;
      this.next = (this.next + 1) % DROPS;
      const a = Math.random() * Math.PI * 2;
      // A crown that leans outwards and a few that go straight up.
      const crown = i % 4 ? 1 : 0.35;
      const up = Math.sqrt(size) * (1.3 + Math.random() * 2.6) * (crown < 1 ? 1.25 : 1);
      const out = Math.sqrt(size) * (0.35 + Math.random() * 1.1) * crown;
      const r = size * 0.18 * Math.random();
      this.from.setXYZW(k, x + Math.cos(a) * r, WATER, z + Math.sin(a) * r, this.now + Math.random() * 0.06);
      this.push.setXYZW(k, Math.cos(a) * out, up, Math.sin(a) * out, (1.4 + Math.random() ** 3 * 6) * (0.6 + size * 0.5));
    }
    this.from.needsUpdate = this.push.needsUpdate = true;
  }

  /** `tall` is the height of the picture in pixels. */
  update(dt: number, tall: number): void {
    this.now += dt;
    for (const r of this.rings) r.age += dt;
    while (this.rings[0] && this.rings[0].age > 4) this.rings.shift();
    this.points.visible = this.now - this.last < LASTS;
    this.points.material.uniforms['now']!.value = this.now;
    this.points.material.uniforms['tall']!.value = tall;
  }
}
