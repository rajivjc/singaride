import { PerspectiveCamera, Scene, Vector3, WebGLRenderer, type Material } from 'three';
import { svy21ToWorld, wgs84ToSvy21 } from '../world/grid.ts';
import { MOVING } from '../look/cast.ts';
import { LARGEST_HALO, wholePicture } from '../look/halos.ts';
import { NO_FAR_SHADOW } from '../world/build.ts';
import { REACH, wayOut } from '../world/start.ts';
import { TiledWorld } from '../world/world.ts';
import { createArrivals, type Pace } from './arrivals.ts';
import { VIEW_DISTANCE, createEnvironment } from './environment.ts';
import { downloads } from './download.ts';
import { createEmitter } from './events.ts';
import { Holds } from './holds.ts';
import type { AppContext, AppModule, LayerSpec, Model, PictureOptions, Rider, SlotName } from './module.ts';
import { pieces } from './pieces.ts';
import { createQuality } from './quality.ts';
import { createRegistry } from './registry.ts';
import { loading } from './loading.ts';
import { resume, watchRide, type Place } from './resume.ts';
import { createSound } from './sound.ts';
import { createStats } from './stats.ts';
import { createTime, timeAsked } from './time.ts';
import { createWalker } from './walker.ts';

/** On Jubilee Bridge, with the bay on the left. Straight ahead is the Merlion. */
const START = { lat: 1.28805, lon: 103.85437, heading: 168 };
/** What makes the skyline across the bay from there: Marina Bay Sands, the ArtScience Museum and Raffles Place. */
const SKYLINE = ['121_115', '121_114', '120_115', '116_116', '117_115', '116_115', '117_114'].map((id) => `buildings/${id}`);
/** What `npm run tiles:demo` makes. */
const DEMO_LAYERS: LayerSpec[] = [
  { name: 'ground', radius: 700 },
  { name: 'props', radius: 500 },
];
const DEMO_START = { x: 6, z: 100, heading: 0 };
const MAX_STEP = 0.1;
/** Milliseconds to wait for what stands around a new place once its ground is there. */
const LONGEST_WAIT = 20_000;
/**
 * A picture that nobody sees is still good for sending new shapes to the graphics card bit by
 * bit. Where one takes longer than this, in milliseconds, there is a rest of so many times as long.
 */
const SLOW_FRAME = 50;
const UNSEEN_REST = 3;
const LONGEST_REST = 2000;
/** Metres a second. Slower than this for a moment, the rider stands still. */
const STANDING = 0.3;
/** Seconds of standing still before the app uses the time. */
const SETTLED = 0.8;
/** How far out layers of small things are loaded, compared with what they ask for. */
const SMALL_REACH = { low: 0.5, medium: 0.75, high: 1 };

export interface App extends AppContext {
  world: TiledWorld;
  /** Moves everything on by `dt` seconds and draws. Tests use this with ?paused. */
  step(dt: number): void;
}

interface Elements {
  canvas: HTMLCanvasElement;
  hud: HTMLElement;
  /** Shows a message, or hides it when null. */
  notify(message: string | null): void;
  /** The browser has taken the graphics card away. `startAgain` is null if that keeps happening. */
  onLost?(startAgain: (() => void) | null): void;
}

function startingPoint(params: URLSearchParams): { x: number; z: number; heading: number; y?: number } | Place {
  if (resume.from) return resume.from;
  if (params.has('demo') && !params.has('at')) return DEMO_START;
  const [lat, lon, height] = (params.get('at') ?? '').split(',').map(Number);
  const valid = Number.isFinite(lat) && Number.isFinite(lon) && params.has('at');
  const { e, n } = valid ? wgs84ToSvy21(lat!, lon!) : wgs84ToSvy21(START.lat, START.lon);
  const degrees = Number(params.get('heading') ?? (valid ? 0 : START.heading)) || 0;
  return { ...svy21ToWorld(e, n), heading: (degrees * Math.PI) / 180, ...(valid && Number.isFinite(height) && { y: height }) };
}

/** Lets the browser deal with what has arrived meanwhile, such as the list of tiles, before the next long job. */
const pause = (): Promise<void> => new Promise((done) => {
  const { port1, port2 } = new MessageChannel();
  port1.onmessage = () => {
    port1.close();
    done();
  };
  port2.postMessage(null);
});

export async function createApp(found: AppModule[], { canvas, hud, notify, onLost }: Elements): Promise<App> {
  const params = new URLSearchParams(location.search);
  const demo = params.has('demo');
  const paused = params.has('paused');

  // The map starts downloading first. Nothing below has to wait for it, or it for them.
  const events = createEmitter();
  const materials = createRegistry<Material>();
  const models = createRegistry<Model>();
  const scene = new Scene();
  const world = new TiledWorld(demo ? 'tiles-demo' : 'tiles', scene, { materials, models }, events);
  const start = startingPoint(params);
  /** The usual start is known to be in the open, so it doesn't have to wait for the buildings around it. */
  const home = params.has('at') || resume.from ? null : start;
  if (home) world.streamer.early = new Set(SKYLINE);
  const layersAdded = world.addLayers(demo ? DEMO_LAYERS : found.flatMap((m) => m.layers ?? []), start);

  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  // A frame can be several drawings (shadows, reflections), and ?stats counts them all.
  renderer.info.autoReset = false;
  // Tests that step the app by hand always get the full picture.
  const quality = createQuality(renderer.getContext() as WebGL2RenderingContext, params.get('quality'), paused, resume.from?.lighter);
  const camera = new PerspectiveCamera(60, 1, 0.1, VIEW_DISTANCE);
  camera.layers.enable(NO_FAR_SHADOW);
  camera.layers.enable(MOVING);
  /** The canvas fills the page. Safari gives the window's old size for a moment after a phone is turned. */
  const wantedSize = (): [width: number, height: number, pixels: number] =>
    [canvas.clientWidth || innerWidth, canvas.clientHeight || innerHeight, Math.min(devicePixelRatio, quality.pixels)];
  let size = '';
  const resize = (): void => {
    const [width, height, pixels] = wantedSize();
    size = `${[width, height, pixels]}`;
    renderer.setPixelRatio(pixels);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  };
  // Applied just before drawing, so that nobody sees the empty picture.
  let resized = false;
  const onResize = (): void => {
    resized = true;
  };
  new ResizeObserver(onResize).observe(canvas);
  // Zooming, or moving to a screen with other pixels, may leave the canvas as it was.
  addEventListener('resize', onResize);
  resize();
  await pause();
  quality.onChange(() => {
    resize();
    world.streamer.smallReach = quality.pick(SMALL_REACH);
  });
  world.streamer.smallReach = quality.pick(SMALL_REACH);

  const startTime = resume.from?.time ?? timeAsked(params);
  const environment = createEnvironment(renderer, scene, materials, events, startTime, quality);

  const rider: Rider = { position: new Vector3(start.x, 0, start.z), heading: start.heading, speed: 0, bell: 0 };
  let spawn: { x: number; z: number; heading: number; y?: number } | null = start;
  /** Since when there has been ground at the spawn point, while the rest around it is on its way. */
  let waitingSince: number | null = null;
  /** While the view is hidden. */
  let drawAgainAt = 0;
  /** Nothing is drawn until the ride can start, so that loading gets all the time. */
  let stage: 'waiting for ground' | 'on the ground' | 'preparing shaders' | 'ready to draw' | 'riding' = 'waiting for ground';

  const modules = [...found];
  if (!modules.some((m) => m.id === 'bike')) modules.push(createWalker());
  modules.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  /** Waits for ground at the spawn point, then puts the rider there. */
  const trySpawn = (): void => {
    if (!spawn) return;
    let status = world.status(spawn.x, spawn.z);
    if (status === 'empty') {
      const nearest = world.nearestGround(spawn.x, spawn.z);
      if (!nearest) {
        notify('There is no map here yet. Run "npm run tiles:demo" and open the page with ?demo');
        return;
      }
      console.warn('Nothing is built at the spawn point. Using the nearest tile.');
      spawn = { ...spawn, ...nearest };
      status = world.status(spawn.x, spawn.z);
    }
    rider.position.x = spawn.x;
    rider.position.z = spawn.z;
    if (status === 'failed') notify('The map could not be loaded. Check your connection and reload.');
    if (status !== 'ready') return;
    if (spawn !== home) {
      // A bridge can arrive after the ground below it. Without a connection the ride starts anyway, once there is ground.
      waitingSince ??= performance.now();
      if (!world.settled(spawn.x, spawn.z, REACH) && !downloads.inTrouble && performance.now() - waitingSince < LONGEST_WAIT) return;
      if (spawn.y === undefined || stage === 'waiting for ground') spawn = { ...spawn, ...wayOut(world, spawn.x, spawn.z, spawn.y) };
    }
    const { x, z, heading } = spawn;
    const ground = world.groundAt(x, z, spawn.y ?? -Infinity);
    // Over water, a bridge is a better place to start than the water.
    const y = (ground?.surface.rideable ? ground : world.groundAt(x, z, Infinity))?.height ?? 0;
    spawn = null;
    waitingSince = null;
    if (stage === 'waiting for ground') stage = paused ? 'ready to draw' : 'on the ground';
    else notify(null);
    events.emit('spawn', { x, y, z, heading });
  };

  const arrivals = createArrivals({
    renderer, scene, camera, prepareMirror: (objects, only) => environment.prepareMirror(objects, camera, only), onReady: environment.introduce,
    tryOut: (mesh) => environment.rehearsals(time.now, camera, mesh).map(({ draw }) => draw),
  });
  const prepareShaders = async (): Promise<void> => {
    // Both marks are for tools/speed.
    performance.mark('ground ready');
    loading.reach('ground');
    stage = 'preparing shaders';
    await arrivals.prepareAll((done) => loading.reach('shaders', done));
    stage = 'ready to draw';
    performance.mark('ready to draw');
  };

  /** Writes down where the ride is, for a phone that ends the page. */
  let noteRide: (() => void) | null = null;
  const time = createTime({ start: startTime, environment, camera, arrivals, events, cover: paused ? null : hud, onAsked: () => noteRide?.() });

  const controls = new Holds();
  const stills = new Holds();
  const sound = createSound();
  const slot = (name: SlotName): HTMLElement => {
    const found = hud.querySelector<HTMLElement>(`:scope > .slot.${name}`);
    if (found) return found;
    const element = document.createElement('div');
    element.className = `slot ${name}`;
    hud.append(element);
    return element;
  };

  /**
   * Draws a large picture in pieces, each as large as the canvas already is. Resizing the canvas
   * instead takes hundreds of megabytes at once on the graphics card, and phones end a page for that.
   */
  const takePicture = ({ width, height, fov }: PictureOptions): HTMLCanvasElement => {
    const before = { fov: camera.fov, aspect: camera.aspect };
    const { shadowMap } = renderer;
    const { autoUpdate } = shadowMap;
    const gl = renderer.getContext();
    const picture = Object.assign(document.createElement('canvas'), { width, height });
    const context = picture.getContext('2d');
    if (!context) throw new Error('There is no room for a picture');
    const across = canvas.width;
    const down = canvas.height;
    const margin = Math.ceil(Math.max(LARGEST_HALO / 2 * down, 2));
    try {
      camera.aspect = width / height;
      camera.fov = fov;
      camera.updateProjectionMatrix();
      // What the water mirrors is drawn once, for the whole picture.
      environment.update(rider, world, camera, 0);
      wholePicture.height = height;
      for (const y of pieces(height, down, margin)) {
        for (const x of pieces(width, across, margin)) {
          camera.setViewOffset(width, height, x.at, y.at, across, down);
          renderer.render(scene, camera);
          shadowMap.autoUpdate = false;
          const [w, h] = [x.to - x.from, y.to - y.from];
          context.drawImage(canvas, x.from - x.at, y.from - y.at, w, h, x.from, y.from, w, h);
        }
      }
      if (gl.isContextLost()) throw new Error('The graphics card was taken away');
    } finally {
      wholePicture.height = null;
      shadowMap.autoUpdate = autoUpdate;
      Object.assign(camera, before);
      camera.clearViewOffset();
      // Before anyone sees the last piece on the screen.
      environment.update(rider, world, camera, 0);
      renderer.render(scene, camera);
    }
    return picture;
  };

  /** Another time of day needs a sky and clouds of its own. A phone only prepares them when they are asked for. */
  const plansAhead = !paused && !matchMedia('(pointer: coarse)').matches && quality.level === 'high';
  let stood = 0;
  let rehearsed = false;
  const paceFor = (dt: number): Pace => {
    stood = Math.abs(rider.speed) < STANDING ? stood + dt : 0;
    if (time.changing) return 'hurry';
    if (!plansAhead || stage !== 'riding' || !(app.calm ?? stood > SETTLED)) return 'wait';
    time.getReady();
    return 'calm';
  };

  const app: App = {
    scene, camera, renderer, hud, rider, world, materials, models, events, params, slot,
    sound, time, quality,
    calm: null,
    unseen: false,
    holdControls: () => controls.hold(),
    get controlsHeld() {
      return controls.active;
    },
    holdStill() {
      const release = stills.hold();
      sound.hushed = true;
      return () => {
        release();
        sound.hushed = stills.active;
      };
    },
    get still() {
      return stills.active;
    },
    takePicture,
    requestSpawn(x, z, heading, y) {
      spawn = { x, z, heading, y };
      waitingSince = null;
    },
    step(dt) {
      const step = Math.min(dt, MAX_STEP);
      renderer.info.reset();
      // Setting a size empties the picture, even when it is the same one.
      if (resized && size !== `${wantedSize()}`) resize();
      resized = false;
      world.streamer.unseen = app.unseen;
      world.streamer.update(rider.position.x, rider.position.z);
      if (stage === 'preparing shaders') return;
      trySpawn();
      if (stage === 'waiting for ground') return;
      if (!spawn) for (const m of modules) m.update?.(stills.active ? 0 : step, app);
      if (stage === 'on the ground') {
        void prepareShaders();
        return;
      }
      // Tests that step the app by hand want everything there at once.
      if (!paused) rehearsed = arrivals.update(paceFor(dt));
      if (app.unseen && stage === 'riding' && performance.now() < drawAgainAt) return;
      const from = performance.now();
      environment.update(rider, world, camera, step);
      renderer.render(scene, camera);
      // The graphics card may still be busy after that, which shows in the time between frames.
      const took = Math.max(performance.now() - from, dt * 1000);
      drawAgainAt = took > SLOW_FRAME ? performance.now() + Math.min(took * UNSEEN_REST, LONGEST_REST) : 0;
      afterFrame?.();
      if (stage === 'ready to draw') {
        stage = 'riding';
        loading.reach('picture');
        // The light that is wanted: starting right in it takes much less memory than changing to it.
        if (!paused) noteRide = watchRide(canvas, () => ({ ...rider.position, heading: rider.heading, time: time.wanted }), (startAgain) => onLost?.(startAgain));
        notify(null);
      }
    },
  };
  const afterFrame = params.has('stats') ? createStats(slot('top-left'), renderer, world.streamer, rider) : null;

  // They start in order, and one module's download doesn't hold up the next one's.
  // Together that takes long enough to hold up the map, so there is a pause after each.
  const starting: Promise<void>[] = [];
  for (const m of modules) {
    const started = (async () => m.init?.(app))();
    // A failure is reported below, once the others have started too.
    started.catch(() => {});
    starting.push(started);
    loading.reach('app', starting.length / modules.length);
    await pause();
  }
  const modulesReady = Promise.all(starting);
  // The page is waiting for downloads now, so this costs little or nothing.
  sound.prepare();
  await modulesReady;
  await layersAdded;

  if (!paused) {
    let last = performance.now();
    renderer.setAnimationLoop((now) => {
      const dt = Math.max(0, now - last) / 1000;
      last = now;
      // A frame made slow by a rehearsal says nothing about the ride.
      if (stage === 'riding' && !document.hidden && !rehearsed) quality.frame(dt * 1000);
      app.step(dt);
    });
  }
  return app;
}
