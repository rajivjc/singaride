import {
  BackSide, DoubleSide, FrontSide, InstancedMesh, Mesh, Line, MeshDepthMaterial, Points, SkinnedMesh, Sprite, Texture, WebGLRenderTarget,
  type BatchedMesh, type Material, type Object3D, type PerspectiveCamera, type Scene, type WebGLProgram, type WebGLRenderer,
} from 'three';

/** Something to draw once, out of sight. */
export interface Rehearsal {
  /** Comes back when the graphics card is through with it, so the time it takes is known. */
  draw: () => void;
}

/** Rehearse in every frame, because someone waits for the light to change, only now and then, or not at all. */
export type Pace = 'hurry' | 'calm' | 'wait';

export interface Arrivals {
  /** Once a frame, before drawing. `pace` is for what `rehearse` has left to do. True if some of that was done. */
  update(pace?: Pace): boolean;
  /** Prepares everything in the scene, for the first picture. `onProgress` hears how far that is, from 0 to 1. */
  prepareAll(onProgress?: (done: number) => void): Promise<void>;
  /** Waits until all shaders that were started on are ready, and has met them. */
  ready(): Promise<void>;
  /**
   * Has these drawn, a little a frame, before those that wait already. The promise is for them all.
   * Null if there is nothing left to draw.
   */
  rehearse(rehearsals: Rehearsal[]): Promise<void> | null;
  /** How many things are left to rehearse. */
  readonly left: number;
}

interface Options {
  renderer: WebGLRenderer;
  scene: Scene;
  camera: PerspectiveCamera;
  /** Starts on the extra shaders for what the water mirrors: all of these things in the scene, or `only` one part of one. */
  prepareMirror(objects: Object3D[], only?: Object3D): void;
  /** How to draw a mesh once, out of sight, in each kind of picture it is in. Each waits for the graphics card. */
  tryOut?(mesh: Mesh): (() => void)[];
  /** These are about to be drawn for the first time. */
  onReady(objects: Object3D[]): void;
}

/** Milliseconds to wait for shaders before drawing anyway. */
const LONGEST = 5000;
/** The side three.js draws into shadow maps when a material doesn't say. */
const SHADOW_SIDE = { [FrontSide]: BackSide, [BackSide]: FrontSide, [DoubleSide]: DoubleSide } as const;

/** The same for another time of day. The ride goes on in the old light meanwhile, so there is no hurry. */
const LONGEST_CHANGE = 30_000;
/** Pixels of new pictures to send to the graphics card in one frame. A larger one still goes in one. */
const PIXELS = 1_000_000;
/** After something slow was rehearsed in a calm moment, milliseconds until the next. */
const REST = 110;
/** Milliseconds. A rehearsal that takes longer may cost a frame. */
const SLOW = 4;
/** Milliseconds of each frame to rehearse in while someone waits for the light to change. */
const HURRYING = 8;
/**
 * Where frames take longer than that, one thing a frame would take many seconds. So up to twice
 * the rest of the frame goes into it, but never more than this. The picture is dimmed meanwhile.
 */
const HURRYING_MOST = 80;
/** Milliseconds of each frame to spend on meeting new shaders before another time of day. */
const PREPARING = 4;
/** The same for trying out what has just arrived. */
const TRYING = 3;
/** Before the first picture nothing moves but the page around it, so this can be longer. */
const TRYING_FIRST = 12;
/**
 * Milliseconds for all of that together. A good laptop needs about 1700. After TRYING_JUDGED it is clear
 * roughly how long the rest will take, and where that is too much, a pause later is better than an
 * empty screen now.
 */
const TRYING_LONGEST = 2500;
const TRYING_JUDGED = 1000;
/** The share of preparing for the first picture that goes into shaders. The rest is trying them out. */
const SHADERS = 0.6;

interface Batch {
  meshes: { mesh: Mesh; layers: number }[];
  /** The things in the scene that the meshes are part of. */
  roots: Object3D[];
  kinds: Set<string>;
  programs: WebGLProgram[];
  since: number;
  /** What is left to try out, once the shaders are ready. */
  tryOuts?: (() => void)[];
}

/** Points, lines and sprites have a material and shaders too, so they are handled as if they were meshes. */
const isDrawn = (o: Object3D): o is Mesh => o instanceof Mesh || o instanceof Points || o instanceof Line || o instanceof Sprite;

/** Meshes with the same answer share their shaders. */
function kindOf(mesh: Mesh, material: Material): string {
  const batched = mesh as Mesh & Partial<BatchedMesh>;
  let root: Object3D = mesh;
  while (root.parent?.parent) root = root.parent;
  return [
    mesh.type,
    // The water mirrors only some layers, and for those there are more shaders.
    root.name.split('/')[0],
    material.uuid, mesh.castShadow, mesh.customDepthMaterial?.uuid, mesh instanceof SkinnedMesh,
    mesh instanceof InstancedMesh, mesh instanceof InstancedMesh && mesh.instanceColor !== null,
    batched.isBatchedMesh, batched.isBatchedMesh && (batched as { _colorsTexture?: unknown })._colorsTexture !== null,
    Object.keys(mesh.geometry.attributes).sort(), mesh.geometry.attributes.color?.itemSize,
  ].join(' ');
}

/**
 * The first time a material is drawn, its shaders have to be prepared, and drawing it
 * straight away stops everything until they are. So a mesh of a kind that hasn't been
 * drawn before stays out of the picture while the browser prepares it in the background.
 * Nothing has to be registered: this looks through the scene itself.
 */
export function createArrivals({ renderer, scene, camera, prepareMirror, tryOut, onReady }: Options): Arrivals {
  /** The kinds that are ready. */
  const known = new Set<string>();
  /** What was drawn before, as far as the graphics card can tell. */
  const tried = new Set<string>();
  const acts: Rehearsal[] = [];
  const doOne = (): boolean => {
    const act = acts.shift();
    act?.draw();
    return act !== undefined;
  };
  let finished: (() => void)[] = [];
  /** When the last slow rehearsal was over. */
  let slowAt = -Infinity;
  let pace: Pace | null = null;
  /** Milliseconds a frame takes without what is done here in a hurry, and what is needed to work it out. */
  let frame = 0;
  let updatedAt = -Infinity;
  let hurried = 0;
  const hurry = (): number => Math.min(HURRYING_MOST, Math.max(HURRYING, 2 * (frame - HURRYING)));
  const holding = new Set<string>();
  const seen = new WeakSet<Mesh>();
  const target = new WebGLRenderTarget(1, 1);
  let batches: Batch[] = [];

  /** Shadow maps are drawn with other materials. three.js makes them itself, so this makes equal ones. */
  const shadowMaterial = (mesh: Mesh, material: Material): Material => {
    const depth = mesh.customDepthMaterial ?? new MeshDepthMaterial();
    const { map = null, alphaMap = null } = material as Material & { map?: MeshDepthMaterial['map']; alphaMap?: MeshDepthMaterial['alphaMap'] };
    depth.side = material.shadowSide ?? SHADOW_SIDE[material.side];
    Object.assign(depth, { map, alphaMap, alphaTest: material.alphaTest });
    return depth;
  };

  const compile = (meshes: Mesh[], roots: Object3D[], only?: Mesh): WebGLProgram[] => {
    prepareMirror(roots, only);
    for (const mesh of meshes) renderer.compile(mesh, camera, scene);
    // Shadow maps have the same lights but no haze, and shaders depend on both.
    const { fog } = scene;
    scene.fog = null;
    renderer.setRenderTarget(target);
    for (const mesh of meshes) {
      if (!mesh.castShadow) continue;
      const { material } = mesh;
      mesh.material = [material].flat().map((m) => shadowMaterial(mesh, m));
      renderer.compile(mesh, camera, scene);
      mesh.material = material;
    }
    renderer.setRenderTarget(null);
    scene.fog = fog;
    return [...(renderer.info.programs ?? [])];
  };
  // The types leave this method out. A program that is no longer used is never ready.
  const ready = (p: WebGLProgram): boolean =>
    (p as unknown as { isReady(): boolean }).isReady() || !renderer.info.programs?.includes(p);

  /** Pictures these are drawn with that the graphics card doesn't have yet. */
  const missing = (meshes: Mesh[]): Set<Texture> => {
    const out = new Set<Texture>();
    for (const material of new Set(meshes.flatMap((m) => m.material))) {
      const { uniforms = {} } = renderer.properties.get(material) as { uniforms?: Record<string, { value: unknown }> };
      for (const { value } of Object.values(uniforms)) {
        if (!(value instanceof Texture) || value.isRenderTargetTexture || !value.version) continue;
        const { width } = (value.image ?? {}) as { width?: number };
        const { __version } = renderer.properties.get(value) as { __version?: number };
        if (width && __version !== value.version) out.add(value);
      }
    }
    return out;
  };
  /** Returns true once there is nothing left to send. */
  const send = (textures: Set<Texture>, most: number): boolean => {
    let sent = 0;
    for (const texture of textures) {
      if (sent >= most) return false;
      const { width, height } = texture.image as { width: number; height: number };
      renderer.initTexture(texture);
      sent += width * height;
    }
    return true;
  };

  /** Meshes that haven't been looked at before, with the kinds that are new. */
  const look = (): { meshes: Mesh[]; roots: Set<Object3D>; kinds: Set<string> } => {
        const meshes: Mesh[] = [];
    const roots = new Set<Object3D>();
    const kinds = new Set<string>();
    for (const root of scene.children) {
      root.traverse((o) => {
        if (!isDrawn(o) || seen.has(o)) return;
        seen.add(o);
        for (const material of [o.material].flat()) {
          const kind = kindOf(o, material);
          if (known.has(kind)) continue;
          if (meshes.at(-1) !== o) meshes.push(o);
          roots.add(root);
          kinds.add(kind);
        }
      });
    }
    return { meshes, roots, kinds };
  };

  const waitFor = async (programs: WebGLProgram[], longest = LONGEST, onProgress?: (done: number) => void): Promise<void> => {
    const start = performance.now();
    while (performance.now() - start < longest && !programs.every(ready)) {
      onProgress?.(programs.filter(ready).length / programs.length);
      await new Promise((done) => setTimeout(done, 10));
    }
  };

  /**
   * What the graphics card finishes a shader for. With the same answer, one of two meshes will do. Many
   * materials of the same kind share their shaders.
   */
  const finishOf = ({ geometry, material }: Mesh): string => {
    const shaders = [material].flat().map((m) => {
      const { currentProgram } = renderer.properties.get(m) as { currentProgram?: { id: number } };
      return [currentProgram?.id ?? m.uuid, m.transparent, m.blending, m.blendSrc, m.blendDst, m.blendEquation, m.premultipliedAlpha, m.colorWrite, m.alphaToCoverage];
    });
    const shape = Object.entries(geometry.attributes).sort(([a], [b]) => (a < b ? -1 : 1)).map(([name, a]) =>
      [name, a.itemSize, a.array.constructor.name, a.normalized, 'data' in a ? [a.offset, a.data.stride] : '', 'meshPerAttribute' in a]);
    return JSON.stringify([shaders, shape]);
  };

  /** Notes that a mesh is drawn. True if nothing before it looked the same to the graphics card. */
  const isFirst = (mesh: Mesh): boolean => {
    let root: Object3D = mesh;
    while (root.parent?.parent) root = root.parent;
    // The water mirrors only some layers.
    const look = `${root.name.split('/')[0]} ${finishOf(mesh)}`;
    if (tried.has(look)) return false;
    tried.add(look);
    return true;
  };

  /** The first use of a shader has the browser list what it takes. Done here a little at a time, that is not left to one frame. */
  const introduced = new WeakSet<WebGLProgram>();
  const introduce = async (programs: WebGLProgram[], breathe: () => Promise<void>): Promise<void> => {
    for (const program of programs) {
      if (introduced.has(program) || !ready(program) || !renderer.info.programs?.includes(program)) continue;
      introduced.add(program);
      await breathe();
      program.getUniforms();
      program.getAttributes();
    }
  };

  return {
    get left() {
      return acts.length;
    },
    async ready() {
      let since = performance.now();
      const breathe = async (): Promise<void> => {
        const spent = performance.now() - since;
        if (spent <= (pace === 'hurry' ? hurry() : PREPARING)) return;
        if (pace === 'hurry') hurried += spent;
        await new Promise((done) => setTimeout(done, 14));
        since = performance.now();
      };
      const programs = [...(renderer.info.programs ?? [])];
      await waitFor(programs, LONGEST_CHANGE);
      await introduce(programs, breathe);
    },
    rehearse(rehearsals) {
      acts.unshift(...rehearsals);
      return acts.length ? new Promise((done) => finished.push(done)) : null;
    },
    update(wanted = 'hurry') {
      pace = wanted;
      const start = performance.now();
      const length = start - updatedAt - hurried;
      // A single long frame says little.
      if (length < 250) frame += (length - frame) * 0.2;
      updatedAt = start;
      hurried = 0;
      let did = false;
      if (pace === 'hurry') {
        // Many of them are nothing new to the graphics card, and take no time at all.
        const most = hurry();
        while (performance.now() - start < most && doOne()) did = true;
        hurried = performance.now() - start;
      } else if (pace === 'calm' && start - slowAt >= REST) {
        did = doOne();
        if (performance.now() - start > SLOW) slowAt = performance.now();
      }
      if (finished.length && !acts.length) for (const done of finished.splice(0)) done();
      const { meshes, roots, kinds } = look();
      if (meshes.length) {
        // Only the first of a kind has to be handed over. The others wait for it.
        const wanted = [...kinds].filter((k) => !holding.has(k));
        const first = wanted.map((k) => meshes.find((m) => [m.material].flat().some((material) => kindOf(m, material) === k))!);
        const programs = first.length ? compile([...new Set(first)], [...roots]) : [...(renderer.info.programs ?? [])];
        for (const kind of kinds) holding.add(kind);
        batches.push({
          meshes: meshes.map((mesh) => ({ mesh, layers: mesh.layers.mask })), roots: [...roots], kinds, programs, since: performance.now(),
        });
        // On no layer at all, a mesh is in neither the picture nor the shadows.
        for (const mesh of meshes) mesh.layers.mask = 0;
      }
      const done = batches.filter((b) => performance.now() - b.since > LONGEST || b.programs.every(ready));
      if (!done.length || !send(missing(done.flatMap((b) => b.meshes.map(({ mesh }) => mesh))), PIXELS)) return did;
      // Drawn together for the first time, twenty new things would hold up the ride for half a second.
      for (const batch of done) {
        batch.tryOuts ??= tryOut ? batch.meshes.flatMap(({ mesh, layers }) => {
          if (!isFirst(mesh)) return [];
          mesh.layers.mask = layers;
          const steps = tryOut(mesh);
          mesh.layers.mask = 0;
          return steps;
        }) : [];
        while (batch.tryOuts.length) {
          if (performance.now() - start > TRYING) return did;
          batch.tryOuts.shift()!();
        }
      }
      batches = batches.filter((b) => !done.includes(b));
      for (const batch of done) {
        for (const { mesh, layers } of batch.meshes) mesh.layers.mask = layers;
        for (const kind of batch.kinds) {
          known.add(kind);
          holding.delete(kind);
        }
        onReady(batch.roots);
      }
      return did;
    },
    async prepareAll(onProgress = () => {}) {
      const { meshes, roots, kinds } = look();
      const programs = compile(meshes, [...roots]);
      for (const kind of kinds) known.add(kind);
      await waitFor(programs, LONGEST, (done) => onProgress(done * SHADERS));
      send(missing(meshes), Infinity);
      if (tryOut) {
        const steps = meshes.flatMap((mesh) => (isFirst(mesh) ? tryOut(mesh) : []));
        const start = performance.now();
        let since = start;
        for (const [i, step] of steps.entries()) {
          step();
          const spent = performance.now() - start;
          if (spent > TRYING_JUDGED && (spent / (i + 1)) * steps.length > TRYING_LONGEST) break;
          if (performance.now() - since < TRYING_FIRST) continue;
          onProgress(SHADERS + (1 - SHADERS) * ((i + 1) / steps.length));
          await new Promise((done) => setTimeout(done, 0));
          since = performance.now();
        }
      }
      onReady([...roots]);
    },
  };
}
