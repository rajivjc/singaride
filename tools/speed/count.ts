/** Counts what a view draws. Shared by `npm run speed` and `npm run budget`. */

export interface Drawn {
  triangles: number;
  draws: number;
}

/** About what a laptop shows. Detail too small to see is left out, so the size matters. */
export const LAPTOP = { viewport: { width: 1512, height: 860 }, deviceScaleFactor: 2 };
/** Starts Chromium without a graphics card. */
export const SOFTWARE = { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] };
export const HEADINGS = [0, 90, 180, 270];

/** Runs in the page. Counts what each view would draw, without drawing it. */
export async function countViews([lat, lon]: number[], headings: number[]) {
  /** Half the width of the shadow map of moving things, in metres. It is drawn every frame. */
  const MOVING_REACH = 10;
  const { app } = window as any;
  const { renderer, scene, world, rider } = app;
  const settle = async (): Promise<void> => {
    const { render } = renderer;
    renderer.render = () => {};
    for (let i = 0, calm = 0; i < 4000 && calm < 12; i++) {
      app.step(1 / 60);
      calm = i > 20 && world.streamer.counts.pending === 0 ? calm + 1 : 0;
      await new Promise((done) => setTimeout(done, calm ? 0 : 4));
    }
    renderer.render = render;
  };
  const owner = (object: any): string => {
    let o = object;
    while (o.parent && o.parent !== scene) o = o.parent;
    return (o.name || object.name || 'unnamed').split('/')[0].replace(/-\d+$/, '');
  };

  // Nothing is set up for the parts that the app draws by itself.
  const multi = renderer.extensions.get('WEBGL_multi_draw');
  if (multi) multi.multiDrawElementsWEBGL = () => {};

  let passes = new Map<object, Map<string, { triangles: number; draws: number }>>();
  renderer.renderBufferDirect = (camera: object, _scene: unknown, geometry: any, _material: unknown, object: any, group: any) => {
    const all = geometry.index?.count ?? geometry.attributes.position?.count ?? 0;
    const { start, count } = geometry.drawRange;
    const from = Math.max(start, group?.start ?? 0);
    const to = Math.min(all, start + count, group ? group.start + group.count : Infinity);
    const copies = object.isInstancedMesh ? object.count : geometry.isInstancedBufferGeometry ? geometry.instanceCount : 1;
    const batched = object.isBatchedMesh
      ? object._multiDrawCounts.subarray(0, object._multiDrawCount).reduce((n: number, c: number) => n + c / 3, 0) : null;
    // Detailed tiles are drawn in several parts with one call. See src/world/detail.ts.
    const parts = object.userData.parts ? object.userData.parts.counts.reduce((n: number, c: number) => n + c / 3, 0) : null;
    const triangles = batched ?? parts ?? (object.isMesh ? (Math.max(0, to - from) / 3) * copies : 0);
    if (!passes.has(camera)) passes.set(camera, new Map());
    const pass = passes.get(camera)!;
    const name = owner(object);
    const sum = pass.get(name) ?? { triangles: 0, draws: 0 };
    sum.triangles += triangles;
    sum.draws++;
    pass.set(name, sum);
  };

  /** One frame of the ride, by layer and module. Shadows of still things are kept apart. */
  const frame = () => {
    passes = new Map();
    app.step(1 / 60);
    const by: Record<string, { triangles: number; draws: number }> = {};
    const still = { triangles: 0, draws: 0 };
    for (const [camera, pass] of passes as Map<any, Map<string, { triangles: number; draws: number }>>) {
      for (const [name, d] of pass) {
        const sum = camera.isOrthographicCamera && camera.right > MOVING_REACH ? still : (by[name] ??= { triangles: 0, draws: 0 });
        sum.triangles += d.triangles;
        sum.draws += d.draws;
      }
    }
    return { by, still };
  };

  await settle();
  const { x, z } = rider.position;
  // The app redraws those shadows now and then, a part in each frame. On arriving everything
  // is drawn at once, in the first frame. After that come the parts, and the heaviest counts.
  frame();
  let redraw = { triangles: 0, draws: 0 };
  for (let i = 0; i < 40; i++) {
    const { still } = frame();
    if (still.triangles > redraw.triangles) redraw = still;
  }
  const views = [];
  for (const heading of headings) {
    app.requestSpawn(x, z, (heading * Math.PI) / 180);
    await settle();
    // Water is mirrored in the frame after it is first seen, and old shadows may still be on their way.
    for (let i = 0; i < 12; i++) frame();
    const by: Record<string, { triangles: number; draws: number }> = { ...frame().by, 'still-shadows': redraw };
    const { failed } = world.streamer.counts;
    if (failed) throw new Error(`${failed} tiles around ${lat},${lon} did not load, so these counts are too low`);
    // An empty view would be within every limit.
    if (!by.ground?.triangles) throw new Error(`No ground is drawn at ${lat},${lon} facing ${heading}, so the map did not load and these counts mean nothing`);
    views.push({ heading, by });
  }

  const buffers = new Set<ArrayBuffer>();
  const onCard = new Map<object, number>();
  scene.traverse((o: any) => {
    for (const a of [...Object.values<any>(o.geometry?.attributes ?? {}), o.geometry?.index]) {
      if (!a?.array) continue;
      // Once the graphics card has a tile's shapes, the app keeps only their sizes.
      if (a.array.length === 0) onCard.set(a, a.count * a.itemSize * a.array.BYTES_PER_ELEMENT);
      else buffers.add(a.array.buffer);
    }
    if (o.instanceMatrix) buffers.add(o.instanceMatrix.array.buffer);
  });
  const bytes = [...buffers].reduce((n, b) => n + b.byteLength, 0) + [...onCard.values()].reduce((n, b) => n + b, 0);
  return { views, bytes, asked: [lat, lon] };
}
