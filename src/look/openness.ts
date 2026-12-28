import {
  DoubleSide, GreaterDepth, HalfFloatType, LinearFilter, Mesh, NearestFilter, NoBlending, OrthographicCamera, PlaneGeometry, RedFormat, Scene, ShaderLib,
  ShaderMaterial, Vector2, WebGLRenderTarget, type Object3D, type Vector3, type WebGLRenderer,
} from 'three';
import { SharedVector4 } from './evening.ts';
import { slices, triangles } from './redraw.ts';

/**
 * How much of the sky can be seen from each place, so that shade isn't the same
 * everywhere: dark under a five-foot way, darker in a lane than on a wide road, and
 * darker still where a wall meets the pavement.
 *
 * The buildings around the rider are drawn from straight above as pictures of heights: one
 * of roofs, and one of the lowest thing over one's head. From those comes a picture with, for three heights above the ground, the share of
 * the sky that is open. It is made again only when the rider has gone some way, over
 * several frames. All a pixel does is read it once, by day only.
 */
export const REACH = 192;
export const STEP = 30;
/** Metres from the eye at which the picture fades out. It has to reach this far just before it moves, too. */
export const FADE = { from: 95, to: 145 };
/** Pixels along each side. Half a metre each. */
const SIZE = 768;
/** The last picture is worked out in this many strips, one in each frame. */
const STRIPS = 12;
/** Triangles to draw in one frame. */
const SLICE = 300_000;
/** Seconds between two rounds while tiles keep arriving. */
const WAIT = 1.5;
/** Frames to let the shadow maps go first. */
const PATIENCE = 8;
/** Metres above the ground of the three heights. Above the last, it opens up fully by `TOP`. */
const HEIGHTS = [0.4, 3.5, 11] as const;
const TOP = 45;
/** What is not in the picture. */
const ELSEWHERE = 0.8;
/** Light that gets in everywhere, off walls and paving. */
const LEAST = 0.4;
/**
 * How soon a place counts as open, for a ceiling and for the ground. Walls are between.
 * A road between houses is still nearly as light as an open one, because they pass light on.
 */
const SOON = { ceiling: 1.3, ground: 2.6 };
/** Marks where there is no ground or no building. */
const NOTHING = -100;
const NO_CEILING = 1000;
/** Lower things than this, in metres above the ground, are not ceilings. */
const HEADROOM = 2.2;

/** Layers of tiles that keep the sky out. Trees let much of it through, and are left out. */
const COVERS = /^(buildings|transit|river|tunnels)\//;
const GROUND = /^ground\//;
/** Floors that lie under the ground. Where one is, it counts instead of the hill above. */
const BELOW = 'tunnel-floor';

const area = new SharedVector4(0, 0, 1, 0);
const target = (size: number, options: object): WebGLRenderTarget =>
  new WebGLRenderTarget(size, size, { type: HalfFloatType, generateMipmaps: false, ...options });
const heights = { format: RedFormat, minFilter: NearestFilter, magFilter: NearestFilter };
const smooth = { minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false };
const shown = target(SIZE, smooth);

/** Gives every built-in material the picture. Call before the first is made. */
export function installOpenness(): void {
  // Shared by all materials on purpose, as in evening.ts.
  Object.assign(shown.texture, { isRenderTargetTexture: false });
  shown.texture.clone = () => shown.texture;
  for (const { uniforms } of Object.values(ShaderLib)) {
    if ('fogColor' in uniforms) Object.assign(uniforms, { opennessMap: { value: shown.texture }, opennessArea: { value: area } });
  }
}

export const OPENNESS_GLSL = /* glsl */ `
  uniform sampler2D opennessMap;
  uniform vec4 opennessArea;
  /** The share of the sky's light that reaches a point in the world. */
  float openness(vec3 at, vec3 normal) {
    // A wall gets its light from what is in front of it.
    vec2 off = (at.xz + normal.xz * 0.8 - opennessArea.xy) / opennessArea.z;
    // By distance from the eye, so that nothing changes at once when the picture moves.
    float inside = (1.0 - smoothstep(${FADE.from.toFixed(1)}, ${FADE.to.toFixed(1)}, distance(at.xz, cameraPosition.xz)))
      * (1.0 - smoothstep(0.95, 0.99, max(abs(off.x), abs(off.y))));
    float open = ${ELSEWHERE.toFixed(2)};
    if (inside > 0.0) {
      vec4 seen = textureLod(opennessMap, vec2(off.x, -off.y) * 0.5 + 0.5, 0.0);
      float up = at.y - seen.a;
      float here = mix(seen.r, seen.g, smoothstep(${HEIGHTS[0].toFixed(1)}, ${HEIGHTS[1].toFixed(1)}, up));
      here = mix(here, seen.b, smoothstep(${HEIGHTS[1].toFixed(1)}, ${HEIGHTS[2].toFixed(1)}, up));
      here = mix(here, 1.0, smoothstep(${HEIGHTS[2].toFixed(1)}, ${TOP.toFixed(1)}, up));
      // Roofs and leaves have nothing above them.
      here = mix(here, 1.0, smoothstep(0.2, 0.5, normal.y) * smoothstep(4.0, 7.0, up));
      open = mix(open, here, inside);
    }
    return ${LEAST.toFixed(2)} + ${(1 - LEAST).toFixed(2)} * (1.0 - exp(-open * mix(${SOON.ceiling.toFixed(1)}, ${SOON.ground.toFixed(1)}, normal.y * 0.5 + 0.5)));
  }
`;

export interface Openness {
  /** Call every frame of the day, before drawing. With `busy` it waits, unless the rider has jumped. */
  follow(rider: Readonly<Vector3>, dt: number, busy: boolean): void;
  /** Tiles of this layer have come or gone. */
  sceneChanged(layer?: string): void;
}

export function createOpenness(renderer: WebGLRenderer, scene: Scene): Openness {
  const tops = target(SIZE, heights);
  const ground = target(SIZE, heights);
  const ceilings = target(SIZE, heights);
  const next = target(SIZE, smooth);

  const camera = new OrthographicCamera(-REACH, REACH, REACH, -REACH, 1, 1000);
  // North is up in the picture, as it is on a map. Its rows count from the south, so z runs the other way.
  camera.up.set(0, 0, -1);
  camera.layers.enableAll();
  for (let hidden = 2; hidden < 32; hidden++) camera.layers.disable(hidden);
  const part = new Scene();
  part.matrixWorldAutoUpdate = false;
  const vertexShader = /* glsl */ `
      varying float vHeight;
      void main() {
        vec4 at = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          at = instanceMatrix * at;
        #endif
        at = modelMatrix * at;
        vHeight = at.y;
        gl_Position = projectionMatrix * viewMatrix * at;
      }`;
  const highest = new ShaderMaterial({
    name: 'heights', side: DoubleSide, blending: NoBlending, vertexShader,
    fragmentShader: 'varying float vHeight;\nvoid main() { gl_FragColor = vec4(vHeight, 0.0, 0.0, 1.0); }',
  });
  /** Keeps what is furthest from the camera, which looks down. */
  const lowest = new ShaderMaterial({
    name: 'ceilings', side: DoubleSide, blending: NoBlending, depthFunc: GreaterDepth, vertexShader,
    uniforms: { ground: { value: ground.texture } },
    fragmentShader: /* glsl */ `
      uniform sampler2D ground;
      varying float vHeight;
      void main() {
        float base = texelFetch(ground, ivec2(gl_FragCoord.xy), 0).r;
        // Most of the city's ground is 3 m up. This is for the few places where none is drawn.
        if (base < ${(NOTHING + 1).toFixed(1)}) base = 3.0;
        if (vHeight < base + ${HEADROOM.toFixed(1)}) discard;
        gl_FragColor = vec4(vHeight, 0.0, 0.0, 1.0);
      }`,
  });

  const flat = (name: string, uniforms: ShaderMaterial['uniforms'], fragmentShader: string): Scene => {
    const mesh = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
      name, uniforms, depthTest: false, depthWrite: false, blending: NoBlending, fragmentShader,
      vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
    }));
    mesh.frustumCulled = false;
    const made = new Scene();
    made.add(mesh);
    return made;
  };
  const look = flat('openness', { tops: { value: tops.texture }, ground: { value: ground.texture }, ceilings: { value: ceilings.texture } }, /* glsl */ `
    uniform sampler2D tops;
    uniform sampler2D ground;
    uniform sampler2D ceilings;
    const float METRES = ${((2 * REACH) / SIZE).toFixed(4)};
    ivec2 pixelAt(vec2 off) {
      return clamp(ivec2(gl_FragCoord.xy + off / METRES), ivec2(0), ivec2(${SIZE - 1}));
    }
    void main() {
      float base = texelFetch(ground, ivec2(gl_FragCoord.xy), 0).r;
      // No ground is drawn under some buildings. Take the nearest.
      for (int ring = 1; ring <= 4 && base < ${(NOTHING + 1).toFixed(1)}; ring++) {
        for (int i = 0; i < 8; i++) {
          float turn = float(i) * 0.785398;
          ivec2 at = ivec2(gl_FragCoord.xy + vec2(cos(turn), sin(turn)) * float(ring * ring) * 2.0 / METRES);
          base = max(base, texelFetch(ground, clamp(at, ivec2(0), ivec2(${SIZE - 1})), 0).r);
        }
      }
      if (base < ${(NOTHING + 1).toFixed(1)}) base = 0.0;
      vec3 eye = base + vec3(${HEIGHTS.map((h) => h.toFixed(1)).join(', ')});
      // 1 for each height that has open air above it.
      vec3 start = step(texelFetch(tops, pixelAt(vec2(0.0)), 0).r, eye + 2.0);
      vec3 sum = vec3(0.0);
      // Each pixel of a block of 4 by 4 looks in other directions and distances. Drawing the result evens them out.
      ivec2 cell = ivec2(gl_FragCoord.xy) & 3;
      int order = (((cell.x ^ cell.y) & 1) << 3) | ((cell.y & 1) << 2) | (((cell.x ^ cell.y) & 2)) | (cell.y >> 1);
      float turned = (float(order) + 0.5) / 16.0;
      float further = fract(turned * 5.0 + 0.1);
      for (int i = 0; i < 8; i++) {
        float turn = (float(i) + turned) * 0.785398;
        vec2 way = vec2(cos(turn), sin(turn));
        vec3 open = start;
        // How steeply one has to look up to see over what stands there, and under the edge of what is overhead.
        vec3 over = vec3(0.0);
        vec3 under = mix(vec3(0.0), vec3(1000.0), start);
        // The lowest ceiling on the way out.
        float ceiling = texelFetch(ceilings, pixelAt(vec2(0.0)), 0).r;
        float away = 0.45 * (1.0 + 0.6 * further);
        for (int k = 0; k < 11; k++) {
          ivec2 at = pixelAt(way * away);
          vec3 rise = texelFetch(tops, at, 0).r - eye;
          over = max(over, open * rise / away);
          vec3 leaves = (1.0 - open) * step(rise, vec3(2.0));
          under = mix(under, max(ceiling - eye, 0.5) / away, leaves);
          open = max(open, leaves);
          ceiling = min(ceiling, texelFetch(ceilings, at, 0).r);
          away *= 1.6;
        }
        vec3 o = over * over;
        vec3 u = under * under;
        sum += max(vec3(0.0), u / (1.0 + u) - o / (1.0 + o));
      }
      gl_FragColor = vec4(sum / 8.0, base);
    }`);
  const even = flat('openness-even', { next: { value: next.texture }, tops: { value: tops.texture } }, /* glsl */ `
    uniform sampler2D next;
    uniform sampler2D tops;
    void main() {
      ivec2 here = ivec2(gl_FragCoord.xy);
      float top = texelFetch(tops, here, 0).r;
      vec4 own = texelFetch(next, here, 0);
      vec4 sum = vec4(own.rgb, 1.0) * 0.01;
      for (int x = -2; x < 2; x++) for (int y = -2; y < 2; y++) {
        ivec2 at = clamp(here + ivec2(x, y), ivec2(0), ivec2(${SIZE - 1}));
        // Not across the edge of a roof, where it is dark on one side and light on the other.
        float same = step(abs(texelFetch(tops, at, 0).r - top), 1.5);
        sum += vec4(texelFetch(next, at, 0).rgb, 1.0) * same;
      }
      gl_FragColor = vec4(sum.rgb / sum.a, own.a);
    }`);

  /** Draws without the shadow maps being touched, and puts everything back. */
  const draw = (what: Scene, to: WebGLRenderTarget, clear: readonly [colour: number | null, depth: number] | null): void => {
    const { autoClear, shadowMap } = renderer;
    const { autoUpdate } = shadowMap;
    shadowMap.autoUpdate = false;
    renderer.autoClear = false;
    renderer.setRenderTarget(to);
    if (clear) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (clear[0] !== null) gl.clearBufferfv(gl.COLOR, 0, [clear[0], 0, 0, 1]);
      gl.clearBufferfv(gl.DEPTH, 0, [clear[1]]);
    }
    try {
      renderer.render(what, camera);
    } finally {
      renderer.setRenderTarget(null);
      renderer.autoClear = autoClear;
      shadowMap.autoUpdate = autoUpdate;
    }
  };

  /** Where the picture being made is, or was made last. */
  const middle = new Vector2(Infinity, 0);
  let steps: (() => void)[] = [];
  let changed = false;
  let since = 0;
  let waited = 0;

  const drawPart = (things: Object3D[], to: WebGLRenderTarget, first: boolean, over = false): void => {
    // Tiles may have left since.
    part.children = things.filter((o) => o.parent?.parent === scene);
    const under = to === ceilings;
    part.overrideMaterial = under ? lowest : highest;
    draw(part, to, !first ? null : over ? [null, 1] : under ? [NO_CEILING, 0] : [NOTHING, 1]);
    part.children = [];
  };

  const begin = (x: number, z: number): void => {
    // Whole blocks of 4 pixels, which look the same ways, so that nothing changes where both pictures reach.
    const block = (8 * REACH) / SIZE;
    middle.set(Math.round(x / block) * block, Math.round(z / block) * block);
    const at = middle.clone();
    changed = false;
    const found: Record<'cover' | 'ground' | 'below', Mesh[]> = { cover: [], ground: [], below: [] };
    for (const tile of scene.children) {
      const list = COVERS.test(tile.name) ? found.cover : GROUND.test(tile.name) ? found.ground : null;
      if (!list || !tile.visible) continue;
      for (const o of tile.children) {
        if (!(o instanceof Mesh) || !camera.layers.test(o.layers)) continue;
        // Light comes through glass, and water is not a floor.
        const { name } = o.material as ShaderMaterial;
        if (/glass|water/.test(name)) continue;
        const { boundingSphere: ball } = o.geometry;
        // Tiles only ever shift, so their shapes need no turning.
        const away = ball ? Math.max(Math.abs(tile.position.x + ball.center.x - at.x), Math.abs(tile.position.z + ball.center.z - at.y)) - ball.radius : 0;
        if (away < REACH) (name === BELOW ? found.below : list).push(o);
      }
    }
    camera.position.set(at.x, 600, at.y);
    camera.lookAt(at.x, 0, at.y);
    camera.updateMatrixWorld();
    const parts = (list: Mesh[], to: WebGLRenderTarget): (() => void)[] =>
      slices(list, triangles, SLICE).map((some, i) => () => drawPart(some, to, i === 0));
    steps = [
      ...parts(found.ground, ground),
      ...(found.below.length ? [() => drawPart(found.below, ground, true, true)] : []),
      ...parts(found.cover, tops),
      // Needs the ground, to know what is overhead.
      ...parts(found.cover, ceilings),
      ...Array.from({ length: STRIPS }, (_, i) => () => {
        const high = SIZE / STRIPS;
        next.scissorTest = true;
        next.scissor.set(0, i * high, SIZE, high);
        draw(look, next, null);
      }),
      () => {
        draw(even, shown, null);
        area.set(at.x, at.y, REACH, 0);
      },
    ];
  };

  return {
    follow({ x, z }, dt, busy) {
      since += dt;
      const moved = Math.hypot(x - middle.x, z - middle.y);
      if (moved > STEP * 2.5) {
        begin(x, z);
        for (const step of steps) step();
        steps = [];
        since = 0;
        return;
      }
      if (busy && ++waited < PATIENCE) return;
      waited = 0;
      if (!steps.length && (moved > STEP || (changed && since > WAIT))) {
        begin(x, z);
        since = 0;
      }
      steps.shift()?.();
    },
    sceneChanged(layer) {
      if (layer === undefined || COVERS.test(`${layer}/`) || GROUND.test(`${layer}/`)) changed = true;
    },
  };
}
