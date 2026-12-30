import { downloads } from '../../core/download.ts';
import type { PerspectiveCamera } from 'three';
import files from './files.json';
import type { Spot } from './places.ts';

export type LoopName = keyof typeof files.loops;
type BirdName = keyof typeof files.birds;
export type CallName = keyof typeof files.calls | BirdName;
export const CALLS = Object.keys({ ...files.birds, ...files.calls }) as CallName[];
const isBird = (name: CallName): name is BirdName => name in files.birds;
/** Seconds that an unpacked bird is kept after it called. */
const KEPT = 20;
/** Seconds after which a call that is still on its way is left out. */
const LATE = 3;
/** Loops have this much extra sound at both ends, because decoders may shift a file slightly. See tools/sound. */
const MARGIN = 0.15;

/** A sound that goes on and on. It holds its level until told otherwise. */
export class Loop {
  private readonly context: AudioContext;
  private readonly gain: GainNode;
  private readonly sources: AudioBufferSourceNode[];
  private readonly panner: PannerNode | null;
  private target = 0;

  constructor(context: AudioContext, output: AudioNode, buffer: AudioBuffer, name: LoopName, placed: boolean) {
    this.context = context;
    this.gain = new GainNode(context, { gain: 0 });
    this.panner = placed ? place(context) : null;
    const { length } = files.loops[name];
    const start = (offset: number, to: AudioNode): AudioBufferSourceNode => {
      const source = new AudioBufferSourceNode(context, { buffer, loop: true, loopStart: MARGIN, loopEnd: MARGIN + length });
      source.connect(to);
      source.start(0, MARGIN + (offset % 1) * length);
      return source;
    };
    const first = Math.random();
    if (this.panner) {
      this.sources = [start(first, this.gain)];
      this.gain.connect(this.panner).connect(output);
    } else {
      // The same loop from two different moments, left and right, sounds wide.
      this.sources = [-0.85, 0.85].map((pan, i) => {
        const side = new StereoPannerNode(context, { pan });
        side.connect(this.gain);
        return start(first + i * 0.43, side);
      });
      this.gain.connect(output);
    }
  }

  /** Fades to a level over about `seconds`. */
  set(level: number, seconds = 0.8): void {
    if (Math.abs(level - this.target) < 0.0005) return;
    this.target = level;
    this.gain.gain.setTargetAtTime(level, this.context.currentTime, seconds / 3);
  }

  speed(rate: number): void {
    for (const s of this.sources) s.playbackRate.setTargetAtTime(rate, this.context.currentTime, 0.12);
  }

  move({ x, y, z }: Spot, seconds = 0): void {
    if (this.panner) moveTo(this.context, this.panner, x, y, z, seconds);
  }

  stop(): void {
    const { currentTime } = this.context;
    this.gain.gain.setTargetAtTime(0, currentTime, 0.1);
    for (const s of this.sources) s.stop(currentTime + 0.6);
  }
}

/** Our own levels fall with distance, so the panner only gives the direction. */
const place = (context: AudioContext): PannerNode => new PannerNode(context, { panningModel: 'equalpower', distanceModel: 'linear', rolloffFactor: 0 });

function moveTo(context: AudioContext, panner: PannerNode, x: number, y: number, z: number, seconds: number): void {
  for (const [param, value] of [[panner.positionX, x], [panner.positionY, y], [panner.positionZ, z]] as const) {
    if (seconds) param.setTargetAtTime(value, context.currentTime, seconds / 3);
    else param.value = value;
  }
}

/** Calls that come in slowly and stay low. */
export const SOFT = /^(dove|bulbul|oriole|cat-purr)-/;

/** Plays the files. Everything is silent until they have arrived. */
export class Player {
  readonly context: AudioContext;
  readonly output: GainNode;
  private readonly loops = new Map<LoopName, AudioBuffer>();
  private calls: AudioBuffer | null = null;
  private folder = '';
  /** Birds, and single cicadas, as they came. All of them together are half a megabyte, but 15 MB when unpacked. */
  private readonly packed = new Map<BirdName, Promise<ArrayBuffer>>();
  private readonly birds = new Map<BirdName, { buffer: AudioBuffer; until: number }>();
  /** Leaves out every call but the softest. */
  gentle = false;

  constructor(context: AudioContext, output: AudioNode, level: number) {
    this.context = context;
    this.output = new GainNode(context, { gain: level });
    this.output.connect(output);
  }

  async load(folder: string): Promise<void> {
    this.folder = folder;
    const read = async (name: string): Promise<AudioBuffer> => {
      return this.context.decodeAudioData(await downloads.file(`${folder}/${name}.mp3`, { priority: 'last' }));
    };
    const wanted = (Object.keys(files.loops) as LoopName[]).map(async (name) => {
      this.loops.set(name, await read(name));
    });
    wanted.push(read('short').then((buffer) => { this.calls = buffer; }));
    // One missing file should not silence the rest.
    for (const result of await Promise.allSettled(wanted)) {
      if (result.status === 'rejected') console.error('A sound could not be loaded:', result.reason);
    }
  }

  loop(name: LoopName, placed: boolean): Loop | null {
    const buffer = this.loops.get(name);
    return buffer ? new Loop(this.context, this.output, buffer, name, placed) : null;
  }

  /** Fetches the calls that start with this, so that they can be heard at once. */
  expect(start: string): void {
    for (const name of CALLS) if (isBird(name) && name.startsWith(start)) this.fetch(name).catch(() => { /* `unpack` tells. */ });
  }

  private fetch(name: BirdName): Promise<ArrayBuffer> {
    let file = this.packed.get(name);
    if (!file) {
      file = downloads.file(`${this.folder}/birds/${name}.mp3`, { priority: 'last' });
      this.packed.set(name, file);
      // The next call tries again.
      file.catch(() => this.packed.delete(name));
    }
    return file;
  }

  private async unpack(name: BirdName): Promise<void> {
    // Unpacking takes the bytes away, so it gets a copy.
    const buffer = await this.context.decodeAudioData((await this.fetch(name)).slice(0));
    this.birds.set(name, { buffer, until: this.context.currentTime + KEPT });
  }

  /** The unpacked file that holds a call, if it is there. */
  private bufferOf(name: CallName): AudioBuffer | null {
    if (!isBird(name)) return this.calls;
    const { currentTime } = this.context;
    for (const [other, { until }] of this.birds) if (until < currentTime) this.birds.delete(other);
    const bird = this.birds.get(name);
    if (!bird) return null;
    bird.until = currentTime + KEPT;
    return bird.buffer;
  }

  /** Plays one call from a place. A bird that isn't here yet is heard as soon as it has come. Far ones are quieter and duller, as air and leaves make them. `swell` is how many seconds it takes to come in. */
  call(name: CallName, at: Spot, options: { away: number; level: number; reach: number; rate?: number; when?: number; swell?: number }): void {
    const { away, level, reach, rate = 1, when = 0, swell = 0.004 } = options;
    if (away > reach || (this.gentle && !SOFT.test(name))) return;
    const { context } = this;
    const buffer = this.bufferOf(name);
    if (!buffer) {
      const asked = context.currentTime;
      if (isBird(name)) {
        this.unpack(name).then(
          () => { if (context.currentTime - asked < LATE) this.call(name, at, options); },
          (error: unknown) => console.error('A sound could not be loaded:', error),
        );
      }
      return;
    }
    const [start, length] = (isBird(name) ? files.birds[name] : files.calls[name]) as [number, number];
    const source = new AudioBufferSourceNode(context, { buffer, playbackRate: rate });
    const dull = new BiquadFilterNode(context, { type: 'lowpass', frequency: Math.max(1500, 16000 * Math.exp(-away / 70)), Q: 0.3 });
    const gain = new GainNode(context, { gain: 0 });
    const begins = Math.max(when, context.currentTime);
    gain.gain.setValueAtTime(0, begins);
    gain.gain.linearRampToValueAtTime(level * fade(away, reach), begins + swell);
    const panner = place(context);
    moveTo(context, panner, at.x, at.y, at.z, 0);
    source.connect(dull).connect(gain).connect(panner).connect(this.output);
    source.onended = () => panner.disconnect();
    source.start(when, Math.max(0, start - 0.03), length + 0.08);
  }

  /** Hears from where the camera is. */
  listen(camera: PerspectiveCamera): void {
    const { listener } = this.context;
    const e = camera.matrixWorld.elements;
    const [x, y, z, fx, fy, fz, ux, uy, uz] = [e[12]!, e[13]!, e[14]!, -e[8]!, -e[9]!, -e[10]!, e[4]!, e[5]!, e[6]!];
    if (listener.positionX) {
      listener.positionX.value = x;
      listener.positionY.value = y;
      listener.positionZ.value = z;
      listener.forwardX.value = fx;
      listener.forwardY.value = fy;
      listener.forwardZ.value = fz;
      listener.upX.value = ux;
      listener.upY.value = uy;
      listener.upZ.value = uz;
    } else {
      // Older Firefox and Safari.
      listener.setPosition(x, y, z);
      listener.setOrientation(fx, fy, fz, ux, uy, uz);
    }
  }
}

/** Loudness at a distance: full within 6 m, then falling, and nothing at `reach`. */
export function fade(away: number, reach: number): number {
  if (away >= reach) return 0;
  return (6 / Math.max(6, away)) ** 0.8 * (1 - (away / reach) ** 2);
}
