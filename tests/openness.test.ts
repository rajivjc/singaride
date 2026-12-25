import { BufferGeometry, Group, Mesh, MeshBasicMaterial, Scene, Vector3, type WebGLRenderer } from 'three';
import { describe, expect, it } from 'vitest';
import { FADE, REACH, STEP, createOpenness } from '../src/look/openness.ts';

function setUp() {
  const scene = new Scene();
  const add = (name: string, material: string): Mesh => {
    const tile = new Group();
    tile.name = name;
    const mesh = new Mesh(new BufferGeometry(), new MeshBasicMaterial({ name: material }));
    tile.add(mesh);
    scene.add(tile);
    return mesh;
  };
  const things = {
    ground: add('ground/1_1', 'ground'), water: add('ground/1_1', 'water'), wall: add('buildings/1_1', 'facade'),
    glass: add('transit/1_1', 'transit-glass'), tree: add('trees/1_1', 'leaf'),
  };
  const frames: { drawn: Set<unknown>; pictures: number } = { drawn: new Set(), pictures: 0 };
  const shadowMap = { autoUpdate: true };
  const renderer = {
    autoClear: true, shadowMap, setRenderTarget() {}, getContext: () => ({ clearBufferfv() {} }),
    render(what: Scene) {
      expect(shadowMap.autoUpdate).toBe(false);
      frames.pictures++;
      what.children.forEach((o) => frames.drawn.add(o));
    },
  };
  const openness = createOpenness(renderer as unknown as WebGLRenderer, scene);
  const frame = (x: number, busy = false): number => {
    const before = frames.pictures;
    openness.follow(new Vector3(x, 3, 0), 1 / 60, busy);
    return frames.pictures - before;
  };
  return { things, frames, frame, openness, shadowMap };
}

describe('openness', () => {
  it('draws only what keeps the sky out, and the ground', () => {
    const { things, frames, frame, shadowMap } = setUp();
    expect(frame(0)).toBeGreaterThan(5);
    const { drawn } = frames;
    expect([things.ground, things.wall].every((o) => drawn.has(o))).toBe(true);
    expect([things.water, things.glass, things.tree].some((o) => drawn.has(o))).toBe(false);
    expect(shadowMap.autoUpdate).toBe(true);
  });

  it('spreads the work over frames as the rider moves on', () => {
    const { frame } = setUp();
    const whole = frame(0);
    expect(frame(STEP - 1)).toBe(0);
    let sum = 0;
    for (let i = 0; i < whole; i++) {
      const now = frame(STEP + 1);
      expect(now).toBe(1);
      sum += now;
    }
    expect(sum).toBe(whole);
    expect(frame(STEP + 1)).toBe(0);
  });

  it('lets the shadow maps go first, but not for ever', () => {
    const { frame } = setUp();
    frame(0);
    expect(frame(STEP + 1, true)).toBe(0);
    let drawn = 0;
    for (let i = 0; i < 20; i++) drawn += frame(STEP + 1, true);
    expect(drawn).toBeGreaterThan(0);
  });

  it('starts again when tiles arrive that matter', () => {
    const { frame, openness } = setUp();
    frame(0);
    const later = (): number => Array.from({ length: 200 }, () => frame(0)).reduce((a, b) => a + b);
    openness.sceneChanged('trees');
    expect(later()).toBe(0);
    openness.sceneChanged('buildings');
    expect(later()).toBeGreaterThan(5);
  });

  it('has faded out before the edge of its picture, even just before it moves', () => {
    expect(FADE.to + STEP).toBeLessThan(REACH * 0.95);
  });
});
