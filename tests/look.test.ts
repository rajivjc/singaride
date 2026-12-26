import { BoxGeometry, DirectionalLight, Group, InstancedMesh, Mesh, MeshLambertMaterial, PerspectiveCamera, Scene, SphereGeometry, Vector3, type Object3D } from 'three';
import { castTogether, shadowOnly } from '../src/look/cast.ts';
import { describe, expect, it } from 'vitest';
import { installChunks } from '../src/look/chunks.ts';
import { inShade } from '../src/look/eyes.ts';
import { castsFrom, createLight, mapsReached, skyLight } from '../src/look/light.ts';
import { createRedraw } from '../src/look/redraw.ts';
import { NO_FAR_SHADOW } from '../src/world/build.ts';
import { SUN_DIRECTION, clearSky } from '../src/look/sky.ts';
import { createWarmUp } from '../src/look/warm.ts';

describe('look', () => {
  it('still fits the shaders of the installed three.js', () => {
    // Throws if an upgrade has moved the lines it replaces.
    expect(() => installChunks(1600)).not.toThrow();
  });

  it('puts the morning sun in the east-north-east', () => {
    expect(SUN_DIRECTION.length()).toBeCloseTo(1);
    expect(SUN_DIRECTION.x).toBeGreaterThan(0.7);
    expect(SUN_DIRECTION.z).toBeLessThan(-0.3);
  });

  it('lights surfaces that face up more than those that face down', () => {
    const { coefficients } = skyLight();
    const from = (n: Vector3): number => skyLight().getIrradianceAt(n, new Vector3()).y;
    expect(coefficients).toHaveLength(9);
    expect(from(new Vector3(0, 1, 0))).toBeGreaterThan(from(new Vector3(0, -1, 0)));
    expect(from(new Vector3(0, -1, 0))).toBeGreaterThan(0);
  });

  it('has a paler sky at the horizon than overhead', () => {
    expect(clearSky(new Vector3(0, 0, -1))[0]).toBeGreaterThan(clearSky(new Vector3(0, 1, 0))[0]);
  });

  it('is clearly blue overhead, as on a fine morning', () => {
    const [red, green, blue] = clearSky(new Vector3(0, 1, 0));
    expect(green).toBeLessThan(blue * 0.5);
    expect(red).toBeLessThan(green);
  });

  it('knows when a tower blocks the sun', () => {
    // 40 m towards the sun, 60 m tall. The sun is 27 degrees up.
    const x = SUN_DIRECTION.x * 45;
    const z = SUN_DIRECTION.z * 45;
    const points = new Float32Array([x - 10, z - 10, x + 10, z - 10, x + 10, z + 10, x - 10, z + 10]);
    const tower = (top: number) => ({ blockersNear: () => [{ kind: 'ring' as const, points, bottom: 0, top }] });
    expect(inShade(tower(60), 0, 1, 0)).toBe(true);
    expect(inShade(tower(10), 0, 1, 0)).toBe(false);
    expect(inShade(tower(60), 2 * x, 1, 2 * z)).toBe(false);
  });

  it('draws the first user of each material once, even off screen', () => {
    const box = new BoxGeometry();
    const paint = new MeshLambertMaterial();
    const meshes = [new Mesh(box, paint), new Mesh(box, paint), new InstancedMesh(box, paint, 1)];
    const culled = () => meshes.map((m) => m.frustumCulled);
    const warmUp = createWarmUp();
    warmUp.added(new Group().add(...meshes));
    expect(warmUp.update()).toBe(true);
    expect(culled()).toEqual([false, true, false]);
    expect(warmUp.update()).toBe(false);
    expect(culled()).toEqual([true, true, true]);
  });

  it('gives each shadow map its own things to draw', () => {
    const scene = new Scene();
    const still = new Mesh();
    const small = new Mesh();
    const moving = new Mesh();
    small.layers.set(NO_FAR_SHADOW);
    shadowOnly(moving, 'near');
    scene.add(still, small, moving);
    createLight(scene, { shadowMap: { render() {} }, clear() {} } as never);
    const suns = scene.children.filter((o) => o instanceof DirectionalLight);
    const drawn = suns.map((sun) => [still, small, moving].map((o) => o.layers.test(sun.shadow.camera.layers)));
    expect(drawn).toEqual([[false, false, true], [true, true, false], [true, true, false], [true, false, false]]);
    expect(moving.layers.test(new PerspectiveCamera().layers)).toBe(false);
  });

  it('says from how far something can cast into a shadow map', () => {
    // The sun is 26.4 degrees up. A 50 m tree's shadow is about 100 m long.
    expect(castsFrom('close', 0)).toBeCloseTo(49.5, 0);
    expect(castsFrom('middle', 50) - castsFrom('middle', 0)).toBeCloseTo(100.7, 0);
  });

  it('redraws only the shadow maps a tile can reach', () => {
    const at = (layer: string, tx: number, ty: number) => mapsReached({ layer, tx, ty }, 100, -100);
    expect(at('buildings', 117, 117)).toEqual(['close', 'middle', 'far']);
    expect(at('street', 117, 117)).toEqual(['close', 'middle']);
    // Two tiles towards the sun, a tower's shadow gets here. Two tiles the other way, it doesn't.
    expect(at('buildings', 119, 118)).toEqual(['close', 'middle', 'far']);
    expect(at('buildings', 115, 116)).toEqual(['far']);
    expect(at('street', 119, 118)).toEqual([]);
    expect(at('buildings', 113, 113)).toEqual([]);
  });

  it('redraws a shadow map in parts and then swaps it in', () => {
    const scene = new Scene();
    const things = [0, 1, 2].map(() => new Mesh(new SphereGeometry(1, 400, 260)));
    for (const o of things) o.castShadow = true;
    scene.add(...things);
    scene.updateMatrixWorld();
    const drawn: number[] = [];
    let cleared = 0;
    const renderer = {
      clear: () => void cleared++,
      shadowMap: {
        enabled: true,
        autoUpdate: true,
        render(lights: DirectionalLight[], root: Object3D) {
          if (!lights.length) return;
          renderer.clear();
          drawn.push(root.children.length);
          lights[0]!.shadow.map ??= 'new' as never;
        },
      },
    };
    const redraw = createRedraw(renderer as never, scene);
    const sun = new DirectionalLight();
    sun.shadow.map = 'old' as never;
    Object.assign(sun.shadow.camera, { near: 1, far: 100 });
    redraw.start(sun, new Vector3(0, 50, 0), new Vector3(), false);
    const frame = () => renderer.shadowMap.render([], scene);
    // Each ball has about 207,000 triangles, so each is a part.
    frame();
    frame();
    expect([sun.shadow.map, redraw.doing, cleared]).toEqual(['old', sun, 1]);
    frame();
    expect([sun.shadow.map, redraw.doing, cleared]).toEqual(['new', null, 1]);
    expect(drawn).toEqual([1, 1, 1]);
  });

  it('draws the copies of a group in the frame its turn comes, even in meshes that are new', () => {
    const scene = new Scene();
    const ball = new SphereGeometry(1, 460, 226);
    const first = new Mesh(ball);
    first.castShadow = true;
    const group = new Group();
    castTogether(group);
    const old = new InstancedMesh(ball, new MeshLambertMaterial(), 1);
    old.castShadow = true;
    scene.add(first, group.add(old));
    const drawn: number[][] = [];
    const renderer = {
      clear: () => {},
      shadowMap: {
        enabled: true, autoUpdate: true, needsUpdate: false, type: 0,
        render: (lights: DirectionalLight[], part: Object3D) => {
          const ids: number[] = [];
          part.traverse((o) => {
            if (o instanceof Mesh) ids.push(o.id);
          });
          if (lights.length) drawn.push(ids);
        },
      },
    };
    const redraw = createRedraw(renderer as never, scene);
    const sun = new DirectionalLight();
    Object.assign(sun.shadow.camera, { near: 1, far: 100 });
    redraw.start(sun, new Vector3(0, 50, 0), new Vector3(), false);
    renderer.shadowMap.render([], scene);
    const replacement = new InstancedMesh(ball, new MeshLambertMaterial(), 5);
    group.remove(old).add(replacement);
    renderer.shadowMap.render([], scene);
    expect(drawn).toEqual([[first.id], [replacement.id]]);
    expect(redraw.doing).toBeNull();
  });
});
