import {
  AddEquation, Color, CustomBlending, DoubleSide, DynamicDrawUsage, HalfFloatType, InstancedBufferAttribute, InstancedBufferGeometry,
  LinearFilter, Mesh, NoBlending, OneFactor, PlaneGeometry, PerspectiveCamera, Scene, ShaderMaterial, WebGLRenderTarget, type WebGLRenderer,
} from 'three';
import { lampAreas } from './evening.ts';

/**
 * The light of every lamp around, without a single light source in three.js: that
 * would make each pixel add up hundreds of them. Instead all lamps are painted as soft
 * pools into two small pictures seen from above, and each pixel reads one of them once.
 * What a frame costs hardly depends on how many lamps there are: those that stay put are
 * painted only now and then, and each frame copies that and adds the moving ones.
 */
const NEAR = { reach: 230, size: 640, step: 24 };
const FAR = { reach: 1500, size: 512, step: 160 };

/** A round pool, or a beam from a vehicle's lamps. */
export interface Pool {
  x: number;
  z: number;
  /** World height the light reaches up to. */
  top: number;
  /** Metres at which it has dropped to a quarter. A beam is about four times as long as this. */
  radius: number;
  /** Linear light. About 1 is right under a street lamp. */
  colour: Color;
  /** For a beam: the way it points, in radians clockwise from north. */
  heading?: number;
}

/** How many times its radius a pool is drawn. */
const SPREAD = 3;

class Pools {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private readonly at: InstancedBufferAttribute;
  private readonly colour: InstancedBufferAttribute;
  private readonly aim: InstancedBufferAttribute;
  private readonly most: number;
  private count = 0;

  constructor(material: ShaderMaterial, most: number) {
    this.most = most;
    const geometry = new InstancedBufferGeometry();
    const plane = new PlaneGeometry(2, 2);
    geometry.setAttribute('position', plane.getAttribute('position'));
    geometry.setIndex(plane.index);
    const list = (size: number): InstancedBufferAttribute => new InstancedBufferAttribute(new Float32Array(most * size), size).setUsage(DynamicDrawUsage) as InstancedBufferAttribute;
    geometry.setAttribute('at', (this.at = list(4)));
    geometry.setAttribute('light', (this.colour = list(3)));
    geometry.setAttribute('aim', (this.aim = list(2)));
    this.mesh = new Mesh(geometry, material);
    this.mesh.frustumCulled = false;
  }

  begin(): void {
    this.count = 0;
  }

  add({ x, z, radius, top, colour, heading }: Pool): void {
    if (this.count >= this.most) return;
    const i = this.count++;
    this.at.setXYZW(i, x, z, radius, top);
    this.colour.setXYZ(i, colour.r, colour.g, colour.b);
    this.aim.setXY(i, heading === undefined ? 0 : Math.sin(heading), heading === undefined ? 0 : -Math.cos(heading));
  }

  end(): void {
    this.mesh.geometry.instanceCount = this.count;
    this.mesh.visible = this.count > 0;
    for (const list of [this.at, this.colour, this.aim]) {
      list.clearUpdateRanges();
      list.addUpdateRange(0, this.count * list.itemSize);
      list.needsUpdate = true;
    }
  }
}

export interface Lamps {
  /** Lamps that stay put. Listed again with `begin`, `add` and `end` when they change. */
  still: Pick<Pools, 'begin' | 'add' | 'end'>;
  /** Listed afresh in every frame. */
  moving: Pick<Pools, 'begin' | 'add' | 'end'>;
  /** Has the browser start on the shader, which is not in the scene. */
  prepare(renderer: WebGLRenderer): void;
  /** Paints them with at least one lamp, however dark, so that the graphics card has done it all once. */
  rehearse(renderer: WebGLRenderer): void;
  /** Paints the pictures. Call in every frame of the evening, before drawing. */
  paint(renderer: WebGLRenderer, x: number, z: number): void;
}

const target = (size: number): WebGLRenderTarget => {
  const made = new WebGLRenderTarget(size, size, { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false });
  // three.js refuses to hand such pictures to every material by itself. They are shared on purpose.
  Object.assign(made.texture, { isRenderTargetTexture: false });
  return made;
};
/** The near picture with only the lamps that stay put. */
const stillNear = target(NEAR.size);
export const pictures = { near: target(NEAR.size), far: target(FAR.size) };

function createLamps(): Lamps {
  const area = { value: lampAreas.near };
  const material = new ShaderMaterial({
    name: 'lamp-pools', depthTest: false, depthWrite: false, transparent: true,
    // Turning a beam the way it points also turns it over.
    side: DoubleSide,
    blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneFactor,
    uniforms: { area },
    vertexShader: /* glsl */ `
      uniform vec4 area;
      attribute vec4 at;
      attribute vec3 light;
      attribute vec2 aim;
      varying vec2 vOff;
      varying vec3 vLight;
      varying float vTop;
      varying float vBeam;
      void main() {
        vBeam = dot(aim, aim);
        vLight = light;
        vTop = at.w;
        vec2 off;
        if (vBeam > 0.0) {
          vOff = vec2((position.y * 0.5 + 0.5) * 4.0, position.x * 1.3);
          off = aim * vOff.x + vec2(-aim.y, aim.x) * vOff.y;
        } else {
          vOff = position.xy * ${SPREAD.toFixed(1)};
          off = vOff;
        }
        gl_Position = vec4((at.xy + off * at.z - area.xy) / area.z, 0.0, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vOff;
      varying vec3 vLight;
      varying float vTop;
      varying float vBeam;
      void main() {
        float strength;
        if (vBeam > 0.0) {
          float wide = 0.16 + 0.24 * vOff.x;
          strength = exp(-vOff.y * vOff.y / (wide * wide)) * smoothstep(0.0, 0.7, vOff.x) * (1.0 - smoothstep(1.0, 4.0, vOff.x));
        } else {
          float d = dot(vOff, vOff);
          strength = max(0.0, 1.0 / ((1.0 + d) * (1.0 + d)) - ${(1 / (1 + SPREAD * SPREAD) ** 2).toFixed(4)});
        }
        vec3 light = vLight * strength;
        gl_FragColor = vec4(light, (light.r + light.g + light.b) * vTop);
      }`,
  });
  const still = new Pools(material, 9000);
  const moving = new Pools(material, 400);
  const scene = new Scene();
  scene.add(still.mesh, moving.mesh);
  scene.matrixWorldAutoUpdate = false;
  const camera = new PerspectiveCamera();
  const colour = new Color();
  const copy = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
    name: 'lamp-copy', depthTest: false, depthWrite: false, blending: NoBlending,
    uniforms: { still: { value: stillNear.texture } },
    vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: 'uniform sampler2D still;\nvoid main() { gl_FragColor = texelFetch(still, ivec2(gl_FragCoord.xy), 0); }',
  }));
  copy.frustumCulled = false;
  // Before the moving lamps, which are added to it.
  copy.renderOrder = -1;
  scene.add(copy);
  /** Whether the far picture and the near one of the still lamps have to be painted again. */
  const stale = { far: true, near: true };
  // Only once it has really been painted. Tools that skip drawing to save time would lose the lamps otherwise.
  let painting: 'far' | 'near' | null = null;
  still.mesh.onAfterRender = () => {
    if (painting) stale[painting] = false;
  };

  const place = (at: { x: number; y: number; z: number }, x: number, z: number, { reach, step }: typeof NEAR): boolean => {
    if (at.z === reach && Math.hypot(at.x - x, at.y - z) < step) return false;
    Object.assign(at, { x: Math.round(x), y: Math.round(z), z: reach });
    return true;
  };

  const lamps: Lamps = {
    still: {
      begin: () => still.begin(),
      add: (pool) => still.add(pool),
      end: () => {
        still.end();
        stale.far = stale.near = true;
      },
    },
    moving,
    prepare(renderer) {
      renderer.setRenderTarget(pictures.near);
      renderer.compile(scene, camera);
      renderer.setRenderTarget(null);
    },
    rehearse(renderer) {
      if (!still.mesh.visible || !still.mesh.geometry.instanceCount) {
        this.still.begin();
        this.still.add({ x: 0, z: 0, radius: 1, top: 0, colour: new Color(0) });
        this.still.end();
      }
      this.paint(renderer, 0, 0);
    },
    paint(renderer, x, z) {
      if (place(lampAreas.near, x, z, NEAR)) stale.near = true;
      if (place(lampAreas.far, x, z, FAR)) stale.far = true;
      renderer.getClearColor(colour);
      const alpha = renderer.getClearAlpha();
      renderer.setClearColor(0, 0);
      const parts = [still.mesh, moving.mesh, copy];
      const shown = parts.map((part) => part.visible);
      const draw = (to: WebGLRenderTarget, over: typeof lampAreas.near, ...only: Mesh[]): void => {
        area.value = over;
        parts.forEach((part, i) => (part.visible = shown[i]! && only.includes(part)));
        renderer.setRenderTarget(to);
        renderer.render(scene, camera);
      };
      try {
        for (const which of ['far', 'near'] as const) {
          if (!stale[which]) continue;
          painting = which;
          draw(which === 'far' ? pictures.far : stillNear, lampAreas[which], still.mesh);
          painting = null;
        }
        draw(pictures.near, lampAreas.near, copy, moving.mesh);
      } finally {
        painting = null;
        parts.forEach((part, i) => (part.visible = shown[i]!));
        renderer.setRenderTarget(null);
        renderer.setClearColor(colour, alpha);
      }
    },
  };
  return lamps;
}

/** Whoever knows where lamps are adds them here. Nothing is drawn from it by day. */
export const lamps: Lamps = createLamps();
