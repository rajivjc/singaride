import type { BufferGeometry, Material, PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three';
import type { TimeOfDay } from '../look/evening.ts';
import type { Surface } from '../world/surfaces.ts';
import type { LayerIndex, Tile } from '../world/tilefile.ts';

/**
 * How the parts of the app plug together. See docs/interfaces.md, section 4.
 *
 * A module is a folder in src/modules/ whose index.ts default-exports one of
 * these. The app finds modules by itself, so there is no shared list to edit.
 */
export interface AppModule {
  id: string;
  /** Lower runs first, in `init` and in `update`. Bike 100, camera 200, effects 300. */
  order?: number;
  /** Tile layers this module provides. */
  layers?: LayerSpec[];
  /** Sources used outside tiles, such as sounds and models, for the credits screen. */
  credits?: LayerIndex['attribution'];
  /** Register materials and models here, before any tile is built. */
  init?(app: AppContext): void | Promise<void>;
  /** Once a frame. `dt` is in seconds and never more than 0.1. */
  update?(dt: number, app: AppContext): void;
}

export interface LayerSpec {
  /** Folder name in public/tiles/. */
  name: string;
  /** Load tiles whose nearest edge is within this many metres of the rider. */
  radius: number;
  /**
   * False for small things. Their shadows are left out of the widest shadow map, which
   * takes over about 70 m from the rider, where a pixel of shadow is 37 cm across.
   */
  farShadows?: boolean;
}

export interface AppContext {
  scene: Scene;
  camera: PerspectiveCamera;
  renderer: WebGLRenderer;
  /** An element over the canvas for on-screen controls and text. */
  hud: HTMLElement;
  /** A place in the HUD. Add your element to it, and it will sit beside other modules' ones. */
  slot(name: SlotName): HTMLElement;
  sound: Sound;
  /** Morning, dusk or night. A `time` event follows each change. */
  time: Time;
  /** How much to draw. Anything heavy should draw less of itself below `high`. */
  quality: Quality;
  /**
   * Whether a slow frame now and then would hardly show. The app uses such moments to prepare
   * another time of day. Null leaves it to the app: calm is then when the rider stands still.
   * Set it while your module moves the camera, and back to null afterwards.
   */
  calm: boolean | null;
  /**
   * True while something hides the whole view. Slow devices then draw only now and then, and
   * spend the time on putting the city together.
   */
  unseen: boolean;
  /** Stops the rider's controls, for a menu or a camera flight. Call the result to give them back. */
  holdControls(): () => void;
  /** True while anyone holds the controls. */
  readonly controlsHeld: boolean;
  /**
   * Stops the world for a photo: every module's `dt` is 0 and the sound is hushed. Only the
   * water and the light go on. Call the result to start it again.
   */
  holdStill(): () => void;
  /** True while anyone holds the world still. The camera may then be away from the rider. */
  readonly still: boolean;
  /** Draws one picture of any size from where the camera is. The view on the screen doesn't change. */
  takePicture(options: PictureOptions): HTMLCanvasElement;
  /** Written by the bike module, read by everyone else. */
  rider: Rider;
  world: World;
  materials: Registry<Material>;
  models: Registry<Model>;
  events: AppEvents;
  /**
   * Move the rider, for example to reset. A `spawn` event follows. Lands on the
   * ground, or on the highest surface at or just above `y` if it is given.
   */
  requestSpawn(x: number, z: number, heading: number, y?: number): void;
  /** URL query, for switches such as ?at=1.2868,103.8545 */
  params: URLSearchParams;
}

export type SlotName =
  | 'top-left' | 'top' | 'top-right'
  | 'left' | 'centre' | 'right'
  | 'bottom-left' | 'bottom' | 'bottom-right';

export interface PictureOptions {
  /** In pixels. */
  width: number;
  height: number;
  /** Degrees from top to bottom. */
  fov: number;
}

export interface Time {
  readonly now: TimeOfDay;
  /** The change takes a moment. Done when it can be seen. */
  set(time: TimeOfDay): Promise<void>;
  /** True while another time of day is prepared in the background. Single frames can be slow meanwhile. */
  readonly preparing: boolean;
}

export type SoundStart = (context: AudioContext, output: AudioNode) => void;

/** The city, the bike and every other sound in the world, or the music. */
export type SoundPart = 'world' | 'music';

export interface Sound {
  /**
   * Runs while the app loads, so build your sounds here and connect them to `output`.
   * The context's clock stands still until the first key press or tap. Before then,
   * `context.state` isn't `running`: don't play or schedule anything.
   * Music says that it is music, because the rider can turn it off by itself.
   */
  onStart(fn: SoundStart, part?: SoundPart): void;
  /** Everything is off, whatever `parts` says. */
  muted: boolean;
  /** What the rider wants to hear when it isn't muted. */
  readonly parts: Record<SoundPart, boolean>;
  /** For riders who find sound tiring: the world is quieter and duller, and should make no sudden sounds. */
  gentle: boolean;
}

export type QualityLevel = 'low' | 'medium' | 'high';

export interface Quality {
  /** Changes during the ride, to suit the computer. */
  readonly level: QualityLevel;
  /** The entry for the level there is now, such as `pick({ low: 20, medium: 45, high: 80 })`. */
  pick<T>(options: Record<QualityLevel, T>): T;
  /** Runs each time the level or the number of pixels changes. */
  onChange(fn: () => void): void;
}

export interface Rider {
  /** Where the tyres meet the ground, in world metres. */
  position: Vector3;
  /** Radians clockwise from north. Forward is (sin h, 0, -cos h). */
  heading: number;
  /** Metres per second along the heading. Negative when rolling back. */
  speed: number;
  /** Goes up by one each time the bell rings. Keep the last value and compare. */
  bell: number;
}

export interface GroundHit {
  /** World y of the riding surface, kerb rise included. */
  height: number;
  surface: Surface;
  /** Unit normal. */
  nx: number;
  ny: number;
  nz: number;
  /** True on a bridge or other deck rather than on the ground. */
  deck: boolean;
}

/** World-space shape a bike cannot pass through. */
export type Blocker =
  | { kind: 'ring'; points: Float32Array; bottom: number; top: number } // xz pairs, not closed
  | { kind: 'wall'; ax: number; az: number; bx: number; bz: number; bottom: number; top: number }
  | { kind: 'circle'; x: number; z: number; radius: number; bottom: number; top: number };

export type BlockerSource = (x: number, z: number, radius: number) => Iterable<Blocker>;

export interface World {
  /**
   * The highest riding surface at (x, z) that is no more than 0.6 m above `y`.
   * Pass the rider's current y, so that a bridge overhead is ignored.
   * If every surface is higher than that, returns the ground, so a rider who has
   * slipped under the map comes back up. Null when nothing is loaded here.
   */
  groundAt(x: number, z: number, y: number): GroundHit | null;
  /** Shapes whose bounds touch the circle. */
  blockersNear(x: number, z: number, radius: number): Blocker[];
  /**
   * Adds shapes that move, such as cars, to `blockersNear`. The bike asks 120
   * times a second, so return only what is near, and quickly. Call the result to stop.
   */
  addBlockerSource(source: BlockerSource): () => void;
  /** `empty` means nobody has built this tile yet: the edge of the world. */
  status(x: number, z: number): 'ready' | 'loading' | 'failed' | 'empty';
}

export interface Model {
  parts: { geometry: BufferGeometry; material: Material }[];
}

export interface Registry<T> {
  register(name: string, value: T): void;
  get(name: string): T | undefined;
}

export interface EventMap {
  /**
   * Put the rider here, at rest. Sent by the app once the ground there has
   * loaded: at the start, and again after any `requestSpawn`.
   */
  spawn: { x: number; y: number; z: number; heading: number };
  time: { now: TimeOfDay };
  'tile-loaded': Tile;
  'tile-unloaded': { layer: string; tx: number; ty: number };
}

export interface AppEvents {
  on<K extends keyof EventMap>(type: K, fn: (payload: EventMap[K]) => void): () => void;
}
