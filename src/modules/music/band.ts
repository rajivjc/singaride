import { downloads } from '../../core/download.ts';
import type { TimeOfDay } from '../../look/evening.ts';
import files from './files.json';
import { playlist, type Step } from './plan.ts';

/** Seconds before a part begins that it is fetched and unpacked. Only two are in memory at a time. */
const AHEAD = 8;

/**
 * Plays one part after another. Each file rings on after its last bar, and the next one begins on
 * the beat while it does, so there is nothing to hear where they meet.
 */
export class Band {
  private readonly context: AudioContext;
  private readonly output: AudioNode;
  private steps: ReturnType<typeof playlist> | null = null;
  private playing = new Map<AudioBufferSourceNode, GainNode>();
  /** When the next part begins, by the context's clock. */
  private due = 0;
  private next: { step: Step; buffer: AudioBuffer | null } | null = null;

  constructor(context: AudioContext, output: AudioNode) {
    this.context = context;
    this.output = output;
  }

  get active(): boolean {
    return this.steps !== null;
  }

  /** Something can be heard now, or within a moment. */
  get sounding(): boolean {
    return this.steps !== null && this.playing.size > 0;
  }

  /** Begins with the piece for `time`, after `wait` seconds. */
  start(time: TimeOfDay, wait: number): void {
    this.steps = playlist(time);
    this.due = this.context.currentTime + wait;
    this.next = null;
  }

  /** Fades out over `seconds`. */
  stop(seconds: number): void {
    this.steps = null;
    this.next = null;
    const now = this.context.currentTime;
    for (const [source, gain] of this.playing) {
      gain.gain.setTargetAtTime(0, now, seconds / 4);
      source.stop(now + seconds * 1.5);
    }
  }

  update(): void {
    if (!this.steps) return;
    const now = this.context.currentTime;
    if (!this.next) {
      if (this.due - now > AHEAD) return;
      const step = this.steps.next().value;
      this.due += step.rest;
      this.next = { step, buffer: null };
    }
    const { next } = this;
    if (next.buffer) this.play(next.step, next.buffer);
    else if (this.due - now < AHEAD) this.load(next);
  }

  private loading: object | null = null;
  private load(next: NonNullable<Band['next']>): void {
    if (this.loading === next) return;
    this.loading = next;
    downloads.file(`music/${next.step.file}.mp3`, { priority: 'last' })
      .then((bytes) => this.context.decodeAudioData(bytes))
      .then((buffer) => { next.buffer = buffer; })
      .catch((error: unknown) => {
        // The ride is good without it.
        console.warn('The music stopped:', error);
        if (this.next === next) this.steps = null;
      });
  }

  private play(step: Step, buffer: AudioBuffer): void {
    // On a slow connection it comes late rather than cut short.
    const at = Math.max(this.due, this.context.currentTime + 0.05);
    const source = new AudioBufferSourceNode(this.context, { buffer });
    const gain = new GainNode(this.context);
    source.connect(gain).connect(this.output);
    source.start(at);
    this.playing.set(source, gain);
    source.onended = () => {
      this.playing.delete(source);
      gain.disconnect();
    };
    this.due = at + files[step.piece][step.part];
    this.next = null;
  }
}
