import type { Sound } from '../../core/module.ts';
import type { Vector3 } from 'three';

/** The notes that the roofs ring, one after the other, up the scale that the otter's music is in. */
const NOTES = [293.66, 369.99, 440, 493.88, 587.33, 739.99];
const LEVEL = { bell: 0.12, boom: 0.3, crackle: 0.05 };
/** How far sound gets in a second. A burst across the bay is heard a moment after it is seen. */
const AIR = 340;
/** Seconds between two that are heard, so that the end isn't one long roar. */
const APART = 0.3;

/** Bells for the roofs and far-off booms for the fireworks. All of it stays behind the music. */
export class FireworksSound {
  private context: AudioContext | null = null;
  private output: AudioNode | null = null;
  private noise: AudioBuffer | null = null;
  private last = -Infinity;
  private readonly sound: Sound;

  constructor(sound: Sound) {
    this.sound = sound;
    sound.onStart((context, output) => {
      this.context = context;
      this.output = output;
    });
  }

  private get ready(): { context: AudioContext; output: AudioNode } | null {
    const { context, output } = this;
    return context?.state === 'running' && output && !this.sound.muted ? { context, output } : null;
  }

  /** The n-th roof. */
  roof(n: number): void {
    this.bell(NOTES[n % NOTES.length]!, 0);
    this.bell(NOTES[n % NOTES.length]! * 1.5, 0.12);
  }

  /** Through a burst. */
  through(): void {
    this.bell(NOTES[4]!, 0, 0.6);
    this.bell(NOTES[5]!, 0.08, 0.6);
  }

  private bell(frequency: number, after: number, share = 1): void {
    const at = this.ready;
    if (!at) return;
    const { context, output } = at;
    const t = context.currentTime + after;
    for (const [times, loud, seconds] of [[1, 1, 1.3], [2, 0.3, 0.8], [3.01, 0.12, 0.4]] as const) {
      const tone = new OscillatorNode(context, { type: 'sine', frequency: frequency * times });
      const gain = new GainNode(context, { gain: 0 });
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(LEVEL.bell * loud * share * (this.sound.gentle ? 0.4 : 1), t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
      tone.connect(gain).connect(output);
      tone.start(t);
      tone.stop(t + seconds);
    }
  }

  /** `eye` is who hears it. For whoever wants softer sounds the fireworks are silent. */
  boom(from: Readonly<Vector3>, wide: number, eye: Readonly<Vector3>): void {
    const at = this.ready;
    if (!at || this.sound.gentle || at.context.currentTime - this.last < APART) return;
    const { context, output } = at;
    this.last = context.currentTime;
    this.noise ??= (() => {
      const noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      return noise;
    })();
    const away = from.distanceTo(eye);
    const t = context.currentTime + away / AIR;
    const loud = LEVEL.boom * Math.min(1.2, wide / 65) / (1 + away / 260);
    const burst = (type: BiquadFilterType, frequency: number, level: number, rises: number, seconds: number, after: number): void => {
      const source = new AudioBufferSourceNode(context, { buffer: this.noise });
      const filter = new BiquadFilterNode(context, { type, frequency, Q: 0.6 });
      const gain = new GainNode(context, { gain: 0 });
      gain.gain.setValueAtTime(0.0001, t + after);
      // Never a crack out of nowhere.
      gain.gain.exponentialRampToValueAtTime(level, t + after + rises);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + after + seconds);
      source.connect(filter).connect(gain).connect(output);
      source.start(t + after, Math.random() * 0.2);
      source.stop(t + after + seconds);
    };
    burst('lowpass', 150, loud, 0.03, 0.75, 0);
    burst('bandpass', 3800, loud * LEVEL.crackle, 0.25, 0.8, 0.2);
  }
}
