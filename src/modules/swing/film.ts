import { Vector3, type PerspectiveCamera, type WebGLRenderer } from 'three';
import type { Playback } from './reel.ts';
import type { Hit, Solid } from './solid.ts';

/** Pixels of the clip: upright as a phone is held, or wide. */
const SIZE = { long: 1280, short: 720 };
const FRAMES = 30;
/** Bits a second. */
const FINE = 7_000_000;
/** What the clip may be, the best first. X, WhatsApp and phones take MP4. */
const KINDS = ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4;codecs=avc1.42E01F', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];

const kindOf = (): string | null => (typeof MediaRecorder === 'undefined' ? null : KINDS.find((kind) => MediaRecorder.isTypeSupported(kind)) ?? null);
/** Whether this browser can make one at all. */
export const canFilm = (): boolean => kindOf() !== null && 'captureStream' in HTMLCanvasElement.prototype;

/** Where the camera is in one part of the clip: how far round from right behind, in radians, how high up, and how many metres away. */
interface Shot { round: number; drift: number; pitch: number; away: number }
const SHOTS: readonly Shot[] = [
  { round: 2.45, drift: -0.35, pitch: 0.08, away: 5.6 },
  { round: 1.35, drift: -0.3, pitch: 0.16, away: 7.4 },
  { round: 0.3, drift: 0.25, pitch: 0.32, away: 6.6 },
];
/** With the mynah ahead of the otter, both have to be in the picture. */
const CHASES: readonly Shot[] = [
  { round: 0.5, drift: 0.25, pitch: 0.12, away: 6.2 },
  { round: 1.05, drift: -0.3, pitch: 0.2, away: 9 },
  { round: 0.35, drift: -0.3, pitch: 0.34, away: 7.4 },
];
/** The lizard needs room, and is best seen from ahead. */
const GIANTS: readonly Shot[] = [
  { round: 0.6, drift: 0.2, pitch: 0.24, away: 15 },
  { round: 2.5, drift: -0.3, pitch: 0.1, away: 15 },
  { round: 1.4, drift: 0.4, pitch: 0.18, away: 17 },
];
/** If a wall is in the way of all others. */
const BEHIND: Shot = { round: 0, drift: 0, pitch: 0.3, away: 5.5 };
/** Metres that have to be free for a shot. */
const ROOM = 3.4;
const hit: Hit = { x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, distance: 0 };

/** The camera of the replay: from ahead, from the side and from behind, wherever there is room. */
export class FilmCamera {
  private readonly shots: { shot: Shot; way: number; until: number }[];
  private at = -1;
  private away = 0;
  private readonly look = new Vector3();
  private readonly to = new Vector3();
  private readonly dir = new Vector3();
  private readonly solid: Solid;

  constructor(solid: Solid, play: Playback) {
    this.solid = solid;
    const [a, b, p] = [new Vector3(), new Vector3(), new Vector3()];
    const plan = play.now.beast ? GIANTS : play.now.thief ? CHASES : SHOTS;
    const part = play.long / plan.length;
    this.shots = plan.map((shot, i) => {
      play.spot(i * part, a);
      play.spot((i + 1) * part, b);
      const way = Math.atan2(b.x - a.x, a.z - b.z);
      const free = (one: Shot): number => {
        let least = Infinity;
        for (let k = 0; k <= 8; k++) {
          const share = k / 8;
          least = Math.min(least, this.room(play.spot((i + share) * part, p), one, way, share));
        }
        return least;
      };
      const sides = [shot, { ...shot, round: -shot.round, drift: -shot.drift }].map((one) => ({ one, free: free(one) })).sort((x, y) => y.free - x.free);
      return { shot: sides[0]!.free > ROOM ? sides[0]!.one : BEHIND, way, until: (i + 1) * part };
    });
  }

  private aim({ round, drift, pitch }: Shot, way: number, share: number): Vector3 {
    const yaw = way + round + drift * share;
    return this.dir.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  }

  private room(p: Readonly<Vector3>, shot: Shot, way: number, share: number): number {
    const d = this.aim(shot, way, share);
    return this.solid.ray(p.x, p.y + 0.4, p.z, d.x, d.y, d.z, shot.away + 0.6, hit) ? Math.max(0.9, hit.distance - 0.6) : shot.away;
  }

  update(dt: number, time: number, p: Readonly<Vector3>, other: Readonly<Vector3> | null, floor: number, camera: PerspectiveCamera): void {
    const i = Math.max(0, this.shots.findIndex(({ until }) => time < until));
    const { shot, way, until } = this.shots[time >= this.shots.at(-1)!.until ? this.shots.length - 1 : i]!;
    const part = this.shots[0]!.until;
    const share = Math.min(1, 1 - (until - time) / part);
    const free = this.room(p, shot, way, share);
    const cut = i !== this.at;
    this.at = i;
    // At a cut everything is at once where it belongs.
    this.away = cut || free < this.away ? free : this.away + (free - this.away) * (1 - Math.exp(-3 * dt));
    // A little towards the mynah, as long as it is near.
    this.to.copy(p);
    if (other) this.to.lerp(other, 0.4 * Math.min(1, 14 / Math.max(1, other.distanceTo(p))));
    if (cut) this.look.copy(this.to);
    else this.look.lerp(this.to, 1 - Math.exp(-14 * dt));
    camera.position.copy(p).addScaledVector(this.aim(shot, way, share), this.away);
    camera.position.y = Math.max(camera.position.y + 0.4, floor + 0.5);
    camera.lookAt(this.look.x, this.look.y + 0.35, this.look.z);
    const fov = camera.aspect < 0.8 ? 68 : 52;
    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
  }
}

/** Two lines at the bottom of the clip. */
export interface Words { title: string; line: string }

/** Films what the app draws, with a few words on it. */
export class Film {
  readonly canvas = document.createElement('canvas');
  private readonly pen: CanvasRenderingContext2D;
  private readonly renderer: WebGLRenderer;
  private readonly camera: PerspectiveCamera;
  private readonly words: Words;
  private readonly recorder: MediaRecorder;
  private readonly kind: string;
  private readonly pieces: Blob[] = [];
  private readonly draw: WebGLRenderer['render'];
  private readonly stopSound: () => void;

  constructor(renderer: WebGLRenderer, camera: PerspectiveCamera, words: Words, sound: { track: MediaStreamTrack; stop: () => void } | null) {
    this.renderer = renderer;
    this.camera = camera;
    this.words = words;
    const upright = camera.aspect < 1;
    Object.assign(this.canvas, upright ? { width: SIZE.short, height: SIZE.long } : { width: SIZE.long, height: SIZE.short });
    this.pen = this.canvas.getContext('2d', { alpha: false })!;
    this.kind = kindOf()!;
    const stream = this.canvas.captureStream(FRAMES);
    if (sound) stream.addTrack(sound.track);
    this.stopSound = () => {
      for (const track of stream.getTracks()) track.stop();
      sound?.stop();
    };
    this.recorder = new MediaRecorder(stream, { mimeType: this.kind, videoBitsPerSecond: FINE });
    this.recorder.ondataavailable = ({ data }) => {
      if (data.size) this.pieces.push(data);
    };
    // The picture on the screen can only be copied right after it has been drawn.
    this.draw = renderer.render;
    renderer.render = (scene, seen) => {
      this.draw.call(renderer, scene, seen);
      if (seen === this.camera && renderer.getRenderTarget() === null) this.copy();
    };
  }

  start(): void {
    this.recorder.start(500);
  }

  private copy(): void {
    const { canvas, pen, words, renderer: { domElement: from } } = this;
    const { width: w, height: h } = canvas;
    const size = Math.max(w / from.width, h / from.height);
    pen.drawImage(from, (w - from.width * size) / 2, (h - from.height * size) / 2, from.width * size, from.height * size);
    const shade = pen.createLinearGradient(0, h - 210, 0, h);
    shade.addColorStop(0, '#0a171200');
    shade.addColorStop(1, '#0a1712cc');
    pen.fillStyle = shade;
    pen.fillRect(0, h - 210, w, 210);
    const font = 'Overpass, system-ui, sans-serif';
    pen.textAlign = 'left';
    pen.fillStyle = '#fff';
    pen.font = `800 40px ${font}`;
    pen.fillText(words.title, 34, h - 92, w - 68);
    pen.fillStyle = '#ffc72c';
    pen.font = `800 32px ${font}`;
    pen.fillText(words.line, 34, h - 48, w - 68);
    pen.fillStyle = '#ffffffb0';
    pen.font = `600 16px ${font}`;
    pen.textAlign = 'right';
    pen.fillText('Map data © OpenStreetMap contributors', w - 20, h - 14);
  }

  /** Gives the clip, or null if it was called off or nothing came out. */
  async stop(keep = true): Promise<File | null> {
    const { recorder, renderer } = this;
    renderer.render = this.draw;
    if (recorder.state !== 'inactive') {
      await new Promise<void>((done) => {
        recorder.onstop = () => done();
        recorder.stop();
      });
    }
    this.stopSound();
    const type = this.kind.split(';')[0]!;
    const blob = new Blob(this.pieces, { type });
    return keep && blob.size > 0 ? new File([blob], `singaride-otter.${type.endsWith('mp4') ? 'mp4' : 'webm'}`, { type }) : null;
  }
}
