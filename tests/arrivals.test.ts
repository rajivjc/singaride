import { BoxGeometry, DataTexture, Group, InstancedMesh, Mesh, MeshBasicMaterial, PerspectiveCamera, Points, PointsMaterial, Scene, type WebGLRenderer } from 'three';
import { expect, test, vi } from 'vitest';
import { createArrivals } from '../src/core/arrivals.ts';

async function setup(tryOut?: (mesh: Mesh) => (() => void)[]) {
  const program = { isReady: () => true, getUniforms: vi.fn(), getAttributes: vi.fn() };
  const programs = [program];
  const compile = vi.fn();
  const onReady = vi.fn();
  const kept = new Map<unknown, object>();
  const properties = { get: (o: unknown) => kept.get(o) ?? {} };
  const initTexture = vi.fn((t: DataTexture) => { kept.set(t, { __version: t.version }); });
  const scene = new Scene();
  const known = new Mesh(new BoxGeometry(), new MeshBasicMaterial());
  scene.add(known);
  const arrivals = createArrivals({
    renderer: { compile, initTexture, properties, setRenderTarget: () => {}, info: { programs } } as unknown as WebGLRenderer,
    scene, camera: new PerspectiveCamera(), prepareMirror: () => {}, onReady, tryOut,
  });
  await arrivals.prepareAll();
  compile.mockClear();
  onReady.mockClear();
  return { arrivals, scene, known, compile, program, programs, onReady, initTexture, kept };
}

const fresh = () => new Mesh(new BoxGeometry(), new MeshBasicMaterial());
const drawn = (mesh: Mesh) => mesh.layers.mask !== 0;

test('a mesh of a known kind is drawn straight away', async () => {
  const { arrivals, scene, known, compile } = await setup();
  const mesh = new Mesh(new BoxGeometry(), known.material);
  scene.add(mesh);
  arrivals.update();
  expect(drawn(mesh)).toBe(true);
  expect(compile).not.toHaveBeenCalled();
});

test('a new kind waits for its shaders, and so does the next mesh of that kind', async () => {
  const { arrivals, scene, known, compile, program, onReady } = await setup();
  program.isReady = () => false;
  // Instances of a known material need shaders of their own.
  const first = new InstancedMesh(new BoxGeometry(), known.material, 2);
  const second = new InstancedMesh(new BoxGeometry(), known.material, 2);
  scene.add(first);
  arrivals.update();
  // Deep inside a group that was there before.
  const group = new Group();
  scene.add(group);
  group.add(second);
  arrivals.update();
  expect(drawn(first)).toBe(false);
  expect(drawn(second)).toBe(false);
  expect(compile).toHaveBeenCalledOnce();
  program.isReady = () => true;
  arrivals.update();
  expect(drawn(first)).toBe(true);
  expect(drawn(second)).toBe(true);
  expect(onReady).toHaveBeenCalledWith([first]);
  expect(onReady).toHaveBeenCalledWith([group]);
});

test('hidden things are prepared before they are shown, shadows included', async () => {
  const { arrivals, scene, compile } = await setup();
  const mesh = fresh();
  mesh.visible = false;
  mesh.castShadow = true;
  const { material } = mesh;
  scene.add(mesh);
  arrivals.update();
  // Once for the picture and once for the shadow maps.
  expect(compile).toHaveBeenCalledTimes(2);
  expect(mesh.material).toBe(material);
});

test('a browser that never gets ready does not hide things for ever', async () => {
  const { arrivals, scene, program } = await setup();
  program.isReady = () => false;
  const mesh = fresh();
  scene.add(mesh);
  arrivals.update();
  expect(drawn(mesh)).toBe(false);
  const later = performance.now() + 6000;
  const clock = vi.spyOn(performance, 'now').mockReturnValue(later);
  arrivals.update();
  clock.mockRestore();
  expect(drawn(mesh)).toBe(true);
});

test('new pictures are sent one large one at a time, before anything is drawn with them', async () => {
  const { arrivals, scene, initTexture, kept } = await setup();
  const mesh = fresh();
  const pictures = [1, 2].map(() => new DataTexture(null, 2048, 1024));
  for (const p of pictures) p.needsUpdate = true;
  kept.set(mesh.material, { uniforms: { map: { value: pictures[0] }, other: { value: pictures[1] } } });
  scene.add(mesh);
  arrivals.update();
  expect(initTexture).toHaveBeenCalledTimes(1);
  expect(drawn(mesh)).toBe(false);
  arrivals.update();
  expect(initTexture).toHaveBeenCalledTimes(2);
  expect(drawn(mesh)).toBe(true);
});

test('another time of day waits for its shaders, and has met them all before it begins', async () => {
  const { arrivals, program } = await setup();
  let ready = false;
  program.isReady = () => ready;
  let begun = false;
  const change = arrivals.ready().then(() => (begun = true));
  await new Promise((done) => setTimeout(done, 60));
  expect(begun).toBe(false);
  expect(program.getUniforms).not.toHaveBeenCalled();
  ready = true;
  await change;
  expect(program.getUniforms).toHaveBeenCalledOnce();
});

test('points wait for their shaders like anything else', async () => {
  const { arrivals, scene, compile, program } = await setup();
  program.isReady = () => false;
  const spray = new Points(new BoxGeometry(), new PointsMaterial());
  scene.add(spray);
  arrivals.update();
  expect(compile).toHaveBeenCalledOnce();
  expect(spray.layers.mask).toBe(0);
  program.isReady = () => true;
  arrivals.update();
  expect(spray.layers.mask).not.toBe(0);
});

test('what another time of day needs is drawn once, a little a frame', async () => {
  const { arrivals } = await setup();
  const drawnOnce: string[] = [];
  let over = false;
  const act = (name: string) => ({ draw: () => void drawnOnce.push(name) });
  const rehearsal = arrivals.rehearse([act('sky'), act('lamps')]);
  void rehearsal!.then(() => (over = true));
  arrivals.update('calm');
  await Promise.resolve();
  expect(drawnOnce).toEqual(['sky']);
  expect(over).toBe(false);
  while (arrivals.left) arrivals.update();
  await rehearsal;
  expect(drawnOnce).toEqual(['sky', 'lamps']);
  expect(arrivals.rehearse([])).toBeNull();
});

test('rehearsals wait while the picture moves, and rest after a slow one', async () => {
  const { arrivals } = await setup();
  let now = 1000;
  let takes = 40;
  const clock = vi.spyOn(performance, 'now').mockImplementation(() => now);
  const act = vi.fn(() => void (now += takes));
  void arrivals.rehearse([1, 2, 3].map(() => ({ draw: act })));
  const frame = (ms: number, pace: 'calm' | 'wait'): boolean => {
    now += ms;
    return arrivals.update(pace);
  };
  expect(frame(8, 'wait')).toBe(false);
  expect(frame(8, 'calm')).toBe(true);
  expect(frame(8, 'calm')).toBe(false);
  expect(frame(90, 'calm')).toBe(false);
  takes = 1;
  expect(frame(20, 'calm')).toBe(true);
  // That took next to nothing.
  expect(frame(8, 'calm')).toBe(true);
  expect(act).toHaveBeenCalledTimes(3);
  clock.mockRestore();
});

test('new kinds are tried out a few at a time before they are drawn', async () => {
  const tries: Mesh[] = [];
  let ms = 0;
  const clock = vi.spyOn(performance, 'now').mockImplementation(() => ms);
  const { arrivals, scene, known, onReady } = await setup((mesh) => [() => {
    tries.push(mesh);
    ms += 20;
  }]);
  expect(tries).toEqual([known]);
  // Something else for the graphics card, because of its shape or its blending.
  const line = fresh();
  line.geometry.deleteAttribute('uv');
  const glass = new Mesh(new BoxGeometry(), new MeshBasicMaterial({ transparent: true }));
  scene.add(line, glass);
  arrivals.update();
  expect(tries).toHaveLength(2);
  expect(drawn(line) || drawn(glass)).toBe(false);
  arrivals.update();
  expect(tries).toHaveLength(3);
  arrivals.update();
  expect(drawn(line) && drawn(glass)).toBe(true);
  expect(onReady).toHaveBeenCalledTimes(1);
  clock.mockRestore();
});

test('the first picture does not wait for ever for a slow graphics card to try things out', async () => {
  const steps = vi.fn(() => {
    const until = performance.now() + 300;
    while (performance.now() < until);
  });
  const { arrivals, onReady, scene } = await setup((mesh) => (mesh.name ? Array.from({ length: 12 }, () => steps) : []));
  const mesh = fresh();
  mesh.name = 'new';
  scene.add(mesh);
  await arrivals.prepareAll();
  expect(steps.mock.calls.length).toBeGreaterThan(1);
  expect(steps.mock.calls.length).toBeLessThan(6);
  expect(onReady).toHaveBeenCalled();
});

test('a computer that will soon be through with trying things out may finish', async () => {
  const steps = vi.fn(() => {
    const until = performance.now() + 150;
    while (performance.now() < until);
  });
  const { arrivals, scene } = await setup((mesh) => (mesh.name ? Array.from({ length: 10 }, () => steps) : []));
  const mesh = fresh();
  mesh.name = 'new';
  scene.add(mesh);
  await arrivals.prepareAll();
  expect(steps).toHaveBeenCalledTimes(10);
});

test('where frames are long, a hurry rehearses several things in each, but not without end', async () => {
  const { arrivals } = await setup();
  let now = 1000;
  const clock = vi.spyOn(performance, 'now').mockImplementation(() => now);
  const act = vi.fn(() => void (now += 10));
  /** How many are done in one frame, on a device that needs this long for the rest of it. */
  const inOneFrame = (rest: number): number => {
    for (let i = 0; i < 40; i++) {
      now += rest;
      arrivals.update('wait');
    }
    now += rest;
    act.mockClear();
    arrivals.update('hurry');
    return act.mock.calls.length;
  };
  void arrivals.rehearse(Array.from({ length: 60 }, () => ({ draw: act })));
  expect(inOneFrame(8)).toBe(1);
  expect(inOneFrame(33)).toBe(5);
  expect(inOneFrame(200)).toBe(8);
  clock.mockRestore();
});
